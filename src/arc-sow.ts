/* 입자를 심는 법. 자리와 때를 모두 정해 한 번만 올려 보낸다(움직임은 arc-mote.glsl이 셈한다). 터지기, 빨려 들기, 상한에 맞춰 솎기를 큰 마법들이 함께 쓴다.
   난수의 흐름(R)은 시드에서 나오므로 같은 시드면 언제나 같은 그림이다. 부르는 차례를 바꾸면 그림이 바뀐다 */
import type { Layer } from './arc-kit.ts';
import type { V3 } from './arc-mason.ts';
import type { Rng } from './arc-score.ts';

const TAU = Math.PI * 2, OUT = { life: 7, kind: 9 } as const; // 한 줄에서 사는 시간과 갈래의 자리
type Span = readonly [number, number];
class Sower {
  readonly all: number[][] = []; private R: Rng; private room: number; private rest: number;
  /* room: 품질이 허락하는 몫(1이 가장 많다), rest: 이때까지는 모두 꺼진다 */
  constructor(R: Rng, room: number, rest: number) { this.R = R; this.room = room; this.rest = rest; }
  a(lo: number, hi: number): number { return lo + (hi - lo) * this.R(); }
  /* 품질에 맞춰 줄인 수. least보다 적어지지 않는다 */
  many(n: number, least = 1): number { return Math.max(least, Math.round(n * this.room)); }
  mote(kind: number, t: number, p: V3, v: V3, life: number, size: number, g: number, drag: number, sway: number, hot: number, alpha: number): void { this.all.push([p.x, p.y, p.z, t, v.x, v.y, v.z, Math.min(life, this.rest - 0.02 - t), size, kind, g, this.R(), drag, sway, hot, alpha]); }
  /* 한 자리에서 터져 나간다. far: 태어나는 자리가 퍼진 반지름, late: 이만큼 늦게까지 태어난다. k: 크기의 배 */
  burst(at: V3, t: number, n: number, k: number, o: { out: number; lift: number; far: number; kind: number; life: Span; size: Span; g: number; drag: number; hot: number; alpha: number; sway?: number; late?: number }): void {
    const { R } = this; for (let i = 0; i < n; i++) { const w = R() * TAU, d = Math.sqrt(R()), s = 0.12 + 1.05 * Math.pow(R(), 1.7), h = 0.1 + 1.0 * Math.pow(R(), 1.5); this.mote(o.kind, t + this.a(0, 1) * this.a(0, o.late ?? 0.05), { x: at.x + Math.cos(w) * d * o.far, y: at.y + this.a(0.05, 0.3), z: at.z + Math.sin(w) * d * o.far }, { x: Math.cos(w) * o.out * s, y: o.lift * h, z: Math.sin(w) * o.out * s }, this.a(...o.life), this.a(...o.size) * k, o.g, o.drag, o.sway ?? 0, o.hot, o.alpha); }
  }
  /* 둘레에서 네모 길을 따라 한 점으로 빨려 든다. floor: 이보다 낮은 데서는 태어나지 않는다 */
  suck(to: V3, t: number, span: number, n: number, o: { near: number; far: number; flat: number; life: Span; size: number; floor: number }): void {
    const { R } = this; for (let i = 0; i < n; i++) { const w = R() * TAU, d = this.a(o.near, o.far), h = this.a(-1, 1) * o.flat; this.mote(4, t + R() * span, { x: to.x + Math.cos(w) * d, y: Math.max(to.y + h, o.floor), z: to.z + Math.sin(w) * d }, to, this.a(...o.life), o.size * this.a(0.7, 1.3), 0, 0, this.a(1.6, 3.4) * (R() < 0.85 ? 1 : -1), 0.7, 0.95); }
  }
  /* 상한: 겹치는 수를 세어 넘는 만큼 고르게 덜어 낸다. keep이 참인 것은 덜지 않는다. 먼지(2)는 다른 것 뒤에 그려지게 먼저 넣는다 */
  settle(most: number, keep: (m: readonly number[]) => boolean): { list: number[][]; top: number } {
    let list = this.all.filter(m => m[OUT.life]! > 0.06), top = peak(list); for (let turn = 0; top > most && turn < 8; turn++) { const share = most / top * 0.985; list = list.filter((m, i) => keep(m) || (i * 0.618034) % 1 < share); top = peak(list); }
    list.sort((x, y) => (y[OUT.kind] === 2 ? 1 : 0) - (x[OUT.kind] === 2 ? 1 : 0)); return { list, top };
  }
}
/* 한꺼번에 살아 있는 가장 많은 수 */
const peak = (list: number[][]): number => { const e = list.flatMap(m => [[m[3]!, 1], [m[3]! + m[7]!, -1]]).sort((x, y) => x[0]! - y[0]! || x[1]! - y[1]!); let n = 0, top = 0; for (const [, d] of e) { n += d!; top = Math.max(top, n); } return top; };
const ArcSow = { make: (R: Rng, room: number, rest: number): Sower => new Sower(R, room, rest), peak, to: (layer: Layer, list: number[][]): void => { layer.begin(); for (const m of list) layer.put(...m); layer.end(); } };
export default ArcSow;
