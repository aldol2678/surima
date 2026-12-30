/* 황금 마법진 집중 포격의 규칙: 언제, 어디서, 어디로. 화면을 모른다.
   악보(시각)와 자리(배치)를 시드 하나로 만든다. 그림은 src/arc-barrage.ts가 그린다. */
import ArcScore from './arc-score.ts';
import type { Rng, Score } from './arc-score.ts';

export interface V3 { x: number; y: number; z: number }
export type Grade = 'low' | 'mid' | 'high';
/* 품질. gates 보조 문양, beams 한꺼번에 보이는 광선, motes 살아 있는 입자. 기획서의 상한 안이다 (높음의 문양은 32까지 되지만 24가 덜 겹치고 하나하나 또렷하다).
   lances 큰 광선 사이를 메우며 쏟아지는 가는 창의 수, rings 창 하나가 남기는 고리의 수
   depth 글자의 두께를 만드는 겹, ribbon 나선 띠, art 문양의 크기, hoops 후프의 수, cloud 구름의 결 */
export const GRADES: Record<Grade, { gates: number; beams: number; motes: number; lances: number; rings: number; depth: number; ribbon: number; art: 1024 | 2048; hoops: number; cloud: number; sheet: number }> = {
  low: { gates: 6, beams: 4, motes: 100, lances: 64, rings: 0.4, depth: 0, ribbon: 0, art: 1024, hoops: 2, cloud: 1, sheet: 28 },
  mid: { gates: 16, beams: 12, motes: 400, lances: 190, rings: 0.9, depth: 2, ribbon: 1, art: 2048, hoops: 3, cloud: 2, sheet: 44 },
  high: { gates: 24, beams: 24, motes: 1200, lances: 400, rings: 1.35, depth: 4, ribbon: 2, art: 2048, hoops: 4, cloud: 2, sheet: 64 },
};
/* 장면의 시각(초). 기획서의 구간 */
export const T = { mark: 0.45, seal: 1.2, fan: 1.85, volleys: [1.85, 2.6, 3.35], close: 4.2, fire: 4.55, spent: 5.05, end: 5.8, charge: 0.16, beam: 0.3 } as const;

export interface Gate { i: number; side: -1 | 1; tier: 0 | 1 | 2; at: V3; n: V3; rest: V3; r: number; open: number; spin: number; seed: number }
export interface Shot { i: number; gate: number; volley: number; t: number; hit: V3; wall: boolean; seed: number } // wall: 가는 길에 막혀 땅이 아니라 벽에 닿았다
/* 가는 창. from에서 떠나 fly초 뒤에 hit에 꽂히고 stay초 동안 남는다. gate가 -1이면 큰 문양이, -2이면 하늘이 쏜 것이다 */
export interface Lance { t: number; from: V3; hit: V3; fly: number; stay: number; gate: number; volley: number; wall: boolean; seed: number }
export interface Stage {
  seed: number; grade: Grade; from: V3; target: V3; right: V3; ahead: V3; dist: number; k: number;
  seal: { at: V3; r: number; tilt: number; high: number }; gates: Gate[]; shots: Shot[]; lances: Lance[]; score: Score;
}
export interface View { fov: number; aspect: number; pitch: number; eye: V3 }

const TAU = Math.PI * 2, { clamp, mix } = ArcScore, deg = Math.PI / 180;
/* 한쪽 날개의 세 겹: 안쪽 호, 가운데 호, 바깥 호에 놓는 문양의 수 */
const WINGS: Record<Grade, readonly [number, number, number]> = { low: [0, 3, 0], mid: [3, 3, 2], high: [5, 4, 3] };
type Arc = readonly [number, number, number, number];
const ARCS: readonly Arc[] = [[0.43, -3 * deg, 40 * deg, 0.62], [0.63, -4 * deg, 44 * deg, 0.47], [0.84, -5 * deg, 30 * deg, 0.33]], ARCS_TALL: readonly Arc[] = [[0.5, -4 * deg, 34 * deg, 0.62], [0.69, -6 * deg, 42 * deg, 0.48], [0.85, -10 * deg, 34 * deg, 0.36]];
const unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

/* 자리를 잡는다. 시전하는 순간의 시야에 맞추고, 그 뒤로는 세계에 붙박는다.
   뒤쪽이 화면 위로 잘리지 않게 높이를, 세로 화면에서는 부채의 폭을 줄인다 */
export function stage(o: { seed: number; grade: Grade; from: V3; target: V3; view: View; ground: (x: number, z: number) => number; wall?: (a: V3, b: V3) => number }): Stage {
  const { from, target, view } = o, G = GRADES[o.grade], fx = target.x - from.x, fz = target.z - from.z, dist = Math.hypot(fx, fz), ahead = dist > 0.01 ? { x: fx / dist, y: 0, z: fz / dist } : { x: 0, y: 0, z: 1 }, right = { x: -ahead.z, y: 0, z: ahead.x };
  const reach = Math.hypot(target.x - view.eye.x, target.z - view.eye.z), vert = view.fov * Math.PI / 360, side = Math.tan(vert) * view.aspect, tall = view.aspect < 1, pitch = clamp(view.pitch, -0.3, 0.2);
  const k = clamp(dist / 24, 0.55, 1.25), top = view.eye.y + Math.tan(pitch + vert * (tall ? 0.8 : 1)) * reach - target.y;
  const r = Math.min(side * (tall ? 0.72 : 0.265), tall ? 0.255 : 0.232) * reach, tilt = 0.46, high = clamp(top * (tall ? 1.07 : 0.985) - r * Math.cos(tilt), Math.max(r * (tall ? 1.08 : 0.96), 4.6 * k), 15 * k);
  const seal = { at: { x: target.x, y: target.y + high, z: target.z }, r, tilt, high };
  const R = ArcScore.rng(o.seed, 1), gates: Gate[] = [], per = WINGS[o.grade], flat = Math.atan2(target.y - view.eye.y, reach);
  for (const s of [-1, 1] as const) {
    let order = 0; const total = per.reduce((a, b) => a + b, 0);
    per.forEach((n, tier) => {
      /* 화면에서 잰 호: 표적을 가운데 둔 반지름(시야 반폭의 배), 각의 처음과 끝, 깊이. 깊이가 다르니 걸을 때 겹이 어긋나며 입체로 보인다 */
      const [ring, a0, a1, deep] = (tall ? ARCS_TALL : ARCS)[tier]!, rho = ring * side, D = reach - dist * (1 - deep), long = rho * (a1 - a0) * D, fit = Math.min(tall ? 1.0 * k : 1.55 * k, long / (2 * Math.max(1, n)) * 1.1);
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n, a = mix(a0, a1, u), zig = n > 2 ? (j % 2 ? 0.045 : -0.03) * side : 0, X = Math.cos(a) * (rho + zig) * D, Y = (Math.tan(flat) + Math.sin(a) * (rho + zig)) * D + view.eye.y, back = dist * deep + (R() - 0.5) * 0.7 * k, x = from.x + ahead.x * back + right.x * s * X, z = from.z + ahead.z * back + right.z * s * X, size = fit * (0.94 + 0.12 * R()), y = Math.max(o.ground(x, z) + size * 0.9 + 0.35, Y);
        const n0 = unit({ x: target.x - x, y: target.y + 0.8 - y, z: target.z - z }), rest = unit({ x: n0.x * 0.4 + ahead.x * 0.6, y: n0.y * 0.4 + 0.02, z: n0.z * 0.4 + ahead.z * 0.6 });
        gates.push({ i: gates.length, side: s, tier: tier as 0 | 1 | 2, at: { x, y, z }, n: n0, rest, r: size, open: T.seal + 0.02 + (order + j) / Math.max(1, total - 1) * 0.4 + (s > 0 ? 0.018 : 0), spin: (tier % 2 ? 1 : -1) * s * (0.5 + R() * 0.4), seed: R() }); // 안쪽부터, 아래에서 위로 켜진다
      }
      order += n;
    });
  }
  const shots = aim(o.seed, G.beams, gates, target, right, ahead, k, o.ground, o.wall);
  const lances = rain(o.seed, G.lances, gates, seal, from, target, right, ahead, k, o.ground, o.wall);
  return { seed: o.seed, grade: o.grade, from, target, right, ahead, dist, k, seal, gates, shots, lances, score: compose(shots, gates) };
}

/* 세 차례의 포격: 왼쪽, 오른쪽, 그리고 양쪽이 함께. 표적 둘레를 조여 들어간다.
   한 광선은 charge + beam 동안만 보이고 차례 사이는 0.75초라, 한꺼번에 보이는 수는 한 차례의 수를 넘지 않는다 */
function aim(seed: number, most: number, gates: Gate[], target: V3, right: V3, ahead: V3, k: number, ground: (x: number, z: number) => number, wall?: (a: V3, b: V3) => number): Shot[] {
  const R = ArcScore.rng(seed, 2), out: Shot[] = [], L = gates.filter(g => g.side < 0), Q = gates.filter(g => g.side > 0);
  T.volleys.forEach((t0, v) => {
    const pick = v === 0 ? L : v === 1 ? Q : L.flatMap((g, i) => [g, Q[i]!]), n = Math.min(most, v < 2 ? Math.max(3, Math.ceil(pick.length * 0.75)) : pick.length), wide = (v === 0 ? 4.6 : v === 1 ? 3.7 : 2.7) * k, gap = Math.min(v < 2 ? 0.055 : 0.045, 0.34 / Math.max(1, n - 1));
    for (let j = 0; j < n; j++) {
      const g = pick[Math.floor(j * pick.length / n)]!, a = (j * 0.381966 + R() * 0.12) * TAU + v, d = wide * (0.3 + 0.7 * Math.sqrt((j + 0.5) / n)), x = target.x + right.x * Math.cos(a) * d + ahead.x * Math.sin(a) * d, z = target.z + right.z * Math.cos(a) * d + ahead.z * Math.sin(a) * d;
      const hit = { x, y: ground(x, z), z }, from = muzzle(g), w = wall ? wall(from, { x, y: hit.y + 0.15, z }) : -1, stop = w >= 0 && w < 0.995; if (stop) { hit.x = mix(from.x, x, w); hit.y = mix(from.y, hit.y + 0.15, w); hit.z = mix(from.z, z, w); }
      out.push({ i: out.length, gate: g.i, volley: v, t: t0 + j * gap, hit, wall: stop, seed: R() });
    }
  });
  return out;
}
/* 큰 광선 사이를 메우며 쏟아지는 창의 비. 세 차례의 결은 그대로 둔다: 차례마다 처음에 몰리고 뒤로 갈수록 성기며(응축하는 동안의 고요를 위해 마지막 것은 4.35초 전에 모두 꽂힌다), 왼쪽·오른쪽·온 하늘로 번갈아 기운다.
   열에 일곱은 시전자의 머리 위 높은 하늘에서 태어나 비스듬히 넘어간다: 내 시점에서는 화면 위에서 표적으로 빨려 들고, 옆에서 보면 큰 빗금이 된다. 나머지는 포문과 큰 문양이 쏜다.
   늦게 꽂힌 창은 마지막 일격까지 땅에 남아 있다가 함께 터진다 */
function rain(seed: number, count: number, gates: Gate[], seal: Stage['seal'], base: V3, target: V3, right: V3, ahead: V3, k: number, ground: (x: number, z: number) => number, wall?: (a: V3, b: V3) => number): Lance[] {
  const R = ArcScore.rng(seed, 4), out: Lance[] = [], n: V3 = { x: -ahead.x * Math.cos(seal.tilt), y: -Math.sin(seal.tilt), z: -ahead.z * Math.cos(seal.tilt) }, Y: V3 = { x: ahead.x * Math.sin(seal.tilt), y: -Math.cos(seal.tilt), z: ahead.z * Math.sin(seal.tilt) };
  T.volleys.forEach((t0, v) => {
    const many = v < 2 ? Math.round(count * (v ? 0.29 : 0.26)) : count - out.length, wing = gates.filter(g => v === 2 || g.side === (v ? 1 : -1)), wide = [6.6, 6.0, 5.4][v]! * k, lean = [-1, 1, 0][v]!;
    for (let j = 0; j < many; j++) {
      const t = t0 + 0.03 + (v < 2 ? 0.62 : 0.5) * Math.pow((j + R()) / many, 1.3), pick = R(), sky = pick < 0.7, own = !sky && pick < 0.8, g = wing[Math.floor(R() * wing.length)]!, a = R() * TAU, d = own ? seal.r * (0.2 + 0.72 * Math.sqrt(R())) : g.r * 0.6 * Math.sqrt(R()), p = own ? seal.at : muzzle(g), ex = Math.cos(a) * d, ey = Math.sin(a) * d;
      const from = sky ? ((): V3 => { const s = (lean * 5.5 + (R() * 2 - 1) * (v === 2 ? 11 : 7)) * k, h = (10.5 + 5.5 * R() - 0.22 * Math.abs(s / k)) * k, b = (-1.5 + 8 * R()) * k; return { x: base.x + ahead.x * b + right.x * s, y: base.y + h, z: base.z + ahead.z * b + right.z * s }; })() : own ? { x: p.x + right.x * ex + Y.x * ey + n.x * 0.3, y: p.y + Y.y * ey + n.y * 0.3, z: p.z + right.z * ex + Y.z * ey + n.z * 0.3 } : { x: p.x + right.x * ex, y: p.y + ey, z: p.z + right.z * ex }, b = R() * TAU, e = wide * Math.sqrt(0.02 + 0.98 * R()), x = target.x + right.x * Math.cos(b) * e + ahead.x * Math.sin(b) * e, z = target.z + right.z * Math.cos(b) * e + ahead.z * Math.sin(b) * e;
      out.push({ t, from, hit: { x, y: ground(x, z), z }, fly: 0.9 + 0.25 * R(), stay: R(), gate: sky ? -2 : own ? -1 : g.i, volley: v, wall: false, seed: R() });
    }
  });
  /* 길이 막혔는지 살핀다. 수백 개를 다 살피면 시전하는 순간 멈칫하므로, 다섯에 하나를 먼저 보고 막힌 것이 있을 때만 모두 본다 */
  const block = (q: Lance): boolean => { const { from: a, hit: b } = q, w = wall!(a, { x: b.x, y: b.y + 0.15, z: b.z }); if (w >= 0 && w < 0.995) { q.wall = true; b.x = mix(a.x, b.x, w); b.y = mix(a.y, b.y + 0.15, w); b.z = mix(a.z, b.z, w); } return q.wall; };
  if (wall) { const first = out.filter((_, i) => i % 5 === 0).map(block).includes(true); if (first) out.forEach((q, i) => { if (i % 5) block(q); }); }
  for (const q of out) { q.fly = clamp(Math.hypot(q.hit.x - q.from.x, q.hit.y - q.from.y, q.hit.z - q.from.z) / (58 * k) * q.fly, 0.08, 0.44); const left = T.fire + 0.05 - q.t - q.fly; q.stay = left < 1.35 ? left + 0.16 * q.stay : 0.8 + 0.6 * q.stay; }
  return out;
}
/* 광선이 나오는 자리: 포문의 조금 앞 */
export const muzzle = (g: Gate): V3 => ({ x: g.at.x + g.n.x * 0.32 * g.r, y: g.at.y + g.n.y * 0.32 * g.r, z: g.at.z + g.n.z * 0.32 * g.r });
/* 광선이 포문을 떠나는 때와 땅에 닿는 때 */
export const leaves = (s: Shot): number => s.t + T.charge;
export const lands = (s: Shot): number => s.t + T.charge + 0.045;

function compose(shots: Shot[], gates: Gate[]): Score {
  return ArcScore.compose({
    length: T.end,
    spans: { mark: [0, T.mark], seal: [T.mark, T.seal], fan: [T.seal, T.fan], volley: [T.fan, T.close], gather: [T.close, T.fire], final: [T.fire, T.spent], fade: [T.spent, T.end] },
    cues: [{ t: 0, name: 'begin' }, { t: T.mark, name: 'seal' }, { t: T.seal - 0.04, name: 'lock' }, ...gates.map(g => ({ t: g.open, name: 'gate', i: g.i })), ...shots.flatMap(s => [{ t: leaves(s), name: 'fire', i: s.i }, { t: lands(s), name: 'hit', i: s.i }]), { t: T.close, name: 'gather' }, { t: T.fire, name: 'final' }, { t: T.fire + 0.05, name: 'quake' }, { t: T.spent, name: 'spent' }],
  });
}
/* 지금 보이는 광선의 수 (검사와 표시에 쓴다) */
export const flying = (s: Stage, t: number): number => s.shots.filter(q => t >= leaves(q) && t < leaves(q) + T.beam).length;

/* 지금 날고 있는 가는 창의 수 */
export const raining = (s: Stage, t: number): number => s.lances.filter(q => t >= q.t && t < q.t + q.fly).length;

const ArcBarrageRules = { GRADES, T, stage, leaves, lands, flying, raining, muzzle };
export default ArcBarrageRules;
