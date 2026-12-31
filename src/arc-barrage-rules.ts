/* 황금 마법진 집중 포격의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   "달을 쌓는 마법"이다. 땅의 조각으로 벽돌 달을 쌓고(문양), 한 달의 모습을 하늘에 아치로 늘어놓고(보조 문양), 세 차례 쏘는 동안 달이 차오르며, 보름이 되면 한 줄로 갈라 그 안의 빛을 쏟는다.
   악보(시각)와 자리(배치)를 시드 하나로 만든다. 그림은 src/arc-barrage.ts가 그린다. */
import ArcScore from './arc-score.ts';
import type { Score } from './arc-score.ts';
import type { Scar } from './arc-ground.ts';
import type { Dig } from './dig-rules.ts';

export interface V3 { x: number; y: number; z: number }
export type Grade = 'low' | 'mid' | 'high';
/* 품질. gates 하늘에 늘어서는 작은 달, beams 한꺼번에 보이는 광선, motes 살아 있는 입자: 모두 기획서의 상한(6·16·32, 4·12·24, 100·400·1200) 안이다. 작은 달은 하나하나가 벽돌로 쌓인 몸이라 상한보다 적게 두는 편이 또렷하다.
   moon 큰 달의 반지름(칸), orb 작은 달의 반지름(칸), hoops 달을 두르는 틀의 수, shards 광선 하나가 남기는 조각, wave 파동의 반지름(칸), stairs 계단의 수, sheet 땅 한 장의 결 */
export const GRADES: Record<Grade, { gates: number; beams: number; motes: number; moon: number; orb: number; hoops: number; shards: number; wave: number; stairs: number; sheet: number }> = {
  low: { gates: 6, beams: 4, motes: 100, moon: 5, orb: 1.8, hoops: 2, shards: 7, wave: 7, stairs: 16, sheet: 28 },
  mid: { gates: 8, beams: 12, motes: 400, moon: 6, orb: 2.3, hoops: 4, shards: 11, wave: 10, stairs: 30, sheet: 44 },
  high: { gates: 10, beams: 24, motes: 1200, moon: 7, orb: 2.3, hoops: 4, shards: 15, wave: 13, stairs: 44, sheet: 64 },
};
/* 장면의 시각(초). 5.05까지는 기획서의 구간이다. 그 뒤로 하늘은 day까지 천천히 밝아지고, 풀 위의 빛 조각은 end까지 하나씩 꺼진다 */
export const T = { mark: 0.45, seal: 1.2, fan: 1.85, volleys: [1.85, 2.6, 3.35], close: 4.2, fire: 4.55, spent: 5.05, gone: 5.26, day: 6.3, rest: 6.9, end: 8.4, charge: 0.16, beam: 0.3 } as const;

/* turn: 그 달의 모습. 0 그믐에서 차올라 0.5 보름, 1 다시 그믐. 왼쪽에서 오른쪽으로 한 달이 흐른다 */
export interface Gate { i: number; side: -1 | 1; at: V3; n: V3; r: number; open: number; turn: number; seed: number }
export interface Shot { i: number; gate: number; volley: number; t: number; hit: V3; wall: boolean; high: number; seed: number } // wall: 가는 길에 막혀 땅이 아니라 벽에 닿았다. high: 그 자리에서 솟는 기둥의 높이
export interface Stage {
  seed: number; grade: Grade; from: V3; target: V3; right: V3; ahead: V3; dist: number; k: number;
  seal: { at: V3; r: number; n: V3; high: number }; gates: Gate[]; shots: Shot[]; scars: Scar[]; score: Score;
}
export interface View { fov: number; aspect: number; pitch: number; eye: V3 }

const TAU = Math.PI * 2, { clamp, mix } = ArcScore, deg = Math.PI / 180;
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
type Ground = (x: number, z: number) => number; type Wall = (a: V3, b: V3) => number;

/* 자리를 잡는다. 시전하는 순간의 시야에 맞추고, 그 뒤로는 세계에 붙박는다.
   달의 틀이 화면 위로 잘리지 않게 높이를, 세로 화면에서는 아치의 폭을 줄인다 */
export function stage(o: { seed: number; grade: Grade; from: V3; target: V3; view: View; ground: Ground; wall?: Wall }): Stage {
  const { from, target, view } = o, G = GRADES[o.grade], fx = target.x - from.x, fz = target.z - from.z, dist = Math.hypot(fx, fz), ahead = dist > 0.01 ? { x: fx / dist, y: 0, z: fz / dist } : { x: 0, y: 0, z: 1 }, right = { x: -ahead.z, y: 0, z: ahead.x };
  const eye = view.eye, reach = Math.max(4, Math.hypot(target.x - eye.x, target.z - eye.z)), vert = view.fov * Math.PI / 360, side = Math.tan(vert) * view.aspect, tall = view.aspect < 1, pitch = clamp(view.pitch, -0.3, 0.2);
  const k = clamp(dist / 24, 0.55, 1.25), top = eye.y + Math.tan(pitch + vert * (tall ? 0.8 : 1)) * reach - target.y;
  const r = Math.min(side * (tall ? 0.58 : 0.24), tall ? 0.20 : 0.185) * reach, high = clamp(top - r * 1.2, Math.max(r * 1.25, 4.6 * k), 15 * k), at = { x: target.x, y: target.y + high, z: target.z }, seal = { at, r, n: unit({ x: eye.x - at.x, y: eye.y - at.y, z: eye.z - at.z }), high };
  const R = ArcScore.rng(o.seed, 1), gates: Gate[] = [], per = G.gates / 2, flat = (target.y - eye.y) / reach, peak = (at.y - eye.y) / reach;
  for (const s of [-1, 1] as const) for (let j = 0; j < per; j++) {
    /* 화면에서 잰 아치: 양 끝은 지평선 가까이, 꼭대기에는 큰 달이 있다. 끝으로 갈수록 시전자 쪽으로 휘어 나와, 걸으면 겹이 어긋나며 둘러선 것이 보인다 */
    const u = per > 1 ? j / (per - 1) : 0.5, a = mix(5, tall ? 52 : 60, u) * deg, deep = mix(0.66, 0.92, u), D = reach - dist * (1 - deep), X = (tall ? mix(0.80, 0.86, Math.sin(u * Math.PI)) : Math.cos(a) * 0.80) * side * D, Y = eye.y + (flat + 0.045 + (tall ? u * (peak - flat + 0.9 * r / reach) : Math.sin(a) * (peak - flat) * 1.02)) * D, back = dist * deep, x = from.x + ahead.x * back + right.x * s * X, z = from.z + ahead.z * back + right.z * s * X, size = Math.min((tall ? 0.034 : 0.037) * (0.92 + 0.16 * u) * D, 1.5 * k), y = Math.max(o.ground(x, z) + size * 1.1 + 0.4, Y), wax = (j + 0.75) / (2 * per + 0.5);
    gates.push({ i: gates.length, side: s, at: { x, y, z }, n: unit({ x: eye.x - x, y: eye.y - y, z: eye.z - z }), r: size, open: T.seal + 0.02 + j / Math.max(1, per - 1) * 0.4 + (s > 0 ? 0.03 : 0), turn: s < 0 ? wax : 1 - wax, seed: R() });
  }
  const shots = aim(o.seed, G.beams, gates, target, right, ahead, k, o.ground, o.wall);
  return { seed: o.seed, grade: o.grade, from, target, right, ahead, dist, k, seal, gates, shots, scars: wounds(o.seed, shots, target, k), score: compose(shots, gates) };
}

/* 세 차례의 포격. 차오르는 달들이 왼쪽 반원을, 기우는 달들이 오른쪽 반원을 앞에서 뒤로 차례로 두들겨 성벽을 세우고, 마지막에는 모두가 안쪽을 조인다.
   한 광선은 charge + beam 동안만 보이고 차례 사이는 0.75초라, 한꺼번에 보이는 수는 한 차례의 수를 넘지 않는다 */
function aim(seed: number, most: number, gates: Gate[], target: V3, right: V3, ahead: V3, k: number, ground: Ground, wall?: Wall): Shot[] {
  const R = ArcScore.rng(seed, 2), out: Shot[] = [], L = gates.filter(g => g.side < 0), Q = gates.filter(g => g.side > 0);
  T.volleys.forEach((t0, v) => {
    const pick = v === 0 ? L : v === 1 ? Q : L.flatMap((g, i) => [g, Q[i]!]), n = Math.min(most, v < 2 ? Math.max(3, Math.round(pick.length * 1.8)) : Math.max(4, Math.round(pick.length * 2))), gap = Math.min(v < 2 ? 0.06 : 0.05, 0.4 / Math.max(1, n - 1));
    for (let j = 0; j < n; j++) {
      const g = pick[j % pick.length]!, u = n > 1 ? j / (n - 1) : 0.5, a = v < 2 ? (v ? 1 : -1) * mix(155, 20, u) * deg : (j * 0.381966 + 0.05) * TAU, d = (v < 2 ? 4.7 : 3.1) * k * (0.94 + 0.16 * R()), sx = Math.sin(a) * d, cz = Math.cos(a) * d, x = target.x + right.x * sx + ahead.x * cz, z = target.z + right.z * sx + ahead.z * cz; // a: 0이 표적의 뒤
      const hit = { x, y: ground(x, z), z }, w = wall ? wall(g.at, { x, y: hit.y + 0.15, z }) : -1, stop = w >= 0 && w < 0.995, rise = Math.pow(0.5 + 0.5 * cz / d, 1.8); if (stop) { hit.x = mix(g.at.x, x, w); hit.y = mix(g.at.y, hit.y + 0.15, w); hit.z = mix(g.at.z, z, w); }
      out.push({ i: out.length, gate: g.i, volley: v, t: t0 + j * gap, hit, wall: stop, high: (v < 2 ? mix(0.75, 3.9, rise) : mix(0.4, 2.0, rise)) * k * (0.8 + 0.4 * R()), seed: R() }); // 앞은 낮고 뒤는 높다: 표적을 가리지 않고 둘러선다
    }
  });
  return out;
}
/* 광선이 작은 달을 떠나는 때와 땅에 닿는 때 */
export const leaves = (s: Shot): number => s.t + T.charge;
export const lands = (s: Shot): number => s.t + T.charge + 0.075;
/* 파동의 네모 반지름(m)과, 그 자리에 물마루가 닿는 때. 서로의 역이다 */
export const crest = (t: number, k: number): number => 17.5 * k * ArcScore.out((t - T.fire - 0.02) / 1.15, 2.6);
export const reached = (d: number, k: number): number => T.fire + 0.02 + 1.15 * (1 - Math.pow(1 - clamp(d / (17.5 * k), 0, 1), 1 / 2.6));

/* 땅에 남는 것. 빛살마다 작은 구덩이가 파이고, 가르는 순간 파동을 따라 벌어져 깊이 5 m가 넘는 구덩이가 된다.
   큰 원 하나를 통째로 파면 흙이 자리를 잡는 셈이 한 프레임에 몰리므로(코어는 한 번에 4 m까지만 받는다), 가운데 두 겹 → 둘레를 도는 조각 → 튀어 나간 골로 나눠 프레임마다 하나씩 판다. 가장자리도 자로 그은 듯 둥글지 않다.
   most가 저마다의 깊이라, 같은 자리에 다시 쏘면 깊어지지 않고 바닥이 넓어진다. 보통 주문의 한도(dig-rules.ts의 deep, 1.25 m)는 그대로다 */
export const pit = (k: number): { r: number; deep: number } => ({ r: clamp(11.5 * k, 7.6, 12.5), deep: 6.2 * Math.max(1, k) });
function wounds(seed: number, shots: Shot[], c: V3, k: number): Scar[] {
  const R = ArcScore.rng(seed, 7), { r, deep } = pit(k), dig = (x: number, z: number, o: Partial<Dig>): Dig => ({ ax: x, az: z, bx: x, bz: z, r: 1, deep: 0, most: 0, rim: 0, kind: 0, soot: 0, sootR: 1, worn: 0, wornR: 1, ...o }), out: Scar[] = [], at = (t: number, ...digs: Dig[]): void => { out.push({ t: T.fire + t, digs }); };
  for (const s of shots) if (!s.wall) { const w = (0.95 + 0.35 * s.seed) * k; out.push({ t: lands(s), digs: [dig(s.hit.x, s.hit.z, { r: w, deep: 0.5 * w, most: 0.7, rim: 0.35, soot: 0.7, sootR: 1.7 * w, worn: 1, wornR: 1.6 * w })] }); }
  at(0.06, dig(c.x, c.z, { r: 0.5 * r, deep: 0.5 * deep, most: 0.5 * deep })); at(0.12, dig(c.x, c.z, { r: 0.72 * r, deep: Math.min(4, 0.55 * deep), most: deep }));
  const n = 7, turn = R() * TAU; for (let i = 0; i < n; i++) { const w = turn + (i * 3 % n + 0.3 * R()) / n * TAU, far = (0.54 + 0.06 * R()) * r, q = (0.42 + 0.08 * R()) * r; at(0.17 + 0.022 * i, dig(c.x + Math.cos(w) * far, c.z + Math.sin(w) * far, { r: q, deep: 0.32 * deep, most: 0.72 * deep, rim: 0.12, soot: 0.62, sootR: 1.5 * q, worn: 1, wornR: 1.36 * q })); } // 건너뛰며 돈다: 이웃한 조각이 잇달아 파이지 않는다
  for (let i = 0; i < n; i++) { const w = turn + (i * 3 % n + 0.35 + 0.4 * R()) / n * TAU, far = (1.2 + 0.3 * R()) * r, wide = (0.10 + 0.05 * R()) * r, x = Math.cos(w), z = Math.sin(w), ray = (from: number, to: number, q: number): Dig => dig(c.x + x * from, c.z + z * from, { bx: c.x + x * to, bz: c.z + z * to, r: q, deep: 0.36 * q, most: 1, rim: 0.2, soot: 0.6, sootR: 1.7 * q, worn: 1, wornR: 1.7 * q }); at(0.335 + 0.02 * i, ray(0.8 * r, 0.98 * r, wide), ray(0.95 * r, mix(r, far, 0.55), wide * 0.62), ray(1.05 * r, far, wide * 0.36)); } // 흙이 튀어 나간 골
  return out;
}
/* 가른 뒤 그 자리가 얼마나 꺼지는지(m). 흙이 자리를 잡고 거칠어지는 몫과 파이지 않는 곳은 셈하지 않는다 */
export function sunk(scars: readonly Scar[], x: number, z: number): number {
  let y = 0; for (const s of scars) if (s.t > T.fire) for (const d of s.digs) { const ux = d.bx - d.ax, uz = d.bz - d.az, l = ux * ux + uz * uz, f = l > 0 ? clamp(((x - d.ax) * ux + (z - d.az) * uz) / l, 0, 1) : 0, q = Math.hypot(x - d.ax - ux * f, z - d.az - uz * f) / d.r; if (q < 1 && y < d.most) y = Math.min(d.most, y + d.deep * (1 - q * q)); } return y;
}

function compose(shots: Shot[], gates: Gate[]): Score {
  return ArcScore.compose({
    length: T.end,
    spans: { mark: [0, T.mark], seal: [T.mark, T.seal], fan: [T.seal, T.fan], volley: [T.fan, T.close], gather: [T.close, T.fire], final: [T.fire, T.spent], fade: [T.spent, T.rest], embers: [T.rest, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.mark, name: 'seal' }, { t: T.seal - 0.04, name: 'lock' }, ...gates.map(g => ({ t: g.open, name: 'gate', i: g.i })), ...shots.flatMap(s => [{ t: leaves(s), name: 'fire', i: s.i }, { t: lands(s), name: 'hit', i: s.i }]), { t: T.close, name: 'gather' }, { t: T.fire, name: 'final' }, { t: T.fire + 0.05, name: 'quake' }, { t: T.spent, name: 'spent' }],
  });
}
/* 지금 보이는 광선의 수 (검사와 표시에 쓴다) */
export const flying = (s: Stage, t: number): number => s.shots.filter(q => t >= leaves(q) && t < leaves(q) + T.beam).length;

const ArcBarrageRules = { GRADES, T, stage, leaves, lands, crest, reached, flying, pit, sunk };
export default ArcBarrageRules;
