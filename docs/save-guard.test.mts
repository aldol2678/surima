/* 탭 두 개: 옛 기억을 가진 탭이 다른 탭의 진행을 덮지 않는가 (src/journey-rules.ts의 guardStorage) */
import test from 'node:test';
import assert from 'node:assert/strict';
import J from '../src/journey-rules.ts';

const W = J.WORKSHOP_KEY, Q = J.KEY, R = J.REWARD_KEY;
function shared() {
  const disk = new Map([[W, 'w0'], [Q, 'q0']]);
  let lostReply = false;
  const raw = {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem(k: string, v: string) { disk.set(k, v); if (lostReply) throw Error('lost response'); },
    removeItem(k: string) { disk.delete(k); }
  };
  const tab = () => { const t = { lost: 0 }, g = J.guardStorage(raw, () => { t.lost++; }); return Object.assign(t, { g, s: J.createRewardStore(g) }); };
  return { disk, raw, tab, reply(bad: boolean) { lostReply = bad; } };
}
test('혼자 쓰는 탭은 몇 번이고 저장한다', () => {
  const { disk, tab } = shared(), a = tab();
  for (let i = 1; i < 4; i++) { a.s.setItem(W, 'w' + i); a.s.setItem(Q, 'q' + i); assert.equal(a.s.batch(() => { a.s.setItem(W, 'W' + i); a.s.setItem(Q, 'Q' + i); }), true); }
  assert.deepEqual([disk.get(W), disk.get(Q), disk.has(R), a.lost], ['W3', 'Q3', false, 0]);
});
test('나중 탭이 저장하면 먼저 연 탭은 하나씩도 묶어서도 쓰지 못하고, 한 번만 알린다', () => {
  const { disk, tab } = shared(), a = tab(), b = tab();
  b.s.setItem(W, 'w-b'); b.s.setItem(Q, 'q-b');
  assert.throws(() => a.s.setItem(W, 'w-a'));
  assert.throws(() => a.s.setItem(Q, 'q-a'));
  assert.equal(a.s.batch(() => { a.s.setItem(W, 'w-a'); a.s.setItem(Q, 'q-a'); }), false);
  assert.equal(a.s.retry(), false);
  assert.deepEqual([disk.get(W), disk.get(Q), disk.has(R), a.lost, b.lost], ['w-b', 'q-b', false, 1, 0]);
});
test('어느 탭이 먼저든 저장한 쪽이 남고, 새로 연 탭은 이어서 쓴다', () => {
  const { disk, tab } = shared(), a = tab(), b = tab();
  a.s.setItem(W, 'w-a');
  assert.throws(() => b.s.setItem(W, 'w-b'));
  const c = tab(); c.s.setItem(W, c.s.getItem(W) + '+c');
  assert.deepEqual([disk.get(W), b.lost, c.lost], ['w-a+c', 1, 0]);
});
test('의뢰만 바뀌어도 알림을 받으면 멈춘다', () => {
  const { tab } = shared(), a = tab(), b = tab();
  assert.equal(a.g.check(), true);
  b.s.setItem(Q, 'q-b');
  assert.equal(a.g.check(), false);
  assert.throws(() => a.s.setItem(Q, 'q-a'));
});
test('사이트 데이터를 지운 것은 다른 탭의 진행이 아니다. 지운 뒤 다른 탭이 쓰면 멈춘다', () => {
  const { disk, tab } = shared(), a = tab();
  disk.clear(); a.s.setItem(W, 'w-a');
  assert.deepEqual([disk.get(W), a.lost], ['w-a', 0]);
  disk.clear(); disk.set(Q, 'q-b'); assert.equal(a.g.check(), false);
});
test('다른 탭이 남긴 복구 기록을 덮지 않는다', () => {
  const { disk, tab } = shared(), a = tab();
  disk.set(R, JSON.stringify({ v: 1, values: { [W]: 'w-b' } }));
  try { a.s.setItem(W, 'w-a'); } catch { /* 멈추면 된다 */ }
  assert.equal(a.lost, 1);
  assert.equal(J.createRewardStore(shared().raw).getItem(W), 'w0');
  assert.match(disk.get(R) || disk.get(W)!, /w-b/);
});
test('쓰고 나서 오류로 답해도 내 쓰기를 남의 것으로 여기지 않는다. 다른 키는 살피지 않는다', () => {
  const { disk, raw, tab, reply } = shared(), a = tab();
  reply(true); assert.throws(() => a.s.setItem(W, 'w1')); reply(false);
  a.s.setItem(W, 'w2'); raw.setItem('other', 'x'); a.s.setItem('other', 'y'); a.s.setItem(W, 'w3');
  assert.deepEqual([disk.get(W), disk.get('other'), a.lost], ['w3', 'y', 0]);
});
