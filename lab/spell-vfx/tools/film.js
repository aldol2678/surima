'use strict';
/* 연속 화면 찍기: 시간을 1/60초씩 손으로 넘겨, 같은 순간을 언제나 같은 그림으로 찍는다.
     node lab/spell-vfx/tools/film.js <나올 폴더> [fire,water] [bolt,blade] [night] [before] [grass|stone] [warn] [light] [sharp]
   warn 적의 예고를 켠다, light 살짝 쏘기, sharp 두 배로 또렷하게.
   성질 하나가 한 장: 가로는 다섯 단계(모으기·발사·날아감·착탄 셋·흔적), 세로는 형태 넷. 가르기는 따로 한 장 */
const path = require('node:path'), fs = require('node:fs'), { chromium } = require('playwright'); const PAGE = 'file://' + path.join(__dirname, '../spell-vfx-lab.html');
async function open(o) { // o: { w, h, dpr, phone, args }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: o.w, height: o.h }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.phone, isMobile: !!o.phone }), errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && /THREE|WebGL|shader/i.test(m.text()) && !/ReadPixels/.test(m.text())) errors.push(m.text()); });
  await page.goto(PAGE + '?film' + (o.phone ? '&phone' : ''), { waitUntil: 'load' }); if (!await page.evaluate(() => !!window.LAB)) { await browser.close(); throw new Error('시험장이 뜨지 않았다\n' + errors.join('\n').slice(0, 4000)); } return { browser, page, errors };
}
/* 한 번 쏘면서 단계마다 찍는다. 돌려주는 것: [{ name, png }] */
async function cast(page, o) { // o: { prop, form, c, view, night, surface }
  await page.evaluate((o) => { const L = LAB, S = L.S; L.fx.reset(); L.shots.clear(); L.setView(o.view || 'after'); S.prop = o.prop || 'fire'; L.pickForm(o.form); S.night = !!o.night; L.light(); S.surface = o.surface || 'grass'; S.warn = L.stage.warn = !!o.warn; const t = L.TARGET[S.surface]; L.lookAt({ x: t.x, y: o.form === 'erupt' || o.form === 'whirl' ? 0.35 : o.form === 'cleave' ? 1.5 : 1.15, z: t.z }); L.aimAt(o.form === 'erupt' || o.form === 'whirl' ? { x: t.x, y: 0, z: t.z } : null); for (let i = 0; i < 30; i++) L.step(1 / 60); L.cueLog.length = 0; window.hitAt = 0; L.shots.onHit = () => { window.hitAt = L.fx.time; }; }, o);
  const out = [], snap = async (name) => { await page.evaluate(() => { LAB.draw(); LAB.paint(); }); out.push({ name, png: await page.screenshot({ type: 'png' }) }); }, go = (s) => page.evaluate((s) => { for (let i = Math.round(s * 60); i > 0; i--) LAB.step(1 / 60); }, s), until = (max) => page.evaluate((max) => { for (let i = max * 60; i > 0 && !window.hitAt; i--) LAB.step(1 / 60); return window.hitAt; }, max);
  const near = async () => { await page.evaluate((s) => { const L = LAB, t = L.TARGET[s], C = window.camera; C.position.set(t.x + Math.sin(t.yaw) * 7.5, 4.2, t.z + Math.cos(t.yaw) * 7.5); C.lookAt(t.x, 0.3, t.z); C.updateMatrixWorld(); L.stage.world.step(0, C.position, t.yaw, C.fov, C.aspect, { x: 0, z: 0, high: 0 }); }, o.surface || 'grass'); await snap('가까이 본 흔적'); };
  const hold = 1.15 * (o.c === undefined ? 1 : o.c); await page.evaluate(() => LAB.press()); await go(Math.max(0.05, hold - 0.05)); await snap('모으기'); await go(0.12); await page.evaluate(() => LAB.release()); await go(0.05); await snap('발사');
  if (o.form === 'cleave') { await go(0.05); await snap('선'); await go(0.12); await snap('정적'); await go(0.35); await snap('단면'); await go(0.6); await snap('미끄러짐'); await go(1.6); await snap('흔적'); await near(); return out; }
  await go(o.form === 'whirl' ? 1.6 : o.form === 'erupt' ? 0.44 : 0.12); await snap('날아감'); await until(6); await go(0.05); await snap('착탄 0.05초'); await go(0.13); await snap('0.18초'); await go(0.27); await snap('0.45초'); await go(1.55); await snap('흔적 2초'); await near(); return out;
}
module.exports = { open, cast };
if (require.main === module) (async () => {
  const [dir, ...a] = process.argv.slice(2), P = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'], F = ['bolt', 'blade', 'whirl', 'erupt'], pick = (all, d) => { const l = a.flatMap(x => x.split(',')).filter(x => all.includes(x)); return l.length ? l : d; }, props = pick(P, a.includes('cleave') ? [] : P), forms = pick(F, F), night = a.includes('night'), warn = a.includes('warn'), light = a.includes('light'), view = a.includes('before') ? 'before' : 'after', surface = a.includes('stone') ? 'stone' : 'grass';
  fs.mkdirSync(dir, { recursive: true }); const { browser, page, errors } = await open({ w: 768, h: 432, dpr: a.includes('sharp') ? 2 : 1 }); await page.addStyleTag({ content: '#top, #pick, #fire, #keys { display: none !important; }' }); const list = [];
  const jobs = props.map(p => ({ file: p, rows: forms.map(f => ({ prop: p, form: f })) })); if (a.includes('cleave') || props.length === 7) jobs.push({ file: 'cleave', rows: [{ form: 'cleave', surface: 'stone' }] });
  for (const j of jobs) for (const r of j.rows) { const t = Date.now(), shots = await cast(page, { surface, ...r, night, view, warn, c: light ? 0.12 : 1 }); shots.forEach((s, i) => { const f = path.join(dir, `${j.file}-${r.form}-${i}.png`); fs.writeFileSync(f, s.png); list.push({ sheet: j.file, form: r.form, i, name: s.name, f }); }); console.log(j.file, r.form, ((Date.now() - t) / 1000).toFixed(1) + '초'); }
  fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(list)); if (errors.length) console.log('오류:', [...new Set(errors)].slice(0, 5).join('\n').slice(0, 6000)); await browser.close();
  const r = require('node:child_process').spawnSync('python3', [path.join(__dirname, 'sheet.py'), dir, night ? '밤' : '', view === 'before' ? '지금 게임' : ''], { encoding: 'utf8' }); console.log(r.stdout, r.stderr);
})();
