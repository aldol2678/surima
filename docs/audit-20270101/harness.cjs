'use strict';
/* 2027-01-01 점검의 재현용 공용 도구. 게임에는 들어가지 않는다.
   - 브라우저는 한 번에 하나만 켠다: run()이 파일 잠금을 잡고, 끝나면 푼다.
   - clock:'fake' — docs/invasion.bot.js의 고정 시계. __frame(ms)로 직접 한 장씩 돌린다. 규칙·판정 재현용.
   - clock:'real' — 진짜 시계와 진짜 requestAnimationFrame. 저장, 입력, 화면, 오래 켜 두기용.
   쓰는 법: require('../harness.cjs').run(async ({ open, browser, url, log }) => { const p = await open({...}); ... }) */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const B = require('../invasion.bot.js');
const LOCK = process.env.AUDIT_LOCK || path.join(os.tmpdir(), 'surima-audit-browser.lock');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function lock() {
  for (const t0 = Date.now(); ;) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); return; }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
    let pid = 0; try { pid = +fs.readFileSync(LOCK, 'utf8'); } catch {}
    if (pid && !alive(pid)) { try { fs.unlinkSync(LOCK); } catch {} continue; }
    if (Date.now() - t0 > 30 * 60e3) throw Error('브라우저 차례를 30분 넘게 기다림: ' + pid);
    await sleep(400 + Math.random() * 400);
  }
}
const unlock = () => { try { if (+fs.readFileSync(LOCK, 'utf8') === process.pid) fs.unlinkSync(LOCK); } catch {} };
process.on('exit', unlock); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

// o: { clock:'real'|'fake', vp:{width,height}, touch, scale, gfx, storage:{키:글자}, context:기존 컨텍스트, query:'?..' }
async function open(browser, url, o = {}) {
  if (o.clock === 'fake') {
    const p = await B.open(browser, url + (o.query || ''), { fieldOnly: true, vp: o.vp, touch: o.touch, scale: o.scale, gfx: o.gfx });
    if (o.storage) { await p.evaluate(s => { for (const k in s) localStorage.setItem(k, s[k]); }, o.storage); await p.reload(); await ready(p); }
    return p;
  }
  const ctx = o.context || await browser.newContext({ viewport: o.vp || { width: 960, height: 540 }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.scale || 1 });
  const p = await ctx.newPage(); p.logs = []; p.setDefaultTimeout(10000);
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver|KHR_parallel/.test(m.text())) p.logs.push(m.text()); });
  await p.addInitScript(({ gfx, storage }) => {
    window.AudioContext = window.webkitAudioContext = undefined;
    if (sessionStorage.__auditSeeded) return; sessionStorage.__auditSeeded = '1';
    if (!localStorage.getItem('wizard-sandbox:gfx:v1')) localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify(gfx));
    for (const k in storage) localStorage.setItem(k, storage[k]);
  }, { gfx: o.gfx || { v: 1, preset: 'low' }, storage: o.storage || {} });
  await p.goto(url + (o.query || '')); await ready(p);
  return p;
}
const ready = p => p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 100, timeout: 90000 });
// 고정 시계 페이지에서 마우스를 붙잡지 않고 들판에 들어간다
const enterField = (p, seed = 11) => p.evaluate(seed => {
  canvas.requestPointerLock = () => {}; __seed(seed); enterField(); locked = playing = started = true;
  document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  for (let i = 0; i < 5; i++) __frame();
}, seed);

// 진짜 시계 페이지에서 제목 화면의 시작 단추를 사람처럼 누른다 (첫 판이면 '새로운 모험', 저장이 있으면 '이어하기')
const play = async (p, touch) => {
  await p[touch ? 'tap' : 'click']('#field-btn');
  await p.waitForFunction(() => started && playing && FieldView.atHome(), null, { polling: 100, timeout: 20000 });
};

async function run(body) {
  await lock();
  const t0 = Date.now(); let browser, server;
  try {
    browser = await B.launch(); server = await B.serve({ fieldOnly: true });
    await body({ browser, url: server.url, open: o => open(browser, server.url, o), log: (...a) => console.log(...a) });
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { try { await browser?.close(); } catch {} server?.close(); unlock(); console.log(`(${((Date.now() - t0) / 1000).toFixed(1)}초)`); }
}
module.exports = { run, open, ready, play, enterField, sleep, B };
