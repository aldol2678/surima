/* 빙결 3 · 블리자드 소용돌이의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   마법사가 지팡이를 곧추 앞으로 내질러, 지팡이 끝에서 가로 회오리가 솟아 들판을 가로질러 앞으로 길게 뻗는다.
   회오리가 지나간 자리는 풀이 꺾이고 땅이 얼어붙어 타일 얼음 길이 되며, 길 가장자리에 낮은 서리 가시가 돋는다.
   바람이 잦아들면 하늘이 1초에 걸쳐 낮으로 돌아오고, 얼음 길과 가시는 잠시 더 남아 반짝이다 사라진다.
   길은 조준(src/arc-aim.ts)대로 뻗는다: from에서 yaw 쪽으로, at까지의 거리만큼. radius는 길 끝의 반너비고 시작은 그 3분의 1이라, 판정도 네모가 아니라 나팔꼴이다 (covers).
   hold는 회오리가 끝까지 뻗은 뒤 잦아들기 전까지다. 눈송이의 수는 정해져 있어, 오래 불수록 눈발이 옅어진다. */
import ArcAim from './arc-aim.ts';
import ArcScore from './arc-score.ts';
import type { Aim, Limits, V3 } from './arc-aim.ts';
import type { Score } from './arc-score.ts';

export type { V3 };
export type Grade = 'low' | 'mid' | 'high';
/* 품질. flakes 눈송이, shards 얼음 조각, puffs 눈보라 안개, ice 서리 가시, sparkles 길 위 반짝임, motes 살아 있는 입자 상한 */
export const GRADES: Record<Grade, { flakes: number; shards: number; puffs: number; ice: number; sparkles: number; moteCap: number; flares: number }> = {
  low: { flakes: 220, shards: 120, puffs: 26, ice: 46, sparkles: 44, moteCap: 460, flares: 18 },
  mid: { flakes: 420, shards: 220, puffs: 42, ice: 70, sparkles: 84, moteCap: 820, flares: 24 },
  high: { flakes: 680, shards: 340, puffs: 60, ice: 96, sparkles: 140, moteCap: 1270, flares: 30 },
};
/* 장면의 시각(초). 6.5초 영상에 맞춘다 */
export const T = {
  gust: 0.24, // 회오리가 지팡이 끝에서 터지는 때
  surge0: 0.28, surge1: 1.45, // 정면이 들판 끝까지 뻗는 동안 (0.9초쯤에 80%에 닿는다)
  holdEnd: 3.70, // 바람이 잦아들기 시작
  spent: 4.50, // 회오리가 다 걷힌 때
  day0: 4.50, day1: 5.50, // 낮으로 돌아오는 1.0초
  roadOut0: 5.30, roadOut1: 6.42, // 얼음 길이 칸마다 녹아 사라지는 1.12초
  spikeOut: 5.30, end: 6.50,
} as const;
/* 가시가 제각기 가라앉는 어긋남(초) */
export const SPIKE_SPAN = 0.85;
export type Times = Record<keyof typeof T, number>;
/* 받을 수 있는 조준과 길의 길이(m). 이 밖의 값은 가장 가까운 끝으로 옮긴다 */
export const LIMITS: Limits = { radius: [1.2, 6], hold: [0.4, 8] }, ROAD = [6, 30] as const;
export const times = (hold: number): Times => ArcAim.shift(T, T.surge1, hold - (T.holdEnd - T.surge1));
/* 길과 회오리의 크기(m). road 길의 길이, near·far 길 시작과 끝의 반너비, funnel 회오리의 길이, r0·r1 회오리 입구와 끝의 반지름, lift 끝이 들리는 높이, k 지금의 크기를 1로 본 굵기 */
export interface Size { road: number; near: number; far: number; funnel: number; r0: number; r1: number; lift: number; k: number }

export interface Stage {
  seed: number; grade: Grade; T: Times; L: Size; from: V3; ahead: V3; right: V3; tip: V3;
  axD: V3; axX: V3; axY: V3; // 회오리 축(앞·옆·위)
  score: Score;
}

const TAU = Math.PI * 2, { clamp, mix, smooth, out } = ArcScore;
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/* 얼음 길의 반너비(m). arc-road.glsl·arc-frost.ts의 식과 같아야 한다 */
export const halfWidth = (S: { L: Pick<Size, 'near' | 'far'> }, u: number): number => mix(S.L.near, S.L.far, Math.pow(clamp(u, 0, 1), 0.72));
/* 여기가 얼어 보이는 곳인가: 길의 나팔꼴 안. t를 주면 그때까지 언 데만 */
export function covers(S: Stage, x: number, z: number, t = Infinity): boolean { const dx = x - S.from.x, dz = z - S.from.z, s = dx * S.ahead.x + dz * S.ahead.z, lat = Math.abs(dx * S.right.x + dz * S.right.z); return s >= 0 && s <= S.L.road * progress(t) && lat <= halfWidth(S, s / S.L.road); }

/* 회오리 정면의 나아간 몫 0~1. 빠르게 솟았다가 끝에서 잦아든다 */
export const progress = (t: number): number => out(clamp((t - T.surge0) / (T.surge1 - T.surge0), 0, 1), 1.8);
/* 정면이 그 자리에 닿는 때. progress의 역함수 */
export const reached = (u: number): number => T.surge0 + (T.surge1 - T.surge0) * (1 - Math.pow(1 - clamp(u, 0, 1), 1 / 1.8));
/* 바람의 세기 0~1 */
export const gale = (S: Stage, t: number): number => smooth(T.gust - 0.02, T.gust + 0.34, t) * (1 - smooth(S.T.holdEnd, S.T.spent, t));
/* 폭풍의 하늘: 어두워지고 싸늘해지는 정도. 낮으로 돌아오는 1.0초가 들어 있다 */
export const storm = (S: Stage, t: number): number => smooth(T.surge0, T.gust + 0.55, t) * (1 - smooth(S.T.day0, S.T.day1, t));
/* 얼음 길·가시가 남아 있는 짙기 1→0 */
export const linger = (S: Stage, t: number): number => 1 - smooth(S.T.roadOut0, S.T.roadOut1, t);

/* 길에 깔린 풀을 눕히는 토막의 수. 게임이 한꺼번에 여덟 자리까지 눕힐 수 있어 셋은 남겨 둔다 */
export const BENDS = 5;

export function stage(o: { seed: number; grade: Grade; aim: Aim; tip: V3 }): Stage {
  const aim = ArcAim.check(o.aim, LIMITS), T = times(aim.hold), road = clamp(Math.hypot(aim.at.x - aim.from.x, aim.at.z - aim.from.z), ...ROAD), k = aim.radius / 3.35, L: Size = { road, near: 1.10 * k, far: aim.radius, funnel: road * 14 / 15, r0: 0.25, r1: aim.radius, lift: 2.0 * clamp(k, 0.6, 1.4), k };
  const ahead = ArcAim.ahead(aim.yaw), right = ArcAim.rightOf(ahead), axD = unit({ x: ahead.x, y: 0.085, z: ahead.z }), axX = right, axY = unit(cross(axX, axD));
  return { seed: o.seed, grade: o.grade, T, L, from: aim.from, ahead, right, tip: o.tip, axD, axX, axY, score: compose(T) };
}

function compose(T: Times): Score {
  return ArcScore.compose({
    length: T.end,
    spans: { gust: [T.gust - 0.10, T.gust + 0.22], surge: [T.surge0, T.surge1], roar: [T.surge1, T.holdEnd], wane: [T.holdEnd, T.spent], day: [T.day0, T.day1], linger: [T.roadOut0, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.gust, name: 'gust' }, { t: T.surge1, name: 'reach' }, { t: T.holdEnd, name: 'wane' }, { t: T.spent, name: 'spent' }, { t: T.day1, name: 'day' }, { t: T.roadOut0, name: 'thaw' }],
  });
}

/* 머리와 꼬리 (회오리 축을 따라 잰 거리, m). 잦아들 때는 지팡이 쪽부터 걷힌다 */
export function reachOf(S: Stage, t: number): { head: number; tail: number } {
  return { head: progress(t) * S.L.funnel, tail: S.L.funnel * smooth(S.T.holdEnd, S.T.spent, t) };
}

const ArcBlizzardRules = { GRADES, T, SPIKE_SPAN, LIMITS, ROAD, times, covers, stage, progress, reached, gale, storm, linger, reachOf, halfWidth, BENDS };
export default ArcBlizzardRules;
