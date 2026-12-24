//! 게임이 쓰는 물리: 조각(화면에 보이는 것)과 가르기 덩어리를 `World`(블록 솔버) 위에 얹는다.
//!
//! index.html에 있던 물리 보정을 그대로 옮겼다. 솔버(physics.rs)는 손대지 않는다.
//!   1) 덩어리 운동   — 잘린 덩어리는 강체 하나로 움직이고(body.rs), 부딪히거나 멈추면 조각으로 풀린다
//!   2) 재고정        — 건드리지 않은 조각을 솔버가 깨우면 원래 자리에 다시 고정한다
//!   3) 지면 보정     — 쐐기 조각이 땅에 파묻혀 보이지 않게 보이는 위치만 들어 올린다
//!   4) 내구도        — 켜면(`durable`) 충격이 조각을 바로 떼어 내지 않고 내구도만 깎는다. 끄면 1)~3)만 돈다 (자유 모드)
//!   5) 깔림          — 빠르게 움직이는 조각이 겹친 상대에게 줄 피해를 셈한다
//!   6) 고정 벽       — 벽이 있으면(던전) 잔해·덩어리·몸을 벽 앞에서 멈춘다. 벽이 없으면 아무 계산도 하지 않는다
//! 조각 번호와 블록 번호는 항상 같다. 난수는 여기서 만들지 않고 호출하는 쪽이 넘긴다.

use crate::body::{self, Body, Outcome, Part, Quat, V3};
use crate::pillar::Pillar;
use crate::physics::{World, ST_ACTIVE, ST_STATIC};
use crate::terrain::Land;
use crate::walls::{self, Aabb, Walked, Walker};

/// 이만큼(거리의 제곱) 밀려난 지지대는 무너진 것으로 본다
const GONE_DIST_SQ: f64 = 0.25;
/// 건드린 적 없는 조각도 이보다 빠르면 세게 맞은 것으로 본다
const KNOCKED_SPEED: f64 = 1.6;
/// 다른 조각에 받혔을 때 `KNOCKED_SPEED`를 넘는 속도 1 m/s마다 깎이는 내구도
const HIT_WEAR: f64 = 6.0;
/// 깔림 피해 = CRUSH × 질량 × (속도 - CRUSH_SPEED)
const CRUSH: f64 = 12.0;
const CRUSH_SPEED: f64 = 3.0;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Support {
    Piece(usize),
    /// 이미 잘려서 없어진 조각. 없어질 때의 상태로 굳는다: 무너져 있었는가(true), 서 있었는가(false)
    Removed(bool),
}

#[derive(Clone, Default, Debug)]
pub struct Piece {
    // 되돌아갈 자리
    pub home: V3,
    pub home_q: Quat,
    pub half: V3,
    pub mass: f64,
    /// 화면에 보이는 크기 배율과 꼭짓점(배율 적용 전). 지면 보정에만 쓴다
    pub scale: V3,
    pub hull: Vec<V3>,
    pub supports: Vec<Support>,
    /// 주문·충격으로 건드려졌는가. 아니면 솔버가 깨워도 제자리에 다시 고정한다
    pub disturbed: bool,
    /// 지면 보정을 할지 (가르기로 풀려난 조각만)
    pub lift: bool,
    /// 타고 있는 덩어리 번호 (0 = 없음)
    pub chunk: u32,
    /// 이루는 기둥 번호 (0 = 없음). 기둥의 조각은 내구도가 바닥나도 혼자 빠지지 않는다: 언제 어디로 넘어갈지는 기둥이 정한다
    pub pillar: u32,
    // 화면에 보이는 상태. 솔버의 블록과 다를 수 있다 (지면 보정, 정지 블록의 미세한 밀림)
    pub pos: V3,
    pub q: Quat,
    pub vel: V3,
    pub state: u32,
    /// 마지막 스냅샷 뒤로 바뀌었는가
    pub changed: bool,
    /// 내구도: 처음 값과 남은 값. `Game::durable`일 때만 쓴다
    pub tough: f64,
    pub hp: f64,
    /// 우리 편 주문에 깎이는 비율 (우리 건물은 1보다 작다)
    pub guard: f64,
    /// 이번에 날아가는 동안 이미 깔아뭉갠 상대들. 느려지면 비운다
    pub crushed: Vec<u32>,
}

/// 깔림을 셈할 상대: 발밑 가운데, 반지름, 키
#[derive(Clone, Copy, Debug)]
pub struct Target {
    pub id: u32,
    pub foot: V3,
    pub radius: f64,
    pub height: f64,
}

pub struct Chunk {
    pub id: u32,
    pub body: Body,
    pub outcome: Outcome,
    /// 조각 번호, 무게중심에서 본 위치, 처음 자세
    list: Vec<(usize, V3, Quat)>,
}

pub struct Game {
    pub world: World,
    pub pieces: Vec<Piece>,
    pub chunks: Vec<Chunk>,
    pub pillars: Vec<Pillar>,
    /// 내구도를 쓸지 (침략 모드)
    pub durable: bool,
    /// 움직이지 않는 벽 (던전). 비어 있으면 벽 계산을 건너뛴다
    pub walls: Vec<Aabb>,
    pub(crate) last_id: u32,
}

fn dist_sq(a: V3, b: V3) -> f64 {
    let d = body::sub(a, b);
    body::dot(d, d)
}

impl Game {
    pub fn new() -> Self {
        Game { world: World::new(), pieces: Vec::new(), chunks: Vec::new(), pillars: Vec::new(), durable: false, walls: Vec::new(), last_id: 0 }
    }

    pub fn clear(&mut self) {
        self.world.blocks.clear();
        self.pieces.clear();
        self.chunks.clear();
        self.pillars.clear();
    }

    /// 조각을 등록하거나(번호 == 조각 수) 바꾸고, 블록을 보이는 자리에 놓는다.
    pub fn set_piece(&mut self, i: usize, p: Piece) {
        if i > self.pieces.len() {
            return;
        }
        let p = Piece { chunk: 0, pillar: 0, changed: false, ..p };
        if i == self.pieces.len() {
            self.pieces.push(p);
        } else {
            self.pieces[i] = p;
        }
        self.place(i, 1.0);
    }

    /// 블록을 조각이 보이는 자리에 정지 상태로 놓는다. `k`: 물리 상자의 축소 비율
    pub fn place(&mut self, i: usize, k: f64) {
        let (p, q, h) = (self.pieces[i].pos, self.pieces[i].q, self.pieces[i].half);
        self.world.set_block(i, p[0], p[1], p[2], q[3], q[0], q[1], q[2], h[0] * k, h[1] * k, h[2] * k);
    }

    /// 되돌리기 시작: 건드려진 표시를 지운다. 되돌리는 도중에 맞은 조각은 다시 표시되고, `reset`이 그 표시를 남겨 둔다.
    pub fn calm(&mut self) {
        for p in &mut self.pieces {
            p.disturbed = false;
        }
    }

    /// 되돌리기 끝: 모든 조각을 원래 자리로
    pub fn reset(&mut self) {
        self.chunks.clear();
        self.forget_pillars();
        for i in 0..self.pieces.len() {
            let p = &mut self.pieces[i];
            (p.pos, p.q, p.vel, p.state) = (p.home, p.home_q, [0.0; 3], ST_STATIC);
            (p.chunk, p.lift, p.changed) = (0, false, false);
            p.hp = p.tough;
            p.crushed.clear();
            self.place(i, 1.0);
        }
    }

    /// 솔버 한 프레임 → 보이는 상태 갱신 → 재고정
    pub fn step(&mut self, dt: f64) {
        self.world.step(dt);
        self.contain();
        self.sync();
        self.settle();
    }

    /// 움직이는 잔해를 벽 앞에 세운다
    fn contain(&mut self) {
        if self.walls.is_empty() {
            return;
        }
        for (p, b) in self.pieces.iter().zip(self.world.blocks.iter_mut()) {
            if p.chunk == 0 && b.state == ST_ACTIVE {
                let ext = walls::reach(&body::quat_mat([b.qx, b.qy, b.qz, b.qw]), [b.hx, b.hy, b.hz]);
                walls::contain(&self.walls, b, ext);
            }
        }
    }

    /// 몸이 부딪히는 것: 벽 다음에, 아직 제자리에 선 조각들 (무너진 잔해는 길을 막지 않는다)
    fn solids(&self) -> (Vec<Aabb>, Vec<usize>) {
        let (mut boxes, mut who) = (self.walls.clone(), Vec::new());
        for (i, p) in self.pieces.iter().enumerate() {
            if p.disturbed || p.chunk != 0 {
                continue;
            }
            let e = walls::reach(&body::quat_mat(p.q), p.half);
            boxes.push(Aabb { lo: body::sub(p.pos, e), hi: [p.pos[0] + e[0], p.pos[1] + e[1], p.pos[2] + e[2]] });
            who.push(i);
        }
        (boxes, who)
    }

    pub fn walk(&self, from: V3, d: V3, w: Walker) -> Walked {
        walls::walk(&self.solids().0, &self.world.land, from, d, w)
    }

    /// 선분이 처음 닿는 곳: (비율, 조각 번호 또는 벽이면 None)
    pub fn ray(&self, a: V3, b: V3, r: f64) -> Option<(f64, Option<usize>)> {
        let (boxes, who) = self.solids();
        walls::ray(&boxes, a, b, r).map(|(t, i)| (t, i.checked_sub(self.walls.len()).map(|k| who[k])))
    }

    fn sync(&mut self) {
        for (p, b) in self.pieces.iter_mut().zip(&self.world.blocks) {
            // 덩어리로 움직이는 조각은 강체가 자리를 정한다
            if p.chunk != 0 || (b.state == ST_STATIC && p.state == ST_STATIC) {
                continue;
            }
            p.pos = [b.x, b.y, b.z];
            p.q = [b.qx, b.qy, b.qz, b.qw];
            p.vel = [b.vx, b.vy, b.vz];
            p.state = b.state;
            p.changed = true;
            if p.lift {
                p.raise_to_ground(&self.world.land);
            }
        }
    }

    /// 자가 붕괴 방지. 솔버의 지지 판정은 이 배치(문·창문 위 상인방, 굴뚝, 나뭇잎, 울타리 가로대처럼 가장자리로
    /// 얹힌 조각)를 '지지 없음'으로 오판해 건드리지도 않은 건물을 무너뜨린다. 원래 규칙은 '건드리기 전에는 정지'이므로
    /// 솔버가 깨운 조각을 원래 자리에 다시 고정한다. 세게 맞았거나 지지대가 전부 무너진 조각만 그대로 무너지게 둔다.
    /// 내구도를 쓰면 세게 맞은 조각도 충격만큼 내구도가 깎일 뿐이고, 바닥나야 떨어진다. 연쇄의 크기가 여기서 정해진다.
    fn settle(&mut self) {
        for i in 0..self.pieces.len() {
            let p = &self.pieces[i];
            if p.disturbed || p.state == ST_STATIC {
                continue;
            }
            let collapsed = !p.supports.is_empty() && p.supports.iter().all(|&s| self.is_gone(s));
            let speed = body::dot(p.vel, p.vel).sqrt();
            let durable = self.durable;
            let p = &mut self.pieces[i];
            if p.pillar != 0 {
                if durable && speed > KNOCKED_SPEED {
                    p.wear(HIT_WEAR * (speed - KNOCKED_SPEED));
                }
            } else if collapsed || (speed > KNOCKED_SPEED && (!durable || p.wear(HIT_WEAR * (speed - KNOCKED_SPEED)))) {
                p.disturbed = true;
                continue;
            }
            (p.pos, p.q, p.vel, p.state) = (p.home, p.home_q, [0.0; 3], ST_STATIC);
            self.place(i, 1.0);
        }
    }

    fn is_gone(&self, s: Support) -> bool {
        match s {
            Support::Removed(gone) => gone,
            Support::Piece(j) => self.pieces.get(j).is_some_and(|p| p.disturbed && dist_sq(p.pos, p.home) > GONE_DIST_SQ),
        }
    }

    /// 조각의 내구도를 정하고 새것으로 만든다.
    pub fn set_tough(&mut self, i: usize, tough: f64, guard: f64) {
        if let Some(p) = self.pieces.get_mut(i) {
            (p.tough, p.hp, p.guard) = (tough, tough, guard);
        }
    }

    /// 조각 하나의 내구도를 깎는다. 이미 떨어져 나왔거나 이번에 바닥났으면 true: 힘을 받아 움직여도 되는 조각이다.
    pub fn wear(&mut self, i: usize, damage: f64, own: bool) -> bool {
        let Some(p) = self.pieces.get_mut(i) else { return false };
        if p.disturbed {
            return true;
        }
        if !p.wear(damage * if own { p.guard } else { 1.0 }) || p.pillar != 0 {
            return false;
        }
        (p.disturbed, p.changed) = (true, true);
        true
    }

    /// 구에 닿은 조각의 내구도를 깎는다. 거리는 조각의 겉면까지 잰다.
    /// 우리 편 주문(`own`)은 폭발처럼 가장자리로 갈수록 약해지고, 적의 공격은 닿은 조각을 똑같이 깎는다.
    /// 움직여도 되는 조각에만 폭발의 힘(`power`)을 주고, 이번에 바닥난 조각 번호를 `broken`에 적는다.
    /// 되돌리는 중(`power` 0)이면 힘은 주지 않는다.
    pub fn damage_sphere(&mut self, c: V3, radius: f64, damage: f64, power: f64, own: bool, broken: &mut Vec<f64>) {
        broken.clear();
        for i in 0..self.pieces.len() {
            let p = &self.pieces[i];
            let d = body::sub(p.pos, c);
            let dist = body::dot(d, d).sqrt();
            let gap = p.gap(c);
            if p.chunk != 0 || !(gap < radius) {
                continue;
            }
            let was = p.disturbed;
            if !self.wear(i, if own { damage * (1.0 - gap / radius) } else { damage }, own) {
                continue;
            }
            if !was {
                broken.push(i as f64);
            }
            // World::explode와 같은 힘
            let n = if dist > 0.0 { d.map(|x| x / dist) } else { [0.0, 1.0, 0.0] };
            let k = power * (1.0 - dist / radius);
            if k > 0.0 {
                self.world.impulse(i, n[0] * k, n[1] * k + 0.35 * k, n[2] * k);
            }
        }
    }

    /// 빠르게 움직이는 조각과 겹친 상대마다 받을 피해를 더해 돌려준다. 조각 하나는 한 번 날아가는 동안 같은 상대를 한 번만 친다.
    pub fn take_crush(&mut self, targets: &[Target], out: &mut Vec<f64>) {
        out.clear();
        out.resize(targets.len(), 0.0);
        let chunks = &self.chunks;
        for p in self.pieces.iter_mut() {
            if p.state != ST_ACTIVE {
                p.crushed.clear();
                continue;
            }
            // 덩어리를 탄 조각은 덩어리의 회전까지 더한 속도로 떨어진다 (넘어가는 탑의 꼭대기가 가장 빠르다)
            let v = match chunks.iter().find(|c| c.id == p.chunk) {
                Some(c) => {
                    let w = body::cross(c.body.w, body::sub(p.pos, c.body.x));
                    [c.body.v[0] + w[0], c.body.v[1] + w[1], c.body.v[2] + w[2]]
                }
                None => p.vel,
            };
            let speed = body::dot(v, v).sqrt();
            if !(speed > CRUSH_SPEED) {
                p.crushed.clear();
                continue;
            }
            let (r, h) = (body::quat_mat(p.q), p.half);
            let reach = [0, 1, 2].map(|a| r[a * 3].abs() * h[0] + r[a * 3 + 1].abs() * h[1] + r[a * 3 + 2].abs() * h[2]);
            for (t, sum) in targets.iter().zip(out.iter_mut()) {
                let d = body::sub(p.pos, t.foot);
                let apart = d[0].abs() > reach[0] + t.radius || d[2].abs() > reach[2] + t.radius || d[1] + reach[1] < 0.0 || d[1] - reach[1] > t.height;
                if apart || p.crushed.contains(&t.id) {
                    continue;
                }
                p.crushed.push(t.id);
                *sum += CRUSH * p.mass * (speed - CRUSH_SPEED);
            }
        }
    }

    /// 마지막 스냅샷 뒤로 바뀐 조각만 [개수, (번호, 위치 3, 자세 xyzw 4, 속도 3, 상태, 건드려짐) × 개수]로 적는다.
    pub fn snapshot(&mut self, out: &mut Vec<f64>) {
        out.clear();
        out.push(0.0);
        for (i, p) in self.pieces.iter_mut().enumerate() {
            if !std::mem::take(&mut p.changed) {
                continue;
            }
            out[0] += 1.0;
            let ([x, y, z], [qx, qy, qz, qw], [vx, vy, vz]) = (p.pos, p.q, p.vel);
            let (state, disturbed) = (p.state as f64, p.disturbed as u32 as f64);
            out.extend_from_slice(&[i as f64, x, y, z, qx, qy, qz, qw, vx, vy, vz, state, disturbed]);
        }
    }

    /// 조각들을 덩어리 하나로 묶는다. 덩어리 번호를 돌려준다 (잘못된 조각 번호면 0).
    pub fn new_chunk(&mut self, list: &[usize], verts: &[V3], sup: Option<(V3, V3, &[V3], &[V3])>, v: V3, w: V3) -> u32 {
        if list.is_empty() || list.iter().any(|&i| i >= self.pieces.len()) {
            return 0;
        }
        let parts: Vec<Part> = list
            .iter()
            .map(|&i| {
                let p = &self.pieces[i];
                Part { m: p.mass, c: p.pos, h: p.half }
            })
            .collect();
        let body = Body::new(&parts, verts, sup, v, w);
        self.last_id += 1;
        let id = self.last_id;
        let mut members = Vec::with_capacity(list.len());
        for &i in list {
            let p = &mut self.pieces[i];
            (p.chunk, p.disturbed, p.state) = (id, true, ST_ACTIVE);
            members.push((i, body::sub(p.pos, body.x), p.q));
            self.place(i, 1.0);
        }
        self.chunks.push(Chunk { id, body, outcome: Outcome::Fly, list: members });
        id
    }

    pub fn chunk(&self, id: u32) -> Option<&Chunk> {
        self.chunks.iter().find(|c| c.id == id)
    }

    /// 덩어리를 없앤다. 조각은 그 자리에 남는다 (나는 중에 다시 잘렸을 때).
    pub fn drop_chunk(&mut self, id: u32) -> Option<Chunk> {
        let at = self.chunks.iter().position(|c| c.id == id)?;
        let c = self.chunks.remove(at);
        for &(i, ..) in &c.list {
            if self.pieces[i].chunk == id {
                self.pieces[i].chunk = 0;
            }
        }
        Some(c)
    }

    /// 모든 덩어리를 한 프레임 움직인다. 부딪히거나 멈춰서 풀어야 하는 덩어리 수를 돌려준다.
    pub fn step_chunks(&mut self, dt: f64) -> usize {
        let mut done = 0;
        for c in 0..self.chunks.len() {
            let Chunk { body, outcome, list, .. } = &mut self.chunks[c];
            let n = f64::max(1.0, (dt / body::SUBSTEP - 0.01).ceil());
            for _ in 0..n as usize {
                *outcome = body.step(dt / n, &self.world.land);
                if *outcome != Outcome::Fly {
                    done += 1;
                    break;
                }
            }
            let flying = *outcome == Outcome::Fly;
            let r = body::quat_mat(body.q);
            for (i, rel, q0) in list.iter() {
                let w = body::mul(&r, *rel);
                let p = &mut self.pieces[*i];
                p.pos = [body.x[0] + w[0], body.x[1] + w[1], body.x[2] + w[2]];
                p.q = body::quat_mul(body.q, *q0);
                p.vel = body.v;
                p.changed = true;
            }
            // 벽에 닿은 덩어리는 거기서 부서진다
            if flying && !self.walls.is_empty() {
                let into = self.chunks[c].list.iter().any(|&(i, ..)| {
                    let x = self.pieces[i].pos;
                    self.walls.iter().any(|w| (0..3).all(|k| x[k] > w.lo[k] && x[k] < w.hi[k]))
                });
                if into {
                    self.chunks[c].outcome = Outcome::Impact;
                    self.chunks[c].body.impact = body::dot(self.chunks[c].body.v, self.chunks[c].body.v).sqrt();
                    done += 1;
                    continue;
                }
            }
            // 솔버에는 '움직이는 정지 블록'으로 보여 잔해가 덩어리에 부딪힌다
            for k in 0..if flying { self.chunks[c].list.len() } else { 0 } {
                self.place(self.chunks[c].list[k].0, 1.0);
            }
        }
        done
    }

    /// 덩어리 해체: 조각마다 v = V + ω×r 에 흩어짐(`spread`)을 더해 솔버에 넘긴다. `rnd`는 조각마다 0~1 난수 3개.
    ///
    /// 솔버는 회전한 상자를 월드 AABB로 부딪히게 하므로, 기울어진 채 맞닿아 있던 조각들은 AABB가 서로 겹쳐
    /// 넘기는 순간 위로 튀어 오른다. 그래서 물리 상자를 줄여서 넘긴다
    /// (집 수직 절단에서 0.6 m 넘게 떠오르는 조각 34개 → 2개).
    pub fn release_chunk(&mut self, id: u32, spread: f64, rnd: &[f64]) {
        let Some(c) = self.drop_chunk(id) else { return };
        let b = &c.body;
        for (&(i, ..), rnd) in c.list.iter().zip(rnd.chunks_exact(3)) {
            let p = &mut self.pieces[i];
            let k = shrink(&body::quat_mat(p.q), p.half);
            let w = body::cross(b.w, body::sub(p.pos, b.x));
            p.vel = [
                b.v[0] + w[0] + (rnd[0] - 0.5) * spread,
                b.v[1] + w[1] + rnd[1] * spread * 0.4,
                b.v[2] + w[2] + (rnd[2] - 0.5) * spread,
            ];
            (p.disturbed, p.lift, p.state, p.changed) = (true, true, ST_ACTIVE, true);
            let v = p.vel;
            self.place(i, k);
            self.world.impulse(i, v[0], v[1], v[2]);
        }
    }
}

/// 기울어진 상자를 솔버에 넘길 때의 축소 비율
pub(crate) fn shrink(r: &[f64; 9], h: V3) -> f64 {
    let reach = [0, 1, 2].map(|a| r[a * 3].abs() * h[0] + r[a * 3 + 1].abs() * h[1] + r[a * 3 + 2].abs() * h[2]);
    let mut k = 1.0;
    for x in 0..3 {
        let widest = [0, 1, 2].map(|a| h[x] * r[a * 3 + x].abs() / reach[a]);
        k = f64::min(k, widest[0].max(widest[1]).max(widest[2]));
    }
    if k < 0.995 {
        f64::max(0.4, k * 0.7)
    } else {
        0.92
    }
}

impl Piece {
    /// 점에서 상자 겉면까지의 거리 (안에 있으면 0)
    fn gap(&self, c: V3) -> f64 {
        let (r, d) = (body::quat_mat(self.q), body::sub(c, self.pos));
        let out = [0, 1, 2].map(|a| f64::max(0.0, (r[a] * d[0] + r[a + 3] * d[1] + r[a + 6] * d[2]).abs() - self.half[a]));
        body::dot(out, out).sqrt()
    }

    /// 내구도를 깎고, 바닥났는지 돌려준다
    fn wear(&mut self, damage: f64) -> bool {
        self.hp -= f64::max(0.0, damage);
        self.hp <= 0.0
    }

    /// 꼭짓점 하나의 바로 밑 땅 높이
    fn under(&self, land: &Land, v: &V3) -> f64 {
        let (m, s) = (body::quat_mat(self.q), self.scale);
        let w = body::mul(&m, [v[0] * s[0], v[1] * s[1], v[2] * s[2]]);
        land.height(self.pos[0] + w[0], self.pos[2] + w[2])
    }

    /// 쐐기 조각과 줄어든 상자는 물리 상자보다 겉모습이 커서 땅에 파묻혀 보일 수 있다 → 보이는 위치만 들어 올린다
    fn raise_to_ground(&mut self, land: &Land) {
        let ([x, y, z, w], s) = (self.q, self.scale);
        let a = 2.0 * (x * y + z * w) * s[0];
        let b = (1.0 - 2.0 * (x * x + z * z)) * s[1];
        let c = 2.0 * (y * z - x * w) * s[2];
        let mut low = 0.0;
        for v in &self.hull {
            low = f64::min(low, self.pos[1] + a * v[0] + b * v[1] + c * v[2] - if land.is_empty() { 0.0 } else { self.under(land, v) });
        }
        self.pos[1] -= low;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const DT: f64 = 1.0 / 60.0;

    fn piece(y: f64) -> Piece {
        let q = [0.0, 0.0, 0.0, 1.0];
        Piece { home: [0.0, y, 0.0], home_q: q, half: [0.5; 3], mass: 1.0, scale: [1.0; 3], pos: [0.0, y, 0.0], q, ..Piece::default() }
    }
    fn game(list: Vec<Piece>) -> Game {
        let mut g = Game::new();
        g.clear();
        for (i, p) in list.into_iter().enumerate() {
            g.set_piece(i, p);
        }
        g
    }
    fn run(g: &mut Game, frames: usize) {
        for _ in 0..frames {
            g.step(DT);
        }
    }

    #[test]
    fn untouched_piece_stays_even_when_the_solver_sees_no_support() {
        let mut g = game(vec![piece(3.0)]);
        run(&mut g, 120);
        assert_eq!(g.pieces[0].pos, [0.0, 3.0, 0.0]);
        assert_eq!(g.pieces[0].state, ST_STATIC);
        assert!(!g.pieces[0].disturbed);
        // 건드려진 조각은 떨어진다
        g.pieces[0].disturbed = true;
        run(&mut g, 120);
        assert!(g.pieces[0].pos[1] < 0.6, "떨어지지 않음 {:?}", g.pieces[0].pos);
    }

    #[test]
    fn piece_falls_only_when_every_support_is_gone() {
        let mut far = piece(0.5);
        (far.pos, far.disturbed) = ([5.0, 0.5, 0.0], true);
        for (supports, falls) in [
            (vec![Support::Piece(1)], true),
            (vec![Support::Piece(1), Support::Removed(true)], true),
            (vec![Support::Piece(1), Support::Removed(false)], false),
            (vec![Support::Piece(1), Support::Piece(2)], false),
            (vec![], false),
        ] {
            let mut top = piece(3.0);
            top.supports = supports.clone();
            let mut standing = piece(0.5);
            (standing.home, standing.pos) = ([9.0, 0.5, 0.0], [9.0, 0.5, 0.0]);
            let mut g = game(vec![top, far.clone(), standing]);
            run(&mut g, 60);
            assert_eq!(g.pieces[0].disturbed, falls, "{supports:?}");
        }
    }

    #[test]
    fn hard_hit_piece_is_not_pinned_again() {
        for (speed, disturbed) in [(1.0, false), (6.0, true)] {
            let mut g = game(vec![piece(0.5)]);
            g.world.impulse(0, speed, 0.0, 0.0);
            run(&mut g, 1);
            assert_eq!(g.pieces[0].disturbed, disturbed, "속도 {speed}");
        }
    }

    #[test]
    fn chunk_carries_its_pieces_and_then_lets_them_go() {
        let mut g = game(vec![piece(4.5), piece(5.5)]);
        let verts: Vec<V3> = [-0.5, 0.5].iter().flat_map(|&x| [4.0, 6.0].map(|y| [x, y, 0.5 * x])).collect();
        let id = g.new_chunk(&[0, 1], &verts, None, [0.0; 3], [0.0; 3]);
        assert!(id != 0 && g.new_chunk(&[7], &verts, None, [0.0; 3], [0.0; 3]) == 0);
        let mut frames = 0;
        while g.step_chunks(DT) == 0 {
            g.step(DT);
            frames += 1;
            assert!((g.pieces[1].pos[1] - g.pieces[0].pos[1] - 1.0).abs() < 1e-9, "조각 사이가 벌어짐");
            assert_eq!([g.world.blocks[0].x, g.world.blocks[0].z], [g.pieces[0].pos[0], g.pieces[0].pos[2]]);
            assert!(frames < 120, "땅에 닿지 않음");
        }
        let c = g.chunk(id).unwrap();
        assert!(c.outcome == Outcome::Impact && c.body.impact > 3.2);
        g.release_chunk(id, 1.0, &[0.5, 0.0, 0.5, 1.0, 1.0, 1.0]);
        assert!(g.chunks.is_empty() && g.pieces.iter().all(|p| p.lift && p.disturbed));
        assert!(g.world.blocks.iter().all(|b| b.state == ST_ACTIVE && b.hx == 0.5 * 0.92));
        assert_eq!(g.pieces[1].vel[0] - g.pieces[0].vel[0], 0.5);
    }

    #[test]
    fn reset_restores_home_but_keeps_the_disturbed_marks() {
        let mut g = game(vec![piece(0.5), piece(1.5)]);
        g.new_chunk(&[1], &[[0.0, 1.0, 0.0]], None, [3.0, 0.0, 0.0], [0.0; 3]);
        g.step_chunks(DT);
        g.pieces[1].lift = true;
        g.reset();
        let p = &g.pieces[1];
        assert!(g.chunks.is_empty() && p.chunk == 0 && p.disturbed && !p.lift && !p.changed);
        assert_eq!((p.pos, p.vel, p.state), ([0.0, 1.5, 0.0], [0.0; 3], ST_STATIC));
        assert_eq!(g.world.blocks[1].x, 0.0);
        g.calm();
        assert!(!g.pieces[1].disturbed);
    }

    #[test]
    fn walls_hold_rubble_and_break_chunks() {
        let mut g = game(vec![piece(0.5), piece(1.5)]);
        g.walls = vec![Aabb { lo: [2.0, 0.0, -9.0], hi: [5.0, 9.0, 9.0] }];
        g.pieces[0].disturbed = true;
        g.world.impulse(0, 14.0, 3.0, 0.0);
        for _ in 0..180 {
            g.step(1.0 / 30.0);
            assert!(g.pieces[0].pos[0] < 2.0, "벽을 뚫음 {:?}", g.pieces[0].pos);
        }
        let verts: Vec<V3> = [-0.5, 0.5].iter().flat_map(|&x| [1.0, 2.0].map(|y| [x, y, x])).collect();
        let id = g.new_chunk(&[1], &verts, None, [9.0, 2.0, 0.0], [0.0; 3]);
        let mut n = 0;
        while g.step_chunks(DT) == 0 {
            n += 1;
            assert!(n < 120);
        }
        assert!(g.chunk(id).unwrap().outcome == Outcome::Impact && g.pieces[1].pos[0] < 2.3);
    }

    #[test]
    fn standing_pieces_block_the_way_and_fallen_ones_do_not() {
        let mut g = game(vec![piece(0.5)]);
        let man = Walker { r: 0.35, h: 1.8, step: 0.45 };
        let go = |g: &Game| g.walk([-3.0, 0.0, 0.0], [6.0, 0.0, 0.0], man).p[0];
        assert!((go(&g) + 0.85).abs() < 1e-9);
        assert_eq!(g.ray([-3.0, 0.5, 0.0], [3.0, 0.5, 0.0], 0.0).unwrap().1, Some(0));
        g.pieces[0].disturbed = true;
        assert!((go(&g) - 3.0).abs() < 1e-9 && g.ray([-3.0, 0.5, 0.0], [3.0, 0.5, 0.0], 0.0).is_none());
    }

    #[test]
    fn snapshot_lists_each_change_once() {
        let mut far = piece(0.5);
        (far.home[0], far.pos[0]) = (9.0, 9.0);
        let (mut g, mut s) = (game(vec![piece(0.5), far]), Vec::new());
        g.snapshot(&mut s);
        assert_eq!(s, [0.0]);
        g.world.impulse(1, 6.0, 0.0, 0.0);
        g.step(DT);
        g.snapshot(&mut s);
        let p = &g.pieces[1];
        assert_eq!((s.len(), s[0], s[1]), (14, 1.0, 1.0));
        assert_eq!((&s[2..5], &s[5..9], &s[9..12]), (&p.pos[..], &p.q[..], &p.vel[..]));
        assert_eq!(s[12..], [ST_ACTIVE as f64, 1.0]);
        g.snapshot(&mut s);
        assert_eq!(s, [0.0]);
    }

    fn tough(mut g: Game, hp: f64, guard: f64) -> Game {
        g.durable = true;
        for i in 0..g.pieces.len() {
            g.set_tough(i, hp, guard);
        }
        g
    }

    #[test]
    fn a_hit_wears_a_tough_piece_down_before_it_comes_loose() {
        // 속도 6.6으로 한 번 받히면 30이 깎인다 (6 × (6.6 - 1.6))
        let mut g = tough(game(vec![piece(3.0)]), 40.0, 1.0);
        for loose in [false, true] {
            g.world.impulse(0, 6.6, 0.0, 0.0);
            run(&mut g, 1);
            assert_eq!(g.pieces[0].disturbed, loose);
        }
        // 약한 충격은 아무리 되풀이해도 깎이지 않는다
        let mut g = tough(game(vec![piece(0.5)]), 40.0, 1.0);
        for _ in 0..200 {
            g.world.impulse(0, 1.5, 0.0, 0.0);
            run(&mut g, 1);
        }
        assert_eq!((g.pieces[0].hp, g.pieces[0].disturbed), (40.0, false));
    }

    #[test]
    fn damage_sphere_moves_only_broken_pieces() {
        let mut weak = piece(1.0);
        (weak.home[0], weak.pos[0]) = (3.0, 3.0);
        let mut g = tough(game(vec![piece(1.0), weak]), 40.0, 0.25);
        g.set_tough(1, 5.0, 1.0);
        let (at, mut broken) = ([1.5, 1.0, 0.0], Vec::new());
        g.damage_sphere(at, 3.0, 60.0, 10.0, true, &mut broken);
        assert_eq!(broken, [1.0]);
        // 우리 편 주문은 우리 건물을 4분의 1만 깎는다: 60 × 2/3(겉면까지 1 m) × 0.25
        assert!((g.pieces[0].hp - 30.0).abs() < 1e-9 && g.world.blocks[0].state == ST_STATIC);
        assert_eq!((g.world.blocks[1].vx, g.world.blocks[1].state), (5.0, ST_ACTIVE));
        // 적의 공격은 거리와 상관없이 그대로 깎는다. 이미 떨어진 조각은 다시 세지 않는다
        g.damage_sphere(at, 3.0, 30.5, 0.0, false, &mut broken);
        assert_eq!((&broken[..], g.pieces[0].disturbed), (&[0.0][..], true));
        g.damage_sphere(at, 3.0, 70.0, 0.0, false, &mut broken);
        assert!(broken.is_empty());
        g.reset();
        assert_eq!((g.pieces[0].hp, g.pieces[1].hp), (40.0, 5.0));
    }

    #[test]
    fn falling_piece_crushes_each_target_once() {
        let mut p = piece(4.0);
        (p.mass, p.disturbed) = (0.6, true);
        let mut g = game(vec![p]);
        g.world.impulse(0, 0.0, 0.0, 0.0);
        let t = |id, x| Target { id, foot: [x, 0.0, 0.0], radius: 0.4, height: 1.0 };
        let (under, beside) = (t(7, 0.3), t(8, 2.0));
        let (mut sum, mut out) = ([0.0; 2], Vec::new());
        for _ in 0..180 {
            run(&mut g, 1);
            g.take_crush(&[under, beside], &mut out);
            (sum[0], sum[1]) = (sum[0] + out[0], sum[1] + out[1]);
        }
        // 2.5 m 떨어져 닿는다: v = √(2 × 중력 × 2.5)
        let want = 12.0 * 0.6 * ((2.0 * crate::physics::GRAV * 2.5).sqrt() - 3.0);
        assert!((sum[0] - want).abs() < 2.5, "{} / {want}", sum[0]);
        assert_eq!(sum[1], 0.0);
    }

    #[test]
    fn toppling_chunk_crushes_with_its_spin() {
        let mut g = game(vec![piece(6.5)]);
        g.new_chunk(&[0], &[[-0.5, 6.0, -0.5], [0.5, 7.0, 0.5]], None, [0.0; 3], [0.0; 3]);
        // 무게중심에서 4 m 떨어진 조각이 초당 2라디안으로 돈다 = 8 m/s
        g.chunks[0].body.x = [0.0, 2.5, 0.0];
        g.chunks[0].body.w = [2.0, 0.0, 0.0];
        let mut out = Vec::new();
        g.take_crush(&[Target { id: 1, foot: [0.0, 6.0, 0.0], radius: 0.4, height: 1.0 }], &mut out);
        assert_eq!(out, [12.0 * (8.0 - 3.0)]);
    }

    #[test]
    fn wedge_is_shown_above_the_ground() {
        let mut p = piece(0.5);
        (p.hull, p.scale) = (vec![[0.0, -2.0, 0.0], [0.0, 1.0, 0.0]], [1.0, 0.5, 1.0]);
        p.raise_to_ground(&Land::default());
        assert_eq!(p.pos[1], 1.0);
    }
}
