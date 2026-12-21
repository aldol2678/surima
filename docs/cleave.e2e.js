'use strict';
/* 가르기(Cleave) 브라우저 종단 테스트.  필요: playwright + chromium (저장소 의존성에는 넣지 않는다)
     node docs/cleave.e2e.js                    전체 (순서대로)
     node docs/cleave.e2e.js rust js            일부만: rust js edge input mobile spells
     BASE_DIR=/기준본/폴더 node docs/cleave.e2e.js spells   기준본 index.html과 기존 주문 7종 결과를 비교
     SHOT_DIR=/폴더                              세 장면 스크린샷 저장
   시계(rAF·performance.now)와 난수를 고정해 결과가 매번 같다. 실제 시간 측정은 docs/cleave.measure.js가 한다. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), SHOT = process.env.SHOT_DIR;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const ONLY = process.env.SPELLS && process.env.SPELLS.split(',').map(Number); // 기존 주문 묶음을 나눠 돌릴 때
let checks = 0, failed = 0, group = '';
const ok = (c, msg) => { checks++; if (!c) { failed++; console.error(`  FAIL [${group}] ${msg}`); } };

const waitFn = (p, f, a) => p.waitForFunction(f, a, { polling: 50 }); // rAF를 가로챘으므로 타이머로 폴링한다
const serve = (dir) => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/wasm' });
    fs.createReadStream(f).pipe(r);
  });
  s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/index.html`, close: () => s.close() }));
});

async function open(browser, url, o = {}) {
  const ctx = await browser.newContext({ viewport: o.vp || { width: 640, height: 360 }, hasTouch: !!o.touch, isMobile: !!o.touch });
  const p = await ctx.newPage(); p.logs = [];
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) p.logs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message));
  await p.addInitScript(({ touch, gfx, mute }) => {
    if (mute) { window.AudioContext = window.webkitAudioContext = undefined; } // 오디오 준비 시점(실시간)이 난수 순서를 바꾸지 않게
    if (gfx && !localStorage.getItem('wizard-sandbox:gfx:v1')) localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify(gfx));
    // 포인터 락 중 mouse.down/up이 만들어 내는 가짜 이동(-319,-310)을 막는다. 테스트의 이동은 아래 drag가 직접 보낸다
    if (!touch) document.addEventListener('mousemove', e => { if (e.isTrusted && document.pointerLockElement) e.stopImmediatePropagation(); }, true);
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; };
    window.__tick = (n) => { for (let i = 0; i < n; i++) { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); } };
    window.__draw = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 0; shadowDirty = true; lastShadowT = -1e9; c.forEach(f => f(vt)); };
  }, { touch: !!o.touch, mute: !!o.mute, gfx: o.gfx === undefined ? { v: 1, preset: 'low' } : o.gfx });
  await p.goto(url);
  await waitFn(p, () => typeof physReady !== 'undefined' && physReady);
  if (o.touch) await p.tap('#start-btn'); else { await p.click('#start-btn'); await waitFn(p, () => locked); }
  p.tick = (n) => p.evaluate(n => __tick(n), n);
  p.shot = async (f) => { if (!SHOT) return; await p.evaluate(() => __draw()); await p.screenshot({ path: path.join(SHOT, f + '.png') }); };
  p.look = (x, z, tx, ty, tz) => p.evaluate(([x, z, tx, ty, tz]) => {
    player.pos.set(x, 1.7, z); player.vel.set(0, 0, 0);
    player.yaw = Math.atan2(x - tx, z - tz); player.pitch = Math.atan2(ty - 1.7, Math.hypot(tx - x, tz - z)); __tick(1);
  }, [x, z, tx, ty, tz]);
  p.setEngine = async (m) => { if (await p.evaluate(() => physMode) !== m) { await p.evaluate(() => document.getElementById('phys-toggle').click()); await waitFn(p, m => physMode === m, m); } };
  // 화면 비율 좌표 (0~1)로 선을 긋는다. 시작점만 직접 놓고, 끝점은 게임의 마우스 이동 처리로 옮긴다
  p.stroke = async ([ax, ay, bx, by], release = true) => {
    const v = p.viewportSize(), W = v.width, H = v.height;
    await p.mouse.down();
    await p.evaluate(([ax, ay, dx, dy]) => {
      cleave.ax = cleave.bx = ax; cleave.ay = cleave.by = ay;
      for (let i = 0; i < 8; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx / 8, movementY: dy / 8 }));
    }, [ax * W, ay * H, (bx - ax) * W, (by - ay) * H]);
    await p.tick(2);
    if (release) await p.mouse.up();
  };
  await p.tick(120); // 땅에 묻힌 바위 6개는 코어가 첫 스텝들에서 0.2 m쯤 밀어 올린다(기준본과 같음). 자리 잡은 뒤를 기준으로 삼는다
  await p.evaluate(() => {
    window.__first = pieces.slice();
    window.__home = pieces.map(p => [...p.mesh.position.toArray(), ...p.mesh.quaternion.toArray(), ...p.mesh.scale.toArray()]);
    window.__sup = pieces.map(p => [p.supporters.map(q => __first.indexOf(q)).join(), p.dependents.map(q => __first.indexOf(q)).join()].join('|'));
    window.__mat = pieces.map(p => p.mesh.material);
    window.__par = pieces.map(p => p.mesh.children.length);
    window.__eng = () => { const o = []; for (let i = 0; i < physEngine.blockCount(); i++) { const b = []; for (let f = 0; f < 17; f++) b.push(physEngine.blockGet(i, f)); o.push(b); } return o; };
    window.__eng0 = __eng();
    // 처음 상태와 다른 점을 모두 적는다 (빈 배열이면 완전 복원)
    window.__diff = () => {
      const d = [];
      if (pieces.length !== __first.length) d.push('조각 수 ' + pieces.length);
      if (physEngine.blockCount() !== __first.length) d.push('엔진 블록 수 ' + physEngine.blockCount());
      pieces.forEach((p, i) => {
        if (p !== __first[i]) d.push(i + ' 다른 객체');
        if (p.state !== 'static' || p.chunk || p.frag || p.disturbed || p.lift) d.push(i + ' 상태 ' + [p.state, !!p.chunk, !!p.frag, p.disturbed, p.lift]);
        const h = [...p.mesh.position.toArray(), ...p.mesh.quaternion.toArray(), ...p.mesh.scale.toArray()];
        if (h.some((x, k) => Math.abs(x - __home[i][k]) > 1e-9)) d.push(i + ' 위치');
        if (!p.mesh.parent) d.push(i + ' 장면에 없음');
        if (p.mesh.material !== __mat[i]) d.push(i + ' 재질');
        if (p.mesh.children.length !== __par[i]) d.push(i + ' 자식(깃발)');
      });
      if (pieces.some((p, i) => [p.supporters.map(q => __first.indexOf(q)).join(), p.dependents.map(q => __first.indexOf(q)).join()].join('|') !== __sup[i])) d.push('지지 관계');
      const e = __eng(), bad = e.findIndex((b, i) => !__eng0[i] || b.some((x, f) => Math.abs(x - __eng0[i][f]) > 1e-3)); if (bad >= 0) d.push('엔진 블록 상태 ' + bad);
      if (debrisCountEl.textContent !== '0') d.push('카운터 ' + debrisCountEl.textContent);
      if (chunks.length) d.push('덩어리 남음');
      return d.slice(0, 6);
    };
    // 잘린 구조물에서 평면을 여전히 가로지르는 조각 수 (0이어야 '조각 단위 분리'가 아니다)
    window.__straddle = (struct, plane) => pieces.filter(p => p.struct === struct).filter(p => {
      let lo = 1e9, hi = -1e9; for (const v of pieceWorldVerts(p)) { const s = CleaveCore.dot(plane.n, v) - plane.d; lo = Math.min(lo, s); hi = Math.max(hi, s); }
      return lo < -0.031 && hi > 0.031;
    }).length;
    window.__exec = cleaveExecute; cleaveExecute = function () { const r = __exec(); window.__plan = r; window.__left = [...r.structs].reduce((n, s) => n + __straddle(s, r.plane), 0); return r; };
    window.__meshSync = () => { let w = 0; for (const p of pieces) if (!p.mesh.parent) w++; return w; };
  });
  return p;
}
const settle = async (p) => { await p.keyboard.press('r'); for (let i = 0; i < 12; i++) { await p.tick(30); if (await p.evaluate(() => !physSuspended && !pieces.some(q => q.state === 'resetting'))) { await p.tick(120); return; } } ok(false, '되돌리기가 6초 안에 끝나지 않음'); };
const total = (p) => p.evaluate(() => +document.getElementById('debris-count').parentElement.textContent.replace(/[^0-9/]/g, '').split('/')[1]);

const SCENES = {
  '수평(탑 상단)': { id: 'horiz', at: [6, 2, 12, 5.6, -18], s: [0.67, 0.5, 0.33, 0.5], struct: 2 },
  '대각선(탑)': { id: 'diag', at: [4, 0, 12, 4.4, -18], s: [0.34, 0.74, 0.66, 0.26], struct: 2 },
  '수직(집 좌우)': { id: 'vert', at: [-10, 2, -10, 3, -14], s: [0.5, 0.13, 0.506, 0.9], struct: 1 },
};
async function scenes(browser, url, mode) {
  const p = await open(browser, url, SHOT ? { vp: { width: 1280, height: 720 }, gfx: { v: 1, preset: 'custom', shadows: true, shadowSize: 1024, particles: 0.65, resolution: 1, fpsCap: 45 } } : {});
  await p.setEngine(mode); await p.tick(60);
  await p.keyboard.press('8');
  for (const [name, S] of Object.entries(SCENES)) {
    group = mode + ' ' + name;
    await p.look(...S.at);
    await p.tick(180);
    ok((await p.evaluate(() => __diff())).length === 0, '절단 전 3초 동안 스스로 움직이거나 무너짐: ' + await p.evaluate(() => __diff().join('; ')));
    await p.stroke(S.s, false);
    ok(await p.evaluate(() => cleave.on && cleavePreview.visible && cleaveHud.className.includes('on')), '드래그 중 절단선 미리보기 없음');
    const frozen = await p.evaluate(() => { const a = JSON.stringify(__eng()); __tick(30); return a === JSON.stringify(__eng()); });
    ok(frozen, '긋는 동안 세계가 멈추지 않음');
    if (mode === 'RUST_WASM') await p.shot(S.id + '_1_line');
    await p.mouse.up(); await p.tick(1);
    const a = await p.evaluate((st) => {
      const pl = __plan.plane, list = pieces.filter(q => q.struct === st), side = (q) => pl.n[0] * q.pos.x + pl.n[1] * q.pos.y + pl.n[2] * q.pos.z - pl.d > 0;
      window.__A = list.filter(side); window.__B = list.filter(q => !side(q));
      window.__com = (l) => { let m = 0, c = [0, 0, 0]; for (const q of l) { m += q.mass; c[0] += q.mass * q.mesh.position.x; c[1] += q.mass * q.mesh.position.y; c[2] += q.mass * q.mesh.position.z; } return c.map(x => x / m); };
      const mass = (l) => l.reduce((s, q) => s + q.mass, 0);
      return { split: cleaveStats.split, n: pieces.length, frag: pieces.filter(q => q.frag).length, bc: physEngine.blockCount(), left: __left, nA: __A.length, nB: __B.length, cA: __com(__A), cB: __com(__B),
        mass: mass(list) / mass(__first.filter(q => q.struct === st)), caps: pieces.filter(q => q.frag).every(q => q.polys.some(f => f.cap) && q.mesh.geometry.groups[1].count >= 3) };
    }, S.struct);
    ok(a.split >= 8, `잘린 조각 ${a.split}개`);
    ok(a.n === 441 + a.split && a.frag === 2 * a.split, `조각 수 ${a.n}, 단면 조각 ${a.frag}`);
    ok(a.bc === a.n, `엔진 블록 ${a.bc} != 조각 ${a.n}`);
    ok(a.left === 0, `평면을 가로지른 채 남은 조각 ${a.left}개`);
    ok(a.caps, '단면 캡이 없는 조각이 있음');
    ok(Math.abs(a.mass - 1) < 0.01, `질량 보존 ${a.mass}`);
    for (const [t, f] of [[45, '2_split'], [65, '3_fall'], [240, '4_rest']]) { await p.tick(t); if (mode === 'RUST_WASM') await p.shot(S.id + '_' + f); }
    const b = await p.evaluate(() => ({ cA: __com(__A), cB: __com(__B), stat: __B.filter(q => q.state === 'static').length, cnt: +debrisCountEl.textContent, fin: pieces.every(q => q.mesh.position.toArray().every(Number.isFinite)), low: Math.min(...pieces.map(q => q.mesh.position.y)), ch: chunks.length }));
    const mv = (x, y) => Math.hypot(x[0] - y[0], x[2] - y[2]);
    ok(b.fin && b.low > -0.5, `조각 위치 이상 (최저 ${b.low})`);
    ok(b.ch === 0, '6초 뒤에도 덩어리가 조각 물리로 넘어가지 않음');
    if (S.id === 'vert') {
      const g0 = mv(a.cA, a.cB), g1 = mv(b.cA, b.cB);
      ok(g1 > g0 + 0.7, `두 덩어리가 벌어지지 않음 ${g0.toFixed(2)} → ${g1.toFixed(2)}`);
      ok(b.cA[1] < a.cA[1] - 0.4 && b.cB[1] < a.cB[1] - 0.4, '양쪽이 무너지지 않음');
    } else {
      ok(mv(a.cA, b.cA) > 1.5 && b.cA[1] < a.cA[1] - 2, `위 덩어리가 분리·붕괴하지 않음: 수평 ${mv(a.cA, b.cA).toFixed(2)}, 높이 ${a.cA[1].toFixed(2)} → ${b.cA[1].toFixed(2)}`);
      ok(b.stat / a.nB > 0.9 && mv(a.cB, b.cB) < 0.3, `아래 덩어리가 서 있지 않음 (${b.stat}/${a.nB})`);
    }
    ok(b.cnt > 0 && b.cnt <= 441, '파괴 카운터 ' + b.cnt);
    console.log(`  ${group}: 절단 ${a.split} → 조각 ${a.n}, 남은 걸침 ${a.left}, 위/오른쪽 ${a.nA} 아래/왼쪽 ${a.nB}, 무게중심 높이 ${a.cA[1].toFixed(2)}→${b.cA[1].toFixed(2)} / ${a.cB[1].toFixed(2)}→${b.cB[1].toFixed(2)}, 카운터 ${b.cnt}`);
    const tot = await total(p);
    await settle(p);
    const d = await p.evaluate(() => __diff()); ok(!d.length, 'R 복원이 완전하지 않음: ' + d.join('; '));
    ok(await total(p) === tot && tot === 3984, '카운터 분모가 바뀜 ' + tot);
    await p.shot(S.id + '_5_reset');
  }
  group = mode; ok(!p.logs.length, '콘솔 오류: ' + p.logs.join(' | '));
  await p.context().close();
}

async function edge(browser, url) {
  const p = await open(browser, url); await p.keyboard.press('8');
  group = '연속 절단';
  await p.look(6, 2, 12, 5.6, -18);
  await p.stroke([0.67, 0.5, 0.33, 0.5]); await p.tick(50);
  ok(await p.evaluate(() => chunks.length === 1), '첫 절단 덩어리 없음');
  await p.stroke([0.44, 0.1, 0.45, 0.8]); await p.tick(1);
  const air = await p.evaluate(() => ({ split: cleaveStats.split, n: pieces.length, bc: physEngine.blockCount(), nested: pieces.filter(q => q.frag && q.root && !__first.includes(q)).length }));
  ok(air.split > 0 && air.n === air.bc, `공중 덩어리·남은 탑 재절단: ${JSON.stringify(air)}`);
  await p.tick(200); await p.stroke([0.2, 0.55, 0.8, 0.62]); await p.tick(120);
  ok(await p.evaluate(() => pieces.length === physEngine.blockCount() && +debrisCountEl.textContent <= 441), '세 번째 절단 후 블록 수·카운터');
  await settle(p); let d = await p.evaluate(() => __diff()); ok(!d.length, '연속 절단 뒤 복원: ' + d.join('; '));
  group = '상한';
  await p.look(-10, 2, -10, 3, -14);
  for (let i = 0; i < 14; i++) { await p.stroke(i % 2 ? [0.1, 0.3 + i * 0.02, 0.9, 0.3 + i * 0.02] : [0.3 + i * 0.03, 0.05, 0.3 + i * 0.03, 0.95]); await p.tick(3); }
  const cap = await p.evaluate(() => [pieces.length, physEngine.blockCount(), CLEAVE_MAX_PIECES, pieces.every(q => q.mesh.position.toArray().every(Number.isFinite))]);
  ok(cap[0] <= cap[2] && cap[0] === cap[1] && cap[3], '조각 상한 ' + cap); console.log(`  14번 연달아 절단: 조각 ${cap[0]} (상한 ${cap[2]})`);
  await settle(p); d = await p.evaluate(() => __diff()); ok(!d.length, '상한까지 자른 뒤 복원: ' + d.join('; '));
  group = '엔진 전환';
  await p.look(6, 2, 12, 5.6, -18); await p.stroke([0.67, 0.5, 0.33, 0.5]); await p.tick(40);
  await p.setEngine('JS_FALLBACK'); await p.tick(60);
  ok(await p.evaluate(() => pieces.length === physEngine.blockCount() && pieces.every(q => q.mesh.position.toArray().every(Number.isFinite))), '덩어리가 나는 중 엔진 전환');
  await settle(p); await p.setEngine('RUST_WASM'); await p.tick(120); d = await p.evaluate(() => __diff()); ok(!d.length, '엔진 전환 뒤 복원: ' + d.join('; '));
  group = '다른 주문과 섞기';
  await p.look(6, -4, 12, 5, -18); await p.keyboard.press('8'); await p.stroke([0.8, 0.5, 0.2, 0.5]); await p.tick(40);
  await p.keyboard.press('5'); await p.mouse.down(); await p.tick(40); await p.mouse.up(); await p.tick(240);
  ok(await p.evaluate(() => pieces.length === physEngine.blockCount() && +debrisCountEl.textContent > 0), '절단 중 폭발');
  await p.keyboard.press('1'); await p.mouse.down(); await p.tick(60); await p.mouse.up(); await p.tick(200);
  await settle(p); d = await p.evaluate(() => __diff()); ok(!d.length, '섞어 쓴 뒤 복원: ' + d.join('; '));
  group = '절단 직후 R'; await p.keyboard.press('8');
  await p.look(6, 2, 12, 5.6, -18); await p.stroke([0.67, 0.5, 0.33, 0.5]); await p.tick(1); await settle(p); d = await p.evaluate(() => __diff()); ok(!d.length, d.join('; '));
  ok(await p.evaluate(() => { __tick(180); return __diff().length === 0; }), '복원 뒤 3초 안에 스스로 무너짐');
  group = 'edge'; ok(!p.logs.length, '콘솔 오류: ' + p.logs.join(' | ')); console.log('  연속·공중·상한·엔진 전환·주문 섞기·직후 R 확인');
  await p.context().close();
}

async function input(browser, url) {
  const p = await open(browser, url); const on = () => p.evaluate(() => cleave.on), same = () => p.evaluate(() => __diff().length === 0);
  group = '입력';
  await p.look(6, 2, 12, 5.6, -18); await p.keyboard.press('8'); ok(await p.evaluate(() => SPELLS[curSpell].id === 'cleave'), '키 8로 선택되지 않음');
  const S = [0.67, 0.5, 0.33, 0.5];
  const yaw = await p.evaluate(() => player.yaw); await p.stroke(S, false); ok(await p.evaluate(() => player.yaw) === yaw, '긋는 동안 시점이 돎');
  await p.mouse.down({ button: 'right' }); ok(!await on(), '우클릭 취소'); await p.mouse.up({ button: 'right' }); await p.mouse.up(); await p.tick(10); ok(await same(), '취소했는데 잘림');
  await p.stroke(S, false); await p.keyboard.press('3'); await p.tick(1); ok(!await on(), '주문 교체 시 취소'); await p.mouse.up(); await p.tick(10); ok(await same(), '주문을 바꿨는데 잘림'); await p.keyboard.press('8');
  await p.stroke([0.5, 0.5, 0.51, 0.5]); await p.tick(5); ok(await same(), '너무 짧은 선이 잘림');
  await p.stroke([0.2, 0.05, 0.3, 0.05]); await p.tick(5); ok(await same(), '하늘에 그은 선이 잘림');
  await p.stroke(S, false); await p.evaluate(() => document.exitPointerLock()); await waitFn(p, () => !locked); ok(!await on(), '일시정지 시 취소'); await p.mouse.up();
  await p.evaluate(() => document.querySelector('#pause-overlay button').click()); await waitFn(p, () => locked); await p.tick(5); ok(await same(), '일시정지로 취소했는데 잘림');
  for (let i = 1; i <= 8; i++) { await p.keyboard.press(String(i)); ok(await p.evaluate(() => curSpell) === i - 1, '키 ' + i); }
  await p.evaluate(() => document.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))); ok(await p.evaluate(() => curSpell) === 0, '휠이 8 → 1로 돌지 않음');
  group = '그래픽 설정 저장';
  await p.evaluate(() => localStorage.setItem('wizard-sandbox:gfx:v1', JSON.stringify({ v: 1, preset: 'mid' }))); await p.reload(); await waitFn(p, () => typeof physReady !== 'undefined' && physReady);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('wizard-sandbox:gfx:v1')).preset) === 'mid', '새로고침 뒤 프리셋이 유지되지 않음');
  group = 'input'; ok(!p.logs.length, '콘솔 오류: ' + p.logs.join(' | ')); console.log('  선택·취소 4종·빗나감·휠·설정 저장 확인');
  await p.context().close();
}

async function mobile(browser, url) {
  for (const [w, h] of [[390, 844], [360, 640], [844, 390]]) {
    group = `모바일 ${w}x${h}`;
    const p = await open(browser, url, { touch: true, vp: { width: w, height: h } });
    await p.look(-10, 2, -10, 3, -14);
    const box = await p.evaluate(() => [...document.querySelectorAll('.slot')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    ok(box.length === 8 && box.every(r => r[0] >= 0 && r[2] <= w && r[3] <= h), '슬롯 8개가 화면을 벗어남');
    const s = box[7]; await p.touchscreen.tap((s[0] + s[2]) / 2, (s[1] + s[3]) / 2); await p.tick(3);
    ok(await p.evaluate(() => SPELLS[curSpell].id === 'cleave'), '탭으로 선택되지 않음');
    const c = await p.context().newCDPSession(p), T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }] });
    const yaw = await p.evaluate(() => player.yaw), n0 = await p.evaluate(() => pieces.length);
    await T('touchStart', w / 2, h * 0.25); for (let i = 1; i <= 8; i++) await T('touchMove', w / 2 + i * 0.4, h * (0.25 + 0.045 * i)); await p.tick(3);
    ok(await p.evaluate(() => cleave.on && cleavePreview.visible) && await p.evaluate(() => player.yaw) === yaw, '터치 드래그 미리보기');
    await p.shot(`mobile_${w}_1`);
    await T('touchEnd'); await p.tick(40); await p.shot(`mobile_${w}_2`);
    const r = await p.evaluate(() => ({ split: cleaveStats.split, n: pieces.length, bc: physEngine.blockCount(), left: __left }));
    ok(r.split > 5 && r.n === n0 + r.split && r.bc === r.n && r.left === 0, '터치 절단 ' + JSON.stringify(r));
    const b = await p.evaluate(() => { const r = document.getElementById('btn-cast').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await T('touchStart', ...b); await T('touchMove', b[0] - 20, b[1]); await T('touchMove', b[0] - 60, b[1]); await T('touchEnd'); await p.tick(2);
    ok(await p.evaluate(() => player.yaw) !== yaw && !await p.evaluate(() => cleave.on), '시점 버튼을 끌어도 시점이 돌지 않음');
    const q = await p.evaluate(() => { const r = document.getElementById('btn-reset').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.touchscreen.tap(...q); await p.tick(360); const d = await p.evaluate(() => __diff()); ok(!d.length, '복원 버튼: ' + d.join('; '));
    await T('touchStart', w / 2, h * 0.25); await T('touchMove', w / 2, h * 0.5); await T('touchCancel'); await p.tick(3); ok(await p.evaluate(() => !cleave.on && pieces.length) === n0, '터치 취소');
    ok(!p.logs.length, '콘솔 오류: ' + p.logs.join(' | ')); console.log(`  ${group}: 절단 ${r.split}, 조각 ${n0} → ${r.n}`);
    await p.context().close();
  }
}

// 기존 주문 7종: 차지 두 단계로 쏜 뒤의 조각 좌표를 뽑는다. 기준본이 있으면 같은 시드로 한 번 더 돌려 비교한다
async function spells(browser, url, baseUrl) {
  const run = async (u) => {
    const p = await open0(browser, u), out = [];
    for (const k of ONLY || [1, 2, 3, 4, 5, 6, 7]) for (const t of [6, 80]) {
      // 실시간 타이머가 난수 순서에 끼어들지 않게 시전부터 끝까지 한 번의 동기 실행으로 돈다. 6·7은 땅에 놓이는 주문이라 집 바닥을 겨눈다
      out.push(await p.evaluate(([k, t]) => {
        __seed(99); resetWorld(); __tick(200); __seed(99); // three.js가 객체를 만들 때 UUID에 난수를 쓰므로, 객체가 늘면 난수 위치가 밀린다 → 준비 전에도 맞춘다
        const T = k < 6 ? [-10, 2.4, -11] : [-10, 0, -12.5];
        player.pos.set(-10, 1.7, -2); player.vel.set(0, 0, 0); player.yaw = Math.atan2(-10 - T[0], -2 - T[2]); player.pitch = Math.atan2(T[1] - 1.7, Math.hypot(T[0] + 10, T[2] + 2)); __tick(1); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); // 렌더를 건너뛰므로 조준 광선용 행렬을 직접 갱신
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit' + k })); __tick(5);
        document.dispatchEvent(new MouseEvent('mousedown', { button: 0 })); __tick(t); const ch = charge; document.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
        __tick(k < 6 ? 200 : 300);
        return { k, ch: +ch.toFixed(3), cnt: +debrisCountEl.textContent, pos: pieces.map(q => q.mesh.position.toArray().map(x => +x.toFixed(4)).join()) };
      }, [k, t]));
    }
    ok(!p.logs.length, '콘솔 오류: ' + p.logs.join(' | ')); await p.context().close(); return out;
  };
  group = '기존 주문'; const a = await run(url);
  for (const r of a) ok(r.pos.length === 441 && (r.ch < 0.5 || r.cnt > 0), `주문 ${r.k} 차지 ${r.ch}: 날아간 조각 ${r.cnt}`);
  console.log('  주문:차지:카운터 ' + a.map(r => `${r.k}:${r.ch}:${r.cnt}`).join(' '));
  if (!baseUrl) { console.log('  (BASE_DIR가 없어 기준본 비교는 건너뜀)'); return; }
  const b = await run(baseUrl); let diff = 0;
  a.forEach((r, i) => { const n = r.pos.filter((x, j) => x !== b[i].pos[j]).length; diff += n; ok(n === 0 && r.cnt === b[i].cnt && r.ch === b[i].ch, `주문 ${r.k} 차지 ${r.ch}: 기준본과 다른 조각 ${n}개, 카운터 ${r.cnt}/${b[i].cnt}`); });
  console.log(`  기준본 비교: ${a.length}회 × 441조각, 좌표가 다른 조각 ${diff}개`);
}
// 기준본에는 가르기 함수가 없으므로 open()의 마지막 준비 단계를 빼고 연다
async function open0(browser, url) { try { return await open(browser, url, { mute: true }); } catch (e) { if (!/cleave/.test(e.message)) throw e; return browser.contexts().at(-1).pages()[0]; } }

(async () => {
  const want = process.argv.slice(2), all = ['rust', 'js', 'edge', 'input', 'mobile', 'spells'], list = want.length ? want : all;
  const srv = await serve(ROOT), base = process.env.BASE_DIR ? await serve(process.env.BASE_DIR) : null;
  for (const s of list) {
    const browser = await chromium.launch({ args: ARGS }), t = Date.now(); console.log(`[${s}]`);
    try {
      if (s === 'rust') await scenes(browser, srv.url, 'RUST_WASM'); else if (s === 'js') await scenes(browser, srv.url, 'JS_FALLBACK');
      else if (s === 'edge') await edge(browser, srv.url); else if (s === 'input') await input(browser, srv.url);
      else if (s === 'mobile') await mobile(browser, srv.url); else if (s === 'spells') await spells(browser, srv.url, base && base.url);
      else ok(false, '모르는 묶음 ' + s);
    } catch (e) { failed++; console.error(`  FAIL [${group}] ` + e.stack); }
    console.log(`  ${((Date.now() - t) / 1000).toFixed(1)}초`); await browser.close();
  }
  srv.close(); if (base) base.close();
  console.log(failed ? `FAILED ${failed}/${checks}` : `ALL PASS (${checks} checks)`); process.exit(failed ? 1 : 0);
})();
