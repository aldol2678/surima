/* 황금 마법진의 문양을 굽는다 (Node 22.18 이상). 그림 도구나 외부 그림 없이 획의 거리만으로 만든다.
     node lab/golden-barrage/tools/seal-art.mts          → assets/seal-*.png, assets/runes-*.png
     node lab/golden-barrage/tools/seal-art.mts --check  → 다시 구운 그림이 커밋된 것과 화소까지 같은지 확인
   화소의 뜻: R 획까지의 거리(0.5가 가장자리), G 둘레로 번지는 빛, B 그려지는 차례(0→1. RUNE부터는 룬이라 가장 늦게 켜진다). 알파는 쓰지 않는다.
   글자 스물두 자는 수리마 룬(src/rune-rules.js)의 이동 여덟, 발동 여덟, 형태 여섯의 뜻을 획으로 옮긴 것이다. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TAU = Math.PI * 2, OUT = path.join(import.meta.dirname, '../assets');
export const SPREAD = 9 / 1024; // 거리 채널이 담는 폭. 문양 반지름(한 칸의 절반)을 1로 본 값의 절반이 아니라, 칸 너비 1에 대한 몫이다
export const RUNE = 0.7; // B가 이보다 크면 룬
type P = readonly [number, number];
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dir = (a: number, r = 1): P => [Math.sin(a) * r, Math.cos(a) * r]; // 0은 위쪽, 시계 방향
const turn = (p: P, a: number): P => { const s = Math.sin(a), c = Math.cos(a); return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c]; };

/* ---------------- 획의 거리 ---------------- */
type Shape = { box: [number, number, number, number]; d(x: number, y: number): number };
const seg = (a: P, b: P, w0: number, w1 = w0): Shape => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9, w = Math.max(w0, w1);
  return { box: [Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w], d: (x, y) => { const h = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1); return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h) - mix(w0, w1, h); } };
};
const ring = (c: P, r: number, w: number): Shape => ({ box: [c[0] - r - w, c[1] - r - w, c[0] + r + w, c[1] + r + w], d: (x, y) => Math.abs(Math.hypot(x - c[0], y - c[1]) - r) - w });
const disc = (c: P, r: number): Shape => ({ box: [c[0] - r, c[1] - r, c[0] + r, c[1] + r], d: (x, y) => Math.hypot(x - c[0], y - c[1]) - r });
/* 활꼴 획. a0에서 a1까지(라디안, 0은 위), 끝으로 갈수록 w1까지 가늘어진다 */
const arc = (c: P, r: number, a0: number, a1: number, w: number, w1 = w): Shape => {
  const span = a1 - a0, mid = (a0 + a1) / 2, e0 = dir(a0, r), e1 = dir(a1, r);
  return { box: [c[0] - r - w, c[1] - r - w, c[0] + r + w, c[1] + r + w], d: (x, y) => {
    const px = x - c[0], py = y - c[1]; let t = Math.atan2(px, py) - mid; t -= TAU * Math.round(t / TAU);
    if (Math.abs(t) <= span / 2) return Math.abs(Math.hypot(px, py) - r) - mix(w, w1, Math.pow(Math.abs(t) / (span / 2), 2));
    return Math.min(Math.hypot(px - e0[0], py - e0[1]), Math.hypot(px - e1[0], py - e1[1])) - w1; } };
};
const poly = (q: readonly P[]): Shape => ({ box: [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))], d: (x, y) => {
  let best = 1e9, inside = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i]!, b = q[j]!, dx = b[0] - a[0], dy = b[1] - a[1], h = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1); best = Math.min(best, Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h)); if ((a[1] > y) !== (b[1] > y) && x < dx * (y - a[1]) / dy + a[0]) inside = !inside; } return inside ? -best : best; } });
const crescent = (c: P, r: number, off: P, r2: number): Shape => ({ box: [c[0] - r, c[1] - r, c[0] + r, c[1] + r], d: (x, y) => Math.max(Math.hypot(x - c[0], y - c[1]) - r, r2 - Math.hypot(x - c[0] - off[0], y - c[1] - off[1])) });
const kite = (c: P, a: number, long: number, wide: number, back = long * 0.45): Shape => poly([[0, long], [wide, 0], [0, -back], [-wide, 0]].map(p => { const q = turn(p as unknown as P, a); return [q[0] + c[0], q[1] + c[1]] as P; }));
const move = (s: Shape, c: P, a: number, k: number): Shape => { const [x0, y0, x1, y1] = s.box, q = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(p => turn(p as unknown as P, a)), co = Math.cos(a), si = Math.sin(a); return { box: [Math.min(...q.map(p => p[0])) * k + c[0], Math.min(...q.map(p => p[1])) * k + c[1], Math.max(...q.map(p => p[0])) * k + c[0], Math.max(...q.map(p => p[1])) * k + c[1]], d: (x, y) => { const px = (x - c[0]) / k, py = (y - c[1]) / k; return s.d(px * co - py * si, px * si + py * co) * k; } }; };

/* ---------------- 글자 스물두 자. 키 2(-1~1), 너비 1.3 안팎 ---------------- */
const W = 0.115, N = 0.05, st = (x0: number, y0: number, x1: number, y1: number, a = W, b = W) => seg([x0, y0], [x1, y1], a, b), dot = (x: number, y: number, r = 0.15) => disc([x, y], r), bow = (x: number, y: number, r: number, a0: number, a1: number, w = W, e = N) => arc([x, y], r, a0 * TAU, a1 * TAU, w, e);
export const GLYPHS: Record<string, Shape[]> = {
  직진: [st(0, -1, 0, 0.95, N), st(0, 1, -0.42, 0.42, W, N), st(0, 1, 0.42, 0.42, W, N), st(-0.3, -0.62, 0.3, -0.62, N, N)],
  추적: [bow(0, 0.3, 0.5, 0.08, 0.92), dot(0, 0.3, 0.14), st(0, -0.2, 0, -1, W, N), st(-0.34, -0.62, 0, -0.86, N, W)],
  왕복: [bow(0, 0.45, 0.42, -0.25, 0.25), bow(0, -0.45, 0.42, 0.25, 0.75), st(-0.42, 0.45, -0.42, -0.2, W, N), st(0.42, -0.45, 0.42, 0.2, W, N), dot(0, 0, 0.12)],
  공전: [ring([0, 0], 0.5, 0.085), dot(0, 0, 0.16), dot(0.36, 0.72, 0.13), dot(-0.36, -0.72, 0.13), st(0.16, 0.9, -0.3, 0.98, W, N), st(-0.16, -0.9, 0.3, -0.98, W, N)],
  분열: [st(0, -1, 0, 1, W, N), st(0, -0.3, -0.52, 0.72, W, N), st(0, -0.3, 0.52, 0.72, W, N), dot(-0.52, 0.86, 0.1), dot(0.52, 0.86, 0.1)],
  부착: [st(-0.36, 1, -0.36, -1, W, N), bow(-0.36, 0.42, 0.52, 0, 0.5), st(-0.36, -0.1, 0.42, -0.9, W, N), dot(0.46, -0.36, 0.11)],
  파동: [bow(-0.02, 0.5, 0.46, 0.5, 1.02), bow(0.02, -0.42, 0.46, 0, 0.52), st(-0.5, 0.98, 0.42, 0.98, N, W), st(0.5, -0.92, -0.42, -0.92, N, W)],
  순간이동: [st(-0.4, 1, -0.4, 0.28, W, N), st(0.4, -0.28, 0.4, -1, N, W), poly([[0, 0.34], [0.24, 0], [0, -0.34], [-0.24, 0]]), st(-0.4, 0.98, 0.12, 0.7, W, N), st(0.4, -0.98, -0.12, -0.7, W, N)],
  도착: [st(0, 1, 0, -0.42, N, W), st(0, -0.5, -0.4, 0.02, W, N), st(0, -0.5, 0.4, 0.02, W, N), st(-0.5, -0.92, 0.5, -0.92)],
  접촉: [st(-0.5, 0.9, 0, 0, N, W), st(0.5, 0.9, 0, 0, N, W), st(-0.5, -0.9, 0, 0, N, W), st(0.5, -0.9, 0, 0, N, W), dot(0, 0.62, 0.12), dot(0, -0.62, 0.12)],
  시간차: [st(-0.46, 0.94, 0.46, 0.94), st(-0.46, -0.94, 0.46, -0.94), st(-0.4, 0.9, 0.34, -0.86, W, N), st(0.4, 0.9, -0.34, -0.86, N, W), dot(0, -0.6, 0.12)],
  접근: [bow(0, -0.9, 0.62, -0.19, 0.19), bow(0, -0.9, 1.14, -0.12, 0.12), dot(0, -0.78, 0.17), st(0, 0.98, 0, 0.5, W, N)],
  젖음: [bow(0, -0.34, 0.46, 0.2, 0.8, W, W), st(0.42, -0.14, 0, 0.98, W, N), st(-0.42, -0.14, 0, 0.98, W, N), bow(0, -0.32, 0.2, 0.3, 0.6, 0.07, 0.03)],
  연소: [st(-0.34, -0.9, -0.44, -0.1, W, N), st(-0.44, -0.1, 0, 1, N, W), st(0, 1, 0.12, 0.3, W, N), st(0.12, 0.3, 0.46, 0.56, N, W), st(0.46, 0.56, 0.34, -0.9, W, N), st(0, -0.9, 0, -0.2, W, N)],
  완충: [st(-0.46, 0.98, -0.46, -0.96, W, W), st(0.46, 0.98, 0.46, -0.96, W, W), st(-0.46, -0.96, 0.46, -0.96), st(-0.18, -0.54, 0.18, -0.54), st(-0.18, -0.1, 0.18, -0.1), st(-0.18, 0.34, 0.18, 0.34, W, N)],
  잔흔: [crescent([-0.04, 0.2], 0.62, [0.26, 0.1], 0.5), dot(0.24, 0.3, 0.12), st(-0.4, -0.74, 0.3, -0.74, N, W), st(-0.1, -1, 0.44, -1, W, N)],
  광선: [st(0, -1, 0, 1, W, W), st(-0.42, 0.7, -0.42, -0.36, W, N), st(0.42, 0.7, 0.42, -0.36, W, N), st(-0.42, 0.7, 0, 1, N, N), st(0.42, 0.7, 0, 1, N, N)],
  부채: [st(0, -0.96, -0.56, 0.5, N, W), st(0, -0.96, 0.56, 0.5, N, W), st(0, -0.96, 0, 0.6, N, W), bow(0, -0.96, 1.72, -0.062, 0.062, W, N), dot(0, -0.94, 0.14)],
  별비: [st(-0.44, 0.94, -0.44, 0.1, N, W), st(0, 0.6, 0, -0.42, N, W), st(0.44, 0.94, 0.44, 0.1, N, W), poly([[0, -0.52], [0.13, -0.74], [0, -1], [-0.13, -0.74]]), dot(-0.44, -0.16, 0.12), dot(0.44, -0.16, 0.12)],
  지뢰: [st(0, 0.72, 0.5, 0), st(0.5, 0, 0, -0.72), st(0, -0.72, -0.5, 0), st(-0.5, 0, 0, 0.72), dot(0, 0, 0.18), st(0, 1, 0, 0.8), st(0, -0.8, 0, -1)],
  마법진: [ring([0, 0], 0.56, 0.075), st(0, 1, 0, -1, N, N), st(-0.48, -0.28, 0.48, -0.28, 0.07, 0.07), st(-0.48, -0.28, 0, 0.56, 0.07, 0.07), st(0.48, -0.28, 0, 0.56, 0.07, 0.07)],
  사슬: [ring([0, 0.5], 0.34, 0.085), ring([0, -0.5], 0.34, 0.085), st(0, 0.36, 0, -0.36), dot(0, 0.98, 0.1), dot(0, -0.98, 0.1)],
};
const LETTERS = Object.values(GLYPHS);
/* 여섯 속성의 표식 (불, 물, 바람, 흙, 번개, 얼음). 테두리의 메달에 들어간다 */
const MARKS: Shape[][] = [
  [st(0, 1, 0.52, -0.1, 0.05, 0.13), arc([0, -0.24], 0.52, TAU * 0.22, TAU * 0.78, 0.13), st(-0.52, -0.1, 0, 1, 0.13, 0.05), st(0, 0.2, 0, -0.5, 0.05, 0.13)],
  [arc([-0.36, 0.34], 0.36, TAU * -0.25, TAU * 0.25, 0.12, 0.06), arc([0.36, 0.34], 0.36, TAU * 0.25, TAU * 0.75, 0.12, 0.06), arc([-0.36, -0.34], 0.36, TAU * -0.25, TAU * 0.25, 0.12, 0.06), arc([0.36, -0.34], 0.36, TAU * 0.25, TAU * 0.75, 0.12, 0.06)],
  [arc([0.1, 0.36], 0.4, TAU * -0.25, TAU * 0.42, 0.12, 0.05), st(-0.8, 0, 0.5, 0, 0.05, 0.12), arc([0.02, -0.44], 0.34, TAU * 0.0, TAU * 0.62, 0.12, 0.05)],
  [st(-0.74, -0.6, 0, 0.8, 0.12), st(0.74, -0.6, 0, 0.8, 0.12), st(-0.74, -0.6, 0.74, -0.6, 0.12), st(-0.3, -0.02, 0.3, -0.02, 0.08)],
  [st(0.3, 0.98, -0.34, 0.06, 0.13, 0.1), st(-0.34, 0.06, 0.32, 0.06, 0.1), st(0.32, 0.06, -0.3, -0.98, 0.1, 0.04)],
  [st(0, 0.95, 0, -0.95, 0.09), st(-0.82, 0.47, 0.82, -0.47, 0.09), st(0.82, 0.47, -0.82, -0.47, 0.09), disc([0, 0], 0.2)],
];

/* ---------------- 그리는 판. 좌표는 문양의 반지름을 1로 잰다 (판의 절반이 1.03) ---------------- */
export const RIM = 1.03;
class Plate {
  w: number; h: number; d: Float32Array; o: Float32Array; near: Float32Array; k: number; spread: number; flat: boolean;
  /* flat: 룬 띠. 가로로 이어지고, 세로 -1~1이 판의 높이다 */
  constructor(w: number, h: number, flat = false) { this.w = w; this.h = h; this.flat = flat; this.k = flat ? h / 2 : w / 2 / RIM; this.spread = SPREAD * (flat ? 2048 : w) * 1; this.d = new Float32Array(w * h).fill(this.spread); this.o = new Float32Array(w * h).fill(0.5); this.near = new Float32Array(w * h).fill(1e9); }
  private each(s: Shape, reach: number, f: (i: number, d: number, x: number, y: number) => void): void {
    const { w, h, k } = this, cx = this.flat ? 0 : w / 2, cy = h / 2, x0 = Math.floor(cx + s.box[0] * k - reach), x1 = Math.ceil(cx + s.box[2] * k + reach), y0 = Math.max(0, Math.floor(cy - s.box[3] * k - reach)), y1 = Math.min(h - 1, Math.ceil(cy - s.box[1] * k + reach));
    for (let j = y0; j <= y1; j++) for (let i = this.flat ? x0 : Math.max(0, x0); i <= (this.flat ? x1 : Math.min(w - 1, x1)); i++) { const x = (i + 0.5 - cx) / k, y = (cy - j - 0.5) / k; f(j * w + ((i % w) + w) % w, s.d(x, y) * k, x, y); }
  }
  /* 획을 더한다. order: 그 자리가 그려지는 차례 */
  add(s: Shape | Shape[], order: (x: number, y: number) => number): this { for (const q of Array.isArray(s) ? s : [s]) this.each(q, this.spread * 3, (i, d, x, y) => { if (d < this.d[i]!) this.d[i] = d; if (d < this.near[i]!) { this.near[i] = d; this.o[i] = order(x, y); } }); return this; }
  /* 둘레를 비운다. 먼저 그린 것이 이 획의 margin 안쪽에서 끊긴다 */
  cut(s: Shape | Shape[], margin: number): this { for (const q of Array.isArray(s) ? s : [s]) this.each(q, this.spread + margin * this.k, (i, d) => { const c = margin * this.k - d; if (c > this.d[i]!) { this.d[i] = Math.min(this.spread, c); if (d < margin * this.k * 0.6) this.near[i] = 1e9; } }); return this; }
  letter(g: Shape[], c: P, a: number, size: number, order: number): this { return this.add(g.map(s => move(s, c, a, size)), () => order); }
  /* RGB 화소로 */
  pixels(): Uint8Array {
    const { w, h, d, o } = this, ink = new Float32Array(w * h); for (let i = 0; i < ink.length; i++) ink[i] = clamp(0.5 - d[i]!, 0, 1);
    const u = this.flat ? 2048 / 1024 : w / 1024, near = blur(ink, w, h, 3.2 * u, this.flat), wide = blur(ink, w, h, 13 * u, this.flat), out = new Uint8Array(w * h * 3);
    for (let i = 0; i < ink.length; i++) { out[i * 3] = Math.round(clamp(0.5 - 0.5 * d[i]! / this.spread, 0, 1) * 255); out[i * 3 + 1] = Math.round(clamp(1 - Math.exp(-(near[i]! * 0.95 + wide[i]! * 1.25)), 0, 1) * 255); out[i * 3 + 2] = Math.round(clamp(o[i]!, 0, 1) * 255); }
    return out;
  }
}
/* 상자 흐림 세 번이면 가우스에 가깝다 */
function blur(src: Float32Array, w: number, h: number, sigma: number, wrap: boolean): Float32Array {
  let a = Float32Array.from(src), b = new Float32Array(src.length); const r = Math.max(1, Math.round(sigma * 0.95)), n = 2 * r + 1;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) { const at = (x: number) => wrap ? a[y * w + ((x % w) + w) % w]! : x < 0 || x >= w ? 0 : a[y * w + x]!; let s = 0; for (let x = -r; x <= r; x++) s += at(x); for (let x = 0; x < w; x++) { b[y * w + x] = s / n; s += at(x + r + 1) - at(x - r); } }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) { const at = (y: number) => y < 0 || y >= h ? 0 : a[y * w + x]!; let s = 0; for (let y = -r; y <= r; y++) s += at(y); for (let y = 0; y < h; y++) { b[y * w + x] = s / n; s += at(y + r + 1) - at(y - r); } }
    [a, b] = [b, a];
  } return a;
}

/* ---------------- 차례 ---------------- */
const O: P = [0, 0], angle = (x: number, y: number) => { const a = Math.atan2(x, y) / TAU; return a < 0 ? a + 1 : a; };
const sweep = (a: number, b: number, n = 1, off = 0) => (x: number, y: number) => mix(a, b, (((angle(x, y) + off) * n) % 1 + 1) % 1); // n군데에서 함께 그려 나간다
const out = (a: number, b: number, r0: number, r1: number) => (x: number, y: number) => mix(a, b, clamp((Math.hypot(x, y) - r0) / (r1 - r0), 0, 1));
const rune = (i: number, n: number) => mix(RUNE + 0.03, 0.99, i / Math.max(1, n - 1));

/* 0. 테두리: 끊긴 굵은 고리, 룬 서른여섯 자, 눈금 백마흔넷, 여섯 속성의 메달 */
function border(p: Plate): void {
  const med = Array.from({ length: 6 }, (_, i) => dir(i / 6 * TAU, 0.872));
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, half = TAU / 12 - 0.135; p.add(arc(O, 0.978, a - half, a + half, 0.0125, 0.0045), sweep(0, 0.3, 6)); for (const s of [-1, 1]) p.add(kite(dir(a + s * (half + 0.028), 0.978), a + s * (half + 0.028) + s * TAU / 4, 0.024, 0.011), () => 0.3); p.add(kite(dir(a, 0.978), a, 0.036, 0.018, 0.03), () => 0.16); }
  p.add([ring(O, 0.944, 0.0028), ring(O, 0.803, 0.0046)], sweep(0.05, 0.42, 3)).add(ring(O, 0.789, 0.002), sweep(0.1, 0.46, 3, 0.5)).add(ring(O, 0.722, 0.0058), sweep(0.14, 0.5, 2));
  for (let i = 0; i < 144; i++) { const a = i / 144 * TAU, big = i % 12 === 0, mid = i % 4 === 0, r0 = 0.779, l = big ? 0.043 : mid ? 0.026 : 0.014; p.add(seg(dir(a, r0), dir(a, r0 - l), big ? 0.0046 : mid ? 0.003 : 0.0019, 0.0012), sweep(0.2, 0.62, 2)); }
  let n = 0; for (let s = 0; s < 6; s++) for (let j = 0; j < 6; j++) { const a = (s + (j + 1.32) / 7.64) / 6 * TAU; p.letter(LETTERS[(s * 7 + j * 5) % LETTERS.length]!, dir(a, 0.8735), a, 0.0445, rune(n++, 36)); if (j < 5) p.add(disc(dir(a + TAU / 6 / 7.64 / 2, 0.8735), 0.0038), () => 0.55); }
  med.forEach((c, i) => { p.cut(disc(c, 0.1), 0.012).add(ring(c, 0.1, 0.0062), () => 0.5).add(ring(c, 0.083, 0.0024), () => 0.54); p.add(MARKS[i]!.map(s => move(s, c, i / 6 * TAU, 0.052)), () => rune(i * 6, 36)); for (const s of [-1, 1]) p.add(kite(dir(i / 6 * TAU, 0.872 + s * 0.121), i / 6 * TAU + (s < 0 ? Math.PI : 0), 0.026, 0.011), () => 0.58); });
}
/* 얽힌 띠: 두 줄짜리 끈이 서로 위아래로 엇갈린다. 꼭짓점이 n, 건너뛰기가 k인 별 */
function weave(p: Plate, n: number, k: number, r: number, wide: number, line: number, order: (x: number, y: number) => number, off = 0): void {
  const pt = (i: number) => dir((i / n) * TAU + off, r), S = Array.from({ length: n }, (_, i) => [pt(i), pt(i + k)] as [P, P]);
  const edge = (a: P, b: P, s: number): Shape => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * wide * s, ny = (b[0] - a[0]) / l * wide * s; return seg([a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], line); };
  for (const [a, b] of S) p.add([edge(a, b, 1), edge(a, b, -1)], order);
  // 만나는 곳마다 한쪽을 위로 올린다. 한 끈을 따라가면 위아래가 번갈아 나온다
  S.forEach(([a, b], i) => { const hits = S.map(([c, d], j) => { if (j === i) return null; const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], q = x1 * y2 - y1 * x2; if (Math.abs(q) < 1e-6) return null; const t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / q, u = ((c[0] - a[0]) * y1 - (c[1] - a[1]) * x1) / q; return t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98 ? t : null; }).filter((t): t is number => t !== null).sort((x, y) => x - y);
    hits.forEach((t, h) => { if (h % 2) return; const m: P = [mix(a[0], b[0], t), mix(a[1], b[1], t)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, at = (e: number): P => [m[0] + ux * e, m[1] + uy * e], e = wide * 1.5, g = wide * 1.55 + line * 2; p.cut(seg(at(-e), at(e), wide * 0.6), wide * 0.75 + line * 1.2).add([edge(at(-e - g), at(e + g), 1), edge(at(-e - g), at(e + g), -1)], order); }); });
}
/* 1. 별 얽힘: {12/5}의 가는 별 위에 {8/3}의 굵은 끈, 꼭짓점마다 작은 고리 */
function star(p: Plate): void {
  p.add(ring(O, 0.982, 0.006), sweep(0, 0.4, 4)).add(ring(O, 0.955, 0.0022), sweep(0.05, 0.45, 4, 0.5));
  for (let i = 0; i < 12; i++) p.add(seg(dir(i / 12 * TAU + TAU / 24, 0.95), dir((i + 5) / 12 * TAU + TAU / 24, 0.95), 0.0017), out(0.1, 0.5, 0.95, 0.2));
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; p.add(arc(dir(a, 0.985), 0.3, a + Math.PI - TAU * 0.215, a + Math.PI + TAU * 0.215, 0.0052, 0.002), out(0.2, 0.5, 0.95, 0.6)); p.add(arc(dir(a, 0.985), 0.268, a + Math.PI - TAU * 0.2, a + Math.PI + TAU * 0.2, 0.0018), out(0.24, 0.52, 0.95, 0.6)); }
  weave(p, 8, 3, 0.9, 0.0145, 0.0038, out(0.08, 0.6, 0.9, 0.3));
  p.cut(disc(O, 0.33), 0.012).add([ring(O, 0.34, 0.006), ring(O, 0.318, 0.002)], sweep(0.4, 0.64, 2));
  for (let i = 0; i < 48; i++) p.add(disc(dir(i / 48 * TAU, 0.329), i % 6 ? 0.0024 : 0.0056), () => 0.62);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = dir(a, 0.9); p.cut(disc(c, 0.056), 0.01).add([ring(c, 0.056, 0.0052), ring(c, 0.044, 0.0018)], () => 0.6).letter(LETTERS[(i * 3 + 1) % LETTERS.length]!, c, a, 0.028, rune(i, 16)); const m = dir(a + TAU / 16, 0.798); p.letter(LETTERS[(i * 5 + 16) % LETTERS.length]!, m, a + TAU / 16, 0.042, rune(i + 8, 16)); p.add(kite(dir(a + TAU / 16, 0.9), a + TAU / 16, 0.034, 0.013), () => 0.56); }
}
/* 2. 가운데: 겹친 고리의 장미 무늬, 작은 룬 띠, 별을 안은 초승달 (주인공의 옷에 있는 달) */
function heart(p: Plate): void {
  p.add(ring(O, 0.984, 0.0072), sweep(0, 0.36, 3)).add(ring(O, 0.842, 0.0072), sweep(0.05, 0.4, 3, 0.5)).add(ring(O, 0.82, 0.0026), sweep(0.05, 0.4, 3, 0.5));
  for (let i = 0; i < 20; i++) { const a = (i + 0.5) / 20 * TAU; p.letter(LETTERS[(i * 9 + 4) % LETTERS.length]!, dir(a, 0.913), a, 0.0465, rune(i, 20)); }
  for (let i = 0; i < 16; i++) p.add(ring(dir(i / 16 * TAU, 0.405), 0.405, 0.0028), out(0.12, 0.52, 0.81, 0.1));
  p.cut(disc(O, 0.4), 0.014).add([ring(O, 0.405, 0.0085), ring(O, 0.375, 0.0028)], sweep(0.36, 0.6, 2));
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = dir(a, 0.81); p.add(disc(c, 0.0125), () => 0.46); p.add(kite(dir(a + TAU / 32, 0.434), a + TAU / 32, 0.052, 0.014, 0.018), () => 0.52); }
  p.add(crescent([-0.035, 0], 0.292, [0.108, 0.052], 0.232), out(0.55, 0.69, 0.3, 0)); // 초승달
  const c: P = [0.082, 0.042]; for (let i = 0; i < 8; i++) p.add(kite(c, i / 8 * TAU, i % 2 ? 0.092 : 0.158, 0.021, 0.02), () => 0.99); p.cut(disc(c, 0.022), 0.0).add(ring(c, 0.03, 0.007), () => 0.99);
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; p.add(seg(dir(a, 0.366), dir(a, i % 3 ? 0.35 : 0.334), 0.0032, 0.0018), sweep(0.5, 0.66)); }
}
/* 3. 포문: 작게 보여도 읽히도록 획이 굵다. 가운데는 광선이 나올 자리라 비어 있다 */
function gate(p: Plate): void {
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; p.add(arc(O, 0.962, a - TAU / 8 + 0.12, a + TAU / 8 - 0.12, 0.021, 0.009), sweep(0, 0.3, 4)); p.add(kite(dir(i / 4 * TAU, 0.962), i / 4 * TAU, 0.05, 0.03, 0.05), () => 0.3); }
  p.add(ring(O, 0.9, 0.006), sweep(0.05, 0.4, 2)).add(ring(O, 0.66, 0.011), sweep(0.1, 0.45, 2, 0.5));
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; p.letter(LETTERS[(i * 5 + 16) % LETTERS.length]!, dir(a, 0.782), a, 0.0745, rune(i, 12)); }
  weave(p, 6, 2, 0.645, 0.021, 0.0068, out(0.2, 0.6, 0.65, 0.3), TAU / 12);
  p.cut(disc(O, 0.25), 0.02).add(ring(O, 0.262, 0.0135), sweep(0.4, 0.65, 2)).add(ring(O, 0.205, 0.0052), sweep(0.4, 0.65, 2, 0.5));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; p.add(kite(dir(a, 0.262), a + Math.PI, i % 2 ? 0.07 : 0.105, 0.015, 0.02), () => 0.68); }
}
/* 룬 띠: 고리를 두르는 띠. 굵은 룬 열여섯 자와 위아래의 테 */
function band(p: Plate, seed: number): void {
  const L = p.w / p.k, n = 16, o = (x: number) => ((x / L) % 1 + 1) % 1 * 0.6;
  for (const s of [-1, 1]) { p.add(seg([-1, s * 0.86], [L + 1, s * 0.86], 0.045), o).add(seg([-1, s * 0.71], [L + 1, s * 0.71], 0.014), o); for (let i = 0; i < 64; i++) { const x = (i + 0.5) / 64 * L; p.add(seg([x, s * 0.71], [x, s * (i % 4 === 1 ? 0.6 : 0.655)], 0.013), o); } }
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * L; p.letter(LETTERS[(i * 7 + seed) % LETTERS.length]!, [x, 0], 0, 0.47, rune(i, n)); p.add(kite([x + L / n / 2, 0], 0, 0.17, 0.075, 0.17), o); }
}
/* 금: 굳은 땅이 깨진 모양. 곧게 뻗다가 꺾이고, 둘레를 도는 금이 살을 잇는다. 차례는 가운데부터의 거리 */
function crack(p: Plate, seed: number): void {
  let s = seed; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, far = out(0, 0.95, 0, 1), n = 9 + Math.floor(r() * 3), arms: P[][] = [];
  const line = (a: P, b: P, w0: number, w1: number) => p.add(seg(a, b, w0, w1), far);
  for (let i = 0; i < n; i++) {
    let a = (i + 0.2 + r() * 0.6) / n * TAU, q: P = dir(a, 0.03 + r() * 0.03), w = 0.017 + r() * 0.013; const long = 0.58 + r() * 0.38, arm: P[] = [q];
    while (Math.hypot(q[0], q[1]) < long) { const l = 0.07 + r() * 0.11; a += (r() - 0.5) * 0.8; const home = angle(q[0], q[1]) * TAU; let off = a - home; off -= TAU * Math.round(off / TAU); a = home + clamp(off, -0.7, 0.7); const t: P = [q[0] + Math.sin(a) * l, q[1] + Math.cos(a) * l], e = Math.max(0.0022, w * (1 - 0.95 * l / long)); line(q, t, w, e); if (r() < 0.55 && w > 0.005) { const b = a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7), m = 0.07 + r() * 0.15, z: P = [t[0] + Math.sin(b) * m, t[1] + Math.cos(b) * m]; if (Math.hypot(z[0], z[1]) < 0.96) { line(t, z, e * 0.6, 0.0016); if (r() < 0.5) { const y = dir(b + (r() - 0.5) * 1.6, m * 0.6); line(z, [z[0] + y[0], z[1] + y[1]], 0.0024, 0.0012); } } } q = t; w = e; arm.push(q); }
    arms.push(arm);
  }
  arms.forEach((arm, i) => { const next = arms[(i + 1) % n]!; for (const j of [1, 2, 4]) if (r() < 0.72 && arm[j] && next[j]) { const a = arm[j]!, b = next[j]!, m: P = [(a[0] + b[0]) / 2 * (0.94 + r() * 0.2), (a[1] + b[1]) / 2 * (0.94 + r() * 0.2)]; line(a, m, 0.0062 - j * 0.0009, 0.0038 - j * 0.0005); line(m, b, 0.0038 - j * 0.0005, 0.0058 - j * 0.0009); } });
}

/* ---------------- PNG ---------------- */
const TABLE = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; return c; });
const crc = (b: Uint8Array) => { let c = -1; for (const v of b) c = TABLE[(c ^ v) & 255]! ^ c >>> 8; return (c ^ -1) >>> 0; };
function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const chunk = (t: string, d: Uint8Array) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); b.set(d, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const n = w * 3, raw = Buffer.alloc((n + 1) * h), tries = [0, 1, 2, 4].map(() => new Uint8Array(n));
  for (let y = 0; y < h; y++) { let best = 0, least = Infinity; [0, 1, 2, 4].forEach((f, k) => { let sum = 0; const o = tries[k]!; for (let i = 0; i < n; i++) { const v = rgb[y * n + i]!, a = i > 2 ? rgb[y * n + i - 3]! : 0, b = y ? rgb[(y - 1) * n + i]! : 0, c = y && i > 2 ? rgb[(y - 1) * n + i - 3]! : 0, q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c), g = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : pa <= pb && pa <= pc ? a : pb <= pc ? b : c, e = v - g & 255; o[i] = e; sum += e < 128 ? e : 256 - e; } if (sum < least) { least = sum; best = k; } }); raw[y * (n + 1)] = [0, 1, 2, 4][best]!; raw.set(tries[best]!, y * (n + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())]);
}
export function unpng(b: Buffer): { w: number; h: number; rgb: Uint8Array } {
  let i = 8, w = 0, h = 0; const parts: Buffer[] = []; while (i < b.length) { const l = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + l); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); } else if (t === 'IDAT') parts.push(d); i += 12 + l; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), n = w * 3, rgb = new Uint8Array(n * h); for (let y = 0; y < h; y++) { const f = raw[y * (n + 1)]!; for (let x = 0; x < n; x++) { const v = raw[y * (n + 1) + 1 + x]!, a = x > 2 ? rgb[y * n + x - 3]! : 0, u = y ? rgb[(y - 1) * n + x]! : 0, c = y && x > 2 ? rgb[(y - 1) * n + x - 3]! : 0, q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); rgb[y * n + x] = v + (f === 0 ? 0 : f === 1 ? a : f === 2 ? u : pa <= pb && pa <= pc ? a : pb <= pc ? u : c); } } return { w, h, rgb };
}

/* 큰 것(칸 하나 1024)과 작은 것(512). 작은 것은 따로 구워 획이 뭉개지지 않게 한다 */
export function bake(tile: number): { name: string; w: number; h: number; rgb: Uint8Array }[] {
  const seal = new Uint8Array(tile * tile * 4 * 3), W2 = tile * 2, put = (to: Uint8Array, W: number, p: Plate, X: number, Y: number) => { const q = p.pixels(); for (let y = 0; y < p.h; y++) to.set(q.subarray(y * p.w * 3, (y + 1) * p.w * 3), ((Y + y) * W + X) * 3); };
  [border, star, heart, gate].forEach((f, i) => { const p = new Plate(tile, tile); f(p); put(seal, W2, p, i % 2 * tile, (i >> 1) * tile); });
  /* 룬 띠 두 줄과 금: 가로 tile*2, 세로 tile. 위 1/4씩 띠, 아래 절반에 금 네 가지 */
  const strip = new Uint8Array(W2 * tile * 3); [0, 9].forEach((seed, i) => { const p = new Plate(W2, tile / 4, true); band(p, seed); put(strip, W2, p, 0, i * tile / 4); }); for (let i = 0; i < 4; i++) { const p = new Plate(tile / 2, tile / 2); crack(p, 90210 + i * 77); put(strip, W2, p, i * tile / 2, tile / 2); }
  return [{ name: `seal-${W2}.png`, w: W2, h: W2, rgb: seal }, { name: `runes-${W2}.png`, w: W2, h: tile, rgb: strip }];
}
if (process.argv[1] === import.meta.filename) {
  const check = process.argv.includes('--check'); let bad = 0; fs.mkdirSync(OUT, { recursive: true });
  for (const tile of [1024, 512]) for (const { name, w, h, rgb } of bake(tile)) {
    const file = path.join(OUT, name), sum = crypto.createHash('sha256').update(rgb).digest('hex').slice(0, 16);
    if (check) { const old = fs.existsSync(file) ? unpng(fs.readFileSync(file)) : null, same = !!old && old.w === w && old.h === h && Buffer.from(old.rgb).equals(Buffer.from(rgb)); console.log(`${same ? '같다' : '다르다'}  ${name}  ${sum}`); if (!same) bad++; }
    else { const b = png(w, h, rgb); fs.writeFileSync(file, b); console.log(`${name}  ${w}×${h}  ${(b.length / 1024).toFixed(0)} KB  화소 ${sum}`); }
  }
  process.exit(bad ? 1 : 0);
}
