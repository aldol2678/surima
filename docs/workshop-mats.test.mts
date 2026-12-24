/* 재료 넷(B3: 뿔, 홀씨주머니, 거인이끼, 숯)과 비법 셋의 규칙: node docs/workshop-mats.test.mts
 * 화면에서 실제로 일어나는지는 docs/workshop-mats.e2e.mts. 옛 재료 넷의 수치가 그대로인지는 docs/workshop-parts.test.mts */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), W = require('../workshop-rules.js');
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const NEW = ['horn', 'spore', 'moss', 'char'];
const rich = (k = 60) => { const s = W.fresh(); for (const m of W.MATS) s.mats[m] = k; return s; };
const cat = (path: string | null, end: string | null, heat: string | null = null) => ({ path, end, heat });

test('재료는 여덟: 처음 넷 뒤에 뿔, 홀씨주머니, 거인이끼, 숯. 새 재료는 처음에 0개이고 `?`다', () => {
  assert.deepEqual(W.MATS, ['stone', 'wood', 'tile', 'tooth', ...NEW]); assert.deepEqual(W.FIRST, ['stone', 'wood', 'tile', 'tooth']);
  const s = W.fresh(); for (const k of NEW) { assert.equal(s.mats[k], 0); assert.equal(W.CATS[k].since, 'b3'); assert.ok(W.CATS[k].pathHint && W.CATS[k].endHint && W.CATS[k].cost, k); assert.ok(!W.knows(s, k, 'path') && !W.knows(s, k, 'end')); }
  for (const f of Object.keys(W.FORMS)) for (const k of NEW) assert.ok(W.describe(W.recipe('fire', f, k)) !== W.describe(W.recipe('fire', f)), f + '의 ' + k + ' 글');
});
test('길에 넣으면: 뿔은 꿰뚫고 폭이 0.75배, 홀씨주머니는 8초 기다리고, 거인이끼는 1초 붙고, 숯은 자취를 남기고 피해가 0.8배', () => {
  for (const prop of ['fire', 'water', 'earth', 'lightning']) for (const form of Object.keys(W.FORMS)) {
    const base = W.compile(W.recipe(prop, form)), of = (m: string) => W.compile(W.recipe(prop, form, m));
    assert.equal(base.pierce, false); assert.equal(base.wait, 0); assert.equal(base.stick, 0); assert.equal(base.ember, null);
    const horn = of('horn'); assert.equal(horn.pierce, true); assert.ok(Math.abs(horn.radius[0] / base.radius[0] - 0.75) < 1e-9); assert.equal(horn.damage, base.damage);
    assert.equal(of('spore').wait, 8); assert.equal(of('spore').damage, base.damage); assert.equal(of('moss').stick, 1); assert.equal(of('moss').damage, base.damage);
    const char = of('char'); assert.ok(Math.abs(char.damage / base.damage - 0.8) < 1e-9); assert.ok(char.ember.max === 5 && char.ember.gap > 2 && char.ember.life > 0 && char.ember.dps > 0);
    for (const m of NEW) { assert.ok(of(m).mana > base.mana && of(m).mana <= Math.ceil(base.mana * 1.15) + 1, '촉매 하나마다 마력 +15% (올림)'); assert.ok(W.describe(W.recipe(prop, form, m)).length > 10); }
  }
});
test('끝에 넣으면 길의 일은 하지 않는다. 길과 끝에 같은 재료를 넣을 수 있다', () => {
  for (const m of NEW) { const p = W.compile(W.recipe('fire', 'bolt', null, m)); assert.equal(p.pierce, false); assert.equal(p.wait, 0); assert.equal(p.stick, 0); assert.equal(p.ember, null); assert.ok(W.END[m]); assert.ok(W.valid(W.recipe('fire', 'bolt', m, m))); }
  assert.equal(W.END.horn.push, 13); assert.ok(W.END.spore.slow === 0.7 && W.END.spore.life >= 3); assert.ok(W.END.moss.slow <= 0.05 && W.END.moss.life === 1.2); assert.ok(W.END.char.damage === 0.3 && W.END.char.delay === 0.9);
});
test('값: 새 재료는 한 자리에 4개(옛 재료는 6개). 다른 재료로 대신 낼 수 없다', () => {
  for (const m of NEW) { assert.equal(W.costOf(m), 4); assert.deepEqual(W.makeNeed(W.recipe('fire', 'bolt', m)), { [m]: 4 }); assert.deepEqual(W.makeNeed(W.recipe('fire', 'bolt', m, m)), { [m]: 8 }); }
  assert.equal(W.costOf('stone'), 6); assert.deepEqual(W.makeNeed(W.recipe('fire', 'bolt', 'horn', 'stone')), { horn: 4, stone: 6 });
  const s = W.fresh(); for (const k of W.FIRST) s.mats[k] = 60; assert.ok(!W.brew(s, cat('horn', null)).key, '뿔이 없는데 달여졌다'); assert.equal(s.mats.stone, 60);
  s.mats.horn = 4; const b = W.brew(s, cat('horn', null)); assert.equal(b.key, 'horn.-.mid'); assert.deepEqual(b.pay, { horn: 4 }); assert.equal(s.mats.horn, 0); assert.deepEqual(b.learned, [{ mat: 'horn', slot: 'path' }]); assert.ok(W.knows(s, 'horn', 'path') && !W.knows(s, 'horn', 'end'));
  assert.deepEqual(W.unbrew(s, b.key), { horn: 4 }); assert.equal(s.mats.horn, 4);
});
test('저장과 공유 코드: 새 재료의 개수와 새 재료가 든 마법이 그대로 돌아온다. 새 재료가 없으면 옛 코드와 글자가 같다', () => {
  const s = rich(); const q = W.make(s, W.recipe('water', 'whirl', 'moss', 'char'), '이끼 숯', true); assert.ok(q.spell, q.error); s.mats.spore = 7;
  const t = W.fromCode(W.toCode(s)); assert.deepEqual(t.mats, s.mats); const back = t.spells[t.spells.length - 1]; assert.deepEqual([back.path, back.end, back.name], ['moss', 'char', '이끼 숯']);
  const u = W.load(JSON.stringify(s)); assert.deepEqual(u.mats, s.mats); assert.deepEqual(u.spells, s.spells);
  const old = W.fresh(), bare = { v: old.v, mats: { stone: 3, wood: 4, tile: 5, tooth: 6 }, spells: old.spells, slots: old.slots, next: old.next }, o = W.load(JSON.stringify(bare));
  for (const k of NEW) { assert.equal(o.mats[k], 0); assert.ok(!W.knows(o, k, 'path')); } assert.equal(o.mats.tooth, 6); assert.equal(W.toCode(o), W.toCode(bare), '옛 저장을 열기만 했는데 코드가 달라졌다'); assert.ok(!W.toCode(o).includes('horn'));
});
test('비법은 여섯: 맷돌(이빨 · 석재 · 약한 불), 흩뿌리기(기와 · 목재 · 약한 불), 세 갈래(목재 · 기와 · 센 불)가 늘었다. 모든 속성과 형태에서 나온다', () => {
  assert.deepEqual(Object.keys(W.SECRETS), ['chimney', 'foxes', 'skip', 'mill', 'scatter', 'trident']);
  assert.equal(W.secretOf(cat('tooth', 'stone', 'low')).id, 'mill'); assert.equal(W.secretOf(cat('tile', 'wood', 'low')).id, 'scatter'); assert.equal(W.secretOf(cat('wood', 'tile', 'high')).id, 'trident'); assert.equal(W.secretOf(cat('wood', 'tile', 'low')), null); assert.equal(W.secretOf(cat('wood', 'tile')), null);
  for (const k of ['mill', 'scatter', 'trident']) { const S = W.SECRETS[k]; assert.ok(S.name && S.does && S.weak && S.tell); assert.ok(S.heat === 'low' || S.heat === 'high', '보통 불로는 비법이 나오지 않는다: 이미 만든 마법이 바뀌지 않는다');
    for (const prop of Object.keys(W.PROPS)) for (const form of Object.keys(W.FORMS)) { const p = W.compile(W.recipe(prop, form, S.path, S.end, null, '', S.heat)); assert.equal(p.secret, k); assert.equal(p.shots.length, S.shots.length); assert.ok(p.shots.every((x: number) => x > 0)); } }
  const sum = (k: string) => W.SECRETS[k].shots.reduce((a: number, b: number) => a + b, 0); assert.ok(Math.abs(sum('mill') - 1) < 1e-9 && Math.abs(sum('scatter') - 1) < 1e-9); assert.ok(Math.abs(sum('trident') - 1) <= 0.1, '비법의 몫은 보통 것의 합과 10% 안에서 같다 (docs/workshop-two.test.mts)');
  const s = rich(), b = W.brew(s, cat('tooth', 'stone', 'low')); assert.equal(b.secret, 'mill'); assert.equal(W.catName(b.cat), '맷돌'); const near = W.brew(s, cat('tooth', 'stone')); assert.equal(near.hint.secret, 'mill'); assert.equal(near.hint.off, 'heat');
});
console.log(`\n${n}개 모두 확인`);
