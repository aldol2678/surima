'use strict';
/* 7-09: 설정에서 글쇠를 바꿔도 제목의 필드 안내는 처음 글쇠를 적는다.
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/7-guide-keys.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 1100, height: 680 } });
  await H.enterField(p); await p.evaluate(() => { Settings.page = 'keys'; Journey.show('set'); });
  for (const [id, key] of [['front', 'o'], ['map', 'n']]) { await p.click(`#jn-win [data-set=key][data-val=${id}]`); await p.keyboard.press(key); await p.waitForTimeout(80); }
  log('설정에서 바꾼 것:', await p.evaluate(() => JSON.stringify(Settings.book.bind)), '| 들판 안내 줄:', await p.evaluate(() => { Journey.close(); __T.frames(10); return [...document.querySelectorAll('body *')].filter(e => e.children.length > 3 && /이동.*모아 시전/.test(e.textContent) && e.textContent.length < 120).map(e => e.textContent)[0]; }));
  await p.reload(); await p.waitForTimeout(1500); await p.click('#sr-guide'); await p.waitForTimeout(150);
  log('제목 필드 안내:', await p.evaluate(() => [...document.querySelectorAll('#sr-dialog .pc-only b')].map(b => b.textContent + '=' + b.nextElementSibling.textContent).filter(t => /이동|지도/.test(t)).join(' | ')));
});
