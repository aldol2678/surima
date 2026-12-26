/* 두 공방의 규칙(B1, B2): 촉매를 달이고, 마법에 끼우고, 알아낸다. 브라우저 없이: node docs/workshop-two.test.mts
   설계는 PR #4의 docs/PLAN_BREW.md, 만든 것은 docs/WORKSHOP_TWO.md에 있다 */
import assert from 'node:assert';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../workshop-rules.js');
let n = 0; const OLD7 = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava']; // 새 속성(F4) 전의 일곱
const NEW0 = { horn: 0, spore: 0, moss: 0, char: 0 }; /* 새 재료(B3)는 처음에 0개다 */
const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const total = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
const rich = (k = 60) => { const s = W.fresh(); for (const m of W.FIRST) s.mats[m] = k; /* 처음 넷만 채운다. 새 재료(B3)는 docs/workshop-mats.test.mts가 본다 */ return s; };
const richAll = (k = 60) => { const s = W.fresh(); for (const m of W.MATS) s.mats[m] = k; return s; };
const cat = (path: string | null, end: string | null, heat: string | null = null) => ({ path, end, heat });
const R = (prop: string, form: string, c: any) => W.recipe(prop, form, c.path, c.end, null, '', c.heat);

test('가짓수: 촉매 240(재료 여덟), 마법 34,945 (벽 형태, 새 속성, 새 재료를 빼면 2,044). 재료 없이 불만 고를 수는 없다', () => {
  const old4 = (r: any) => (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end));
  assert.equal(W.cats().length, 240); assert.equal(W.cats().filter(old4).length, 72); assert.equal(W.allHeats().length, 34945); assert.equal(W.allHeats().filter((r: any) => r.form !== 'wall' && OLD7.includes(r.prop) && old4(r)).length, 2044); assert.equal(W.all().length, 11745);
  assert.equal(new Set(W.cats().map(W.catKey)).size, 240); for (const c of W.cats()) assert.deepEqual(W.catFrom(W.catKey(c)), c);
  assert.ok(!W.valid(W.recipe('fire', 'bolt', null, null, null, '', 'high'))); assert.ok(W.valid(W.recipe('fire', 'bolt', null, 'wood', null, '', 'high'))); assert.ok(!W.valid(W.recipe('fire', 'bolt', 'wood', null, null, '', 'blue')));
  assert.equal(W.catFrom('-.-.high'), null); assert.ok(!W.catValid(cat(null, null, 'low')));
  for (const r of W.allHeats()) W.compile(r);
});
test('보통 불은 전과 같고, 약한 불은 넓고 약하며 자취를 남기고, 센 불은 좁고 세며 마력이 더 든다', () => {
  for (const r of W.all()) { const p = W.compile(r); assert.equal(p.heat, null); assert.equal(p.trail, null); assert.equal(p.secret, null); assert.ok(!('heat' in r)); }
  const mid = W.compile(W.recipe('fire', 'bolt', 'tooth')), low = W.compile(W.recipe('fire', 'bolt', 'tooth', null, null, '', 'low')), high = W.compile(W.recipe('fire', 'bolt', 'tooth', null, null, '', 'high'));
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);
  near(low.damage, mid.damage * 0.8); near(low.radius[0], mid.radius[0] * 1.2); assert.equal(low.mana, mid.mana); assert.deepEqual(low.trail, { life: 4, dps: 0.2, slow: 1, name: '불씨' });
  near(high.damage, mid.damage * 1.25); near(high.radius[1], mid.radius[1] * 0.75); assert.equal(high.mana, Math.round(mid.mana * 1.1)); assert.equal(high.trail, null);
  // 건물에 주는 피해와 건물에 닿는 폭은 보통 불을 넘지 않는다
  near(high.struct, mid.struct); near(low.structRadius[0], mid.structRadius[0]); assert.ok(low.struct < mid.struct && high.structRadius[0] < mid.structRadius[0]);
  assert.equal(W.compile(W.recipe('lava', 'erupt', 'stone', null, null, '', 'low')).trail.life, 6, '용암의 자취는 더 오래 남는다');
});
test('달이기: 재료를 내고 촉매 하나가 선반에 놓이고 책에 남는다. 실패는 없다', () => {
  const s = W.fresh(), b = W.brew(s, cat('stone', 'wood')); assert.equal(b.key, 'stone.wood.mid'); assert.deepEqual(b.pay, { stone: 6, wood: 6 }); assert.equal(W.onShelf(s, b.key), 1); assert.deepEqual(s.book, [b.key]); assert.ok(b.first);
  assert.deepEqual(s.mats, { ...W.fresh().mats, stone: 0, wood: 0 });
  for (const c of W.cats()) { const t = richAll(), r = W.brew(t, c); assert.ok(r.key, W.catKey(c)); assert.equal(W.shelfCount(t), 1); }
  assert.ok(W.brew(s, cat(null, null)).error); assert.ok(W.brew(s, cat('stone', null)).error, '재료가 없으면 못 달인다'); assert.equal(W.shelfCount(s), 1);
});
test('쓰지 않은 촉매를 풀면 낸 재료가 정확히 돌아온다 (대신 낸 것도 낸 그대로)', () => {
  const s = W.fresh(); s.mats = { ...NEW0, stone: 2, wood: 20, tile: 1, tooth: 6 }; const was = { ...s.mats };
  const b = W.brew(s, cat('stone', 'tooth', 'high')); assert.deepEqual(b.pay, { stone: 2, wood: 8, tooth: 6 }); // 석재 2 + 모자란 4 × 2는 목재로
  assert.deepEqual(W.unbrew(s, b.key), b.pay); assert.deepEqual(s.mats, was); assert.equal(W.unbrew(s, b.key), null); assert.deepEqual(s.shelf, {}); assert.ok(s.book.includes(b.key), '책에는 남는다');
});
test('대신 내기는 석재, 목재, 기와끼리만: 석재만으로 이빨 촉매를 만들 수 없다', () => {
  const s = W.fresh(); s.mats = { ...NEW0, stone: 999, wood: 0, tile: 0, tooth: 5 }; const r = W.brew(s, cat('tooth', null)); assert.match(r.error, /이빨/); assert.equal(s.mats.stone, 999);
  assert.ok(W.brew(s, cat('tile', 'wood')).key); assert.equal(s.mats.stone, 999 - 24); assert.equal(s.mats.tooth, 5);
  const t = W.fresh(); t.mats = { ...NEW0, stone: 0, wood: 0, tile: 0, tooth: 0 }; assert.ok(W.make(t, W.recipe('wind', 'whirl')).spell, '재료가 0이어도 촉매 없는 마법은 만든다');
});
test('끼우기: 선반의 하나를 쓰고, 없으면 아는 촉매는 재료를 내고 바로 달여 끼운다. 달여 본 적이 없으면 못 만든다', () => {
  const s = rich(), c = cat('wood', 'tile', 'low'), r = R('water', 'blade', c);
  assert.equal(W.makeQuote(s, r).way, 'unknown'); assert.match(W.make(s, r).error, /달여/); assert.equal(total(s.mats), 240);
  W.brew(s, c); assert.equal(total(s.mats), 228); assert.equal(W.makeQuote(s, r).way, 'shelf');
  const a = W.make(s, r, '물 부채'); assert.equal(a.way, 'shelf'); assert.deepEqual(a.pay, {}); assert.equal(a.spell.heat, 'low'); assert.equal(W.onShelf(s, 'wood.tile.low'), 0); assert.equal(total(s.mats), 228, '선반의 것을 쓰면 재료를 더 내지 않는다');
  const b = W.make(s, R('fire', 'bolt', c)); assert.equal(b.way, 'brew'); assert.deepEqual(b.pay, { wood: 6, tile: 6 }); assert.equal(total(s.mats), 216);
  // 마법을 풀면 지금처럼 든 재료의 절반
  const back = W.drain(s, b.spell.id); assert.deepEqual(back, { ...NEW0, stone: 0, wood: 3, tile: 3, tooth: 0 });
});
test('아무 차례로 되풀이해도 재료가 저절로 늘지 않는다 (달이기, 풀기, 끼우기, 마법 풀기, 벼리기)', () => {
  let seed = 7; const rnd = (k: number) => { seed = (seed * 1103515245 + 12345) >>> 0; return seed % k; };
  const s = rich(30), all = W.cats(); let top = total(s.mats);
  for (let i = 0; i < 3000; i++) {
    const before = total(s.mats), k = rnd(6), c = all[rnd(all.length)];
    if (k === 0) W.brew(s, c);
    else if (k === 1) { const keys = Object.keys(s.shelf); if (keys.length) W.unbrew(s, keys[rnd(keys.length)]); }
    else if (k === 2) W.make(s, R(['fire', 'steam', 'earth'][rnd(3)], ['bolt', 'whirl'][rnd(2)], c));
    else if (k === 3 && s.spells.length) W.drain(s, s.spells[rnd(s.spells.length)].id);
    else if (k === 4 && s.spells.length) W.forge(s, s.spells[rnd(s.spells.length)].id, 'big');
    else if (k === 5 && s.spells.length) W.unforge(s, s.spells[rnd(s.spells.length)].id);
    // 가진 재료 + 선반에 든 것 + 벼리는 데 낸 것 + 마법을 풀면 돌아올 것(든 재료의 절반)은 늘지 않는다
    const held = total(s.mats) + Object.values(s.shelf as Record<string, Record<string, number>[]>).flat().reduce((a, p) => a + total(p), 0) + s.spells.reduce((a: number, q: any) => a + (q.paid ? total(q.paid) : 0) + total(W.makeNeed(q)) / 2, 0);
    assert.ok(held <= top, i + ': ' + held + ' > ' + top); top = held; assert.ok(W.shelfCount(s) <= W.SHELF); for (const m of W.MATS) assert.ok(s.mats[m] >= 0);
    if (k === 1) assert.ok(total(s.mats) >= before);
  }
  const again = W.load(JSON.stringify(s)); assert.deepEqual(again, s); const viaCode = W.fromCode(W.toCode(s)); assert.deepEqual([viaCode.mats, viaCode.shelf, viaCode.book, viaCode.known, viaCode.hints], [s.mats, s.shelf, s.book, s.known, s.hints]);
});
test('알아내기: 처음 넣는 재료와 자리만 ?다. 여덟 번이면 다 안다', () => {
  const s = rich(); assert.deepEqual(s.known, []); for (const m of W.MATS) assert.ok(!W.knows(s, m, 'path') && !W.knows(s, m, 'end'));
  const a = W.brew(s, cat('stone', 'wood')); assert.deepEqual(a.learned, [{ mat: 'stone', slot: 'path' }, { mat: 'wood', slot: 'end' }]); assert.ok(W.knows(s, 'stone', 'path') && !W.knows(s, 'stone', 'end'));
  assert.deepEqual(W.brew(s, cat('stone', 'wood', 'low')).learned, []); assert.deepEqual(W.brew(s, cat('wood', 'wood')).learned, [{ mat: 'wood', slot: 'path' }]);
  for (const m of W.MATS) for (const slot of ['path', 'end']) { const t = richAll(); assert.deepEqual(W.brew(t, slot === 'path' ? cat(m, null) : cat(null, m)).learned, [{ mat: m, slot }]); assert.ok(W.CATS[m][slot + 'Hint'], m + '의 귀띔'); }
});
test('옛 저장에는 ?가 하나도 없고, 가진 마법에 든 촉매가 책에 있다', () => {
  const old = { v: 1, mats: { stone: 3, wood: 0, tile: 9, tooth: 1 }, slots: [1, 2, 0, 0], next: 3, spells: [{ id: 1, prop: 'fire', form: 'bolt', path: 'stone', end: null, forge: null, name: '', paid: null }, { id: 2, prop: 'wind', form: 'blade', path: 'tile', end: 'tooth', forge: null, name: '', paid: null }] };
  const s = W.load(JSON.stringify(old)); for (const m of W.FIRST) assert.ok(W.knows(s, m, 'path') && W.knows(s, m, 'end'), m); for (const m of W.MATS.filter((k: string) => !W.FIRST.includes(k))) assert.ok(!W.knows(s, m, 'path') && !W.knows(s, m, 'end'), m + ': 옛 저장에서 새 재료는 `?`다'); assert.deepEqual([...s.book].sort(), ['stone.-.mid', 'tile.tooth.mid']); assert.deepEqual(s.shelf, {});
  assert.equal(W.make(s, W.recipe('water', 'erupt', 'tile', 'tooth')).error, '이빨이(가) 모자라요. 다른 재료로 대신 낼 수 없어요'); s.mats.tooth = 6; assert.equal(W.make(s, W.recipe('water', 'erupt', 'tile', 'tooth')).way, 'brew');
  // 옛 공유 코드도 같다
  const code = W.toCode(old); assert.ok(!('b' in W.unpack(code))); const t = W.fromCode(code); assert.equal(t.known.length, 8); assert.deepEqual([...t.book].sort(), ['stone.-.mid', 'tile.tooth.mid']);
  // 새로 시작한 저장은 책이 비어 있다는 것을 코드에도 적는다
  assert.deepEqual(W.fromCode(W.toCode(W.fresh())).known, []);
});
test('비법 셋은 정한 재료와 불에서만 나온다', () => {
  const found = W.cats().filter((c: any) => W.secretOf(c)).map(W.catKey).sort(); assert.deepEqual(found, ['stone.wood.high', 'tile.stone.high', 'tile.wood.low', 'tooth.stone.low', 'tooth.tooth.low', 'wood.tile.high']); /* 굴뚝, 물수제비, 흩뿌리기, 맷돌, 여우 떼, 세 갈래 (뒤의 셋은 B3) */
  assert.deepEqual(Object.keys(W.SECRETS), ['chimney', 'foxes', 'skip', 'mill', 'scatter', 'trident']);
  const s = rich(), b = W.brew(s, cat('stone', 'wood', 'high')); assert.equal(b.secret, 'chimney'); assert.equal(b.hint, null); assert.equal(W.catName(b.cat), '굴뚝'); assert.equal(W.catName(b.cat, true), '석재 · 목재 · 센 불');
  for (const r of W.allHeats()) { const p = W.compile(r), S = W.secretOf(W.catOf(r)); assert.equal(p.secret, S ? S.id : null); assert.equal(W.compile(r, { plain: true }).secret, null); }
  // 이미 만든 마법은 보통 불이라 비법으로 바뀌지 않는다
  for (const r of W.all()) assert.equal(W.compile(r).secret, null);
});
test('비법은 더 세지 않고 다르다: 피해의 합이 같은 재료의 보통 결과와 같다 (속성 일곱 × 형태 넷)', () => {
  for (const id of Object.keys(W.SECRETS)) for (const prop of Object.keys(W.PROPS)) for (const form of Object.keys(W.FORMS)) {
    const S = W.SECRETS[id], r = R(prop, form, S), p = W.compile(r), sum = p.shots.reduce((a: number, b: number) => a + b, 0), plain = W.budget(r);
    assert.ok(Math.abs(sum / plain - 1) <= 0.1, id + ' ' + prop + ' ' + form + ': ' + sum + ' / ' + plain); assert.equal(p.shots.length, S.shots.length); assert.ok(W.tellOf(r).includes(S.tell)); assert.ok(W.priceOf(r).includes(S.weak));
  }
  assert.deepEqual(W.compile(R('fire', 'bolt', W.SECRETS.chimney)).shots.map((x: number) => Math.round(x * 1000) / 1000), [0.492, 0.697, 0.861], '굴뚝은 첫 번이 약하다');
});
test('낌새: 셋 가운데 둘이 맞으면 언제나 뜨고 틀린 하나를 알려 준다. 240가지 가운데 86가지(36%)', () => {
  let near = 0;
  for (const c of W.cats()) {
    const s = richAll(), b = W.brew(s, c), want = W.secretOf(c) ? [] : W.nearSecrets(c);
    if (want.length) { near++; assert.ok(b.hint, W.catKey(c)); assert.equal(b.hint.secret, want[0].secret); assert.equal(b.hint.off, want[0].off); assert.equal(b.hint.found, false); assert.deepEqual(s.hints, want.map((x: any) => x.secret + ':' + x.off)); }
    else { assert.equal(b.hint, null, W.catKey(c)); assert.deepEqual(s.hints, []); }
  }
  assert.equal(near, 86);
  const s = rich(); assert.equal(W.brew(s, cat('stone', 'wood')).hint.say, '재료는 맞다. 불이 더 세면 다른 촉매가 될 것 같다.'); assert.match(W.brew(s, cat('tooth', 'tooth', 'high')).hint.say, /불이 더 약하면/);
  assert.match(W.brew(s, cat('wood', 'wood', 'high')).hint.say, /먼저 넣는 재료가 다르면/); assert.match(W.brew(s, cat('tile', null, 'high')).hint.say, /나중에 넣는 재료가 다르면/);
  // 이미 찾은 비법이어도 뜬다 (찾았다고 알려 준다)
  W.brew(s, cat('stone', 'wood', 'high')); const again = W.brew(s, cat('stone', 'wood', 'low')); assert.ok(again.hint && again.hint.found);
});
test('저장과 코드: 불, 책, 선반, 낌새가 그대로 되살아난다. 이 판이 모르는 불이 든 마법은 잠긴다', () => {
  const s = rich(); W.brew(s, cat('stone', 'wood', 'high')); W.brew(s, cat('tooth', null, 'low')); W.brew(s, cat('tooth', null, 'low')); const q = W.make(s, R('steam', 'whirl', cat('tooth', null, 'low')), '김 여우').spell; W.equip(s, 0, q.id);
  for (const t of [W.load(JSON.stringify(s)), W.fromCode(W.toCode(s))]) { assert.deepEqual([t.mats, t.slots, t.known, t.book, t.shelf, t.hints], [s.mats, s.slots, s.known, s.book, s.shelf, s.hints]); assert.equal(W.find(t, t.slots[0]).heat, 'low'); assert.equal(W.compile(W.find(t, t.slots[0])).trail.name, '김'); }
  const odd = JSON.parse(JSON.stringify(s)); odd.spells[0].path = 'stone'; odd.spells[0].heat = 'blue'; odd.spells[1].heat = 'high'; // 1번은 모르는 불, 2번은 재료 없이 불만
  const t = W.load(JSON.stringify(odd)); assert.equal(t.locked.length, 1); assert.equal(t.locked[0].heat, 'blue'); assert.deepEqual(W.unknownOf(t.locked[0]), ['blue']); assert.ok(!('heat' in t.spells.find((x: any) => x.id === 2)));
  assert.equal(W.fromCode(W.toCode(t)).locked[0].heat, 'blue');
  // 망가진 책과 선반은 버린다
  const bad = JSON.parse(JSON.stringify(s)); bad.book = ['stone.wood.high', 'x', 5, 'a.b', 'stone.wood.high']; bad.shelf = { 'stone.wood.high': [{ stone: 6, wood: 6 }, 'no', { stone: -3 }], 'bad key': [{ stone: 1 }], 'tile.-.mid': 3 }; bad.known = ['stone:path', 'stone:side', 7]; bad.hints = ['chimney:heat', 'x:y'];
  const u = W.load(JSON.stringify(bad)); assert.deepEqual(u.shelf, { 'stone.wood.high': [{ stone: 6, wood: 6 }] }); assert.deepEqual(u.hints, ['chimney:heat']); assert.ok(u.book.includes('stone.wood.high') && u.book.includes('tooth.-.low') && !u.book.includes('x')); assert.ok(u.known.includes('stone:path') && !u.known.includes('stone:side') && u.known.includes('wood:end'));
});
console.log('\n' + n + '개 모두 확인');
