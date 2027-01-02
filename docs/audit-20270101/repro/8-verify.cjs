'use strict';
/* 반증용: 흉내 낸 숨김과 시험용 확장 대신, 화면 있는 크로미움(Xvfb)을 CDP로만 몰아 진짜 탭 전환과 진짜 그래픽 프로세스 죽음으로 다시 본다
   (Playwright로 열면 포커스 흉내 때문에 탭이 숨지 않는다. 그래서 harness의 잠금 안에서 따로 켠다)
   Xvfb :97 & NODE_PATH="$(npm root -g)" DISPLAY=:97 node docs/audit-20270101/repro/8-verify.cjs [rain|drought|gale|cold] [gpu: 폰과 그래픽 죽음만] */
const H = require('../harness.cjs'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn } = require('node:child_process'), { chromium } = require('playwright');
const J = async (port, p, method = 'GET') => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method }); const s = await r.text(); try { return JSON.parse(s); } catch { return s; } };
async function attach(ws) { const s = new WebSocket(ws), wait = new Map(); let n = 0; await new Promise((ok, no) => { s.onopen = ok; s.onerror = no; }); s.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } }; const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, d => d.error ? no(Error(method + ' ' + d.error.message)) : ok(d.result)); s.send(JSON.stringify({ id, method, params })); }); return { send, ev: async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }, close: () => s.close() }; }
const PRE = day => `(() => { localStorage.setItem('wizard-sandbox:gfx:v1', '{"v":1,"preset":"low"}'); localStorage.setItem('wizard-sandbox:weather:v1', '{"v":1,"day":${day}}');
  const A = window.AudioContext, conn = AudioNode.prototype.connect; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ac = this; } };
  AudioNode.prototype.connect = function (d, ...r) { if (d === this.context.destination) { const an = window.__an || (window.__an = this.context.createAnalyser()); an.fftSize = 32768; conn.call(this, an); } return conn.call(this, d, ...r); };
  window.__rms = () => { if (!window.__an) return '없음'; const d = new Float32Array(32768); __an.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; return __ac.state + ' ' + (10 * Math.log10(s / d.length + 1e-12)).toFixed(1) + 'dB'; };
  window.__ev = []; document.addEventListener('visibilitychange', () => __ev.push(document.visibilityState)); window.__raf = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { __raf++; f(t); }); })()`;
const ST = `JSON.stringify({ 보임: document.visibilityState, 소리: __rms(), 곡: Music.playing(), playing, 멈춤화면: !pauseOverlay.classList.contains('hidden'), 체력: Math.round(FieldView.field.hp), 놀이: +FieldView.field.time.toFixed(1), raf: __raf, 잠금: !!document.pointerLockElement })`;
const GS = `JSON.stringify({ lost: renderer.getContext().isContextLost(), 사건: __gl.join(), playing, 멈춤화면: !pauseOverlay.classList.contains('hidden'), 오류창: errorBox.style.display, 체력: Math.round(FieldView.field.hp), 놀이: +FieldView.field.time.toFixed(1) })`;
H.run(async ({ url: base, log }) => {
  // 시험 서버는 음악을 주지 않으므로 앞에 하나 더 둔다
  const srv = require('node:http').createServer(async (q, r) => { const m = /\/music\/([\w.-]+)/.exec(q.url); if (m) { r.setHeader('content-type', 'audio/ogg'); return r.end(fs.readFileSync(path.join(__dirname, '../../../music', m[1]))); } const a = await fetch(new URL(q.url, base)); r.statusCode = a.status; r.setHeader('content-type', a.headers.get('content-type') || 'text/html'); r.end(Buffer.from(await a.arrayBuffer())); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const W = (await import('../../../src/weather-rules.ts')).default, want = process.argv[2] || 'rain', day = Array.from({ length: 30 }, (_, d) => d).find(d => W.today('dusk', d) === want); log('날씨', want, '날', day);
  try { for (const touch of process.argv[3] === 'gpu' ? [true] : [false, true]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'surima-8v-')), port = 9333 + touch;
    const proc = spawn(chromium.executablePath(), ['--user-data-dir=' + dir, '--remote-debugging-port=' + port, '--remote-allow-origins=*', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--no-proxy-server', '--window-size=900,640', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
    try {
      let list; for (let i = 0; i < 60; i++) { try { list = await J(port, '/json/list'); if (list.some(t => t.type === 'page')) break; } catch {} await H.sleep(250); }
      const t = list.find(t => t.type === 'page'), p = await attach(t.webSocketDebuggerUrl); await p.send('Page.enable'); await p.send('Runtime.enable');
      if (touch) { await p.send('Emulation.setDeviceMetricsOverride', { width: 740, height: 360, deviceScaleFactor: 1, mobile: true }); await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); }
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: PRE(day) }); await p.send('Page.navigate', { url });
      const until = async (e, s = 60) => { for (let i = 0; i < s * 5; i++) { if (await p.ev(e).catch(() => false)) return; await H.sleep(200); } throw Error('기다리다 그침: ' + e); };
      await until(`typeof physReady !== 'undefined' && physReady`); await p.ev(`JourneyRules.skip(Journey.save()); Journey.keep(); 1`);
      const b = JSON.parse(await p.ev(`(() => { const r = document.querySelector('#field-btn').getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`));
      if (touch) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b[0], y: b[1] }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: 'left', clickCount: 1 });
      await until('started && playing && FieldView.atHome()', 20); await H.sleep(2500);
      await p.ev(`{ const F = FieldRules, q = FieldView.field.packs.find(q => !q.boss && q.foes?.some(f => !f.dead)); player.pos.set(q.x, F.landBase(q.x, q.z + 7) + F.BODY.eye, q.z + 7); player.yaw = 0; } 1`); await H.sleep(2000);
      log('== ' + (touch ? '폰 (IS_TOUCH ' + await p.ev('IS_TOUCH') + ')' : 'PC')); log('싸움       ', await p.ev(ST));
      const other = await J(port, '/json/new?about:blank', 'PUT'); await J(port, '/json/activate/' + other.id); await H.sleep(3000); log('다른 탭 3초 ', await p.ev(ST)); await H.sleep(9000); log('다른 탭 12초', await p.ev(ST));
      await J(port, '/json/activate/' + t.id); await H.sleep(700); log('돌아온 뒤   ', await p.ev(ST), '사건', await p.ev('__ev.join()'));
      if (touch) { await J(port, '/json/close/' + other.id);
        await p.ev(`window.__gl = []; { const t0 = performance.now(); for (const n of ['webglcontextlost', 'webglcontextrestored', 'webglcontextcreationerror']) canvas.addEventListener(n, () => __gl.push(n.slice(12) + '@' + (performance.now() - t0 | 0))); } 1`);
        const gpu = () => fs.readdirSync('/proc').filter(x => /^\d+$/.test(x)).filter(x => { try { const c = fs.readFileSync(`/proc/${x}/cmdline`, 'utf8'); return c.includes('--type=gpu-process') && c.includes(dir) || c.includes('--type=gpu-process') && +fs.readFileSync(`/proc/${x}/stat`, 'utf8').split(') ')[1].split(' ')[1] === proc.pid; } catch { return false; } });
        const kill = () => { const g = gpu(); for (const x of g) process.kill(+x, 'SIGKILL'); return g.length; };
        const ink = `JSON.stringify(Object.fromEntries([...document.querySelectorAll('[data-beast]')].map(e => { const c = e.querySelector('canvas'); if (!c) return [e.dataset.beast, -1]; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return [e.dataset.beast, n]; })))`;
        // 첫 죽음: 잃자마자 도감을 연다 (8-04). 되찾은 뒤 다시 연다
        log('그래픽 프로세스 ' + kill() + '개 죽임'); await until('renderer.getContext().isContextLost()', 5); await p.ev(`Journey.show('foes'); 1`); log('잃은 동안 연 도감의 점', await p.ev(ink), await p.ev(GS));
        await until('!renderer.getContext().isContextLost()', 20); await H.sleep(1500); await p.ev('Journey.close(); 1'); await H.sleep(800); log('되찾은 뒤', await p.ev(GS)); await p.ev(`Journey.show('foes'); 1`); await H.sleep(300); log('되찾은 뒤 다시 연 도감의 점', await p.ev(ink), '| 새로 그린 그림', await p.ev(`(() => { const c = FieldView.beastArt('fox', 'x'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()`)); await p.ev('Journey.close(); 1'); await H.sleep(500);
        // 둘째 죽음: 그대로 두고 20초
        log('그래픽 프로세스 ' + kill() + '개 죽임'); for (const s of [1, 10, 10]) { await H.sleep(s * 1000); log('  +' + s + '초', await p.ev(GS)); } }
      p.close();
    } finally { proc.kill('SIGKILL'); await H.sleep(500); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
  } } finally { srv.closeAllConnections(); srv.close(); }
});
