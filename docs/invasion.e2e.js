'use strict';
/* 침략 모드 시험 (브라우저): 시드를 고정한 봇으로 M1 수용 기준을 잰다.
     node docs/invasion.e2e.js                 전부 (판을 브라우저 여러 개에 나눠 동시에)
     node docs/invasion.e2e.js idle tower      일부만: idle fire tower blast retry rules
   필요: playwright + chromium. 시계·난수·오디오를 고정하고 렌더를 건너뛰므로 같은 시드는 매번 같은 판이 된다.
   화면·버튼·터치로 끝까지 가는 확인은 invasion.play.js가 한다. */
const http = require('node:http'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), PICK = process.argv.slice(2), SEEDS = (process.env.SEEDS || "1,2,3,4,5,6,7,8,9,10").split(",").map(Number);

const serve = () => new Promise(res => {
  const s = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'index.html')).pipe(r); });
  s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});

async function open(browser, url) {
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.logs = [];
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message));
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) p.logs.push(m.text()); });
  await p.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined;
    localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify({ v: 1, preset: 'low' }));
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.setInterval = () => 0;
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; };
    window.__frame = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); };
  });
  await p.goto(url);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
  await p.click('#invade-btn'); await p.waitForFunction(() => locked, null, { polling: 50 });
  // 마우스를 붙잡은 채로 두면 헤드리스 브라우저가 가짜 마우스 신호를 끝없이 보내 시험이 몇 배 느려진다 → 풀어 주고, 게임은 붙잡은 상태로 여기게 한다
  await p.evaluate(async () => {
    const off = new Promise(r => document.addEventListener('pointerlockchange', () => setTimeout(r, 0)));
    document.exitPointerLock(); await off;
    canvas.requestPointerLock = () => {}; // 다시 붙잡지 않는다
    locked = playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden');
  });
  await p.evaluate(() => {
    const T = window.__T = {
      frames(n, each) { for (let i = 0; i < n; i++) { if (each) each(i); __frame(); } },
      start(seed) { __seed(seed); startInvasion(seed); },
      // 판을 시작한다. bot은 매 프레임 불린다. 실제 진행은 Node 쪽이 advance를 나눠 부른다 (한 번에 다 돌리면 브라우저가 메모리를 돌려받지 못한다)
      begin(seed, bot) { T.start(seed); T.bot = bot; T.n = 0; T.skipped = 0; T.last = ''; T.log = []; },
      time: () => Math.round(run.stats.time + T.skipped),
      // 아무것도 움직이지 않는 준비 시간은 건너뛴다: 적도, 움직이거나 타는 조각도, 날아가는 주문도 없으면 결과가 같다
      quiet: () => run.phase === 'prep' && run.left > 0.1 && !run.foes.length && !projectiles.length && !chunks.length && !physSuspended && !pieces.some(p => p.state === 'active' || p.burning > 0),
      advance(frames) {
        for (let i = 0; i < frames; i++, T.n++) {
          if (run.phase === 'won' || run.phase === 'lost') break;
          if (T.n > 60 * 300) throw Error('5분이 지나도 판이 끝나지 않음');
          if (T.n % 30 === 0 && T.quiet()) { T.skipped += run.left - 0.05; run.left = 0.05; }
          if (T.bot) T.bot(T.n);
          __frame();
          const w = run.wave + run.phase;
          if (w !== T.last) { T.last = w; T.log.push(`${run.phase === 'lost' ? '패배' : run.phase === 'won' ? '승리' : run.wave + (run.phase === 'prep' ? '준비' : '웨이브')} ${T.time()}초 집 ${Math.round(invasionWorld.integrity() * 100)}%`); }
        }
        return run.phase === 'won' || run.phase === 'lost' ? { phase: run.phase, wave: run.wave, time: T.time(), integrity: +invasionWorld.integrity().toFixed(3), stats: { ...run.stats }, log: T.log } : null;
      },
      sync() { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); },
      aim(x, y, z) { const e = player.pos; player.yaw = Math.atan2(e.x - x, e.z - z); player.pitch = Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)); },
      look() { camera.rotation.order = 'YXZ'; camera.rotation.set(player.pitch, player.yaw, 0); camera.position.copy(player.pos); T.sync(); },
      // 바라보는 곳을 지나는 대각선으로 가르기를 긋는다. down: 화면에서 선이 내려가는 쪽 (1 오른쪽, -1 왼쪽)
      slash(down) {
        T.look(); selectSpell(CLEAVE_IDX);
        const W = innerWidth, H = innerHeight, r = 0.2 * H;
        const ok = cleaveBegin(W / 2 - r, H / 2 - down * r, 't'); if (!ok) return false;
        cleaveMove(W / 2 + r, H / 2 + down * r); __frame(); cleaveEnd(); __frame();
        return true;
      },
      // 준비 시간에 탑 서쪽으로 걸어가 기다리다가, 북동 무리의 선두가 탑 10 m 안에 들면 탑을 북쪽으로 비스듬히 자른다
      towerBot() {
        T.cut = false;
        return () => {
          if (T.cut) return;
          const dx = 2 - player.pos.x, dz = -18 - player.pos.z;
          __T.aim(12, 3.4, -18);
          if (Math.hypot(dx, dz) > 0.4) { T.walk(dx, dz); return; }
          T.walk(0, 0);
          if (run.foes.some(f => f.path === 'ne' && Math.hypot(f.x - 12, f.z + 18) < 10)) { T.cut = true; T.before = run.stats.crushed; T.cutAt = run.stats.time; T.at = [player.pos.x, player.pos.z]; T.slash(-1); }
        };
      },
      // 집이 시야를 가리는가
      blocked(f) {
        const e = player.pos, dx = f.x - e.x, dz = f.z - e.z;
        for (let t = 0.02; t < 0.98; t += 0.02) if (Math.abs(e.x + dx * t + 10) < 3.6 && Math.abs(e.z + dz * t + 14) < 3) return true;
        return false;
      },
      walk(dx, dz) { // 조이스틱으로 걷는다 (세계 방향)
        const l = Math.hypot(dx, dz), s = Math.sin(player.yaw), c = Math.cos(player.yaw);
        joyVec.x = l ? (dx * c - dz * s) / l : 0; joyVec.y = l ? (dx * s + dz * c) / l : 0; joyVec.mag = l ? 0.9 : 0;
      },
      // 가장 가까운 적에게 불꽃탄만 쏘는 단순한 봇. 반쯤 차지해 쏘고 0.35초 쉰다. 우리 집이 맞는지는 신경 쓰지 않는다.
      // move: 집이 시야를 가리면 집을 끼고 돌아 걷는다. 그 밖에는 서서 쏜다
      fireBot(move = true, hold = 0.5) {
        let rest = 0;
        return () => {
          rest -= 1 / 60;
          let near = null, best = 1e9;
          for (const f of run.foes) { const d = Math.hypot(f.x - player.pos.x, f.z - player.pos.z); if (d < best) { best = d; near = f; } }
          T.walk(0, 0);
          if (!near) { charging = false; charge = 0; return; }
          const t = best / 46, dash = near.act === 'walk' || near.act === 'dash';
          T.aim(near.x + (dash ? near.vx * t : 0), 0.5 + 1.25 * t * t, near.z + (dash ? near.vz * t : 0));
          if (move && T.blocked(near)) {
            const rx = player.pos.x + 10, rz = player.pos.z + 14, l = Math.hypot(rx, rz), side = Math.sign(rx * (near.z + 14) - rz * (near.x + 10)) || 1;
            T.walk(-rz / l * side + rx / l * (11 - l) * 0.3, rx / l * side + rz / l * (11 - l) * 0.3);
            return;
          }
          if (rest > 0) return;
          if (!charging) { selectSpell(0); charging = true; charge = 0; return; }
          if (charge < hold) return;
          camera.rotation.order = 'YXZ'; camera.rotation.set(player.pitch, player.yaw, 0); T.sync();
          charging = false; castSpell(0, charge); charge = 0; rest = 0.35;
        };
      },
    };
  });
  return p;
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const loop = async (p, start, arg) => { // 판 하나를 끝까지
  await p.evaluate(start, arg);
  let r = null;
  while (!(r = await p.evaluate(() => __T.advance(600))));
  return r;
};
const story = (r) => `${r.log.join(' → ')} (쓰러뜨림 ${r.stats.kills}, 깔림 ${r.stats.crushed})`;
// 저마다 { ok, text }를 돌려준다. ok가 없으면 참고용 수치
const JOBS = {
  idle: [1, 2, 3].map(seed => ({ name: `방치 (시드 ${seed})`, async run(p) {
    const r = await loop(p, (s) => __T.begin(s), seed);
    return { ok: r.phase === 'lost', text: story(r) };
  } })),
  fire: SEEDS.map(seed => ({ name: `불꽃탄만 (시드 ${seed})`, async run(p) {
    const r = await loop(p, (s) => __T.begin(s, __T.fireBot()), seed);
    return { win: r.phase === 'won', text: story(r) };
  } })),
  still: SEEDS.map(seed => ({ name: `불꽃탄만, 제자리 (시드 ${seed})`, async run(p) {
    const r = await loop(p, (s) => __T.begin(s, __T.fireBot(false)), seed);
    return { text: r.phase + ' ' + story(r) };
  } })),
  tower: [1, 2, 3, 4, 5].map(seed => ({ name: `탑 넘기기 (시드 ${seed})`, async run(p) {
    const r = await p.evaluate((s) => {
      __T.begin(s, __T.towerBot());
      // 준비 시간 20초 안에 걸어가는지도 함께 본다: 준비 시간을 건너뛰지 않는다
      let n = 0; while (!__T.cut && n++ < 60 * 45) { __T.bot(); __frame(); }
      const gauge = run.gauge; // 자른 직후: 비었어야 한다
      __T.frames(60 * 6);
      const t = pieces.filter(q => q.struct === 2 && q.pos.distanceTo(q.home) > 1);
      return { cut: __T.cut, gauge, at: __T.at, sec: __T.cutAt, crushed: run.stats.crushed - __T.before, fell: t.length, north: t.reduce((a, q) => a + q.pos.z, 0) / t.length };
    }, seed);
    return { ok: r.cut && r.gauge < 1 && r.north < -20 && r.crushed >= 3, text: `${r.sec.toFixed(1)}초에 절단, 탑 조각 ${r.fell}개의 평균 z ${r.north.toFixed(1)} (탑은 -18), 깔린 떼 ${r.crushed}마리` };
  } })),
  // 집의 네 면·모서리·지붕·안쪽을 정면과 비스듬히, 가까이와 멀리서 풀차지로 쏜다. 한 발마다 새 판
  blast: [0, 1, 2, 3].map(part => ({ name: `풀차지 불꽃탄 한 발 (${'남동북서'[part]}쪽)`, async run(p) {
    const r = await p.evaluate((part) => {
      // 터진 자리에서 가장 가까운 집 조각 겉면까지의 거리
      const gap = (s) => Math.min(...pieces.filter(q => q.struct === 1).map(q => {
        const v = new THREE.Vector3(...s).sub(q.home).applyQuaternion(q.homeQ.clone().invert()), h = q.half;
        return Math.hypot(Math.max(0, Math.abs(v.x) - h.x), Math.max(0, Math.abs(v.y) - h.y), Math.max(0, Math.abs(v.z) - h.z));
      }));
      const a = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][part], out = [];
      for (const dist of [8, 18]) for (const da of [0, 0.6]) for (const [ox, y] of [[0, 0.6], [0, 1.6], [2.4, 1.2], [-2.4, 2.8], [0, 4.6]]) {
        __T.start(1); run.left = 1e6; // 적이 오지 않게
        const cx = -10, cz = -14, tx = -Math.sin(a) * ox, tz = Math.cos(a) * ox;
        player.pos.set(cx + Math.cos(a + da) * dist, 1.7, cz + Math.sin(a + da) * dist);
        const hx = cx + Math.cos(a) * 2.8 + tx, hz = cz + Math.sin(a) * 2.8 + tz, d = Math.hypot(hx - player.pos.x, hz - player.pos.z);
        __T.aim(hx, y + 1.25 * (d / 46) ** 2, hz); __T.look(); selectSpell(0); castSpell(0, 1);
        let shot = null; const ex = explode; explode = function (c, ...o) { shot = c.toArray(); return ex.call(this, c, ...o); };
        __T.frames(60 * 6); explode = ex;
        out.push({ drop: 1 - invasionWorld.integrity(), hit: shot && gap(shot) < 3.5, gap: shot && gap(shot) });
        // 날아간 불꽃탄은 벽 조금 앞에서 터지기도 한다 → 벽 겉면에서 바로 터뜨린 경우도 잰다
        if (dist === 8 && !da) { __T.start(1); run.left = 1e6; detonate({ charge: 1, spell: 'fire' }, new THREE.Vector3(hx, y, hz)); __T.frames(60 * 6); out.push({ drop: 1 - invasionWorld.integrity(), hit: true, gap: 0 }); }
      }
      return out;
    }, part);
    const on = r.filter(x => x.hit), top = Math.max(...on.map(x => x.drop));
    return { ok: on.length >= 18 && top <= 0.1, text: `집에 맞은 ${on.length}/${r.length}발(벽까지 최대 ${Math.max(...on.map(x => x.gap)).toFixed(1)} m, 폭발 반경 5 m), 온전도 감소 최대 ${pct(top)}, 평균 ${pct(on.reduce((a, x) => a + x.drop, 0) / on.length)}` };
  } })),
  // 같은 벽에 풀차지를 거듭 쏘면 몇 발째에 무너지는가 (참고)
  again: [{ name: '같은 벽에 풀차지 8발', async run(p) {
    const r = await p.evaluate(() => {
      __T.start(1); run.left = 1e6; player.pos.set(1, 1.7, -14); const out = [];
      for (let i = 0; i < 8; i++) { __T.aim(-7, 1.4, -14); __T.look(); castSpell(0, 1); __T.frames(180); out.push(invasionWorld.integrity()); }
      return out;
    });
    return { text: '한 발마다 온전도 ' + r.map(pct).join(' ') };
  } }],
  // 난장판을 벌이고 끝까지 지고 "다시"를 누르기를 되풀이한다. 두 번째 판부터 자원이 늘지 않아야 한다
  retry: [{ name: '다시 10번', async run(p) {
    const cdp = await p.context().newCDPSession(p), rows = [];
    for (let i = 0; i < 12; i++) {
      await p.evaluate(() => {
        __T.frames(30);
        for (const [n, x, z] of [[0, 12, -18], [3, -10, -14], [5, 6, -20], [6, -8, -8]]) { __T.aim(x, 1.5, z); __T.look(); castSpell(n, 1); __T.frames(20); }
        for (const down of [-1, 1]) { run.gauge = 1; __T.aim(12, 3.4, -18); __T.slash(down); __T.frames(60); }
        run.left = 0.05; __T.frames(60 * 3);
        for (const q of pieces) if (q.struct === 1) q.charred = true; // 집을 잃은 것으로 친다 → 진짜 패배 절차를 밟는다
        __T.frames(150);
        lastRenderTs = 0; const raf = window.__frame; raf();
        if (!resultShown) throw Error('결과 화면이 뜨지 않음: ' + run.phase + ' ' + runEnd);
      });
      const t = Date.now(); await p.evaluate(() => document.getElementById('result-again').click());
      const click = Date.now() - t;
      const s = await p.evaluate(() => {
        locked = playing = true; pauseOverlay.classList.add('hidden');
        const phase = run.phase, wave = run.wave, left = run.left, home = pieces.every(q => q.state === 'static' && !q.frag && q.pos.distanceTo(q.home) < 1e-6);
        scene.updateMatrixWorld(true); renderer.render(scene, camera);
        const g = renderer.info.memory;
        return { phase, wave, left, home, integrity: invasionWorld.integrity(), geo: g.geometries, tex: g.textures, scene: scene.children.length, pieces: pieces.length, foes: foeViews.size, dom: document.querySelectorAll('*').length, prog: renderer.info.programs.length };
      });
      await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
      s.heap = (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576; s.click = click;
      rows.push(s);
    }
    const a = rows[1], z = rows[11], same = ['geo', 'tex', 'scene', 'pieces', 'foes', 'dom', 'prog'].filter(k => a[k] !== z[k]);
    const fresh = rows.every(r => r.phase === 'prep' && r.wave === 1 && r.left > 19 && r.home && r.integrity === 1), slow = Math.max(...rows.map(r => r.click));
    return { ok: fresh && !same.length && z.heap - a.heap < 1 && slow < 3000,
      text: `누른 뒤 준비 시작까지 최대 ${slow} ms, JS 힙 ${rows.map(r => r.heap.toFixed(1)).join(' ')} MB, 지오메트리 ${a.geo}→${z.geo}, 텍스처 ${a.tex}→${z.tex}, 장면 ${a.scene}→${z.scene}, DOM ${a.dom}→${z.dom}${same.length ? ', 달라진 것: ' + same : ''}${fresh ? '' : ', 처음 상태가 아닌 판이 있음 ' + JSON.stringify(rows.map(r => [r.phase, r.wave, r.left, r.home, r.integrity]))}` };
  } }],
  rules: [{ name: '게이지 · 재건 · 일시정지 · 자유 모드로', async run(p) {
    const bad = await p.evaluate(() => {
      const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
      const eng = () => { const o = []; for (let i = 0; i < physEngine.blockCount(); i++) for (let f = 0; f < 17; f++) o.push(physEngine.blockGet(i, f)); return o; };
      const same = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
      __T.start(3); __T.frames(2);
      const fresh = eng();
      // 가르기: 허공은 게이지를 쓰지 않고, 건물은 쓴다. 비면 그을 수 없다
      __T.aim(0, 30, 40); __T.slash(1); ok(run.gauge === 1, '허공을 그었는데 게이지가 줄었다');
      __T.aim(-10, 4.9, -14); ok(__T.slash(1), '게이지가 찼는데 그을 수 없다'); ok(run.gauge === 0, '집을 갈랐는데 게이지가 남았다');
      __T.frames(60); ok(!__T.slash(1), '게이지가 비었는데 그을 수 있다');
      run.gauge = 1; __T.aim(12, 3.4, -18); __T.slash(-1); __T.frames(200);
      const hurt = invasionWorld.integrity(), ruins = pieces.filter(q => q.struct === 2 && q.pos.distanceTo(q.home) > 1).length;
      ok(hurt < 1 && hurt > 0.4, '집 온전도 ' + hurt); ok(hurt < 1, '집을 갈랐는데 온전도가 그대로다'); ok(ruins > 50, '탑이 넘어가지 않았다 ' + ruins);
      // 일시정지: 세계와 남은 시간이 멈춘다
      playing = false; const l = run.left, e = eng(); __T.frames(60); ok(run.left === l && same(e, eng()), '일시정지했는데 세계가 흐른다'); playing = true;
      // 재건: 집만, 한 번만
      pressReset(); ok(physSuspended, '재건이 시작되지 않는다'); __T.frames(240); ok(!physSuspended, '재건이 4초 안에 끝나지 않는다');
      ok(invasionWorld.integrity() === 1, '재건했는데 온전도가 ' + invasionWorld.integrity());
      ok(pieces.filter(q => q.struct === 1).length === 136 && !pieces.some(q => q.frag && q.struct === 1), '집에 잘린 조각이 남았다');
      ok(pieces.every((q, i) => q.idx === i) && physEngine.blockCount() === pieces.length, '조각 번호가 코어와 어긋난다');
      const r2 = pieces.filter(q => q.struct === 2 && q.pos.distanceTo(q.home) > 1).length;
      ok(r2 > 50, '집만 재건해야 하는데 탑까지 돌아왔다 ' + r2);
      __T.frames(300); ok(invasionWorld.integrity() === 1, '재건한 집이 스스로 무너진다 ' + invasionWorld.integrity());
      __T.aim(-10, 1.6, -14); T_hit(); __T.frames(120);
      function T_hit() { __T.look(); castSpell(3, 1); }
      ok(run.rebuilt && !run.canRebuild(), '재건을 두 번 할 수 있다');
      pressReset(); ok(!physSuspended, '두 번째 재건이 시작됐다');
      // 다시: 처음 상태와 코어 값까지 같다
      __T.start(3); __T.frames(2); ok(same(fresh, eng()), '다시 시작한 월드가 처음과 다르다');
      // 자유 모드로: 폐허는 남고, 규칙은 예전으로, R은 전체 되돌리기
      run.gauge = 1; __T.aim(12, 3.4, -18); __T.slash(-1); __T.frames(200);
      leaveInvasion();
      ok(run === null && rule === InvasionRules.MODES.free && !document.body.classList.contains('invasion') && foeViews.size === 0, '자유 모드로 돌아오지 않았다');
      ok(pieces.filter(q => q.struct === 2 && q.pos.distanceTo(q.home) > 1).length > 50, '자유 모드로 나가자 폐허가 사라졌다');
      ok(__T.slash(1) !== false, '자유 모드인데 가르기에 게이지가 든다');
      __T.frames(60); pressReset(); __T.frames(300);
      ok(pieces.length === fresh.length / 17 && pieces.every(q => q.state === 'static' && !q.frag && !q.disturbed), '자유 모드의 되돌리기가 끝나지 않았다');
      const c0 = pieces.filter(q => q.struct === 1).length; __T.aim(-10, 1.2, -14); __T.look(); castSpell(0, 1); __T.frames(200);
      ok(pieces.filter(q => q.struct === 1 && q.pos.distanceTo(q.home) > 0.5).length > 15, '자유 모드인데 내구도가 남아 있다');
      return bad;
    });
    return { ok: !bad.length, text: bad.join(' / ') || '모두 확인' };
  } }],
};

async function worker(url, queue, done) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (let job; (job = queue.shift());) {
      const p = await open(browser, url), t = Date.now();
      const r = await job.run(p).catch(e => ({ ok: false, text: '멈춤: ' + e.message.split('\n').slice(0, 3).join(' ') }));
      if (p.logs.length) { r.ok = false; r.text += ' | 콘솔: ' + p.logs.slice(0, 3).join(' | '); }
      done.push({ ...job, ...r, ms: Date.now() - t });
      await p.context().close();
    }
  } finally { await browser.close(); }
}
(async () => {
  const names = PICK.length ? PICK : Object.keys(JOBS).filter(k => k !== 'still'), srv = await serve(), done = [], t = Date.now();
  // 오래 걸리는 판부터 나눠 준다
  const queue = names.flatMap(g => JOBS[g].map(j => ({ ...j, group: g }))).sort((a, b) => ['fire', 'still', 'idle', 'retry', 'blast'].indexOf(b.group) < 0 ? -1 : 0), order = names.flatMap(g => JOBS[g].map(j => j.name));
  await Promise.all(Array.from({ length: Math.min(queue.length, os.cpus().length) }, () => worker(srv.url, queue, done)));
  srv.close();
  done.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  let bad = 0;
  for (const d of done) { if (d.ok === false) bad++; console.log(`${d.ok === false ? '실패' : d.ok ? '확인' : d.win === undefined ? '참고' : d.win ? '승리' : '패배'}  ${d.name} [${(d.ms / 1000).toFixed(0)}초]  ${d.text}`); }
  const fire = done.filter(d => d.group === 'fire');
  if (fire.length) { const w = fire.filter(d => d.win).length, ok = w >= fire.length * 0.8; if (!ok) bad++; console.log(`${ok ? '확인' : '실패'}  불꽃탄만 쏘는 봇 ${fire.length}판 중 ${w}판 승리 (기준 80%)`); }
  console.log(`${((Date.now() - t) / 1000).toFixed(0)}초, ${bad ? '기준에 못 미친 항목 ' + bad + '개' : '모두 기준 안'}`);
  process.exitCode = bad ? 1 : 0;
})();
