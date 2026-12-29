/* node docs/chain.test.mts
   룬의 실제 trigger/reaction/pulse와 같은 틱의 사건을 따로 검증한다.
   브라우저에서만 보이는 수동 입력·피해 귀속·장비·저장 검사는 chain-field.e2e.cjs. */
import assert from 'node:assert/strict';
import C from '../src/chain-rules.ts';
import T from '../src/terrain-rules.ts';
import '../src/rune-rules.js';
Object.assign(globalThis, { ChainRules: C, TerrainRules: T });
await import('../src/chain-combat.js');
await import('../src/chain-trial.js');
const trial = globalThis['ChainTrial'];
function test(id: string, check: () => void) { check(); console.log('PASS', id); }
const origin = { x: 0, z: 0 }, aim = { x: 8, z: 0 };
type Config = ReturnType<typeof C.defaults>;
type Edge = Config['b'];
const edge = (slot: number, when: Edge['when'] = 'HIT'): Edge => ({ slot, when, delay: 12, aim: 'point', land: '' });
const link = (when: Edge['when'] = 'HIT'): Config => ({ ...C.defaults(), chain: true, b: edge(1, when) });
const full = (): Config => ({ ...link(), c: edge(2), d: edge(3, 'EMPTY') });
const slots = () => ['water', 'lightning', 'earth', 'ice'].map((prop, i) => ({
  id: i + 1, key: JSON.stringify([i + 1, prop, 'bolt', null, null, null]), runes: [7, 0, 4],
  e: [1, 4, 3, 5][i], mana: [17, 18, 20, 15][i], reason: ''
}));
function storage() {
  const data = new Map<string, string>();
  return {
    getItem: k => data.get(k) ?? null,
    setItem(k, v) { data.set(k, v); },
    removeItem(k) { data.delete(k); },
  };
}
function world(cfg = link(), { mana = 60, start = origin, point = aim, charge = 1, slot = 0 } = {}) {
  const log = [], auto = [], spells = slots();
  const q = C.create(e => log.push(e));
  const token = q.manual(cfg, spells, slot, start, point, charge);
  const live = { slots: spells, mana: mana - spells[slot].mana, shots: 0, origin: start,
    allowed: () => true, fire(a) { auto.push(a); live.mana -= a.cost; return true; } };
  function run(to: number) {
    while (q.tick < to) { q.due(live); q.finish(); }
  }
  function hit(p = point, info = {}, who = token) {
    q.event(who, 'HIT', p, { before: 1, after: 0, ...info });
  }
  return { q, auto, log, token, hit, run, spells, live };
}
function play(r, when: Edge['when'] = 'HIT', init = (_p, _s) => {}) {
  const p = trial.preset(1);
  p.config = link(when);
  p.slots[0] = trial.loan(1, 0, r);
  const s = trial.create(p);
  init(p, s);
  assert(s.fire());
  s.step(500);
  return s;
}
const events = (s, type, node?) => s.log.filter(e => e.type === type && (!node || e.token?.node === node));

test('A01–A03 A08 · 기존 네 칸, 직접 시전, 두 경로', () => {
  const db = storage(), store = C.store(db), s = slots(), before = JSON.stringify(s);
  assert.deepEqual(store.load(s).config, C.defaults());
  assert.equal(JSON.stringify(s), before);
  assert.equal(store.apply(link(), s, true), '');
  const restored = C.store(db).load(s);
  assert.deepEqual(restored.config, link());
  for (const slot of [0, 1, 2, 3]) {
    const w = world(restored.config, { slot });
    w.hit(); w.run(500); assert.equal(w.auto.length, slot === 0 ? 1 : 0);
  }
  assert.equal(store.apply(full(), s, true), '');
  for (const damage of [true, false]) {
    const w = world(C.store(db).load(s).config);
    if (damage) w.hit();
    w.run(13);
    if (damage) w.hit(aim, {}, w.auto[0].token);
    w.run(500);
    assert.deepEqual(w.auto.map(a => a.token.node), damage ? ['B', 'C'] : ['D']);
  }
});
test('A04–A07 A16 · 중복·잘못된 연결·자격·마을·지면 검사', () => {
  const db = storage(), store = C.store(db), s = slots();
  assert.equal(store.apply(full(), s, true), '');
  const raw = db.getItem(C.key);
  for (const cfg of [{ ...link(), b: edge(0) }, { ...full(), c: edge(0) }, { ...full(), b: null },
    { ...full(), c: { ...edge(2), d: edge(3, 'EMPTY') } }, { ...full(), b: edge(1, 'OPEN') },
    { ...link(), b: { ...edge(1, 'LAND'), land: '젖음' } },
    { ...link(), terrain: true, b: { ...edge(1, 'LAND'), land: '점화' } }]) {
    assert(store.apply(cfg, s, true));
  }
  for (const bad of [null, s[0], { ...s[1], runes: [] }, ...['마법서', '직업', '장비', '잠금'].map(reason => ({ ...s[1], reason }))]) {
    const attempt = slots(); attempt[1] = bad;
    assert.match(store.apply(link(), attempt, true), /칸|같은 주문/);
    assert.equal(C.create().manual(link(), attempt, 0, origin, aim, 1), null);
  }
  assert(store.apply(link(), s, false));
  assert(store.apply(link(), trial.preset(1).slots, true));
  assert.equal(db.getItem(C.key), raw);
  assert.deepEqual(store.load(s).config, full());
});
test('A09 A10 · 빈 지뢰 설치와 접촉 실패', () => {
  for (const [gate, count] of [[0, 1], [1, 0]]) {
    const a = play([7, gate, 3], 'OPEN', (_, s) => s.foes.length = 0);
    assert.equal(events(a, 'reserve').length, count);
    assert.equal(events(a, 'trigger', 'A').length, count);
    if (count) assert.equal(events(a, 'reserve')[0].tick, 0);
  }
});
test('A11–A13 · 무피해·마지막 HP·직접 피해 구별', () => {
  const a = play([7, 0, 4], 'HIT', (_, s) => s.slots[0].damage = 1e-16);
  assert.equal(events(a, 'reserve').length, 0);
  assert(events(a, 'pulse').every(e => e.before === e.after));
  const kill = play([7, 0, 4], 'HIT', (_, s) => s.foes[0].hp = 1);
  assert.equal(events(kill, 'pulse', 'A')[0].after, 0);
  assert.deepEqual(events(kill, 'reserve').map(e => e.aim), [aim]);
  const reaction = play([7, 0, 4], 'HIT', (_, s) => { s.foes[0].hp = 1; s.engine.mark(aim, 4); });
  assert(reaction.foes[0].dead);
  assert.equal(events(reaction, 'reaction').length, 1);
  assert.equal(events(reaction, 'reserve').length, 0);
});
test('A14 A15 A17 · 지면 없이 PAIR·OPEN·HIT, 같은 ID·무반응·생성 제외', () => {
  for (const [e, id, count] of [[4, 0, 1], [4, 1, 0], [1, 0, 0], [-1, 0, 0]]) {
    const a = play([7, 0, 4], 'PAIR', (_, s) => {
      s.foes.length = 0;
      if (e >= 0) s.engine.mark(aim, e, id);
    });
    assert.equal(events(a, 'reaction', 'A').length, count);
    for (const k of ['reserve', 'auto']) assert.equal(events(a, k).length, count);
    assert.equal(events(a, 'ground').length, 0);
  }
  for (const kind of ['OPEN', 'HIT'] as const) assert.equal(events(play([7, 0, 4], kind), 'auto').length, 1);
});
test('A18 A19 · 역순 피해를 갈래·거리·ID 순으로 선택', () => {
  const s = play([4, 0, 4], 'HIT', (_, s) => {
    const f = s.foes[0];
    s.foes.splice(0, 1, ...[.28, 0, -.28].map((a, i) => ({ ...f, id: i + 1, x: 8 * Math.cos(a), z: 8 * Math.sin(a) })));
  });
  const hits = events(s, 'pulse', 'A');
  assert.equal(new Set(hits.map(e => e.branch)).size, 3);
  assert.equal(hits[0].branch, 2);
  assert.deepEqual(events(s, 'reserve').map(e => e.aim), [{ x: s.foes[2].x, z: s.foes[2].z }]);
  const order = play([7, 0, 4], 'HIT', (_, s) => {
    const f = s.foes[0];
    s.foes.splice(0, 1, ...[2, 1, -1].map((z, i) => ({ ...f, id: [1, 9, 4][i], z })));
  });
  assert.deepEqual(events(order, 'reserve').map(e => e.aim), [{ x: 8, z: -1 }]);
});
test('A20 A21 · 반복 타격과 빈 지뢰', () => {
  for (const h of [2, 4]) {
    const s = play([7, 0, h], 'HIT', (_, s) => s.foes.push({ ...s.foes[0], id: 2 }));
    assert.equal(events(s, 'pulse', 'A').length, h === 2 ? 6 : 8);
    for (const k of ['reserve', 'auto', 'cast']) assert.equal(events(s, k, 'B').length, 1);
    assert.equal(s.mana, 60 - s.slots[0].mana - C.fee(s.slots[1].mana));
  }
  const p = trial.preset(2);
  p.slots[0] = trial.loan(1, 0, [7, 0, 3]);
  const s = trial.create(p);
  s.fire(); s.step(240);
  assert.equal(events(s, 'reserve').length, 0);
  s.step(); assert.equal(events(s, 'reserve', 'D')[0].tick, 240);
});
test('A22–A25 · 240틱의 마지막 적중, 241틱의 늦은 적중, 대안 위치, 조건 만료', () => {
  for (const t of [240, 241]) {
    const w = world(full());
    w.q.event(w.token, 'OPEN', { x: 3, z: 0 });
    w.run(t); w.hit(); w.run(700);
    assert.deepEqual(w.auto.map(a => [a.token.node, a.aim.x, a.cost]), t === 240 ? [['B', 8, 11]] : [['D', 3, 9]]);
    assert.equal(w.live.mana, t === 240 ? 32 : 34);
    assert.equal(w.q.pending, null);
  }
  const miss = play([4, 1, 4], 'EMPTY', (_, s) => s.foes.length = 0);
  assert.equal(events(miss, 'miss', 'A').length, 3);
  assert.deepEqual(events(miss, 'reserve').map(e => [e.tick, e.aim]), [[240, aim]]);
  assert.equal(events(play([7, 0, 4], 'EMPTY'), 'auto').length, 0);
});

test('B01 B02 · 지연 세 종류와 840틱 상한', () => {
  for (const delay of [12, 60, 180] as const) {
    const cfg = full();
    cfg.b.delay = cfg.c.delay = delay;
    const w = world(cfg);
    w.run(240); w.hit(); w.run(240 + delay + 240); w.hit(aim, {}, w.auto[0].token); w.run(841);
    assert.deepEqual(w.log.filter(e => e.type === 'auto').map(e => e.tick), [240 + delay, 480 + 2 * delay]);
    assert.equal(w.q.pending, null);
  }
});
test('B03–B06 · 경로별 마력, 부족, 올림 경계, 대안 재선택 방지', () => {
  assert.deepEqual(C.budget(full(), slots()), { min: 17, max: 40 });
  assert.deepEqual([C.fee(10), C.fee(10.01)], [6, 7]);
  for (const mana of [26, 39, 40]) {
    const w = world(full(), { mana });
    w.hit(); w.run(13);
    if (w.auto.length) w.hit(aim, {}, w.auto[0].token);
    w.run(500);
    assert.equal(w.live.mana, mana === 26 ? 9 : mana === 39 ? 11 : 0);
    assert.deepEqual(w.auto.map(a => a.token.node), mana === 26 ? [] : mana === 39 ? ['B'] : ['B', 'C']);
    if (mana === 39) assert.match(w.log.at(-1).reason, /1 부족/);
  }
});
test('B07 B08 B09 · 충전량 계승, 환급 및 기준 위력', () => {
  for (const charge of [.89, .9]) {
    const p = trial.preset(1);
    p.charge = charge; p.slots[1] = trial.loan(4, 1, [7, 6, 4]);
    const s = trial.create(p);
    s.fire(); s.step(500);
    assert.equal(events(s, 'trigger', 'B').length, Number(charge >= .9));
    assert.equal(events(s, 'refund').length, 0);
    assert.equal(s.mana, 31);
  }
  const p = trial.preset(1);
  p.config = full();
  p.slots[0] = trial.loan(1, 0, [4, 6, 4]);
  p.slots[1] = trial.loan(4, 1, [7, 6, 4]);
  p.slots[1].damage = p.slots[2].damage = 100;
  const s = trial.create(p);
  s.fire(); s.step(500);
  assert.deepEqual(events(s, 'refund').map(x => x.token.node), ['A']);
  assert.deepEqual(events(s, 'cast').slice(1).map(x => [x.token.node, x.body]), [['B', 65], ['C', 65]]);
});
test('B12 B13 · 수동 투사체를 보존하고 분열 세 자리 확보', () => {
  for (const count of [15, 16]) {
    const p = trial.preset(1);
    p.slots[1] = trial.loan(4, 1, [4, 0, 4]);
    const s = trial.create(p);
    s.fire(); s.step(12);
    for (let i = 0; i < count; i++) assert(s.engine.fire(origin, aim, [0, 2, 3], 1, 10, 1, {}));
    const manual = [...s.engine.shots];
    s.step();
    assert.equal(s.engine.shots.length, count === 15 ? 18 : 16);
    assert(manual.every((shot, i) => shot === s.engine.shots[i]));
    assert.equal(events(s, 'auto').length, Number(count === 15));
    assert.equal(s.mana, count === 15 ? 31 : 43);
  }
});
test('B14–B16 · 수동 성공·실패 우선순위와 과거 지뢰', () => {
  for (const success of [true, false]) {
    const p = trial.preset(1);
    const s = trial.create(p);
    s.fire(); s.step(12);
    if (!success) s.slots[2] = null;
    assert.equal(s.fire(2), success);
    s.step(500);
    assert.equal(events(s, 'auto').length, Number(!success));
    assert.equal(s.mana, success ? 43 - p.slots[2].mana : 31);
  }
  const p = trial.preset(2);
  p.slots[0] = trial.loan(1, 0, [7, 0, 3]);
  const s = trial.create(p);
  s.fire(); s.step(20); s.aim.x = 14; s.fire(); s.step();
  s.foes[0].z = 0;
  s.step(500);
  assert(events(s, 'pulse').some(e => e.token.run === 1 && e.before > e.after));
  assert.deepEqual(events(s, 'auto').map(e => [e.token.run, e.token.node]), [[2, 'D']]);
});
test('B17–B20 · 위치 고정, 현재 출발점, 앞으로, 허용 거리·금지 구역', () => {
  const cfg = link(); cfg.b.aim = 'ahead';
  const w = world(cfg), foe = { ...aim };
  w.hit(foe); foe.x = -10; w.live.origin = { x: 5, z: 0 }; w.run(15);
  assert.deepEqual([w.auto[0].aim.x, w.auto[0].origin.x], [12, 5]);
  for (const x of [.099, .1, 16, 16.001]) {
    const s = world();
    s.hit({ x, z: 0 }); s.run(15);
    assert.equal(s.auto.length, Number(x >= .1 && x <= 16));
  }
  for (const s of [world(), world(cfg, { start: aim })]) {
    if (s.token && s.live.origin === origin) s.live.allowed = () => false;
    s.hit(); s.run(15);
    assert.equal(s.live.mana, 43); assert.equal(s.log.at(-1).type, 'stop');
  }
});
test('B21 B22 · 정지, 초기화, 장착 변경, 등록 실패', () => {
  const a = world();
  a.hit(); a.run(4);
  const remaining = a.q.pending.due - a.q.tick;
  assert.equal(remaining, 8);
  a.run(13); assert.equal(a.auto.length, 1);
  for (const change of ['reset', 'cancel', 'slot', 'refuse']) {
    const s = world();
    s.hit(); s.run(4);
    if (change === 'reset') s.q.reset();
    if (change === 'cancel') s.q.cancel();
    if (change === 'slot') s.spells[0].runes[0] = 2;
    if (change === 'refuse') s.live.fire = () => false;
    s.run(300);
    assert.equal(s.live.mana, 43); assert.equal(s.q.pending, null); assert.equal(s.auto.length, 0);
  }
});

test('E05–E08 E10 · 독립 저장 키, 원문 보존, 스냅샷 검증과 재연결', () => {
  const db = storage(), store = C.store(db), active = { ...full(), terrain: true };
  db.setItem('surima:rune-loadout:v1', 'unchanged');
  db.setItem('wizard-sandbox:workshop:v1', 'unchanged');
  assert.equal(store.apply(active, slots(), true), '');
  const raw = db.getItem(C.key);
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ['config', 'slots', 'v']);
  for (const modify of [
    r => r.v++, r => r.config.b.slot = 0, r => r.config.a = .5, r => r.config.c.delay = 13,
    r => r.config.b.aim = 'random', r => r.config.c.when = 'test', r => r.config.d.when = 'HIT',
    r => r.config.terrain = 0, r => r.slots.push(null), r => r.slots[0].runes[2] = 6,
    r => r.slots[2].runes.pop(), r => r.slots[1] = r.slots[0], r => r.slots[0].e = 3,
    r => r.slots[2].key = '[3,"earth","???",null,null,null]', r => r.config.b.d = r.config.d
  ]) {
    const record = JSON.parse(raw);
    modify(record);
    const bad = JSON.stringify(record);
    db.setItem(C.key, bad);
    const reader = C.store(db), info = reader.load(slots());
    assert.deepEqual(info.config, C.defaults(), bad);
    assert(info.reason && reader.apply(active, slots(), true) && reader.reset());
    assert.equal(db.getItem(C.key), bad);
  }
  db.setItem(C.key, raw);
  const reader = C.store(db);
  const disconnected = slots(); disconnected[3].reason = '잠김';
  assert.deepEqual(reader.load(disconnected).config, { ...active, chain: false });
  assert(!reader.load(slots()).config.chain);
  assert.equal(reader.apply(active, slots(), true), '');
  const draft = reader.load(slots()).config;
  draft.b.delay = 180;
  assert.deepEqual(reader.load(slots()).config, active);
  assert.equal(reader.reset(), '');
  assert.equal(db.getItem(C.key), null);
  assert.equal(db.getItem('surima:rune-loadout:v1'), 'unchanged');
  assert.equal(db.getItem('wizard-sandbox:workshop:v1'), 'unchanged');
});
