/* 점검 4: 성장·장비·골드와 공방 재료의 무작위 행동열. node docs/audit-20270101/repro/4-fuzz.mts [열의 수]
   장비: 골드가 (수입 - 지출)과 맞는지, 음수가 없는지, 저장 검사(clean)가 살아 있는 상태를 거절하지 않는지, WS1 코드 왕복이 같은지.
   공방: (가방 + 선반 + 마법에 든 재료)의 값어치가 늘지 않는지, 저장·코드 왕복이 같은지. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Rules from '../../../src/growth-rules.ts';
import data from '../../../src/growth.json' with { type: 'json' };
import table from '../../../src/equipment.json' with { type: 'json' };
const W = createRequire(import.meta.url)('../../../workshop-rules.js');
const R = Rules.create(data as any, table as any, true), eq = R.eq, N = +process.argv[2] || 400;
let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const any = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)], bad = new Map<string, any>(), note = (k: string, v: any) => { if (!bad.has(k)) bad.set(k, v); };
const same = (a: any, b: any) => { try { assert.deepStrictEqual(a, b); return true; } catch { return false; } };

/* ---- 장비와 골드 ---- */
const items = table.items, jobs = data.classes.map(c => c.id), branches = data.branches.map(b => b.id);
const foes: [string, string][] = [...table.ordinary.monsters.flatMap(m => [[m.id, 'valley'], [m.id, 'meadow']]), ...table.boss.monsters.map(b => [b.id, 'valley']), ...table.forest.monsters.map(m => [m.id, 'forest']), ['isle-108', 'forest']] as any;
const gain: Record<string, number> = Object.fromEntries([...table.ordinary.monsters, ...table.boss.monsters, ...table.forest.monsters, table.forest.boss].map(m => [m.id, m.gold]));
let steps = 0, done = 0, clicks = 0, codes = 0;
for (let n = 0; n < N; n++) {
  let g: any = R.fresh(), log: string[] = [], income = 120, spent = 0;
  for (let k = 0; k < 250; k++) {
    steps++; const before = structuredClone(g), lv = R.level(g).level, i = any(items), r = rnd(); let err = '', act = '';
    if (r < 0.45) { const [id, zone] = any(foes); act = 'loot ' + id; const s = eq.loot(g, id, zone, rnd); if (s !== null) { income += gain[id]; const dup = /\+(\d+) 골드/.exec(s || ''); if (dup) income += +dup[1]; } R.apply(g, 'event', { type: 'kill', id, n: 200 + Math.floor(rnd() * 400) }); }
    else if (r < 0.9) {
      const kind = any(['buy', 'buy', 'forge', 'forge', 'equip', 'equip', 'option', 'awake', 'claim', 'claim']), t = any(['common', 'fine', 'rare', 'hero', 'legend', 'x']);
      const own = Object.keys(g.gear), id = rnd() < 0.7 && own.length && kind !== 'buy' ? any(own) : i.id, tick = any(g.pending.length ? g.pending : [{ boss: 'giant', win: 1 }]) as any;
      const arg = { id, grade: t, from: rnd() < 0.9 ? g.grade[id] : 'common', rank: rnd() < 0.9 ? g.gear[id] : 0, option: any(['A', 'B', 'C']), boss: tick.boss, win: tick.win };
      const gr = g.grade[id]; act = kind + ' ' + JSON.stringify(arg); err = eq.trade(g, lv, kind, arg);
      if (!err) { done++; R.refresh(g); const d = g.gold - before.gold; if (kind === 'claim') income += d; else spent -= d; if (kind === 'claim' && d < 0 || kind !== 'claim' && d > 0) note('돈의 방향이 거꾸로', { act, d });
        // 빠른 두 번 누르기: 같은 거래를 그대로 한 번 더 보낸다
        if (['buy', 'forge', 'claim'].includes(kind)) { clicks++; const c = structuredClone(g), e2 = eq.trade(c, lv, kind, arg); if (!e2) note('같은 거래가 두 번 된다: ' + kind, { arg, gr, gold: [before.gold, g.gold, c.gold] }); } }
    } else if (r < 0.96) {
      const a = any(['stat', 'promote', 'job', 'slot', 'reset', 'tech', 'event'] as const), arg: any = a === 'stat' ? { key: any(data.attributes).key, delta: any([1, 1, -1]) } : a === 'promote' ? any([undefined, ...branches]) : a === 'job' ? any([...jobs, ...branches]) : a === 'slot' ? { slot: Math.floor(rnd() * 4), id: any([null, ...g.learned]) } : a === 'tech' ? any(data.techniques).id : { type: any(['fell', 'chain', 'wet', 'freeze', 'hop', 'perfect', 'castClass', 'step', 'crushMulti']), n: 2 };
      act = a + ' ' + JSON.stringify(arg); err = R.apply(g, a, arg);
    } else { act = 'progress'; if (g.awake) { if (eq.progress(g, g.awake, 1)) R.refresh(g); } for (const s of Object.keys(g.equipped)) { eq.activate(g, lv, {}, s); if (g.cooldown[s]) g.cooldown[s] = rnd() * 12; } }
    log.push(act);
    if (err) { if (!same(before, g)) note('실패했는데 상태가 바뀜', { act, err }); continue; }
    if (!Number.isSafeInteger(g.gold) || g.gold < 0) note('골드 음수', { act, gold: g.gold });
    if (g.gold !== income - spent) { note('골드 총량 어긋남', { act, gold: g.gold, want: income - spent }); income = g.gold + spent; }
    const c = R.clean(JSON.parse(JSON.stringify(g))); if (!c) { note('정상 상태를 저장 검사가 거절(성장 전체 초기화)', { act, tail: log.slice(-4) }); break; }
    if (!same(c, JSON.parse(JSON.stringify(g)))) note('저장 왕복이 다름', { act });
    if (k % 50 === 49) { codes++; const s = { ...W.fresh(), growth: g }, t = W.fromCode(W.toCode(s)); if (!t || !same(R.clean(t.growth), JSON.parse(JSON.stringify(g)))) note('코드 왕복이 다름', { act }); }
  }
}
console.log(`장비·골드: ${N}열 ${steps}번, 성사된 거래 ${done}, 두 번 누르기 ${clicks}, 코드 왕복 ${codes}`);

/* ---- 공방 재료 ---- 값어치: 처음 셋(석재·목재·기와)은 서로 2:1로만 바뀐다. 나머지는 종류마다 따로 센다. */
const MATS: string[] = W.MATS, all = W.allHeats(); let ops = 0, made = 0;
const bag = (s: any) => { const m: any = {}; W.add(m, s.mats); for (const a of Object.values(s.shelf) as any[]) for (const p of a) W.add(m, p); for (const q of s.spells) { W.add(m, q.paid || {}); } return m; };
const inSpell = (s: any) => { const m: any = {}; for (const q of s.spells) for (const k of [q.path, q.end]) if (k) m[k] = (m[k] || 0) + W.costOf(k); return m; };
const FREE = ['stone', 'wood', 'tile'], worth = (s: any, k: string) => (bag(s)[k] || 0) + (inSpell(s)[k] || 0), three = (s: any) => FREE.reduce((n, k) => n + worth(s, k), 0);
for (let n = 0; n < N; n++) {
  let s = W.fresh(); for (const k of MATS) s.mats[k] = Math.floor(rnd() * 60);
  for (let k = 0; k < 250; k++) {
    ops++; const w = MATS.filter(k => !FREE.includes(k)).map(k => worth(s, k)), t = three(s), r = any(all) as any, q = any(s.spells.length ? s.spells : [{ id: 0 }]) as any, a = any(['brew', 'brew', 'unbrew', 'make', 'make', 'forge', 'unforge', 'drain', 'equip', 'unequip', 'save', 'code']), before = JSON.stringify(s); let out: any;
    if (a === 'brew') out = W.brew(s, { path: r.path, end: r.end, heat: r.heat }); if (a === 'unbrew') out = W.unbrew(s, any(Object.keys(s.shelf).length ? Object.keys(s.shelf) : ['x']));
    if (a === 'make') { const key = any(s.book.length ? s.book : ['-']) as string, c = W.catFrom(key) || {}; out = W.make(s, W.recipe(r.prop, r.form, c.path, c.end, null, '가나다', c.heat), '이름'); if (!out.error) made++; }
    if (a === 'forge') out = W.forge(s, q.id, any(['big', 'swift'])); if (a === 'unforge') W.unforge(s, q.id); if (a === 'drain') W.drain(s, q.id); if (a === 'equip') W.equip(s, Math.floor(rnd() * 4), q.id); if (a === 'unequip') W.unequip(s, q.id);
    if (a === 'save') { const c = W.clean(JSON.parse(JSON.stringify(s))), { next: _a, ...x } = c, { next: _b, ...y } = s; if (!same(x, y)) note('공방 저장 왕복이 다름', { before: s, after: c }); s = c; }
    if (a === 'code') { const c = W.fromCode(W.toCode(s)), pick = (o: any) => ({ mats: o.mats, shelf: o.shelf, book: o.book, known: o.known, hints: o.hints, spells: o.spells.map(({ id, ...z }: any) => z), slots: o.slots.map((i: number) => o.spells.findIndex((q: any) => q.id === i)) }); if (!c || !same(pick(c), pick(s))) note('공방 코드 왕복이 다름', { a: pick(s), b: c && pick(c) }); s = c; }
    if (out && out.error && JSON.stringify(s) !== before) note('공방: 실패했는데 바뀜', { a, e: out.error });
    for (const k of MATS) if (!(s.mats[k] >= 0) || !Number.isInteger(s.mats[k])) note('재료 음수·소수', { a, k, v: s.mats[k] });
    MATS.filter(k => !FREE.includes(k)).forEach((k, i) => { if (worth(s, k) > w[i]) note('재료가 늘어남: ' + k, { a, was: w[i], now: worth(s, k) }); }); if (three(s) > t) note('석재·목재·기와의 합이 늘어남', { a, was: t, now: three(s) });
  }
}
console.log(`공방 재료: ${N}열 ${ops}번, 만든 마법 ${made}`);
console.log(bad.size ? '어긋난 곳:' : '어긋난 곳 없음'); for (const [k, v] of bad) console.log(' -', k, JSON.stringify(v).slice(0, 700));
