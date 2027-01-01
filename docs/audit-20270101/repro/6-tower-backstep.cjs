/* 점검 6: 마탑 방에서 뒷걸음(S 또는 조이스틱 아래)으로 나오면 홀에 멈추지 않고 마을까지 밀려난다.
   돌아서서 W로 나오면 홀에서 시야가 뒤집혀, 누르고 있던 W가 맞은편 방으로 데려간다.
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-tower-backstep.cjs */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake' });
  await p.evaluate(() => __T.prepareCircle(9)); await H.enterField(p);
  const go = async (lv, id, key, yaw) => { await p.evaluate(({ lv, id, yaw }) => {
    canvas.requestPointerLock = () => { locked = playing = true; document.body.classList.add('playing'); };
    const V = FieldView, press = c => { window.dispatchEvent(new KeyboardEvent('keydown', { code: c, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: c })); };
    if (V.inTower()) press('Backspace'); player.pos.set(2, 1.7, -43); player.vel.set(0, 0, 0); __T.frames(15); press('KeyE'); __T.frames(30);
    press('KeyR'); const sel = document.querySelector('#lift-level'); sel.value = String(lv); sel.onchange(); document.querySelector(`#tower-lift [data-room="${id}"]`).click(); __T.frames(90);
    player.yaw = yaw; }, { lv, id, yaw });
    await p.keyboard.down(key); // 진짜 글쇠를 한 번 누르고 떼지 않는다
    const r = await p.evaluate(() => { const V = FieldView, out = []; let was = '';
    for (let i = 0; i < 240; i++) { __frame(); const k = V.inTower() ? V.towerLevel() + '층 ' + V.towerRoom() : '마을'; if (k !== was) { out.push((i / 60).toFixed(2) + '초 ' + k); was = k; } if (k === '마을') break; }
    return out.join(' → '); }); await p.keyboard.up(key); return r; };
  for (const [lv, id] of [[1, 'study'], [3, 'time-mage'], [9, 'study']]) log(`${lv}층 ${id}, 들어온 방향 그대로 S를 누르고 있기:`, await go(lv, id, 'KeyS', 0));
  log('3층 time-mage, 돌아서서 W를 누르고 있기:', await go(3, 'time-mage', 'KeyW', Math.PI));
});
