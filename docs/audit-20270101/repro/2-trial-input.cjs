'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-trial-input.cjs
   시험 창의 입력: 그림을 누른 뒤 숫자 키, Enter 누르고 있기, 통과 화면에서 Esc, 세 번 맞고 다시, 폰 크기에서 단추가 보이는가 */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs');
  const set = (p, c) => p.evaluate(c => { const r = GrowthRules.create(Growth.data, Growth.eq.data), g = r.fresh(); if (c > 1) r.apply(g, 'preview', c); else g.xp10 = 1200; shopSave().growth = g; saveShop(false); }, c);
  const again = async (p, c) => { await set(p, c); if (await p.$('#growth-win')) await p.evaluate(() => Growth.close()); await p.evaluate(() => Growth.open()); await p.waitForSelector('#growth-win'); await p.click('#growth-win [data-do=promote]'); await p.waitForSelector('#growth-trial'); };
  const goal = p => p.evaluate(() => [document.querySelector('#gt-goal')?.textContent, document.querySelector('#gt-note')?.textContent, document.activeElement.tagName].join(' | '));
  const circle = p => p.evaluate(() => Growth.state().circle);
  {
    const p = await open({ clock: 'real' }); await p.evaluate(() => JourneyRules.skip(Journey.save())); await H.play(p);
    await again(p, 2);
    await p.keyboard.press('1'); log('3서클: 숫자 1 →', await goal(p));
    await p.keyboard.press('2'); log('       숫자 2 →', await goal(p));
    await p.click('#growth-trial svg[viewBox="0 0 600 252"]'); log('       그림을 누름 →', await goal(p));
    await p.keyboard.press('1'); log('       숫자 1 →', await goal(p));
    await p.keyboard.press('3'); log('       숫자 3 →', await goal(p));
    await p.keyboard.press('Escape'); log('       Esc → 시험 창', !!await p.$('#growth-trial'), '서클', await circle(p));
    await again(p, 3);
    await p.keyboard.down('Enter'); const t = Date.now(); let n = 0;
    while (Date.now() - t < 20000 && await p.$('#growth-trial')) { await p.keyboard.down('Enter'); n++; await H.sleep(33); }
    await p.keyboard.up('Enter'); log('4서클(세 번 맞히기): Enter를 누르고만 있음 →', ((Date.now() - t) / 1000).toFixed(1) + '초', '되풀이', n, '시험 창', !!await p.$('#growth-trial'), '서클', await circle(p));
    await again(p, 1);
    await p.waitForFunction(() => { if (document.querySelector('#growth-trial.gt-in-range')) { document.querySelector('#gt-actions button').click(); return true; } }, null, { timeout: 6000 });
    await p.waitForFunction(() => document.querySelector('#growth-trial')?.dataset.success, null, { polling: 50 });
    log('2서클: 통과 화면 →', await goal(p)); await p.keyboard.press('Escape'); await H.sleep(100);
    log('       Esc → 시험 창', !!await p.$('#growth-trial'), '서클', await circle(p), '안내', JSON.stringify(await p.textContent('#growth-note')));
    await again(p, 7); await p.click('#gt-actions button');
    // 빈 자리는 늘 다른 칸이라 가만히 있으면 맞는다
    await p.waitForFunction(() => document.querySelector('#gt-actions button')?.textContent.includes('다시 도전'), null, { polling: 100, timeout: 20000 });
    log('8서클: 가만히 세 번 맞음 →', await goal(p)); await p.click('#gt-actions button'); await H.sleep(200); log('       다시 도전 →', await goal(p));
    await p.click('#growth-trial [data-gt=leave]'); await p.keyboard.press('Escape'); await H.sleep(300);
    log('       나가고 창 닫기 → 서클', await circle(p), '창', !!await p.$('#growth-win'), '놀이 중', await p.evaluate(() => playing));
    log('오류 기록', JSON.stringify(p.logs.slice(0, 4))); await p.context().close();
  }
  for (const vp of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }]) {
    const p = await open({ clock: 'real', vp, touch: true }); await p.evaluate(() => JourneyRules.skip(Journey.save())); await H.play(p, true);
    for (const c of [1, 2, 4, 6]) {
      await set(p, c); await p.evaluate(() => { if (Growth.busy) { Growth.close(); Growth.close(); } Growth.open(); document.querySelector('#growth-win [data-do=promote]').click(); });
      if (c === 6) await p.evaluate(() => document.querySelector('#gt-actions button').click());
      await H.sleep(150);
      const m = await p.evaluate(() => { const d = document.querySelector('#growth-trial'), r = d.getBoundingClientRect(), low = Math.max(...[...d.querySelectorAll('button')].map(b => b.getBoundingClientRect().bottom)); return { 창: [r.width | 0, r.height | 0], 넘침: d.scrollHeight - d.clientHeight, 단추끝: low | 0, 화면: innerHeight, 가로넘침: [...d.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent) }; });
      log(vp.width + 'x' + vp.height, (c + 1) + '서클', JSON.stringify(m));
      if (process.env.SHOT && (c === 2 || c === 6)) await p.screenshot({ path: `${process.env.SHOT}/t-${vp.width}-${c}.png` });
      await p.evaluate(() => Growth.close());
    }
    await p.context().close();
  }
});
