/* 벽 형태의 규칙을 본다: node docs/workshop-wall.test.mts
 * 화면과 실제 발사는 docs/workshop-wall.e2e.mts가 본다. 수치는 src/workshop-parts.json의 forms.wall과 walls */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../workshop-rules.js'); let n = 0;
const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('벽은 다섯째 형태다. 일곱 속성 모두 벽이 되고, 속성마다 막는지·밀려가는지·떠미는지가 정해져 있다', () => {
  assert.deepEqual(Object.keys(W.FORMS), ['bolt', 'blade', 'whirl', 'erupt', 'wall']);
  for (const prop of Object.keys(W.PROPS)) { const p = W.compile(W.recipe(prop, 'wall')), w = p.wall; assert.ok(w && w.name && w.does, prop); assert.ok(w.life > 0 && p.damage > 0 && w.thick > 0); assert.ok(w.block || w.shove || w.slow < 1 || W.WALLS.props[W.PROPS[prop].look].damage > 1, prop + ': 하는 일이 없는 벽'); assert.ok(W.describe(W.recipe(prop, 'wall')).includes(w.does)); }
  assert.deepEqual(Object.keys(W.PROPS).filter(k => W.PROPS[k].look === k && W.compile(W.recipe(k, 'wall')).wall.block), ['water', 'earth', 'lava']);
  assert.ok(W.compile(W.recipe('water', 'wall')).wall.move > 0); assert.equal(W.compile(W.recipe('earth', 'wall')).wall.move, 0);
  assert.equal(W.compile(W.recipe('fire', 'bolt')).wall, null);
});
test('돌담: 폭 5.2~6.4 m, 8초. 직접 피해는 약하다 (내내 닿아 있어도 탄 한 대의 0.3배)', () => {
  const p = W.compile(W.recipe('earth', 'wall')), bolt = W.compile(W.recipe('earth', 'bolt'));
  near(W.radiusAt(p.radius, 0) * 2, 5.2 * W.PROPS.earth.range, 1e-9); near(W.radiusAt(p.radius, 1) * 2, 6.4 * W.PROPS.earth.range, 1e-9); assert.equal(p.wall.life, 8);
  near(p.damage / bolt.damage, 0.3); assert.ok(p.mana > bolt.mana);
});
test('재료와 불이 벽에도 든다: 먼저 석재는 길게, 목재는 세 토막, 약한 불은 넓고 약하게', () => {
  const plain = W.compile(W.recipe('earth', 'wall')), stone = W.compile(W.recipe('earth', 'wall', 'stone')), wood = W.compile(W.recipe('earth', 'wall', 'wood'));
  assert.ok(stone.radius[0] > plain.radius[0]); assert.equal(wood.count, 3);
  const low = W.compile(W.recipe('earth', 'wall', 'stone', null, null, '', 'low')), high = W.compile(W.recipe('earth', 'wall', 'stone', null, null, '', 'high'));
  assert.ok(low.radius[0] > stone.radius[0] && low.damage < stone.damage && high.damage > stone.damage);
  for (const r of W.allHeats().filter((r: any) => r.form === 'wall')) { const p = W.compile(r); assert.ok(p.wall && Number.isFinite(p.damage) && W.describe(r).length > 8, JSON.stringify(r)); }
});
test('벽 밖으로 밀어내기: 겹치면 가까운 쪽으로, 끝에서는 둥글게 돌아 나간다. 겹치지 않으면 그대로', () => {
  const w = { ax: -3, az: 0, bx: 3, bz: 0, thick: 0.5 };
  assert.equal(W.wallOut(w, 0, 2, 0.5), null);
  let o = W.wallOut(w, 1, 0.4, 0.5); near(o.x, 1); near(o.z, 1); assert.equal(o.side, 1);
  o = W.wallOut(w, 1, -0.4, 0.5); near(o.z, -1); assert.equal(o.side, -1);
  o = W.wallOut(w, 1, -0.4, 0.5, 1); near(o.z, 1); // 밀려가는 벽은 한쪽으로만 내보낸다
  o = W.wallOut(w, 3.5, 0, 0.5); near(o.x, 4); near(o.z, 0); assert.equal(o.side, 0);
  // 벽을 향해 곧장 걷는 것은 넘지 못한다: 0.1 m씩 200걸음
  let x = 0.7, z = -4; for (let i = 0; i < 200; i++) { z += 0.1; const q = W.wallOut(w, x, z, 0.5); if (q) { x = q.x; z = q.z; } } assert.ok(z <= -1 + 1e-9, '벽을 넘었다 ' + z);
  // 비스듬히 걸으면 벽을 따라 미끄러져 끝을 돌아 나간다
  x = 0; z = -4; for (let i = 0; i < 400; i++) { x += 0.06; z += 0.08; const q = W.wallOut(w, x, z, 0.5); if (q) { x = q.x; z = q.z; } } assert.ok(z > 1 && x > 3, `돌아가지 못했다 ${x}, ${z}`);
});
test('한꺼번에 서 있는 벽은 둘까지, 큰 적은 막지 못한다 (표의 값)', () => { assert.equal(W.WALLS.max, 2); assert.ok(W.WALLS.giant > 0.72 && W.WALLS.giant <= 1.7); });
console.log(`${n}개 모두 확인`);
