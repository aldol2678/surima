'use strict';
/* 가르기(Cleave) 실시간 측정. 실제 시계로 절단 프레임과 물리 스텝을 잰다. 다른 작업과 동시에 돌리지 말 것.
     node docs/cleave.measure.js [RUST_WASM|JS_FALLBACK] [반복=3] [desktop|touch] [장면,…=horiz,diag,vert]
   헤드리스 Chromium + SwiftShader(소프트웨어 렌더링)라 렌더·프레임 시간은 실제 GPU 기기의 값이 아니다. 절단·물리 ms는 CPU 값이다. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), MODE = process.argv[2] || 'RUST_WASM', REP = +process.argv[3] || 3, TOUCH = process.argv[4] === 'touch', ONLY = (process.argv[5] || 'horiz,diag,vert').split(',');
const SC = { horiz: [6, 2, 12, 5.6, -18, 0.67, 0.5, 0.33, 0.5], diag: [4, 0, 12, 4.4, -18, 0.34, 0.74, 0.66, 0.26], vert: [-10, 2, -10, 3, -14, 0.5, 0.13, 0.506, 0.9] };
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], f = (x) => x.toFixed(1);
(async () => {
  const srv = http.createServer((q, r) => { const p = path.join(ROOT, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const vp = TOUCH ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const c = await b.newContext({ viewport: vp, hasTouch: TOUCH, isMobile: TOUCH }), p = await c.newPage(), err = [];
  p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 100 });
  if (TOUCH) await p.tap('#start-btn'); else await p.click('#start-btn');
  if (await p.evaluate(() => physMode) !== MODE) { await p.evaluate(() => document.getElementById('phys-toggle').click()); await p.waitForFunction(m => physMode === m, MODE, { polling: 100 }); }
  await p.waitForTimeout(1500);
  const env = await p.evaluate(() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; });
  console.log(`환경: ${b.version()} 헤드리스, ${env}\n      ${os.cpus()[0].model} × ${os.cpus().length}, ${vp.width}×${vp.height}${TOUCH ? ' 터치 에뮬레이션' : ''}, 그래픽 기본값, 엔진 ${MODE}, ${REP}회 중앙값`);
  console.log('장면   잘린/조각수 | 평소 프레임(간격)  물리 | 절단 프레임 = 절단계산 + 물리 + 기타갱신 + 렌더 | 다음 프레임까지 | 붕괴 중 물리 중앙/최대');
  for (const name of ONLY) {
    const s = SC[name];
    const rows = [];
    for (let i = 0; i < REP; i++) rows.push(await p.evaluate(async (s) => {
      const frames = (n) => new Promise(r => { let k = 0; const g = () => (++k >= n ? r() : requestAnimationFrame(g)); requestAnimationFrame(g); });
      if (!window.__steps) { window.__steps = []; const wrap = (e) => { const o = e.step.bind(e); e.step = (...a) => { const t = performance.now(), r = o(...a); __steps.push(performance.now() - t); return r; }; }; wrap(physEngine); }
      selectSpell(7); player.pos.set(s[0], 1.7, s[1]); player.vel.set(0, 0, 0); player.yaw = Math.atan2(s[0] - s[2], s[1] - s[4]); player.pitch = Math.atan2(s[3] - 1.7, Math.hypot(s[2] - s[0], s[4] - s[1]));
      await frames(6); __steps.length = 0; const g0 = performance.now(); await frames(8); const idleGap = (performance.now() - g0) / 8, idleStep = __steps.slice(), idle = perf.updateMs + perf.renderMs;
      const W = innerWidth, H = innerHeight; cleaveBegin(s[5] * W, s[6] * H, 'm'); cleaveMove(s[7] * W, s[8] * H); await frames(3);
      cleaveEnd(); __steps.length = 0; await frames(3); const st = { ...cleaveStats };
      const t0 = performance.now(); while (performance.now() - t0 < 3000) { lastRenderTs = 1e15; await frames(1); } const fall = __steps.slice(); // 붕괴·복원 구간은 렌더를 끄고 물리만 잰다
      resetWorld(); while (physSuspended || pieces.some(q => q.state === 'resetting')) { lastRenderTs = 1e15; await frames(1); }
      lastRenderTs = 0;
      return { st, idleGap, idle, idleStep, fall, cnt: pieces.length };
    }, s));
    const g = (k) => med(rows.map(r => r.st[k])), one = rows[0].st, fall = rows.flatMap(r => r.fall);
    console.log(`${name.padEnd(6)} ${String(one.split).padStart(3)}/${one.pieces}    | ${f(med(rows.map(r => r.idle))).padStart(7)} ms (${f(med(rows.map(r => r.idleGap)))}) ${f(med(rows.flatMap(r => r.idleStep))).padStart(5)} | ${f(g('frameMs')).padStart(7)} ms = ${f(g('cutMs'))} + ${f(g('stepMs'))} + ${f(g('updateMs') - g('cutMs') - g('stepMs'))} + ${f(g('renderMs'))} | ${f(g('gapMs')).padStart(7)} ms | ${f(med(fall))} / ${f(Math.max(...fall))} ms (첫 회 절단 ${f(rows[0].st.cutMs)}, 프레임 ${f(rows[0].st.frameMs)})`);
  }
  console.log('콘솔 오류: ' + (err.length ? err.join(' | ') : '없음'));
  await b.close(); srv.close();
})();
