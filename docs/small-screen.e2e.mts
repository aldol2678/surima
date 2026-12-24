/* 작은 화면에서 서로 가리던 것 둘을 본다: node docs/small-screen.e2e.mts [묶음]
 * meter: 주소에 ?fps를 붙인 측정 표시가 가방과 공방의 단추를 가리지도, 눌림을 가로채지도 않는다. 들판에서는 눌러 다시 잰다
 * mats: 연금술 공방 윗줄의 재료 수가 두 자리일 때 320 폭에서도 잘리지 않는다 */
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('./invasion.bot.js');
const SIZES = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 568, height: 320 }];
const field = async (b, url, vp) => { const p = await B.open(b, url + '?fps', { vp, touch: true, gfx: { v: 1, preset: 'low' } });
  await p.evaluate(() => { canvas.requestPointerLock = () => {}; const sv = shopSave(); for (const k of WorkshopRules.MATS) sv.mats[k] = 40; saveShop(); __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); for (let i = 0; i < 90; i++) __frame(); __draw(); });
  return p; };
/* 가운데를 눌렀을 때 그 단추가 눌리는가 */
const reach = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width).map(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t === e || e.contains(t) ? '' : (t && (t.id || t.className)) || '?'; }), sel);
const GROUPS = {
  async meter(url, b) {
    for (const vp of SIZES) { const p = await field(b, url, vp), at = vp.width + '×' + vp.height;
      const m = await p.evaluate(() => { const e = document.getElementById('den-fps'), r = e.getBoundingClientRect(), t = document.querySelector('#den-title b, #den-title').getBoundingClientRect(); e.textContent = '30 fps'; e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return { shown: getComputedStyle(e).display !== 'none', again: e.textContent, box: [r.x, r.y, r.right, r.bottom], title: [t.x, t.y, t.right, t.bottom] }; });
      assert.ok(m.shown, at + ' 들판에서 측정 표시가 안 보인다'); assert.equal(m.again, '재는 중…', at + ' 눌러도 다시 재지 않는다');
      if (vp.width < vp.height) assert.ok(m.box[1] >= m.title[3] || m.box[2] <= m.title[0], at + ' 측정 표시가 지역 이름을 가린다 ' + JSON.stringify(m));
      await p.evaluate(() => Journey.show('bag')); await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('den-fps')).display), 'none', at + ' 가방이 열렸는데 측정 표시가 남았다');
      const bag = await reach(p, '.jn-mat'); assert.equal(bag.length, 8); assert.deepEqual(bag.filter(Boolean), [], at + ' 가방 재료 칸이 가려졌다');
      /* 첫 칸(석재)이 아닌 것을 눌러 고른 재료가 바뀌는지: 전에는 이 자리가 측정 초기화였다 */
      const picked = await p.evaluate(() => { const c = document.querySelectorAll('.jn-mat')[1] as HTMLElement; c.click(); return c.getAttribute('aria-pressed') === 'true' || document.querySelectorAll('.jn-mat')[1].getAttribute('aria-pressed') === 'true'; }); assert.ok(picked, at + ' 재료를 고를 수 없다');
      await p.evaluate(() => { Journey.close(); document.getElementById('shop-btn').click(); for (let i = 0; i < 40; i++) __frame(); }); await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('den-fps')).display), 'none', at + ' 공방이 열렸는데 측정 표시가 남았다');
      assert.deepEqual(p.logs, []); await p.close(); }
    return 'meter: 측정 표시는 들판에서만 보이고 눌러 다시 잰다. 가방과 공방에서는 숨는다 (320×568, 390×844, 844×390, 568×320)';
  },
  async mats(url, b) {
    const out = [];
    for (const vp of SIZES.slice(0, 3)) { const p = await field(b, url, vp), at = vp.width + '×' + vp.height; /* 568×320은 자리가 없어 아직 다 보이지 않는다 (src/workshop-view.ts의 적어 둔 곳) */
      await p.evaluate(() => { document.getElementById('shop-btn').click(); for (let i = 0; i < 40; i++) __frame(); Workshop.act('room', 'alchemy', document.body); for (let i = 0; i < 20; i++) __frame(); }); await p.waitForTimeout(100);
      const m = await p.evaluate(() => { const box = document.getElementById('ws-mats'), B = box.getBoundingClientRect(); const spans = [...box.querySelectorAll('span')];
        return { n: spans.length, clip: getComputedStyle(box).overflowX, cut: spans.filter(e => { const b = e.querySelector('b').getBoundingClientRect(); return b.right > B.right + 0.5 || b.left < B.left - 0.5 || b.right > e.getBoundingClientRect().right + 0.5 || e.scrollWidth > e.clientWidth || b.right > innerWidth; }).map(e => e.title), hide: box.scrollWidth - box.clientWidth, text: spans.map(e => e.textContent.trim()).join(' ') }; });
      assert.equal(m.n, 8, at); assert.deepEqual(m.cut, [], at + ' 재료 수가 잘린다 ' + JSON.stringify(m)); assert.ok(await p.evaluate(() => { const h = document.getElementById('ws-head'); return h.scrollWidth <= h.clientWidth + 1; }), at + ' 윗줄이 옆으로 넘친다'); assert.ok(m.hide <= 0, at + ' 윗줄 재료가 칸을 넘친다 ' + m.hide); assert.ok(/40.*40.*40.*40.*40.*40.*40.*40/.test(m.text), at + ' ' + m.text); out.push(at); await p.close(); }
    return 'mats: 연금술 공방 윗줄의 두 자리 수 여덟이 잘리지 않는다 (' + out.join(', ') + ')';
  },
};
const only = process.argv[2], s = await B.serve(), b = await B.launch();
try { for (const [k, f] of Object.entries(GROUPS)) if (!only || only === k) console.log('확인  ' + await f(s.url, b)); } finally { await b.close(); s.close(); }
