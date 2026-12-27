import test from 'node:test';
import assert from 'node:assert/strict';
import J from '../src/journey-rules.ts';

const W = J.WORKSHOP_KEY, Q = J.KEY, E = 'wizard-sandbox:exp:v1', R = J.REWARD_KEY;
function fixture() {
  const disk = new Map([[W,'old-shop'],[Q,'old-journey'],[E,'old-evidence']]);
  let fail = '', after = false, removeFail = false, all = false;
  const raw = {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem(k: string,v: string) {
      if ((k === fail || all) && !after) throw Error('quota');
      disk.set(k,v);
      if ((k === fail || all) && after) throw Error('lost response');
    },
    removeItem(k: string) { if (removeFail && k === R) throw Error('remove failed'); disk.delete(k); }
  };
  const change = (k='', post=false, rm=false, every=false) => {fail=k;after=post;removeFail=rm;all=every;};
  return {disk,raw,change};
}
function win(s: ReturnType<typeof J.createRewardStore>) {
  return s.batch(()=>{s.setItem(Q,'win1');s.setItem(W,'xp+150 gold+120 choice1');s.setItem(E,'rubbing');});
}
function expected(s: ReturnType<typeof J.createRewardStore>) {
  assert.equal(s.getItem(Q),'win1');assert.equal(s.getItem(W),'xp+150 gold+120 choice1');assert.equal(s.getItem(E),'rubbing');
}
for (const failure of [W,Q,E,R,'']) {
  for (const after of [false,true]) test('reward '+failure+' post='+after,()=>{
    const {disk,raw,change}=fixture();change(failure,after);
    let s=J.createRewardStore(raw);
    const ok=win(s);
    if (failure===R && !after) {
      assert.equal(ok,false);
      assert.equal(disk.get(Q),'old-journey');assert.equal(disk.get(W),'old-shop');assert.equal(disk.get(E),'old-evidence');
      assert.equal(s.uncommitted,true);
      // Abrupt termination before the first durable write: neither half advanced.
      assert.equal(J.createRewardStore(raw).getItem(Q),'old-journey');
      change(); assert.equal(s.retry(),true);
    } else assert.equal(ok,true);
    // A fresh browser can read both halves even while a mirror cannot be written.
    s=J.createRewardStore(raw);expected(s);expected(J.createRewardStore(raw));
    change();s=J.createRewardStore(raw);expected(s);
    assert.equal(disk.has(R),false);
  });
}
test('journal cleanup failure cannot replay an older reward over a new purchase/quest',()=>{
  const {disk,raw,change}=fixture();change('',false,true);
  let s=J.createRewardStore(raw);assert.equal(win(s),true);
  s.setItem(W,'xp+150 gold spent choice claimed');s.setItem(Q,'win1 quest claimed');
  s=J.createRewardStore(raw);assert.equal(s.getItem(W),'xp+150 gold spent choice claimed');
  assert.equal(s.getItem(Q),'win1 quest claimed');
  change();s=J.createRewardStore(raw);assert.equal(s.getItem(W),'xp+150 gold spent choice claimed');assert.equal(disk.has(R),false);
});
test('second victory while mirror is down persists latest snapshot exactly once',()=>{
  const {raw,change}=fixture();change(W);
  let s=J.createRewardStore(raw);assert.equal(win(s),true);
  assert.equal(s.batch(()=>{s.setItem(Q,'win2');s.setItem(W,'xp+300 gold+240 choice1');}),true);
  s=J.createRewardStore(raw);assert.equal(s.getItem(Q),'win2');assert.equal(s.getItem(W),'xp+300 gold+240 choice1');
  change();assert.equal(J.createRewardStore(raw).getItem(W),'xp+300 gold+240 choice1');
});
test('all writes unavailable: old pair is retained, retry commits without recomputing',()=>{
  const {disk,raw,change}=fixture();change('',false,false,true);
  const s=J.createRewardStore(raw);assert.equal(win(s),false);
  assert.equal(disk.get(W),'old-shop');assert.equal(disk.get(Q),'old-journey');
  change();assert.equal(s.retry(),true);expected(J.createRewardStore(raw));
});
test('unrelated keys remain ordinary and old saves are not migrated on read',()=>{
  const {disk,raw}=fixture();const s=J.createRewardStore(raw);
  assert.equal(s.getItem(W),'old-shop');assert.equal(disk.has(R),false);
  s.setItem('settings','new');assert.equal(disk.get('settings'),'new');
  assert.equal(s.getItem(Q),'old-journey');
});
test('rollback and deletion while mirror pending cannot be overwritten on reload',()=>{
  const {raw,change}=fixture();change(W);
  let s=J.createRewardStore(raw);assert.equal(win(s),true);
  s.setItem(W,'old-shop');s.removeItem(Q);
  s=J.createRewardStore(raw);assert.equal(s.getItem(W),'old-shop');assert.equal(s.getItem(Q),null);
  change();s=J.createRewardStore(raw);assert.equal(s.getItem(W),'old-shop');assert.equal(s.getItem(Q),null);
});
