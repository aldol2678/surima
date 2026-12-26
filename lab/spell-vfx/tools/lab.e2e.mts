/* 시험장이 그대로 도는지: node lab/spell-vfx/tools/lab.e2e.mts   (먼저 tools/build.mts)
     1. 속성 스물아홉 × 형태 다섯과 가르기를 옛 그림과 나란히 쏘아 오류가 없고, 지금 그림이 뜨고, 다 끝나면 비는지
     2. 단추로 하는 일: 고르기 판, 형태, 비교, 하늘 여섯, 색 빼기, 멈춤, 누르고 있다 떼기
     3. 단추가 화면 밖으로 나가거나 서로 겹치지 않고, 손가락으로 누를 만한지 (412×915, 390×844, 320×568, 눕힌 폰, PC) */
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), url = 'file://' + path.join(import.meta.dirname, '../spell-vfx-lab.html'), t0 = Date.now(), b = await chromium.launch(), bad: string[] = [];
const open = async (width: number, height: number, touch: boolean, film: boolean) => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })).newPage(); p.on('pageerror', (e: Error) => bad.push(String(e.stack || e))); p.on('console', (m: any) => { if (m.type() === 'error' || /THREE|shader|WebGL/i.test(m.text()) && m.type() === 'warning' && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text()); }); await p.goto(url + (film ? '?film' : ''), { timeout: 120000 }); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 }); return p; };

/* 1 */
const p = await open(300, 260, false, true), r = await p.evaluate(() => {
  const L = (window as any).LAB, T = L.TARGET.dummy, y = (window as any).FieldRules.groundY(T.x, T.z), out = { shots: 0, dry: [] as string[], left: [] as string[], most: 0 }, seen = (): number => { const n = L.fx.counts(); return n.sprites + n.cubes + n.marks; };
  L.setLevel(1); for (const f of L.FORMS) for (const k of L.KEYS) {
    L.setView('both'); L.pick(k); L.pickForm(f); L.aimAt({ x: T.x, y: y + (f === 'bolt' || f === 'blade' ? 1 : 0), z: T.z }); L.step(1 / 60); L.fireNow(1); out.shots++; let top = 0;
    for (let i = 0; i < 90; i++) { L.step(1 / 60); top = Math.max(top, seen()); if (i === 30) L.draw(); } if (top < 6) out.dry.push(k + ' ' + f); out.most = Math.max(out.most, top);
  }
  L.setView('after'); for (let i = 0; i < 60 * 30; i++) L.step(1 / 60); const n = L.fx.counts(); if (n.sprites + n.cubes) out.left.push(JSON.stringify(n));
  L.pickForm('cleave'); L.press(); for (let i = 0; i < 70; i++) L.step(1 / 60); L.draw(); L.release(); for (let i = 0; i < 200; i++) L.step(1 / 60); L.draw(); return out;
});
assert.equal(r.shots, 145); assert.deepEqual(r.dry, [], '그림이 뜨지 않는 짝'); assert.deepEqual(r.left, [], '끝난 뒤에 남은 그림'); assert.deepEqual(bad, []); await p.context().close();
console.log(`확인  속성 29 × 형태 5와 가르기를 옛 그림과 나란히: ${r.shots}발, 한 화면 조각 최대 ${r.most}, 끝나면 모두 빈다`);

/* 2 */
const q = await open(390, 844, true, false), get = (f: string): Promise<any> => q.evaluate(f), tap = (s: string) => q.locator(s).first().dispatchEvent('pointerdown');
await tap('#name'); assert.equal(await q.locator('#sheet').isVisible(), true); assert.equal(await q.locator('#list button').count(), 29); assert.equal(await q.locator('#list h2').count(), 4); await q.locator('#list button', { hasText: '짙은 번개' }).click(); assert.equal(await get('LAB.S.prop'), 'dense-lightning'); assert.equal(await q.locator('#sheet').isVisible(), false);
for (const [i, f] of ['bolt', 'blade', 'whirl', 'erupt', 'wall', 'cleave'].entries()) { await q.locator('#forms button').nth(i).dispatchEvent('pointerdown'); assert.equal(await get('LAB.S.form'), f); } await q.locator('#forms button').first().dispatchEvent('pointerdown');
const quick = q.locator('#quick button'), views: string[] = []; for (let i = 0; i < 3; i++) { await quick.nth(1).dispatchEvent('pointerdown'); views.push(await get('LAB.S.view')); } assert.deepEqual(views, ['before', 'both', 'after']);
const skies = new Set<string>(); for (let i = 0; i < 6; i++) { skies.add((await quick.nth(2).textContent())!); await quick.nth(2).dispatchEvent('pointerdown'); } assert.deepEqual([...skies], ['맑음', '비', '가뭄', '강풍', '한파', '밤']);
await quick.nth(3).dispatchEvent('pointerdown'); assert.equal(await get('document.body.classList.contains("gray")'), true); await quick.nth(3).dispatchEvent('pointerdown');
const box = (await q.locator('#fire').boundingBox())!, touch = await q.context().newCDPSession(q), at = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]; await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at }); await q.waitForFunction('LAB.charge > 0.15', null, { timeout: 90000 }); assert.equal(await get('!!LAB.fx.gathering'), true); await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await q.waitForFunction('!LAB.fx.gathering && LAB.fx.busy', null, { timeout: 90000 });
await quick.nth(4).dispatchEvent('pointerdown'); await q.locator('#more button').first().dispatchEvent('pointerdown'); assert.equal(await get('LAB.S.paused'), true); assert.deepEqual(bad, []); await q.context().close(); console.log('확인  고르기 판 스물아홉, 형태 여섯, 비교 셋, 하늘 여섯, 색 빼기, 누르고 있다 떼기, 멈춤');

/* 3 */
for (const [w, h, t] of [[412, 915, true], [390, 844, true], [320, 568, true], [844, 390, true], [1280, 720, false]] as [number, number, boolean][]) {
  const s = await open(w, h, t, false); await s.locator('#quick button').nth(4).dispatchEvent('pointerdown');
  const wrong: string[] = await s.evaluate(() => { const l = [...document.querySelectorAll('#quick button, #more button, #now button, #forms button, #fire')].map(e => ({ n: e.textContent!.trim() || e.id, r: e.getBoundingClientRect() })).filter(v => v.r.width > 0), out: string[] = []; for (const [i, a] of l.entries()) { if (a.r.left < -0.5 || a.r.top < -0.5 || a.r.right > innerWidth + 0.5 || a.r.bottom > innerHeight + 0.5) out.push(a.n + ': 화면 밖'); if (a.r.height < 32) out.push(`${a.n}: 높이 ${a.r.height}`); for (const c of l.slice(i + 1)) if (a.r.left < c.r.right - 1 && c.r.left < a.r.right - 1 && a.r.top < c.r.bottom - 1 && c.r.top < a.r.bottom - 1) out.push(a.n + ' × ' + c.n); } if (l.length < 22) out.push('단추가 모자라다 ' + l.length); return out; });
  assert.deepEqual(wrong, [], `${w}×${h}`); await s.locator('#name').dispatchEvent('pointerdown'); const last = s.locator('#list button').last(); await last.scrollIntoViewIfNeeded(); const r = (await last.boundingBox())!; assert.ok(r.y >= 0 && r.y + r.height <= h, `${w}×${h}: 고르기 판의 마지막 속성에 닿지 않는다`); assert.deepEqual(bad, []); await s.context().close();
}
console.log('확인  단추 배치: 412×915, 390×844, 320×568, 844×390, 1280×720'); await b.close(); console.log(`모두 확인 3가지 (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
