/* 빙옥(氷獄) · 봉인 사슬의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   "빙옥에 가두는 봉인"이다. 지팡이를 쥔 채 한 팔을 뻗어 봉인을 지휘하면, 하늘에서 여섯 자루의 거대한 얼음 창이 대각선으로 꽂혀 얼어붙은 땅을 빙 둘러 박힌다(땅은 파지 않는다).
   창 사이로 서리 결정 사슬이 팽팽하게 당겨지고, 얇은 결정면이 지면의 서리 원 위에 각진 결정 감옥을 이룬다. 면에 거미줄 균열이 번지고 숨이 멎은 뒤,
   감옥은 다이아 파편과 소용돌이치는 찬 안개로 바깥을 향해 부서진다. 땅의 서리 원과 파편은 조금 더 남았다가 가장자리부터 녹는다.
   악보(시각)와 자리(배치)를 시드 하나로 만든다. 그림은 src/arc-prison.ts가 그린다.
   감옥의 크기는 조준(src/arc-aim.ts)의 radius 하나로 정한다. 화면의 크기나 겨눈 거리를 묻지 않으므로 어느 기기에서 보든 같은 자리에 같은 크기로 선다.
   hold는 감옥이 다 닫힌 뒤 부서지기까지다. 늘어나면 갇혀 있는 동안이 길어지고, 균열은 늘 부서지기 조금 전에 번진다. */
import ArcAim from './arc-aim.ts';
import ArcScore from './arc-score.ts';
import type { Aim, Ground, Limits, V3 } from './arc-aim.ts';
import type { Score } from './arc-score.ts';

export type { V3 };
export type Quat = readonly [number, number, number, number];
export type Grade = 'low' | 'mid' | 'high';

/* 품질. blocks 창 하나의 벽돌 수, links 사슬 하나의 고리 수(상한), fshards 결정면에서 부서지는 다이아 조각, dshards 통째로 튀어나오는 큰 다이아,
   motes 살아 있는 입자, flares 빛의 눈, sheet 땅 한 장의 결 */
export const GRADES: Record<Grade, { blocks: number; links: number; fshards: number; dshards: number; motes: number; flares: number; sheet: number }> = {
  low: { blocks: 9, links: 14, fshards: 48, dshards: 20, motes: 240, flares: 24, sheet: 26 },
  mid: { blocks: 11, links: 20, fshards: 78, dshards: 30, motes: 520, flares: 36, sheet: 42 },
  high: { blocks: 13, links: 26, fshards: 110, dshards: 42, motes: 900, flares: 48, sheet: 60 },
};

/* 장면의 시각(초). 모든 것은 T.shatter(4.18)를 가운데 두고 정해진다 */
export const T = {
  mark: 0.12, command: 0.30, flight: 0.50, hits: [0.86, 0.975, 1.09, 1.205, 1.32, 1.435],
  chain0: 1.48, chainGap: 0.05, chainSnap: 0.20,
  cage0: 1.86, cageGap: 0.055, cageRise: 0.40,
  roof0: 2.36, roofRise: 0.32,
  crack0: 2.55, crack1: 3.92,
  hush: 3.92, shatter: 4.18,
  day0: 5.10, day1: 6.10,
  melt: 5.55, end: 6.5,
} as const;
/* 감옥이 다 닫히는 때: 지붕의 마지막 세모가 다 자란 때 */
export const CLOSED = T.roof0 + 5 * T.cageGap + T.roofRise;
export type Times = { readonly [K in keyof typeof T]: K extends 'hits' ? readonly number[] : number };
/* 받을 수 있는 조준. 이 밖의 값은 가장 가까운 끝으로 옮긴다 */
export const LIMITS: Limits = { radius: [2, 14], hold: [0.5, 8] };
export function times(hold: number): Times { const by = hold - (T.shatter - CLOSED); return { ...T, crack0: T.crack0 + Math.max(0, by), crack1: T.crack1 + by, hush: T.hush + by, shatter: T.shatter + by, day0: T.day0 + by, day1: T.day1 + by, melt: T.melt + by, end: T.end + by }; }
/* 이 반지름에서 창·파편·안개가 지금의 크기다 */
const SIZE = 6.1;

/* 파편의 날아가는 결. 그림도 같은 값을 쓴다 */
export const DRAG = 1.15, GRAV = 16;

const TAU = Math.PI * 2, { clamp, mix } = ArcScore, deg = Math.PI / 180;
export const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
/* 세 축에서 사원수로 */
export function basis(X: V3, Y: V3, Z: V3): Quat {
  const t = X.x + Y.y + Z.z; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(Y.z - Z.y) / s, (Z.x - X.z) / s, (X.y - Y.x) / s, s / 4]; }
  if (X.x > Y.y && X.x > Z.z) { const s = Math.sqrt(1 + X.x - Y.y - Z.z) * 2; return [s / 4, (Y.x + X.y) / s, (Z.x + X.z) / s, (Y.z - Z.y) / s]; }
  if (Y.y > Z.z) { const s = Math.sqrt(1 + Y.y - X.x - Z.z) * 2; return [(Y.x + X.y) / s, s / 4, (Z.y + Y.z) / s, (Z.x - X.z) / s]; }
  const s = Math.sqrt(1 + Z.z - X.x - Y.y) * 2; return [(Z.x + X.z) / s, (Z.y + Y.z) / s, s / 4, (X.y - Y.x) / s];
}
export const mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function axisQ(u: V3, a: number): Quat { const l = Math.hypot(u.x, u.y, u.z) || 1, s = Math.sin(a / 2) / l; return [u.x * s, u.y * s, u.z * s, Math.cos(a / 2)]; }
export function rotv(q: Quat, v: V3): V3 { const u: V3 = { x: q[0], y: q[1], z: q[2] }, t = cross(u, v), t2 = cross(u, t); return { x: v.x + 2 * (q[3] * t.x + t2.x), y: v.y + 2 * (q[3] * t.y + t2.y), z: v.z + 2 * (q[3] * t.z + t2.z) }; }

/* 창의 벽돌 하나. 로컬 자리(lx,ly,lz)와 반 크기, 실오라기 회전, 씨앗. 부서진 뒤의 궤적(frag)은 stage가 채운다 */
export interface Frag { v0: V3; axis: V3; spin: number; land: number; rest: V3 }
export interface Block { lx: number; ly: number; lz: number; hx: number; hy: number; hz: number; q: Quat; seed: number; frag: Frag | null }
/* 여섯 자루의 창: at 땅에 박히는 자리, dir 꽂히는 축, q 그 축의 자세, len 길이, rad 굵기, hit 박히는 때, attach 사슬이 걸리는 자리 */
export interface Spear { i: number; at: V3; dir: V3; q: Quat; len: number; rad: number; hit: number; flight: number; seed: number; attach: V3; crown: V3; blocks: Block[] }
/* 사슬: pa·pb 걸린 두 자리, len 펴진 길이, n 고리 수, t0 당겨지기 시작하는 때, ring 둘레의 사슬인지 */
export interface Chain { i: number; a: number; b: number; pa: V3; pb: V3; len: number; n: number; t0: number; ring: boolean; seed: number }
/* 결정면 하나. a0→a1이 밑변(또는 꼭대기 변), t0→t1이 윗변. 지붕 세모는 t0=t1=꼭대기 */
export interface Pane { i: number; a0: V3; a1: V3; t0: V3; t1: V3; seed: number; open: number; rise: number; roof: boolean; wall: number; fold: number }
/* 부서져 나오는 다이아 조각 */
export interface Shard { p0: V3; q0: Quat; v0: V3; axis: V3; spin: number; size: V3; seed: number; land: number; rest: V3 }
export interface Stage {
  seed: number; grade: Grade; T: Times; by: number; from: V3; target: V3; right: V3; ahead: V3; dist: number; k: number; R: number; phi0: number; // by: 판정이 사는 시간 때문에 부서짐이 밀린 만큼(초)
  apex: V3; wallH: number; topR: number; spears: Spear[]; chains: Chain[]; panes: Pane[]; shards: Shard[]; score: Score;
}
/* 여기가 얼어 보이는 곳인가: 땅의 서리 원 안 */
export const covers = (S: Stage, x: number, z: number): boolean => Math.hypot(x - S.target.x, z - S.target.z) <= S.R;

function compose(T: Times, spears: Spear[], chains: Chain[], panes: Pane[]): Score {
  const cues: { t: number; name: string; i?: number }[] = [{ t: 0, name: 'begin' }, { t: T.command, name: 'command' }];
  spears.forEach((s, i) => { cues.push({ t: s.hit - s.flight, name: 'launch', i }, { t: s.hit, name: 'hit', i }); });
  chains.forEach((c, i) => { cues.push({ t: c.t0, name: 'chain', i }); });
  panes.forEach(p => { cues.push({ t: p.open, name: p.roof ? 'roof' : 'wall', i: p.i }); });
  cues.push({ t: T.crack0, name: 'crack' }, { t: T.hush, name: 'hush' }, { t: T.shatter, name: 'shatter' }, { t: T.day0, name: 'day' }, { t: T.melt, name: 'melt' }, { t: T.end, name: 'end' });
  return ArcScore.compose({
    length: T.end,
    spans: { command: [0, T.command], volley: [T.command, T.hits[5]!], bind: [T.hits[5]!, T.crack0], crack: [T.crack0, T.hush], hush: [T.hush, T.shatter], shatter: [T.shatter, T.day0], day: [T.day0, T.end] },
    cues,
  });
}

export function stage(o: { seed: number; grade: Grade; aim: Aim; ground: Ground }): Stage {
  const { ground } = o, aim = ArcAim.check(o.aim, LIMITS), { from, at: target } = aim, G = GRADES[o.grade], T = times(aim.hold);
  const dist = Math.hypot(target.x - from.x, target.z - from.z), ahead = ArcAim.ahead(aim.yaw), right = ArcAim.rightOf(ahead), R = aim.radius, k = clamp(R / SIZE, 0.4, 1.4);
  const phi0 = 0.78 + (o.seed % 7) * 0.035, Rg = R * 1.00, rng = ArcScore.rng(o.seed, 1);
  const UA = { x: 0, y: 1, z: 0 }, refZ = { x: 0, y: 0, z: 1 };
  const Rb = R * 0.94, Rt = R * 0.56, wallH = R * 1.12, outT = (18.5 + 2.0 * rng()) * deg, Ha2 = R * 1.50;

  /* ---- 여섯 자루의 창: 빙 둘러 박히고, 모두 바깥으로 활짝 젖혀 왕관처럼 열린다(좌우로 엇갈려 보인다). 번갈아 조금씩 비틀린다 ---- */
  const spears: Spear[] = [];
  for (let i = 0; i < 6; i++) {
    const a = phi0 + i * TAU / 6 + (rng() - 0.5) * 0.05, rdir = { x: Math.cos(a), y: 0, z: Math.sin(a) }, tdir = { x: -Math.sin(a), y: 0, z: Math.cos(a) };
    const rr = Rg * (0.99 + 0.02 * rng()), x = target.x + rdir.x * rr, z = target.z + rdir.z * rr, gy = ground(x, z), sgn = i % 2 === 0 ? 1 : -1;
    const skew = (1.5 + 1.5 * rng()) * deg * sgn;
    const dir = unit({ x: rdir.x * Math.tan(outT) + tdir.x * Math.tan(skew), y: 1, z: rdir.z * Math.tan(outT) + tdir.z * Math.tan(skew) });
    const Y = dir, X = unit(cross(Y, refZ)), Z = cross(X, Y), q = basis(X, Y, Z);
    const len = R * (2.32 + 0.32 * rng()), rad = R * (0.080 + 0.025 * rng());
    const nb = G.blocks, blen = len / nb, blocks: Block[] = [];
    for (let j = 0; j < nb; j++) {
      const u = (j + 0.5) / nb, s = -0.05 * len + u * len * 1.02, prof = Math.max(0.16, Math.round(Math.pow(1 - u, 1.30) * 8.4) / 8.4);
      const tip = j === nb - 1, hx = rad * prof * (0.90 + 0.20 * rng()) * (tip ? 0.50 : 1), hz = hx * (0.82 + 0.30 * rng()), hy = blen * 0.56 * (tip ? 1.45 : 1), lx = (rng() - 0.5) * 0.30 * hx, lz = (rng() - 0.5) * 0.30 * hz;
      blocks.push({ lx, ly: s, lz, hx, hy, hz, q: axisQ(UA, (rng() - 0.5) * 0.5), seed: rng(), frag: null });
    }
    const ha1 = wallH * (i % 2 === 0 ? 0.76 : 1.12); // 둘레 사슬이 번갈아 낮게·높게 걸려 대각선으로 엇갈린다
    const s1 = (target.y + ha1 - gy) / dir.y, attach = { x: x + dir.x * s1, y: gy + dir.y * s1, z: z + dir.z * s1 }, s2 = (target.y + Ha2 - gy) / dir.y, crown = { x: x + dir.x * s2, y: gy + dir.y * s2, z: z + dir.z * s2 };
    spears.push({ i, at: { x, y: gy, z }, dir, q, len, rad, hit: T.hits[i]!, flight: T.flight, seed: rng(), attach, crown, blocks });
  }

  /* ---- 서리 사슬: 이웃한 창끼리 여섯, 마주한 창끼리 셋. 꼭대기보다 조금 아래, 창이 모여드는 높이에 걸린다 ---- */
  const chains: Chain[] = [], linkSp = Math.max(0.10, R * 0.130);
  const addChain = (a: number, b: number, ring: boolean, t0: number): void => {
    const pa = ring ? spears[a]!.attach : spears[a]!.crown, pb = ring ? spears[b]!.attach : spears[b]!.crown, len = Math.hypot(pb.x - pa.x, pb.y - pa.y, pb.z - pa.z);
    chains.push({ i: chains.length, a, b, pa, pb, len, n: clamp(Math.round(len / linkSp), 5, G.links), t0, ring, seed: rng() });
  };
  for (let i = 0; i < 6; i++) addChain(i, (i + 1) % 6, true, T.chain0 + i * T.chainGap);
  for (let i = 0; i < 3; i++) addChain(i, (i + 2) % 6, false, T.chain0 + (6 + i * 1.5) * T.chainGap);

  /* ---- 결정 감옥: 땅의 육각 테두리에서 안쪽으로 오므라드는 여섯 면과 여섯 개의 지붕 세모 ---- */
  const panes: Pane[] = [];
  const ringPt = (a: number, r: number, y: number): V3 => ({ x: target.x + Math.cos(a) * r, y, z: target.z + Math.sin(a) * r });
  const basePt = (a: number, r: number): V3 => { const p = ringPt(a, r, 0); p.y = ground(p.x, p.z); return p; };
  for (let i = 0; i < 6; i++) {
    const a0 = phi0 + i * TAU / 6, a1 = phi0 + (i + 1) * TAU / 6;
    panes.push({ i, a0: basePt(a0, Rb), a1: basePt(a1, Rb), t0: ringPt(a0, Rt, target.y + wallH), t1: ringPt(a1, Rt, target.y + wallH), seed: rng(), open: T.cage0 + i * T.cageGap, rise: T.cageRise, roof: false, wall: i, fold: 0.5 + 0.5 * rng() });
  }
  const apex = { x: target.x, y: target.y + wallH + R * 0.42, z: target.z };
  for (let i = 0; i < 6; i++) {
    const a0 = phi0 + i * TAU / 6, a1 = phi0 + (i + 1) * TAU / 6;
    panes.push({ i: panes.length, a0: ringPt(a0, Rt, target.y + wallH), a1: ringPt(a1, Rt, target.y + wallH), t0: apex, t1: apex, seed: rng(), open: T.roof0 + i * T.cageGap, rise: T.roofRise, roof: true, wall: i, fold: 0.5 + 0.5 * rng() });
  }

  /* ---- 부서져 나가는 조각들의 궤적: 처음 자리와 속도만 정하면 시각에서 바로 셈한다 ---- */
  const Rf = ArcScore.rng(o.seed, 6);
  const landOn = (p0: V3, v0: V3, lift: number): { land: number; rest: V3 } => {
    let gy = ground(p0.x, p0.z) + lift, land = 0.5;
    for (let it = 0; it < 5; it++) {
      const a = 0.5 * GRAV, b = -v0.y, c = gy - p0.y, disc = Math.max(0, b * b - 4 * a * c); land = Math.max(0.06, (-b + Math.sqrt(disc)) / (2 * a));
      const qf = (1 - Math.exp(-DRAG * land)) / DRAG; gy = ground(p0.x + v0.x * qf, p0.z + v0.z * qf) + lift;
    }
    const qf = (1 - Math.exp(-DRAG * land)) / DRAG;
    return { land, rest: { x: p0.x + v0.x * qf, y: gy, z: p0.z + v0.z * qf } };
  };
  const twist = (): Quat => axisQ(unit({ x: Rf() - 0.5, y: Rf() - 0.5, z: Rf() - 0.5 }), Rf() * TAU);
  const shards: Shard[] = [];
  const addShard = (p0: V3, v0: V3, size: V3, lift: number): void => { const { land, rest } = landOn(p0, v0, lift); shards.push({ p0, q0: twist(), v0, axis: unit({ x: Rf() - 0.5, y: Rf() - 0.5, z: Rf() - 0.5 }), spin: 6 + 12 * Rf(), size, seed: Rf(), land, rest }); };
  /* 결정면 벽에서 부서지는 조각 */
  const perWall = Math.max(4, Math.round(G.fshards / 6));
  for (let w = 0; w < 6; w++) {
    const p = panes[w]!;
    for (let j = 0; j < perWall; j++) {
      const u = 0.05 + 0.9 * Rf(), v = 0.06 + 0.86 * Rf();
      const b = { x: mix(p.a0.x, p.a1.x, u), y: mix(p.a0.y, p.a1.y, u), z: mix(p.a0.z, p.a1.z, u) }, tp = { x: mix(p.t0.x, p.t1.x, u), y: mix(p.t0.y, p.t1.y, u), z: mix(p.t0.z, p.t1.z, u) };
      const p0 = { x: mix(b.x, tp.x, v), y: mix(b.y, tp.y, v), z: mix(b.z, tp.z, v) }, ox = p0.x - target.x, oz = p0.z - target.z, ol = Math.hypot(ox, oz) || 1, nx = ox / ol, nz = oz / ol;
      const spd = (2.8 + 4.4 * Rf()) * k, up = (2.0 + 3.8 * Rf()) * k, tan = (Rf() - 0.5) * 2.6 * k, sz = R * (0.030 + 0.055 * Rf());
      addShard(p0, { x: nx * spd - nz * tan, y: up, z: nz * spd + nx * tan }, { x: sz * (0.45 + 0.5 * Rf()), y: sz * (1.15 + 0.75 * Rf()), z: sz * (0.42 + 0.4 * Rf()) }, sz * 0.7);
    }
  }
  /* 통째로 튀어나오는 큰 다이아: 지붕과 벽의 여기저기에서 */
  for (let j = 0; j < G.dshards; j++) {
    const p = panes[Math.floor(Rf() * panes.length)]!, u = 0.08 + 0.84 * Rf(), v = 0.08 + 0.80 * Rf();
    const b = { x: mix(p.a0.x, p.a1.x, u), y: mix(p.a0.y, p.a1.y, u), z: mix(p.a0.z, p.a1.z, u) }, tp = { x: mix(p.t0.x, p.t1.x, u), y: mix(p.t0.y, p.t1.y, u), z: mix(p.t0.z, p.t1.z, u) };
    const p0 = { x: mix(b.x, tp.x, v), y: mix(b.y, tp.y, v), z: mix(b.z, tp.z, v) }, ox = p0.x - target.x, oz = p0.z - target.z, ol = Math.hypot(ox, oz) || 1, nx = ox / ol, nz = oz / ol;
    const spd = (3.6 + 5.0 * Rf()) * k, up = (3.6 + 4.6 * Rf()) * k, tan = (Rf() - 0.5) * 2.4 * k, sz = R * (0.050 + 0.070 * Rf());
    addShard(p0, { x: nx * spd - nz * tan, y: up, z: nz * spd + nx * tan }, { x: sz * (0.55 + 0.4 * Rf()), y: sz * (1.4 + 0.7 * Rf()), z: sz * (0.55 + 0.4 * Rf()) }, sz * 0.75);
  }
  /* 창의 벽돌: 부서질 때 제각기 날아가 땅에 남는다 */
  for (const s of spears) for (const b of s.blocks) {
    const lw = rotv(s.q, { x: b.lx, y: b.ly, z: b.lz }), p0 = { x: s.at.x + lw.x - s.dir.x * 0.12 * R, y: s.at.y + lw.y - s.dir.y * 0.12 * R, z: s.at.z + lw.z - s.dir.z * 0.12 * R };
    const ox = p0.x - target.x, oz = p0.z - target.z, ol = Math.hypot(ox, oz) || 1, nx = ox / ol, nz = oz / ol;
    const spd = (2.2 + 3.8 * Rf()) * k, up = (1.6 + 3.4 * Rf()) * k, tan = (Rf() - 0.5) * 2.2 * k;
    const v0 = { x: nx * spd - nz * tan + s.dir.x * 1.4 * k, y: up, z: nz * spd + nx * tan + s.dir.z * 1.4 * k };
    const { land, rest } = landOn(p0, v0, b.hy * 0.72);
    b.frag = { v0, axis: unit({ x: Rf() - 0.5, y: Rf() - 0.5, z: Rf() - 0.5 }), spin: 5 + 10 * Rf(), land, rest };
  }

  return { seed: o.seed, grade: o.grade, T, by: T.shatter - ArcPrisonRules.T.shatter, from, target, right, ahead, dist, k, R, phi0, apex, wallH, topR: Rt, spears, chains, panes, shards, score: compose(T, spears, chains, panes) };
}

/* 부서진 지 sh초 뒤 땅의 서리 파동이 퍼지는 반지름(m)과 세기. 서로의 역이다 */
export const waveAt = (sh: number, k: number): number => 15.5 * k * ArcScore.out(sh / 1.05, 2.2);
export const waveK = (sh: number): number => Math.pow(clamp(1 - sh / 1.05, 0, 1), 1.25);
/* 남은 것이 녹는 정도(0~1). 끝나기 조금 전에 다 녹는다: 끝에서 뚝 끊기지 않는다. late(0~1)가 큰 조각일수록 늦게 녹기 시작한다 */
export const thaw = (S: Stage, t: number, late = 0): number => ArcScore.smooth(S.T.melt + 0.35 * late, S.T.end - 0.10 - 0.20 * (1 - late), t);

/* 품질별 그릇의 크기. 시험장이 도구 상자를 만들 때 쓴다 */
export function detail(grade: Grade): { blocks: number; links: number; panes: number; roof: number; shards: number; motes: number; flares: number; sheet: number } {
  const G = GRADES[grade];
  return { blocks: 6 * G.blocks, links: 9 * G.links, panes: 6, roof: 6, shards: G.fshards + G.dshards, motes: G.motes, flares: G.flares, sheet: G.sheet };
}

const ArcPrisonRules = { GRADES, T, CLOSED, LIMITS, times, covers, thaw, DRAG, GRAV, stage, detail, waveAt, waveK, basis, mul, axisQ, rotv, cross, unit };
export default ArcPrisonRules;
