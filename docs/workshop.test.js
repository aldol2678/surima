'use strict';
/* 공방 규칙(workshop-rules.js) 단위 시험. 브라우저 없이: node docs/workshop.test.js */
const assert = require('node:assert'), W = require('../workshop-rules.js'), R = require('../invasion-rules.js');
let n = 0;
const test = (name, f) => { f(); n++; console.log('확인  ' + name); };
const rich = (k = 100) => { const s = W.fresh(); for (const m of W.MATS) s.mats[m] = k; return s; };
const total = (m) => Object.values(m).reduce((a, b) => a + b, 0);

test('조합은 700가지: 성질 7 × 형태 4 × 길 5 × 끝 5, 모두 수치가 되고 설명이 있다', () => {
  const all = W.all(); assert.equal(all.length, 700); assert.equal(new Set(all.map(r => JSON.stringify(r))).size, 700);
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
test('섞기: 불+물=증기, 불+바람=불바람, 불+흙=용암. 없는 섞기는 새로 누른 것만 남긴다', () => {
  assert.deepEqual([W.pickElement('fire', 'water').prop, W.pickElement('wind', 'fire').prop, W.pickElement('earth', 'fire').prop], ['steam', 'storm', 'lava']);
  assert.deepEqual(W.pickElement('water', 'wind'), { prop: 'wind', no: '물+바람' });
  assert.equal(W.pickElement('steam', 'fire').prop, 'water'); assert.equal(W.pickElement('fire', 'fire').prop, 'fire'); assert.equal(W.pickElement('steam', 'earth').prop, 'earth');
});
test('벼리기: 적에게만 +10%, 건물에는 그대로. 되돌리면 재료를 모두 돌려받는다', () => {
  const r = W.recipe('earth', 'bolt'), a = W.compile(r), b = W.compile({ ...r, forge: 'big' });
  assert.ok(Math.abs(b.damage / a.damage - 1.1) < 1e-9); assert.equal(b.struct, a.struct); assert.deepEqual(b.structRadius, a.structRadius); assert.ok(b.radius[1] > a.radius[1] && b.cast > a.cast);
  const s = rich(), before = { ...s.mats }; assert.ok(!W.forge(s, 1, 'swift').error); assert.equal(total(before) - total(s.mats), 10);
  assert.ok(W.forge(s, 1, 'big').error); assert.ok(W.unforge(s, 1)); assert.deepEqual(s.mats, before); assert.equal(W.find(s, 1).forge, null);
  const poor = rich(2); assert.ok(W.forge(poor, 1, 'big').error); assert.equal(poor.mats.stone, 2);
});
test('만들기: 촉매 한 자리에 6. 모자라면 다른 재료 2개로 1개를 채우고, 그래도 모자라면 아무것도 쓰지 않는다', () => {
  const s = W.fresh(), r = W.recipe('steam', 'erupt', 'stone', 'wood');
  const q = W.make(s, r, '  굴뚝\n불  '); assert.equal(q.spell.name, '굴뚝 불'); assert.deepEqual(s.mats, { stone: 0, wood: 0, tile: 6, tooth: 6 });
  assert.ok(W.make(s, r).error); const m = JSON.stringify(s.mats); assert.ok(W.make(s, W.recipe('fire', 'bolt', 'stone', 'stone')).error); assert.equal(JSON.stringify(s.mats), m);
  const t = W.fresh(); assert.ok(W.make(t, W.recipe('fire', 'bolt', 'tile', 'tile')).spell); assert.equal(t.mats.tile, 0); assert.equal(total(t.mats), 6); // 6 + 부족 6 × 2
  assert.ok(W.make(W.fresh(), W.recipe('wind', 'whirl')).spell, '촉매가 없으면 공짜');
});
test('보관은 12개까지, 이름은 10글자까지. 지우면 벼린 재료 전부와 촉매 절반', () => {
  const s = rich(); while (s.spells.length < W.KEEP) assert.ok(W.make(s, W.recipe('fire', 'bolt', 'tooth')).spell);
  assert.ok(W.make(s, W.recipe('fire', 'bolt')).error); assert.equal(Array.from(W.cleanName('가나다라마바사아자차카타')).length, 10);
  const id = s.spells[5].id; W.forge(s, id, 'big'); const was = total(s.mats); W.drain(s, id); assert.equal(total(s.mats) - was, 13); assert.equal(s.spells.length, 11);
});
test('칸: 이미 끼운 마법을 다른 칸에 끼우면 둘을 맞바꾼다', () => {
  const s = W.fresh(); assert.deepEqual(s.slots, [1, 2, 3, 4]); W.equip(s, 0, 3); assert.deepEqual(s.slots, [3, 2, 1, 4]);
  const q = W.make(s, W.recipe('lava', 'blade')).spell; assert.ok(!s.slots.includes(q.id)); W.equip(s, 1, q.id); assert.deepEqual(s.slots, [3, q.id, 1, 4]); assert.equal(W.equip(s, 0, 999), false);
});
test('저장과 코드: 그대로 되살아난다. 망가진 것은 받지 않는다', () => {
  const s = rich(30); W.make(s, W.recipe('storm', 'whirl', 'tile', 'tooth'), '긴 날 "<b>'); W.forge(s, 5, 'swift'); W.equip(s, 2, 5);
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
