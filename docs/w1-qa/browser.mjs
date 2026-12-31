import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const optionsForBrowser = require('./launcher.cjs');
export const launch = () => chromium.launch(optionsForBrowser());
export const sizes = {pc: [1280,720], touch: [390,844], small: [320,568], landscape: [844,390]};
export function profile(device, deviceScaleFactor = 1) {
  const [width,height] = sizes[device];
  const touch = device !== 'pc';
  return {viewport: {width,height}, isMobile: touch, hasTouch: touch, deviceScaleFactor};
}

export function seed11() {
  // 저장소의 invasion.bot과 같은 난수열. 시계와 렌더 루프는 실제 브라우저 그대로 둔다.
  let s = 11;
  Math.random = () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function inputs(page, cdp, device) {
  const mobile = device !== 'pc';
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{x,y,id:1,force:1}]
  });
  async function centre(selector) {
    const r = await page.locator(selector).boundingBox();
    assert(r, selector + ' not visible');
    return {x: r.x + r.width / 2, y: r.y + r.height / 2};
  }
  const tap = async (selector, point) => {
    const {x,y} = point || await centre(selector);
    if (mobile) {
      await finger('touchStart',x,y);
      await finger('touchEnd');
    } else await page.mouse.click(x,y);
  };
  return {
    tap,
    async doubleTap({x,y}) {
      if (!mobile) return page.mouse.click(x,y,{clickCount:2});
      // 같은 CDP 세션으로 순서대로 전송한다. 느린 화면의 처리 완료가 두 탭을 갈라놓지 않게 한다.
      await Promise.all([finger('touchStart',x,y),finger('touchEnd'),finger('touchStart',x,y),finger('touchEnd')]);
    },
    async walk(direction = 1, joy) {
      if (!mobile) return page.keyboard.down(direction === 1 ? 'w' : 's');
      const {x,y} = joy || await centre('#joystick');
      await finger('touchStart', x, y);
      await finger('touchMove', x, y - 40 * direction);
    },
    stop(direction = 1) {
      return mobile ? finger('touchEnd') : page.keyboard.up(direction === 1 ? 'w' : 's');
    },
    async cast() {
      if (mobile) return tap('#craftbar > :first-child');
      await page.mouse.down();
      await page.mouse.up();
    },
    async workshop() {
      if (mobile) {
        await tap('#jn-menu');
        await tap('[data-do="shop"]:visible');
      } else {
        await page.evaluate(() => document.pointerLockElement ? document.exitPointerLock() : freePause());
        await page.waitForSelector('#shop-pause-btn:visible', {state:'attached'});
        await tap('#shop-pause-btn');
      }
      await page.waitForFunction(() => shop.open && shop.field && shop.neo, null, {polling: 50});
    }
  };
}
