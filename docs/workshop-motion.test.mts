/* 공방 모션의 시간표와 솥의 모습(src/workshop-motion.ts)을 본다. 브라우저 없이: node docs/workshop-motion.test.mts */
import assert from 'node:assert';
import fs from 'node:fs';
import M from '../src/workshop-motion.ts';

const DATA = JSON.parse(fs.readFileSync(new URL('../src/workshop-parts.json', import.meta.url), 'utf8'));
const tests: [string, () => void][] = [], test = (name: string, f: () => void) => tests.push([name, f]);
const kinds = Object.keys(M.SEQ) as (keyof typeof M.SEQ)[];

test('모션은 모두 짧다: 하나가 1.6초를 넘지 않는다', () => {
  for (const k of kinds) { const len = M.lengthOf(k); assert.ok(len > 0 && len <= M.LIMIT, `${k} ${len}초`); }
  assert.ok(M.lengthOf('toss') <= 0.8, '부품을 고를 때마다 나오는 모션은 더 짧다');
});
test('끝까지 가면 모든 박자를 한 번씩, 차례대로 지난다', () => {
  for (const k of kinds) for (const dt of [1 / 240, 1 / 60, 1 / 20, 0.4, 5]) {
    const m = M.start(k), seen: string[] = []; let guard = 0;
    while (!m.done && guard++ < 10000) seen.push(...M.step(m, dt));
    assert.deepEqual(seen, M.SEQ[k].map(b => b[0]), `${k} dt=${dt}`); assert.deepEqual(M.step(m, dt), [], '끝난 뒤에는 더 지나지 않는다');
  }
});
test('건너뛰어도 지나는 박자는 같다: 중간 어디에서 눌러도 남은 것을 빠짐없이, 한 번씩', () => {
  for (const k of kinds) { const all = M.SEQ[k].map(b => b[0]);
    for (let cut = 0; cut <= 100; cut += 5) { const m = M.start(k), seen: string[] = []; for (let i = 0; i < cut; i++) seen.push(...M.step(m, M.lengthOf(k) / 100)); seen.push(...M.skip(m)); assert.deepEqual(seen, all, `${k} ${cut}%`); assert.ok(m.done && M.skip(m).length === 0); }
  }
});
test('지금 박자와 나아간 만큼은 0에서 1 사이이고 뒤로 가지 않는다', () => {
  for (const k of kinds) { const m = M.start(k); let last = -1, index = 0;
    for (let i = 0; i < 400; i++) { M.step(m, 0.005); const a = M.at(m); assert.ok(a.k >= 0 && a.k <= 1 && a.all >= last && a.index >= index, k); last = a.all; index = a.index; }
    assert.equal(last, 1);
  }
  for (const f of [M.ease, M.out]) { assert.equal(f(0), 0); assert.equal(f(1), 1); for (let x = 0; x < 1; x += 0.05) assert.ok(f(x + 0.05) >= f(x) - 1e-9); }
});
test('표의 속성 일곱 가지가 저마다 다른 솥을 만든다', () => {
  const looks = DATA.props.map((p: any) => JSON.stringify(M.lookOf(p, DATA.elements)));
  assert.equal(new Set(looks).size, DATA.props.length);
  for (const p of DATA.props) { const l = M.lookOf(p, DATA.elements); assert.ok(/^#[0-9a-f]{6}$/i.test(l.a) && /^#[0-9a-f]{6}$/i.test(l.b), p.id); assert.equal(l.two, p.els.length > 1 ? 1 : 0); for (const k of ['boil', 'steam', 'spark', 'swirl', 'glow', 'crust'] as const) assert.ok(l[k] >= 0 && l[k] <= 1.5, `${p.id} ${k}`); }
});
test('표에 없는 원소나 처음 보는 조합이 와도 솥이 선다', () => {
  const odd = [{ id: 'x', els: ['light'], css: '#ffee88' }, { id: 'y', els: ['light', 'dark'], css: '#8844aa' }, { id: 'z', els: [], css: '#123456' }, { id: 'w', els: ['water', 'earth'], css: '#665544' }];
  for (const p of odd) { const l = M.lookOf(p, DATA.elements); assert.ok(/^#[0-9a-f]{6}$/i.test(l.a) && /^#[0-9a-f]{6}$/i.test(l.b), p.id); for (const k of ['boil', 'steam', 'spark', 'swirl', 'glow', 'crust'] as const) assert.ok(Number.isFinite(l[k]), `${p.id} ${k}`); }
  assert.equal(M.lookOf(odd[0], DATA.elements).a.toLowerCase(), '#ffee88');
});

let bad = 0; for (const [name, f] of tests) { try { f(); console.log('확인  ' + name); } catch (e: any) { bad++; console.log('실패  ' + name + '\n' + (e.stack || e)); } }
console.log(`${tests.length - bad}/${tests.length}`); process.exitCode = bad ? 1 : 0;
