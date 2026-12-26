// node docs/title-field.js — 격리된 브라우저와 가상 주소만 사용
'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const main = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const preview = require('../tools/preview-modes.js')(main);
const root = 'https://surima.test/';
const noModes = '#den-btn,#start-btn,#invade-btn,#shop-btn,#sr-pick';
async function test(browser, touch) {
  const p = await browser.newPage({viewport:touch?{width:390,height:844}:{width:1100,height:680},hasTouch:touch,isMobile:touch});
  const errors = [];
  p.setDefaultTimeout(45000);
  p.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await p.route('**/*', r => r.request().resourceType()==='document' ?
    r.fulfill({contentType:'text/html;charset=utf-8',body:r.request().url()===root+'modes.html'?preview:main}) : r.abort());
  await p.addInitScript(() => { window.AudioContext=window.webkitAudioContext=undefined; });
  const hit = selector => touch ? p.tap(selector) : p.click(selector);
  const ready = () => p.waitForFunction(() => typeof physReady!=='undefined' && physReady);
  const field = () => p.waitForFunction(() => started && playing && rule===InvasionRules.MODES.field && FieldView.atHome() && !shop.open);
  try {
    await p.goto(root+(touch?'':'?mode=invasion&preview=1#dungeon')); await ready();
    assert.equal(await p.locator(noModes).count(),0);
    await hit('#sr-guide');
    assert.deepEqual(await p.locator('#sr-list button').evaluateAll(bs=>bs.map(b=>b.id)),['sr-hunt']);
    if (touch) { await hit('#sr-close'); await hit('#field-btn'); }
    else { await p.keyboard.press('Escape'); await p.locator('#sr-guide').evaluate(b=>b.blur()); await p.keyboard.press('Enter'); }
    await field();
    console.log('PASS',touch?'touch':'PC','field start');
    if(touch) {
      await hit('#jn-menu'); await hit('[data-do="shop"]:visible');
      await p.waitForFunction(()=>shop.field && shop.open && shop.neo && rule.field);
      assert.equal(await p.locator('#ws-in :is([data-do="invade"],[data-do="walk"],[data-do="go"]):visible').count(),0);
      await hit('#ws-x'); await field();
      console.log('PASS village workshop and return');
      await hit('#jn-menu'); await hit('[data-do="quit"]:visible');
      await p.waitForSelector('#start-overlay:visible');
      assert.equal(await p.locator(noModes).count(),0);
      await hit('#sr-guide'); await hit('#sr-hunt'); await field();
      console.log('PASS title and guide re-entry');
      await p.evaluate(()=>{shopSave().mats.stone=42;saveShop();});
      const snapshot=()=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('wizard-sandbox:'))));
      await p.goto(root+'modes.html'); await ready();
      const before=await snapshot();
      assert(await p.locator('#sr-hint').isVisible());
      await hit('#sr-pick'); await hit('#shop-btn');
      await p.waitForFunction(()=>shop.open && !shop.field);
      await p.evaluate(()=>{shopSave().mats.stone=17;saveShop();});
      assert.deepEqual(await snapshot(),before);
      await p.reload(); await ready();
      assert.equal(await p.evaluate(()=>shopSave().mats.stone),17);
      await p.goto(root); await ready();
      assert.equal(await p.evaluate(()=>shopSave().mats.stone),42);
      assert.equal(await p.locator(noModes).count(),0);
      console.log('PASS same-origin saves after reload: preview 17, field 42');
    } else {
      await p.keyboard.down('w');
      const start=await p.evaluate(()=>player.pos.z);
      await p.waitForFunction(z=>Math.abs(player.pos.z-z)>0.2,start);
      await p.keyboard.up('w');
      console.log('PASS field movement');
    }
    assert.deepEqual(errors,[]);
  } catch(e) {
    console.error(await p.evaluate(()=>({playing,started,shop:shop.open,busy:Journey.busy,buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetWidth).map(x=>x.id||x.textContent.slice(0,18))})));
    throw e;
  } finally { await p.context().close(); }
}
(async()=>{
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try { await test(browser,true); await test(browser,false); }
  finally { await browser.close(); }
})();
