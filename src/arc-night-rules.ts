/* 바닥 없는 밤의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   "밤이 땅을 삼키는 마법"이다. 하늘에서 별이 하나씩 꺼지고 → 들판이 나선으로 휘어 작은 구멍 하나로 빨려 들고 → 구멍이 닫히기 직전 빛과 소리가 멎고 → 삼킨 것을 한꺼번에 토해 낸다.
   판정은 게임의 것이다(src/night-rules.ts, index.html의 swallow). 여기의 pull·shut·burst는 그 값을 그대로 가져오고, 땅의 나선은 적이 실제로 끌려가는 길이며, 둘레와 물결의 끝은 판정 반지름 r이다. 그림은 src/arc-night.ts가 그린다. */
import ArcScore from './arc-score.ts';
import NightRules from './night-rules.ts';
import type { V3 } from './arc-mason.ts';
import type { Grade } from './arc-meteor-rules.ts';
import type { Score } from './arc-score.ts';

const N = NightRules.T;
/* 품질. motes 살아 있는 입자의 상한(유성과 같다), strands 땅에서 구멍으로 감겨 드는 빛줄기, orbits 압축에서 구멍을 도는 줄기, rays 터질 때 뻗는 줄기, torn 뜯겨 끌려가는 땅, held 구멍 둘레에 붙들려 돌다가 터져 나가는 땅, spew 터질 때 솟는 흙덩이, sheet 땅 한 장의 결, lanes 하늘의 별이 놓이는 줄의 수
   하늘이 꺼지는 것, 나선, 고리, 방출은 낮은 품질에서도 남는다. 줄어드는 것은 조각의 수뿐이다 */
export const GRADES: Record<Grade, { motes: number; strands: number; orbits: number; rays: number; torn: number; held: number; spew: number; sheet: number; lanes: number }> = {
  low: { motes: 100, strands: 44, orbits: 5, rays: 12, torn: 40, held: 12, spew: 26, sheet: 28, lanes: 40 },
  mid: { motes: 400, strands: 100, orbits: 9, rays: 22, torn: 90, held: 22, spew: 70, sheet: 44, lanes: 56 },
  high: { motes: 1200, strands: 190, orbits: 14, rays: 34, torn: 200, held: 36, spew: 170, sheet: 64, lanes: 72 },
};
/* 장면의 시각(초). pull·shut·burst는 판정의 것이다. open 구멍이 다 열린 때, snuff 별이 꺼지기 시작해 다 꺼지는 때, close 구멍이 닫히기 시작하는 때, wave 물결이 판정 반지름까지 가는 동안, home 삼킨 별이 제자리로 돌아오는 때, day 하늘이 밝아지는 때 */
export const T = { open: 0.7, snuff: [0.3, 1.7], pull: N.pull, shut: N.shut, close: 4.36, burst: N.burst, wave: 0.34, home: 6.2, day: 8.0, rest: 8.9, end: 9.8 } as const;
/* 구멍: 땅에서 뜬 높이(m)와 반지름(m). 지름 2 m의 구멍이 반지름 14 m를 당긴다: 작아야 더 무섭다. 좁은 밤에서는 함께 작아지되 보이지 않을 만큼 작아지지는 않는다 */
export const HOLE = { up: 3, r: 1, least: 0.45 } as const;
/* 나선. 게임이 적을 끄는 규칙(night-rules.ts의 drag)에서 그대로 나온다: 안쪽으로 가는 빠르기가 거리에 반비례하므로 (d/r)²이 1초에 RATE씩 줄고, 옆으로 도는 몫이 SPIN이라 각에 SPIN·ln(d)를 더한 값이 길을 따라 변하지 않는다 */
export const SPIN = N.drag.spin, RATE = 2 * N.drag.edge / 14;
/* 가운데에서 d0(m)만큼 떨어진 것이 구멍까지 가는 데 걸리는 시간(초) */
export const span = (d0: number, r: number): number => (d0 / r) * (d0 / r) / RATE;
/* 길을 k(0~1)만큼 간 자리: [가운데에서의 거리, 각]. 셰이더(arc-common.glsl의 sink)와 같은 셈이다 */
export const flow = (d0: number, w0: number, k: number): [number, number] => { const d = d0 * Math.sqrt(ArcScore.clamp(1 - k, 0, 1)); return [d, w0 + SPIN * Math.log(d0 / Math.max(d, 0.35))]; };

/* 땅에서 뜯겨 나가는 것 하나. at 떠나는 자리, t 떠나는 때, span 구멍에 닿기까지, seed 씨앗 */
export interface Torn { at: V3; t: number; span: number; seed: number }
/* r: 판정 반지름, k: 14 m에 견준 크기, hole: 구멍의 자리와 반지름 */
export interface Stage { seed: number; grade: Grade; from: V3; target: V3; right: V3; ahead: V3; dist: number; r: number; k: number; hole: V3 & { r: number }; torn: Torn[]; score: Score }
const { clamp, mix, smooth } = ArcScore, TAU = Math.PI * 2;

export function stage(o: { seed: number; grade: Grade; from: V3; target: V3; r: number; ground: (x: number, z: number) => number }): Stage {
  const { from, target, r } = o, D = GRADES[o.grade], fx = target.x - from.x, fz = target.z - from.z, dist = Math.hypot(fx, fz), ahead = dist > 0.01 ? { x: fx / dist, y: 0, z: fz / dist } : { x: 0, y: 0, z: 1 }, right = { x: -ahead.z, y: 0, z: ahead.x }, k = r / 14, size = Math.max(HOLE.least, k);
  /* 가까운 땅부터 차례로 뜯긴다: 떠나는 때는 가운데에서의 거리를 따라 늦어지고, 모두 구멍이 붙들기 시작하기(shut) 전에 닿는다 */
  const S = ArcScore.rng(o.seed, 1), torn: Torn[] = [], many = Math.ceil(D.torn * clamp(0.15 + 0.85 * k, 0, 1)); for (let i = 0; i < many; i++) { // 좁은 밤은 뜯는 땅도 적다
    const u = 0.06 + 0.92 * (i + S()) / many, d = r * Math.sqrt(u), w = i * 2.39996 + 0.5 * S(), x = target.x + Math.sin(w) * d, z = target.z + Math.cos(w) * d, need = span(d, r), t = mix(T.pull - 0.05, T.shut - 0.05 - need * 0.72, clamp(u * 0.75 + 0.25 * S(), 0, 1));
    torn.push({ at: { x, y: o.ground(x, z), z }, t, span: Math.min(need, T.shut - t) * (0.85 + 0.15 * S()), seed: S() }); }
  return { seed: o.seed, grade: o.grade, from, target, right, ahead, dist, r, k, hole: { x: target.x, y: target.y + HOLE.up * size, z: target.z, r: HOLE.r * size }, torn, score: SCORE };
}
/* 물결의 반지름(m)과, 그 자리에 물결이 닿는 때. 끝은 판정 반지름이다 */
export const crest = (t: number, r: number): number => r * ArcScore.out((t - T.burst) / T.wave, 1.6);
export const reached = (d: number, r: number): number => T.burst + T.wave * (1 - Math.pow(1 - clamp(d / r, 0, 1), 1 / 1.6));
/* 구멍이 벌어진 정도(반지름의 배). 점에서 열리고, 삼키는 동안 숨 쉬듯 부풀고, 압축에서 오그라들다가 닫힌다 */
export const gape = (t: number): number => t <= 0.05 || t >= T.burst ? 0 : ArcScore.settle(clamp((t - 0.05) / (T.open - 0.05), 0, 1), 1.3) * (1 + 0.10 * smooth(T.pull, T.shut, t)) * (1 - 0.50 * smooth(T.shut - 0.1, T.close, t)) * (1 - ArcScore.into((t - T.close) / (T.burst - T.close), 2.2));
/* 고리의 바깥 반지름(구멍 반지름의 배). 먹을수록 커졌다가 압축에서 바싹 조인다 */
export const disk = (t: number): number => mix(mix(2.2, 3.1, smooth(0.2, T.pull, t)), 4.6, smooth(T.pull, T.shut - 0.1, t)) * (1 - 0.34 * smooth(T.shut - 0.05, T.shut + 0.5, t));
/* 붙들린 것이 구멍을 돈 각(라디안)과 조인 정도(1에서 줄어든다). 압축이 깊을수록 빠르다 */
export const whirl = (t: number): number => 3.2 * Math.max(0, Math.min(t, T.shut) - 1.2) + (t > T.shut ? 6.5 * (Math.min(t, T.burst) - T.shut) + 5.5 * Math.pow(Math.min(t, T.burst) - T.shut, 2) : 0);
export const tight = (t: number): number => 1 - 0.45 * smooth(T.shut - 0.15, T.close, t);

const SCORE = ArcScore.compose({
  length: T.end, spans: { ignite: [0, T.pull], pull: [T.pull, T.shut], press: [T.shut, T.burst], burst: [T.burst, T.burst + 1], home: [T.burst + 1, T.day], embers: [T.day, T.end] },
  cues: [{ t: 0, name: 'begin' }, { t: T.pull, name: 'pull' }, { t: T.shut, name: 'hush' }, { t: T.burst, name: 'burst' }, { t: T.burst + 1.2, name: 'slide' }],
});
const ArcNightRules = { GRADES, T, HOLE, SPIN, RATE, span, flow, stage, crest, reached, gape, disk, whirl, tight };
export default ArcNightRules;
