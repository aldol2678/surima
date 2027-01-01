/* 점검 6: 땅은 마을에 "들어서는 순간"에만 메워진다. 그 뒤에 떨어진 유성의 분화구는 마을에 있어도, 마탑을 다녀와도,
   일시정지의 '마을로 돌아가기'를 눌러도 남는다. 나갔다 들어와야 메워진다.
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-crater-stays.cjs */
require('../harness.cjs').run(async ({ open, log }) => {
  const M = await import('../../meteor.bots.mts'), p = await open({ clock: 'fake' }); await M.enter(p);
  const r = await p.evaluate(() => {
    const V = FieldView, o = {}, walk = (x, z, n, until) => { let i = 0; for (; i < n && !(until && until()); i++) { __T.walk(x - player.pos.x, z - player.pos.z); V.field.hp = 100; __frame(); } __T.walk(0, 0); return i; };
    const press = c => { window.dispatchEvent(new KeyboardEvent('keydown', { code: c, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: c })); };
    JourneyRules.skip(Journey.save()); at(3, 57); __T.frames(20); const s = fire(4, 66), deep = () => +V.low(s[0], s[1]).toFixed(1);
    o['마을 안까지(초)'] = +(walk(2, 35, 300, () => V.atHome()) / 60).toFixed(2); walk(2, 35, 300); o['유성이 떨어진 뒤'] = deep(); o['마을 안인가'] = V.atHome();
    __T.frames(1800); o['마을에서 30초 뒤'] = deep(); player.pos.set(2, 1.7, -43); __T.frames(15); press('KeyE'); __T.frames(30); o['마탑에 들어갔나'] = V.inTower(); press('Backspace'); __T.frames(30); o['마탑을 다녀온 뒤'] = deep();
    V.goHome(); __T.frames(30); o["'마을로 돌아가기' 뒤"] = deep(); walk(4, 58, 300, () => !V.atHome()); __T.frames(5); walk(2, 35, 300); o['걸어 나갔다 들어온 뒤'] = deep(); return o;
  });
  for (const k in r) log(k + ':', r[k]);
});
