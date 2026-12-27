'use strict';
// 본편 공방에서 직접 누른다. SHOT_DIR을 지정하면 같은 상태의 화면을 크기별로 남긴다.
const assert = require('node:assert/strict');
const path = require('node:path');
const B = require('./invasion.bot.js');
const shots = process.env.SHOT_DIR;
const phones = [[360, 640], [320, 568], [375, 667], [390, 844], [568, 320], [740, 360], [844, 390]];
const computers = [[1280, 720], [1440, 900]];
async function exercise(browser, url, touch) {
  const sizes = touch ? phones : computers;
  const [width, height] = sizes[0];
  const p = await B.open(browser, url, { fieldOnly: true, vp: { width, height }, touch });
  p.setDefaultTimeout(8000);
  const tick = (n = 4) => p.evaluate(n => { while (n--) __frame(); }, n);
  const press = async selector => {
    const b = p.locator(selector + ':visible');
    // 봇이 requestAnimationFrame을 고정하므로 Playwright의 안정화 대기를 생략한다.
    if (touch) await b.tap({ force: true });
    else await b.click({ force: true });
    await tick();
  };
  const button = (action, val) => '#ws-win [data-do="' + action + '"]' + (val == null ? '' : '[data-val="' + val + '"]');
  const hit = (a, v) => press(button(a, v));
  const snapshot = () => p.evaluate(() => JSON.stringify(shopSave()));
  const shot = async name => {
    if (!shots) return;
    await p.evaluate(() => { __draw(); return document.fonts.ready; });
    await p.screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png'), timeout: 30000 });
  };
  const measure = async name => {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height }); await tick();
      const r = await p.evaluate(() => {
        const q = s => document.querySelector('#ws-win ' + s);
        const all = s => [...document.querySelectorAll('#ws-win ' + s)];
        const roll = q('.ws-roll').getBoundingClientRect();
        const full = all('.ws-roll button').filter(b => {
          const a = b.getBoundingClientRect();
          return a.top >= roll.top && a.bottom <= roll.bottom + 0.1 &&
            b.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2));
        });
        const stats = all('.ws-nums b');
        return {
          list: Math.round(roll.height), full: full.length,
          preview: q('#ws-hole').clientHeight,
          clipped: all('[data-do=prop] small').filter(b => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).length,
          spill: stats.filter(b => b.scrollWidth > b.clientWidth + 1).length,
          vs: q('.ws-vs').clientHeight,
          count: all('[data-do=prop]').length
        };
      });
      console.log(name, width, JSON.stringify(r));
      await shot(name);
      assert.ok(r.preview >= 70 && r.vs && !r.spill && !r.clipped);
      if (name === 'props' && !touch) assert.equal(r.full, r.count);
      if (name === 'catalyst') assert.equal(r.full, 2);
    }
    await p.setViewportSize({ width, height }); await tick();
  };
  await tick();
  await press('#field-btn');
  await tick(15);
  if (touch) {
    await press('#jn-menu');
    await press('[data-do=shop]');
  } else {
    await p.evaluate(() => document.exitPointerLock());
    await p.waitForSelector('#shop-pause-btn');
    await press('#shop-pause-btn');
  }
  await p.evaluate(() => document.fonts.ready);
  await measure('props');
  await hit('group', 'mix'); await hit('prop', 'plant');
  if (!touch) {
    await p.locator(button('part', 'form')).focus();
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.val), 'form');
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.val), 'cat');
  } else await hit('part', 'form');
  await hit('form', 'wall'); await hit('part', 'cat');
  assert.equal(await p.locator(button('catf')).count(), 0);
  await hit('tobrew'); await hit('mat', 'wood'); await hit('brew');
  const brewed = await snapshot();
  await hit('tomagic');
  assert.equal(await snapshot(), brewed);
  await measure('catalyst');
  await hit('cat', '');
  assert.match(await p.innerText(button('make')), /공짜/);
  await press('#ws-win [data-do=cat]:not([data-val=""])');
  assert.equal(await snapshot(), brewed);
  await hit('expand');
  await p.selectOption('#ws-compare', '0');
  assert.match(await p.innerText('.ws-vs'), /1번/);
  await shot('details');
  await p.selectOption('#ws-compare', '-1');
  await hit('expand');
  await hit('make'); await hit('slot', 1);
  await shot('slots');
  assert.match(await p.innerText('.ws-tell'), /물보라.*식물 벽/);
  await hit('equip');
  const made = await snapshot(), s = JSON.parse(made);
  assert.equal(s.spells.length, 5);
  assert.equal(s.slots[1], s.spells.at(-1).id);
  assert.match(await p.innerText(button('make')), /한 개 더/);
  await shot('equipped');
  const makeBounds = await p.locator(button('make')).boundingBox();
  await hit('make');
  const confirmBounds = await p.locator(button('confirm')).boundingBox();
  assert.ok(confirmBounds.x + confirmBounds.width <= makeBounds.x);
  assert.match(await p.innerText('#ws-note'), /목재.*석재 6.*기와 6/);
  assert.equal(await snapshot(), made);
  await shot('confirm');
  await hit('ask', '');
  assert.equal(await snapshot(), made);
  await hit('tab', 'mine'); await hit('filter', 'ice');
  assert.equal(await p.locator('#ws-pane .ws-cell, #ws-win [data-do=swap], #ws-win [data-do=drain], #ws-win [data-do=ask], #ws-win [data-do=rename]').count(), 0);
  assert.equal(await p.locator('.ws-filter .on').evaluate(b => b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right + 0.5), true);
  await shot('empty');
  await hit('all');
  assert.equal(await p.locator('.ws-cell.on').count(), 1);
  await hit('filter', 'water');
  assert.equal(await p.evaluate(() => {
    const id = +document.querySelector('.ws-cell.on').dataset.val;
    return WorkshopRules.PROPS[shopSave().spells.find(x => x.id === id).prop].els.includes('water');
  }), true);
  await hit('tab', 'make'); await hit('make'); await hit('confirm');
  const after = JSON.parse(await snapshot());
  assert.equal(after.spells.length, s.spells.length + 1);
  assert.equal(after.mats.stone, s.mats.stone - 6);
  assert.equal(after.mats.tile, s.mats.tile - 6);
  await hit('later'); await hit('tab', 'mine'); await hit('filter', 'ice'); await hit('startprop');
  assert.equal(await p.locator('.ws-opt.on').getAttribute('data-val'), 'ice');
  assert.equal(JSON.stringify(after), await snapshot());
  assert.deepEqual(p.logs.filter(x => x.startsWith('pageerror')), []);
  await p.context().close();
}
(async () => {
  const server = await B.serve({ fieldOnly: true }), browser = await B.launch();
  try {
    await exercise(browser, server.url, true);
    await exercise(browser, server.url, false);
    console.log('본편 마법 공방 터치·키보드 검사 통과');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
