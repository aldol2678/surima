/* 저장 그릇(B0): 이 판이 모르는 재료와 칸을 읽고 다시 적어도 잃지 않는지 본다. 브라우저 없이: node docs/workshop-vessel.test.mts
   "새 판"은 재료 스무 가지를 지어내 더하고 표의 차례를 섞은 규칙(withParts), "옛 판"은 지금 표 그대로의 규칙이다 */
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../workshop-rules.js');
const DATA = JSON.parse(fs.readFileSync(new URL('../src/workshop-parts.json', import.meta.url), 'utf8'));
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };

// 지어낸 재료 스무 가지를 더하고 차례를 섞는다 (처음 넷이 맨 앞에 있지 않다)
const made = Array.from({ length: 20 }, (_, i) => ({ ...DATA.materials[i % 4], id: 'herb' + i, name: '풀' + i, start: 0 }));
const mixed = [...made.slice(0, 7), DATA.materials[2], ...made.slice(7, 12), DATA.materials[0], DATA.materials[3], ...made.slice(12), DATA.materials[1], ...DATA.materials.slice(4)]; /* 처음 넷 뒤의 진짜 재료(B3)도 함께 */
const NEW = W.withParts({ ...DATA, materials: mixed });
const rich = () => { const s = NEW.fresh(); NEW.MATS.forEach((k: string, i: number) => { s.mats[k] = 3 + i * 7; }); return s; };
const viaSave = (R: any, s: any) => R.load(JSON.stringify(s)), viaCode = (R: any, s: any, T: any) => R.fromCode(T.toCode(s));

test('모르는 재료 스무 가지: 옛 판이 저장을 읽고 다시 적어도 개수가 그대로다', () => {
  const s = rich(), old = viaSave(W, s); assert.ok(old);
  assert.deepEqual(old.mats, s.mats); assert.deepEqual(viaSave(NEW, viaSave(W, old)).mats, s.mats);
  // 옛 판에서 재료를 벌고 써도 모르는 재료는 그대로다
  W.add(old.mats, { stone: 5 }); assert.ok(W.forge(old, old.spells[0].id, 'big').spell);
  const back = viaSave(NEW, old); for (const k of NEW.MATS) if (!W.MATS.includes(k)) assert.equal(back.mats[k], s.mats[k], k);
});
test('공유 코드: 표의 차례가 섞여도 재료가 제 이름으로 간다. 옛 판을 거쳐 와도 같다', () => {
  const s = rich(), there = viaCode(W, s, NEW); assert.ok(there); assert.deepEqual(there.mats, s.mats);
  assert.deepEqual(viaCode(NEW, there, W).mats, s.mats); assert.deepEqual(viaCode(NEW, s, NEW).mats, s.mats);
  // 재료가 넷뿐이면 옛 코드와 글자가 같다: m은 석재, 목재, 기와, 이빨 차례
  const plain = W.fresh(); plain.mats = { stone: 1, wood: 2, tile: 3, tooth: 4 }; const d = W.unpack(W.toCode(plain)); assert.deepEqual(d.m, [1, 2, 3, 4]); assert.deepEqual(Object.keys(d).sort(), ['b', 'l', 'm', 's']);
  delete plain.known; assert.deepEqual(Object.keys(W.unpack(W.toCode(plain))).sort(), ['l', 'm', 's'], '두 공방 전의 저장은 옛 코드와 칸이 같다');
  assert.deepEqual(NEW.unpack(NEW.toCode(Object.assign(NEW.fresh(), { mats: { ...NEW.fresh().mats, stone: 1, wood: 2, tile: 3, tooth: 4 } }))).m, [1, 2, 3, 4]);
});
test('처음 보는 칸: 저장의 장비와 처음 보는 책, 마법의 처음 보는 칸을 읽은 그대로 들고 있다가 다시 적는다', () => {
  const s = W.fresh(); Object.assign(s, { album: ['stone.wood.high', 'tooth.-.low'], rack: { 'stone.wood.high': 2 }, gear: { hat: { lv: 2 } } }); Object.assign(s.spells[1], { rune: 'spiral', tier: 3 });
  for (const back of [viaSave(W, s), viaCode(W, s, W), viaSave(W, viaCode(W, viaSave(W, s), W))]) {
    assert.deepEqual(back.album, s.album); assert.deepEqual(back.rack, s.rack); assert.deepEqual(back.gear, s.gear); assert.equal(back.spells[1].rune, 'spiral'); assert.equal(back.spells[1].tier, 3);
    assert.deepEqual(back.slots, s.slots); assert.deepEqual(back.spells.map((q: any) => [q.prop, q.form, q.path, q.end, q.forge, q.name]), s.spells.map((q: any) => [q.prop, q.form, q.path, q.end, q.forge, q.name]));
  }
});
test('잠긴 마법도 처음 보는 칸과 낸 재료를 모두 들고 있다: 열 가지를 하나씩 내고 벼렸어도 다 돌려받는다', () => {
  const s = NEW.fresh(); for (const k of NEW.MATS) s.mats[k] = 0; const ten = made.slice(0, 10).map(m => m.id); for (const k of ten) s.mats[k] = 1;
  s.spells.push({ id: s.next++, prop: 'fire', form: 'bolt', path: 'herb15', end: null, forge: null, name: '', paid: null }); const id = s.next - 1;
  const f = NEW.forge(s, id, 'big'); assert.ok(f.spell, f.error); assert.equal(Object.keys(f.pay).length, 10); s.spells.find((q: any) => q.id === id).mark = [1, 2];
  const old = viaSave(W, s); assert.equal(old.locked.length, 1); assert.deepEqual(old.locked[0].paid, f.pay); assert.deepEqual(old.locked[0].mark, [1, 2]);
  for (const back of [viaSave(NEW, old), viaCode(NEW, old, W)]) { const q = back.spells.find((x: any) => x.path === 'herb15'); assert.ok(q); assert.deepEqual(q.paid, f.pay); assert.deepEqual(q.mark, [1, 2]); const before = { ...back.mats }; assert.ok(NEW.unforge(back, q.id)); for (const k of ten) assert.equal(back.mats[k], before[k] + 1, k); }
  // 옛 판에서도 벼린 값을 모르는 재료로 돌려받는다 (벼리기를 아는 부품으로 한 마법)
  const t = NEW.fresh(); for (const k of NEW.MATS) t.mats[k] = 0; for (const k of ten) t.mats[k] = 1; const g = NEW.forge(t, t.spells[0].id, 'swift'); assert.ok(g.spell);
  const o2 = viaSave(W, t); assert.deepEqual(o2.spells[0].paid, g.pay); assert.ok(W.unforge(o2, o2.spells[0].id)); for (const k of ten) assert.equal(o2.mats[k], 1, k);
});
test('끝없이 받지는 않는다: 재료는 64가지, 칸은 16개에서 끊고, 큰 칸과 이상한 이름은 버린다', () => {
  const s: any = W.fresh(); for (let i = 0; i < 200; i++) s.mats['junk' + i] = 1; s.mats['Bad Name'] = 5; s.mats.zero = 0; s.mats.frac = 1.5;
  for (let i = 0; i < 40; i++) s['box' + i] = i; s.huge = 'x'.repeat(9000); s['__proto__x'] = 1; s['한글'] = 1; s.spells[0].long = 'y'.repeat(300);
  const back = viaSave(W, s); assert.equal(Object.keys(back.mats).length, 64); assert.ok(!('Bad Name' in back.mats) && !('zero' in back.mats) && !('frac' in back.mats));
  assert.equal(Object.keys(back).filter(k => k.startsWith('box')).length, 16); assert.ok(!('huge' in back) && !('한글' in back) && !('long' in back.spells[0]));
  assert.ok(W.toCode(back).length < 4000);
});
test('모르는 것이 없는 저장은 전과 글자 하나 다르지 않다', () => {
  const s = W.fresh(); W.add(s.mats, { stone: 9, tooth: 3 }); W.forge(s, s.spells[2].id, 'swift'); const text = JSON.stringify(s);
  assert.equal(JSON.stringify(viaSave(W, s)), text); assert.equal(W.toCode(viaCode(W, s, W)), W.toCode(s));
});
console.log('\n' + n + '개 모두 확인');
