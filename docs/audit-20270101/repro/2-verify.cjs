'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-verify.cjs
   부분만: 끝에 1(거리와 마력), 2(시험), 3(칸)을 붙인다.
   영역 2 반증 담당의 다른 길 재현. 첫 부분은 고정 시계에서 실제 시전 위치와 마력을, 둘째 부분은 진짜 시계에서 화면 단추와 키만으로 시험·장착을 본다. */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), only = process.argv[2];
  if (!only || only === '1') {
    const p = await open({ clock: 'fake' });
    await p.evaluate(() => { __T.prepareCircle(9); window.__rules = {};
      for (const [n, R] of [['rain', RainRules], ['bolt', BoltRules]]) { const f = n === 'rain' ? 'createRain' : 'createBolt', old = R[f]; R[f] = (...a) => __rules[n] = old(...a); } });
    await H.enterField(p);
    log(JSON.stringify(await p.evaluate(() => {
      const R = GrowthRules.create(Growth.data, Growth.eq.data), F = FieldView.field, out = {};
      JourneyRules.skip(Journey.save());
      const put = (key, n = 10) => { const g = structuredClone(shopSave().growth); R.apply(g, 'reset'); if (key) for (let i = 0; i < n; i++) { const e = R.apply(g, 'stat', { key, delta: 1 }); if (e) throw Error(e); } shopSave().growth = g; syncLoadout(); FieldView.refreshStats(); };
      // 실제로 시전해서 정해진 자리까지의 거리. 적 없는 들길에서 먼 땅을 겨눈다
      const cast = spell => {
        const x = 6, z = 70 + 5 * (window.__turn = (window.__turn || 0) + 1); F.inVillage = false; player.pos.set(x, FieldView.low(x, z) + 1.7, z); player.vel.set(0, 0, 0); mana = 999;
        for (const r of Object.values(__rules)) { for (const k in r.rest) r.rest[k] = 0; }
        for (let i = 0; i < 200 && (__rules.rain.casting || __rules.bolt.casting); i++) __frame();
        __T.aim(player.pos.x + 60, FieldView.low(x, z), player.pos.z + 60); __T.look();
        FieldView.wild.down(spell, 'k'); __frame(); FieldView.wild.up('k'); const c = __rules.rain.casting || __rules.bolt.casting;
        return c ? +Math.hypot(c.spot.x - player.pos.x, c.spot.z - player.pos.z).toFixed(1) : 'x'; };
      for (const key of ['', 'reach']) { put(key); out['시전 거리 ' + (key || '0점')] = { 솟음: +(() => { const s = FieldView.spot({ form: 'erupt' }); return Math.hypot(s.x - player.pos.x, s.z - player.pos.z); })().toFixed(1), rain: cast('rain'), thunder: cast('thunder'), stone: cast('stone') }; }
      // 마력: 마지막 적이 진정된 순간(calm 0)부터 그대로 시간을 흘린다
      for (const n of [0, 8, 9, 10]) { put(n ? 'regen' : '', n); FieldView.wild.cancel(); for (let i = 0; i < 200 && (__rules.rain.casting || __rules.bolt.casting); i++) __frame(); F.inVillage = false; F.calm = 0; mana = 0; const row = []; for (let s = 0; s < 6; s++) { const m = mana; for (let i = 0; i < 30; i++) __frame(1000 / 60); row.push(+((mana - m) * 2).toFixed(2)); } out['회복/초 0.5초마다, 회복 ' + n + '점'] = row; }
      return out;
    }), null, 1)); log('오류', JSON.stringify((p.logs || []).slice(0, 3))); await p.context().close();
  }
  if (only === '1') return;
  const p = await open({ clock: 'real' });
  await p.evaluate(() => { shopSave().growth.xp10 = 160000; saveShop(false); JourneyRules.skip(Journey.save()); }); await H.play(p);
  const st = () => p.evaluate(() => { const g = Growth.state(); return `${g.circle}서클 ${g.job || '-'} 시험창:${!!document.querySelector('#growth-trial')} 안내:"${document.querySelector('#growth-note')?.textContent || ''}"`; });
  const trial = () => p.evaluate(() => ['#gt-goal', '#gt-help', '#gt-note'].map(s => document.querySelector(s)?.textContent).join(' | ') + ' | 단추: ' + [...document.querySelectorAll('#growth-trial button')].map(b => b.textContent).join(', '));
  const hold = async key => { const t = Date.now(); while (Date.now() - t < 25000 && await p.$('#growth-trial')) { await p.keyboard.down(key); await H.sleep(33); } await p.keyboard.up(key); return ((Date.now() - t) / 1000).toFixed(1) + '초'; };
  const promote = async () => { await p.click('#growth-win [data-do=promote]'); await p.waitForSelector('#growth-trial'); };
  await p.keyboard.press('KeyU'); await p.waitForSelector('#growth-win');
  if (only !== '3') {
  // 통과 화면에서 Esc
  await promote();
  await p.waitForFunction(() => { if (document.querySelector('#growth-trial.gt-in-range')) { document.querySelector('#gt-actions button').click(); return true; } });
  await p.waitForFunction(() => document.querySelector('#growth-trial')?.dataset.success);
  log('통과 화면:', await trial()); await p.keyboard.press('Escape'); await H.sleep(150); log('  Esc →', await st());
  // 누르고 있기와 마구 누르기
  await promote(); log('2서클 Space 누르고 있기(3초 이상 통과 못 하면 나감):'); { const t = Date.now(); while (Date.now() - t < 5000 && !await p.evaluate(() => document.querySelector('#growth-trial')?.dataset.success)) { await p.keyboard.down('Space'); await H.sleep(33); } log('  통과 화면', await p.evaluate(() => document.querySelector('#growth-trial')?.dataset.success || '아님')); await p.keyboard.up('Space'); await H.sleep(200); }
  if (await p.$('#growth-trial')) { const t = Date.now(); while (Date.now() - t < 15000 && await p.$('#growth-trial')) { await p.mouse.move(1, 1); await p.evaluate(() => document.querySelector('#gt-actions button')?.click()); await H.sleep(120); } log('  빠르게 거듭 누르기 →', await st()); }
  await promote(); log('3서클 안내:', await trial());
  for (const k of '121314') await p.keyboard.press(k); await p.click('#gt-actions button'); await H.sleep(100); log('  →', await st());
  if (only === '2') return;
  } else {
  await p.evaluate(() => { const r = GrowthRules.create(Growth.data, Growth.eq.data), g = Growth.state(); r.apply(g, 'promote'); r.apply(g, 'promote'); Growth.close(); });
  await H.sleep(300); await p.evaluate(() => Growth.open()); await p.waitForSelector('#growth-win'); }
  const job = async j => { await p.click('#growth-win nav [data-val=job]'); await p.click(`#growth-win [data-do=pick-job][data-val=${j}]`); await p.click('#growth-win [data-do=job]'); await p.waitForSelector('#growth-trial'); const s = await hold('Enter'); log('전직 시험, Enter 누르고 있기', s, '→', await st()); };
  const slot = () => p.evaluate(() => { syncLoadout(); return [0, 1, 2, 3].map(i => loadout[i]?.skill ? '마법서:' + loadout[i].skill.name : loadout[i] ? '공방:' + WorkshopRules.nameOf(WorkshopRules.find(shopSave(), loadout[i].id)) : '빈 칸').join(' / '); });
  await job('gravity-mage');
  log('처음 칸', await slot());
  await p.evaluate(() => Growth.act('slot', { slot: 0, id: 's042' })); log('무게 얹기를 1번에', await slot());
  await job('time-mage'); log('시간술사', await slot());
  await p.keyboard.press('Escape'); await H.sleep(300); await p.keyboard.press('KeyG'); await p.waitForSelector('#jn-win:not(.hidden)');
  const id = await p.evaluate(() => { const s = shopSave(); return (s.spells.find(q => !s.slots.includes(q.id)) || s.spells[1]).id; });
  await p.click(`#jn-win .jn-spells [data-do=sel][data-val="${id}"]`); await p.click('#jn-win [data-do=equip][data-val="0"]'); log('메뉴의 마법책에서 다른 공방 마법을 1번에 끼움', await slot());
  await p.keyboard.press('Escape'); await H.sleep(300); await p.evaluate(() => Growth.open());
  await p.waitForSelector('#growth-win'); await job('gravity-mage'); log('중력술사로 돌아옴', await slot());
  log('저장된 칸', await p.evaluate(() => JSON.stringify([Growth.state().bookSlots, shopSave().slots])));
  log('오류', JSON.stringify(p.logs.slice(0, 4)));
});
