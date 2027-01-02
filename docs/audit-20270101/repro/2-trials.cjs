'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-trials.cjs
   진짜 시계에서 1서클 → 9서클의 승급 시험 여덟, 전직 시험, 9서클 대마법 시험을 차례로 실제로 통과하고, 저장했다 다시 열어 비교한다. */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'real' });
  await p.evaluate(() => { const g = shopSave().growth; g.xp10 = 160000; saveShop(false); JourneyRules.skip(Journey.save()); });
  await H.play(p); await p.keyboard.press('KeyU'); await p.waitForSelector('#growth-win');
  // 자동 조작: 화면에 보이는 것만 보고 단추를 누른다
  await p.evaluate(() => {
    let last = 0; const press = b => { if (b && performance.now() - last > 60) { last = performance.now(); b.click(); } };
    window.__rain = 0;
    (function loop() {
      requestAnimationFrame(loop);
      const d = document.querySelector('#growth-trial'); if (!d) { __rain = 0; return; }
      const b = [...d.querySelectorAll('#gt-actions button')], note = d.querySelector('#gt-actions').getAttribute('aria-label') || '';
      if (d.dataset.success) return press(b[0]);
      if (b[0]?.textContent.includes('물보라')) return press(b[[0, 1, 0, 2, 0, 3][__rain++ % 6]]);
      if (b[3]?.textContent.includes('초기화')) return press(b[[0, 1, 2, 2, 0, 1][__rain++ % 6]]);
      if (/^(왼쪽|가운데|오른쪽)이|^가운데가/.test(note)) { const i = note.startsWith('왼') ? 0 : note.startsWith('가') ? 1 : 2; if (b[i].getAttribute('aria-pressed') !== 'true') press(b[i]); return; }
      if (b.length === 1 && (b[0].textContent.includes('시작') || d.classList.contains('gt-in-range'))) press(b[0]);
    })();
  });
  const state = () => p.evaluate(() => { const g = Growth.state(); return { c: g.circle, job: g.job, branch: g.branch, masters: g.masters, note: document.querySelector('#growth-note')?.textContent, trial: !!document.querySelector('#growth-trial') }; });
  const exam = async (name, start) => { const t = Date.now(); await start(); await p.waitForSelector('#growth-trial'); await p.waitForFunction(() => !document.querySelector('#growth-trial'), null, { polling: 100, timeout: 60000 }); log(name, ((Date.now() - t) / 1000).toFixed(1) + '초', JSON.stringify(await state())); };
  const promote = (to) => async () => { if (to) await p.selectOption('#growth-target', to); await p.click('#growth-win [data-do=promote]'); };
  const job = (j, b) => async () => { await p.click('#growth-win nav [data-val=job]'); await p.click(`#growth-win [data-do=pick-job][data-val=${j}]`); if (b) await p.click(`#growth-win [data-do=pick-branch][data-val=${b}]`); await p.click('#growth-win [data-do=job]'); };
  await exam('2서클', promote()); await exam('3서클', promote());
  await exam('시간술사 전직', job('time-mage'));
  await exam('4서클', promote()); await exam('5서클', promote()); await exam('6서클(운명)', promote('fate'));
  await exam('갈래 변경(회귀)', job('time-mage', 'recall'));
  await exam('7서클', promote()); await exam('8서클', promote()); await exam('9서클', promote());
  await exam('원소의 길로', job('origin'));
  await p.click('#growth-win nav [data-val=growth]');
  await exam('스승과 겨루기', () => p.click('#growth-win [data-do=master]'));
  const before = await p.evaluate(() => JSON.stringify(Growth.state()));
  await p.reload(); await H.ready(p);
  log('다시 열어도 같은가', before === await p.evaluate(() => JSON.stringify(shopSave().growth)));
  log('오류 기록', JSON.stringify(p.logs.slice(0, 5)));
});
