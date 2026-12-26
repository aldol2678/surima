/* 부품 표(src/workshop-parts.json)를 옮기거나 고쳐도 결과가 그대로인지 본다. 브라우저 없이: node docs/workshop-parts.test.mts
   기준값(docs/baseline/workshop-700.json)은 표를 옮기기 전 PR #26(b1b5864)의 workshop-rules.js로 만들었다.
   일부러 수치를 바꿀 때에만 다시 만든다:  node docs/workshop-parts.test.mts --record */
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../workshop-rules.js'), FILE = new URL('./baseline/workshop-700.json', import.meta.url);
const DATA = JSON.parse(fs.readFileSync(new URL('../src/workshop-parts.json', import.meta.url), 'utf8'));
const sha = (x: unknown) => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pick = (o: Record<string, any>, keys: string[]) => Object.fromEntries(Object.keys(o).map(k => [k, Object.fromEntries(keys.map(f => [f, o[k][f]]))]));

// 옮기기 전의 표에 있던 칸만, 그때의 차례로 견준다. 새로 더한 칸(group, unlock)은 여기에 넣지 않는다
// 두 공방(B1)이 더한 것도 뺀다: 수치의 heat, trail, secret, shots와 재료의 새 칸. 재료의 자리를 부르는 말은 '길, 끝'에서 '먼저, 나중'으로 일부러 바꿨다
// 벽 형태(F4)는 그 뒤에 더했다. 기준값은 처음 네 형태의 700가지다
const FORMS4 = ['bolt', 'blade', 'whirl', 'erupt'], four = (o: any) => Object.fromEntries(FORMS4.map(k => [k, o[k]]));
// 새 속성(F4)도 그 뒤에 더했다. 기준값은 처음 일곱 속성과 네 원소다
const PROPS7 = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'], ELS4 = ['fire', 'water', 'wind', 'earth'], seven = (o: any) => Object.fromEntries(PROPS7.map(k => [k, o[k]])), els4 = (o: any) => Object.fromEntries(ELS4.map(k => [k, o[k]]));
const NEWER = ['heat', 'trail', 'secret', 'shots', 'wall', 'look', 'fx'], first = (t: any) => Object.fromEntries(W.FIRST.map((k: string) => [k, t[k]])), OLD = (s: any) => ({ v: s.v, mats: first(s.mats), spells: s.spells, slots: s.slots, next: s.next });
/* B3에서 사냥감이 주는 것이 바뀌었다(뿔멧, 홀씨, 거인). 기준값의 표는 바뀌기 전의 것이므로 이 셋은 그때의 값으로 견주고, 지금의 값은 아래 시험이 따로 본다 */
const G4 = { stone: 5, wood: 5, tile: 5, tooth: 5 }, WAS: Record<string, unknown[]> = { horn: [{ tile: 3 }, { stone: 3 }, { wood: 3 }], spore: [{ wood: 2 }, { stone: 2 }, { wood: 2 }], giant: [G4, G4, G4] };
function snap() {
  const rows: unknown[] = [], full: unknown[] = [];
  for (const r of W.all().filter((r: any) => FORMS4.includes(r.form) && PROPS7.includes(r.prop) && (!r.path || W.FIRST.includes(r.path)) && (!r.end || W.FIRST.includes(r.end)))) for (const f of [null, 'big', 'swift']) {
    const q = { ...r, forge: f }, p = W.compile(q), c = { ...p }; delete c.recipe; for (const k of [...NEWER, 'pierce', 'wait', 'stick', 'ember']) delete c[k];
    full.push([q, c, W.mixName(q), W.nameOf(q), W.partsOf(q).replace(' · 먼저 ', ' · 길 ').replace(' · 나중 ', ' · 끝 '), W.describe(q), W.priceOf(q), W.makeNeed(q), [0, 0.5, 1].map(x => [W.radiusAt(p.radius, x), W.bodyAt(p, x), W.structAt(p, x), W.interval(p, x)])]);
    if (!f) rows.push([r.prop, r.form, r.path || 0, r.end || 0, p.mana, p.cast, p.damage, p.struct, p.radius, p.count, p.frags, p.emits, W.describe(q)]);
  }
  const tables = { ELEMENTS: els4(W.ELEMENTS), PROPS: pick(seven(W.PROPS), ['name', 'els', 'damage', 'mana', 'range', 'struct', 'push', 'lift', 'color', 'css', 'does']), FORMS: pick(four(W.FORMS), ['name', 'radius', 'mana', 'damage', 'does', 'good', 'bad']),
    CATS: pick(first(W.CATS), ['name', 'css', 'path', 'end', 'cost']), FORGE: W.FORGE, PATH: first(W.PATH), END: first(W.END), MATS: W.FIRST, START: first(W.START), PRESETS: W.PRESETS,
    consts: [W.STACK, W.DULL, W.LAVA_POOL, W.MANA, W.REACH, W.RISE, W.WHIRL_WEAR, W.REST, W.CHARGE, W.MAX_EMIT, W.MAKE, W.FORGE_COST, W.SWAP, W.KEEP, W.SLOTS, W.NAME_MAX],
    drops: ['swarm', 'rammer', 'den', 'fox', 'horn', 'spore', 'giant', 'dummy'].map(k => [k, ...(WAS[k] || [W.drop(k, null), W.drop(k, 'stone'), W.drop(k, 'wood')])]) };
  return { count: full.length, sha256: sha(full), tables: sha(tables), order: { props: Object.keys(W.PROPS).filter(k => PROPS7.includes(k)), forms: Object.keys(W.FORMS).filter(k => FORMS4.includes(k)), mats: W.FIRST, elements: Object.keys(W.ELEMENTS).filter(k => ELS4.includes(k)), forge: Object.keys(W.FORGE) }, rows };
}
function saves() {
  const s = W.fresh(); for (const k of W.FIRST) s.mats[k] = 40;
  W.make(s, W.recipe('storm', 'whirl', 'tile', 'tooth'), '긴 날', true); W.forge(s, 5, 'swift'); W.equip(s, 2, 5);
  W.make(s, W.recipe('lava', 'erupt', 'stone', 'wood'), '', true); W.make(s, W.recipe('water', 'blade', null, 'tooth'), '물 이빨', true); W.forge(s, 7, 'big');
  const t = W.fresh();
  // 기준값은 두 공방 전의 저장이다. 책과 선반(known, book, shelf, hints)을 떼고 견준다
  return [{ save: OLD(s), code: W.toCode(OLD(s)), codeWith: W.toCode(OLD(s), { q: 1 }, { v: 1 }) }, { save: OLD(t), code: W.toCode(OLD(t)) }];
}
if (process.argv.includes('--record')) {
  const now = snap();
  fs.writeFileSync(FILE, JSON.stringify({ about: 'PR #26(b1b5864)의 workshop-rules.js가 낸 값. 부품 표를 옮기거나 고친 뒤에도 같아야 한다. 일부러 수치를 바꿀 때에만 다시 만든다 (docs/workshop-parts.test.mts)',
    count: now.count, sha256: now.sha256, tables: now.tables, order: now.order, saves: saves(), columns: ['prop', 'form', 'path', 'end', 'mana', 'cast', 'damage', 'struct', 'radius', 'count', 'frags', 'emits', 'describe'], rows: now.rows }).replace(/\],\[/g, '],\n[') + '\n');
  console.log('기준값을 다시 적었다: ' + now.count + '가지'); process.exit(0);
}

const BASE = JSON.parse(fs.readFileSync(FILE, 'utf8')); let n = 0;
const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };

test('사냥감은 자기 재료를 준다 (B3). 깔아 잡으면 모두 석재나 목재로, 불에 타는 채로 잡으면 하나만 숯으로 바뀐다', () => {
  assert.deepEqual(W.drop('fox', null), { tooth: 2 }); assert.deepEqual(W.drop('horn', null), { horn: 2, tile: 1 }); assert.deepEqual(W.drop('spore', null), { spore: 2, wood: 1 }); assert.deepEqual(W.drop('giant', null), { moss: 4, ...G4 });
  assert.deepEqual(W.drop('horn', 'stone'), { stone: 3 }); assert.deepEqual(W.drop('spore', 'wood'), { wood: 3 }); assert.deepEqual(W.drop('giant', 'stone'), W.drop('giant', null));
  assert.deepEqual(W.drop('fox', 'burn'), { tooth: 1, char: 1 }); assert.deepEqual(W.drop('horn', 'burn'), { horn: 1, tile: 1, char: 1 }); assert.deepEqual(W.drop('swarm', 'burn'), { char: 1 }); assert.deepEqual(W.drop('giant', 'burn'), W.drop('giant', null));
  /* 여덟 재료를 모두 들판에서 얻는다 */
  const got = new Set<string>(); for (const k of ['fox', 'horn', 'spore', 'giant']) for (const by of [null, 'stone', 'wood', 'burn']) Object.keys(W.drop(k, by)).forEach(m => got.add(m)); assert.deepEqual([...got].sort(), [...W.MATS].sort());
});

test('700가지 × 벼리기 셋(2,100)의 수치와 글이 옮기기 전과 한 글자도 다르지 않다', () => {
  const now = snap(); assert.equal(now.count, 2100);
  // 어디가 달라졌는지 보이게 줄마다 먼저 견준다
  now.rows.forEach((r, i) => assert.deepEqual(r, BASE.rows[i], '달라진 조합: ' + JSON.stringify(BASE.rows[i])));
  assert.equal(now.sha256, BASE.sha256); assert.equal(now.tables, BASE.tables, '부품 표나 상수, 떨어뜨리는 재료가 달라졌다');
});
test('차례가 그대로다: 재료는 석재, 목재, 기와, 이빨', () => {
  assert.deepEqual(snap().order, BASE.order); assert.deepEqual(W.FIRST, ['stone', 'wood', 'tile', 'tooth']); assert.deepEqual(W.MATS.slice(0, 4), W.FIRST); /* 새 재료는 처음 넷 뒤에 붙는다 */
  assert.deepEqual(DATA.materials.map((m: { id: string }) => m.id), W.MATS); assert.deepEqual(Object.keys(W.fresh().mats), W.MATS);
});
test('옛 저장이 그대로 열리고, 옛 공유 코드가 그대로 열리고 다시 적어도 같은 글자다', () => {
  const mine = saves(); assert.equal(mine.length, BASE.saves.length);
  BASE.saves.forEach((b: any, i: number) => {
    const back = W.load(JSON.stringify(b.save)); assert.deepEqual(OLD(back), b.save); assert.deepEqual(mine[i].save, b.save);
    // 두 공방 전의 저장: 그때 있던 재료 넷을 알고(새 재료는 `?`다), 가진 마법에 든 촉매가 책에 있고, 선반은 비었다
    assert.equal(back.known.length, W.FIRST.length * 2); assert.ok(!back.known.some((k: string) => !W.FIRST.includes(k.split(':')[0]))); assert.deepEqual(back.shelf, {}); assert.deepEqual([...back.book].sort(), [...new Set(b.save.spells.map((q: any) => W.catOf(q)).filter(Boolean).map(W.catKey))].sort());
    const s = W.fromCode(b.code); assert.deepEqual([first(s.mats), s.slots, s.spells], [b.save.mats, b.save.slots, b.save.spells]);
    assert.equal(W.toCode(b.save), b.code); assert.equal(mine[i].code, b.code);
    if (b.codeWith) { assert.equal(W.toCode(b.save, { q: 1 }, { v: 1 }), b.codeWith); assert.deepEqual([W.moreOf(b.codeWith), W.setOf(b.codeWith)], [{ q: 1 }, { v: 1 }]); assert.deepEqual(W.fromCode(b.codeWith).spells, b.save.spells); }
  });
});
test('표의 약속: id가 겹치지 않고, 가리키는 id가 모두 있고, 빈 칸이 없고, 숫자가 범위 안이다', () => {
  const ID = /^[a-z][a-z0-9-]{0,23}$/, ids = (list: { id: string }[]) => { const s = list.map(x => x.id); assert.equal(new Set(s).size, s.length, '겹친 id: ' + s); for (const id of s) assert.match(id, ID); return s; };
  const els = ids(DATA.elements), props = ids(DATA.props), forms = ids(DATA.forms), mats = ids(DATA.materials); ids(DATA.forge);
  const filled = (o: Record<string, unknown>, keys: string[]) => { for (const k of keys) assert.ok(typeof o[k] === 'string' && (o[k] as string).trim(), o.id + '의 ' + k + '가 비었다'); };
  const css = (o: { id: string; css: string }) => assert.match(o.css, /^#[0-9a-f]{6}$/, o.id);
  for (const e of DATA.elements) { filled(e, ['name']); css(e); }
  for (const p of DATA.props) {
    filled(p, ['name', 'does', 'verb', 'group']); css(p); assert.ok(p.els.length >= 1 && p.els.every((e: string) => els.includes(e)), p.id + '가 없는 원소를 가리킨다');
    for (const k of ['damage', 'mana', 'range', 'struct', 'lift']) assert.ok(Number.isFinite(p[k]) && p[k] > 0 && p[k] <= 400, p.id + '.' + k);
    assert.ok(Number.isFinite(p.push) && Math.abs(p.push) <= 400, p.id + '.push'); /* 0은 밀지 않음, 음수는 끌어당김(자력) */
    if (p.look) assert.ok(PROPS7.includes(p.look), p.id + '.look'); if (p.dense) assert.deepEqual(p.els, [p.dense, p.dense]); if (p.over) assert.deepEqual(p.els, p.over);
    assert.ok(p.unlock === null || typeof p.unlock === 'string'); assert.equal(W.mixOf(p.els), p.id, '같은 원소로 섞는 속성이 둘이다: ' + p.id);
  }
  for (const f of DATA.forms) {
    filled(f, ['name', 'does', 'good', 'bad']); assert.ok(f.radius.length === 2 && f.radius.every((x: number) => x > 0 && x < 20)); assert.ok(f.mana > 0 && f.mana <= 3 && f.damage > 0 && f.damage <= 2);
    assert.deepEqual(Object.keys(f.way).sort(), ['none', ...mats].sort(), f.id + '의 way에 재료마다 한 줄이 있어야 한다'); for (const k of Object.keys(f.way)) assert.ok(f.way[k].trim());
  }
  for (const m of DATA.materials) { filled(m, ['name', 'path', 'end', 'cost', 'after']); css(m); assert.ok(Number.isInteger(m.start) && m.start >= 0 && m.start <= 99); assert.ok(Object.keys(m.onPath).length && Object.keys(m.onEnd).length); }
  for (const g of DATA.forge) { filled(g, ['name', 'does']); assert.ok(g.range > 0.3 && g.range < 3 && g.cast > 0.3 && g.cast < 3); }
  for (const r of DATA.presets) { assert.ok(props.includes(r.prop) && forms.includes(r.form), '본보기가 없는 부품을 가리킨다'); assert.ok(r.name.trim()); }
  assert.ok(DATA.presets.length >= W.SLOTS, '처음 네 칸을 채울 본보기가 있어야 한다');
});
test('다른 표로도 규칙이 선다: 속성을 하나 더해도 옛 조합의 수치는 그대로다', () => {
  const more = structuredClone(DATA); more.props = more.props.filter((x: any) => !['wind-earth', 'earth-wind'].includes(x.id)); more.props.push({ ...DATA.props[0], id: 'spark', name: '불티', els: ['wind', 'earth'], css: '#ffe45c' }); /* 겹침 둘(바람과 흙)을 빼고 그 자리에 새 섞음을 넣는다 */
  const V = W.withParts(more); assert.equal(V.all().length, (DATA.props.length - 1) * 5 * (DATA.materials.length + 1) ** 2); assert.equal(V.pickElement('wind', 'earth').prop, 'spark');
  for (const r of W.all().slice(0, 60)) { const a = W.compile(r), b = V.compile(r); assert.deepEqual({ ...a, recipe: 0 }, { ...b, recipe: 0 }); }
});
console.log(`\n${n}개 모두 확인`);
