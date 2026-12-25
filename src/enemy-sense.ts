/* 적의 눈과 귀: 앞만 보는 시야, 가리는 벽과 바위, 발소리, 의심과 알아챔, 무리로 번지기, 놓치고 찾기, 화면 밖 공격 알림.
 * 화면(DOM·three.js)도 물리 코어도 모른다. 길이는 m, 시간은 초, 각도는 라디안(표만 도). 앞쪽은 field-rules.ts와 같이 (sin face, cos face)다.
 * 무엇을 아는지만 셈한다. 적을 돌려세우고 걷게 하는 일은 부르는 쪽이 look·go를 읽어서 한다. 적 객체는 읽기만 하고 고치지 않는다.
 * 난수는 시드 하나로 여기서 만든다 → 같은 시드와 같은 입력이면 같은 결과가 나온다. 쓰는 법과 붙이는 순서는 docs/ENEMY_SENSE.md.
 */

/* ---------------- 주고받는 것 ---------------- */
export type Kind = 'fox' | 'horn' | 'spore' | 'giant' | 'den';
export type Eyes = { sight: number; view: number; eye: number };
/** 게임의 적. 여기서는 읽기만 한다 */
export type Foe = { kind: string; x: number; y: number; z: number; face: number; dead?: boolean; blind?: number; pack?: number | null; hx?: number; hz?: number };
export type Spot = { x: number; z: number };
export type Gait = 'still' | 'walk' | 'run';
export type State = 'calm' | 'look' | 'suspect' | 'alert' | 'search' | 'back';
export type Mark = '' | '?' | '!';
export type Cause = 'sight' | 'hit' | 'call' | 'stir';
/** 주인공. y는 발, grass는 풀숲인가, dim은 비처럼 보는 거리를 줄이는 것의 배율, away는 마을에 있거나 쓰러져 아무도 못 보는가 */
export type Player = { x: number; y: number; z: number; gait?: Gait; grass?: boolean; dim?: number | ((f: Foe) => number); away?: boolean };
/** 카메라. face는 보는 쪽, half는 가로로 보이는 각도의 절반. has를 주면 화면 안인지를 그것으로 묻는다 */
export type Eye = { x: number; z: number; face: number; half: number; has?: (x: number, y: number, z: number) => boolean };
export type Blocked = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean;
type Call = { by: Mind; left: number };
export type Mind = {
  foe: Foe; pack: number | null; state: State; mark: Mark; meter: number; sees: boolean; spot: Spot; look: Spot | null; go: Spot | null; hunt: boolean;
  t: number; home: Spot; wait: number; fill: number; seen: number; heard: number; scout: boolean; deaf: boolean; calls: Call[]; there: boolean; turn: number; target: Spot;
};
export type Threat = { key: unknown; foe: Foe | null; x: number; z: number; left: number; angle: number; turn: number };
export type SenseEvent = { type: 'look' | 'suspect' | 'alert' | 'scout' | 'lose' | 'back' | 'warn'; foe: Foe | null; cause?: Cause; late?: boolean; left?: number; angle?: number; turn?: number; key?: unknown };
/** 준비하기 시작한 공격. foe나 x·z 가운데 하나는 있어야 한다 */
export type Attack = { foe?: Foe; x?: number; y?: number; z?: number; in: number; key?: unknown; sent?: boolean };
type Pending = { told: boolean; off?: boolean; foe?: Foe; x?: number; y?: number; z?: number; key: unknown; left: number };
/** 둥근 기둥 [x, z, 반지름, 높이, 바닥=0] 또는 상자 [x0, y0, z0, x1, y1, z1] */
export type Shape = readonly number[];
export type MapMark = { foe: Foe; mark: Mark; right: number; up: number };
type Table = typeof SENSE;
export type Tuning = { [K in keyof Table]?: K extends 'kinds' ? Record<string, Partial<Eyes>> : Table[K] extends number ? number : Partial<Table[K]> };
export type Rules = Omit<Table, 'kinds'> & { kinds: Record<string, Eyes> };
export type Cover = ReturnType<typeof createCover>;
export type Sense = ReturnType<typeof createSense>;

/* ---------------- 값은 모두 이 표에 있다 ---------------- */
const SENSE = {
  rate: 5,                       // 적마다 초당 이만큼 보고 듣는다. 적끼리 때를 나눠 한 프레임에 몰리지 않게 한다
  kinds: {                       // sight: 보는 거리(field-rules.ts의 값 그대로), view: 앞쪽으로 보는 폭(도), eye: 눈높이
    fox: { sight: 15, view: 110, eye: 0.75 }, horn: { sight: 14, view: 110, eye: 1.1 }, spore: { sight: 18, view: 150, eye: 1.5 }, giant: { sight: 23, view: 110, eye: 4.4 },
    den: { sight: 14, view: 110, eye: 0.75 }, // 던전의 떼. 지금 던전에는 보는 거리가 없어 새로 정한 값이다
  },
  grass: 0.5,                    // 주인공이 풀숲에 있을 때 보는 거리에 곱한다
  chest: 1.1,                    // 주인공의 이 높이를 본다. 선 하나만 긋는다
  sound: { still: 0, walk: 4, run: 8, crash: 25 },       // 들리는 거리. 벽을 지나 들린다
  suspect: { far: 0.8, near: 0.25, close: 2, fade: 1.5 }, // 알아채기까지: 시야 끝에서 far초, close m 안에서 near초. fade: 안 보일 때 의심이 다 풀리는 시간
  look: { scout: 1, stay: 2.5 }, // 소리 난 쪽을 돌아보고 scout초 뒤 한 마리가 보러 간다. 나머지는 stay초까지 지켜본다
  pack: { together: 6, rest: 1.5, reach: 6, scouts: 1 }, // together: 이 안에서 본 동료는 함께 깬다. rest초 뒤 reach 안의 나머지가 깬다. scouts: 무리에서 보러 나오는 수
  lose: { after: 2, travel: 5, search: 6, roam: 2.5, step: 1.2, home: 1.2, yard: 5.7 }, // after초 못 보면 놓친 것(뿔멧이 내달려 지나친 뒤 돌아설 만큼은 되어야 한다). 마지막 본 자리까지 길어야 travel초, 거기서 search초 찾고 돌아간다. yard: 자기 자리에서 이만큼 안이면 돌아갈 것 없이 가라앉는다
  warn: { lead: 0.5 },           // 화면 밖 공격은 닿기 이만큼 전에 알린다
  map: { radius: 40 },           // 미니맵에 보이는 반지름
};
// 값 몇 개만 바꿔서 쓴다: tune({ pack: { reach: 3 }, kinds: { fox: { sight: 10 } } }). 적 종류는 그 안의 값 하나씩 덮는다. 값이 빠진 종류는 엉뚱하게 보므로 바로 알린다
function tune(more?: Tuning | null): Rules {
  const base = SENSE as unknown as Record<string, object | number>, extra = (more || {}) as Record<string, object | number | undefined>, made: Record<string, unknown> = {};
  for (const k of Object.keys(base)) made[k] = typeof base[k] === 'object' ? { ...base[k] as object, ...extra[k] as object | undefined } : extra[k] !== undefined ? extra[k] : base[k];
  const out = made as unknown as Rules, plain = SENSE.kinds as Record<string, Eyes>;
  for (const [name, k] of Object.entries(out.kinds)) {
    out.kinds[name] = { ...plain[name], ...k };
    for (const v of ['sight', 'view', 'eye'] as const) if (!Number.isFinite(out.kinds[name][v])) throw Error(`SENSE.kinds.${name}에 ${v} 값이 없다`);
  }
  return out;
}

const TAU = Math.PI * 2, EPS = 1e-6, SLACK = 0.05, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const flat = (a: Spot, b: Spot) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function rng(seed: number) {
  let s = seed | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* ---------------- 가리는 것 ----------------
   rounds: 둥근 기둥 [x, z, 반지름, 높이, 바닥=0] (FieldRules.solids().list 그대로), boxes: 상자 [x0, y0, z0, x1, y1, z1] (DungeonRules.solids() 그대로).
   cell m 칸에 나눠 담고, 선이 지나는 칸만 본다 */
function createCover(o?: { cell?: number; rounds?: Iterable<Shape>; boxes?: Iterable<Shape> }) {
  const cell = o && o.cell || 8, grid = new Map<number, Shape[]>(), key = (a: number, b: number) => a * 65536 + b;
  const span = (c: Shape) => c.length === 6 ? [c[0], c[2], c[3], c[5]] : [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]];
  function each(c: Shape, f: (k: number) => void) { const [x0, z0, x1, z1] = span(c); for (let a = Math.floor(x0 / cell); a <= Math.floor(x1 / cell); a++) for (let b = Math.floor(z0 / cell); b <= Math.floor(z1 / cell); b++) f(key(a, b)); }
  const add = (c: Shape) => { each(c, (k) => { const l = grid.get(k); if (l) l.push(c); else grid.set(k, [c]); }); return c; };
  const remove = (c: Shape) => each(c, (k) => { const l = grid.get(k), i = l ? l.indexOf(c) : -1; if (l && i >= 0) l.splice(i, 1); });
  for (const c of o && o.rounds || []) add(c);
  for (const c of o && o.boxes || []) add(c);

  // 선 a→b가 물건 하나에 처음 닿는 곳 0~1. 안 닿으면 2. 보는 쪽이 그 물건 안에 들어가 있으면 가리지 않는다
  function enter(c: Shape, ax: number, ay: number, az: number, dx: number, dy: number, dz: number) {
    let t0 = 0, t1 = 1;
    if (c.length === 6) {
      for (let i = 0; i < 3; i++) {
        const p = i === 0 ? ax : i === 1 ? ay : az, d = i === 0 ? dx : i === 1 ? dy : dz, lo = c[i], hi = c[i + 3];
        if (Math.abs(d) < 1e-12) { if (p <= lo || p >= hi) return 2; continue; }
        const u = (lo - p) / d, v = (hi - p) / d; if (u < v) { if (u > t0) t0 = u; if (v < t1) t1 = v; } else { if (v > t0) t0 = v; if (u < t1) t1 = u; }
        if (t0 >= t1) return 2;
      }
      return t0 > 0 ? t0 : 2;
    }
    const px = ax - c[0], pz = az - c[1], A = dx * dx + dz * dz, C = px * px + pz * pz - c[2] * c[2], low = c[4] || 0;
    if (A < 1e-12) return 2;
    const B = px * dx + pz * dz, D = B * B - A * C; if (D <= 0) return 2;
    const q = Math.sqrt(D); t0 = Math.max(0, (-B - q) / A); t1 = Math.min(1, (-B + q) / A); if (t0 >= t1) return 2;
    // 높이가 low~c[3]인 구간만 남긴다
    if (Math.abs(dy) < 1e-12) { if (ay >= c[3] || ay <= low) return 2; } else { const u = (low - ay) / dy, v = (c[3] - ay) / dy; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) return 2; }
    return t0 > 0 ? t0 : 2;
  }
  // 선이 지나는 칸을 차례로 돈다. any면 하나만 걸려도 끝낸다
  function walk(ax: number, ay: number, az: number, bx: number, by: number, bz: number, any: boolean) {
    const dx = bx - ax, dy = by - ay, dz = bz - az; let a = Math.floor(ax / cell), b = Math.floor(az / cell), best = 2;
    const a1 = Math.floor(bx / cell), b1 = Math.floor(bz / cell), sa = dx > 0 ? 1 : -1, sb = dz > 0 ? 1 : -1;
    const na = dx ? cell / Math.abs(dx) : Infinity, nb = dz ? cell / Math.abs(dz) : Infinity;
    let ta = dx ? ((a + (dx > 0 ? 1 : 0)) * cell - ax) / dx : Infinity, tb = dz ? ((b + (dz > 0 ? 1 : 0)) * cell - az) / dz : Infinity;
    for (let n = Math.abs(a1 - a) + Math.abs(b1 - b); n >= 0; n--) {
      const l = grid.get(key(a, b));
      if (l) for (let i = 0; i < l.length; i++) { const t = enter(l[i], ax, ay, az, dx, dy, dz); if (t < best) { best = t; if (any) return best; } }
      if (b === b1 || a !== a1 && ta < tb) { a += sa; ta += na; } else { b += sb; tb += nb; }
    }
    return best;
  }
  return { add, remove, blocked: ((ax, ay, az, bx, by, bz) => walk(ax, ay, az, bx, by, bz, true) <= 1) as Blocked, reach: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => Math.min(1, walk(ax, ay, az, bx, by, bz, false)) };
}

/* ---------------- 감각 ----------------
   o = { seed, cover, wall, rules }
     cover  createCover의 결과. 움직이지 않는 가림
     wall(ax, ay, az, bx, by, bz) → 막혔는가   (없어도 된다) 무너지는 조각처럼 물리 코어에 물어야 하는 가림
     rules  표에서 바꿀 값
   적 하나의 앎(mind). 부르는 쪽은 읽기만 한다:
     state  calm(모름) look(소리 난 쪽을 돌아봄) suspect(의심) alert(알아챔) search(찾는 중) back(돌아가는 중)
     mark   '' | '?' | '!'          meter  의심 0~1        sees  지금 보이는가 (초당 다섯 번 새로 본다)
     spot   마지막으로 알고 있는 주인공의 자리 { x, z }
     look   돌아볼 자리 또는 null      go     걸어갈 자리 또는 null
     hunt   쫓다가 놓쳤던 적인가. 다시 알아챘을 때 true면 알아챈 동작을 되풀이하지 않고 바로 쫓는다 */
function createSense(o?: { seed?: number; cover?: Pick<Cover, 'blocked'> | null; wall?: Blocked | null; rules?: Tuning | null }) {
  const { seed = 1, cover = null, wall = null, rules = null } = o || {}, S = tune(rules), rand = rng(seed), GAP = 1 / S.rate, phase = rand();
  const minds: Mind[] = [], byFoe = new Map<Foe, Mind>(), attacks = new Map<unknown, Pending>(), noises: { id: number; x: number; z: number; r: number; at: number }[] = [], events: SenseEvent[] = [];
  let now = 0, added = 0, noised = 0, hero: Player = { x: 0, y: 0, z: 0, away: true }, view: Eye | null = null;
  const cones: Record<string, number> = {}; for (const k of Object.keys(S.kinds)) cones[k] = Math.cos(S.kinds[k].view * Math.PI / 360);
  const say = (type: SenseEvent['type'], m: Mind, more?: Partial<SenseEvent>) => events.push({ type, foe: m.foe, ...more });

  // foe: 게임의 적 객체 { kind, x, y, z, face, dead?, blind? }. more: { pack, home }. home이 없으면 foe.hx·hz나 지금 자리
  function add(foe: Foe, more?: { pack?: number | null; home?: Spot | null }): Mind {
    const { pack = foe.pack, home = null } = more || {};
    if (!S.kinds[foe.kind]) throw Error('SENSE.kinds에 없는 적: ' + foe.kind);
    const n = added++, m: Mind = {
      foe, pack: pack === undefined ? null : pack, state: 'calm', mark: '', meter: 0, sees: false, spot: { x: foe.x, z: foe.z }, look: null, go: null,
      t: 0, home: home ? { x: home.x, z: home.z } : { x: foe.hx === undefined ? foe.x : foe.hx, z: foe.hz === undefined ? foe.z : foe.hz },
      wait: ((n * 0.6180339887 + phase) % 1) * GAP, // 황금비로 흩어 놓아 같은 프레임에 겹치지 않는다
      fill: 0, seen: -1e9, heard: 0, hunt: false, scout: false, deaf: false, calls: [], there: false, turn: 0, target: { x: 0, z: 0 },
    };
    minds.push(m); byFoe.set(foe, m); return m;
  }
  function remove(foe: Foe) { const m = byFoe.get(foe); if (!m) return; byFoe.delete(foe); minds.splice(minds.indexOf(m), 1); hush(m); for (const [k, a] of attacks) if (a.foe === foe) attacks.delete(k); }
  // 부른 적이 죽거나 빠졌다. 그 부름은 없던 것이 된다
  function hush(by: Mind) { for (const p of minds) if (p.calls.length) p.calls = p.calls.filter(c => c.by !== by); }
  const of = (foe: Foe) => byFoe.get(foe) || null;

  /* --- 보기와 듣기 --- */
  function clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { return !(cover && cover.blocked(ax, ay, az, bx, by, bz)) && !(wall && wall(ax, ay, az, bx, by, bz)); }
  // foe에게 (x, y, z)에 발을 딛고 선 것이 보이는가. up: 발에서 이만큼 위를 본다, scale: 보는 거리에 곱한다
  function canSee(foe: Foe, x: number, y: number, z: number, up: number, scale: number) {
    const k = S.kinds[foe.kind], r = k.sight * scale, dx = x - foe.x, dy = y - foe.y, dz = z - foe.z, l2 = dx * dx + dz * dz;
    if (l2 + dy * dy >= r * r || (foe.blind || 0) > 0) return false;
    if (dx * Math.sin(foe.face) + dz * Math.cos(foe.face) < cones[foe.kind] * Math.sqrt(l2) - 1e-9) return false;
    return clear(foe.x, foe.y + k.eye, foe.z, x, y + up, z);
  }
  const dimOf = (f: Foe) => typeof hero.dim === 'function' ? hero.dim(f) : hero.dim ?? 1; // 바람 아래에 있는 적만 더 잘 알아채기도 한다
  const seesHero = (m: Mind) => !hero.away && canSee(m.foe, hero.x, hero.y, hero.z, S.chest, (hero.grass ? S.grass : 1) * dimOf(m.foe));
  // 이번에 새로 들은 소리의 자리. 발소리가 먼저다
  function hears(m: Mind): Spot | null {
    const f = m.foe; let spot: Spot | null = null;
    for (const n of noises) { if (n.id <= m.heard) continue; m.heard = n.id; if (Math.sqrt((n.x - f.x) ** 2 + (n.z - f.z) ** 2) < n.r) spot = n; }
    if (hero.away) return spot;
    const dx = hero.x - f.x, dy = hero.y - f.y, dz = hero.z - f.z, r = S.sound[hero.gait || 'still'];
    return dx * dx + dy * dy + dz * dz < r * r ? hero : spot;
  }
  // (x, z)에서 소리가 났다. what: 'crash' 같은 표의 이름이나 들리는 거리
  function noise(x: number, z: number, what: number | keyof Rules['sound']) { noises.push({ id: ++noised, x, z, r: typeof what === 'number' ? what : S.sound[what], at: now }); }

  /* --- 앎이 바뀐다 --- */
  const MARK: Record<State, Mark> = { calm: '', back: '', look: '?', suspect: '?', search: '?', alert: '!' };
  function turnTo(m: Mind, state: State) { m.state = state; m.mark = MARK[state]; m.t = 0; m.go = null; m.look = state === 'calm' || state === 'back' ? null : m.spot; m.there = false; if (state === 'calm') m.scout = m.deaf = false; }
  const know = (m: Mind, p: Spot) => { m.spot.x = p.x; m.spot.z = p.z; };
  const mates = (m: Mind, f: (p: Mind) => void) => { if (m.pack !== null) for (const p of minds) if (p !== m && p.pack === m.pack && !p.foe.dead) f(p); };
  // cause: sight(보았다) hit(맞았다) call(동료를 보았다) stir(둘레가 소란하다)
  function wake(m: Mind, cause: Cause) {
    m.hunt = m.hunt && m.state === 'search'; m.calls.length = 0; m.deaf = false; m.meter = 1; m.seen = now; turnTo(m, 'alert'); say('alert', m, { cause });
    if (cause === 'call' || cause === 'stir') return; // 불려서 깬 적은 다시 부르지 않는다. 그러지 않으면 무리 끝까지 이어진다
    mates(m, (p) => {
      if (p.deaf || p.state === 'alert') return;
      const d = flat(p.foe, m.foe);
      if (d < S.pack.together && canSee(p.foe, m.foe.x, m.foe.y, m.foe.z, S.kinds[m.foe.kind].eye, 1)) { know(p, m.spot); wake(p, 'call'); }
      else if (d < S.pack.reach && !p.calls.some(c => c.by === m)) p.calls.push({ by: m, left: S.pack.rest });
    });
  }
  // 1.5초가 지났다. 부른 동료가 그사이 멀리 끌려갔으면 깨지 않고 그쪽을 돌아보기만 한다
  function stirred(m: Mind, c: Mind) {
    if (m.state === 'alert' || m.deaf) return;
    if (flat(m.foe, c.foe) < S.pack.reach) { know(m, c.spot); wake(m, 'stir'); } else if (m.state === 'calm') { know(m, c.foe); turnTo(m, 'look'); say('look', m); }
  }
  function lose(m: Mind) { turnTo(m, 'search'); say('lose', m); }
  function home(m: Mind) { m.meter = 0; turnTo(m, 'back'); m.scout = false; m.go = m.home; say('back', m); }
  // 보러 갈 차례인가: 무리에서 나온 수가 차지 않았고, 같이 돌아본 동료 가운데 가장 가깝다
  function myTurn(m: Mind) {
    let out = 0, near = true; const d = flat(m.foe, m.spot);
    mates(m, (p) => { if (p.scout) out++; else if (p.state === 'look' && flat(p.foe, p.spot) < d) near = false; });
    return out < S.pack.scouts && (near || S.pack.scouts > 1);
  }

  /* --- 한 번 보고 듣는다 (적마다 초당 다섯 번) --- */
  function think(m: Mind) {
    if (m.deaf) { m.sees = false; return; }
    m.sees = seesHero(m); const sound = m.sees ? null : hears(m);
    if (m.sees) {
      know(m, hero); m.seen = now;
      if (m.state === 'alert') return;
      const dx = hero.x - m.foe.x, dz = hero.z - m.foe.z, k = S.suspect, range = S.kinds[m.foe.kind].sight * (hero.grass ? S.grass : 1) * dimOf(m.foe);
      m.fill = 1 / (k.near + (k.far - k.near) * clamp((Math.sqrt(dx * dx + dz * dz) - k.close) / Math.max(0.1, range - k.close), 0, 1));
      if (m.state === 'search' && m.hunt) { wake(m, 'sight'); return; } // 쫓던 주인공을 다시 보았다
      if (m.state !== 'suspect') { turnTo(m, 'suspect'); say('suspect', m); }
      else if (m.meter >= 1 - EPS) wake(m, 'sight');
      return;
    }
    if (m.state === 'alert') { if (sound) { know(m, sound); m.seen = now; } else if (now - m.seen > S.lose.after) { m.hunt = true; lose(m); } return; }
    if (sound) {
      know(m, sound);
      if (m.state === 'search') { m.there = false; m.t = 0; } else if (m.state !== 'look') { turnTo(m, 'look'); say('look', m); }
    } else if (m.state === 'suspect') turnTo(m, 'look'); // 보이다 말았다. 그쪽을 지켜본다
  }
  // 프레임마다: 시계만 돌린다. 선은 긋지 않는다
  function tick(m: Mind, dt: number) {
    const L = S.lose; m.t += dt;
    if (m.state !== 'alert') m.meter = clamp(m.meter + (m.sees && m.state === 'suspect' ? dt * m.fill : -dt / S.suspect.fade), 0, 1);
    for (let i = 0; i < m.calls.length; i++) if ((m.calls[i].left -= dt) <= EPS) stirred(m, m.calls.splice(i--, 1)[0].by); // 깨면 calls가 비어 여기서 끝난다
    if (m.state === 'look') {
      if (m.t >= S.look.scout && myTurn(m)) { m.scout = true; m.hunt = false; turnTo(m, 'search'); say('scout', m); }
      else if (m.t >= S.look.stay) turnTo(m, flat(m.foe, m.home) < L.yard ? 'calm' : 'back');
      if (m.state as State === 'back') m.go = m.home;
    } else if (m.state === 'search') {
      if (!m.there) { m.go = m.spot; if (flat(m.foe, m.spot) < 1.5 || m.t > L.travel) { m.there = true; m.t = 0; m.turn = 0; } }
      if (m.there) {
        if (m.t >= L.search) { home(m); return; }
        if (m.t >= m.turn) { m.turn += L.step; const a = rand() * TAU, r = L.roam * (0.4 + 0.6 * rand()); m.target.x = m.spot.x + Math.sin(a) * r; m.target.z = m.spot.z + Math.cos(a) * r; m.go = m.look = m.target; }
      }
    } else if (m.state === 'back') { m.go = m.home; if (flat(m.foe, m.home) < L.home) turnTo(m, 'calm'); }
  }

  /* player = { x, y(발), z, gait: 'still'|'walk'|'run', grass: 풀숲인가, away: 마을에 있거나 쓰러져 아무도 못 보는가 }
     eye = { x, z, face, half } 카메라의 자리·보는 쪽·가로로 보이는 각도의 절반. has(x, y, z)를 주면 화면에 있는지를 그것으로 묻는다. 없으면 모두 화면 안으로 친다 */
  function update(dt: number, player: Player, eye?: Eye | null) {
    if (!(dt > 0)) return;
    now += dt; hero = player; view = eye || null;
    for (let i = minds.length - 1; i >= 0; i--) if (minds[i].foe.dead) remove(minds[i].foe);
    for (const m of minds) tick(m, dt);
    for (const m of minds) { m.wait -= dt; if (m.wait > EPS) continue; m.wait += GAP; if (m.wait <= EPS) m.wait = GAP; think(m); }
    while (noises.length && now - noises[0].at > GAP + dt) noises.shift(); // 모두 한 번씩 들었다
    for (const [k, a] of attacks) { a.left -= dt; if (a.left <= 0 || a.foe && a.foe.dead) attacks.delete(k); else watch(a, dt); }
  }
  // 맞았다. from: 어디서 맞았는지 (없으면 주인공의 자리)
  function hit(foe: Foe, from?: Spot | null) { const m = byFoe.get(foe); if (!m || foe.dead) return; know(m, from || hero); if (m.state === 'alert') m.seen = now; else wake(m, 'hit'); }
  // 쫓기를 그만둔다 (자기 자리에서 너무 멀어졌을 때). 돌아갈 때까지 보지도 듣지도 않는다. 맞으면 다시 깬다
  function giveUp(foe: Foe) { const m = byFoe.get(foe); if (!m || m.state === 'calm' || m.deaf) return; m.sees = false; m.calls.length = 0; home(m); m.deaf = true; }
  // 모두 처음으로 (주인공이 쓰러졌다 일어날 때)
  function calm() { for (const m of minds) { m.meter = m.calls.length = 0; m.sees = false; m.seen = -1e9; turnTo(m, 'calm'); } attacks.clear(); noises.length = 0; }

  /* --- 화면 밖의 공격 --- */
  const onScreen = (x: number, y: number, z: number) => { if (!view) return true; if (view.has) return !!view.has(x, y, z); return Math.abs(wrap(Math.atan2(x - view.x, z - view.z) - view.face)) <= view.half; };
  // 멀리서 쏘는 공격을 시작해도 되는가: 주인공이 보이고, 그 적이 화면 안에 있다
  function mayShoot(foe: Foe) { const m = byFoe.get(foe); return !!m && m.state === 'alert' && m.sees && onScreen(foe.x, foe.y + S.kinds[foe.kind].eye, foe.z); }
  const where = (a: Pending): Threat => { const x = a.x === undefined ? a.foe!.x : a.x, z = a.z === undefined ? a.foe!.z : a.z, angle = Math.atan2(x - hero.x, z - hero.z); return { key: a.key, foe: a.foe || null, x, z, left: a.left, angle, turn: view ? -wrap(angle - view.face) : 0 }; };
  const away = (a: Pending) => !onScreen(a.x === undefined ? a.foe!.x : a.x, a.y === undefined ? a.foe ? a.foe.y + 1 : 1 : a.y, a.z === undefined ? a.foe!.z : a.z);
  function watch(a: Pending, dt: number) {
    a.off = away(a);
    // 다음 프레임까지 기다리면 늦을 때 미리 낸다. late: 공격이 시작된 뒤에 화면 밖으로 나가 시간이 모자란 경우
    if (a.off && !a.told && a.left <= S.warn.lead + Math.max(dt, SLACK)) { a.told = true; events.push({ type: 'warn', late: a.left < S.warn.lead - EPS, ...where(a) }); }
  }
  /* 공격을 준비하기 시작했다. a = { foe 또는 x·y·z, in: 닿기까지 남은 시간, key: 구분할 이름(없으면 foe) }. 같은 key로 다시 부르면 고친다.
     sent: 이미 떠난 공격이라 늦출 수 없다. 알리기만 하고 0을 돌려준다
     돌려주는 값: 알림 0.5초를 지키려면 더 늦춰야 할 시간. 부르는 쪽이 준비 동작을 그만큼 늘린다 */
  function attack(a: Attack): number {
    const key = a.key === undefined ? a.foe : a.key, it = { told: false, ...attacks.get(key), ...a, key, left: a.in }; attacks.set(key, it);
    const more = !it.told && !a.sent && away(it) ? Math.max(0, S.warn.lead - it.left) : 0; it.left += more; watch(it, 0); return more;
  }
  const cancel = (key: unknown) => attacks.delete(key);
  // 알림을 낸 뒤 아직 닿지 않았고 지금도 화면 밖인 공격. turn: 보는 쪽에서 오른쪽이 +
  const threats = () => { const out: Threat[] = []; for (const a of attacks.values()) if (a.told && a.off) out.push(where(a)); return out; };

  // 미니맵이 그릴 적: 아는 적만. right·up은 보는 쪽을 위로 돌린 자리(-1~1)
  function marks(radius?: number): MapMark[] {
    const r = radius || S.map.radius, a = view ? view.face : Math.PI, fx = Math.sin(a), fz = Math.cos(a), out: MapMark[] = [];
    for (const m of minds) { if (!m.mark) continue; const dx = m.foe.x - hero.x, dz = m.foe.z - hero.z; if (dx * dx + dz * dz > r * r) continue; out.push({ foe: m.foe, mark: m.mark, right: (dz * fx - dx * fz) / r, up: (dx * fx + dz * fz) / r }); }
    return out;
  }
  return { rules: S, minds, events, add, remove, of, update, noise, hit, giveUp, calm, canSee, onScreen, mayShoot, attack, cancel, threats, marks };
}

const EnemySense = { SENSE, tune, createCover, createSense };
export default EnemySense;
