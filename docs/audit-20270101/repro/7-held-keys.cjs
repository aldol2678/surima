'use strict';
/* 7-01: 걷는 글쇠를 누른 채 창을 바꾸면, 손을 뗀 뒤 돌아와도 저절로 걷는다.
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-held-keys.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'real', vp: { width: 1100, height: 680 } });
  await H.play(p); await p.waitForTimeout(500);
  const at = () => p.evaluate(() => [player.pos.x, player.pos.z]), held = () => p.evaluate(() => Object.keys(keys).filter(k => keys[k]).join() || '없음');
  const walk = async () => { const a = await at(); await p.waitForTimeout(2000); const b = await at(); return Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1) + 'm'; };
  log('아무것도 누르지 않은 2초 동안 움직인 거리:', await walk());
  for (const lost of [false, true]) {
    await p.keyboard.down('w'); await p.waitForTimeout(400);
    // 창이 바뀌면 브라우저는 blur를 보내고 마우스를 풀어 준다. 그 뒤에 뗀 글쇠는 다른 창으로 간다
    const q = lost ? await p.context().newPage() : null;
    await p.evaluate(() => { window.dispatchEvent(new Event('blur')); document.exitPointerLock(); });
    if (q) { await q.bringToFront(); await q.keyboard.up('w'); await p.bringToFront(); } else await p.keyboard.up('w');
    await p.waitForTimeout(1500); await p.click('#resume-btn'); await p.waitForTimeout(400);
    log(lost ? 'W를 다른 창에서 뗀 경우' : 'W를 이 창에서 뗀 경우(견줌)', '| 눌린 것으로 남은 글쇠:', await held(), '| 손을 뗀 채 2초 동안:', await walk());
    if (q) await q.close();
  }
  await p.keyboard.press('w'); log('W를 한 번 눌렀다 떼면 남은 글쇠:', await held());
});
