'use strict';
/* 물리 한 틱의 시간과 JS ↔ WASM 호출 수를 잰다. 폴더를 여러 개 주면 같은 장면을 번갈아 돌려 비교한다. 다른 작업과 동시에 돌리지 말 것.
     node docs/core.measure.js                         지금 폴더
     node docs/core.measure.js /기준본/폴더 .            기준본(babf763 이후 아무 커밋)과 비교
     ROUNDS=5 node docs/core.measure.js …              반복 수 (기본 5)
   시계와 난수를 고정해 어느 폴더든 같은 틱에 같은 조각이 움직인다. 렌더링은 하지 않는다. 헤드리스 Chromium의 CPU 값이고 실기기 값이 아니다. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require('playwright');
const ROOTS = (process.argv.length > 2 ? process.argv.slice(2) : [path.join(__dirname, '..')]).map(d => path.resolve(d)), ROUNDS = +process.env.ROUNDS || 5;
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

async function run(browser, root) {
  const srv = http.createServer((q, r) => { // 격리 헤더가 있어야 performance.now의 눈금이 100 µs에서 5 µs로 줄어든다
    const iso = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' };
    if (q.url !== '/') { r.writeHead(404, iso); return r.end(); }
    r.writeHead(200, { ...iso, 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(root, 'index.html')).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  await p.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined; window.setInterval = () => 0;
    localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify({ v: 1, preset: 'low' }));
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    const real = performance.now.bind(performance); let vt = 1000, q = [], s = 7;
    window.__now = real; performance.now = () => vt; window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__frame = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); };
  });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
  await p.click('#start-btn'); await p.waitForFunction(() => locked, null, { polling: 50 });
  const out = await p.evaluate(() => {
    const T = { read: 0, tick: 0, calls: 0, ticks: 0 }, timed = (k, f) => function (...a) { const t = __now(); try { return f.apply(this, a); } finally { T[k] += __now() - t; } };
    const raw = { ...physEngine }; let counting = false, sink = 0;
    for (const k of Object.keys(physEngine)) if (typeof physEngine[k] === 'function') { const f = physEngine[k]; physEngine[k] = (...a) => { if (counting) T.calls++; return f(...a); }; }
    if (typeof syncPieces === 'function') syncPieces = timed('read', syncPieces); else syncFromEngine = timed('read', syncFromEngine);
    const step = timed('tick', stepPhysics); stepPhysics = (dt) => { T.ticks++; step(dt); };
    const measure = (n) => {
      Object.assign(T, { read: 0, tick: 0, calls: 0, ticks: 0 }); counting = true;
      let moving = 0; for (let i = 0; i < n; i++) { __frame(); moving += pieces.filter(p => p.state !== 'static').length; }
      counting = false;
      return { read: T.read / T.ticks * 1000, tick: T.tick / T.ticks * 1000, calls: T.calls / T.ticks, moving: moving / n, sum: pieces.reduce((s, p) => s + p.pos.x + p.pos.y + p.pos.z, 0) };
    };
    const back = () => { resetWorld(); while (physSuspended) __frame(); for (let i = 0; i < 60; i++) __frame(); };
    const blast = () => { for (const [x, z] of [[-10, -14], [12, -18], [0, 0]]) explode(new THREE.Vector3(x, 1, z), 40, 14, {}); };
    for (let i = 0; i < 120; i++) __frame();
    blast(); for (let i = 0; i < 90; i++) __frame(); back(); // 예열: JIT이 끝난 뒤를 잰다
    const r = {};
    r['가만히 서 있을 때'] = measure(120);
    blast(); r['전부 무너지는 중'] = measure(90); back();
    player.pos.set(6, 1.7, 2); player.vel.set(0, 0, 0); player.yaw = Math.atan2(6 - 12, 2 + 18); player.pitch = Math.atan2(5.6 - 1.7, Math.hypot(6, 20)); __frame();
    selectSpell(7); cleave.ax = 0.67 * innerWidth; cleave.ay = cleave.by = 0.5 * innerHeight; cleave.bx = 0.33 * innerWidth; cleave.plan = null; cleaveExecute();
    r['탑을 가른 직후'] = measure(60);
    // 경계만: 솔버를 한 틱 돌린 직후 조각 전부의 자세·속도·상태를 읽기만 한다 (화면 반영은 뺀다)
    blast(); const n = physEngine.blockCount(), way = { blockGet: () => { for (let i = 0; i < n; i++) for (let f = 0; f < 11; f++) sink += raw.blockGet(i, f); } };
    if (raw.eachChanged) way['스냅샷'] = () => raw.eachChanged((m, at) => { sink += m[at + 1]; });
    const only = Object.fromEntries(Object.keys(way).map(k => [k, 0]));
    for (let i = 0; i < 150; i++) { (raw.stepPieces || raw.step)(1 / 60); for (const k in way) { const t = __now(); way[k](); if (i >= 30) only[k] += (__now() - t) / 120 * 1000; } }
    return { r, only, n, sink };
  });
  await p.context().close(); srv.close();
  return out;
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const all = ROOTS.map(() => []);
  for (let k = 0; k < ROUNDS; k++) for (let i = 0; i < ROOTS.length; i++) { const j = (i + k) % ROOTS.length; all[j].push(await run(browser, ROOTS[j])); }
  console.log(`환경: Chromium ${browser.version()} 헤드리스, ${os.cpus()[0].model} × ${os.cpus().length}, ${ROUNDS}회 중앙값 [최소–최대]`);
  const only = all.map(runs => runs.map(r => r.only)), n = all[0][0].n;
  for (const runs of all) runs.forEach((r, i) => { runs[i] = r.r; });
  const g = (a) => `${med(a).toFixed(1)} [${Math.min(...a).toFixed(1)}–${Math.max(...a).toFixed(1)}]`;
  for (const name of Object.keys(all[0][0])) {
    console.log(`\n${name} (움직이는 조각 평균 ${all[0][0][name].moving.toFixed(0)}개)`);
    ROOTS.forEach((root, i) => {
      const of = (k) => all[i].map(r => r[name][k]);
      console.log(`  상태 받아 화면에 반영 ${g(of('read'))} µs/틱 | 물리 한 틱 ${g(of('tick'))} µs | 엔진 호출 ${med(all[i].map(r => r[name].calls)).toFixed(1)}회/틱 | ${root}`);
    });
    const sums = new Set(all.flat().map(r => r[name].sum)); if (sums.size !== 1) console.log('  주의: 폴더마다 결과가 달라 같은 일을 재지 않았다 ' + [...sums]);
  }
  console.log(`\n경계만: 조각 ${n}개의 상태를 읽기만 하는 시간 (µs/틱)`);
  ROOTS.forEach((root, i) => console.log('  ' + Object.keys(only[i][0]).map(k => `${k} ${g(only[i].map(o => o[k]))}`).join(' | ') + ` | ${root}`));
  await browser.close();
})();
