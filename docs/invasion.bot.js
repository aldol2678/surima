'use strict';
/* 침략 시험이 함께 쓰는 도구: 시계·난수를 고정한 페이지 열기와, 페이지 안에서 도는 봇(__T). invasion.e2e.js와 invasion.play.js가 쓴다. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const buildPreview = require('../tools/preview-modes.js');

const serve = (o = {}) => new Promise(res => {
  const html = o.fieldOnly ? fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8') : buildPreview();
  const s = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
  s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});

// 자유 모드 시험(cleave·regression·wind)이 쓴다. 자유 모드는 본편에서 빠졌으므로 모드 프리뷰로 바꿔 내보낸다.
// 시작 화면에 자유 모드 단추가 아직 있는 옛 기준본은 파일 그대로 내보낸다
const freeHtml = (file) => { const html = fs.readFileSync(file, 'utf8'); return html.includes('id="start-btn"') ? html : buildPreview(html); };
const enterFree = async (p, press = 'click') => { if (await p.locator('#sr-pick').count()) await p[press]('#sr-pick'); await p[press]('#start-btn'); };

/** @param {string=} executablePath Optional explicit Chromium executable for isolated QA. */
const launch = (executablePath = undefined) => chromium.launch({ ...(executablePath ? { executablePath } : {}), args: [...(executablePath ? ['--no-sandbox'] : []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (p, f) => p.waitForFunction(f, null, { polling: 50 }); // 시험이 requestAnimationFrame을 가져가므로 시간으로 확인한다

// o: { vp, touch, gfx, scale, fieldOnly, timeout }
async function open(browser, url, o = {}) {
  const p = await (await browser.newContext({ viewport: o.vp || { width: 640, height: 360 }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.scale || 1 })).newPage(); p.logs = [];
  if (o.timeout) p.setDefaultTimeout(o.timeout);
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message));
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) p.logs.push(m.text()); });
  await p.addInitScript(({gfx, fieldOnly}) => {
    window.AudioContext = window.webkitAudioContext = undefined;
    localStorage.setItem(fieldOnly ? 'wizard-sandbox:gfx:v1' : 'surima-modes:gfx:v1', JSON.stringify(gfx));
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.setInterval = () => 0;
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; };
    window.__draw = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 0; shadowDirty = true; lastShadowT = -1e9; c.forEach(f => f(vt)); };
    window.__frame = (ms) => { vt += ms > 0 ? ms : 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); };
  }, { gfx: o.gfx || { v: 1, preset: 'low' }, fieldOnly: !!o.fieldOnly });
  await p.goto(url);
  await wait(p, () => typeof physReady !== 'undefined' && physReady);
  // 마우스를 붙잡은 채로 두면 헤드리스 브라우저가 가짜 마우스 신호를 끝없이 보내 시험이 몇 배 느려진다 → 풀어 주고, 게임은 붙잡은 상태로 여기게 한다
  p.unhook = () => p.evaluate(async () => {
    if (!document.pointerLockElement) return;
    const off = new Promise(r => document.addEventListener('pointerlockchange', () => setTimeout(r, 0), { once: true }));
    document.exitPointerLock(); await off;
    locked = playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden');
  });
  p.begin = async () => {
    await p.click('#sr-pick'); await p.click('#invade-btn'); await wait(p, () => locked); await p.unhook();
    await p.evaluate(() => { canvas.requestPointerLock = () => {}; }); // 다시 붙잡지 않는다
  };
  await p.evaluate(() => {
    const T = window.__T = {
      // 상위 마법을 검사하는 판만 들판에 들어가기 전에 해당 서클로 준비한다.
      prepareCircle(circle) {
        const rules = GrowthRules.create(Growth.data,Growth.eq.data), g = rules.fresh();
        const error = rules.apply(g, 'preview', circle);
        if (error || !rules.clean(g)) throw Error(error || '서클 준비 실패');
        shopSave().growth = g;
      },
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

module.exports = { serve, launch, open, wait, freeHtml, enterFree };
