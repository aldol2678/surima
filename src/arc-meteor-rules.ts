/* 마지막 유성의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   "하늘의 별을 모아 떨어뜨리는 마법"이다. 별이 한 점으로 모이고 → 룬 고리 셋이 그 앞에 포신처럼 늘어서 잠기고 → 고리가 깨지며 빛과 소리가 모두 꺼지고 → 어둠을 찢고 유성이 떨어진다.
   판정은 게임의 것이다(index.html의 FORM.erupt). 여기의 fall은 그 시각과 같아야 하고, 그림자와 물결의 끝은 판정 반지름 r과 같다. 그림은 src/arc-meteor.ts가 그린다. */
import ArcScore from './arc-score.ts';
import type { Score } from './arc-score.ts';
import type { V3 } from './arc-mason.ts';

export type Grade = 'low' | 'mid' | 'high';
/* 품질. motes 살아 있는 입자의 상한(달과 같다), stars 모이는 별, body 유성의 반지름(칸), hoops 룬 고리의 수, runes·belt 고리를 이루는 돌, crown 둘레에 서는 돌, wave 물결의 반지름(칸), clods 떠올랐다 날아가는 덩이, sheet 땅 한 장의 결
   별과 고리와 유성은 낮은 품질에서도 남는다: 하늘의 연출이 사라지면 4초가 빈 시간이 된다 */
export const GRADES: Record<Grade, { motes: number; stars: number; body: number; hoops: number; runes: number; belt: number; crown: number; wave: number; clods: number; sheet: number }> = {
  low: { motes: 100, stars: 44, body: 3, hoops: 2, runes: 18, belt: 28, crown: 16, wave: 7, clods: 26, sheet: 28 },
  mid: { motes: 400, stars: 110, body: 4, hoops: 3, runes: 20, belt: 36, crown: 24, wave: 10, clods: 60, sheet: 44 },
  high: { motes: 1200, stars: 220, body: 5, hoops: 3, runes: 24, belt: 44, crown: 32, wave: 13, clods: 120, sheet: 64 },
};
/* 장면의 시각(초). locks 고리가 잠기는 때, hush 빛과 소리가 꺼지는 때, wake 유성이 불붙는 때, fall 떨어지는 때(판정), wave 물결이 판정 반지름까지 가는 동안, day 하늘이 밝아지는 때 */
export const T = { gather: 1.2, locks: [1.4, 1.8, 2.2], shards: [1.45, 2.3], hush: 2.5, wake: 2.88, fall: 4, wave: 0.42, day: 7.2, rest: 8.2, end: 9.4 } as const;
/* 유성의 반지름은 판정 반지름의 0.6배다. 분화구(반지름 14 m)를 가득 채운다 */
const BODY = 0.6, FAR = 1.9; // FAR: 별이 모인 자리까지의 거리에 견준, 유성이 불붙는 자리까지의 거리

export interface View { fov: number; aspect: number; pitch: number; eye: V3 }
export interface Stone { at: V3; t: number; seed: number }
/* r: 판정 반지름, k: 14 m에 견준 크기, seat: 별이 모이는 자리와 가장 큰 고리의 반지름, hoops: 고리의 자리와 반지름, path: 유성이 오는 쪽(땅에서 하늘로)과 길이, body: 유성의 반지름, crown: 판정 반지름에 서는 돌과 별빛 조각이 닿는 때 */
export interface Stage {
  seed: number; grade: Grade; from: V3; target: V3; right: V3; ahead: V3; dist: number; r: number; k: number;
  seat: { at: V3; r: number; far: number }; hoops: { at: V3; r: number; lock: number }[]; path: { n: V3; len: number; end: V3 }; body: number; crown: Stone[]; score: Score;
}
const { clamp, mix } = ArcScore, TAU = Math.PI * 2;
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

/* 떨어지는 정도(0 불붙는 자리, 1 땅). 끝으로 갈수록 빨라진다 */
const drop = (t: number): number => Math.pow(clamp((t - T.wake) / (T.fall - T.wake), 0, 1), 1.45);
/* 유성이 i번째 고리를 꿰뚫는 때 */
export const through = (s: Stage, i: number): number => { const h = s.hoops[i]!.at, e = s.path.end, l = Math.hypot(h.x - e.x, h.y - e.y, h.z - e.z) - s.body; return T.wake + (T.fall - T.wake) * Math.pow(clamp(1 - l / s.path.len, 0, 1), 1 / 1.45); };
export const where = (s: Stage, t: number): V3 => { const l = s.path.len * (1 - drop(t)); return { x: s.path.end.x + s.path.n.x * l, y: s.path.end.y + s.path.n.y * l, z: s.path.end.z + s.path.n.z * l }; };

/* 자리를 잡는다. 시전하는 순간의 시야에 맞추고, 그 뒤로는 세계에 붙박는다. 별이 모이는 자리는 겨눈 땅 너머의 하늘이다: 유성이 시전자 쪽으로 다가오며 떨어져 땅에 가까울수록 화면을 채운다.
   clear: 두 점 사이가 트였는지. 산이나 탑이 하늘의 자리를 가리면 옆이나 앞의 다른 자리를 고른다. strict면 나무까지 피한다 */
export function stage(o: { seed: number; grade: Grade; from: V3; target: V3; r: number; view: View; ground: (x: number, z: number) => number; clear?: (a: V3, b: V3, strict: boolean) => boolean }): Stage {
  const { from, target, view, r } = o, D = GRADES[o.grade], fx = target.x - from.x, fz = target.z - from.z, dist = Math.hypot(fx, fz), ahead = dist > 0.01 ? { x: fx / dist, y: 0, z: fz / dist } : { x: 0, y: 0, z: 1 }, right = { x: -ahead.z, y: 0, z: ahead.x };
  const eye = view.eye, reach = Math.max(4, Math.hypot(target.x - eye.x, target.z - eye.z)), half = view.fov * Math.PI / 360, side = Math.tan(half) * view.aspect, tall = view.aspect < 1, top = Math.tan(clamp(view.pitch, -0.35, 0.2) + half * (tall ? 0.78 : 0.97));
  /* 화면에서 잰 크기(거리 1에서): 지평선에서 화면 꼭대기까지를 채운다. 세로 화면에서는 폭에 맞춘다 */
  const wide = Math.min(clamp(0.52 * (top + 0.03), 0.2, 0.36), side * (tall ? 0.72 : 0.5)), high = Math.max(top - wide * 1.02, 0.12);
  let at: V3 | null = null, far = 0; for (const strict of [true, false]) for (const more of [34, 22, 12]) for (const x of [0.36, -0.36, 0.2, -0.2, 0.52, -0.52, 0]) { if (at) break; const d = reach + more, X = x * side * d * (tall ? 0.3 : 1), p = { x: eye.x + ahead.x * d + right.x * X, y: eye.y + high * d, z: eye.z + ahead.z * d + right.z * X }; if (!o.clear || o.clear(eye, p, strict)) { at = p; far = d; } }
  if (!at) { far = reach + 12; at = { x: eye.x + ahead.x * far, y: eye.y + high * far, z: eye.z + ahead.z * far }; } // 어디나 막혔으면 그대로 둔다. 가려져도 떨어지는 것은 보인다
  const R = wide * far, body = BODY * r, end = { x: target.x, y: target.y + 0.35 * body, z: target.z }, toSeat = { x: at.x - end.x, y: at.y - end.y, z: at.z - end.z }, near = Math.hypot(toSeat.x, toSeat.y, toSeat.z), n = unit(toSeat), len = near * FAR;
  /* 고리는 떨어질 길을 따라 늘어선다. 뒤의 것이 작고 앞의 것이 커서 포신을 들여다보는 것 같다 */
  const hoops = [0.62, 0.8, 1].slice(0, D.hoops).map((q, i) => { const s = near * (0.97 - 0.085 * i); return { at: { x: end.x + n.x * s, y: end.y + n.y * s, z: end.z + n.z * s }, r: R * q, lock: T.locks[i]! }; });
  const S = ArcScore.rng(o.seed, 1), crown: Stone[] = [], turn = S() * TAU;
  for (let i = 0; i < D.crown; i++) { const j = i * 7 % D.crown, a = turn + (i + 0.3 * (S() - 0.5)) / D.crown * TAU, x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r; crown.push({ at: { x, y: o.ground(x, z), z }, t: mix(T.shards[0], T.shards[1], j / D.crown) + 0.03 * S(), seed: S() }); } // 건너뛰며 떨어진다
  return { seed: o.seed, grade: o.grade, from, target, right, ahead, dist, r, k: r / 14, seat: { at, r: R, far }, hoops, path: { n, len, end }, body, crown, score: SCORE };
}
/* 물결의 반지름(m)과, 그 자리에 물마루가 닿는 때. 서로의 역이고, 끝은 판정 반지름이다 */
export const crest = (t: number, r: number): number => r * ArcScore.out((t - T.fall) / T.wave, 1.8);
export const reached = (d: number, r: number): number => T.fall + T.wave * (1 - Math.pow(1 - clamp(d / r, 0, 1), 1 / 1.8));

const SCORE = ArcScore.compose({
  length: T.end, spans: { gather: [0, T.gather], hoops: [T.gather, T.hush], hush: [T.hush, T.wake], drop: [T.wake, T.fall], blast: [T.fall, T.fall + 1], fade: [T.fall + 1, T.rest], embers: [T.rest, T.end] },
  cues: [{ t: 0, name: 'begin' }, ...T.locks.map((t, i) => ({ t, name: 'lock', i })), { t: T.hush, name: 'hush' }, { t: T.wake, name: 'wake' }, { t: T.fall, name: 'fall' }, { t: T.fall + 1.3, name: 'rain' }],
});
const ArcMeteorRules = { GRADES, T, stage, where, through, crest, reached };
export default ArcMeteorRules;
