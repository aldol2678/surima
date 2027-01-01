'use strict';
/* 영역 7 반증용: 7-01(브라우저가 스스로 보낸 blur로), 7-02(버튼에 닿은 사건을 적어서, 마탑 홀까지), 7-03(실제 일시정지에서)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-verify-input.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  { // 7-01. 시험 도구의 초점 흉내를 끄고 다른 탭으로 옮긴다. blur를 손으로 보내지 않는다
    const p = await open({ clock: 'real', vp: { width: 1100, height: 680 } }); await H.play(p); await p.waitForTimeout(400);
    await p.evaluate(() => { window.__ev = []; addEventListener('blur', () => __ev.push('blur')); document.addEventListener('visibilitychange', () => __ev.push(document.visibilityState)); document.addEventListener('pointerlockchange', () => __ev.push(document.pointerLockElement ? '잠금' : '풀림')); });
    const c = await p.context().newCDPSession(p); await c.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    const st = () => p.evaluate(() => ({ playing, locked, freeMouse, paused: !pauseOverlay.classList.contains('hidden'), ev: __ev.join(), held: Object.keys(keys).filter(k => keys[k]).join(), x: player.pos.x, z: player.pos.z, hasFocus: document.hasFocus() }));
    const two = async () => { const a = await st(); await p.waitForTimeout(2000); const b = await st(); return Math.hypot(a.x - b.x, a.z - b.z).toFixed(1) + 'm'; };
    for (const key of ['w', 'c']) {
      await p.evaluate(() => { __ev.length = 0; }); await p.keyboard.down(key); await p.waitForTimeout(400);
      const q = await p.context().newPage(); await q.goto('about:blank'); await q.bringToFront(); await p.waitForTimeout(600); const mid = await st();
      await q.keyboard.up(key); await p.bringToFront(); await p.waitForTimeout(1500); await q.close(); const back = await st();
      log('7-01', key, '떠난 동안', JSON.stringify(mid)); log('   돌아와', JSON.stringify(back));
      if (back.paused) await p.click('#resume-btn'); await p.waitForTimeout(500); log('   손을 뗀 채 2초', await two(), JSON.stringify(await st())); await p.keyboard.press(key);
    }
    // 7-03. 글쇠만으로: 마우스 잠금을 풀어 생긴 진짜 일시정지에서 Space와 Enter
    await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(300); await p.evaluate(() => freePause());
    const foc = () => p.evaluate(() => (document.activeElement.id || document.activeElement.tagName) + ' playing=' + playing + ' 메뉴=' + Journey.busy);
    log('7-03 일시정지', await foc()); await p.keyboard.press('Space'); await p.waitForTimeout(500); log('   계속하기에서 Space 뒤', await foc());
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); log('   Tab 두 번', await foc()); await p.keyboard.press('Space'); await p.waitForTimeout(400); log('   Space 뒤', await foc()); await p.keyboard.press('Enter'); await p.waitForTimeout(400); log('   Enter 뒤', await foc()); await p.close();
  }
  { // 7-02
    const p = await open({ clock: 'fake', vp: { width: 390, height: 844 }, touch: true }); await H.enterField(p); await p.evaluate(() => { __T.prepareCircle(9); __T.frames(20); });
    const c = await p.context().newCDPSession(p), T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
    const mid = s => p.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : document.querySelectorAll('#hall-ui button')[s]; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
    const tap = async (s, stick) => {
      const [x, y] = await mid(s), j = await mid('#joystick');
      await p.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : document.querySelectorAll('#hall-ui button')[s]; window.__ev = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'click']) e.addEventListener(k, () => __ev.push(k), { capture: true }); }, s);
      if (stick) { await T('touchStart', [[1, ...j]]); await T('touchMove', [[1, j[0], j[1] - 50]]); await p.evaluate(() => __T.frames(5)); }
      const base = stick ? [[1, j[0], j[1] - 50]] : []; await T('touchStart', [...base, [2, x, y]]); await p.waitForTimeout(90); await T('touchEnd', [[2, x, y]]); await p.waitForTimeout(350);
      const r = await p.evaluate(() => { __frame(); return { ev: __ev.join(), mag: joyVec.mag, broom: !!FieldView.field.broom, growth: Growth.busy, tower: FieldView.inTower() }; });
      if (stick) { await T('touchEnd', [[1, j[0], j[1] - 50]]); await p.waitForTimeout(80); } return JSON.stringify(r);
    };
    const back = () => p.evaluate(() => { if (Growth.busy) Growth.close(); locked = false; playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); if (FieldView.field.broom) FieldView.toggleBroom(); __T.frames(40); });
    for (const s of ['#growth-broom', '#gear-open', '#growth-open']) { log('7-02', s, '쥔 채', await tap(s, true)); await back(); log('     그냥', await tap(s, false)); await back(); }
    await p.evaluate(() => { player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !FieldView.inTower(); i++) __frame(50); keys.KeyW = false; __T.frames(60); });
    log('마탑 안', await p.evaluate(() => FieldView.inTower() + ' ' + [...document.querySelectorAll('#hall-ui button')].map(b => b.checkVisibility() + ':' + b.textContent.trim().slice(0, 8)).join(' | ')));
    for (const i of [0, 3]) { log('     홀 단추', i, '쥔 채', await tap(i, true)); await back(); log('     그냥', await tap(i, false)); await back(); }
    await p.close();
  }
});
