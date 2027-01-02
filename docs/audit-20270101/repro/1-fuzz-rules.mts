/* node docs/audit-20270101/repro/1-fuzz-rules.mts [횟수] — 저장과 이어하기: 규칙 함수 퍼즈.
   ① 실제 성장 규칙으로 무작위 모험을 하면서 매 걸음 clean·WS1 왕복이 그대로인지  ② 망가뜨린 저장을 넣어 예외·NaN이 나오는지 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import GR from '../../../src/growth-rules.ts';
import table from '../../../src/equipment.json' with { type: 'json' };
import data from '../../../src/growth.json' with { type: 'json' };
import J from '../../../src/journey-rules.ts';
import E from '../../../src/evidence-rules.ts';
import S from '../../../src/settings-rules.ts';
import World from '../../../src/world-rules.ts';
const W = createRequire(import.meta.url)('../../../workshop-rules.js');
const N = +(process.argv[2] || 400);
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32, pick = (a: any[]) => a[Math.floor(rnd() * a.length)];
const R = GR.create(data as any, table as any, true), eq = R.eq;
const tally: Record<string, number> = {}, sample: Record<string, string> = {}, bad = (k: string, d: any) => { tally[k] = (tally[k] || 0) + 1; sample[k] ||= String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600); };
const kinds = [...eq.data.ordinary.monsters.map((m: any) => m.id), ...eq.data.boss.monsters.map((b: any) => b.id)], zones = eq.data.ordinary.zones.map((z: any) => z.id);
const ids = eq.data.items.map((i: any) => i.id);
let steps = 0; const pool: any[] = [], reach: Record<string, number> = {};
// ① 모험
for (let run = 0; run < N; run++) {
  let g: any = R.fresh(rnd() < .3); const active: any = {}; const s: any = W.fresh();
  for (let i = 0; i < (run % 3 ? 400 : 120); i++) {
    const c = Math.floor(rnd() * 20); let what = '';
    const on = (a: string, arg?: any) => { const n = structuredClone(g); what = a + ' ' + JSON.stringify(arg); if (!R.apply(n, a, arg)) g = n; };
    const gear = (a: string, arg: any) => { const n = structuredClone(g); what = a + ' ' + JSON.stringify(arg); if (!eq.trade(n, R.level(n).level, a, arg)) { R.refresh(n); g = n; } };
    if (c < 4) { const k = pick(kinds); on('event', { type: 'kill', id: k, n: pick(run % 3 ? [9000, 30000, 60000] : [12, 60, 300, 1500, 1500]) }); eq.loot(g, k, pick(zones), rnd); what = 'loot ' + k; }
    else if (c < 6) on('promote', g.circle === 5 ? pick([undefined, g.job, 'origin', ...data.branches.map(b => b.id)]) : undefined);
    else if (c === 6) on('job', pick([...data.classes, ...data.branches]).id);
    else if (c === 7) on('master');
    else if (c === 8) on('stat', { key: pick(data.attributes).key, delta: pick([1, 1, 1, -1]) });
    else if (c === 9) on('slot', { slot: Math.floor(rnd() * 4), id: pick([null, ...R.available(g).map(x => x.id)]) });
    else if (c === 10) on('learn', pick(data.spells.filter(x => x.access === 'mentor')).id);
    else if (c === 11) on('event', { type: pick(['castClass', 'fell', 'chain', 'crushMulti', 'wet', 'freeze', 'hop', 'perfectHorn', 'perfect', 'step']), n: pick([1, 2, 3]) });
    else if (c === 12) on('tech', pick(data.techniques).id);
    else if (c === 13) { const id = pick(ids); gear('buy', { id, grade: pick(eq.data.grades).id, from: g.grade[id] }); }
    else if (c === 14) { const id = pick(Object.keys(g.gear).concat('x')); gear('forge', { id, rank: g.gear[id] }); }
    else if (c === 15) gear('option', { id: pick(ids), option: pick(['A', 'B']) });
    else if (c === 16) gear('equip', { id: pick(ids) });
    else if (c === 17) gear('awake', { id: pick(ids) });
    else if (c === 18) { const t = pick(ids.concat(Object.keys(eq.data.slots))); eq.activate(g, R.level(g).level, active, t); what = 'proc ' + t; if (eq.progress(g, t, pick([1, 2, 5]))) { if (g.learned.includes(eq.goals[t].second)) R.refresh(g); } for (const k in g.cooldown) if ((g.cooldown[k] -= 0.37) <= 0) delete g.cooldown[k]; }
    else if (g.pending.length) { const t = pick(g.pending); gear('claim', { boss: t.boss, win: t.win, id: pick(ids) }); }
    steps++; const back = JSON.parse(JSON.stringify(g)), got = R.clean(back);
    if (!got) { bad('성장: 정상 진행이 거절됨', what + ' ' + JSON.stringify(g)); break; }
    try { assert.deepEqual(got, back); } catch (e: any) { bad('성장: 다시 읽으면 달라짐', what + ' ' + e.message); break; }
  }
  reach['서클' + g.circle] = (reach['서클' + g.circle] || 0) + 1;
  // 공방 무작위
  s.growth = g; for (const k of W.MATS) s.mats[k] = Math.floor(rnd() * 200);
  for (let i = 0; i < 40; i++) {
    const r = pick(W.allHeats ? W.allHeats() : W.all()), c = Math.floor(rnd() * 7), q = pick(s.spells.length ? s.spells : [{ id: 0 }]);
    if (c < 2) W.make(s, r, pick(['', '가나다 🔥', '<b>x</b>', '이름이 아주아주 길어서 잘리는 이름입니다']), rnd() < .7); else if (c === 2) W.brew(s, W.catOf(r) || {}); else if (c === 3) W.forge(s, q.id, pick(Object.keys(W.FORGE)));
    else if (c === 4) W.equip(s, Math.floor(rnd() * 4), q.id); else if (c === 5) pick([W.unequip, W.drain, W.unforge])(s, q.id); else { const k = pick(Object.keys(s.shelf).concat('x')); W.unbrew(s, k); }
  }
  const live = JSON.parse(JSON.stringify(s)), again = W.load(JSON.stringify(s)); const norm = (o: any) => { const n = new Map(o.spells.map((q: any, i: number) => [q.id, i + 1])), c = structuredClone(o); c.next = 0; c.spells.forEach((q: any) => q.id = n.get(q.id)); c.slots = c.slots.map((i: number) => i ? n.get(i) : 0); for (const q of c.spells) if (q.heat === null) delete q.heat; return c; };
  try { assert.deepEqual(norm(again), norm(live)); } catch (e: any) { bad('공방: 다시 읽으면 달라짐', e.message); }
  const jn = J.fresh(); jn.quests['q.a'] = { state: 'on', got: [1, 2], made: [s.spells[0]?.id].filter(Boolean) }; jn.foes = { fox: 3, 'isle-001': 1 }; jn.research = { 'isle-001': true }; jn.findings = { 'isle-001': 3 };
  const code = W.toCode(s, J.pack(jn, s.spells.map((q: any) => q.id)), { a: 1 }, { v: 1 }), from = W.fromCode(code);
  try { assert.deepEqual(norm(from), norm(live)); } catch (e: any) { bad('공방: 코드 왕복이 달라짐', e.message); }
  if (pool.length < 60) pool.push(live);
}
console.log(`① 모험 ${N}판, ${steps}걸음. 도달:`, JSON.stringify(reach));
// ② 망가뜨리기
const junk = () => pick([null, undefined, NaN, Infinity, -1, 0, 1, 1.5, 1e308, 9007199254740993, '', 'x', '__proto__', 'constructor', true, false, [], {}, [null], { v: 1 }, '가'.repeat(50), ['__proto__'], [[[]]], { length: 3 }]);
function wreck(o: any, n = 1) { const c = structuredClone(o); for (let k = 0; k < n; k++) { let at = c; for (let d = 0; d < 6; d++) { const ks = Object.keys(at); if (!ks.length) break; const key = pick(ks); if (at[key] && typeof at[key] === 'object' && rnd() < .7) { at = at[key]; continue; } const m = rnd(); if (m < .15) delete at[key]; else if (m < .3) at[pick(['zz', '__proto__x', 'constructor', 'toString', 'fox', 's001', 'hasOwnProperty'])] = junk(); else at[key] = junk(); break; } } return c; }
const hasNaN = (o: any): boolean => typeof o === 'number' ? !Number.isFinite(o) : !!o && typeof o === 'object' && Object.values(o).some(hasNaN);
const jfull = { v: 1, quests: { 'q.a': { state: 'on', got: [1], made: [2] }, 'meadow.first': { state: 'done', got: [], made: [] } }, track: 'q.a', guide: { state: 'on', step: 'g.a', got: 1 }, foes: { fox: 3, 'isle-001': 1 }, research: { 'isle-001': true }, findings: { 'isle-001': 1 } };
const efull = { v: 1, notes: Object.fromEntries(E.IDS.map(id => { const t = E.TABLE[id]; return [id, { zone: t.zone, kind: t.kind, how: t.how, got: true, seen: id === E.E ? ['fox'] : id === E.W ? [...E.MARKS] : [] }]; })), solved: true };
const M = N * 50; let hurt = 0, lost = 0;
const tryIt = (name: string, f: () => any) => { try { const r = f(); if (hasNaN(r)) bad(name + ': 숫자가 아닌 값이 남음', r); return r; } catch (e: any) { bad(name + ': 예외', e.stack.split('\n').slice(0, 3).join(' | ')); } };
for (let i = 0; i < M; i++) {
  const s = wreck(pick(pool), 1 + Math.floor(rnd() * 3)), txt = JSON.stringify(s), r = tryIt('공방 load', () => W.load(txt));
  hurt++; if (!r) lost++; else { tryIt('공방 clean 두 번', () => { const a = JSON.stringify(r), b = JSON.stringify(W.load(a)); if (a !== b) bad('공방 clean: 두 번 읽으면 달라짐', a.slice(0, 300) + ' // ' + b.slice(0, 300)); }); tryIt('공방 compile', () => { for (const q of r.spells) W.compile(q); W.toCode(r); }); }
  const g = JSON.parse(JSON.stringify(wreck(pick(pool).growth, 1 + Math.floor(rnd() * 2)))), rg = tryIt('성장 clean', () => R.clean(g)); if (rg) tryIt('성장 쓰기', () => { R.stats(rg); R.available(rg); R.refresh(rg); return R.level(rg); });
  const j = JSON.parse(JSON.stringify(wreck(jfull, 2))), rj = tryIt('여정 clean', () => J.clean(j)); if (rj) tryIt('여정 코드', () => J.unpack(JSON.parse(JSON.stringify(wreck(J.pack(rj, [1, 2, 3])))), [1, 2, 3]));
  const e = JSON.parse(JSON.stringify(wreck(efull, 2))), re = tryIt('연구일지 clean', () => E.clean(e)); if (re) tryIt('연구일지 코드', () => E.unpack([, , , , , JSON.parse(JSON.stringify(wreck(E.pack(re))))]));
  tryIt('세계 clean', () => World.clean(JSON.parse(JSON.stringify(wreck({ v: 1, seen: ['0,0', '1,1'], forestSeen: ['2,2'] }, 2)))));
  tryIt('설정 unpack', () => { const b = S.open(null, rnd() < .5); S.unpack(b, JSON.parse(JSON.stringify(wreck(S.pack(b), 2)))); return b.values; });
}
console.log(`② 망가진 저장 ${M}번씩 7종. 공방이 통째로 거절된 비율 ${(lost / hurt * 100).toFixed(1)}%`);
console.log(Object.keys(tally).length ? tally : '문제 없음'); for (const k in sample) console.log('\n[' + k + '] ' + sample[k]);
