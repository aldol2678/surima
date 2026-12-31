/* 마법 그림의 부품: 입자 그림 한 장, 색띠, 흐르는 결, 그리고 묶어 그리는 층. 층 하나가 그리기 한 번이다.
   입자는 태어날 때 한 번 적고 그래픽 칩이 움직인다. 매 프레임 새로 적는 것은 "이번 프레임만" 자리(손끝에 모이는 것, 도는 돌)뿐이다.
   그림은 모두 코드로 그린다. 무엇을 언제 놓는가는 vfx.ts, 표는 vfx-rules.ts */
import R, { type Rng, type Tier } from './vfx-rules.ts';
import common from './shaders/fx-common.glsl';
import warnG from './shaders/fx-warn.glsl';
import spriteV from './shaders/fx-sprite.vert.glsl';
import spriteF from './shaders/fx-sprite.frag.glsl';
import cubeV from './shaders/fx-cube.vert.glsl';
import cubeF from './shaders/fx-cube.frag.glsl';
import markV from './shaders/fx-mark.vert.glsl';
import markF from './shaders/fx-mark.frag.glsl';
import bodyV from './shaders/fx-body.vert.glsl';
import bodyF from './shaders/fx-body.frag.glsl';
import edgeV from './shaders/fx-edge.vert.glsl';
import edgeF from './shaders/fx-edge.frag.glsl';

const { clamp, mix, smooth, TAU, COLS } = R, KEEP = 6, BENT = 8; // KEEP: 한꺼번에 비켜 주는 적의 예고, BENT: 한꺼번에 누운 풀의 자리
const make = (seed: number): Rng => new R.Rng(seed);

/* ============================================================ 입자 그림 한 장: 열여섯 모양 × 네 장 ============================================================
   색은 들어 있지 않다. 한 점에 담긴 것: R 색띠의 자리(0 겉 ~ 1 심), G 흩어지는 차례(작은 곳부터 사라진다), B 결(얼룩), A 가장자리까지의 거리(0.5가 테두리)
   그래서 한 장으로 불도 물도 되고, 크게 늘려도 테두리가 또렷하다 */
type Texel = [number, number]; // 색띠의 자리, 거리 (양수가 안쪽, 칸의 반이 1)
type Draw = (x: number, y: number) => Texel;
function lattice(seed: number, n: number): (x: number, y: number) => number { // 부드러운 얼룩 (n칸마다 되풀이)
  const r = make(seed), g = Array.from({ length: n * n }, () => r.next()), at = (i: number, j: number): number => g[((j % n + n) % n) * n + (i % n + n) % n];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return mix(mix(at(i, j), at(i + 1, j), s), mix(at(i, j + 1), at(i + 1, j + 1), s), t); };
}
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number): [number, number] => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return [Math.hypot(x - ax - dx * t, y - ay - dy * t), t]; };
function flame(k: number, r: Rng): Draw { // 혀 셋이 갈라져 오르는 불길
  const ph = k * 1.7, tongues = [[0.03, 0.93, 0.4, 0.2], [-0.36, 0.42 + 0.2 * (k % 2), 0.27, 0.14], [0.37, 0.22 + 0.24 * ((k + 1) % 2), 0.25, -0.12]].map(([x, top, w, bend]) => ({ x: x, top: (top) - r.next() * 0.1, w: w, bend: bend }));
  return (x, y) => {
    let best = -1, heat = 0;
    for (const t of tongues) {
      const base = -0.55, h = (y - base) / (t.top - base), low = y < base ? Math.sqrt(Math.max(0, 1 - ((base - y) / 0.34) ** 2)) : Math.pow(Math.max(0, 1 - h), 0.72) * (1 + 0.32 * Math.sin(Math.min(1, Math.max(0, h)) * Math.PI));
      const cx = t.x * (1 - 0.35 * clamp(-h, 0, 1)) + t.bend * h * h + 0.1 * Math.sin(h * 5 + ph) * clamp(h, 0, 1), d = t.w * low - Math.abs(x - cx) - Math.max(0, h - 0.97) - (low <= 0 ? 0.05 : 0);
      if (d > best) { best = d; heat = clamp(d / 0.36, 0, 1) * (1.12 - 0.55 * clamp(h, 0, 1)); }
    }
    return [heat, best];
  };
}
function smoke(_k: number, r: Rng): Draw { // 뭉게구름: 공 여럿에 왼쪽 위의 빛
  const balls = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * TAU + r.next(), d = i ? 0.3 + 0.16 * r.next() : 0; return [Math.cos(a) * d, Math.sin(a) * d * 0.9, i ? 0.25 + 0.17 * r.next() : 0.46] as const; });
  return (x, y) => {
    let best = -1, z = 0, shade = 0;
    for (const [a, b, q] of balls) { const dx = x - a, dy = y - b, d = q - Math.hypot(dx, dy); if (d > best) best = d; if (d > 0) { const h = Math.sqrt(q * q - dx * dx - dy * dy); if (h + q * 0.3 > z) { z = h + q * 0.3; shade = (-0.42 * dx + 0.74 * dy + 0.52 * h) / q; } } }
    return [clamp(0.42 + 0.56 * shade, 0.04, 1), best];
  };
}
function spark(k: number): Draw { const w = [0.24, 0.3, 0.2, 0.27][k], l = [0.9, 0.7, 0.92, 0.6][k]; return (x, y) => { const d = 1 - Math.pow(Math.abs(x) / w, 0.9) - Math.pow(Math.abs(y) / l, 0.9); return [clamp(0.3 + d * 1.1, 0, 1), d * w * 0.9]; }; }
function drop(k: number): Draw { // 위가 뾰족한 물방울. 왼쪽에 밝은 빛 자리
  const fat = [0.46, 0.4, 0.52, 0.36][k], tip = [0.9, 0.95, 0.6, 0.85][k];
  return (x, y) => {
    const cy = -0.38, up = (y - cy) / (tip - cy), w = y < cy ? Math.sqrt(Math.max(0, fat * fat - (y - cy) ** 2)) : fat * Math.pow(Math.max(0, 1 - up), 0.8) * (1 + 0.25 * up), d = Math.min(w - Math.abs(x), y < cy ? fat - Math.hypot(x, y - cy) : tip - 0.04 - y);
    const lamp = 1 - Math.hypot((x + fat * 0.36) / 0.13, (y + 0.24) / 0.24), rim = smooth(0.14, 0.02, d) * smooth(0.1, -0.6, y);
    return [clamp(0.42 + 0.22 * (x / fat) * -1 + (lamp > 0 ? 0.6 : 0) + rim * 0.34 - 0.12 * smooth(-0.1, 0.6, y), 0, 1), d];
  };
}
function leaf(k: number): Draw { // 돌아가는 잎: 네 장이 네 각도
  const thin = [1, 0.66, 0.3, 0.8][k], bend = [0.08, 0.2, -0.1, -0.22][k];
  return (x, y) => { const t = (y + 0.9) / 1.8, c = bend * Math.sin(t * Math.PI), w = 0.42 * thin * Math.pow(Math.max(0, Math.sin(clamp(t, 0, 1) * Math.PI)), 0.72) * (1.15 - 0.45 * t), dx = x - c, d = w - Math.abs(dx), vein = Math.abs(dx) < 0.028 || Math.abs(((t * 6 + Math.abs(dx) * 5) % 1) - 0.5) < 0.05 && Math.abs(dx) < w * 0.8; return [clamp((dx < 0 ? 0.82 : 0.52) - (vein ? 0.26 : 0) + t * 0.1, 0, 1), t < 0 || t > 1 ? -0.3 : Math.min(d, 0.3)]; };
}
function rock(_k: number, r: Rng): Draw { // 깎인 면이 있는 돌조각
  const n = 7, pts = Array.from({ length: n }, (_, i) => { const a = (i + r.next() * 0.55) / n * TAU, d = 0.62 + 0.26 * r.next(); return [Math.cos(a) * d, Math.sin(a) * d] as const; }), top = [-0.12 + 0.2 * r.next(), 0.14 + 0.18 * r.next()] as const;
  return (x, y) => {
    let d = 9, face = 0;
    for (let i = 0; i < n; i++) { const a = pts[i] as readonly [number, number], b = pts[(i + 1) % n] as readonly [number, number], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey); d = Math.min(d, (ex * (y - a[1]) - ey * (x - a[0])) / l); const s = (p: readonly [number, number], q: readonly [number, number]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (s(top, a) >= 0 && s(top, b) < 0) face = clamp(0.5 + 0.42 * (-(ey) * -0.5 + ex * -0.85) / l, 0.12, 0.98); }
    return [face, d];
  };
}
function zap(_k: number, r: Rng): Draw { // 번개: 꺾인 줄기와 가지 둘
  const line: [number, number][] = [[(r.next() - 0.5) * 0.3, 0.95]]; for (let i = 1; i < 8; i++) line.push([clamp((r.next() - 0.5) * 0.85 * (i % 2 ? 1 : 0.55) + (i % 2 ? 0.16 : -0.16), -0.5, 0.5), 0.95 - i / 7 * 1.88]);
  const lines = [{ p: line, w: 0.075 }]; for (const at of [2, 4]) { const [x, y] = line[at] as [number, number], s = x > 0 ? 1 : -1; lines.push({ p: [[x, y], [x + s * 0.2, y - 0.22], [x + s * 0.24, y - 0.4], [x + s * 0.42, y - 0.62]], w: 0.045 }); }
  return (x, y) => { let best = -1, heat = 0; for (const { p, w } of lines) for (let i = 0; i + 1 < p.length; i++) { const a = p[i] as [number, number], b = p[i + 1] as [number, number], [d, t] = seg(x, y, a[0], a[1], b[0], b[1]), q = w * (1 - 0.75 * (i + t) / (p.length - 1)) + 0.012 - d; if (q > best) { best = q; heat = clamp(q / w * 1.5, 0, 1); } } return [heat, best * 2]; };
}
function ring(k: number, r: Rng): Draw { // 0 가는 고리, 1 붓자국 고리, 2 바람의 초승달, 3 물 왕관
  const s = r.next() * 6, wob = lattice(77 + k, 8);
  return (x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x), n = wob(a / TAU * 8 + 8, 2.5);
    if (k === 0) { const w = 0.055 + 0.035 * n, q = w - Math.abs(d - 0.82); return [clamp(0.5 + q * 7, 0, 1), q]; }
    if (k === 1) { const w = 0.15 * smooth(0.18, 0.62, n) + 0.02, q = w - Math.abs(d - 0.74 - 0.06 * n); return [clamp(0.25 + q * 6, 0, 1), q]; }
    if (k === 2) { const t = clamp(1 - Math.abs(a - Math.PI / 2) / 1.42, 0, 1), w = 0.17 * Math.pow(t, 1.15), q = Math.min(w - Math.abs(d - 0.76 - w * 0.4), t > 0 ? 1 : -0.2), split = Math.abs(d - 0.76) < 0.016 && t < 0.72 ? 0.05 : 0; return [clamp(0.35 + (d - 0.7) * 2.6 + q * 2.4, 0, 1), q - split]; }
    const teeth = Math.abs(Math.sin(a * 7 + s)) * 0.13 * (0.6 + 0.8 * n), w = 0.075 + teeth * 0.6, q = w - Math.abs(d - 0.7 - teeth * 0.55); return [clamp(0.3 + (d - 0.6) * 2.4, 0, 1), q];
  };
}
function vine(k: number, r: Rng): Draw { // 밑에서 올라가 끝이 말리는 덩굴과 어긋나게 달린 잎
  const ph = k * 1.9 + r.next(), sway = 0.2 + 0.1 * (k % 2), turn = k % 2 ? 1 : -1, path: [number, number][] = [], leaves: [number, number, number, number][] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; path.push([sway * Math.sin(t * 5 + ph) * (0.4 + 0.6 * t), -0.97 + 1.5 * t]); }
  const [tx, ty] = path[14]; for (let i = 1; i <= 9; i++) { const a = i / 9 * 4.6, q = 0.24 * (1 - i / 11); path.push([tx + turn * (0.24 - Math.cos(a) * q), ty + Math.sin(a) * q]); }
  for (const i of [3, 5, 7, 9, 11, 13]) { const s = i % 4 === 1 ? 1 : -1; leaves.push([path[i][0], path[i][1], s * (0.95 + 0.3 * r.next()), 0.4 - 0.014 * i]); }
  return (x, y) => {
    let best = -1, heat = 0; for (let i = 0; i + 1 < path.length; i++) { const [d, t] = seg(x, y, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]), w = mix(0.125, 0.045, (i + t) / path.length), q = w - d; if (q > best) { best = q; heat = 0.3 + 0.4 * clamp(q / w, 0, 1) + (x < path[i][0] ? 0.12 : 0); } }
    for (const [lx, ly, a, l] of leaves) { const dx = x - lx, dy = y - ly, u = (dx * Math.sin(a) + dy * Math.cos(a)) / l, v = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)); if (u < 0 || u > 1) continue; const q = l * 0.46 * Math.pow(Math.sin(u * Math.PI), 0.8) - v; if (q > best) { best = q; heat = v < 0.014 ? 0.4 : 0.72 + 0.2 * u; } }
    return [heat, best * 1.6];
  };
}
function star(k: number): Draw { // 0 네 갈래 빛, 1 통통한 다섯모 별, 2 짧은 네 갈래, 3 여덟 갈래
  if (k === 1) return (x, y) => { const a = Math.atan2(x, y), l = Math.hypot(x, y), s = TAU / 5, f = Math.abs(((a % s) + s * 1.5) % s - s / 2), d = 0.78 * Math.cos(0.62) / Math.cos(0.62 - f) * 0.92 - l * (1 + f * 0.62); return [clamp(0.55 + d * 0.7 + (x + y) * -0.12, 0, 1), d * 0.6]; };
  const L = k === 2 ? 0.66 : 0.98, n = k === 3 ? 0.62 : 0; return (x, y) => { const one = (p: number, q: number, l: number): number => 1 - Math.pow(Math.abs(p) / l, 0.5) - Math.pow(Math.abs(q) / l, 0.5), c = 0.7071, d = Math.max(one(x, y, L), n ? one((x + y) * c, (x - y) * c, n) : -1, (0.13 - Math.hypot(x, y)) * 3); return [clamp(0.45 + d * 1.6, 0, 1), d * 0.32]; };
}
function bubble(k: number, r: Rng): Draw { // 속이 빈 동그라미와 왼쪽 위의 빛. 3은 터진 조각
  const list = k === 2 ? [[-0.24, 0.12, 0.56], [0.46, -0.36, 0.38], [0.36, 0.5, 0.24]] : [[0, 0, [0.86, 0.8, 0, 0.8][k]]], n = 9, s = r.next();
  return (x, y) => {
    if (k === 3) { const l = Math.hypot(x, y), a = Math.atan2(y, x) / TAU * n + s, f = Math.abs(a - Math.floor(a) - 0.5), d = Math.min(0.055 - Math.abs(l - 0.78 - 0.1 * (Math.floor(a) % 2)) * 0.6, (0.28 - f) * l * 0.5); return [0.85, d]; }
    let best = -1, heat = 0; for (const [cx, cy, q] of list) { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), w = 0.045 + 0.035 * Math.max(0, Math.sin(a + 2.4)), rim = w - Math.abs(l - q + w), shine = Math.min(0.055 * (q / 0.8) - Math.abs(l - q * 0.68), (0.5 - Math.abs(a - 2.2)) * 0.3), dot = 0.06 * q - Math.hypot(dx - q * 0.42, dy + q * 0.42), d = Math.max(rim, shine, dot); if (d > best) { best = d; heat = d === rim ? 0.5 + 0.35 * Math.max(0, Math.sin(a + 0.6)) : 1; } }
    return [heat, best * 1.7];
  };
}
function crystal(k: number): Draw { // 길쭉한 여섯모 결정. 세 면의 밝기가 다르다. 3은 쌍결정
  const one = (x: number, y: number, w: number, top: number, low: number): Texel => { const up = y > top - w * 1.5 ? (top - y) / (w * 1.5) * w : w, dn = y < low + w * 0.9 ? (y - low) / (w * 0.9) * w : w, q = Math.min(up, dn, w), d = q - Math.abs(x), u = x / w; return [u < -0.3 ? 0.62 : u < 0.36 ? 0.95 : 0.36, Math.min(d, 0.4)]; };
  const w = [0.3, 0.22, 0.4, 0.24][k]; return (x, y) => { if (k < 3) return one(x, y, w, 0.95, -0.92); const c = 0.94, s = 0.34, a = one(x * c + y * s + 0.14, y * c - x * s, 0.22, 0.88, -0.8), b = one((x - 0.26) * c - y * s, y * c + (x - 0.26) * s + 0.2, 0.18, 0.62, -0.6); return a[1] > b[1] ? a : b; };
}
function wave(k: number, r: Rng): Draw { // 0 같은 사이의 고리 셋, 1 좌우로 열린 호 셋, 2 일렁이는 고리 둘, 3 굵은 고리
  const s = r.next() * 6; return (x, y) => { const l = Math.hypot(x, y), a = Math.atan2(y, x); let best = -1, heat = 0; const list = k === 3 ? [0.8] : k === 2 ? [0.86, 0.6] : [0.9, 0.66, 0.42]; list.forEach((q, i) => { const w = (k === 3 ? 0.09 : 0.052) * (1 - 0.18 * i), p = q + (k === 2 ? 0.045 * Math.sin(a * 9 + s) : 0); let d = w - Math.abs(l - p); if (k === 1) d = Math.min(d, (0.95 - 0.12 * i - Math.abs(Math.abs(a) > Math.PI / 2 ? Math.PI - Math.abs(a) : a)) * 0.4); if (d > best) { best = d; heat = 1 - 0.24 * i; } }); return [heat, best * 1.6]; };
}
function petal(k: number): Draw { // 끝이 살짝 갈라진 꽃잎
  const thin = [1, 0.7, 0.36, 0.86][k], bend = [0.06, -0.14, 0.1, 0.2][k]; return (x, y) => { const t = (y + 0.8) / 1.6, c = bend * Math.sin(t * Math.PI), dx = x - c, w = 0.6 * thin * Math.pow(Math.max(0, Math.sin(Math.pow(clamp(t, 0, 1), 0.72) * Math.PI)), 0.62), cut = Math.max(0, t - 0.82) * (0.5 - Math.min(0.5, Math.abs(dx) * 3)) * 2.4; return [clamp(0.38 + 0.55 * t + (dx < 0 ? 0.12 : -0.04), 0, 1), t < 0 || t > 1 ? -0.3 : Math.min(w - Math.abs(dx) - cut, 0.3)]; };
}
function filing(k: number, r: Rng): Draw { // 쇳가루. 0은 곤두선 무리, 나머지는 바늘 하나
  const list = k === 0 ? Array.from({ length: 7 }, (_, i) => { const u = (i - 3) / 3; return [u * 0.34, -0.96, u * 0.82 + (r.next() - 0.5) * 0.1, 0.86 - 0.5 * u * u - r.next() * 0.2, 0.075]; }) : [[-0.12 * (k - 2), -0.9, 0.12 * (k - 2), 0.9, [0, 0.11, 0.08, 0.14][k]]];
  return (x, y) => { let best = -1, heat = 0; for (const [ax, ay, bx, by, w] of list) { const [d, t] = seg(x, y, ax, ay, bx, by), q = w * (k ? 1 - Math.abs(t * 2 - 1) * 0.85 : 1 - 0.85 * t) - d; if (q > best) { best = q; heat = (x < mix(ax, bx, t) ? 0.85 : 0.4) + 0.15 * t; } } return [heat, best * 2]; };
}
function snow(k: number): Draw { // 여섯 갈래 눈송이. 2는 여섯모 판
  return (x, y) => { const l = Math.hypot(x, y), s = TAU / 6, a = ((Math.atan2(y, x) % s) + s) % s - s / 2, u = l * Math.cos(a), v = Math.abs(l * Math.sin(a)); if (k === 2) return [clamp(0.95 - Math.abs(u - 0.4) * 1.2, 0.3, 1), Math.min(0.72 - u, 0.3)]; let d = Math.min(0.055 - v, 0.92 - u); for (const [q, m] of k === 3 ? [[0.5, 0.26]] : [[0.36, 0.2], [0.62, k ? 0.16 : 0.24]]) { const p = u - q, e = Math.abs(p * 0.866 - v * 0.5), f = p * 0.5 + v * 0.866; if (f > 0 && f < m) d = Math.max(d, 0.042 - e); } d = Math.max(d, 0.16 - l); return [clamp(1 - l * 0.45, 0, 1), d * 1.8]; };
}
const SHAPES: ((k: number, r: Rng) => Draw)[] = [flame, smoke, spark, drop, leaf, rock, zap, ring, vine, star, bubble, crystal, wave, petal, filing, snow];

/* 한 장을 세로 줄(모양)마다 나눠 그린다: 게임을 불러오는 동안 한 줄씩 그려 멈칫하지 않게 하고, 먼저 필요해지면 남은 줄을 한꺼번에 그린다 */
export class Atlas {
  cell: number; w: number; h: number; data: Uint8Array; tex: any; col = 0; ms = 0; big = lattice(5, 64); small = lattice(9, 128); fine = lattice(13, 256);
  constructor(cell: number) { this.cell = cell; this.w = cell * COLS; this.h = cell * 4; this.data = new Uint8Array(this.w * this.h * 4); const t = this.tex = new THREE.DataTexture(this.data, this.w, this.h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; }
  get done(): boolean { return this.col >= COLS; }
  step(): boolean {
    if (this.done) return true; const t0 = performance.now(), { cell, w, data, big, small, fine } = this, col = this.col++, grow = 1.09; // grow: 칸 가장자리에 비운 테
    for (let row = 0; row < 4; row++) {
      const draw = SHAPES[col](row, make(100 + col * 17 + row * 131)), ox = col * 9, oy = row * 9;
      for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
        const x = ((i + 0.5) / cell * 2 - 1) * grow, y = ((j + 0.5) / cell * 2 - 1) * grow, [heat, d] = draw(x, y), k = ((row * cell + j) * w + col * cell + i) * 4; if (d < -0.32) { data[k] = data[k + 3] = 0; data[k + 1] = data[k + 2] = 128; continue; }
        const u = (x + 1) * 2.2 + ox, v = (y + 1) * 2.2 + oy, n = big(u, v) * 0.55 + small(u * 2.3, v * 2.3) * 0.3 + fine(u * 5, v * 5) * 0.15, wipe = clamp((n - 0.5) * 1.5 + 0.5, 0, 1) * 0.72 + 0.28 * clamp(d * 3.4, 0, 1); // 겉부터, 얼룩대로 흩어진다
        data[k] = 255 * clamp(heat, 0, 1); data[k + 1] = 255 * clamp(wipe, 0.02, 1); data[k + 2] = 255 * fine(u * 6, v * 6); data[k + 3] = 255 * clamp(0.5 + d * 1.6, 0, 1);
      }
    }
    this.ms += performance.now() - t0; if (this.done) this.tex.needsUpdate = true; return this.done;
  }
  finish(): void { while (!this.step()); }
}
/* 색띠 한 장: 한 줄이 한 색띠. A는 불투명도 */
const RAMP_W = 64;
function rampTexture(): any {
  const h = R.ROW_KEYS.length, px = new Uint8Array(RAMP_W * h * 4), hex = (s: string): number[] => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  R.ROW_KEYS.forEach((key, j) => { const r = R.RAMPS[key]; for (let i = 0; i < RAMP_W; i++) { const t = i / (RAMP_W - 1) * 4, a = Math.min(3, Math.floor(t)), f = t - a, p = hex(r.c[a]), q = hex(r.c[a + 1]), k = (j * RAMP_W + i) * 4; for (let c = 0; c < 3; c++) px[k + c] = mix(p[c], q[c], f); px[k + 3] = 255 * mix(r.a[a], r.a[a + 1], f); } });
  const t = new THREE.DataTexture(px, RAMP_W, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
/* 흐르는 결 한 장 (되풀이된다): R 구름, G 능선(실 같은 줄), B 거북등, A 잔 얼룩 */
function flowTexture(): any {
  const N = 128, px = new Uint8Array(N * N * 4), r = make(31), a = lattice(1, 4), b = lattice(2, 8), c = lattice(3, 16), d = lattice(4, 32), e = lattice(6, 8), f = lattice(7, 16), G = 7, pts = Array.from({ length: G * G }, () => [r.next(), r.next()]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4, n = a(u * 4, v * 4) * 0.45 + b(u * 8, v * 8) * 0.3 + c(u * 16, v * 16) * 0.25, q = 1 - Math.abs(e(u * 8, v * 8) * 0.65 + f(u * 16, v * 16) * 0.35 - 0.5) * 3.4;
    let d1 = 9, d2 = 9; const gi = Math.floor(u * G), gj = Math.floor(v * G); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const p = pts[((gj + y + G) % G) * G + (gi + x + G) % G], l = Math.hypot(gi + x + p[0] - u * G, gj + y + p[1] - v * G); if (l < d1) { d2 = d1; d1 = l; } else if (l < d2) d2 = l; }
    px[k] = 255 * clamp((n - 0.5) * 1.9 + 0.5, 0, 1); px[k + 1] = 255 * clamp(q, 0, 1); px[k + 2] = 255 * clamp((d2 - d1) * 1.6, 0, 1); px[k + 3] = 255 * d(u * 32, v * 32);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* ============================================================ 묶어 그리는 층 ============================================================ */
export type Uniforms = Record<string, { value: any }>;
function makeUniforms(atlas: Atlas): Uniforms {
  const four = (f: () => any): any[] => Array.from({ length: 4 }, f), none = new THREE.DataTexture(new Uint8Array([0, 128, 0, 255]), 1, 1, THREE.RGBAFormat); none.needsUpdate = true;
  return {
    uTime: { value: 0 }, uAmb: { value: new THREE.Vector3(0.62, 0.6, 0.62) }, uSun: { value: new THREE.Vector3(-0.6, 0.3, 0.74) }, uSunC: { value: new THREE.Vector3(0.72, 0.56, 0.36) }, uGain: { value: new THREE.Vector2(1, 0.2) }, uBlow: { value: new THREE.Vector2() },
    uL: { value: four(() => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: four(() => new THREE.Vector3()) }, uDug: { value: none }, uDugAt: { value: new THREE.Vector3() }, uBentA: { value: Array.from({ length: BENT }, () => new THREE.Vector4()) }, uBentB: { value: Array.from({ length: BENT }, () => new THREE.Vector4()) }, uBentOn: { value: 0 },
    uKeep: { value: Array.from({ length: KEEP }, () => new THREE.Vector4()) }, uKeepR: { value: new Array(KEEP).fill(0) }, uKeepHeight: { value: new Array(KEEP).fill(0) }, uKeepOn: { value: new THREE.Vector2(0, 0) },
    uHero: { value: new THREE.Vector4(0, -99, 0, 0.55) }, uRowK: { value: R.ROW_KEYS.map(k => new THREE.Vector2(R.RAMPS[k].lit, R.RAMPS[k].hot)) },
    uAtlas: { value: atlas.tex }, uRamp: { value: rampTexture() }, uFlow: { value: flowTexture() }, uPixel: { value: 16 },
  };
}
const PRE = { transparent: true, depthWrite: false, blending: 5 /* Custom */, blendSrc: 201 /* One */, blendDst: 205 /* OneMinusSrcAlpha */, blendEquation: 100 /* Add */ }; // 색에 짙음을 미리 곱해, 한 층에서 연기(덮기)와 빛(더하기)이 섞인다

/* 자리표 하나. [0, live): 이번 프레임만, [live, cap): 태어난 차례대로 도는 고리 (넘치면 가장 오래된 것부터 양보한다) */
export class Layer {
  mesh: any; data: Float32Array; buf: any; geo: any; stride: number; cap: number; live: number;
  head = 0; top = 0; quiet = -1; lo = 1e9; hi = -1; now = 0; was = 0; born = 0; owe = 0; owe0 = 1e9; owe1 = -1; // owe: 적었지만 아직 그래픽 칩에 못 보낸 자리. 그리지 않고 여러 걸음을 넘겨도 잃지 않는다
  constructor(shape: any, mat: any, names: string[], cap: number, live: number, order: number) {
    this.stride = names.length * 4; this.cap = cap + live; this.live = live; this.data = new Float32Array(this.cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage); names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0; const m = this.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.buf.onUpload(() => { this.owe = 0; this.owe0 = 1e9; this.owe1 = -1; }); this.reset();
  }
  reset(): void { for (let i = 0; i < this.cap; i++) this.data[i * this.stride + 3] = -1e6; this.head = 0; this.top = 0; this.quiet = -1; this.lo = 0; this.hi = this.cap - 1; this.now = this.was = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
  /* 새 입자의 자리. until: 언제 죽는가 */
  spawn(until: number): number { const span = this.cap - this.live, i = this.live + this.head; this.head = (this.head + 1) % span; if (i >= this.top) this.top = i + 1; if (until > this.quiet) this.quiet = until; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.born++; return i * this.stride; }
  /* 이미 놓은 것을 고쳤다: 다음 걸음에 다시 보낸다 */
  touch(i: number): void { if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; }
  /* 이번 프레임만 보이는 자리. 없으면 -1 */
  flash(): number { return this.now < this.live ? this.now++ * this.stride : -1; }
  flush(time: number): void {
    const b = this.buf, S = this.stride; if (this.quiet < time) { this.head = 0; this.top = 0; }
    for (let i = this.now; i < this.was; i++) this.data[i * S + 3] = -1e6;
    this.owe = Math.max(this.owe, this.now, this.was); this.owe0 = Math.min(this.owe0, this.lo); this.owe1 = Math.max(this.owe1, this.hi); b.clearUpdateRanges();
    if (this.owe) b.addUpdateRange(0, this.owe * S); if (this.owe1 >= this.owe0) b.addUpdateRange(this.owe0 * S, (this.owe1 - this.owe0 + 1) * S); if (this.owe || this.owe1 >= this.owe0) b.needsUpdate = true;
    this.was = this.now; this.now = 0; this.lo = 1e9; this.hi = -1; this.geo.instanceCount = Math.max(this.top, this.was); this.mesh.visible = this.geo.instanceCount > 0;
  }
}
const buffer = (list: number[], index: number[], extra?: number[]): any => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); if (extra) g.setAttribute('normal', new THREE.Float32BufferAttribute(extra, 3)); g.setIndex(index); return g; };
const quad = (): any => buffer([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]);
function sheet(nu: number, nv: number, u0: number): any { const p: number[] = [], x: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(u0 + (1 - u0) * i / nu, j / nv, 0); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; x.push(a, a + 1, b + 1, a, b + 1, b); } return buffer(p, x); }
/* 둥근 통의 면을 뒤쪽(u = 0.5)부터 앞쪽(u = 0, 1) 차례로 그리게 늘어놓는다 */
function back(g: any): any { const x = Array.from(g.index.array as ArrayLike<number>), P = g.attributes.position, far = (i: number): number => Math.abs((P.getX(x[i]) + P.getX(x[i + 1]) + P.getX(x[i + 2])) / 3 - 0.5), t = Array.from({ length: x.length / 3 }, (_, i) => i * 3).sort((a, b) => far(a) - far(b)); g.setIndex(t.flatMap(i => [x[i], x[i + 1], x[i + 2]])); return g; }
const lie = (n: number): any => { const g = sheet(n, n, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) * 2 - 1, 0); return g; }; // 땅에 눕히는 네모: 굽은 땅을 따라 휘도록 잘게 나눈다

const SHAPE = { orb: 0, tail: 1, blade: 2, funnel: 3, column: 4, sheet: 5, panel: 6 } as const;
export class Layers {
  marks: Layer; cubes: Layer; sprites: Layer; edges: Layer; bodies: Layer[]; all: Layer[]; veil: any;
  constructor(u: Uniforms, o: { sprites: number; cubes: number; marks: number; fine: number }) {
    const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 3), two = { ...PRE, side: THREE.DoubleSide }, low = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, head = `#define ROWS ${R.ROW_KEYS.length}\n#define KEEP ${KEEP}\n`;
    /* Raw: 보통의 ShaderMaterial은 장면의 빛 개수나 톤매핑이 바뀔 때마다 새로 번역된다. 이쪽은 어느 방에 가도 한 번 번역한 것을 그대로 쓴다 (머리말은 우리가 적는다) */
    const raw = { glslVersion: THREE.GLSL3 }, both = 'precision highp float; precision highp int; precision highp sampler2D;\n#define texture2D texture\nuniform mat4 viewMatrix; uniform vec3 cameraPosition;\n', vs = both + '#define attribute in\n#define varying out\nuniform mat4 projectionMatrix; in vec3 position; in vec3 normal;\n', fs = both + '#define varying in\nlayout(location = 0) out vec4 outColor;\n#define gl_FragColor outColor\n';
    const material = (v: string, f: string, p: object, own: Uniforms = {}): any => new THREE.RawShaderMaterial({ uniforms: { ...u, ...own }, vertexShader: vs + head + common + warnG + v, fragmentShader: fs + head + 'uniform float uTime;\n' + warnG + f, ...raw, ...p });
    this.marks = new Layer(lie(o.fine), material(markV, markF, { ...two, ...low }), ['iA', 'iB', 'iC'], o.marks, 8, 2);
    this.cubes = new Layer({ index: box.index, attributes: { position: box.attributes.position, normal: box.attributes.normal } }, material(cubeV, cubeF, {}), ['iA', 'iB', 'iC', 'iD', 'iE'], o.cubes, 200, 0);
    this.sprites = new Layer(quad(), material(spriteV, spriteF, two), ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], o.sprites, 160, 4);
    this.edges = new Layer(lie(o.fine), material(edgeV, edgeF, { ...two, ...low }), ['iA', 'iB'], 0, KEEP, 5); // 우리 그림의 맨 위, 적의 예고보다 먼저 그린다
    const shapes = [{ index: null, attributes: { position: ball.attributes.position } }, sheet(2, 12, -1), sheet(28, 6, -1), back(sheet(28, 14, 0)), back(sheet(24, 14, 0)), sheet(2, 12, -1), sheet(20, 8, -1)];
    this.bodies = shapes.map((g, i) => new Layer(g, material(bodyV, bodyF, i === SHAPE.sheet ? { ...two, depthTest: false } : i ? two : PRE, { uShape: { value: i } }), ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], 0, 14, 3));
    /* 가르기의 정적: 세상만 어두워지고, 뒤에 그리는 선과 예고는 그대로 밝다 */
    const veil = this.veil = new THREE.Mesh(quad(), new THREE.RawShaderMaterial({ uniforms: { uK: { value: 0 } }, vertexShader: vs + 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: fs + 'uniform float uK; void main() { gl_FragColor = vec4(vec3(0.13, 0.115, 0.2) * uK, uK); }', ...raw, ...PRE, depthTest: false })); veil.frustumCulled = false; veil.renderOrder = 1; veil.visible = false;
    this.all = [this.marks, this.cubes, this.sprites, this.edges, ...this.bodies];
  }
  flush(time: number): void { for (const l of this.all) l.flush(time); }
  /* 처음 그리는 순간에 셰이더가 마저 번역되어 끊긴다. 층마다 빈 자리 하나씩을 보이지 않게 미리 그린다 */
  warm(draw: () => void): void { for (const l of this.all) { l.geo.instanceCount = 1; l.mesh.visible = true; } this.veil.visible = true; draw(); for (const l of this.all) { l.geo.instanceCount = 0; l.mesh.visible = false; } this.veil.visible = false; }
  get drawn(): number { let n = 0; for (const l of this.all) if (l.mesh.visible) n++; return n + (this.veil.visible ? 1 : 0); }
}
export type Size = Pick<Tier, 'sprites' | 'cubes' | 'marks'> & { fine: number };
export default { Atlas, Layers, makeUniforms, SHAPE, KEEP, BENT };
