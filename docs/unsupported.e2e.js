'use strict';
/* 물리 코어(WASM)를 쓸 수 없는 환경의 안내 화면 시험.  필요: playwright + chromium
     node docs/unsupported.e2e.js          SHOT_DIR=/폴더 를 주면 화면을 저장한다
   원인마다 (1) 이유가 보이는 안내 화면이 뜨고 (2) 게임이 시작되지 않으며 (3) 잡히지 않은 오류가 없어야 한다. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), SHOT = process.env.SHOT_DIR, HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const WASM = /(HouseWasmCore\.load\('data:application\/octet-stream;base64,)([A-Za-z0-9+/=]+)/;
let checks = 0, failed = 0;
const ok = (c, msg) => { checks++; if (!c) { failed++; console.error('  FAIL ' + msg); } };
const swap = (f) => HTML.replace(WASM, (m, a, b) => a + f(Buffer.from(b, 'base64')).toString('base64'));
const facade = HTML.match(/<script src="data:application\/javascript;base64,[A-Za-z0-9+/=]+"><\/script>\n/g).find(s => Buffer.from(s.match(/base64,([^"]+)/)[1], 'base64').includes('root.HouseWasmCore = api'));
const edit = (from, to) => HTML.replace(facade, '<script>' + Buffer.from(facade.match(/base64,([^"]+)/)[1], 'base64').toString().replace(from, to) + '</script>\n');

// code: 안내 화면에 떠야 하는 원인. init: 페이지보다 먼저 실행할 코드
const CASES = [
  { name: 'WebAssembly 없음(차단 모드 등)', code: 'unsupported', init: () => { delete window.WebAssembly; } },
  { name: 'CSP가 WASM 실행을 막음', code: 'blocked', csp: "default-src * data: blob: 'unsafe-inline'; script-src 'unsafe-inline' data:" },
  { name: 'CSP가 내장 데이터 읽기를 막음', code: 'load', csp: "connect-src 'none'" },
  { name: '물리 코어 잘림', code: 'corrupt', html: swap(b => b.subarray(0, 20000)) },
  { name: '물리 코어가 WASM이 아님', code: 'corrupt', html: swap(() => Buffer.from('<html>404</html>')) },
  { name: 'ABI 버전이 다름', code: 'version', html: edit(/const ABI_VERSION = \d+;/, 'const ABI_VERSION = 99;') },
  { name: '함수가 빠진 코어', code: 'version', html: edit("'tw_abi_version',", "'tw_abi_version', 'tw_not_there',") },
  { name: 'wasm-core.js가 실행되지 않음', code: 'load', html: HTML.replace(facade, '') },
  { name: '모드 프리뷰에서 WebAssembly 없음', code: 'unsupported', html: require('../tools/preview-modes.js')(HTML),
    init: () => { delete window.WebAssembly; }, modes: true },
];

(async () => {
  for (const c of CASES) if (c.html === HTML) throw Error(c.name + ': 바꿀 곳을 찾지 못함');
  const srv = http.createServer((q, r) => {
    const c = CASES[+q.url.slice(1)] || {};
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...(c.csp && { 'content-security-policy': c.csp }) }); r.end(c.html || HTML);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (url, init, vp = { width: 960, height: 600 }, touch = false) => {
    const p = await (await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: SHOT ? 2 : 1 })).newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    if (init) await p.addInitScript(init);
    await p.goto(url); return p;
  };
  const read = (p) => p.evaluate(() => {
    const el = document.getElementById('phys-fail'), t = (id) => document.getElementById('phys-fail-' + id).textContent, b = document.getElementById('phys-fail-btn').getBoundingClientRect();
    return { code: t('code').split(' · ')[0], detail: t('code').split(' · ')[1], title: t('title'), why: t('why'), fix: t('fix'), shown: getComputedStyle(el).display !== 'none',
      onTop: el.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)), focus: document.activeElement.id, wide: el.scrollWidth <= innerWidth && b.left >= 0 && b.right <= innerWidth,
      started, playing, physReady, badge: document.getElementById('phys-mode').textContent, disabled: document.getElementById('field-btn').disabled, box: getComputedStyle(document.getElementById('error-box')).display };
  });
  const visible = (p) => p.waitForFunction(() => !document.getElementById('phys-fail').classList.contains('hidden'), null, { polling: 50, timeout: 20000 });
  const whys = new Map();
  const shot = async (p, name) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, name + '.png') }); };

  const runCase = async (c, i) => {
    const p = await open(base + i, c.init);
    try {
      await visible(p); const r = await read(p);
      ok(r.code === c.code, `${c.name}: 원인 ${r.code} (기대 ${c.code}) ${r.detail}`);
      ok(r.shown && r.onTop && r.title && r.why.length > 15 && r.fix.length > 10 && r.detail, `${c.name}: 안내가 비었거나 가려짐 ` + JSON.stringify(r));
      ok(!r.physReady && r.disabled && r.badge === '사용할 수 없음' && r.focus === 'phys-fail-btn' && r.box === 'none', `${c.name}: 상태 ` + JSON.stringify(r));
      if (c.modes) {
        const disabled = await p.evaluate(() => ['sr-hunt', 'den-btn', 'start-btn', 'invade-btn', 'shop-btn']
          .every(id => document.getElementById(id)?.disabled));
        ok(disabled, '물리 없이 모드 프리뷰의 시작 단추가 열려 있다');
      }
      // 시작 버튼을 코드로 눌러도, 가운데를 눌러도 게임이 시작되지 않는다
      await p.evaluate(id => { const b = document.getElementById(id); b.disabled = false; b.click(); beginPlay(); }, c.modes ? 'start-btn' : 'field-btn'); await p.mouse.click(480, 60); await p.waitForTimeout(200);
      ok(await p.evaluate(() => !started && !playing && !document.pointerLockElement), `${c.name}: 물리 없이 게임이 시작됨`);
      ok(!p.errs.length, `${c.name}: 잡히지 않은 오류 ` + p.errs.join(' | '));
      whys.set(r.code, r.why); console.log(`  ${c.name} → ${r.code}: ${r.detail.slice(0, 90)}`);
      if (i === 0) await shot(p, 'unsupported');
    } catch (e) { ok(false, `${c.name}: ` + e.message.split('\n')[0]); }
    await p.context().close();
  };
  for (let i = 0; i < CASES.length; i += 4) await Promise.all(CASES.slice(i, i + 4).map((c, k) => runCase(c, i + k)));

  { // 게임 도중 코어가 멈춤: 진짜 WASM trap(unreachable)을 일으킨다
    const p = await open(base + 'ok');
    await p.waitForFunction(() => physReady, null, { polling: 50 }); ok(await p.evaluate(() => !document.getElementById('field-btn').disabled && document.getElementById('phys-fail').classList.contains('hidden')), '정상 환경에서 시작 버튼이 잠김');
    await p.click('#field-btn'); await p.waitForFunction(() => locked && started, null, { polling: 50 });
    await p.evaluate(() => { const m = new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 5, 1, 3, 0, 0, 11])); physEngine.stepPieces = new WebAssembly.Instance(m).exports.f; });
    await visible(p); await p.waitForFunction(() => !document.pointerLockElement, null, { polling: 50 }); const r = await read(p);
    ok(r.code === 'crashed' && r.shown && r.onTop && !r.started && !r.playing && !r.physReady, '도중에 멈춤: ' + JSON.stringify(r));
    ok(await p.evaluate(() => document.getElementById('pause-overlay').classList.contains('hidden')), '도중에 멈춤: 일시정지 화면이 겹침');
    ok(!p.errs.length, '도중에 멈춤: 잡히지 않은 오류 ' + p.errs.join(' | '));
    whys.set(r.code, r.why); console.log(`  게임 도중 코어 정지 → ${r.code}: ${r.detail}`); await shot(p, 'crashed');
    await Promise.all([p.waitForNavigation(), p.click('#phys-fail-btn')]); await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
    ok(await p.evaluate(() => document.getElementById('phys-fail').classList.contains('hidden')), '다시 시도 뒤에도 안내 화면이 남음'); await p.context().close();
  }
  ok(whys.size === 6 && new Set(whys.values()).size === 6, '원인마다 다른 설명이 아님: ' + [...whys.keys()]);

  for (const [w, h] of [[390, 844], [320, 568], [844, 390]]) { // 휴대폰 크기: 글이 잘리지 않고 버튼까지 닿는다
    const p = await open(base + 1, null, { width: w, height: h }, true); await visible(p); const r = await read(p);
    ok(r.wide, `${w}x${h}: 가로로 넘침`); await shot(p, `phone_${w}`);
    await p.evaluate(() => document.getElementById('phys-fail-btn').scrollIntoView()); const b = await p.evaluate(() => { const r = document.getElementById('phys-fail-btn').getBoundingClientRect(); return [r.top, r.bottom, r.height, document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id]; });
    ok(b[0] >= 0 && b[1] <= h && b[2] >= 44 && b[3] === 'phys-fail-btn', `${w}x${h}: 버튼에 닿지 않음 ` + b); await p.context().close();
  }
  await browser.close(); srv.close();
  console.log(failed ? `FAILED ${failed}/${checks}` : `이상 없음 (${checks} checks)`); process.exit(failed ? 1 : 0);
})();
