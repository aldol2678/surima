/* 실험일지(M0)의 규칙과 저장, 내보내기 코드. 화면 없이 셈만 본다: node docs/evidence.test.mts */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import E from '../src/evidence-rules.ts';
import type { Beast, Here, Log } from '../src/evidence-rules.ts';
import J from '../src/journey-rules.ts';
import F from '../src/field-rules.ts';
import RouteRules from '../src/route-rules.ts';
import MinimapRules from '../src/minimap-rules.ts';
const require = createRequire(import.meta.url), W = require('../workshop-rules.js'), I = require('../invasion-rules.js'), read = (f: string) => JSON.parse(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')), TEXT = read('evidence.json');
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const box = (o: Record<string, string> = {}) => ({ o, getItem: (k: string) => k in o ? o[k] : null, setItem: (k: string, v: string) => { o[k] = v; } });
const here = (x: number, z: number, more: Partial<Here> = {}): Here => ({ me: { x, z }, open: true, zoneOf: F.zoneOf, foes: [], clear: () => true, ...more });
const B = E.BOARD, H = E.STONES.high, L = E.STONES.low, fox = (x = 5, z = 100, more = {}): Beast => ({ kind: 'fox', x, z, ...more }), copy = (s: Log) => JSON.stringify(s);
const read1 = (s: Log) => E.take(s, here(B.x, B.z + 1), { id: E.R, mark: '', foe: null }), watch = (s: Log, f = fox(), h = here(5, 92)) => E.take(s, { ...h, foes: [f] }, { id: E.E, mark: '', foe: f }), look = (s: Log, k: string, open = true) => E.take(s, here(E.STONES[k].x + 1, E.STONES[k].z, { open }), { id: E.W, mark: k, foe: null });
const full = () => { const s = E.fresh(); read1(s); watch(s); look(s, 'high'); look(s, 'low'); return s; }, RIGHT = { [E.R]: 'sky', [E.E]: 'life', [E.W]: 'land' };

test('데이터: id와 구역, 종류, 방법이 정해진 대로이고 글이 모두 있으며 글꼴에 담은 글자만 쓴다', () => {
  assert.deepEqual(E.IDS, ['exp.meadow.r', 'exp.meadow.e', 'exp.valley.w'], '한 번 붙인 id는 바꾸지 않는다'); assert.deepEqual(E.IDS.map(id => [E.TABLE[id].zone, E.TABLE[id].kind, E.TABLE[id].how].join()), ['meadow,R,read', 'meadow,E,watch', 'valley,W,compare']); assert.equal(new Set(E.IDS.map(id => E.TABLE[id].about)).size, 3);
  for (const id of E.IDS) assert.ok(TEXT.where[id] && TEXT.acts[id] && TEXT.hints[id] && TEXT.kinds[E.TABLE[id].kind] && TEXT.about3[E.TABLE[id].about]); for (const k of [...E.BEASTS, ...E.MARKS, E.R, E.W]) assert.ok(TEXT.found[k] && TEXT.found[k].length <= 32, k); for (const k of E.BEASTS) assert.ok(k in F.KINDS);
  const D = new TextDecoder('euc-kr'), ok = new Set('·‘’'); for (let a = 0xb0; a < 0xc9; a++) for (let b = 0xa1; b < 0xff; b++) ok.add(D.decode(new Uint8Array([a, b]))); for (const c of JSON.stringify(TEXT)) if (c > '~') assert.ok(ok.has(c), '글꼴에 없는 글자 ' + c);
  const { about, ...shown } = TEXT; assert.ok(!/대륙|마탑|고립/.test(JSON.stringify(shown)), '아직 정하지 않은 이야기를 적지 않는다: ' + about.length);
});
test('자리: 걸어서 닿고, 적이 가장 멀리 배회해도 알아채는 거리의 밖이며, 부서지는 물건과 떨어져 있다', () => {
  F.unlock(true); const run = I.createRun(7, { range: true }), field = F.createField(); field.fill(run); const grid = RouteRules.survey({ ...F, AREA: MinimapRules.WORLD } as any);
  for (const [name, s, zone] of [['기록판', B, 'meadow'], ['높은 물때', H, 'valley'], ['낮은 물때', L, 'valley']] as const) {
    const far = Math.min(...run.foes.map((f: any) => Math.hypot(f.hx - s.x, f.hz - s.z) - 4.5 - (F.KINDS as any)[f.kind].sight)); assert.ok(far > 0, name + ' 알아채는 거리까지 ' + far.toFixed(1)); assert.equal(F.zoneOf(s.z).id, zone); assert.ok(F.edge(s.x, s.z) < -1.2, name + ' 물가 안'); assert.ok(F.streamD(s.x, s.z) > 3.6, name + ' 마른 둑');
    for (const p of F.SPOTS) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > p.r + 0.5, name + ' ' + p.id); const flow = RouteRules.toward(grid, s.x, s.z), way = flow && RouteRules.path(flow, F.START.x, F.START.z); assert.ok(way && way.length < 620, name + ' 가는 길'); console.log(`      ${name}: 알아채는 거리까지 ${far.toFixed(1)} m, 마을에서 ${way!.length.toFixed(0)} m`);
  }
  F.unlock(false); assert.ok(Math.hypot(B.x - F.MARKS.ruin.x, B.z - F.MARKS.ruin.z) < 24, '망루 근처'); assert.ok(Math.hypot(H.x - L.x, H.z - L.z) > E.REACH * 2 - 0.1, '한자리에서 둘을 다 살피지 못한다'); for (const c of E.solids()) assert.ok(F.solids().list.some((o: number[]) => o.join() === c.join()), '부딪힌다');
});
test('기록: 가까이서 눌러야만 적힌다. 지나가거나 멀리서는 적히지 않고, 한 번만 적힌다', () => {
  const s = E.fresh(); assert.equal(E.offer(s, here(B.x, B.z + 1))?.id, E.R); assert.deepEqual(s, E.fresh(), '단추가 떠도 적히지 않는다'); assert.equal(E.offer(s, here(B.x, B.z + 3)), null); assert.equal(E.take(s, here(B.x, B.z + 3), { id: E.R, mark: '', foe: null }), 'far'); assert.deepEqual(s, E.fresh());
  assert.equal(read1(s), ''); assert.deepEqual(s.notes[E.R], { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }); const was = copy(s); assert.equal(read1(s), 'had'); assert.equal(copy(s), was); assert.equal(E.offer(s, here(B.x, B.z + 1))?.id, E.R, '다시 읽을 수는 있다');
});
test('관찰: 들녘의 살아 있는 세 종류를 가까이서 볼 때만. 죽은 적, 먼 적, 가린 적, 거인, 다른 구역은 거절한다', () => {
  const s = E.fresh(); assert.equal(watch(s, fox(5, 100, { dead: true })), 'dead'); assert.equal(watch(s, fox(5, 92 + E.NEAR + 0.1)), 'far'); assert.equal(watch(s, fox(), here(5, 92, { clear: () => false })), 'hidden'); assert.equal(watch(s, { kind: 'giant', x: 5, z: 95 }), 'kind'); assert.equal(watch(s, fox(8, 400), here(8, 395)), 'zone'); assert.equal(watch(s, fox(8, 299), here(8, 295)), 'zone', '적만 골짜기'); assert.equal(watch(s, fox(8, 295), here(8, 299)), 'zone', '나만 골짜기'); assert.deepEqual(s, E.fresh());
  for (const foes of [[fox(5, 100, { dead: true })], [{ kind: 'giant', x: 5, z: 95 }], [fox(5, 120)]]) assert.equal(E.offer(s, here(5, 92, { foes })), null); assert.equal(E.offer(s, here(8, 395, { foes: [fox(8, 400)] })), null);
  for (const k of E.BEASTS) { const t = E.fresh(); assert.equal(watch(t, { kind: k, x: 5, z: 100 }), ''); assert.deepEqual(t.notes[E.E], { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: [k] }); assert.equal(watch(t, { kind: 'horn', x: 5, z: 99 }), 'had'); assert.deepEqual(t.notes[E.E].seen, [k], '처음 본 것이 남는다'); assert.equal(E.offer(t, here(5, 92, { foes: [fox()] })), null, '다 본 뒤에는 단추가 뜨지 않는다'); }
  const pick = E.offer(s, here(5, 92, { foes: [fox(5, 101), { kind: 'horn', x: 5, z: 96 }, fox(5, 93, { dead: true })] })); assert.equal(pick?.foe?.kind, 'horn', '산 것 가운데 가장 가까운 것');
});
test('도감의 만남("!")과 처치 수는 관찰이 되지 않는다', () => {
  const j = J.fresh(), s = E.fresh(); J.meet(j, 'fox'); J.tell(j, { quests: [], steps: [] }, 'kill', 'horn', 9); assert.deepEqual(s, E.fresh()); const st = box({ [J.KEY]: JSON.stringify(j) }), o = E.open(st); assert.deepEqual(o.save, E.fresh()); assert.deepEqual(Object.keys(st.o), [J.KEY], '옛 저장에서 짐작해 채우지 않고, 여는 것만으로는 적지 않는다'); assert.ok(!o.broken);
});
test('흔적: 골짜기가 잠겨 있으면 거절하고, 돌 둘을 다 보아야 적힌다. 어느 쪽이 먼저여도 된다', () => {
  for (const l of [['high', 'low'], ['low', 'high']]) { const s = E.fresh(); assert.equal(look(s, l[0], false), 'shut'); assert.deepEqual(s, E.fresh()); assert.equal(E.offer(s, here(H.x + 1, H.z, { open: false }))?.id, E.W, '까닭을 들으려고 단추는 뜬다'); assert.equal(look(s, l[0]), ''); assert.ok(!E.has(s, E.W)); assert.equal(look(s, l[0]), 'had'); assert.equal(look(s, l[1]), ''); assert.deepEqual(s.notes[E.W], { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] }); assert.equal(look(s, l[0]), 'had'); }
  const s = E.fresh(); assert.equal(E.take(s, here(H.x, H.z - 4), { id: E.W, mark: 'high', foe: null }), 'far'); assert.equal(E.take(s, here(H.x, H.z), { id: E.W, mark: 'none', foe: null }), 'kind'); assert.equal(E.take(s, here(B.x, B.z), { id: E.W, mark: 'high', foe: null }), 'zone');
});
test('모으는 차례는 상관없고, 맞춰 보기는 마을에서 셋을 다 모은 뒤에만. 틀려도 아무것도 잃지 않는다', () => {
  const acts = [(s: Log) => read1(s), (s: Log) => watch(s), (s: Log) => { look(s, 'low'); look(s, 'high'); }]; const want = full();
  for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const s = E.fresh(); o.forEach((i, k) => { assert.equal(E.count(s), k); assert.equal(E.check(s, true, RIGHT).why, 'lack'); acts[i](s); }); assert.ok(E.all(s)); assert.deepEqual(s, want); }
  const s = full(), was = copy(s); assert.equal(E.check(s, false, RIGHT).why, 'home'); assert.equal(E.check(s, true, {}).why, 'pick'); assert.deepEqual(E.check(s, true, { ...RIGHT, [E.E]: 'sky' }), { ok: false, why: 'wrong', id: E.E }); assert.equal(copy(s), was); assert.ok(E.check(s, true, RIGHT).ok && s.solved);
});
test('저장: 따로 두고, 그대로 다시 읽히며, 모르는 id는 남기고 어긋난 것은 버린다', () => {
  const st = box({ [J.KEY]: 'x' }), a = E.open(st); a.save = full(); a.save.solved = true; a.save.notes['exp.forest.r'] = { zone: 'forest', kind: 'R', how: 'read', got: true, seen: [] }; assert.ok(E.keep(a, st)); assert.deepEqual(E.open(st).save, a.save); assert.equal(st.o[J.KEY], 'x'); assert.deepEqual(Object.keys(st.o).sort(), [E.KEY, J.KEY].sort());
  const half = E.fresh(); look(half, 'low'); assert.deepEqual(E.parse(copy(half)), half, '하나만 본 것도 남는다');
  const N = (o: object) => E.clean({ v: 1, notes: o, solved: true }) as Log, ok = { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }; for (const bad of [{ ...ok, zone: 'valley' }, { ...ok, kind: 'R' }, { ...ok, how: 'read' }, { ...ok, seen: [] }, { ...ok, seen: ['giant'] }, { ...ok, got: false }, null, 3]) assert.deepEqual(N({ [E.E]: bad }), E.fresh(), JSON.stringify(bad));
  assert.ok(!E.has(N({ [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high'] } }), E.W), '하나만 보고 모았다고 적힌 것'); assert.deepEqual(N({ 'q.hunt.fox': ok, __proto__x: ok }), E.fresh());
});
test('깨진 저장은 지우지 않고 옆에 남긴다. 옮길 자리가 없으면 덮어쓰지 않고, 자리가 나면 이어서 저장한다', () => {
  for (const bad of ['{', 'null', '[]', '{"v":2,"notes":{}}', '{"v":1}']) { const st = box({ [E.KEY]: bad }), o = E.open(st); assert.ok(o.broken && !o.locked); assert.deepEqual(o.save, E.fresh()); E.keep(o, st); assert.equal(st.o[E.KEY + ':broken'], bad); st.o[E.KEY] = bad + ' '; E.keep(E.open(st), st); assert.equal(st.o[E.KEY + ':broken2'], bad + ' '); }
  let room = false; const tight = { o: { [E.KEY]: '{' } as Record<string, string>, getItem: (k: string) => tight.o[k] ?? null, setItem: (k: string, v: string) => { if (!room) throw new Error('quota'); tight.o[k] = v; } }, q = E.open(tight); q.save = full(); assert.ok(q.locked && !E.keep(q, tight)); assert.deepEqual(tight.o, { [E.KEY]: '{' }); room = true; assert.ok(E.keep(q, tight) && !q.locked); assert.deepEqual(E.open(tight).save, q.save);
  assert.ok(!E.keep(E.open(null), null)); const shut = { getItem: () => { throw new Error('막힘'); }, setItem: () => { throw new Error('막힘'); } }; assert.ok(!E.open(shut).ok);
});
test('내보내기 코드: 여섯째 칸에 담겨 옛 게임도 새 코드를 읽고, 옛 코드에는 연구일지가 없다고 안다', () => {
  const s = W.fresh(), j = J.fresh(); J.meet(j, 'fox'); J.accept(j, read('quests.json').quests[0]); const old = J.pack(j, []) as unknown[], log = full(); log.solved = true; const code = W.toCode(s, [...old, E.pack(log)]), more = W.moreOf(code);
  assert.deepEqual(E.unpack(more), log); assert.deepEqual(J.unpack(more, []), J.unpack(old, []), '여정은 그대로 읽힌다'); assert.deepEqual(W.fromCode(code).mats, s.mats); assert.equal(old.length, E.SLOT);
  assert.equal(E.unpack(W.moreOf(W.toCode(s, old))), null, '옛 코드'); assert.equal(E.unpack(W.moreOf(W.toCode(s))), null); assert.deepEqual(E.unpack([...old, E.pack(E.fresh())]), E.fresh(), '빈 연구일지는 옛 코드와 다르다'); for (const bad of [0, 'x', [], [2, []], [1, {}]]) assert.equal(E.unpack([...old, bad]), null);
  const lie = E.unpack([...old, [1, [[E.E, 'valley', 'E', 'watch', 1, ['fox']], [E.R, 'meadow', 'R', 'read', 1, []]], 1]]) as Log; assert.deepEqual([Object.keys(lie.notes), lie.solved], [[E.R], false]);
});
console.log('모두 확인 ' + n + '가지');
