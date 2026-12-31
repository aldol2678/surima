/* 절대영도 · 빙결 균열의 규칙: 언제, 어디서, 무엇이. 화면을 모른다.
   "땅을 얼리는 마법"이다. 지팡이를 들어 내리치는 순간 발밑에서 서리 균열이 사방으로 달려 나가며 풀밭이 서리로 굳고,
   앞쪽 빈터에서 비스듬히 누운 거대한 빙하 능선이 얼음 결정 덩어리로 솟아오른다. 능선이 부서지며 옆으로 튀어 나간 다이아 파편과
   풀 위에 돋은 서리 결정은 하늘이 낮으로 돌아온 뒤에도 한참 반짝인다.
   악보(시각)와 자리(배치)를 시드 하나로 만든다. 그림은 src/arc-glacier.ts가 그린다.
   어디를 얼마나 넓게 얼리는지는 조준(src/arc-aim.ts)이 정한다: 겨눈 자리(at)에서 빙하가 솟고, at을 두른 반지름 radius의 원이 언다. 서리·균열·풀 위 결정이 모두 이 원 안에 든다.
   hold는 다 솟은 빙하가 서 있는 동안이다. 늘어난 만큼 무너짐부터 그 뒤가 통째로 밀린다. */
import ArcAim from './arc-aim.ts';
import ArcScore from './arc-score.ts';
import type { Aim, Ground, Limits, V3 } from './arc-aim.ts';
import type { Frost } from './arc-air.ts';
import type { Score } from './arc-score.ts';

export type { Ground, V3 };
export type Grade = 'low' | 'mid' | 'high';
export type Quat = readonly [number, number, number, number];

/* 품질. ridge 능선의 얼음 결정, ground 풀 위 서리 결정, shards 부서지며 튀는 다이아, hover 떠 있는 다이아, fall 부서질 때의 파편,
   cracks 큰 균열 줄기, branches 곁가지, mist 안개 깃발, sparks 불티, glints 풀 위 반짝임 */
export const GRADES: Record<Grade, { ridge: number; ground: number; shards: number; hover: number; fall: number; cracks: number; branches: number; mist: number; sparks: number }> = {
  low: { ridge: 18, ground: 28, shards: 18, hover: 4, fall: 10, cracks: 7, branches: 9, mist: 14, sparks: 220 },
  mid: { ridge: 30, ground: 54, shards: 30, hover: 7, fall: 18, cracks: 9, branches: 15, mist: 22, sparks: 380 },
  high: { ridge: 44, ground: 84, shards: 44, hover: 10, fall: 28, cracks: 11, branches: 21, mist: 30, sparks: 520 },
};
/* 장면의 시각(초). 모든 것은 네 박자(치켜듦 → 내리침 → 균열 → 융기)를 가운데 두고 정해진다 */
export const T = {
  raise0: 0.02, raise1: 0.40, slam0: 0.43, hit: 0.72,
  spread: 1.44, erupt: 1.42, peak: 2.28, burst: 2.42,
  break0: 3.28, break1: 3.98, day0: 4.02, day1: 5.02, melt: 5.10, last: 5.86, end: 6.5,
} as const;
export type Times = Record<keyof typeof T, number>;
/* 받을 수 있는 조준. 이 밖의 값은 가장 가까운 끝으로 옮긴다 */
export const LIMITS: Limits = { radius: [3, 26], hold: [0.3, 8] };
/* 판정이 사는 시간에 맞춘 시각표 */
export const times = (hold: number): Times => ArcAim.shift(T, T.burst, hold - (T.break0 - T.peak));
/* 이 반지름에서 빙하가 지금의 크기로 선다. 넓게 얼리면 빙하도 크고, 좁게 얼리면 작다 */
const SIZE = 12;
/* 빙하 능선이 기우는 각: 수직에서 0.62라디안(35.5°) → 수평에서 54.5° */
export const TILT = 0.62;

/* 짧은 숨 멎김(히트스톱). 실시간 t를 움직임의 시각 tau로 옮긴다: 세 곳에서 아주 잠깐 거의 멈춘다 */
const HOLDS: readonly (readonly [number, number, number])[] = [[T.hit + 0.006, 0.052, 0.05], [T.erupt + 0.004, 0.044, 0.08], [T.burst + 0.002, 0.036, 0.1]];
export function tau(t: number): number { let m = t; for (const [at, d, r] of HOLDS) if (t > at) m -= Math.min(t - at, d) * (1 - r); return m; }
/* 서리 균열이 거리 d(m)에 닿는 때. 빈터(균열이 모이는 자리)까지 tE에 닿고, 그 너머로는 조금 느려진다 */
export const crackArrival = (d: number, dE: number): number => { const tE = T.erupt - 0.08; return d <= dE ? T.hit + (tE - T.hit) * Math.pow(Math.max(0, d) / dE, 0.72) : tE + (d - dE) / 14; };
/* 얼어붙는 원. 처음 닿은 자리(x0, z0)에서 자라 끝에는 at을 두른 반지름 radius의 원이 된다. 자라는 동안에도 늘 마지막 원 안에 든다: 맞지 않을 자리가 먼저 얼지 않는다 */
const GROW = 1.7, MELT = 1.25;
const grown = (S: Stage, m: number): number => ArcScore.out(ArcScore.clamp((m - S.seedAt.t) / (T.spread - T.hit), 0, 1), GROW);
const thawed = (S: Stage, m: number): number => ArcScore.into(ArcScore.clamp((m - S.T.melt) / (tau(S.T.end) - 0.10 - S.T.melt), 0, 1), MELT);
export function frost(S: Stage, m: number): Frost | null {
  const e = grown(S, m), g = thawed(S, m); if (e <= 0 || g >= 1) return null;
  /* 녹을 때는 가장자리부터 안으로 물러나고, 테두리가 거칠어져 군데군데 섬처럼 남았다가 사라진다 */
  return { x: mix(S.seedAt.x, S.eruption.x, e), z: mix(S.seedAt.z, S.eruption.z, e), r: S.radius * e * (1 - g), k: smooth(0, 0.05, m - S.seedAt.t) * (1 - smooth(0.55, 1, g)), rough: 1 + 1.6 * smooth(0, 0.3, g) };
}
/* 그 자리가 어는 때와 녹는 때 */
export function frostArrival(S: Stage, x: number, z: number): number {
  const q: [number, number] = [x - S.seedAt.x, z - S.seedAt.z], w: [number, number] = [S.eruption.x - S.seedAt.x, S.eruption.z - S.seedAt.z], a = S.radius * S.radius - w[0] * w[0] - w[1] * w[1], b = q[0] * w[0] + q[1] * w[1], c = q[0] * q[0] + q[1] * q[1];
  const e = a > 1e-6 ? (-b + Math.sqrt(b * b + a * c)) / a : 1; return S.seedAt.t + (T.spread - T.hit) * (1 - Math.pow(1 - clamp(e, 0, 1), 1 / GROW));
}
export const frostLeave = (S: Stage, x: number, z: number): number => S.T.melt + (tau(S.T.end) - 0.10 - S.T.melt) * Math.pow(1 - clamp(Math.hypot(x - S.eruption.x, z - S.eruption.z) / S.radius, 0, 1), 1 / MELT);
/* 여기가 얼어 보이는 곳인가. 판정도 이것으로 재면 보이는 곳과 맞는 곳이 같다 */
export const covers = (S: Stage, x: number, z: number): boolean => Math.hypot(x - S.eruption.x, z - S.eruption.z) <= S.radius;
/* o에서 th 쪽으로 원의 가장자리까지의 거리 */
const reach = (S: Pick<Stage, 'eruption' | 'radius'>, x: number, z: number, th: number): number => { const qx = x - S.eruption.x, qz = z - S.eruption.z, b = qx * Math.cos(th) + qz * Math.sin(th); return Math.max(0, -b + Math.sqrt(Math.max(0, b * b + S.radius * S.radius - qx * qx - qz * qz))); };

export interface CrackPt { x: number; y: number; z: number; d: number; t: number }
export interface Crack { pts: CrackPt[]; w0: number; w1: number; seed: number; branch: boolean }
/* kind 0 능선의 기둥, 1 곁가지, 2 풀 위 서리 결정. delay는 솟기 시작하는 때, rise는 솟는 동안(초), fold는 부서질 때의 어긋남, melt는 녹기 시작하는 때(풀 위 결정만) */
export interface Crystal { base: V3; dir: V3; quat: Quat; len: number; wide: number; deep: number; seed: number; delay: number; rise: number; kind: 0 | 1 | 2; fold: number; melt: number }
/* kind 0 부서지며 튀는 다이아, 1 떠 있는 다이아, 3 능선이 무너질 때의 파편. die는 사그라지기 시작하는 때 */
export interface Shard { kind: 0 | 1 | 3; p0: V3; v: V3; t0: number; die: number; hs: number; ht: number; axis: V3; spin: number; seed: number; land: { t: number; x: number; y: number; z: number } | null }
export interface Puff { at: V3; v: V3; t0: number; life: number; s0: number; s1: number; alpha: number; seed: number; kind: 0 | 1; heat: number; sx: number; sy: number; rot: number }
/* kind 0 빨려 드는 불티, 1 터지는 불티, 2 느리게 떨어지는 눈, 3 작은 불씨 */
export interface Spark { kind: 0 | 1 | 2 | 3 | 4; p: V3; v: V3; to: V3 | null; t0: number; life: number; size: number; drag: number; g: number; seed: number; heat: number; tw: number }
export interface Stage {
  seed: number; grade: Grade; T: Times; from: V3; ahead: V3; right: V3; impact: V3; eruption: V3; radius: number; size: number; dE: number; tiltU: V3; seedAt: { x: number; z: number; t: number }; // seedAt: 서리가 처음 닿는 자리와 때
  crystals: Crystal[]; cracks: Crack[]; shards: Shard[]; puffs: Puff[]; sparks: Spark[]; score: Score;
}

const TAU = Math.PI * 2, { clamp, mix, smooth } = ArcScore;
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const add = (a: V3, b: V3, k: number): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const axisAngle = (ax: V3, a: number): Quat => { const l = Math.hypot(ax.x, ax.y, ax.z) || 1, s = Math.sin(a / 2) / l; return [ax.x * s, ax.y * s, ax.z * s, Math.cos(a / 2)]; };
export function qmul(a: Quat, b: Quat): Quat {
  return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
function qFromDir(dir: V3, roll: number): Quat {
  const d = unit(dir), dot = d.y;
  if (dot > 0.99999) return axisAngle({ x: 0, y: 1, z: 0 }, roll);
  const axis: V3 = dot < -0.99999 ? { x: 1, y: 0, z: 0 } : { x: d.z, y: 0, z: -d.x }; // 위(0,1,0) × d
  return qmul(axisAngle(d, roll), axisAngle(axis, Math.acos(clamp(dot, -1, 1))));
}
/* 날아가는 것의 자리: 처음 속도 v, 저항 drag, 아래로 가속 gv, 옆으로 미는 바람(가속도) wind */
export function fly(p0: V3, v: V3, q: number, drag: number, gv: number, wind: V3): V3 {
  const e = Math.exp(-drag * q), k = (1 - e) / drag, k2 = (q - k) / drag;
  return { x: p0.x + v.x * k + wind.x * k2, y: p0.y + v.y * k + 0.5 * gv * q * q, z: p0.z + v.z * k + wind.z * k2 };
}

/* 자리를 잡는다. 땅의 높이는 ground로 읽는다 */
export function stage(o: { seed: number; grade: Grade; aim: Aim; ground: Ground }): Stage {
  const aim = ArcAim.check(o.aim, LIMITS), T = times(aim.hold), radius = aim.radius, k = clamp(radius / SIZE, 0.4, 1.4);
  const G = GRADES[o.grade], R = ArcScore.rng(o.seed, 11), rnd = (a: number, b: number): number => a + (b - a) * R(), ground = o.ground;
  const ahead = ArcAim.ahead(aim.yaw), right = ArcAim.rightOf(ahead), from: V3 = { x: aim.from.x, y: ground(aim.from.x, aim.from.z), z: aim.from.z };
  const ix = from.x + ahead.x * 0.85 + right.x * 0.40, iz = from.z + ahead.z * 0.85 + right.z * 0.40, impact: V3 = { x: ix, y: ground(ix, iz), z: iz };
  const eruption: V3 = { x: aim.at.x, y: ground(aim.at.x, aim.at.z), z: aim.at.z }, dE = Math.max(1, Math.hypot(eruption.x - impact.x, eruption.z - impact.z));
  const aE = Math.atan2(eruption.z - impact.z, eruption.x - impact.x); // 빈터를 향한 각(세계 xz)
  const tiltU: V3 = unit({ x: right.x * Math.sin(TILT), y: Math.cos(TILT), z: right.z * Math.sin(TILT) });
  /* 서리는 지팡이가 찍은 자리에서 자란다. 거기가 원 밖이면 첫 균열이 원에 닿는 자리에서 자란다 */
  const far = Math.max(0, dE - radius * 0.92), seedAt = { x: impact.x + Math.cos(aE) * far, z: impact.z + Math.sin(aE) * far, t: crackArrival(far, dE) };
  const S: Stage = { seed: o.seed, grade: o.grade, T, from, ahead, right, impact, eruption, radius, size: k, dE, tiltU, seedAt, crystals: [], cracks: [], shards: [], puffs: [], sparks: [], score: null as unknown as Score }, { crystals, cracks, shards, puffs, sparks } = S;
  /* 빙하를 가운데 둔 자리: 오른쪽 r, 앞 f (빙하의 크기를 따른다) */
  const spot = (r: number, f: number, y = 0): V3 => { const x = eruption.x + (right.x * r + ahead.x * f) * k, z = eruption.z + (right.z * r + ahead.z * f) * k; return { x, y: ground(x, z) + y, z }; };
  /* 원 안의 아무 자리. rim이면 가장자리를 두른다: 어디까지 얼었는지 눈에 보이게 */
  const within = (rim: boolean): V3 => { const d = radius * (rim ? rnd(0.86, 0.97) : 0.95 * Math.pow(R(), 0.62)), a = rnd(0, TAU), x = eruption.x + Math.cos(a) * d, z = eruption.z + Math.sin(a) * d; return { x, y: ground(x, z), z }; };

  /* ---- 서리 균열: 발밑에서 사방으로. 첫 줄기는 빈터를 겨눈다 ---- */
  const walk = (x0: number, z0: number, th0: number, len: number, w0: number, w1: number, t0: number, d0: number, branch: boolean, seed: number): void => {
    const n = Math.max(2, Math.min(16, Math.round(len / (branch ? 0.55 : 0.72)))), step = len / n, pts: CrackPt[] = [];
    let x = x0, z = z0, d = d0; pts.push({ x, y: ground(x, z) + 0.055, z, d, t: t0 });
    for (let i = 0; i < n; i++) {
      const zig = (i % 2 ? 1 : -1) * rnd(0.28, 0.62), th = th0 + zig + rnd(-0.22, 0.22), s = step * rnd(0.72, 1.28);
      x += Math.cos(th) * s; z += Math.sin(th) * s; d += s;
      pts.push({ x, y: ground(x, z) + 0.055, z, d, t: branch ? t0 + (d - d0) / 9 : crackArrival(d, dE) });
    }
    cracks.push({ pts, w0, w1, seed, branch });
  };
  for (let i = 0; i < G.cracks; i++) {
    const th = i === 0 ? aE + rnd(-0.10, 0.10) * Math.min(1, 7 / dE) : aE + (i / G.cracks) * TAU + rnd(-0.22, 0.22), o0 = i === 0 ? { x: impact.x, z: impact.z, t: T.hit } : seedAt, d0 = i === 0 ? 0 : far, edge = reach(S, o0.x, o0.z, th);
    const len = i === 0 ? Math.min(dE + rnd(4.5, 6.5), edge * 0.98) : edge * rnd(0.62, 0.98); if (len < 0.8) continue; const sr = (i === 0 ? 0.28 : rnd(0.18, 0.30)) * (0.85 + 0.3 * (1 - clamp(len / 16, 0, 1)));
    walk(o0.x + Math.cos(th) * 0.12, o0.z + Math.sin(th) * 0.12, th, len, sr, sr * rnd(0.15, 0.24), o0.t, d0 + 0.12, false, R());
  }
  for (let i = 0; i < G.branches; i++) {
    const c = cracks[Math.floor(R() * Math.min(G.cracks, cracks.length))]!, n = 1 + Math.floor(R() * (c.pts.length - 2)), p = c.pts[n]!, prev = c.pts[n - 1]!, side = R() < 0.5 ? 1 : -1, th = Math.atan2(p.z - prev.z, p.x - prev.x) + side * rnd(0.5, 1.1), len = Math.min(rnd(1.3, 3.8), reach(S, p.x, p.z, th) * 0.95), wide = rnd(0.08, 0.13), seed = R();
    if (covers(S, p.x, p.z) && len > 0.5) walk(p.x, p.z, th, len, wide, 0.026, p.t + 0.01, p.d, true, seed);
  }

  /* ---- 빙하 능선: 비스듬히 기운 기둥들 ---- */
  const nmaj = Math.max(6, Math.round(G.ridge * 0.34)), nmin = G.ridge - nmaj;
  /* 영웅 기둥 하나가 가장 높이 솟고, 나머지 큰 기둥은 그 둘레에서 차례로 낮아진다. 기울기는 저마다 조금씩 다르다 */
  const hx = 0.55, hz = 0.15;
  for (let j = 0; j < nmaj; j++) {
    let r: number, f: number, len: number;
    if (j === 0) { r = hx; f = hz; len = 5.6 * k * rnd(0.95, 1.05); }
    else { const a = (j - 1) / (nmaj - 1) * TAU + rnd(-0.28, 0.28), d = rnd(0.45, 1.3), k0 = (j - 1) / (nmaj - 1); r = hx + Math.cos(a) * d * 1.15 + 0.55; f = hz + Math.sin(a) * d * 0.95; len = mix(4.6, 2.7, k0) * k * rnd(0.88, 1.12); }
    const base = spot(r, f, rnd(-0.08, -0.02)), wide = len * rnd(0.13, 0.20), deep = rnd(0.75, 1.0);
    const tj = TILT + mix(-0.28, 0.20, R()) + (j === 0 ? 0.02 : 0), yw = rnd(-0.22, 0.22), cy = Math.cos(yw), sy = Math.sin(yw);
    const dx = right.x * cy + ahead.x * sy, dz = right.z * cy + ahead.z * sy, dir = unit({ x: dx * Math.sin(tj), y: Math.cos(tj), z: dz * Math.sin(tj) });
    crystals.push({ base, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: j === 0 ? 0 : 0.04 + 0.14 * (j - 1) / Math.max(1, nmaj - 1) + rnd(0, 0.04), rise: j === 0 ? rnd(0.48, 0.56) : rnd(0.40, 0.56), kind: 0, fold: R(), melt: Infinity });
  }
  for (let j = 0; j < nmin; j++) {
    const a = R() * TAU, d = rnd(0.9, 2.5) + (j % 4 === 0 ? 0.4 : 0), r = hx + Math.cos(a) * d * 1.15, f = hz + Math.sin(a) * d * 0.9;
    const base = spot(r, f, rnd(-0.06, -0.01)), len = (1.0 + 1.9 * Math.pow(R(), 1.3)) * k, wide = len * rnd(0.10, 0.17), deep = rnd(0.7, 1.0);
    const ox = right.x * (Math.cos(a) * 0.65 + 0.4) + ahead.x * Math.sin(a) * 0.65, oz = right.z * (Math.cos(a) * 0.65 + 0.4) + ahead.z * Math.sin(a) * 0.65, ol = Math.hypot(ox, oz) || 1;
    const tj = TILT + rnd(-0.32, 0.42), dir = unit({ x: ox / ol * Math.sin(tj) * 0.75 + right.x * Math.sin(tj) * 0.25, y: Math.cos(tj), z: oz / ol * Math.sin(tj) * 0.75 + right.z * Math.sin(tj) * 0.25 });
    crystals.push({ base, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: 0.10 + 0.42 * R(), rise: rnd(0.30, 0.52), kind: 1, fold: R(), melt: Infinity });
  }
  /* 풀 위 서리 결정: 서리 테두리가 지나간 자리마다 돋고, 그 자리가 녹을 때 스러진다. 셋에 하나는 원의 가장자리를 두른다 */
  for (let j = 0; j < G.ground; j++) {
    const rim = j % 3 === 0; let p = within(rim); for (let i = 0; i < 6 && (Math.hypot(p.x - eruption.x, p.z - eruption.z) < 2.8 * k || Math.hypot(p.x - from.x, p.z - from.z) < 0.9); i++) p = within(rim);
    const { x, z } = p, len = (0.18 + 0.42 * Math.pow(R(), 1.5)) * (rim ? 1.25 : 1), wide = len * rnd(0.15, 0.24), deep = rnd(0.8, 1.0);
    const dir = unit({ x: right.x * rnd(-0.34, 0.34) + ahead.x * rnd(-0.34, 0.34), y: 1, z: right.z * rnd(-0.34, 0.34) + ahead.z * rnd(-0.34, 0.34) });
    crystals.push({ base: { x, y: ground(x, z) - 0.02, z }, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: frostArrival(S, x, z) + rnd(0, 0.05), rise: rnd(0.26, 0.38), kind: 2, fold: R(), melt: Math.min(tau(T.end) - 0.42, frostLeave(S, x, z) - 0.12) });
  }

  /* ---- 다이아 파편 ---- */
  const wind: V3 = { x: right.x * 1.4, y: 0, z: right.z * 1.4 };
  const settleLand = (s: Shard): void => {
    if (s.kind === 1) return; const qmax = Math.max(0.1, s.die - s.t0);
    for (let q = 0.04; q <= qmax; q += 0.04) { const p = fly(s.p0, s.v, q, 1.15, -4.6, wind); if (p.y <= ground(p.x, p.z) + s.hs * 0.45) { s.land = { t: s.t0 + q, x: p.x, y: ground(p.x, p.z) + s.hs * 0.45, z: p.z }; if (s.die < s.land.t + 0.5) s.die = Math.min(T.last + 0.1, s.land.t + 0.5); break; } }
  };
  for (let j = 0; j < G.hover; j++) {
    const along = rnd(2.0, 4.9) * k, p0 = add(add(add(eruption, tiltU, along), right, rnd(0.2, 3.0) * k), ahead, rnd(-1.0, 1.2) * k); p0.y = Math.max(p0.y, ground(p0.x, p0.z) + 1.3);
    const hs = rnd(0.11, 0.27); shards.push({ kind: 1, p0, v: { x: 0, y: 0, z: 0 }, t0: T.peak - 0.15 + rnd(0, 0.3), die: T.last - rnd(-0.10, 0.62), hs, ht: hs * rnd(2.0, 2.8), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(0.45, 1.1), seed: R(), land: null });
  }
  for (let j = 0; j < G.shards; j++) {
    const s = rnd(0.6, 5.2) * k, p0 = add(add(add(eruption, tiltU, s), right, rnd(-1.2, 1.2) * k), ahead, rnd(-1.0, 1.0) * k);
    const v = add(add(add({ x: right.x * rnd(2.6, 9.2) * k, y: 0, z: right.z * rnd(2.6, 9.2) * k }, { x: 0, y: rnd(1.4, 5.8), z: 0 }, 1), ahead, rnd(-1.6, 1.6) * k), tiltU, rnd(0.8, 2.4));
    const hs = rnd(0.07, 0.20), evap = R() < 0.30;
    shards.push({ kind: 0, p0: add(p0, { x: 0, y: 0.15, z: 0 }, 1), v, t0: T.erupt + 0.22 + 0.86 * Math.pow(R(), 0.85), die: evap ? T.break0 + rnd(0.87, 1.82) : T.last - rnd(0, 0.8), hs, ht: hs * rnd(1.35, 2.1), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(2.5, 7.5), seed: R(), land: null });
    settleLand(shards[shards.length - 1]!);
  }
  for (let j = 0; j < G.fall; j++) {
    const s = rnd(0.5, 5.0) * k, p0 = add(add(add(eruption, tiltU, s), right, rnd(-0.9, 0.9) * k), ahead, rnd(-0.8, 0.8) * k);
    const v = add(add({ x: right.x * rnd(1.4, 5.2) * k, y: 0, z: right.z * rnd(1.4, 5.2) * k }, { x: 0, y: rnd(0.6, 3.0), z: 0 }, 1), ahead, rnd(-1.2, 1.2));
    const hs = rnd(0.075, 0.19), t0 = T.break0 + rnd(0, 0.58);
    shards.push({ kind: 3, p0, v, t0, die: Math.min(T.last, t0 + rnd(1.0, 2.0)), hs, ht: hs * rnd(1.35, 2.0), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(2.2, 6.0), seed: R(), land: null });
    settleLand(shards[shards.length - 1]!);
  }

  /* ---- 찬 안개 ---- */
  const nb = Math.round(G.mist * 0.46), np = Math.round(G.mist * 0.28), nc = Math.round(G.mist * 0.16), nfog = Math.max(2, G.mist - nb - np - nc);
  for (let j = 0; j < nb; j++) { const at = spot(rnd(-2.6, 3.4), rnd(-2.2, 1.6)), s0 = rnd(1.0, 1.9) * k; at.y += rnd(0.3, 1.4) * k; puffs.push({ at, v: { x: right.x * rnd(1.1, 2.8), y: rnd(0.3, 0.9), z: right.z * rnd(1.1, 2.8) }, t0: T.erupt + rnd(0.08, 0.78), life: rnd(2.2, 3.3), s0, s1: s0 * rnd(1.9, 2.8), alpha: rnd(0.13, 0.25), seed: R(), kind: 0, heat: rnd(0.05, 0.25), sx: rnd(1.05, 1.4), sy: rnd(0.82, 1.05), rot: rnd(0, TAU) }); }
  for (let j = 0; j < np; j++) { const at = add(add(add(eruption, tiltU, rnd(0.7, 3.4) * k), right, rnd(-1.0, 1.0) * k), ahead, rnd(-0.9, 0.9) * k); const s0 = rnd(0.75, 1.35) * k, kp = rnd(0.7, 1.5); puffs.push({ at, v: { x: tiltU.x * kp, y: tiltU.y * kp, z: tiltU.z * kp }, t0: T.erupt + rnd(0.2, 0.75), life: rnd(1.5, 2.4), s0, s1: s0 * rnd(1.6, 2.2), alpha: rnd(0.11, 0.20), seed: R(), kind: 0, heat: rnd(0.25, 0.5), sx: rnd(0.9, 1.2), sy: rnd(1.0, 1.35), rot: rnd(-0.6, 0.6) }); }
  for (let j = 0; j < nc; j++) { const at = spot(rnd(-2.2, 2.4), rnd(-1.8, 1.8)), s0 = rnd(1.1, 1.9) * k; at.y += rnd(0.4, 1.5) * k; puffs.push({ at, v: { x: right.x * rnd(1.3, 2.6), y: rnd(0.3, 0.7), z: right.z * rnd(1.3, 2.6) }, t0: T.break0 + rnd(0.1, 0.7), life: rnd(1.7, 2.5), s0, s1: s0 * rnd(1.9, 2.6), alpha: rnd(0.20, 0.34), seed: R(), kind: 0, heat: 0.05, sx: rnd(1.05, 1.4), sy: rnd(0.82, 1.0), rot: rnd(0, TAU) }); }
  for (let j = 0; j < nfog; j++) { const at = within(false), s0 = rnd(1.0, 1.9); at.y += rnd(0.25, 0.55); puffs.push({ at, v: { x: right.x * rnd(0.4, 0.9), y: rnd(0.05, 0.2), z: right.z * rnd(0.4, 0.9) }, t0: seedAt.t + rnd(0.15, 0.9), life: rnd(2.6, 4.0), s0, s1: s0 * rnd(1.5, 2.0), alpha: rnd(0.08, 0.15), seed: R(), kind: 1, heat: 0, sx: rnd(1.2, 1.7), sy: rnd(0.42, 0.62), rot: rnd(0, TAU) }); }

  /* ---- 불티 ---- */
  const ng = Math.round(G.sparks * 0.11), nib = Math.round(G.sparks * 0.22), ner = Math.round(G.sparks * 0.20), ngl = Math.round(G.sparks * 0.34), nsf = Math.max(10, G.sparks - ng - nib - ner - ngl);
  for (let j = 0; j < ng; j++) { const th = rnd(0, TAU), d = rnd(1.1, 3.8), p: V3 = { x: impact.x + Math.cos(th) * d, y: ground(impact.x + Math.cos(th) * d, impact.z + Math.sin(th) * d) + rnd(0.1, 1.7), z: impact.z + Math.sin(th) * d }; const t0 = rnd(0.08, 0.55); sparks.push({ kind: 4, p, v: { x: 0, y: 0, z: 0 }, to: { x: impact.x, y: impact.y + 0.08, z: impact.z }, t0, life: rnd(0.30, 0.52), size: rnd(0.035, 0.075), drag: 0, g: 0, seed: R(), heat: rnd(0.45, 0.8), tw: 0.25 }); }
  for (let j = 0; j < nib; j++) { const th = rnd(0, TAU), sp = rnd(5, 15), v: V3 = { x: Math.cos(th) * sp, y: rnd(0.4, 3.6), z: Math.sin(th) * sp }, p: V3 = { x: impact.x + Math.cos(th) * 0.2, y: impact.y + 0.1, z: impact.z + Math.sin(th) * 0.2 }; sparks.push({ kind: 3, p, v, to: null, t0: T.hit + rnd(0, 0.12), life: rnd(0.28, 0.78), size: rnd(0.05, 0.11), drag: 3.2, g: -6, seed: R(), heat: rnd(0.7, 1), tw: 0 }); }
  for (let j = 0; j < ner; j++) { const s = rnd(0.4, 5.0) * k, p = add(add(add(eruption, tiltU, s), right, rnd(-1.2, 1.2) * k), ahead, rnd(-1.0, 1.0) * k), v = add(add({ x: right.x * rnd(1.5, 7.5) * k, y: 0, z: right.z * rnd(1.5, 7.5) * k }, { x: 0, y: rnd(0.6, 4.2), z: 0 }, 1), ahead, rnd(-2, 2)); sparks.push({ kind: 3, p, v, to: null, t0: T.erupt + 0.18 + 0.92 * R(), life: rnd(0.45, 1.15), size: rnd(0.045, 0.11), drag: 1.6, g: -4, seed: R(), heat: rnd(0.75, 1), tw: 0 }); }
  for (let j = 0; j < ngl; j++) { const { x, z } = within(false), t0 = frostArrival(S, x, z) + rnd(0, 0.06), gone = Math.min(tau(T.end) - 0.04, frostLeave(S, x, z) + 0.30); sparks.push({ kind: R() < 0.34 ? 1 : 0, p: { x, y: ground(x, z) + rnd(0.12, 0.66), z }, v: { x: 0, y: 0, z: 0 }, to: null, t0, life: gone - t0, size: rnd(0.042, 0.09), drag: 0, g: 0, seed: R(), heat: rnd(0.35, 0.7), tw: 1 }); }
  for (let j = 0; j < nsf; j++) { const { x, z } = within(false); sparks.push({ kind: 2, p: { x, y: ground(x, z) + rnd(0.5, 4.6), z }, v: { x: right.x * rnd(0.5, 1.3) + rnd(-0.2, 0.2), y: rnd(-0.7, -0.25), z: right.z * rnd(0.5, 1.3) + rnd(-0.2, 0.2) }, to: null, t0: rnd(T.erupt - 0.1, T.break0 - 0.05), life: rnd(1.0, 2.2), size: rnd(0.03, 0.062), drag: 0, g: 0, seed: R(), heat: 0.15, tw: 0.35 }); }

  S.score = ArcScore.compose({
    length: T.end,
    spans: { wind: [0, T.slam0], slam: [T.slam0, T.hit], crack: [T.hit, T.spread], erupt: [T.erupt, T.peak], stand: [T.peak, T.break0], fall: [T.break0, T.break1], day: [T.day0, T.day1], thaw: [T.melt, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.slam0, name: 'slam' }, { t: T.hit, name: 'hit' }, { t: T.spread, name: 'spread' }, { t: T.erupt, name: 'erupt' }, { t: T.peak, name: 'peak' }, { t: T.burst, name: 'burst' }, { t: T.break0, name: 'break' }, { t: T.break1, name: 'shattered' }, { t: T.day0, name: 'day' }, { t: T.melt, name: 'melt' }, { t: T.last, name: 'last' }],
  });
  return S;
}

export function detail(g: Grade): { ice: number; shard: number; crack: number; mist: number; spark: number; glow: number } { const G = GRADES[g]; return { ice: G.ridge + G.ground + 16, shard: G.shards + G.hover + G.fall + 12, crack: G.cracks * 18 + G.branches * 7 + 10, mist: G.mist + 12, spark: G.sparks + 64, glow: 160 }; }

const ArcGlacierRules = { GRADES, T, LIMITS, TILT, times, tau, crackArrival, frost, frostArrival, frostLeave, covers, stage, detail, fly, qmul };
export default ArcGlacierRules;
