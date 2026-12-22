'use strict';
/* 장면 기록기: 본게임 index.html(고치지 않음)을 시드·시계 고정으로 돌리고, 게임이 Rust 코어(house.wasm)에 한 호출을 순서대로 적는다.
     node lab/engine-render/tools/record.js
   시험 페이지는 이 호출을 같은 house.wasm에 그대로 다시 넣어 물리를 '라이브로' 계산한다. 자세를 녹화해 트는 것이 아니다.
   함께 저장: 조각 모양·재질, 틱마다의 자세 해시(재생이 게임과 같은지 확인용), 핵심 틱의 게임 화면(건물·땅·길만 남긴 것).
   필요: playwright + chromium */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const { execSync } = require('node:child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../../..'), OUT = path.join(__dirname, '../trace');
const SHOT_DIR = process.argv[2] || path.join(OUT, 'game'); // 게임 화면을 둘 곳
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
const { viewFor, W, H } = require('../src/view.js');
const VIEW = { w: W, h: H, ...viewFor(W / H) };

(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
  await new Promise(f => srv.listen(0, '127.0.0.1', f));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(), logs = [];
  p.on('pageerror', e => logs.push(e.message));
  await p.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined;
    localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify({ v: 1, preset: 'high' }));
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.setInterval = () => 0;
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; };
    window.__frame = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); };
    // 코어 파사드를 처음부터 감싼다. 읽기만 하는 호출은 적지 않는다
    const READS = new Set(['abiVersion', 'blockCount', 'blockGet', 'chunkGet']);
    const rec = window.__rec = { calls: [] };
    let api;
    Object.defineProperty(window, 'HouseWasmCore', { configurable: true, get: () => api, set(v) {
      const load = v.load;
      api = { ...v, load: async (u) => {
        const core = await load(u), w = {};
        for (const k of Object.keys(core)) {
          if (typeof core[k] !== 'function' || READS.has(k)) { w[k] = core[k]; continue; }
          w[k] = (...a) => {
            if (k === 'eachChanged') { rec.calls.push(['eachChanged']); return core.eachChanged(...a); }
            if (k === 'releaseChunk') { // 난수 함수 대신 뽑힌 값을 적는다
              const list = [], r = core.releaseChunk(a[0], a[1], a[2], () => { const x = a[3](); list.push(x); return x; });
              rec.calls.push([k, a[0], a[1], a[2], list]); return r;
            }
            rec.calls.push([k, ...JSON.parse(JSON.stringify(a))]);
            return core[k](...a);
          };
        }
        return w;
      } };
    } });
  });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
  await p.click('#start-btn'); await p.waitForFunction(() => locked, null, { polling: 50 });
  fs.mkdirSync(SHOT_DIR, { recursive: true });

  const out = await p.evaluate(async ({ hashSrc, VIEW }) => {
    const poseHash = new Function('return ' + hashSrc)();
    const mats = [], matId = (m) => { let i = mats.findIndex(x => x.m === m); if (i < 0) { i = mats.length; const n = Object.keys(MAT).find(k => MAT[k] === m) || 'cap' + i; mats.push({ m, name: n, color: m.color.getHex(), rough: m.roughness, flat: !!m.flatShading }); } return i; };
    const meshes = [], meshIds = new Map();
    const meshId = (mesh) => {
      if (meshIds.has(mesh)) return meshIds.get(mesh);
      const g = mesh.geometry, i = meshes.length, P = g.parameters;
      meshIds.set(mesh, i);
      if (g.type === 'BoxGeometry') meshes.push({ box: [P.width, P.height, P.depth] });
      else if (g.groups.length === 2) meshes.push({ pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), skin: g.groups[0].count });
      else meshes.push(null); // 나무·바위: 이 장면에서는 그리지 않는다
      return i;
    };
    const shown = []; // 번호 → "메시,재질"
    const viewDiff = () => {
      const d = [];
      pieces.forEach((pc, i) => {
        if (pc.struct !== 1 && pc.struct !== 2) return;
        const m = pc.mesh.material, v = [i, meshId(pc.mesh), Array.isArray(m) ? m.map(matId) : [matId(m)]], k = JSON.stringify(v);
        if (shown[i] !== k) { shown[i] = k; const o = pc.mesh; d.push([...v, [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w], pc.struct]); }
      });
      return d;
    };
    const pose = () => { const a = new Float64Array(pieces.length * 7); pieces.forEach((pc, i) => { const o = pc.mesh; a.set([o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w], i * 7); }); return a; };
    const ticks = [], hashes = [], shots = {}, scaled = new Set(), marks = {};
    let settle = null;
    const tick = () => {
      __frame();
      const calls = __rec.calls;
      if (!calls.some(c => c[0] === 'stepPieces')) return false; // 가르기 선을 긋는 동안 시간이 멈춘 프레임: 다음 틱에 합친다
      __rec.calls = [];
      for (const pc of pieces) if ((pc.struct === 1 || pc.struct === 2) && pc.mesh.scale.x !== 1) scaled.add(pc.idx);
      ticks.push({ c: calls, v: viewDiff() }); hashes.push(poseHash(pose()));
      return true;
    };
    // 게임 렌더러로 건물·땅·길만 그린 화면. 시험 페이지의 A가 '지금 방식'과 같은지 견주는 기준이다
    const gameShot = () => {
      const keep = new Set([ground, ...scene.children.filter(o => o.isMesh && o.material === pathMat)]), hid = [];
      for (const pc of pieces) if (pc.struct === 1 || pc.struct === 2) keep.add(pc.mesh);
      const hide = (o) => { if (o.visible) { o.visible = false; hid.push(o); } };
      for (const o of scene.children) if (!o.isLight && !keep.has(o)) hide(o);
      camera.children.forEach(hide);
      for (const pc of pieces) if (pc.mesh.userData.flag) hide(pc.mesh.userData.flag);
      const lights = scene.children.filter(o => o.isPointLight).map(o => [o, o.intensity]); lights.forEach(([o]) => { o.intensity = 0; });
      const cam = new THREE.PerspectiveCamera(VIEW.fov, VIEW.w / VIEW.h, VIEW.near, VIEW.far);
      cam.position.set(...VIEW.eye); cam.lookAt(...VIEW.target);
      renderer.setPixelRatio(1); renderer.setSize(VIEW.w, VIEW.h, false); renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, cam);
      const png = renderer.domElement.toDataURL('image/png'), info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      hid.forEach(o => { o.visible = true; }); lights.forEach(([o, v]) => { o.intensity = v; });
      return { png, info };
    };
    const at = (x, z, tx, ty, tz) => { player.pos.set(x, 1.7, z); player.vel.set(0, 0, 0); player.yaw = Math.atan2(x - tx, z - tz); player.pitch = Math.atan2(ty - 1.7, Math.hypot(tx - x, tz - z)); };
    const until = (n, label) => { while (ticks.length < n) tick(); if (label) marks[label] = ticks.length; };
    // 톡 쏘기가 아니라 차지한 만큼의 한 발
    const cast = (k, c) => { tick(); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); selectSpell(k - 1); castSpell(curSpell, c); };

    // 묻힌 바위가 자리 잡을 때까지(회귀 시험과 같은 120프레임). 시험 페이지는 이 구간을 그리지 않고 한 번에 계산한다
    __seed(99); for (let i = 0; i < 120; i++) tick(); __seed(99);
    settle = ticks.splice(0); hashes.length = 0; shown.length = 0;
    settle = settle.flatMap(t => t.c);
    const start = { v: viewDiff(), n: pieces.length };
    const shoot = (n) => { until(n); shots[n] = gameShot(); };

    shoot(20);
    at(4, 0, 12, 4.4, -18); tick();                                   // 석탑을 대각선으로 가른다 (잘린 불규칙한 조각)
    selectSpell(7); if (!cleaveBegin(0.34 * innerWidth, 0.74 * innerHeight, 'm')) throw Error('선을 긋지 못함');
    cleaveMove(0.66 * innerWidth, 0.26 * innerHeight); __frame(); __frame(); cleaveEnd(); tick();
    if (!cleaveStats.split) throw Error('아무것도 잘리지 않음');
    marks['가르기'] = ticks.length; const split = cleaveStats.split;
    shoot(100);
    until(130); at(-10, -2, -10, 1.6, -11); cast(4, 1); marks['집에 바위'] = ticks.length;
    shoot(180);
    until(190); at(-6, -3, -10, 2.4, -13); cast(1, 1); marks['집에 불꽃탄'] = ticks.length;
    until(250); at(6, -6, 12, 1.2, -18); cast(5, 1); marks['석탑 밑동에 증기 폭발'] = ticks.length;
    shoot(300);
    until(330); at(-13, -4, -10, 1.0, -14); cast(4, 1); marks['집에 바위 2'] = ticks.length;
    shoot(420);
    shoot(600);
    return { settle, start, ticks, hashes, meshes, mats: mats.map(({ m, ...r }) => r), marks, split, shots, scaled: scaled.size, pieces: pieces.length,
      active: pieces.filter(q => (q.struct === 1 || q.struct === 2) && q.disturbed).length,
      road: scene.children.filter(o => o.isMesh && o.material === pathMat).map(o => ({ box: [o.geometry.parameters.width, o.geometry.parameters.height, o.geometry.parameters.depth], pos: o.position.toArray(), quat: o.quaternion.toArray() })) };
  }, { hashSrc: require('../src/pose-hash.js').poseHash.toString(), VIEW });
  await browser.close(); srv.close();
  if (logs.length) throw Error('콘솔 오류: ' + logs.join(' | '));
  if (out.scaled) throw Error('크기가 바뀐 조각이 있다: 재생이 배율을 다루지 않는다');

  const shotInfo = {};
  for (const [k, s] of Object.entries(out.shots)) { fs.writeFileSync(path.join(SHOT_DIR, `game-${k}.png`), Buffer.from(s.png.split(',')[1], 'base64')); shotInfo[k] = s.info; }
  delete out.shots;
  const meta = { game: execSync('git log -1 --format=%H -- index.html', { cwd: ROOT }).toString().trim(), indexSha256: sha('index.html'), wasmSha256: sha('house.wasm'), view: VIEW, shotInfo };
  const json = JSON.stringify({ meta, ...out });
  fs.writeFileSync(path.join(OUT, 'collapse.json.br'), zlib.brotliCompressSync(json, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } }));
  console.log({ json: json.length, br: fs.statSync(path.join(OUT, 'collapse.json.br')).size, ticks: out.ticks.length, split: out.split, pieces: out.pieces, active: out.active, meshes: out.meshes.length, mats: out.mats.map(m => m.name).join(), marks: out.marks, shotInfo });
})().catch(e => { console.error(e); process.exit(1); });
