//! 기둥: 세로로 쌓인 조각 한 묶음을 밑변 모서리를 축으로 기울이고 넘긴다.
//!
//! 솔버(physics.rs)와 덩어리(body.rs)는 그대로 둔다. 덩어리는 네모난 받침 위에서 돌아 넘어가는 쪽이 받침의 변으로 끌리는데,
//! 기둥은 바닥에 미리 보인 쪽으로 넘어가야 한다. 그래서 축이 정해진 막대로 따로 셈한다.
//!   서 있음 — 기울기 벡터(방향 × 각). 땅이 무르면 기운 쪽으로 점점 빨리 기운다. 떠밀면 목표 기울기까지 무겁게 간다.
//!             조각의 제자리(home)를 기운 자세로 옮겨 둔다: 재고정·걷기·광선이 보이는 그대로 막힌다.
//!   넘어감 — 부르는 쪽이 `fall`을 불러야만 시작한다. 처음은 느리고 끝이 빠르다. 조각은 덩어리를 탄 것처럼 솔버에서 빠진다.
//!   풀림   — 땅·담·다른 기둥에 닿으면 `outcome`이 서고, 부르는 쪽이 `release`로 조각마다 그 순간의 속도를 주어 솔버에 넘긴다.
//! 기둥이 하나도 없으면 아무 계산도 하지 않는다 (자유 모드·침략·던전).

use crate::body::{self, Quat, V3};
use crate::game::{shrink, Game};
use crate::physics::{ST_ACTIVE, ST_STATIC};
use crate::walls;

const G: f64 = 16.5;
const DEG: f64 = std::f64::consts::PI / 180.0;
const SUB: f64 = 1.0 / 120.0;
/// 평형을 잃는 각 = 실제 균형각 atan(폭/높이)의 이 비율
const LIMIT: f64 = 0.8;
/// 무른 땅에서 기우는 빠르기(초당) = CREEP + GROW × 지금 기울기
const CREEP: f64 = 1.0 * DEG;
const GROW: f64 = 0.22;
/// 무른 땅에 파묻히는 깊이 (m)
const SINK: f64 = 0.16;
/// 솟아오르는 데 걸리는 시간
const RISE: f64 = 0.35;
const FLAT: f64 = 88.5 * DEG;
/// 밑이 이보다 높으면(부서진 자리 위에 남은 윗동) 땅까지 돌지 않고 LOOSE에서 놓아 보낸다
const LOW: f64 = 0.3;
const LOOSE: f64 = 58.0 * DEG;
/// 넘어가며 친 다른 조각의 내구도를 깎는 값 = SMASH × 질량 × 속도
const SMASH: f64 = 14.0;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Outcome {
    None,
    /// 땅에 누웠다
    Land,
    /// 밑동에서 미끄러져 떨어진다
    Loose,
    /// 부수지 못한 것에 부딪혔다
    Blocked,
    /// 선 기둥(번호)에 닿았다. 부르는 쪽이 그 기둥을 넘기거나 이 기둥을 부순다
    Touch(u32),
}

struct Push {
    d: [f64; 2],
    to: f64,
}
struct Fall {
    d: [f64; 2],
    ang: f64,
    om: f64,
    /// 넘어가는 쪽을 벗어난 처음 기울기. 곧 사라진다
    rem: [f64; 2],
    /// 처음부터 맞닿아 있었거나 이미 친 조각
    met: Vec<usize>,
}

pub struct Pillar {
    pub id: u32,
    /// 조각 번호, 밑면 가운데에서 본 자리, 곧게 섰을 때의 자세
    parts: Vec<(usize, V3, Quat)>,
    base: V3,
    /// 밑면의 두 축과 반폭. 둥글면 어느 쪽이든 `half[0]`
    axes: [[f64; 2]; 2],
    half: [f64; 2],
    round: bool,
    pub h: f64,
    /// 이 기둥이 무른 땅에서 기우는 빠르기의 배율
    pub ease: f64,
    pub soft: f64,
    lean: [f64; 2],
    v: [f64; 2],
    push: Option<Push>,
    fall: Option<Fall>,
    up: f64,
    sink: f64,
    pub outcome: Outcome,
}

fn len(a: [f64; 2]) -> f64 {
    (a[0] * a[0] + a[1] * a[1]).sqrt()
}
fn unit(a: [f64; 2]) -> [f64; 2] {
    let l = len(a);
    if l < 1e-9 {
        [0.0, 0.0]
    } else {
        [a[0] / l, a[1] / l]
    }
}
fn dot(a: [f64; 2], b: [f64; 2]) -> f64 {
    a[0] * b[0] + a[1] * b[1]
}
fn smooth(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

impl Pillar {
    /// 밑변의 가운데에서 `d` 쪽 모서리까지
    pub fn width(&self, d: [f64; 2]) -> f64 {
        if self.round {
            self.half[0]
        } else {
            self.half[0] * dot(self.axes[0], d).abs() + self.half[1] * dot(self.axes[1], d).abs()
        }
    }
    /// `d` 쪽으로 기울 때 평형을 잃는 각
    pub fn limit(&self, d: [f64; 2]) -> f64 {
        LIMIT * (2.0 * self.width(d) / self.h).atan()
    }
    pub fn angle(&self) -> f64 {
        self.fall.as_ref().map_or(len(self.lean), |f| f.ang)
    }
    fn heading(&self) -> [f64; 2] {
        match (&self.fall, &self.push) {
            (Some(f), _) => f.d,
            (_, Some(p)) => p.d,
            _ => unit(self.lean),
        }
    }
    /// 그대로 서 있고 다 솟았는가
    pub fn stands(&self) -> bool {
        self.fall.is_none() && self.up >= 1.0
    }

    /// 화면과 규칙이 읽는 값 14개: 번호, 상태(0 솟는 중, 1 섬, 2 넘어감), 기울기 벡터 2, 각, 각속도, 향한 쪽 2, 평형각, 떠밀리는 중, 결과, 닿은 기둥, 솟은 만큼, 높이
    pub fn report(&self, out: &mut Vec<f64>) {
        let d = self.heading();
        let state = if self.fall.is_some() { 2.0 } else if self.up < 1.0 { 0.0 } else { 1.0 };
        let (kind, other) = match self.outcome {
            Outcome::None => (0.0, 0),
            Outcome::Land => (1.0, 0),
            Outcome::Loose => (2.0, 0),
            Outcome::Blocked => (3.0, 0),
            Outcome::Touch(id) => (4.0, id),
        };
        let om = self.fall.as_ref().map_or(0.0, |f| f.om);
        out.extend_from_slice(&[
            self.id as f64, state, self.lean[0], self.lean[1], self.angle(), om, d[0], d[1],
            self.limit(if len(d) > 0.0 { d } else { [1.0, 0.0] }),
            self.push.is_some() as u32 as f64, kind, other as f64, self.up, self.h,
        ]);
    }

    fn stand(&mut self, dt: f64) {
        if self.up < 1.0 {
            self.up = f64::min(1.0, self.up + dt / RISE);
            return;
        }
        let a = len(self.lean);
        if let Some(Push { d, to }) = self.push {
            let (k, c) = (30.0, 2.0 * 30.0_f64.sqrt() * 0.9);
            let mut far = 0.0_f64;
            for i in 0..2 {
                self.v[i] += ((d[i] * to - self.lean[i]) * k - self.v[i] * c) * dt;
                self.lean[i] += self.v[i] * dt;
                far = far.max((d[i] * to - self.lean[i]).abs());
            }
            if far < 0.25 * DEG && len(self.v) < 2.0 * DEG {
                (self.push, self.v) = (None, [0.0; 2]);
            }
        } else if self.soft > 0.0 && a > 1e-6 && a < self.limit(unit(self.lean)) {
            let k = 1.0 + self.soft * (CREEP + GROW * a) * self.ease * dt / a;
            self.lean = [self.lean[0] * k, self.lean[1] * k];
        }
        if self.soft > 0.05 {
            let deep = SINK * self.soft * smooth(0.02, self.limit(unit(self.lean)).max(0.03), len(self.lean));
            self.sink += (deep - self.sink) * f64::min(1.0, dt * 2.0);
        }
    }

    fn topple(&mut self, dt: f64) {
        let Some(d) = self.fall.as_ref().map(|f| f.d) else { return };
        let limit = self.limit(d);
        let h = self.h;
        let f = self.fall.as_mut().unwrap();
        let eff = f64::max(0.03, f.ang - limit * 0.55);
        f.om += 1.5 * G / h * eff.min(std::f64::consts::FRAC_PI_2).sin() * dt;
        f.ang += f.om * dt;
        let k = (-dt * 9.0).exp();
        f.rem = [f.rem[0] * k, f.rem[1] * k];
        self.lean = [d[0] * f.ang + f.rem[0], d[1] * f.ang + f.rem[1]];
        self.sink = f64::min(self.sink, SINK * (1.0 - smooth(0.2, 1.0, f.ang)));
    }

    /// 지금 기울기의 축 점, 회전
    fn frame(&self) -> (V3, Quat) {
        let (a, d) = (len(self.lean), unit(self.lean));
        let w = self.width(d);
        let s = (a / 2.0).sin();
        let drop = self.sink + (1.0 - self.up) * (self.h + 0.2);
        ([self.base[0] + w * d[0], self.base[1] - drop, self.base[2] + w * d[1]], [d[1] * s, 0.0, -d[0] * s, (a / 2.0).cos()])
    }
}

/// 선 기둥 `b`에 기대어 있을 때 `a`가 더 넘어갈 수 있는 각
fn rest_angle(a: &Pillar, d: [f64; 2], b: &Pillar) -> f64 {
    let gap = dot([b.base[0] - a.base[0], b.base[2] - a.base[2]], d) - a.width(d) - b.width(d) * 0.8;
    let lean = b.fall.as_ref().map_or_else(|| f64::max(0.0, dot(b.lean, d)), |f| f.ang);
    let tip = lean + (gap * lean.cos() / a.h).clamp(-1.0, 1.0).asin();
    let top = (gap + b.h * lean.sin()).atan2(b.h * lean.cos());
    if a.h * tip.cos() <= b.h * lean.cos() {
        tip
    } else {
        tip.max(top)
    }
}

impl Game {
    /// 곧게 쌓인 조각들을 기둥 하나로 묶는다. `lean`: 처음 기울기, `up`: 0이면 땅에서 솟아오른다.
    pub fn new_pillar(&mut self, list: &[usize], round: bool, lean: [f64; 2], ease: f64, up: f64) -> u32 {
        if list.is_empty() || list.iter().any(|&i| self.pieces.get(i).is_none_or(|p| p.chunk != 0 || p.pillar != 0)) {
            return 0;
        }
        let low = *list.iter().min_by(|&&a, &&b| self.pieces[a].home[1].total_cmp(&self.pieces[b].home[1])).unwrap();
        let p = &self.pieces[low];
        let base = [p.home[0], p.home[1] - p.half[1], p.home[2]];
        let m = body::quat_mat(p.home_q);
        let (axes, half) = ([unit([m[0], m[6]]), unit([m[2], m[8]])], [p.half[0], p.half[2]]);
        let top = list.iter().map(|&i| self.pieces[i].home[1] + self.pieces[i].half[1]).fold(0.0, f64::max);
        self.last_id += 1;
        let id = self.last_id;
        let parts = list.iter().map(|&i| (i, body::sub(self.pieces[i].home, base), self.pieces[i].home_q)).collect();
        for &i in list {
            let p = &mut self.pieces[i];
            (p.pillar, p.disturbed, p.state, p.vel) = (id, false, ST_STATIC, [0.0; 3]);
        }
        self.pillars.push(Pillar {
            id, parts, base, axes, half, round, ease, lean, up,
            h: top - base[1], soft: 0.0, v: [0.0; 2], push: None, fall: None, sink: 0.0, outcome: Outcome::None,
        });
        self.pose(self.pillars.len() - 1);
        id
    }

    pub fn pillar(&mut self, id: u32) -> Option<&mut Pillar> {
        self.pillars.iter_mut().find(|p| p.id == id)
    }

    /// 선 기둥을 `d` 쪽으로 `to`만큼 기울 때까지 민다 (`to`는 평형각에 대한 비율, `least`는 적어도 기울 각)
    pub fn push_pillar(&mut self, id: u32, d: [f64; 2], to: f64, least: f64) {
        let Some(p) = self.pillar(id) else { return };
        let d = unit(d);
        if !p.stands() || len(d) == 0.0 {
            return;
        }
        let to = f64::min(p.limit(d) * 1.01, f64::max(least, to * p.limit(d)));
        p.push = Some(Push { d, to });
    }

    /// 넘어가기 시작한다. `om`: 처음 각속도
    pub fn fall_pillar(&mut self, id: u32, d: [f64; 2], om: f64) -> bool {
        let Some(at) = self.pillars.iter().position(|p| p.id == id) else { return false };
        let d = unit(d);
        if !self.pillars[at].stands() || len(d) == 0.0 {
            return false;
        }
        let met = self.touching(at);
        let p = &mut self.pillars[at];
        let ang = f64::max(0.0, dot(p.lean, d));
        let rem = [p.lean[0] - d[0] * ang, p.lean[1] - d[1] * ang];
        p.fall = Some(Fall { d, ang, om, rem, met });
        p.push = None;
        for &(i, ..) in &self.pillars[at].parts {
            let p = &mut self.pieces[i];
            if p.pillar == id {
                (p.chunk, p.disturbed, p.state) = (id, true, ST_ACTIVE);
            }
        }
        true
    }

    /// 다른 기둥을 치고 난 뒤처럼 넘어가는 빠르기를 줄인다
    pub fn slow_pillar(&mut self, id: u32, k: f64) {
        if let Some(f) = self.pillar(id).and_then(|p| p.fall.as_mut()) {
            f.om *= k;
        }
    }

    /// `id`가 `d` 쪽으로 넘어가면 처음 부딪힐 기둥 (없으면 0)
    pub fn pillar_meets(&self, id: u32, d: [f64; 2]) -> u32 {
        self.pillars.iter().position(|p| p.id == id).map_or(0, |a| self.meets(a, unit(d)).map_or(0, |b| self.pillars[b].id))
    }
    fn meets(&self, a: usize, d: [f64; 2]) -> Option<usize> {
        let p = &self.pillars[a];
        let mut best = (f64::MAX, None);
        for (i, b) in self.pillars.iter().enumerate() {
            if i == a || b.up < 1.0 || b.base[1] > p.base[1] + p.h * 0.5 {
                continue;
            }
            let to = [b.base[0] - p.base[0], b.base[2] - p.base[2]];
            let (s, l) = (dot(to, d), (to[0] * d[1] - to[1] * d[0]).abs());
            let side = [d[1], -d[0]];
            if s > 0.2 && l < (p.width(side) + b.width(side)) * 0.92 && s - p.width(d) - b.width(d) < p.h * 0.97 && s < best.0 {
                best = (s, Some(i));
            }
        }
        best.1
    }

    /// 기둥을 한 프레임 움직인다
    pub fn step_pillars(&mut self, dt: f64) {
        if self.pillars.is_empty() {
            return;
        }
        let n = f64::max(1.0, (dt / SUB - 0.01).ceil());
        for at in 0..self.pillars.len() {
            self.pillars[at].outcome = Outcome::None;
            if self.pillars[at].fall.is_none() {
                let was = (self.pillars[at].lean, self.pillars[at].sink, self.pillars[at].up);
                for _ in 0..n as usize {
                    self.pillars[at].stand(dt / n);
                }
                if was != (self.pillars[at].lean, self.pillars[at].sink, self.pillars[at].up) {
                    self.pose(at);
                }
                continue;
            }
            for _ in 0..n as usize {
                self.pillars[at].topple(dt / n);
                self.stop(at);
                if self.pillars[at].outcome != Outcome::None {
                    break;
                }
            }
            self.pose(at);
            if self.pillars[at].outcome == Outcome::None && !self.smash(at) {
                self.pillars[at].outcome = Outcome::Blocked;
            }
        }
    }

    /// 넘어가던 기둥이 누웠거나, 미끄러지거나, 다른 기둥에 기대는가
    fn stop(&mut self, at: usize) {
        let p = &self.pillars[at];
        let Some(f) = &p.fall else { return };
        let (d, ang, om) = (f.d, f.ang, f.om);
        let mut set = (ang, om, Outcome::None);
        if let Some(b) = self.meets(at, d) {
            let b = &self.pillars[b];
            let most = rest_angle(p, d, b);
            if ang >= most {
                set = match &b.fall {
                    Some(g) => (most, om.min(g.om.max(0.2)), Outcome::None),
                    None => (most, om, Outcome::Touch(b.id)),
                };
            }
        }
        let high = p.base[1] > LOW;
        let end = if high { LOOSE } else { FLAT };
        if set.0 >= end {
            set = (end, set.1, if high { Outcome::Loose } else { Outcome::Land });
        }
        let p = &mut self.pillars[at];
        let f = p.fall.as_mut().unwrap();
        (f.ang, f.om, p.outcome) = set;
        p.lean = [d[0] * f.ang + f.rem[0], d[1] * f.ang + f.rem[1]];
    }

    /// 조각들을 지금 기울기에 맞춰 놓는다. 서 있으면 제자리까지 옮긴다
    fn pose(&mut self, at: usize) {
        let p = &self.pillars[at];
        let (o, q) = p.frame();
        let (r, falling, id) = (body::quat_mat(q), p.fall.is_some(), p.id);
        let shift = [o[0] - p.base[0], 0.0, o[2] - p.base[2]];
        let spin = p.fall.as_ref().map_or([0.0; 3], |f| [f.d[1] * f.om, 0.0, -f.d[0] * f.om]);
        for k in 0..self.pillars[at].parts.len() {
            let (i, rel, q0) = self.pillars[at].parts[k];
            let arm = body::mul(&r, body::sub(rel, shift));
            let Some(p) = self.pieces.get_mut(i) else { continue };
            if p.pillar != id || (falling && p.chunk != id) {
                continue; // 가르기가 새 조각으로 바꿔 놓은 자리
            }
            p.pos = [o[0] + arm[0], o[1] + arm[1], o[2] + arm[2]];
            p.q = body::quat_mul(q, q0);
            p.changed = true;
            if falling {
                p.vel = body::cross(spin, arm);
            } else {
                (p.home, p.home_q) = (p.pos, p.q);
            }
            self.place(i, 1.0);
        }
    }

    /// 이 기둥에 겹친, 서 있는 다른 조각들. 다른 기둥은 `stop`이 본다
    fn touching(&self, at: usize) -> Vec<usize> {
        let id = self.pillars[at].id;
        let mine: Vec<(V3, V3)> = self.pillars[at].parts.iter().filter(|&&(i, ..)| self.pieces.get(i).is_some_and(|p| p.pillar == id)).map(|&(i, ..)| {
            let p = &self.pieces[i];
            (p.pos, walls::reach(&body::quat_mat(p.q), p.half).map(|e| e * 0.85))
        }).collect();
        (0..self.pieces.len()).filter(|&j| {
            let p = &self.pieces[j];
            if p.disturbed || p.chunk != 0 || p.pillar != 0 {
                return false;
            }
            let e = walls::reach(&body::quat_mat(p.q), p.half);
            mine.iter().any(|(c, h)| (0..3).all(|k| (p.pos[k] - c[k]).abs() < h[k] + e[k]))
        }).collect()
    }

    /// 덮친 조각을 부순다. 부수지 못하는 것이 있으면 false
    fn smash(&mut self, at: usize) -> bool {
        let id = self.pillars[at].id;
        let (mut clear, mut fresh) = (true, self.touching(at));
        let f = self.pillars[at].fall.as_mut().unwrap();
        fresh.retain(|j| !f.met.contains(j));
        f.met.extend(&fresh);
        for j in fresh {
            let x = self.pieces[j].pos;
            let Some((v, m)) = self.pillars[at].parts.iter().filter_map(|&(i, ..)| self.pieces.get(i)).filter(|p| p.pillar == id)
                .map(|p| (body::sub(p.pos, x), p.vel, p.mass)).min_by(|a, b| body::dot(a.0, a.0).total_cmp(&body::dot(b.0, b.0))).map(|(_, v, m)| (v, m)) else { continue };
            if self.wear(j, SMASH * m * body::dot(v, v).sqrt(), false) {
                self.world.impulse(j, v[0] * 0.5, v[1] * 0.3 + 1.0, v[2] * 0.5);
            } else {
                clear = false;
            }
        }
        clear
    }

    /// 기둥을 없앤다. 선 조각은 기운 그대로 제자리가 되고, 넘어가던 조각은 멈춘 채 남는다
    pub fn drop_pillar(&mut self, id: u32) -> Option<Pillar> {
        let at = self.pillars.iter().position(|p| p.id == id)?;
        let p = self.pillars.remove(at);
        for &(i, ..) in &p.parts {
            if let Some(q) = self.pieces.get_mut(i).filter(|q| q.pillar == id) {
                q.pillar = 0;
                if q.chunk == id {
                    q.chunk = 0;
                }
            }
        }
        Some(p)
    }

    /// 아래에서 `k`번째 조각부터 위를 새 기둥으로 나눈다. 둘 다 지금 기운 자세 그대로다 (조각은 아래부터 적혀 있어야 한다)
    pub fn split_pillar(&mut self, id: u32, k: usize) -> u32 {
        let Some(at) = self.pillars.iter().position(|p| p.id == id) else { return 0 };
        if k == 0 || k >= self.pillars[at].parts.len() || !self.pillars[at].stands() {
            return 0;
        }
        self.last_id += 1;
        let new = self.last_id;
        let p = &mut self.pillars[at];
        let mut parts = p.parts.split_off(k);
        let half = parts.first().and_then(|&(i, ..)| self.pieces.get(i)).map_or([0.0; 3], |q| q.half);
        let cut = parts[0].1[1] - half[1];
        // 새 밑면의 가운데가 지금 있는 곳. 그 자리를 축으로 삼으면 자세가 이어진다
        let (o, q) = p.frame();
        let up = body::mul(&body::quat_mat(q), [0.0, cut, 0.0]);
        let base = [p.base[0] + up[0], o[1] + up[1], p.base[2] + up[2]];
        for (i, rel, _) in &mut parts {
            rel[1] -= cut;
            if let Some(q) = self.pieces.get_mut(*i) {
                q.pillar = new;
            }
        }
        let (h, wide) = (p.h - cut, if p.half[0] == half[0] && p.half[1] == half[2] { p.half } else { [half[0], half[2]] });
        p.h = cut;
        let other = Pillar { id: new, parts, base, axes: p.axes, half: wide, round: p.round, h, ease: p.ease, soft: p.soft, lean: p.lean, v: [0.0; 2], push: None, fall: None, up: 1.0, sink: 0.0, outcome: Outcome::None };
        // 밑면이 좁아지면 축도 옮겨 가므로, 그만큼 밑면을 옮겨 자세를 잇는다
        let d = unit(other.lean);
        let (w0, w1) = (p.width(d), other.width(d));
        let r = body::quat_mat(q);
        let slip = |w: f64| { let m = body::mul(&r, [w * d[0], 0.0, w * d[1]]); [w * d[0] - m[0], -m[1], w * d[1] - m[2]] };
        let (a, b) = (slip(w0), slip(w1));
        let mut other = other;
        for k in 0..3 {
            other.base[k] += a[k] - b[k];
        }
        self.pillars.push(other);
        new
    }

    /// 기둥을 조각으로 푼다. 조각마다 그 순간의 속도(ω×r)에 흩어짐을 더한다. `rnd`는 조각마다 0~1 난수 3개
    pub fn release_pillar(&mut self, id: u32, spread: f64, rnd: &[f64]) {
        let Some(at) = self.pillars.iter().position(|p| p.id == id) else { return };
        let mine: Vec<usize> = self.pillars[at].parts.iter().map(|p| p.0).filter(|&i| self.pieces.get(i).is_some_and(|p| p.pillar == id)).collect();
        self.drop_pillar(id);
        for (&i, rnd) in mine.iter().zip(rnd.chunks_exact(3)) {
            let p = &mut self.pieces[i];
            let k = shrink(&body::quat_mat(p.q), p.half);
            for a in 0..3 {
                p.vel[a] += if a == 1 { rnd[1] * spread * 0.4 } else { (rnd[a] - 0.5) * spread };
            }
            (p.disturbed, p.lift, p.state, p.changed) = (true, true, ST_ACTIVE, true);
            let v = p.vel;
            self.place(i, k);
            self.world.impulse(i, v[0], v[1], v[2]);
        }
    }

    /// 되돌리기: 기운 제자리를 곧게 선 자리로 되돌리고 기둥을 잊는다
    pub(crate) fn forget_pillars(&mut self) {
        for p in std::mem::take(&mut self.pillars) {
            for (i, rel, q) in p.parts {
                if let Some(x) = self.pieces.get_mut(i).filter(|x| x.pillar == p.id) {
                    x.pillar = 0;
                    (x.home, x.home_q) = ([p.base[0] + rel[0], p.base[1] + rel[1], p.base[2] + rel[2]], q);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::game::{Piece, Target};
    const DT: f64 = 1.0 / 60.0;
    const Q: Quat = [0.0, 0.0, 0.0, 1.0];

    fn drum(x: f64, y: f64, z: f64) -> Piece {
        Piece { home: [x, y, z], home_q: Q, half: [0.6, 0.6, 0.6], mass: 1.4, scale: [1.0; 3], pos: [x, y, z], q: Q, ..Piece::default() }
    }
    /// 기둥마다 [x, z, 토막 수]
    fn field(posts: &[(f64, f64, usize)]) -> (Game, Vec<u32>) {
        let mut g = Game::new();
        g.clear();
        g.durable = true;
        let mut ids = Vec::new();
        for &(x, z, n) in posts {
            let from = g.pieces.len();
            for k in 0..n {
                g.set_piece(from + k, drum(x, 0.6 + 1.2 * k as f64, z));
                g.set_tough(from + k, 60.0, 1.0);
            }
            ids.push(g.new_pillar(&(from..from + n).collect::<Vec<_>>(), true, [0.0; 2], 1.0, 1.0));
        }
        (g, ids)
    }
    fn run(g: &mut Game, t: f64) {
        for _ in 0..(t / DT) as usize {
            g.step(DT);
            g.step_pillars(DT);
        }
    }
    fn until(g: &mut Game, id: u32) -> Outcome {
        for _ in 0..600 {
            g.step(DT);
            g.step_pillars(DT);
            let o = g.pillar(id).unwrap().outcome;
            if o != Outcome::None {
                return o;
            }
        }
        panic!("멈추지 않음");
    }

    #[test]
    fn splitting_a_leaning_pillar_keeps_every_piece_in_place() {
        let (mut g, id) = field(&[(0.0, 0.0, 5)]);
        g.push_pillar(id[0], [0.6, 0.8], 0.8, 0.0);
        run(&mut g, 1.5);
        let was: Vec<_> = g.pieces.iter().map(|p| (p.pos, p.q)).collect();
        let up = g.split_pillar(id[0], 2);
        assert!(up != 0 && g.pillars.len() == 2);
        run(&mut g, 0.1);
        for at in 0..2 { g.pose(at); }
        for (p, (x, q)) in g.pieces.iter().zip(&was) {
            for k in 0..3 { assert!((p.pos[k] - x[k]).abs() < 1e-6, "{:?} {:?}", p.pos, x); }
            for k in 0..4 { assert!((p.q[k] - q[k]).abs() < 1e-6); }
        }
        assert!(g.fall_pillar(up, [0.6, 0.8], 0.1));
        assert_eq!(until(&mut g, up), Outcome::Loose); // 밑이 2.4 m 위라 땅까지 돌지 않는다
        assert!(g.pillar(id[0]).unwrap().stands());
    }

    #[test]
    fn an_upright_pillar_never_moves_by_itself() {
        let (mut g, id) = field(&[(0.0, 0.0, 5)]);
        let was = g.pieces[4].pos;
        g.pillar(id[0]).unwrap().soft = 1.0;
        run(&mut g, 5.0);
        assert_eq!((g.pieces[4].pos, g.pieces[4].state), (was, ST_STATIC));
    }

    #[test]
    fn soft_ground_leans_it_and_dry_ground_holds_it() {
        let (mut g, id) = field(&[(0.0, 0.0, 5)]);
        g.push_pillar(id[0], [0.0, 1.0], 0.0, 3.0 * DEG);
        run(&mut g, 2.0);
        let a = g.pillar(id[0]).unwrap().angle();
        assert!((a - 3.0 * DEG).abs() < 0.3 * DEG, "{}", a / DEG);
        run(&mut g, 3.0);
        assert_eq!(g.pillar(id[0]).unwrap().angle(), a, "마른 땅에서 더 기움");
        g.pillar(id[0]).unwrap().soft = 1.0;
        run(&mut g, 3.0);
        let p = g.pillar(id[0]).unwrap();
        assert!(p.angle() > a * 1.5 && p.fall.is_none());
        run(&mut g, 20.0);
        let p = g.pillar(id[0]).unwrap();
        assert!(p.stands() && p.angle() < p.limit([0.0, 1.0]) * 1.02, "부르지 않았는데 넘어감");
        // 기운 그대로 길을 막는다: 솔버가 제자리로 되돌리지 않는다
        assert!(g.pieces[4].pos[2] > 0.3 && !g.pieces[4].disturbed);
    }

    #[test]
    fn it_falls_exactly_the_way_it_was_told() {
        for deg in [0.0_f64, 33.0, 45.0, 100.0, 217.0, 351.0] {
            let d = [(deg * DEG).sin(), (deg * DEG).cos()];
            let (mut g, id) = field(&[(3.0, -2.0, 6)]);
            g.push_pillar(id[0], [d[1], -d[0]], 0.3, 0.0); // 옆으로 조금 기운 채 넘어간다
            run(&mut g, 1.0);
            assert!(g.fall_pillar(id[0], d, 0.12) && !g.fall_pillar(id[0], d, 0.12));
            assert_eq!(until(&mut g, id[0]), Outcome::Land);
            let top = g.pieces[5].pos;
            let off = ((top[0] - 3.0) * d[1] - (top[2] + 2.0) * d[0]).atan2((top[0] - 3.0) * d[0] + (top[2] + 2.0) * d[1]);
            assert!(off.abs() < 2.0 * DEG, "{deg}도: {}도 어긋남", off / DEG);
            assert!((top[1] - 0.6).abs() < 0.2, "눕지 않음 {top:?}");
            assert!(g.pieces[5].vel[1] < -5.0 && g.pieces[5].vel[1] < g.pieces[0].vel[1] - 3.0, "끝이 더 빠르지 않음");
            g.release_pillar(id[0], 1.0, &[0.5; 18]);
            assert!(g.pillars.is_empty() && g.pieces.iter().all(|p| p.disturbed && p.chunk == 0 && p.pillar == 0 && p.state == ST_ACTIVE));
            run(&mut g, 4.0);
            assert!(g.pieces.iter().all(|p| p.pos[1] < 1.6), "잔해가 가라앉지 않음");
        }
    }

    #[test]
    fn the_end_of_a_falling_pillar_crushes_harder() {
        let (mut g, id) = field(&[(0.0, 0.0, 6)]);
        g.fall_pillar(id[0], [1.0, 0.0], 0.12);
        let foes = [2.2, 6.0].map(|x| Target { id: x as u32, foot: [x, 0.0, 0.0], radius: 0.4, height: 1.0 });
        let (mut sum, mut out) = ([0.0; 2], Vec::new());
        while g.pillar(id[0]).unwrap().outcome == Outcome::None {
            g.step(DT);
            g.step_pillars(DT);
            g.take_crush(&foes, &mut out);
            sum = [sum[0] + out[0], sum[1] + out[1]];
        }
        assert!(sum[1] > sum[0] * 1.3 && sum[0] > 0.0, "{sum:?}");
    }

    #[test]
    fn it_reports_the_next_pillar_and_waits_for_the_answer() {
        let (mut g, id) = field(&[(0.0, 0.0, 5), (4.0, 0.3, 5), (4.0, 9.0, 5)]);
        assert_eq!((g.pillar_meets(id[0], [1.0, 0.0]), g.pillar_meets(id[0], [-1.0, 0.0])), (id[1], 0));
        g.fall_pillar(id[0], [1.0, 0.0], 0.12);
        assert_eq!(until(&mut g, id[0]), Outcome::Touch(id[1]));
        let a = g.pillar(id[0]).unwrap().angle();
        assert!(a > 15.0 * DEG && a < 50.0 * DEG, "{}", a / DEG);
        g.fall_pillar(id[1], [1.0, 0.0], 0.5);
        g.slow_pillar(id[0], 0.6);
        assert_eq!(until(&mut g, id[1]), Outcome::Land);
        assert!(g.pillar(id[0]).unwrap().angle() > a);
    }

    #[test]
    fn a_worn_out_piece_stays_put_until_the_pillar_goes() {
        let (mut g, _) = field(&[(0.0, 0.0, 5)]);
        let mut broken = Vec::new();
        g.damage_sphere([-0.6, 0.6, 0.0], 1.0, 500.0, 9.0, true, &mut broken);
        assert!(broken.is_empty() && g.pieces[0].hp <= 0.0 && !g.pieces[0].disturbed);
        run(&mut g, 1.0);
        assert_eq!(g.pieces[0].pos, [0.0, 0.6, 0.0]);
    }

    #[test]
    fn weak_things_break_under_it_and_strong_things_stop_it() {
        for (tough, want) in [(20.0, Outcome::Land), (9000.0, Outcome::Blocked)] {
            let (mut g, id) = field(&[(0.0, 0.0, 5)]);
            let n = g.pieces.len();
            g.set_piece(n, drum(4.0, 0.6, 0.0));
            g.set_tough(n, tough, 1.0);
            g.fall_pillar(id[0], [1.0, 0.0], 0.12);
            assert_eq!(until(&mut g, id[0]), want);
            assert_eq!(g.pieces[n].disturbed, want == Outcome::Land);
        }
    }

    #[test]
    fn it_rises_out_of_the_ground_and_a_high_stump_slips() {
        let (mut g, id) = field(&[(0.0, 0.0, 5)]);
        g.forget_pillars();
        let up = g.new_pillar(&[0, 1, 2, 3], true, [0.0; 2], 1.0, 0.0);
        assert!(g.pieces[3].pos[1] < 0.0 && up != id[0]);
        assert!(!g.fall_pillar(up, [1.0, 0.0], 1.0), "솟는 중에 넘어감");
        run(&mut g, 0.5);
        assert!((g.pieces[3].pos[1] - 4.2).abs() < 1e-9);
        g.forget_pillars();
        let high = g.new_pillar(&[2, 3, 4], true, [0.0; 2], 1.0, 1.0);
        g.fall_pillar(high, [0.0, -1.0], 0.12);
        assert_eq!(until(&mut g, high), Outcome::Loose);
    }

    #[test]
    fn reset_stands_everything_up_again() {
        let (mut g, id) = field(&[(0.0, 0.0, 4), (9.0, 0.0, 4)]);
        g.push_pillar(id[0], [1.0, 0.0], 0.8, 0.0);
        g.fall_pillar(id[1], [1.0, 0.0], 0.5);
        run(&mut g, 0.7);
        g.reset();
        assert!(g.pillars.is_empty());
        for (i, p) in g.pieces.iter().enumerate() {
            let want = [if i < 4 { 0.0 } else { 9.0 }, 0.6 + 1.2 * (i % 4) as f64, 0.0];
            assert!((0..3).all(|k| (p.pos[k] - want[k]).abs() < 1e-12 && p.home == p.pos), "{i}: {:?}", p.pos);
        }
    }
}
