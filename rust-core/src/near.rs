//! 가까운 쌍 찾기: 솔버가 모든 쌍 대신 부딪힐 수 있는 쌍만 견주게 한다. 결과는 모든 쌍을 도는 것과 비트까지 같다.
//!
//! 조각마다 여유를 둔 상자(`fat`)를 두고, 상자끼리 겹치는 쌍만 (i, j) 순서로 적어 둔다. 지키는 약속은 둘이다.
//!   1) 조각의 실제 상자(월드 AABB)는 언제나 자기 `fat` 안에 있다. 아래로는 지지 판정이 보는 틈만큼 더 둔다.
//!   2) `fat`이 겹치는 쌍은 모두 목록에 있다. 겹치지 않는 쌍이 남아 있는 것은 괜찮다(솔버가 다시 견준다).
//! 그래서 목록에 없는 쌍은 견줘도 아무 일이 없는 쌍이다. 조각이 스텝 도중에 `fat`을 벗어나면 그 자리에서 상자를
//! 새로 잡고 새 쌍을 순서에 맞게 끼워 넣으므로(`refit`), 아무리 세게 밀려도 빠뜨리는 쌍이 없다.
//! 상자로 가릴 수 없거나(NaN, 아주 먼 좌표) 한곳에 짓눌려 다시 잡는 일이 너무 잦으면 그 스텝은 모든 쌍을 돈다(`all`).

use crate::physics::{aabb_half, abs, lowest_corners, quat_rows, Block, Rows, SUPPORT_GAP};

/// 여유(m). 크면 목록을 덜 만들고, 작으면 견줄 쌍이 준다
const MARGIN: f64 = 0.1;
/// 상자 비교와 솔버의 식이 반올림으로 어긋날 수 있는 폭보다 넉넉한 값. 좌표가 `FAR` 안이면 어긋남은 1e-9보다 작다
const EPS: f64 = 1e-6;
const FAR: f64 = 1e6;
/// 한 스텝에 상자를 다시 잡는 횟수가 조각 수의 이 배를 넘으면 모든 쌍을 도는 편이 싸다
const REFITS: usize = 2;

/// 자세와 크기로만 정해지는 값들. 한 스텝 안에서는 자세가 변하지 않으므로 한 번만 계산한다
#[derive(Clone, Copy, Debug, Default)]
pub struct Shape {
    key: [u64; 7],
    pub rows: Rows,
    /// 월드 AABB의 반폭
    pub half: (f64, f64, f64),
    /// `lowest_corners`의 결과
    pub low: (f64, f64, f64, f64),
    pub inv_inertia: (f64, f64, f64),
}

#[derive(Clone, Copy, Debug, Default)]
struct Fat {
    lo: [f64; 3],
    hi: [f64; 3],
}

impl Fat {
    fn meets(&self, o: &Fat) -> bool {
        self.lo[0] <= o.hi[0] && o.lo[0] <= self.hi[0] && self.lo[1] <= o.hi[1] && o.lo[1] <= self.hi[1] && self.lo[2] <= o.hi[2] && o.lo[2] <= self.hi[2]
    }
    /// 좌표를 믿을 수 없으면 None
    fn around(b: &Block, s: &Shape) -> Option<Fat> {
        let (p, h) = ([b.x, b.y, b.z], [s.half.0, s.half.1, s.half.2]);
        if !(0..3).all(|k| abs(p[k]) + h[k] < FAR) {
            return None;
        }
        let mut f = Fat::default();
        for k in 0..3 {
            f.lo[k] = p[k] - h[k] - MARGIN;
            f.hi[k] = p[k] + h[k] + MARGIN;
        }
        f.lo[1] -= SUPPORT_GAP;
        Some(f)
    }
    /// 조각의 중심이 이 범위 안에 있으면 실제 상자가 `fat` 안에 있다
    fn room(&self, s: &Shape) -> Fat {
        let h = [s.half.0, s.half.1, s.half.2];
        let mut r = Fat::default();
        for k in 0..3 {
            r.lo[k] = self.lo[k] + h[k] + EPS;
            r.hi[k] = self.hi[k] - h[k] - EPS;
        }
        r.lo[1] += SUPPORT_GAP;
        r
    }
}

fn pair(i: usize, j: usize) -> u64 {
    (i.min(j) as u64) << 32 | i.max(j) as u64
}

/// 목록을 (i, j) 순서로 훑는 자리
pub struct Cursor {
    at: usize,
    added: usize,
    /// 마지막으로 준 쌍
    last: (usize, usize),
}

#[derive(Clone, Debug, Default)]
pub struct Near {
    pub shapes: Vec<Shape>,
    fat: Vec<Fat>,
    room: Vec<Fat>,
    /// 마지막으로 통째로 만든 목록과 그 뒤에 끼워 넣은 쌍. 둘 다 (i, j) 순서다
    pairs: Vec<u64>,
    added: Vec<u64>,
    /// 이번 스텝은 목록을 쓰지 않고 모든 쌍을 돈다
    pub all: bool,
    pub refits: usize,
    // 목록을 만들 때 쓰는 자리. 매번 새로 잡지 않으려고 들고 있다
    order: Vec<u32>,
    sorted: Vec<(Fat, u32)>,
    found: Vec<u64>,
    count: Vec<u32>,
}

impl Near {
    /// 스텝마다 솔버가 돌기 전에 부른다. 지난 스텝 뒤로 조각이 옮겨지거나 바뀌거나 늘었어도 여기서 모두 알아챈다.
    pub fn refresh(&mut self, blocks: &[Block]) {
        let n = blocks.len();
        let mut stale = self.fat.len() != n || self.refits > 0 || self.all;
        self.shapes.resize(n, Shape::default());
        self.fat.resize(n, Fat::default());
        self.room.resize(n, Fat::default());
        for (i, b) in blocks.iter().enumerate() {
            let key = [b.qw, b.qx, b.qy, b.qz, b.hx, b.hy, b.hz].map(f64::to_bits);
            if self.shapes[i].key != key {
                let rows = quat_rows(b.qw, b.qx, b.qy, b.qz);
                self.shapes[i] = Shape { key, rows, half: aabb_half(&rows, b), low: lowest_corners(&rows, b), inv_inertia: b.inv_inertia() };
                self.room[i] = self.fat[i].room(&self.shapes[i]);
            }
            stale |= self.escaped(i, b);
        }
        if stale {
            self.refits = 0;
            self.all = self.rebuild(blocks).is_none();
        }
    }

    /// 조각이 여유를 벗어났는가 (NaN이면 벗어난 것이다)
    fn escaped(&self, i: usize, b: &Block) -> bool {
        let r = &self.room[i];
        !(b.x >= r.lo[0] && b.x <= r.hi[0] && b.y >= r.lo[1] && b.y <= r.hi[1] && b.z >= r.lo[2] && b.z <= r.hi[2])
    }

    /// 한 축으로 정렬해 훑는다. 가장 넓게 퍼진 축을 고르므로 탑 하나만 있어도, 아주 큰 조각이 섞여도 따로 다룰 것이 없다.
    fn rebuild(&mut self, blocks: &[Block]) -> Option<()> {
        let n = blocks.len();
        let (mut sum, mut sq) = ([0.0; 3], [0.0; 3]);
        for (i, b) in blocks.iter().enumerate() {
            let f = Fat::around(b, &self.shapes[i])?;
            self.fat[i] = f;
            self.room[i] = f.room(&self.shapes[i]);
            for k in 0..3 {
                let c = f.lo[k] + f.hi[k];
                sum[k] += c;
                sq[k] += c * c;
            }
        }
        let spread = [0, 1, 2].map(|k| sq[k] - sum[k] * sum[k] / n as f64);
        let axis = (1..3).fold(0, |a, k| if spread[k] > spread[a] { k } else { a });
        // 지난번 순서에서 시작하면 거의 정렬돼 있다
        if self.order.len() != n {
            self.order = (0..n as u32).collect();
        }
        let fat = &self.fat;
        self.order.sort_unstable_by(|&a, &b| fat[a as usize].lo[axis].total_cmp(&fat[b as usize].lo[axis]));
        self.sorted.clear();
        self.sorted.extend(self.order.iter().map(|&i| (fat[i as usize], i)));
        self.found.clear();
        for (k, (a, i)) in self.sorted.iter().enumerate() {
            for (b, j) in &self.sorted[k + 1..] {
                if b.lo[axis] > a.hi[axis] {
                    break;
                }
                if a.meets(b) {
                    self.found.push(pair(*i as usize, *j as usize));
                }
            }
        }
        // (i, j) 순서로: j로 한 번, i로 한 번 세어 늘어놓는다
        self.pairs.resize(self.found.len(), 0);
        self.added.clear();
        spread_by(&self.found, &mut self.pairs, &mut self.count, n, |p| p as u32);
        std::mem::swap(&mut self.found, &mut self.pairs);
        spread_by(&self.found, &mut self.pairs, &mut self.count, n, |p| (p >> 32) as u32);
        Some(())
    }

    /// 스텝 도중에 조각이 옮겨질 때마다 부른다. 목록을 고쳤으면 true.
    pub fn moved(&mut self, i: usize, b: &Block) -> bool {
        let out = !self.all && self.escaped(i, b);
        if out {
            self.refit(i, b);
        }
        out
    }

    /// 벗어난 조각의 상자를 다시 잡고 새로 닿을 수 있는 쌍을 끼워 넣는다.
    #[cold]
    #[inline(never)]
    fn refit(&mut self, i: usize, b: &Block) {
        self.refits += 1;
        let (was, now) = (self.fat[i], Fat::around(b, &self.shapes[i]));
        let Some(f) = now.filter(|_| self.refits <= REFITS * self.fat.len()) else {
            self.all = true;
            return;
        };
        self.fat[i] = f;
        self.room[i] = f.room(&self.shapes[i]);
        for (j, o) in self.fat.iter().enumerate() {
            // 전에도 겹쳤던 쌍은 약속 2)에 따라 이미 목록에 있다
            if j != i && f.meets(o) && !was.meets(o) {
                let p = pair(i, j);
                if let Err(at) = self.added.binary_search(&p) {
                    self.added.insert(at, p);
                }
            }
        }
    }

    pub fn start(&self) -> Cursor {
        Cursor { at: 0, added: 0, last: (0, 0) }
    }
    /// (i, j) 순서로 다음 쌍. 두 목록에 다 있는 쌍도 한 번만 준다.
    pub fn next(&self, c: &mut Cursor) -> Option<(usize, usize)> {
        if self.all {
            let (i, j) = c.last;
            c.last = if j + 1 < self.shapes.len() { (i, j + 1) } else { (i + 1, i + 2) };
            return (c.last.1 < self.shapes.len()).then_some(c.last);
        }
        let a = self.pairs.get(c.at).copied().unwrap_or(u64::MAX);
        let b = self.added.get(c.added).copied().unwrap_or(u64::MAX);
        let p = a.min(b);
        if p == u64::MAX {
            return None;
        }
        c.at += (a == p) as usize;
        c.added += (b == p) as usize;
        c.last = ((p >> 32) as usize, p as u32 as usize);
        Some(c.last)
    }
    /// 훑는 도중에 목록을 고쳤으면 부른다. 지나온 쌍은 건너뛰고, 아직 차례가 오지 않은 새 쌍은 이번에 나온다.
    pub fn resume(&self, c: &mut Cursor) {
        let last = pair(c.last.0, c.last.1);
        c.added = self.added.partition_point(|&p| p <= last);
    }
}

/// 세어 늘어놓기 한 번 (같은 값끼리의 순서는 지킨다)
fn spread_by(from: &[u64], to: &mut [u64], count: &mut Vec<u32>, n: usize, key: impl Fn(u64) -> u32) {
    count.clear();
    count.resize(n + 1, 0);
    for &p in from {
        count[key(p) as usize + 1] += 1;
    }
    for i in 0..n {
        count[i + 1] += count[i];
    }
    for &p in from {
        let at = &mut count[key(p) as usize];
        to[*at as usize] = p;
        *at += 1;
    }
}

/// 모든 쌍을 도는 옛 솔버(all_pairs.rs)와 매 스텝 비트까지 견준다.
#[cfg(test)]
mod tests {
    use crate::body::V3;
    use crate::game::{Game, Piece};
    use crate::physics::{Block, World, DT, ST_ACTIVE, ST_SLEEP, ST_STATIC};
    use crate::walls::Aabb;

    struct Rnd(u64);
    impl Rnd {
        fn next(&mut self) -> f64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            (self.0 >> 11) as f64 / (1u64 << 53) as f64
        }
        fn span(&mut self, a: f64, b: f64) -> f64 {
            a + (b - a) * self.next()
        }
        fn below(&mut self, n: usize) -> usize {
            (self.next() * n as f64) as usize
        }
        fn vec(&mut self, r: f64) -> V3 {
            [self.span(-r, r), self.span(-r, r), self.span(-r, r)]
        }
        fn quat(&mut self) -> [f64; 4] {
            if self.next() < 0.4 {
                return [1.0, 0.0, 0.0, 0.0]; // 건물처럼 반듯한 조각
            }
            let q = [0; 4].map(|_| self.span(-1.0, 1.0));
            let n = q.iter().map(|x| x * x).sum::<f64>().sqrt().max(1e-3);
            q.map(|x| x / n)
        }
    }

    /// 상태의 비트. NaN끼리는 같다고 본다
    fn bits(b: &Block) -> [u64; 19] {
        let v = [b.x, b.y, b.z, b.qw, b.qx, b.qy, b.qz, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, b.hx, b.hy, b.hz, b.fall_timer, b.sleep_timer, b.state as f64];
        v.map(|x| if x.is_nan() { u64::MAX } else { x.to_bits() })
    }
    fn same(new: &World, old: &World, what: &str) {
        assert_eq!(new.blocks.len(), old.blocks.len(), "{what}");
        for (i, (a, b)) in new.blocks.iter().zip(&old.blocks).enumerate() {
            assert!(bits(a) == bits(b), "{what}: 조각 {i}\n새 {a:?}\n옛 {b:?}");
        }
    }

    /// 두 솔버로 같은 장면을 돌린다
    struct Both {
        new: World,
        old: World,
        /// 스텝 도중에 목록을 고친 횟수, 모든 쌍을 돈 스텝 수, 깨어난 조각 수
        seen: [usize; 3],
    }
    impl Both {
        fn new() -> Self {
            let mut w = World::new();
            w.blocks.clear();
            let mut old = w.clone();
            old.all_pairs = true;
            Both { old, new: w, seen: [0; 3] }
        }
        fn each(&mut self, f: impl Fn(&mut World)) {
            f(&mut self.new);
            f(&mut self.old);
        }
        fn add(&mut self, p: V3, q: [f64; 4], h: V3) {
            let i = self.new.blocks.len();
            self.each(|w| w.set_block(i, p[0], p[1], p[2], q[0], q[1], q[2], q[3], h[0], h[1], h[2]));
        }
        fn kick(&mut self, i: usize, v: V3, spin: V3) {
            self.each(|w| {
                w.impulse(i, v[0], v[1], v[2]);
                let b = &mut w.blocks[i];
                (b.wx, b.wy, b.wz) = (spin[0], spin[1], spin[2]);
            });
        }
        fn run(&mut self, steps: usize, what: &str) {
            for k in 0..steps {
                let before = self.new.blocks.iter().filter(|b| b.state == ST_ACTIVE).count();
                self.each(|w| w.step(DT));
                same(&self.new, &self.old, &format!("{what}, 스텝 {k}"));
                self.seen[0] += self.new.near.refits;
                self.seen[1] += self.new.near.all as usize;
                self.seen[2] += self.new.blocks.iter().filter(|b| b.state == ST_ACTIVE).count().saturating_sub(before);
            }
        }
    }

    #[test]
    fn random_scenes() {
        let mut seen = [0; 3];
        for seed in 1..=120u64 {
            let mut r = Rnd(seed.wrapping_mul(0x9e3779b97f4a7c15));
            let mut s = Both::new();
            let (n, wide, high) = (2 + r.below(110), r.span(1.0, 14.0), r.span(0.5, 8.0));
            for _ in 0..n {
                let h = [0; 3].map(|_| r.span(0.08, 0.7));
                let p = [r.span(-wide, wide), h[1] + r.span(0.0, high), r.span(-wide, wide)];
                let q = r.quat();
                s.add(p, q, h);
            }
            for round in 0..5 {
                // 스텝 사이에 게임이 하는 일들: 밀기, 폭발, 옮기기, 크기 바꾸기, 재우기, 더하기, 되돌리기
                for _ in 0..r.below(12) {
                    let (i, v, w) = (r.below(n), r.vec(9.0), r.vec(6.0));
                    s.kick(i, v, w);
                }
                let (c, power) = (r.vec(wide), r.span(2.0, 16.0));
                match r.below(7) {
                    0 => s.each(|w| w.explode(c[0], 0.5, c[2], 5.0, power)),
                    1 => s.each(|w| w.erupt(c[0], c[2], 3.0, power)),
                    2 => s.each(|w| w.knockback(c[0], 0.3, c[2], power * 0.3)),
                    3 => s.each(|w| w.reset()),
                    4 => {
                        let (i, q, h) = (r.below(n), r.quat(), [0; 3].map(|_| r.span(0.05, 1.5)));
                        s.each(|w| w.set_block(i, c[0], c[1].abs(), c[2], q[0], q[1], q[2], q[3], h[0], h[1], h[2]));
                    }
                    5 => {
                        let i = r.below(n);
                        s.each(|w| w.blocks[i].state = ST_SLEEP);
                    }
                    _ => s.add(c, [1.0, 0.0, 0.0, 0.0], [0.3; 3]),
                }
                s.run(12, &format!("시드 {seed}, {round}번째"));
            }
            for k in 0..3 {
                seen[k] += s.seen[k];
            }
        }
        // 비교가 비어 있지 않은지: 스텝 도중 새로 닿는 쌍과 깨어나는 조각이 실제로 있었다
        assert!(seen[0] > 1000 && seen[2] > 1000, "{seen:?}");
    }

    /// 조각 수백 개를 한곳에 욱여넣는다. 서로 크게 밀어내 목록을 버리고 모든 쌍을 도는 길까지 지난다
    #[test]
    fn crammed_into_one_spot() {
        for (seed, wide) in [(5, 0.3), (6, 1.0), (7, 2.5)] {
            let (mut r, mut s) = (Rnd(seed), Both::new());
            for i in 0..260 {
                let p = [r.span(-wide, wide), r.span(0.2, 2.0), r.span(-wide, wide)];
                let (q, h) = (r.quat(), [0; 3].map(|_| r.span(0.15, 0.5)));
                s.add(p, q, h);
                if i % 3 > 0 {
                    s.kick(i, [0.0; 3], [0.0; 3]);
                }
            }
            s.run(60, &format!("몰림 {wide} m"));
            assert!(s.seen[0] > 200, "{:?}", s.seen);
            assert!(wide > 0.5 || s.seen[1] > 0, "모든 쌍을 도는 길을 지나지 않음");
        }
    }

    #[test]
    fn huge_and_thin_pieces() {
        for seed in 1..=12 {
            let (mut r, mut s) = (Rnd(seed * 77), Both::new());
            for i in 0..90 {
                let h = match i % 6 {
                    0 => [r.span(8.0, 40.0), 0.2, r.span(8.0, 40.0)],  // 넓은 판
                    1 => [0.15, r.span(5.0, 20.0), 0.15],              // 긴 기둥
                    2 => [r.span(0.5, 3.0), 0.002, r.span(0.5, 3.0)],  // 종이 같은 판
                    3 => [0.001, 0.001, r.span(0.5, 6.0)],             // 바늘
                    _ => [0.3; 3],
                };
                let p = [r.span(-9.0, 9.0), h[1] + r.span(0.0, 6.0), r.span(-9.0, 9.0)];
                let q = r.quat();
                s.add(p, q, h);
                if r.next() < 0.6 {
                    let (v, w) = (r.vec(5.0), r.vec(4.0));
                    s.kick(i, v, w);
                }
            }
            s.run(50, &format!("크고 얇은 조각, 시드 {seed}"));
        }
    }

    /// 한 스텝에 여유의 수십 배를 움직이는 조각
    #[test]
    fn very_fast_pieces() {
        for (seed, speed) in [(1, 60.0), (2, 400.0), (3, 5000.0), (4, 3e5)] {
            let (mut r, mut s) = (Rnd(seed), Both::new());
            for i in 0..120 {
                let p = [(i % 12) as f64 * 1.01, 0.25 + 0.5 * (i / 12) as f64, 0.0];
                s.add(p, [1.0, 0.0, 0.0, 0.0], [0.5, 0.25, 0.5]);
            }
            for i in 0..25 {
                // 첫 스텝이나 몇 스텝 뒤에 벽 한가운데에 떨어지게 거리를 맞춘다 (아니면 너무 빨라 벽을 건너뛴다)
                let (v, w, steps) = (speed * r.span(0.3, 1.0), r.vec(30.0), (1 + i % 3) as f64);
                s.add([0.4 * i as f64 - v * DT * steps, 1.0 + 0.1 * i as f64, 0.0], [1.0, 0.0, 0.0, 0.0], [0.4; 3]);
                s.kick(120 + i, [v, r.span(-3.0, 3.0), 0.0], w);
            }
            s.run(80, &format!("속도 {speed}"));
            assert!(s.seen[2] > 10, "벽이 맞지 않음 {:?}", s.seen);
        }
    }

    #[test]
    fn broken_numbers_and_far_away_pieces() {
        for bad in [f64::NAN, f64::INFINITY, 1e9, 1e300] {
            let mut s = Both::new();
            s.each(|w| w.layout(1));
            s.each(|w| w.explode(0.0, 1.0, 0.0, 4.0, 8.0));
            s.run(5, "앞");
            s.each(|w| w.blocks[30].x = bad);
            s.run(6, &format!("x = {bad}"));
            assert!(s.seen[1] == 6, "{:?}", s.seen);
            // 되돌리면 목록을 쓰는 길로 돌아온다
            s.each(|w| w.reset());
            s.each(|w| w.explode(0.0, 1.0, 0.0, 4.0, 8.0));
            s.run(20, "되돌린 뒤");
            assert!(s.seen[1] == 6 && !s.new.near.all);
        }
    }

    #[test]
    fn after_reset_and_new_layouts() {
        let mut s = Both::new();
        for (round, kind) in [1, 1, 0, 2, 1].into_iter().enumerate() {
            s.each(|w| w.layout(kind));
            for k in 0..3 {
                s.each(|w| w.explode(0.5 * k as f64, 1.0, 0.0, 5.0, 10.0));
                s.run(40, &format!("배치 {round}, {k}번째"));
                s.each(|w| w.reset());
                s.run(3, "되돌린 직후");
            }
        }
        s.each(|w| w.blocks.truncate(7));
        s.run(5, "줄어든 뒤");
        s.each(|w| w.blocks.clear());
        s.run(2, "빈 세계");
    }

    /* ---- 게임 층: 조각, 가르기 덩어리, 벽, 내구도 ---- */

    /// 기둥 셋과 벽으로 된 방. 두 번째 값은 기둥마다의 조각 번호
    fn hall(old: bool, durable: bool) -> (Game, Vec<Vec<usize>>) {
        let mut g = Game::new();
        g.clear();
        g.world.all_pairs = old;
        g.durable = durable;
        g.walls = vec![Aabb { lo: [4.0, 0.0, -9.0], hi: [5.0, 9.0, 9.0] }, Aabb { lo: [-9.0, 0.0, 3.0], hi: [9.0, 9.0, 4.0] }];
        let (q, mut posts) = ([0.0, 0.0, 0.0, 1.0], Vec::new());
        for post in 0..3 {
            let mut list = Vec::new();
            for k in 0..32 {
                let (i, layer) = (g.pieces.len(), k / 4);
                let p = [post as f64 * 2.4 - 3.0 + 0.5 * (k % 2) as f64, 0.25 + 0.5 * layer as f64, 0.5 * (k / 2 % 2) as f64];
                let supports = if layer > 0 { vec![crate::game::Support::Piece(i - 4)] } else { vec![] };
                g.set_piece(i, Piece { home: p, home_q: q, half: [0.25; 3], mass: 0.6, scale: [1.0; 3], pos: p, q, supports, hull: vec![[-0.25; 3], [0.25; 3]], ..Piece::default() });
                g.set_tough(i, 20.0, 1.0);
                list.push(i);
            }
            posts.push(list);
        }
        (g, posts)
    }
    fn same_game(a: &Game, b: &Game, what: &str) {
        same(&a.world, &b.world, what);
        for (i, (p, o)) in a.pieces.iter().zip(&b.pieces).enumerate() {
            assert!((p.pos, p.q, p.vel, p.state, p.disturbed, p.hp) == (o.pos, o.q, o.vel, o.state, o.disturbed, o.hp), "{what}: 조각 {i}");
        }
    }

    #[test]
    fn cut_pillars_fall_against_the_walls() {
        for durable in [false, true] {
            let ((mut a, posts), (mut b, _)) = (hall(false, durable), hall(true, durable));
            let mut r = Rnd(99);
            for (cut, post) in posts.iter().enumerate() {
                // 비스듬히 자른 기둥 윗부분: 잘린 조각은 크기가 줄고, 덩어리로 날다가 부서진다
                for g in [&mut a, &mut b] {
                    for &i in &post[12..16] {
                        let mut p = g.pieces[i].clone();
                        p.half = [0.25, 0.11, 0.25];
                        g.set_piece(i, p);
                    }
                    let top = &post[12..];
                    let verts: Vec<V3> = top.iter().flat_map(|&i| { let p = g.pieces[i].pos; [[p[0] - 0.25, p[1] - 0.25, p[2] - 0.25], [p[0] + 0.25, p[1] + 0.25, p[2] + 0.25]] }).collect();
                    assert!(g.new_chunk(top, &verts, None, [3.0, 0.5, 2.0 - cut as f64], [0.4, 0.0, -1.5]) != 0);
                }
                let mut released = 0;
                for frame in 0..110 {
                    let done = a.step_chunks(DT);
                    assert_eq!(done, b.step_chunks(DT));
                    if done > 0 {
                        let rnd: Vec<f64> = (0..300).map(|_| r.next()).collect();
                        let ids: Vec<u32> = a.chunks.iter().filter(|c| c.outcome != crate::body::Outcome::Fly).map(|c| c.id).collect();
                        for id in ids {
                            a.release_chunk(id, 1.4, &rnd);
                            b.release_chunk(id, 1.4, &rnd);
                            released += 1;
                        }
                    }
                    if frame == 60 {
                        let c = [r.span(-3.0, 3.0), 1.0, 0.0];
                        a.damage_sphere(c, 2.5, 30.0, 9.0, true, &mut Vec::new());
                        b.damage_sphere(c, 2.5, 30.0, 9.0, true, &mut Vec::new());
                    }
                    a.step(1.0 / 30.0); // 30fps: 한 프레임에 두 스텝
                    b.step(1.0 / 30.0);
                    same_game(&a, &b, &format!("자르기 {cut}, 프레임 {frame}"));
                }
                assert!(released > 0, "덩어리가 부서지지 않음");
            }
            assert!(a.world.blocks.iter().any(|b| b.hx < 0.25), "줄어든 조각이 없음");
            assert!(a.pieces.iter().any(|p| p.pos[0] > 3.0), "벽까지 간 잔해가 없음");
            for g in [&mut a, &mut b] {
                g.calm();
                g.reset();
                g.world.explode(0.0, 1.0, 0.0, 6.0, 12.0);
            }
            for frame in 0..60 {
                a.step(DT);
                b.step(DT);
                same_game(&a, &b, &format!("되돌린 뒤 {frame}"));
            }
            assert!(a.world.blocks.iter().any(|b| b.state != ST_STATIC));
        }
    }
}
