/* 벽돌공: 마법의 몸을 네모 조각으로 쌓는 법. 무엇을 언제 어디에 놓는지만 정하고, 날아오고 뒤집히고 부서지는 움직임은 셰이더(arc-brick.glsl)가 셈한다.
   원소를 모른다. 달 대신 파도의 벽이나 벼락의 탑을 쌓을 때도 이 여섯 가지(쌓기, 자취, 기둥, 물결, 계단, 흙덩이)를 그대로 쓴다. 일곱째(뜯긴 땅)는 도구 상자가 NIGHT 갈래로 만들어졌을 때만 움직인다. */
import type { Layer } from './arc-kit.ts';

export interface V3 { x: number; y: number; z: number }
export type Cell = readonly [number, number, number];
/* 반지름이 r칸인 공의 겉껍질. 속은 비운다: 보이지 않는 조각은 놓지 않는다 */
export function ball(r: number): Cell[] {
  const R = r + 0.25, n = Math.ceil(R), solid = (x: number, y: number, z: number): boolean => x * x + y * y + z * z <= R * R, out: Cell[] = [];
  for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) if (solid(x, y, z) && !(solid(x + 1, y, z) && solid(x - 1, y, z) && solid(x, y + 1, z) && solid(x, y - 1, z) && solid(x, y, z + 1) && solid(x, y, z - 1))) out.push([x, y, z]); return out;
}
/* lie: 눕는 법. 0 똑바로, 1 고리의 접선으로, 2 고리에 마름모로 */
export interface Stack { group: number; home: V3; half: V3; tile: number; t: number; span: number; seed: number; from: V3; turns: number; lie?: 0 | 1 | 2 }

export class Mason {
  private to: Layer; constructor(to: Layer) { this.to = to; }
  /* 무리의 제자리에 쌓는다. from(세계)에서 네모 길을 따라 날아온다 */
  stack(o: Stack): void { this.to.put(o.home.x, o.home.y, o.home.z, o.group, o.half.x, o.half.y, o.half.z, o.tile, o.lie || 0, o.t, o.span, o.seed, o.from.x, o.from.y, o.from.z, o.turns); }
  /* 빛살이 지나간 자취. coil이 0보다 크면 그만큼 떨어져 네모나게 감아 돈다 */
  trail(a: V3, b: V3, t: number, n: number, half: V3, coil: number, seed: () => number, spin: number): void { for (let i = 0; i < n; i++) this.to.put(a.x, a.y, a.z, spin, half.x, half.y, half.z, 35, 3, t, (i + (coil ? seed() : 0.5)) / n, seed(), b.x, b.y, b.z, coil); }
  /* 땅에서 솟는 기둥. at은 땅의 자리, end에 무너진다 */
  pillar(at: V3, half: V3, tile: number, t: number, span: number, end: number, hot: number, gild: number, seed: number): void { this.to.put(at.x, at.y, at.z, 0, half.x, half.y, half.z, tile, 4, t, span, seed, end, hot, gild, 0); }
  /* 물결을 타는 땅의 칸. t: 물마루가 닿는 때, fall: 그 밑의 땅이 꺼진 깊이. 솟았다가 그만큼 아래로 떨어진다
     lid: 0보다 크면 그때부터 물마루가 올 때까지 제자리를 덮고 있다. 땅이 한꺼번에 꺼진 자리를 물결이 지나가며 열어 보이는 뚜껑이다. 꺼진 깊이는 높이 지도에서 읽는다 */
  swell(at: V3, half: V3, t: number, high: number, seed: number, fall = 0, lid = 0): void { this.to.put(at.x, at.y, at.z, 0, half.x, half.y, half.z, 36, 5, t - 0.05, high, seed, fall, lid, 0, 0); }
  /* 세로축을 감는 계단. end부터 흩어진다 */
  stair(axis: V3, half: V3, angle: number, r: number, t: number, end: number, seed: number): void { this.to.put(axis.x, axis.y, axis.z, 0, half.x, half.y, half.z, 35, 6, t, 0.1, seed, angle, r, end, 0); }
  /* 흙과 돌의 덩이. t에 생겨 lift(m)만큼 떠올라 맴돌다가, blow에 v로 날아가 땅에 떨어진다. hot: 처음의 열(0~1) */
  clod(at: V3, half: V3, tile: number, t: number, blow: number, lift: number, v: V3, hot: number, seed: number): void { this.to.put(at.x, at.y, at.z, lift, half.x, half.y, half.z, tile, 7, t, blow, seed, v.x, v.y, v.z, hot); }
  /* 나선으로 끌려가는 땅. t에 구멍 쪽부터 들리고, 0.35초 뒤에 뜯겨 span 동안 끌려간다. held를 주면 구멍에 들지 않고 그 반지름(m, 판정 반지름 14 m 기준)으로 돌다가, 터질 때 out(m/s)으로 날아간다 */
  torn(at: V3, half: V3, tile: number, t: number, span: number, lift: number, seed: number, held: { r: number; tilt: number; out: number; hot: number } = { r: 0, tilt: 0, out: 0, hot: 0 }): void { this.to.put(at.x, at.y, at.z, lift, half.x, half.y, half.z, tile, 8, t, span, seed, held.r, held.tilt, held.out, held.hot); }
}
const ArcMason = { Mason, ball };
export default ArcMason;
