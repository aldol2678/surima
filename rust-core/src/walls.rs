//! 고정 벽: 움직이지 않는 상자들과, 그 앞에서 멈추는 몸·잔해·마법.
//!
//! 던전 방의 벽·바닥·제단·기둥 받침이 여기 들어온다. 벽이 하나도 없으면(자유·침략·공방) 아무 일도 하지 않으므로
//! 저장된 기준값과 어긋나지 않는다. 몸은 세로로 선 원기둥이고, 한 걸음을 반지름보다 짧게 나눠 걸어 프레임이 느려도 벽을 뚫지 못한다.
use crate::body::V3;
use crate::physics::Block;
use crate::terrain::Land;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Aabb {
    pub lo: V3,
    pub hi: V3,
}

/// 원기둥 몸: 발밑 가운데에서 반지름 `r`, 키 `h`. `step`보다 낮은 턱은 걸어 오른다
#[derive(Clone, Copy, Debug)]
pub struct Walker {
    pub r: f64,
    pub h: f64,
    pub step: f64,
}

/// 걸은 결과: 새 발밑 자리, 발밑 바닥의 높이, 옆으로 벽에 닿았는가
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Walked {
    pub p: V3,
    pub floor: f64,
    pub bumped: bool,
}

/// 상자 밖으로 밀어내는 가장 짧은 수평 이동. 겹치지 않으면 None
fn push_out(b: &Aabb, p: V3, r: f64) -> Option<(f64, f64)> {
    let (cx, cz) = (p[0].clamp(b.lo[0], b.hi[0]), p[2].clamp(b.lo[2], b.hi[2]));
    let (dx, dz) = (p[0] - cx, p[2] - cz);
    let d2 = dx * dx + dz * dz;
    if d2 >= r * r {
        return None;
    }
    if d2 > 1e-12 {
        let d = d2.sqrt();
        return Some((dx / d * (r - d), dz / d * (r - d)));
    }
    // 가운데가 상자 안에 있다: 가장 가까운 옆면으로
    let out = [(b.lo[0] - r - p[0], 0.0), (b.hi[0] + r - p[0], 0.0), (0.0, b.lo[2] - r - p[2]), (0.0, b.hi[2] + r - p[2])];
    out.into_iter().min_by(|a, b| (a.0.abs() + a.1.abs()).total_cmp(&(b.0.abs() + b.1.abs())))
}

/// 몸을 `d`만큼 움직인다. 벽에 비스듬히 부딪히면 벽을 따라 미끄러진다.
/// 파인 땅(`land`)은 막지 않는다: 발밑이 늘 땅 위로 올라오므로, 아무리 깊은 구덩이에서도 걸어 나올 수 있다.
pub fn walk(solids: &[Aabb], land: &Land, from: V3, d: V3, w: Walker) -> Walked {
    let far = (d[0] * d[0] + d[2] * d[2]).sqrt().max(d[1].abs());
    let n = (far / (w.r * 0.5)).ceil().clamp(1.0, 64.0);
    let (mut p, mut bumped, mut floor) = (from, false, 0.0);
    for _ in 0..n as usize {
        p[0] += d[0] / n;
        p[2] += d[2] / n;
        for _ in 0..4 {
            let (mut moved, y) = (false, p[1]);
            // 뒤에서부터 본다: 방의 벽이 목록 앞에 있어 언제나 마지막에 밀어낸다 (조각과 벽 사이에 끼여도 벽 쪽으로는 파고들지 않는다)
            for b in solids.iter().rev().filter(|b| b.hi[1] > y + w.step && b.lo[1] < y + w.h) {
                if let Some((x, z)) = push_out(b, p, w.r) {
                    p[0] += x;
                    p[2] += z;
                    (moved, bumped) = (true, true);
                }
            }
            if !moved {
                break;
            }
        }
        floor = land.height(p[0], p[2]);
        let top = p[1] + w.step + 1e-9;
        for b in solids.iter().filter(|b| b.hi[1] <= top) {
            if push_out(b, p, w.r * 0.6).is_some() {
                floor = f64::max(floor, b.hi[1]);
            }
        }
        p[1] = f64::max(p[1] + d[1] / n, floor); // 옆으로 걸은 뒤에 내려앉는다: 거꾸로 하면 턱 앞에서 발이 먼저 파묻힌다
    }
    Walked { p, floor, bumped }
}

/// 선분 a→b를 반지름 `r`인 구가 지날 때 처음 닿는 상자: (선분 위의 비율 0~1, 상자 번호)
pub fn ray(solids: &[Aabb], a: V3, b: V3, r: f64) -> Option<(f64, usize)> {
    let mut best: Option<(f64, usize)> = None;
    for (i, s) in solids.iter().enumerate() {
        let (mut t0, mut t1) = (0.0, 1.0);
        for k in 0..3 {
            let (lo, hi, d) = (s.lo[k] - r, s.hi[k] + r, b[k] - a[k]);
            if d.abs() < 1e-12 {
                if a[k] < lo || a[k] > hi {
                    t1 = -1.0;
                }
                continue;
            }
            let (x, y) = ((lo - a[k]) / d, (hi - a[k]) / d);
            t0 = f64::max(t0, x.min(y));
            t1 = f64::min(t1, x.max(y));
        }
        if t0 <= t1 && best.is_none_or(|(t, _)| t0 < t) {
            best = Some((t0, i));
        }
    }
    best
}

/// 회전한 상자의 월드 반치수
pub fn reach(m: &[f64; 9], h: V3) -> V3 {
    [0, 1, 2].map(|a| m[a * 3].abs() * h[0] + m[a * 3 + 1].abs() * h[1] + m[a * 3 + 2].abs() * h[2])
}

/// 잔해 블록이 벽에 파묻혔으면 가장 얕은 쪽으로 밀어내고 그쪽 속도를 되튕긴다.
pub fn contain(walls: &[Aabb], b: &mut Block, ext: V3) {
    for w in walls {
        let (p, mut best) = ([b.x, b.y, b.z], (f64::MAX, 0, 0.0));
        let mut apart = false;
        for k in 0..3 {
            let (down, up) = (p[k] + ext[k] - w.lo[k], w.hi[k] - (p[k] - ext[k]));
            if down <= 0.0 || up <= 0.0 {
                apart = true;
                break;
            }
            let (depth, sign) = if down < up { (down, -1.0) } else { (up, 1.0) };
            if depth < best.0 {
                best = (depth, k, sign);
            }
        }
        if apart {
            continue;
        }
        let (depth, k, s) = best;
        let (pos, vel) = match k {
            0 => (&mut b.x, &mut b.vx),
            1 => (&mut b.y, &mut b.vy),
            _ => (&mut b.z, &mut b.vz),
        };
        *pos += s * depth;
        if *vel * s < 0.0 {
            *vel *= -0.22;
        }
        for v in [&mut b.wx, &mut b.wy, &mut b.wz] {
            *v *= 0.92;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const MAN: Walker = Walker { r: 0.35, h: 1.8, step: 0.45 };
    fn wall() -> Vec<Aabb> {
        vec![Aabb { lo: [5.0, 0.0, -20.0], hi: [6.0, 9.0, 20.0] }, Aabb { lo: [-2.0, 0.0, -2.0], hi: [0.0, 0.4, 2.0] }]
    }

    #[test]
    fn body_never_crosses_a_wall_at_any_frame_rate() {
        for fps in [15.0, 30.0, 60.0, 144.0] {
            for speed in [3.0, 10.5, 40.0] {
                let mut p = [2.0, 0.0, 0.0];
                for _ in 0..(fps * 2.0) as usize {
                    p = walk(&wall(), &Land::default(), p, [speed / fps, 0.0, 2.0 / fps], MAN).p;
                    assert!(p[0] <= 5.0 - MAN.r + 1e-9, "{fps}fps {speed}m/s x={}", p[0]);
                }
                assert!(p[2] > 3.0, "벽을 따라 미끄러지지 않음 z={}", p[2]);
            }
        }
    }

    #[test]
    fn low_step_is_climbed_and_left() {
        let mut p = [2.0, 0.0, 0.0];
        let mut top = 0.0;
        for _ in 0..120 {
            let r = walk(&wall(), &Land::default(), p, [-0.05, -0.1, 0.0], MAN);
            p = r.p;
            top = f64::max(top, p[1]);
            assert!(!r.bumped && p[1] >= r.floor);
        }
        assert_eq!((top, p[1]), (0.4, 0.0));
    }

    #[test]
    fn body_inside_a_box_is_pushed_out() {
        let r = walk(&wall(), &Land::default(), [5.2, 0.0, 0.0], [0.0; 3], MAN);
        assert!(r.bumped && (r.p[0] - 4.65).abs() < 1e-9);
    }

    #[test]
    fn ray_finds_the_nearest_box() {
        let (t, i) = ray(&wall(), [3.0, 1.0, 0.0], [13.0, 1.0, 0.0], 0.0).unwrap();
        assert!(i == 0 && (t - 0.2).abs() < 1e-12);
        assert!(ray(&wall(), [3.0, 1.0, 0.0], [4.5, 1.0, 0.0], 0.2).is_none());
        assert!(ray(&wall(), [3.0, 1.0, 0.0], [4.9, 1.0, 0.0], 0.2).is_some());
    }
}
