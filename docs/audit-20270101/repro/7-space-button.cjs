'use strict';
/* 7-03: 글쇠로 고른 제목·일시정지 단추가 Space로는 눌리지 않는다.
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-space-button.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 1100, height: 680 } });
  const press = async (sel, key) => { await p.evaluate(s => { window.__n = 0; const e = document.querySelector(s); e.addEventListener('click', () => __n++, { once: true, capture: true }); e.focus(); }, sel); await p.keyboard.press(key); await p.waitForTimeout(80); return p.evaluate(s => { const n = __n; const d = document.getElementById('sr-dialog'); if (d.open) d.close(); if (window.Journey && Journey.busy) Journey.close(); return (document.querySelector(s) ? '' : '없음 ') + (n ? '눌림' : '안 눌림'); }, sel); };
  log('제목 · 필드 안내  Space:', await press('#sr-guide', 'Space'), ' Enter:', await press('#sr-guide', 'Enter'));
  await H.enterField(p); await p.evaluate(() => { playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden'); });
  log('일시정지 · 설정  Space:', await press('#gfx-pause-btn', 'Space'), ' Enter:', await press('#gfx-pause-btn', 'Enter'));
});
