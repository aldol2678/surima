'use strict';
/* 공방 규칙(workshop-rules.js) 단위 시험. 브라우저 없이: node docs/workshop.test.js */
const assert = require('node:assert'), W = require('../workshop-rules.js'), R = require('../invasion-rules.js');
let n = 0;
const NEW0 = { horn: 0, spore: 0, moss: 0, char: 0 }; /* 새 재료(B3)는 처음에 0개다 */
const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
const rich = (k = 100) => { const s = W.fresh(); for (const m of W.MATS) s.mats[m] = k; return s; };
const total = (m) => Object.values(m).reduce((a, b) => a + b, 0);

test('조합은 11,745가지: 성질 29(새 속성까지) × 형태 5(벽까지) × 길 9 × 끝 9(재료 여덟), 모두 수치가 되고 설명이 있다. 벽, 새 속성, 새 재료를 빼면 전과 같은 700가지다', () => {
  const old4 = (r) => (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end));
  const all = W.all(); assert.equal(all.length, 11745); assert.equal(new Set(all.map(r => JSON.stringify(r))).size, 11745); assert.equal(all.filter(r => r.form !== 'wall' && !W.PROPS[r.prop].fx && W.PROPS[r.prop].look === r.prop && old4(r)).length, 700);
  for (const r of all) for (const f of [null, 'big', 'swift']) {
    const p = W.compile({ ...r, forge: f }), nums = [p.mana, p.cast, p.damage, p.struct, ...p.radius, ...p.structRadius];
    assert.ok(nums.every(x => Number.isFinite(x) && x > 0), JSON.stringify(p)); assert.ok(p.emits <= W.MAX_EMIT && p.mana < W.MANA.max); assert.ok(W.describe(r).length > 8);
  }
  assert.throws(() => W.compile({ prop: 'fire', form: 'constructor', path: null, end: null }));
});
test('같은 재료도 길과 끝에서 하는 일이 다르다. 설명도 다르다', () => {
  for (const k of W.MATS) {
    const a = W.recipe('fire', 'bolt', k), b = W.recipe('fire', 'bolt', null, k), strip = (r) => { const p = W.compile(r); delete p.recipe; return JSON.stringify(p); };
    assert.notEqual(strip(a), strip(b)); assert.notEqual(W.describe(a), W.describe(b));
  }
});
test('섞기: 불+물=증기, 불+바람=불바람, 불+흙=용암, 물+바람=구름. 식이 없는 바람+흙은 겹치고 앞의 것이 몸이다. 셋은 못 섞는다', () => {
  assert.deepEqual([W.pickElement('fire', 'water').prop, W.pickElement('wind', 'fire').prop, W.pickElement('earth', 'fire').prop], ['steam', 'storm', 'lava']);
  assert.deepEqual(W.pickElement('water', 'wind'), { prop: 'cloud' }); assert.equal(W.pickElement('wind', 'earth').prop, 'wind-earth'); assert.equal(W.pickElement('earth', 'wind').prop, 'earth-wind'); assert.equal(W.PROPS['wind-earth'].look, 'wind'); assert.equal(W.pickElement('steam', 'wind').no, null);
  assert.equal(W.pickElement('steam', 'fire').prop, 'water'); assert.equal(W.pickElement('fire', 'fire').prop, 'fire'); assert.equal(W.pickElement('steam', 'earth').prop, 'earth');
});
test('벼리기: 적에게만 +10%, 건물에는 그대로. 되돌리면 재료를 모두 돌려받는다', () => {
  const r = W.recipe('earth', 'bolt'), a = W.compile(r), b = W.compile({ ...r, forge: 'big' });
  assert.ok(Math.abs(b.damage / a.damage - 1.1) < 1e-9); assert.equal(b.struct, a.struct); assert.deepEqual(b.structRadius, a.structRadius); assert.ok(b.radius[1] > a.radius[1] && b.cast > a.cast);
  const s = rich(), before = { ...s.mats }; assert.ok(!W.forge(s, 1, 'swift').error); assert.equal(total(before) - total(s.mats), 10);
  assert.ok(W.forge(s, 1, 'big').error); assert.ok(W.unforge(s, 1)); assert.deepEqual(s.mats, before); assert.equal(W.find(s, 1).forge, null);
  const poor = rich(1); assert.ok(W.forge(poor, 1, 'big').error); assert.equal(poor.mats.stone, 1); /* 재료 여덟 × 1 = 8개로는 10개를 못 낸다 */
});
// 넷째 값 true: 달여 본 적이 없는 촉매도 그 자리에서 달여 끼운다 (예전 화면이 이렇게 만든다). 두 공방의 규칙은 docs/workshop-two.test.mts가 본다
test('만들기: 재료 한 자리에 6. 모자라면 석재·목재·기와끼리 2개로 1개를 채우고, 그래도 모자라면 아무것도 쓰지 않는다', () => {
  const s = W.fresh(), r = W.recipe('steam', 'erupt', 'stone', 'wood');
  const q = W.make(s, r, '  굴뚝\n불  ', true); assert.equal(q.spell.name, '굴뚝 불'); assert.deepEqual(s.mats, { ...W.fresh().mats, stone: 0, wood: 0 });
  assert.ok(W.make(s, r, '', true).error); const m = JSON.stringify(s.mats); assert.ok(W.make(s, W.recipe('fire', 'bolt', 'stone', 'stone'), '', true).error); assert.equal(JSON.stringify(s.mats), m);
  const t = W.fresh(); assert.ok(W.make(t, W.recipe('fire', 'bolt', 'tile', 'tile'), '', true).spell); assert.deepEqual(t.mats, { ...NEW0, stone: 0, wood: 0, tile: 0, tooth: 6 }); // 기와 6 + 부족 6 × 2는 석재와 목재로. 이빨은 건드리지 않는다
  const u = W.fresh(); u.mats = { ...NEW0, stone: 40, wood: 40, tile: 40, tooth: 5 }; const e = W.make(u, W.recipe('fire', 'bolt', 'tooth'), '', true); assert.ok(/이빨/.test(e.error), '이빨은 다른 재료로 대신 낼 수 없다'); assert.equal(u.mats.stone, 40);
  assert.ok(W.make(W.fresh(), W.recipe('wind', 'whirl')).spell, '촉매가 없으면 공짜');
});
test('보관은 12개까지, 이름은 10글자까지. 지우면 벼린 재료 전부와 촉매 절반', () => {
  const s = rich(); while (s.spells.length < W.KEEP) assert.ok(W.make(s, W.recipe('fire', 'bolt', 'tooth'), '', true).spell);
  assert.ok(W.make(s, W.recipe('fire', 'bolt')).error); assert.equal(Array.from(W.cleanName('가나다라마바사아자차카타')).length, 10);
  const id = s.spells[5].id; W.forge(s, id, 'big'); const was = total(s.mats); W.drain(s, id); assert.equal(total(s.mats) - was, 13); assert.equal(s.spells.length, 11);
});
test('칸: 이미 끼운 마법을 다른 칸에 끼우면 둘을 맞바꾼다', () => {
  const s = W.fresh(); assert.deepEqual(s.slots, [1, 2, 3, 4]); W.equip(s, 0, 3); assert.deepEqual(s.slots, [3, 2, 1, 4]);
  const q = W.make(s, W.recipe('lava', 'blade')).spell; assert.ok(!s.slots.includes(q.id)); W.equip(s, 1, q.id); assert.deepEqual(s.slots, [3, q.id, 1, 4]); assert.equal(W.equip(s, 0, 999), false);
});
test('저장과 코드: 그대로 되살아난다. 망가진 것은 받지 않는다', () => {
  const s = rich(30); W.make(s, W.recipe('storm', 'whirl', 'tile', 'tooth'), '긴 날 "<b>', true); W.forge(s, 5, 'swift'); W.equip(s, 2, 5);
  assert.deepEqual(W.load(JSON.stringify(s)), s);
  const code = W.toCode(s), t = W.fromCode(' ' + code.slice(0, 40) + '\n' + code.slice(40)); assert.ok(/^[\w.-]+$/.test(code));
  assert.deepEqual([t.mats, t.slots, t.spells.map(q => ({ ...q }))], [s.mats, s.slots, s.spells.map(q => ({ ...q }))]);
  for (let i = 4; i < code.length; i += 7) { const c = code[i] === 'A' ? 'B' : 'A'; assert.equal(W.fromCode(code.slice(0, i) + c + code.slice(i + 1)), null); assert.equal(W.fromCode(code.slice(0, i) + code.slice(i + 1)), null); }
  for (const bad of ['', 'WS1..', 'null', '{}', '[]', '{"v":2}', 'WS1.AAAA.' + 'x']) { assert.equal(W.load(bad), null); assert.equal(W.fromCode(bad), null); }
});
test('저장본에 섞인 이상한 값은 버리고 나머지는 살린다', () => {
  const s = W.fresh(); s.spells.push({ id: 9, prop: 'fire', form: '__proto__' }, { id: 2, prop: 'fire', form: 'bolt' }, null); s.slots = [1, 1, 9, 'x']; s.mats.tile = -5; s.mats.wood = 1e99;
  const t = W.load(JSON.stringify(s)); assert.equal(t.spells.length, 4); assert.deepEqual(t.slots, [1, 0, 0, 0]); assert.deepEqual([t.mats.tile, t.mats.wood <= 9999], [0, true]);
});
test('모르는 부품이 든 마법은 버리지 않고 잠가 둔다. 저장과 코드를 거쳐도 남고, 부품을 아는 판에서는 제자리로 돌아온다', () => {
  const DATA = require('../src/workshop-parts.json'), more = JSON.parse(JSON.stringify(DATA));
  more.props.push({ ...DATA.props[0], id: 'spark', name: '번개', els: ['wind', 'earth'], css: '#ffe45c' }); more.materials.push({ ...DATA.materials[0], id: 'coal', name: '숯' });
  for (const f of more.forms) f.way.coal = f.way.stone;
  const N = W.withParts(more), s = N.fresh(); for (const k of N.MATS) s.mats[k] = 40; // 새 판: 번개 속성과 숯이 있다
  const a = N.make(s, N.recipe('spark', 'bolt', null, null), '번개탄', true).spell, b = N.make(s, N.recipe('fire', 'blade', 'coal', null), '숯불칼', true).spell, c = N.make(s, N.recipe('water', 'whirl', 'tooth', null), '', true).spell;
  N.forge(s, b.id, 'big'); N.equip(s, 1, a.id); N.equip(s, 3, c.id);
  // 옛 판(지금 표)이 읽는다: 셋 중 둘이 잠기고, 아는 것은 그대로다
  const old = W.load(JSON.stringify(s)); assert.equal(old.spells.length, 5); assert.deepEqual(W.lockedOf(old).map(q => [q.id, q.name, q.slot]), [[a.id, '번개탄', 1], [b.id, '숯불칼', -1]]);
  assert.deepEqual(old.slots, [1, 0, 3, c.id]); assert.deepEqual(W.unknownOf(old.locked[0]), ['spark']); assert.deepEqual(W.unknownOf(old.locked[1]), ['coal']); assert.equal(old.next, s.next);
  assert.equal(old.locked[1].forge, 'big'); assert.equal(Object.values(old.locked[1].paid).reduce((x, y) => x + y, 0), 10);
  for (const q of old.spells) W.compile(q); // 남은 것은 모두 쏠 수 있다
  // 옛 판에서 놀고 저장해도 잠긴 것은 남는다: 만들고, 끼우고, 지우고, 다시 읽는다
  const made = W.make(old, W.recipe('earth', 'erupt')).spell; assert.ok(made.id >= s.next, '잠긴 마법과 번호가 겹치지 않는다'); W.equip(old, 0, made.id); W.unequip(old, 1); W.drain(old, 2); assert.deepEqual(old.slots, [made.id, 0, 3, c.id]); // 새로 만든 것은 빈 칸(둘째)에 들어갔다가 첫째로 옮겼다
  const again = W.load(JSON.stringify(W.load(JSON.stringify(old)))); assert.deepEqual(again, old); assert.equal(W.lockedOf(again).length, 2);
  // 코드로 옮겨도 남는다
  const moved = W.fromCode(W.toCode(old)); assert.deepEqual(W.lockedOf(moved).map(q => [q.prop, q.form, q.path, q.forge, q.name, q.slot]), [['spark', 'bolt', null, null, '번개탄', 1], ['fire', 'blade', 'coal', 'big', '숯불칼', -1]]);
  assert.equal(moved.spells.length, old.spells.length);
  // 새 판이 다시 읽으면 풀린다. 끼워 두었던 1번 칸(둘째)이 비어 있었으므로 제자리로 돌아간다
  const home = N.load(JSON.stringify(old)); assert.equal(N.lockedOf(home).length, 0); assert.ok(!('locked' in home)); assert.equal(home.spells.length, old.spells.length + 2);
  assert.equal(home.slots[1], a.id); assert.equal(N.find(home, b.id).forge, 'big'); assert.equal(N.compile(N.find(home, a.id)).prop, 'spark');
  const far = N.fromCode(W.toCode(old)); assert.equal(far.spells.filter(q => q.prop === 'spark' || q.path === 'coal').length, 2); assert.equal(N.find(far, far.slots[1]).name, '번개탄');
  // 그 칸에 다른 마법을 끼웠으면 그 마법이 남고, 풀린 마법은 내 마법에만 돌아온다
  W.equip(old, 1, 1); const taken = N.load(JSON.stringify(old)); assert.equal(taken.slots[1], 1); assert.ok(N.find(taken, a.id) && !taken.slots.includes(a.id));
  // 잠긴 것도 12개에 센다. 지우면 자리가 난다
  const full = W.load(JSON.stringify(old)); for (const k of W.MATS) full.mats[k] = 99; while (W.held(full) < W.KEEP) assert.ok(W.make(full, W.recipe('fire', 'bolt')).spell);
  assert.equal(full.spells.length, W.KEEP - 2); assert.ok(W.make(full, W.recipe('fire', 'bolt')).error); assert.equal(W.forget(full, 999), false); assert.ok(W.forget(full, a.id)); assert.ok(W.make(full, W.recipe('fire', 'bolt')).spell);
  assert.ok(W.forget(full, b.id)); assert.ok(!('locked' in full));
  // 부품 이름으로 볼 수 없는 값은 잠그지 않고 버린다. 잠긴 것이 없으면 저장도 코드도 예전과 같은 글자다
  const junk = W.fresh(); junk.spells.push({ id: 7, prop: 'fire', form: '__proto__' }, { id: 8, prop: 5, form: 'bolt' }, { id: 9, prop: 'x'.repeat(40), form: 'bolt' }, { id: 10, prop: 'fire', form: 'bolt', path: { a: 1 } });
  const t = W.load(JSON.stringify(junk)); assert.equal(t.spells.length, 4); assert.ok(!('locked' in t)); assert.ok(!/"x":/.test(JSON.stringify(W.toCode(t)))); assert.equal(W.toCode(t), W.toCode(W.fresh()));
});
test('재료: 떼 이빨 1, 들이받기 기와 3. 탑·바위에 깔리면 석재, 나무면 목재, 우리 집이면 종류가 바뀌지 않는다', () => {
  assert.deepEqual(W.drop('swarm', null), { tooth: 1 }); assert.deepEqual(W.drop('rammer', null), { tile: 3 });
  assert.deepEqual(W.drop('swarm', 'stone'), { stone: 1 }); assert.deepEqual(W.drop('rammer', 'wood'), { wood: 3 }); assert.deepEqual(W.drop('dummy', null), {});
  assert.deepEqual(W.salvage(0, 0), { stone: 0, wood: 0 }); assert.deepEqual(W.salvage(1, 8), { stone: 6, wood: 6 });
});
test('침략 규칙에 더한 것: 사격장은 끝나지 않고, 돌무더기는 적을 늦추고, 자유 모드 표는 그대로다', () => {
  assert.ok(!('crafted' in R.MODES.free) && !('drops' in R.MODES.free) && !('crafted' in R.MODES.invasion));
  const w = { goal: () => ({ x: 0, y: 1, z: 0, d: 99 }), strike() {}, integrity: () => 0, crush: (t) => t.map(() => 0) }, go = (slow) => {
    const r = R.createRun(1, { range: true }), f = r.place('swarm', 0, 40); if (slow) r.zones.push({ x: 0, z: 35, r: 50, slow, life: 1 });
    for (let i = 0; i < 60; i++) r.step(1 / 60, w); assert.equal(r.phase, 'range'); return 40 - f.z;
  };
  const a = go(0), b = go(0.4); assert.ok(b < a * 0.6 && b > a * 0.3, a + ' ' + b);
});
console.log(`\n${n}개 모두 확인`);
