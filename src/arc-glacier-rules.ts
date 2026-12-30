/* 절대영도 · 빙결 균열의 규칙: 언제, 어디서, 무엇이. 화면을 모른다.
   "땅을 얼리는 마법"이다. 지팡이를 들어 내리치는 순간 발밑에서 서리 균열이 사방으로 달려 나가며 풀밭이 서리로 굳고,
   앞쪽 빈터에서 비스듬히 누운 거대한 빙하 능선이 얼음 결정 덩어리로 솟아오른다. 능선이 부서지며 옆으로 튀어 나간 다이아 파편과
   풀 위에 돋은 서리 결정은 하늘이 낮으로 돌아온 뒤에도 한참 반짝인다.
   악보(시각)와 자리(배치)를 시드 하나로 만든다. 그림은 src/arc-glacier.ts가 그린다. */
import ArcScore from './arc-score.ts';
import type { Score } from './arc-score.ts';

export interface V3 { x: number; y: number; z: number }
export type Grade = 'low' | 'mid' | 'high';
export type Ground = (x: number, z: number) => number;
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
  break0: 3.28, break1: 3.98, day0: 4.02, day1: 5.02, last: 6.30, end: 6.5,
} as const;
/* 빙하 능선이 기우는 각: 수직에서 0.62라디안(35.5°) → 수평에서 54.5° */
export const TILT = 0.62;

/* 짧은 숨 멎김(히트스톱). 실시간 t를 움직임의 시각 tau로 옮긴다: 세 곳에서 아주 잠깐 거의 멈춘다 */
const HOLDS: readonly (readonly [number, number, number])[] = [[T.hit + 0.006, 0.052, 0.05], [T.erupt + 0.004, 0.044, 0.08], [T.burst + 0.002, 0.036, 0.1]];
export function tau(t: number): number { let m = t; for (const [at, d, r] of HOLDS) if (t > at) m -= Math.min(t - at, d) * (1 - r); return m; }
/* 서리 균열이 거리 d(m)에 닿는 때. 빈터(균열이 모이는 자리)까지 tE에 닿고, 그 너머로는 조금 느려진다 */
export const crackArrival = (d: number, dE: number): number => { const tE = T.erupt - 0.08; return d <= dE ? T.hit + (tE - T.hit) * Math.pow(Math.max(0, d) / dE, 0.72) : tE + (d - dE) / 14; };
/* 얼어붙는 땅의 반지름(m). 바깥 테의 노이즈는 셰이더가 더한다 */
export const frostRadius = (t: number): number => 26 * ArcScore.out(ArcScore.clamp((t - T.hit) / (T.spread - T.hit), 0, 1), 1.7);
export const frostArrival = (d: number): number => T.hit + (T.spread - T.hit) * (1 - Math.pow(1 - Math.min(1, Math.max(0, d) / 26), 1 / 1.7));

export interface CrackPt { x: number; y: number; z: number; d: number; t: number }
export interface Crack { pts: CrackPt[]; w0: number; w1: number; seed: number; branch: boolean }
/* kind 0 능선의 기둥, 1 곁가지, 2 풀 위 서리 결정. delay는 솟기 시작하는 때, rise는 솟는 동안(초), fold는 부서질 때의 어긋남 */
export interface Crystal { base: V3; dir: V3; quat: Quat; len: number; wide: number; deep: number; seed: number; delay: number; rise: number; kind: 0 | 1 | 2; fold: number }
/* kind 0 부서지며 튀는 다이아, 1 떠 있는 다이아, 3 능선이 무너질 때의 파편. die는 사그라지기 시작하는 때 */
export interface Shard { kind: 0 | 1 | 3; p0: V3; v: V3; t0: number; die: number; hs: number; ht: number; axis: V3; spin: number; seed: number; land: { t: number; x: number; y: number; z: number } | null }
export interface Puff { at: V3; v: V3; t0: number; life: number; s0: number; s1: number; alpha: number; seed: number; kind: 0 | 1; heat: number; sx: number; sy: number; rot: number }
/* kind 0 빨려 드는 불티, 1 터지는 불티, 2 느리게 떨어지는 눈, 3 작은 불씨 */
export interface Spark { kind: 0 | 1 | 2 | 3 | 4; p: V3; v: V3; to: V3 | null; t0: number; life: number; size: number; drag: number; g: number; seed: number; heat: number; tw: number }
export interface Stage {
  seed: number; grade: Grade; from: V3; ahead: V3; right: V3; impact: V3; eruption: V3; dE: number; tiltU: V3;
  crystals: Crystal[]; cracks: Crack[]; shards: Shard[]; puffs: Puff[]; sparks: Spark[]; score: Score;
}

const TAU = Math.PI * 2, { clamp, mix } = ArcScore;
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

/* 자리를 잡는다: 서 있는 곳(from)과 보는 쪽(yaw)만 있으면 된다. 땅의 높이는 ground로 읽는다 */
export function stage(o: { seed: number; grade: Grade; from: V3; yaw: number; ground: Ground }): Stage {
  const G = GRADES[o.grade], R = ArcScore.rng(o.seed, 11), rnd = (a: number, b: number): number => a + (b - a) * R(), ground = o.ground;
  const ahead: V3 = { x: -Math.sin(o.yaw), y: 0, z: -Math.cos(o.yaw) }, right: V3 = { x: -ahead.z, y: 0, z: ahead.x };
  const from: V3 = { x: o.from.x, y: ground(o.from.x, o.from.z), z: o.from.z };
  const ix = from.x + ahead.x * 0.85 + right.x * 0.40, iz = from.z + ahead.z * 0.85 + right.z * 0.40, impact: V3 = { x: ix, y: ground(ix, iz), z: iz };
  const ex = from.x + ahead.x * 7.0 + right.x * 1.75, ez = from.z + ahead.z * 7.0 + right.z * 1.75, eruption: V3 = { x: ex, y: ground(ex, ez), z: ez };
  const dE = Math.hypot(eruption.x - impact.x, eruption.z - impact.z);
  const aE = Math.atan2(eruption.z - impact.z, eruption.x - impact.x); // 빈터를 향한 각(세계 xz)
  const tiltU: V3 = unit({ x: right.x * Math.sin(TILT), y: Math.cos(TILT), z: right.z * Math.sin(TILT) });
  const spot = (r: number, f: number, y = 0): V3 => { const x = eruption.x + right.x * r + ahead.x * f, z = eruption.z + right.z * r + ahead.z * f; return { x, y: ground(x, z) + y, z }; };

  /* ---- 서리 균열: 발밑에서 사방으로. 첫 줄기는 빈터를 겨눈다 ---- */
  const cracks: Crack[] = [], walk = (x0: number, z0: number, th0: number, len: number, w0: number, w1: number, t0: number, d0: number, branch: boolean, seed: number): void => {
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
    const th = i === 0 ? aE + rnd(-0.10, 0.10) : aE + (i / G.cracks) * TAU + rnd(-0.22, 0.22);
    const len = i === 0 ? dE + rnd(4.5, 6.5) : rnd(5.5, 15.5), sr = (i === 0 ? 0.28 : rnd(0.18, 0.30)) * (0.85 + 0.3 * (1 - clamp(len / 16, 0, 1)));
    walk(impact.x + Math.cos(th) * 0.12, impact.z + Math.sin(th) * 0.12, th, len, sr, sr * rnd(0.15, 0.24), T.hit, 0.12, false, R());
  }
  for (let i = 0; i < G.branches; i++) {
    const c = cracks[Math.floor(R() * Math.min(G.cracks, cracks.length))]!, k = 1 + Math.floor(R() * (c.pts.length - 2)), p = c.pts[k]!, prev = c.pts[k - 1]!, dirA = Math.atan2(p.z - prev.z, p.x - prev.x), side = R() < 0.5 ? 1 : -1;
    walk(p.x, p.z, dirA + side * rnd(0.5, 1.1), rnd(1.3, 3.8), rnd(0.08, 0.13), 0.026, p.t + 0.01, p.d, true, R());
  }

  /* ---- 빙하 능선: 비스듬히 기운 기둥들 ---- */
  const crystals: Crystal[] = [], nmaj = Math.max(6, Math.round(G.ridge * 0.34)), nmin = G.ridge - nmaj;
  /* 영웅 기둥 하나가 가장 높이 솟고, 나머지 큰 기둥은 그 둘레에서 차례로 낮아진다. 기울기는 저마다 조금씩 다르다 */
  const hx = 0.55, hz = 0.15;
  for (let j = 0; j < nmaj; j++) {
    let r: number, f: number, len: number;
    if (j === 0) { r = hx; f = hz; len = 5.6 * rnd(0.95, 1.05); }
    else { const a = (j - 1) / (nmaj - 1) * TAU + rnd(-0.28, 0.28), d = rnd(0.45, 1.3), k0 = (j - 1) / (nmaj - 1); r = hx + Math.cos(a) * d * 1.15 + 0.55; f = hz + Math.sin(a) * d * 0.95; len = mix(4.6, 2.7, k0) * rnd(0.88, 1.12); }
    const base = spot(r, f, rnd(-0.08, -0.02)), wide = len * rnd(0.13, 0.20), deep = rnd(0.75, 1.0);
    const tj = TILT + mix(-0.28, 0.20, R()) + (j === 0 ? 0.02 : 0), yw = rnd(-0.22, 0.22), cy = Math.cos(yw), sy = Math.sin(yw);
    const dx = right.x * cy + ahead.x * sy, dz = right.z * cy + ahead.z * sy, dir = unit({ x: dx * Math.sin(tj), y: Math.cos(tj), z: dz * Math.sin(tj) });
    crystals.push({ base, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: j === 0 ? 0 : 0.04 + 0.14 * (j - 1) / Math.max(1, nmaj - 1) + rnd(0, 0.04), rise: j === 0 ? rnd(0.48, 0.56) : rnd(0.40, 0.56), kind: 0, fold: R() });
  }
  for (let j = 0; j < nmin; j++) {
    const a = R() * TAU, d = rnd(0.9, 2.5) + (j % 4 === 0 ? 0.4 : 0), r = hx + Math.cos(a) * d * 1.15, f = hz + Math.sin(a) * d * 0.9;
    const base = spot(r, f, rnd(-0.06, -0.01)), len = 1.0 + 1.9 * Math.pow(R(), 1.3), wide = len * rnd(0.10, 0.17), deep = rnd(0.7, 1.0);
    const ox = right.x * (Math.cos(a) * 0.65 + 0.4) + ahead.x * Math.sin(a) * 0.65, oz = right.z * (Math.cos(a) * 0.65 + 0.4) + ahead.z * Math.sin(a) * 0.65, ol = Math.hypot(ox, oz) || 1;
    const tj = TILT + rnd(-0.32, 0.42), dir = unit({ x: ox / ol * Math.sin(tj) * 0.75 + right.x * Math.sin(tj) * 0.25, y: Math.cos(tj), z: oz / ol * Math.sin(tj) * 0.75 + right.z * Math.sin(tj) * 0.25 });
    crystals.push({ base, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: 0.10 + 0.42 * R(), rise: rnd(0.30, 0.52), kind: 1, fold: R() });
  }
  /* 풀 위 서리 결정: 서리 테두리가 지나간 자리마다 돋는다 */
  for (let j = 0; j < G.ground; j++) {
    const d = 1.15 + 13.5 * Math.sqrt(R()), th = aE + rnd(-1.08, 1.08);
    const x = impact.x + Math.cos(th) * d, z = impact.z + Math.sin(th) * d;
    if (Math.hypot(x - eruption.x, z - eruption.z) < 2.8) continue;
    const len = 0.18 + 0.42 * Math.pow(R(), 1.5), wide = len * rnd(0.15, 0.24), deep = rnd(0.8, 1.0);
    const dir = unit({ x: right.x * rnd(-0.34, 0.34) + ahead.x * rnd(-0.34, 0.34), y: 1, z: right.z * rnd(-0.34, 0.34) + ahead.z * rnd(-0.34, 0.34) });
    crystals.push({ base: { x, y: ground(x, z) - 0.02, z }, dir, quat: qFromDir(dir, rnd(0, TAU)), len, wide, deep, seed: R(), delay: frostArrival(d) + rnd(0, 0.05), rise: rnd(0.26, 0.38), kind: 2, fold: R() });
  }

  /* ---- 다이아 파편 ---- */
  const shards: Shard[] = [], wind: V3 = { x: right.x * 1.4, y: 0, z: right.z * 1.4 };
  const settleLand = (s: Shard): void => {
    if (s.kind === 1) return; const qmax = Math.max(0.1, s.die - s.t0);
    for (let q = 0.04; q <= qmax; q += 0.04) { const p = fly(s.p0, s.v, q, 1.15, -4.6, wind); if (p.y <= ground(p.x, p.z) + s.hs * 0.45) { s.land = { t: s.t0 + q, x: p.x, y: ground(p.x, p.z) + s.hs * 0.45, z: p.z }; if (s.die < s.land.t + 0.5) s.die = s.land.t + 0.5; break; } }
  };
  for (let j = 0; j < G.hover; j++) {
    const along = rnd(2.0, 4.9), p0 = add(add(add(eruption, tiltU, along), right, rnd(0.2, 3.0)), ahead, rnd(-1.0, 1.2)); p0.y = Math.max(p0.y, ground(p0.x, p0.z) + 1.3);
    const hs = rnd(0.11, 0.27); shards.push({ kind: 1, p0, v: { x: 0, y: 0, z: 0 }, t0: T.peak - 0.15 + rnd(0, 0.3), die: T.last + rnd(0.02, 0.12), hs, ht: hs * rnd(2.0, 2.8), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(0.45, 1.1), seed: R(), land: null });
  }
  for (let j = 0; j < G.shards; j++) {
    const s = rnd(0.6, 5.2), p0 = add(add(add(eruption, tiltU, s), right, rnd(-1.2, 1.2)), ahead, rnd(-1.0, 1.0));
    const v = add(add(add({ x: right.x * rnd(2.6, 9.2), y: 0, z: right.z * rnd(2.6, 9.2) }, { x: 0, y: rnd(1.4, 5.8), z: 0 }, 1), ahead, rnd(-1.6, 1.6)), tiltU, rnd(0.8, 2.4));
    const hs = rnd(0.07, 0.20), evap = R() < 0.30;
    shards.push({ kind: 0, p0: add(p0, { x: 0, y: 0.15, z: 0 }, 1), v, t0: T.erupt + 0.22 + 0.86 * Math.pow(R(), 0.85), die: evap ? rnd(4.15, 5.1) : T.last - rnd(0, 1.1), hs, ht: hs * rnd(1.35, 2.1), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(2.5, 7.5), seed: R(), land: null });
    settleLand(shards[shards.length - 1]!);
  }
  for (let j = 0; j < G.fall; j++) {
    const s = rnd(0.5, 5.0), p0 = add(add(add(eruption, tiltU, s), right, rnd(-0.9, 0.9)), ahead, rnd(-0.8, 0.8));
    const v = add(add({ x: right.x * rnd(1.4, 5.2), y: 0, z: right.z * rnd(1.4, 5.2) }, { x: 0, y: rnd(0.6, 3.0), z: 0 }, 1), ahead, rnd(-1.2, 1.2));
    const hs = rnd(0.075, 0.19), t0 = T.break0 + rnd(0, 0.58);
    shards.push({ kind: 3, p0, v, t0, die: t0 + rnd(1.0, 2.0), hs, ht: hs * rnd(1.35, 2.0), axis: unit({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-1, 1) }), spin: rnd(2.2, 6.0), seed: R(), land: null });
    settleLand(shards[shards.length - 1]!);
  }

  /* ---- 찬 안개 ---- */
  const puffs: Puff[] = [], nb = Math.round(G.mist * 0.46), np = Math.round(G.mist * 0.28), nc = Math.round(G.mist * 0.16), nfog = Math.max(2, G.mist - nb - np - nc);
  for (let j = 0; j < nb; j++) { const at = spot(rnd(-2.6, 3.4), rnd(-2.2, 1.6)), s0 = rnd(1.0, 1.9); at.y += rnd(0.3, 1.4); puffs.push({ at, v: { x: right.x * rnd(1.1, 2.8), y: rnd(0.3, 0.9), z: right.z * rnd(1.1, 2.8) }, t0: T.erupt + rnd(0.08, 0.78), life: rnd(2.2, 3.3), s0, s1: s0 * rnd(1.9, 2.8), alpha: rnd(0.22, 0.40), seed: R(), kind: 0, heat: rnd(0.05, 0.25), sx: rnd(1.05, 1.4), sy: rnd(0.82, 1.05), rot: rnd(0, TAU) }); }
  for (let j = 0; j < np; j++) { const at = add(add(add(eruption, tiltU, rnd(0.7, 3.4)), right, rnd(-1.0, 1.0)), ahead, rnd(-0.9, 0.9)); const s0 = rnd(0.75, 1.35), kp = rnd(0.7, 1.5); puffs.push({ at, v: { x: tiltU.x * kp, y: tiltU.y * kp, z: tiltU.z * kp }, t0: T.erupt + rnd(0.2, 0.75), life: rnd(1.5, 2.4), s0, s1: s0 * rnd(1.6, 2.2), alpha: rnd(0.22, 0.36), seed: R(), kind: 0, heat: rnd(0.25, 0.5), sx: rnd(0.9, 1.2), sy: rnd(1.0, 1.35), rot: rnd(-0.6, 0.6) }); }
  for (let j = 0; j < nc; j++) { const at = spot(rnd(-2.2, 2.4), rnd(-1.8, 1.8)), s0 = rnd(1.1, 1.9); at.y += rnd(0.4, 1.5); puffs.push({ at, v: { x: right.x * rnd(1.3, 2.6), y: rnd(0.3, 0.7), z: right.z * rnd(1.3, 2.6) }, t0: T.break0 + rnd(0.1, 0.7), life: rnd(1.7, 2.5), s0, s1: s0 * rnd(1.9, 2.6), alpha: rnd(0.28, 0.44), seed: R(), kind: 0, heat: 0.05, sx: rnd(1.05, 1.4), sy: rnd(0.82, 1.0), rot: rnd(0, TAU) }); }
  for (let j = 0; j < nfog; j++) { const d = rnd(1.2, 6.5), th = aE + rnd(-1.1, 1.1), x = impact.x + Math.cos(th) * d, z = impact.z + Math.sin(th) * d, at: V3 = { x, y: ground(x, z) + rnd(0.25, 0.55), z }, s0 = rnd(1.0, 1.9); puffs.push({ at, v: { x: right.x * rnd(0.4, 0.9), y: rnd(0.05, 0.2), z: right.z * rnd(0.4, 0.9) }, t0: T.hit + rnd(0.15, 0.9), life: rnd(2.6, 4.0), s0, s1: s0 * rnd(1.5, 2.0), alpha: rnd(0.08, 0.15), seed: R(), kind: 1, heat: 0, sx: rnd(1.2, 1.7), sy: rnd(0.42, 0.62), rot: rnd(0, TAU) }); }

  /* ---- 불티 ---- */
  const sparks: Spark[] = [], ng = Math.round(G.sparks * 0.11), nib = Math.round(G.sparks * 0.22), ner = Math.round(G.sparks * 0.20), ngl = Math.round(G.sparks * 0.34), nsf = Math.max(10, G.sparks - ng - nib - ner - ngl);
  for (let j = 0; j < ng; j++) { const th = rnd(0, TAU), d = rnd(1.1, 3.8), p: V3 = { x: impact.x + Math.cos(th) * d, y: ground(impact.x + Math.cos(th) * d, impact.z + Math.sin(th) * d) + rnd(0.1, 1.7), z: impact.z + Math.sin(th) * d }; const t0 = rnd(0.08, 0.55); sparks.push({ kind: 4, p, v: { x: 0, y: 0, z: 0 }, to: { x: impact.x, y: impact.y + 0.08, z: impact.z }, t0, life: rnd(0.30, 0.52), size: rnd(0.035, 0.075), drag: 0, g: 0, seed: R(), heat: rnd(0.45, 0.8), tw: 0.25 }); }
  for (let j = 0; j < nib; j++) { const th = rnd(0, TAU), sp = rnd(5, 15), v: V3 = { x: Math.cos(th) * sp, y: rnd(0.4, 3.6), z: Math.sin(th) * sp }, p: V3 = { x: impact.x + Math.cos(th) * 0.2, y: impact.y + 0.1, z: impact.z + Math.sin(th) * 0.2 }; sparks.push({ kind: 3, p, v, to: null, t0: T.hit + rnd(0, 0.12), life: rnd(0.28, 0.78), size: rnd(0.05, 0.11), drag: 3.2, g: -6, seed: R(), heat: rnd(0.7, 1), tw: 0 }); }
  for (let j = 0; j < ner; j++) { const s = rnd(0.4, 5.0), p = add(add(add(eruption, tiltU, s), right, rnd(-1.2, 1.2)), ahead, rnd(-1.0, 1.0)), v = add(add({ x: right.x * rnd(1.5, 7.5), y: 0, z: right.z * rnd(1.5, 7.5) }, { x: 0, y: rnd(0.6, 4.2), z: 0 }, 1), ahead, rnd(-2, 2)); sparks.push({ kind: 3, p, v, to: null, t0: T.erupt + 0.18 + 0.92 * R(), life: rnd(0.45, 1.15), size: rnd(0.045, 0.11), drag: 1.6, g: -4, seed: R(), heat: rnd(0.75, 1), tw: 0 }); }
  for (let j = 0; j < ngl; j++) { const d = 1.1 + 15 * Math.sqrt(R()), th = aE + rnd(-1.25, 1.25), x = impact.x + Math.cos(th) * d, z = impact.z + Math.sin(th) * d, t0 = frostArrival(d) + rnd(0, 0.06); sparks.push({ kind: R() < 0.34 ? 1 : 0, p: { x, y: ground(x, z) + rnd(0.12, 0.66), z }, v: { x: 0, y: 0, z: 0 }, to: null, t0, life: T.last + rnd(0.05, 0.2) - t0, size: rnd(0.042, 0.09), drag: 0, g: 0, seed: R(), heat: rnd(0.35, 0.7), tw: 1 }); }
  for (let j = 0; j < nsf; j++) { const x = eruption.x + rnd(-7, 7), z = eruption.z + rnd(-6, 6); sparks.push({ kind: 2, p: { x, y: ground(x, z) + rnd(0.5, 4.6), z }, v: { x: right.x * rnd(0.5, 1.3) + rnd(-0.2, 0.2), y: rnd(-0.7, -0.25), z: right.z * rnd(0.5, 1.3) + rnd(-0.2, 0.2) }, to: null, t0: T.erupt - 0.1 + rnd(0, 1.9), life: rnd(1.0, 2.2), size: rnd(0.03, 0.062), drag: 0, g: 0, seed: R(), heat: 0.15, tw: 0.35 }); }

  const score = ArcScore.compose({
    length: T.end,
    spans: { wind: [0, T.slam0], slam: [T.slam0, T.hit], crack: [T.hit, T.spread], erupt: [T.erupt, T.peak], stand: [T.peak, T.break0], fall: [T.break0, T.break1], day: [T.day0, T.day1], after: [T.day1, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.slam0, name: 'slam' }, { t: T.hit, name: 'hit' }, { t: T.spread, name: 'spread' }, { t: T.erupt, name: 'erupt' }, { t: T.peak, name: 'peak' }, { t: T.burst, name: 'burst' }, { t: T.break0, name: 'break' }, { t: T.break1, name: 'shattered' }, { t: T.day0, name: 'day' }, { t: T.last, name: 'last' }],
  });
  return { seed: o.seed, grade: o.grade, from, ahead, right, impact, eruption, dE, tiltU, crystals, cracks, shards, puffs, sparks, score };
}

export function detail(g: Grade): { ice: number; shard: number; crack: number; mist: number; spark: number; glow: number } { const G = GRADES[g]; return { ice: G.ridge + G.ground + 16, shard: G.shards + G.hover + G.fall + 12, crack: G.cracks * 18 + G.branches * 7 + 10, mist: G.mist + 12, spark: G.sparks + 64, glow: 160 }; }

const ArcGlacierRules = { GRADES, T, TILT, tau, crackArrival, frostRadius, frostArrival, stage, detail, fly, qmul };
export default ArcGlacierRules;
