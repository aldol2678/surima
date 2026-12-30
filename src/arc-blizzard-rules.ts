/* 빙결 3 · 블리자드 소용돌이의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   마법사가 지팡이를 곧추 앞으로 내질러, 지팡이 끝에서 가로 회오리가 솟아 들판을 가로질러 앞으로 길게 뻗는다.
   회오리가 지나간 자리는 풀이 꺾이고 땅이 얼어붙어 타일 얼음 길이 되며, 길 가장자리에 낮은 서리 가시가 돋는다.
   바람이 잦아들면 하늘이 1초에 걸쳐 낮으로 돌아오고, 얼음 길과 가시는 잠시 더 남아 반짝이다 사라진다. */
import ArcScore from './arc-score.ts';
import type { Score } from './arc-score.ts';

export interface V3 { x: number; y: number; z: number }
export type Grade = 'low' | 'mid' | 'high';
/* 품질. flakes 눈송이, shards 얼음 조각, puffs 눈보라 안개, ice 서리 가시, sparkles 길 위 반짝임, motes 살아 있는 입자 상한 */
export const GRADES: Record<Grade, { flakes: number; shards: number; puffs: number; ice: number; sparkles: number; moteCap: number; flares: number }> = {
  low: { flakes: 220, shards: 120, puffs: 26, ice: 46, sparkles: 50, moteCap: 460, flares: 18 },
  mid: { flakes: 420, shards: 220, puffs: 42, ice: 70, sparkles: 90, moteCap: 820, flares: 24 },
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
  spikeOut: 5.30, spikeSpan: 0.85, // 가시가 제각기 가라앉는 어긋남
  spikeDrop: 0.34,
  end: 6.50,
} as const;

export const LENGTH = { road: 15.0, funnel: 14.0, r0: 0.25, r1: 3.35, lift: 2.0 } as const;

export interface Stage {
  seed: number; grade: Grade; from: V3; ahead: V3; right: V3; tip: V3;
  axD: V3; axX: V3; axY: V3; // 회오리 축(앞·옆·위)
  score: Score;
}

const TAU = Math.PI * 2, { clamp, mix, smooth, out } = ArcScore;
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/* 얼음 길의 반너비(m). arc-road.glsl의 것과 같아야 한다 */
export const halfWidth = (u: number): number => mix(1.10, 3.35, Math.pow(clamp(u, 0, 1), 0.72));

/* 회오리 정면의 나아간 몫 0~1. 빠르게 솟았다가 끝에서 잦아든다 */
export const progress = (t: number): number => out(clamp((t - T.surge0) / (T.surge1 - T.surge0), 0, 1), 1.8);
/* 정면이 그 자리에 닿는 때. progress의 역함수 */
export const reached = (u: number): number => T.surge0 + (T.surge1 - T.surge0) * (1 - Math.pow(1 - clamp(u, 0, 1), 1 / 1.8));
/* 바람의 세기 0~1 */
export const gale = (t: number): number => smooth(T.gust - 0.02, T.gust + 0.34, t) * (1 - smooth(T.holdEnd, T.spent, t));
/* 폭풍의 하늘: 어두워지고 싸늘해지는 정도. 낮으로 돌아오는 1.0초가 들어 있다 */
export const storm = (t: number): number => smooth(T.surge0, T.gust + 0.55, t) * (1 - smooth(T.day0, T.day1, t));
/* 얼음 길·가시가 남아 있는 짙기 1→0 */
export const linger = (t: number): number => 1 - smooth(T.roadOut0, T.roadOut1, t);

/* 회오리가 지나간 길을 따라 눕는 풀의 자리 수 */
export const BENDS = 8;

export function stage(o: { seed: number; grade: Grade; from: V3; ahead: V3; tip: V3 }): Stage {
  const ahead = unit({ x: o.ahead.x, y: 0, z: o.ahead.z }), right = { x: -ahead.z, y: 0, z: ahead.x }, axD = unit({ x: ahead.x, y: 0.085, z: ahead.z }), axX = right, axY = unit(cross(axX, axD));
  return { seed: o.seed, grade: o.grade, from: o.from, ahead, right, tip: o.tip, axD, axX, axY, score: compose() };
}

function compose(): Score {
  return ArcScore.compose({
    length: T.end,
    spans: { gust: [T.gust - 0.10, T.gust + 0.22], surge: [T.surge0, T.surge1], roar: [T.surge1, T.holdEnd], wane: [T.holdEnd, T.spent], day: [T.day0, T.day1], linger: [T.roadOut0, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.gust, name: 'gust' }, { t: T.surge1, name: 'reach' }, { t: T.holdEnd, name: 'wane' }, { t: T.spent, name: 'spent' }, { t: T.day1, name: 'day' }, { t: T.roadOut0, name: 'thaw' }],
  });
}

/* 머리와 꼬리 (회오리 축을 따라 잰 거리, m). 잦아들 때는 지팡이 쪽부터 걷힌다 */
export function reachOf(t: number): { head: number; tail: number } {
  const p = progress(t), wane = smooth(T.holdEnd, T.spent, t);
  return { head: p * LENGTH.funnel, tail: LENGTH.funnel * wane };
}

const ArcBlizzardRules = { GRADES, T, LENGTH, stage, progress, reached, gale, storm, linger, reachOf, halfWidth, BENDS };
export default ArcBlizzardRules;
