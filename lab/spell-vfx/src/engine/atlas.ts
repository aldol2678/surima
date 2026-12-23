/* 입자 그림 한 장: 여덟 모양 × 네 장 (가로 8칸, 세로 4칸). 가져온 그림 없이 코드로 그린다.
 * 색은 들어 있지 않다. 한 점에 담긴 것: R 색띠의 자리(0 겉 ~ 1 심), G 흩어지는 차례(작은 곳부터 사라진다), B 결(얼룩), A 가장자리까지의 거리(0.5가 테두리)
 * 그래서 한 장으로 불도 물도 되고, 크게 늘려도 테두리가 또렷하다. */
import { Rng, clamp, mix, smooth, TAU } from './rng.ts';
import { RAMPS, ROW_KEYS } from './data.ts';

type Texel = [number, number]; // 색띠의 자리, 거리 (양수가 안쪽, 칸의 반이 1)
type Draw = (x: number, y: number) => Texel;

function lattice(seed: number, n: number): (x: number, y: number) => number { // 부드러운 얼룩 (n칸마다 되풀이)
  const r = new Rng(seed), g = Array.from({ length: n * n }, () => r.next()), at = (i: number, j: number) => g[((j % n + n) % n) * n + (i % n + n) % n] as number;
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return mix(mix(at(i, j), at(i + 1, j), s), mix(at(i, j + 1), at(i + 1, j + 1), s), t); };
}
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number): [number, number] => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return [Math.hypot(x - ax - dx * t, y - ay - dy * t), t]; };

/* ---------------- 여덟 모양 ---------------- */
function flame(k: number, r: Rng): Draw { // 혀 셋이 갈라져 오르는 불길
  const ph = k * 1.7, tongues = [[0.03, 0.93, 0.4, 0.2], [-0.36, 0.42 + 0.2 * (k % 2), 0.27, 0.14], [0.37, 0.22 + 0.24 * ((k + 1) % 2), 0.25, -0.12]].map(([x, top, w, bend]) => ({ x: x as number, top: (top as number) - r.next() * 0.1, w: w as number, bend: bend as number }));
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
function spark(k: number): Draw { const w = [0.24, 0.3, 0.2, 0.27][k] as number, l = [0.9, 0.7, 0.92, 0.6][k] as number; return (x, y) => { const d = 1 - Math.pow(Math.abs(x) / w, 0.9) - Math.pow(Math.abs(y) / l, 0.9); return [clamp(0.3 + d * 1.1, 0, 1), d * w * 0.9]; }; }
function drop(k: number): Draw { // 위가 뾰족한 물방울. 왼쪽에 밝은 빛 자리
  const fat = [0.46, 0.4, 0.52, 0.36][k] as number, tip = [0.9, 0.95, 0.6, 0.85][k] as number;
  return (x, y) => {
    const cy = -0.38, up = (y - cy) / (tip - cy), w = y < cy ? Math.sqrt(Math.max(0, fat * fat - (y - cy) ** 2)) : fat * Math.pow(Math.max(0, 1 - up), 0.8) * (1 + 0.25 * up), d = Math.min(w - Math.abs(x), y < cy ? fat - Math.hypot(x, y - cy) : tip - 0.04 - y);
    const lamp = 1 - Math.hypot((x + fat * 0.36) / 0.13, (y + 0.24) / 0.24), rim = smooth(0.14, 0.02, d) * smooth(0.1, -0.6, y);
    return [clamp(0.42 + 0.22 * (x / fat) * -1 + (lamp > 0 ? 0.6 : 0) + rim * 0.34 - 0.12 * smooth(-0.1, 0.6, y), 0, 1), d];
  };
}
function leaf(k: number): Draw { // 돌아가는 잎: 네 장이 네 각도
  const thin = [1, 0.66, 0.3, 0.8][k] as number, bend = [0.08, 0.2, -0.1, -0.22][k] as number;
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
const SHAPES: ((k: number, r: Rng) => Draw)[] = [flame, smoke, spark, drop, leaf, rock, zap, ring];

/* 한 장을 그려 RGBA로 돌려준다. cell: 한 칸의 점 수 */
export function paintAtlas(cell: number): { data: Uint8Array; w: number; h: number } {
  const w = cell * 8, h = cell * 4, data = new Uint8Array(w * h * 4), big = lattice(5, 64), small = lattice(9, 128), fine = lattice(13, 256), grow = 1.09; // grow: 칸 가장자리에 비운 테
  for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) {
    const draw = (SHAPES[col] as (k: number, r: Rng) => Draw)(row, new Rng(100 + col * 17 + row * 131)), ox = col * 9, oy = row * 9;
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
      const x = ((i + 0.5) / cell * 2 - 1) * grow, y = ((j + 0.5) / cell * 2 - 1) * grow, [heat, d] = draw(x, y), k = ((row * cell + j) * w + col * cell + i) * 4, u = (x + 1) * 2.2 + ox, v = (y + 1) * 2.2 + oy;
      const n = big(u, v) * 0.55 + small(u * 2.3, v * 2.3) * 0.3 + fine(u * 5, v * 5) * 0.15, wipe = clamp((n - 0.5) * 1.5 + 0.5, 0, 1) * 0.72 + 0.28 * clamp(d * 3.4, 0, 1); // 겉부터, 얼룩대로 흩어진다
      data[k] = 255 * clamp(heat, 0, 1); data[k + 1] = 255 * clamp(wipe, 0.02, 1); data[k + 2] = 255 * fine(u * 6, v * 6); data[k + 3] = 255 * clamp(0.5 + d * 1.6, 0, 1);
    }
  }
  return { data, w, h };
}
export function atlasTexture(cell: number): any {
  const { data, w, h } = paintAtlas(cell), t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* 색띠 한 장: 한 줄이 한 색띠. A는 불투명도 */
const RAMP_W = 64;
export function rampTexture(): any {
  const h = ROW_KEYS.length, px = new Uint8Array(RAMP_W * h * 4), hex = (s: string) => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  ROW_KEYS.forEach((key, j) => { const r = RAMPS[key]; for (let i = 0; i < RAMP_W; i++) { const t = i / (RAMP_W - 1) * 4, a = Math.min(3, Math.floor(t)), f = t - a, p = hex(r.c[a] as string), q = hex(r.c[a + 1] as string), k = (j * RAMP_W + i) * 4; for (let c = 0; c < 3; c++) px[k + c] = mix(p[c] as number, q[c] as number, f); px[k + 3] = 255 * mix(r.a[a] as number, r.a[a + 1] as number, f); } });
  const t = new THREE.DataTexture(px, RAMP_W, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

/* 흐르는 결 한 장 (되풀이된다): R 구름, G 능선(실 같은 줄), B 거북등, A 잔 얼룩 */
export function flowTexture(): any {
  const N = 128, px = new Uint8Array(N * N * 4), r = new Rng(31), a = lattice(1, 4), b = lattice(2, 8), c = lattice(3, 16), d = lattice(4, 32), e = lattice(6, 8), f = lattice(7, 16), G = 7, pts = Array.from({ length: G * G }, () => [r.next(), r.next()] as const);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4, n = a(u * 4, v * 4) * 0.45 + b(u * 8, v * 8) * 0.3 + c(u * 16, v * 16) * 0.25, q = 1 - Math.abs(e(u * 8, v * 8) * 0.65 + f(u * 16, v * 16) * 0.35 - 0.5) * 3.4;
    let d1 = 9, d2 = 9; const gi = Math.floor(u * G), gj = Math.floor(v * G); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const p = pts[((gj + y + G) % G) * G + (gi + x + G) % G] as readonly [number, number], l = Math.hypot(gi + x + p[0] - u * G, gj + y + p[1] - v * G); if (l < d1) { d2 = d1; d1 = l; } else if (l < d2) d2 = l; }
    px[k] = 255 * clamp((n - 0.5) * 1.9 + 0.5, 0, 1); px[k + 1] = 255 * clamp(q, 0, 1); px[k + 2] = 255 * clamp((d2 - d1) * 1.6, 0, 1); px[k + 3] = 255 * d(u * 32, v * 32);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
