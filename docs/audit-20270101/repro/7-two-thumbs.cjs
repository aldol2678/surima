'use strict';
/* 7-02: 조이스틱을 쥔 채 다른 손가락으로 들판 단추를 누르면 어느 것이 듣고 어느 것이 안 듣는가 (크로미움, 시험 시계)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-two-thumbs.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 390, height: 844 }, touch: true });
  await H.enterField(p); await p.evaluate(() => { __T.prepareCircle(9); __T.frames(20); });
  const c = await p.context().newCDPSession(p), on = {};
  const send = type => c.send('Input.dispatchTouchEvent', { type, touchPoints: Object.entries(on).map(([id, [x, y]]) => ({ id: +id, x, y })) });
  const down = (id, x, y) => { on[id] = [x, y]; return send('touchStart'); }, move = (id, x, y) => { on[id] = [x, y]; return send('touchMove'); }, up = id => { const [x, y] = on[id]; delete on[id]; return c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); };
  const mid = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
  const state = () => p.evaluate(() => { __frame(); return FieldView.field.broom ? '빗자루를 탐' : Growth.busy ? '성장·장비 창' : document.querySelector('#zone-map.on') ? '지도' : Journey.busy ? '메뉴' : '아무 일 없음'; });
  const clean = () => p.evaluate(() => { if (FieldView.map) FieldView.map.toggle(false); if (Growth.busy) Growth.close(); if (Journey.busy) Journey.close(); if (FieldView.field.broom) document.querySelector('#growth-broom').click(); locked = false; playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); __T.frames(40); });
  for (const [name, s] of [['마탑(성장)', '#growth-open'], ['장비', '#gear-open'], ['빗자루', '#growth-broom'], ['미니맵', '#field-map'], ['메뉴', '#jn-menu']]) {
    const out = [];
    for (const stick of [false, true]) {
      await clean(); const at = await mid(s); if (!at) { out.push('안 보임'); continue; }
      if (stick) { const [x, y] = await mid('#joystick'); await down(1, x, y); await move(1, x, y - 50); await p.evaluate(() => __T.frames(5)); }
      await down(2, at[0], at[1]); await p.waitForTimeout(80); await up(2); await p.waitForTimeout(350);
      out.push((stick ? '조이스틱을 쥔 채: ' : '그냥: ') + await state()); if (stick) { await up(1); await p.waitForTimeout(100); }
    }
    log(name.padEnd(7), '|', out.join(' | '));
  }
});
