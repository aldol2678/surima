'use strict';
/* 마우스 고정을 거절하는 브라우저에서 들판에 들어가지는가. 진짜 시계.
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-pointer-refused.cjs */
require('../harness.cjs').run(async ({ open, log }) => {
  const look = p => p.evaluate(() => ({ menu: !startOverlay.classList.contains('hidden'), pause: !pauseOverlay.classList.contains('hidden'), playing, locked }));
  for (const how of ['그대로', 'reject', 'event', 'throw', 'none']) {
    const p = await open({ clock: 'real' });
    if (how !== '그대로') await p.evaluate(how => {
      const no = () => new DOMException('거절', 'NotAllowedError');
      canvas.requestPointerLock = how === 'none' ? undefined : () => {
        if (how === 'throw') throw no();
        setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 5);
        return how === 'reject' ? Promise.reject(no()) : undefined;
      };
    }, how);
    await p.click('#field-btn');
    const t = Date.now(); let ms = -1;
    while (Date.now() - t < 20000) { if ((await look(p)).playing) { ms = Date.now() - t; break; } await p.waitForTimeout(50); }
    const enter = await look(p); let paused = null, back = null;
    if (enter.playing && how !== '그대로') {
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); paused = await look(p);
      await p.click('#resume-btn'); await p.waitForTimeout(800); back = await look(p);
    }
    if (how === '그대로' && enter.locked) { // 붙잡은 채 B로 여정 창을 열고 닫는다
      const s = () => p.evaluate(() => [Journey.open, locked, playing, pauseOverlay.classList.contains('hidden')]);
      await p.keyboard.press('KeyB'); await p.waitForTimeout(1500); paused = await s();
      await p.keyboard.press('KeyB'); await p.waitForTimeout(3000); back = await s();
    }
    (log || console.log)(JSON.stringify({ how, ms, enter, paused, back }));
    await p.context().close();
  }
});
