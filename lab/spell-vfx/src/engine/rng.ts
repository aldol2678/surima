/* 효과 전용 난수. 게임의 난수(Math.random, RND)를 절대 쓰지 않는다: 효과를 켜고 끄거나 줄여도 게임의 결과가 같아야 한다. */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed | 0; }
  next(): number { this.s = (this.s + 0x6D2B79F5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  in(a: number, b: number): number { return a + (b - a) * this.next(); }
  sign(): number { return this.next() < 0.5 ? -1 : 1; }
}
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
