/* 번개의 규칙: 번개 화살과 낙뢰, 젖은 적에게 옮아가기, 비 오는 날의 위력.
 * 화면(DOM·three.js)도 물리 코어도 모른다. 누가 젖었는지, 비가 오는지, 무엇이 가리는지는 바깥(io)에 묻는다.
 * 약속 하나: 번개는 젖은 것에 닿았을 때만 옮아간다. 한 번 맞은 적은 같은 번개에 다시 맞지 않는다.
 * 길이는 m, 시간은 초. 설명과 값의 출처는 docs/LIGHTNING.md
 */
import WeatherRules from './weather-rules.ts';

/* ---------------- 주고받는 것 ---------------- */
export type P3 = { x: number; y: number; z: number };
/** r: 몸의 반지름, h: 키 */
export type Foe = { id: number; x: number; y: number; z: number; r: number; h: number; dead?: boolean };
/** 번개 화살이 겨눈 것. from: 지팡이 끝, o·d: 화면 가운데를 지나는 줄(시작과 길이 1인 방향), end: 그 줄이 땅이나 벽에 닿는 곳 */
export type Aim = { from: P3; o: P3; d: P3; end: P3 };
/** 낙뢰가 겨눈 것: 주인공의 자리와 겨눈 땅 */
export type Look = { x: number; z: number; px: number; pz: number };
/** 바깥에 부탁하는 일 */
export type Io = {
  foes(): Foe[]; wet(f: Foe): boolean; wetAt(x: number, z: number): boolean; raining(x: number, z: number): boolean; chain?(x: number, z: number): number; // chain: 이 자리에서 옮아가는 수. 없으면 비와 마른 날의 값을 쓴다
  blocked(a: P3, b: P3): boolean; // a에서 b 사이를 벽이나 조각이 가리는가
  aim(): Aim;                     // 지금 겨눈 것. 화살은 다 외운 순간에 다시 묻는다
  hurt(f: Foe, damage: number, from: P3, hop: number): void; daze(f: Foe, s: number): void;
  split?(x: number, z: number, r: number): number; // 낙뢰가 둘레 안의 선 기둥 꼭대기를 쪼갠다. 쪼갠 수를 돌려준다. 들판에는 아직 잇지 않았다 (docs/LIGHTNING.md)
};
export type Spell = 'bolt' | 'thunder';
export type BoltEvent = { type: string; x: number; z: number; [more: string]: unknown };
/** 옮아갈 차례. from: 앞의 것이 있던 자리, n: 몇 번째로 옮았는가(1부터) */
export type Hop = { foe: Foe; from: P3; n: number };

/* ---------------- 값은 모두 이 표에 있다 ---------------- */
const T = {
  spells: { bolt: { mana: 11, cast: 0.4, rest: 0, reach: 30 }, thunder: { mana: 22, cast: 0.9, rest: 8, reach: 22 } },
  bolt: { damage: 66, daze: 0.4, slack: 0.35 },                 // slack: 겨눈 줄에서 이만큼 벗어난 적도 맞는다
  thunder: { damage: 132, r: 2.6, edge: 0.6, lead: 0.8, wet: 0.4, daze: 0.6 }, // lead: 내리치기까지. wet: 비 오는 자리의 lead. edge: 가장자리에서 남는 피해. split: 기둥 꼭대기에 주는 힘
  // 젖은 것에 닿은 번개가 가까운 젖은 적에게 옮아간다. reach: 한 번에 건너는 거리, share: 옮아간 번개의 위력(앞의 것에 곱한다), hop: 한 번 건너는 데 걸리는 시간
  chain: { reach: 6, dry: 3, rain: 5, share: 0.6, hop: 0.14, daze: 0.25 },
  // 비 오는 자리의 적이 받는 번개의 위력
  rain: { power: WeatherRules.T.sky.rain.power.lightning },
};
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const mid = (f: Foe): P3 => ({ x: f.x, y: f.y + f.h * 0.55, z: f.z });

function createBolt(io: Io) {
  const rest: Record<Spell, number> = { bolt: 0, thunder: 0 }, events: BoltEvent[] = [];
  const due: { t: number; foe: Foe; from: P3; n: number; base: number }[] = [];        // 건너가는 중인 번개
  const strikes: { x: number; z: number; t: number; full: number; wet: boolean }[] = []; // 떨어질 낙뢰
  let casting: { spell: Spell; t: number; full: number; spot: { x: number; z: number } } | null = null;
  const stats = { bolts: 0, hits: 0, hops: 0, strikes: 0 }; // 시험과 봇이 읽는다
  const say = (type: string, x: number, z: number, more?: object) => { events.push({ type, x, z, ...more }); };
  const live = () => io.foes().filter(f => !f.dead);

  /* ---------------- 겨누기 ---------------- */
  /** 겨눈 줄에 가장 먼저 걸리는 적. 벽에 가린 적은 맞지 않는다 */
  function target(a: Aim): Foe | null {
    let best: Foe | null = null, bt = T.spells.bolt.reach;
    for (const f of live()) {
      const c = mid(f), x = c.x - a.o.x, y = c.y - a.o.y, z = c.z - a.o.z, t = x * a.d.x + y * a.d.y + z * a.d.z; if (t < 0 || t > bt) continue;
      if (Math.hypot(x - a.d.x * t, y - a.d.y * t, z - a.d.z * t) > Math.max(f.r, f.h / 2) + T.bolt.slack) continue;
      if (io.blocked(a.o, c) || io.blocked(a.from, c)) continue; best = f; bt = t;
    }
    return best;
  }
  /** 옮아갈 수: 비 오는 자리에서 시작하면 더 멀리 간다 */
  const most = (x: number, z: number) => io.chain ? io.chain(x, z) : io.raining(x, z) ? T.chain.rain : T.chain.dry;
  /** at에서 시작해 젖은 적을 가까운 차례로 건너간다. skip: 이미 맞은 적 */
  function chain(at: P3, n: number, skip: Foe[]): Hop[] {
    const out: Hop[] = [], pool = live().filter(f => !skip.includes(f) && io.wet(f)); let from = at;
    while (out.length < n) {
      let best: Foe | null = null, bd = T.chain.reach; for (const f of pool) { if (out.some(h => h.foe === f)) continue; const d = Math.hypot(f.x - from.x, f.z - from.z) - f.r; if (d < bd) { bd = d; best = f; } }
      if (!best) break; out.push({ foe: best, from, n: out.length + 1 }); from = mid(best);
    }
    return out;
  }
  /** 번개 화살을 지금 쏘면: 맞을 적과 옮아갈 차례. 겨누는 동안 화면이 미리 보여 준다 */
  function planBolt(a: Aim): { foe: Foe | null; wet: boolean; hops: Hop[]; most: number } {
    const foe = target(a); if (!foe) return { foe: null, wet: false, hops: [], most: 0 }; const wet = io.wet(foe), n = most(foe.x, foe.z);
    return { foe, wet, hops: wet ? chain(mid(foe), n, [foe]) : [], most: n };
  }
  /** 겨눈 자리를 닿는 데까지 당긴다 */
  function spot(k: Look) { const x = k.px - k.x, z = k.pz - k.z, l = Math.hypot(x, z), m = T.spells.thunder.reach; return l > m ? { x: k.x + x / l * m, z: k.z + z / l * m } : { x: k.px, z: k.pz }; }
  /** 낙뢰가 여기 떨어지면: 둘레 안의 적과 옮아갈 차례 */
  function planThunder(x: number, z: number): { hit: Foe[]; wet: boolean; hops: Hop[] } {
    const hit = live().filter(f => Math.hypot(f.x - x, f.z - z) < T.thunder.r + f.r), wet = io.wetAt(x, z) || hit.some(f => io.wet(f));
    return { hit, wet, hops: wet ? chain({ x, y: 0.3, z }, most(x, z), hit) : [] };
  }

  /* ---------------- 쓰기 ---------------- */
  /** 지금 쓸 수 없는 까닭. 쓸 수 있으면 '' */
  function why(spell: Spell, mana: number): '' | 'busy' | 'rest' | 'mana' { return casting ? 'busy' : rest[spell] > 0 ? 'rest' : mana < T.spells[spell].mana ? 'mana' : ''; }
  /** 쓰기 시작한다. 드는 마력을 돌려준다 */
  function cast(spell: Spell, k?: Look) { const S = T.spells[spell], s = spell === 'thunder' && k ? spot(k) : { x: k ? k.x : 0, z: k ? k.z : 0 }; casting = { spell, t: 0, full: S.cast, spot: s }; say('cast', s.x, s.z, { spell }); return S.mana; }
  function cancel() { casting = null; }
  const power = (f: Foe) => io.raining(f.x, f.z) ? T.rain.power : 1;
  function hit(f: Foe, base: number, from: P3, n: number, daze: number) {
    if (f.dead) return; const d = base * power(f); stats.hits++; say(n ? 'hop' : 'hit', f.x, f.z, { foe: f, from, to: mid(f), n, damage: d, strong: power(f) > 1 }); io.daze(f, daze); io.hurt(f, d, from, n);
  }
  /** 옮아갈 차례를 시간에 올린다. base: 처음 맞은 적이 받은 위력(비의 배율을 뺀 것) */
  function send(hops: Hop[], base: number) { hops.forEach((h, i) => due.push({ t: T.chain.hop * (i + 1), foe: h.foe, from: h.from, n: h.n, base: base * Math.pow(T.chain.share, h.n) })); stats.hops += hops.length; }
  function fire(c: NonNullable<typeof casting>) {
    rest[c.spell] = T.spells[c.spell].rest;
    if (c.spell === 'bolt') {
      const a = io.aim(), p = planBolt(a), to = p.foe ? mid(p.foe) : a.end; stats.bolts++;
      say('bolt', to.x, to.z, { from: a.from, to, foe: p.foe, wet: p.wet, hops: p.hops.length, most: p.most });
      if (!p.foe) return; hit(p.foe, T.bolt.damage, a.from, 0, T.bolt.daze); send(p.hops, T.bolt.damage);
      if (!p.wet) say('dry', p.foe.x, p.foe.z, { foe: p.foe }); else if (!p.hops.length) say('alone', p.foe.x, p.foe.z, { foe: p.foe });
      return;
    }
    const wet = io.raining(c.spot.x, c.spot.z), full = wet ? T.thunder.wet : T.thunder.lead; strikes.push({ x: c.spot.x, z: c.spot.z, t: 0, full, wet }); say('mark', c.spot.x, c.spot.z, { lead: full });
  }
  function strike(s: { x: number; z: number }) {
    const K = T.thunder, p = planThunder(s.x, s.z), top = { x: s.x, y: 30, z: s.z }; stats.strikes++;
    const split = io.split ? io.split(s.x, s.z, K.r) : 0; say('strike', s.x, s.z, { hit: p.hit.length, wet: p.wet, hops: p.hops.length, split });
    for (const f of p.hit) { const d = clamp((Math.hypot(f.x - s.x, f.z - s.z) - f.r) / K.r, 0, 1); hit(f, K.damage * (1 - (1 - K.edge) * d), top, 0, K.daze); }
    send(p.hops, K.damage * K.edge);
  }

  /* ---------------- 한 프레임 ---------------- */
  function step(dt: number) {
    for (const s of ['bolt', 'thunder'] as const) rest[s] = Math.max(0, rest[s] - dt);
    if (casting && (casting.t += dt) >= casting.full) { const c = casting; casting = null; fire(c); }
    for (let i = strikes.length - 1; i >= 0; i--) { const s = strikes[i]; if ((s.t += dt) >= s.full) { strikes.splice(i, 1); strike(s); } }
    for (const h of due) h.t -= dt; for (const h of due.filter(h => h.t <= 0).sort((a, b) => a.t - b.t)) { due.splice(due.indexOf(h), 1); hit(h.foe, h.base, h.from, h.n, T.chain.daze); }
  }
  /** 처음부터 다시 */
  function clear() { casting = null; rest.bolt = rest.thunder = 0; due.length = strikes.length = events.length = 0; }

  return { step, clear, why, cast, cancel, spot, target, chain, planBolt, planThunder, events, rest, strikes, due, stats, get casting() { return casting; } };
}

const BoltRules = { T, createBolt, mid };
export type Bolt = ReturnType<typeof createBolt>;
export default BoltRules;
