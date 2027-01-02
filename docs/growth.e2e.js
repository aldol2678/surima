// node docs/growth.e2e.js — 본편의 전투 판정에서 마탑, 저장 복구까지 이어 본다.
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function main() {
  const browser = await B.launch(), server = await B.serve({ fieldOnly:true });
  try {
    const p = await B.open(browser, server.url, { fieldOnly:true });
    const hunt = () => p.evaluate(() => {
      canvas.requestPointerLock = () => {};
      __seed(11); enterField(); locked = playing = started = true;
      document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
      for (let i = 0; i < 5; i++) __frame();
      // 거인까지 첫 들녘만. 같은 적에게 두 번째 타격이 들어가도 한 번만 센다.
      for (const f of run.foes.filter(f => f.hz < 300)) {
        run.wound(f, 9999, 'craft', 0, 0, 0);
        run.wound(f, 9999, 'craft', 0, 0, 0);
      }
      __frame(); __frame();
      Growth.open();
      return [run.stats.kills, Growth.state().xp10, Growth.state().circle, Growth.editable()];
    });
    const click = selector => p.evaluate(s => document.querySelector(s).click(), selector);
    const snapshot = () => p.evaluate(() => [Growth.state(), Growth.mats(), Growth.sandbox()]);
    const promote = '#growth-win [data-do=promote]', cast = '#gt-actions button';
    assert.deepEqual(await hunt(), [18,2655,1,true]);
    assert.deepEqual(await p.evaluate(() => [Growth.level().level,Growth.level().left,Growth.state().circle]),[7,6,1]);
    const before = await snapshot();
    await click(promote); await click('#growth-trial [data-gt=leave]');
    assert.deepEqual(await snapshot(), before, '취소한 시험이 저장을 바꿈');
    await click(promote);
    await p.evaluate(() => __frame(770)); // 흰 조준선이 금 간 받침에 들어온 때
    await click(cast);
    await p.waitForTimeout(550); // 기둥이 넘어지는 연출은 실제 시간으로 500ms
    assert.equal(await p.textContent('#gt-goal'), '시험 통과');
    await click(cast);
    await click('#growth-win [data-do=stat][data-val=hp][data-delta="1"]');
    assert.deepEqual(await p.evaluate(() => [Growth.state().circle, FieldView.field.maxHp()]), [2,108]);

    // 체험을 켜면 본 캐릭터가 땅에 남긴 재료는 본 가방에 들어간다. 그 밖에는 하나도 달라지지 않는다.
    const saved = await snapshot(), ground = await p.evaluate(() => FieldView.field.drops.map(d => d.cat));
    assert.ok(ground.length > 0);
    for (const cat of ground) saved[1][cat] = (saved[1][cat] || 0) + 1;
    await click('#growth-win [data-do=preview]');
    assert.deepEqual(await p.evaluate(() => [Growth.sandbox(), Growth.level().level,Growth.level().left]),[true,30,29]);
    assert.equal(await p.locator('#growth-win [data-val=gear]').count(),0);
    await click('#growth-win [data-do=group][data-val=전투]');
    await click('#growth-win [data-do=stat][data-val=armor][data-delta="1"]');
    assert.equal(await p.evaluate(() => Growth.stats().armor),2.5);
    // 작은 화면에서 목록과 상세를 오가도 검색어, 필터, 보던 위치를 지킨다.
    const menu = (action, id) => click(`#growth-win [data-do="${action}"][data-val="${id}"]`);
    const count = () => p.locator('#growth-win [data-do=spell]').count();
    const input = value => p.evaluate(value => {
      const box = document.querySelector('#growth-search');
      box.value = value;
      box.dispatchEvent(new Event('input', {bubbles:true}));
    }, value);
    const vp = p.viewportSize();
    await p.setViewportSize({width:390, height:844});
    await menu('tab','book'); await menu('filter','all');
    assert.equal(await count(), 164);
    const y = await p.evaluate(() => {
      document.querySelector('[data-do=spell][data-val=s036]').scrollIntoView({block:'center'});
      return document.querySelector('#growth-pages').scrollTop;
    });
    assert.ok(y > 0);
    await menu('spell','s036');
    assert.ok(await p.locator('#growth-win .gr-back').isVisible());
    assert.ok(await p.locator('#growth-win .gr-list').isHidden());
    await menu('back','');
    assert.equal(await p.evaluate(() => document.querySelector('#growth-pages').scrollTop), y);
    await input('불꽃 탄');
    assert.equal(await count(), 1);
    await menu('spell','s001');
    await menu('slot','s001');
    assert.equal(await p.evaluate(() => loadout[0].skill.id), 's001');
    await menu('slot','');
    assert.equal((await snapshot())[0].bookSlots[0], null);
    await menu('back','');
    assert.equal(await p.inputValue('#growth-search'), '불꽃 탄');
    await input('가르기');
    assert.equal(await count(),1);
    await menu('spell','s036'); await menu('slot','s036');
    assert.equal(await p.evaluate(() => loadout[0].skill.id), 's036');
    await p.setViewportSize(vp);
    await click('#growth-win [data-do=restore]');
    assert.deepEqual(await snapshot(), saved, '체험 스탯·마법·재료가 본편에 섞임');
    assert.equal(await p.evaluate(() => Growth.level().left),5);
    await click('#growth-win [data-do=gate][data-val=s036]');
    assert.ok((await p.textContent('#growth-win .gr-detail')).includes('6서클'));
    assert.equal(await p.locator('#growth-win [data-do=slot]').count(),0);
    await p.reload();
    await B.wait(p, () => typeof physReady !== 'undefined' && physReady);
    assert.deepEqual(await snapshot(), saved, '저장 복원 결과가 다름');

    assert.deepEqual(await hunt(), [18,5310,2,true]);
    await click(promote);
    for (const key of [1,2,1,3,1,4]) await click('#gt-actions [data-gt="' + key + '"]');
    await click(cast);
    assert.deepEqual(await p.evaluate(() => [Growth.state().circle, Growth.state().job, Growth.stats().hp]), [3,null,108]);
    assert.deepEqual(p.logs.filter(line => line.startsWith('pageerror:')), []);
    console.log('통과 · 들녘 두 바퀴 531 XP, 2·3서클 시험, 스탯, 마법 검색과 장착·해제, 체험 종료와 저장 복원');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
