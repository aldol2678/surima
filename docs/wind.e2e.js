'use strict';
/* 바람칼 시험 (브라우저): 맞은 곳 근처만 베는지 확인한다. 배경은 docs/BUG_WIND.md.
     node docs/wind.e2e.js                    시험
     node docs/wind.e2e.js /다른/폴더          그 폴더의 게임으로 같은 시험 (고치기 전 판에서는 실패한다)
     node docs/wind.e2e.js --table 전 후       집·석탑에 차지별로 쏴서 움직인 조각 수를 두 폴더끼리 비교
     node docs/wind.e2e.js --others 폴더       같은 자리를 다른 기본 주문(불꽃탄·바위)으로 쏜 값
   필요: playwright + chromium. 시계·난수를 고정하고 렌더를 건너뛰므로 결과가 매번 같다. */
const http = require('node:http'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright'), { freeHtml, enterFree } = require('./invasion.bot.js');
const argv = process.argv.slice(2), MODE = /^--/.test(argv[0] || '') ? argv.shift().slice(2) : 'test', HERE = path.join(__dirname, '..');
const DIRS = (argv.length ? argv : [HERE]).map(d => path.resolve(d));

const serve = (dir) => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.join(dir, q.url.split('?')[0].replace(/\/$/, '/index.html'));
    if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    if (f.endsWith('.html')) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(freeHtml(f)); }
    r.writeHead(200, { 'content-type': 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/index.html`, close: () => s.close() }));
});

async function open(browser, url) {
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.logs = [];
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message));
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) p.logs.push(m.text()); });
  await p.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined;
    for (const at of ['surima-modes:', 'wizard-sandbox:']) localStorage.setItem(at + 'gfx:v1', JSON.stringify({ v: 1, preset: 'low' })); // 모드 프리뷰와 옛 기준본
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.setInterval = () => 0;
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; };
    window.__run = (n) => { for (let i = 0; i < n; i++) { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); } };
  });
  await p.goto(url);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
  await enterFree(p); await p.waitForFunction(() => locked, null, { polling: 50 });
  return p;
}

// 페이지 안에서: 한 발을 쏘고(기본은 바람칼), 미는 순간(pushDirectional)의 앞뒤와 frames틱 뒤를 잰다
function shoot({ spell = 'wind', from, at, hill, charge, frames }) {
  __seed(99); __run(120);
  if (hill) { // 언덕 비탈: 시작점에서 가장 가까운 언덕 복셀을 안쪽 12 m에서 쏜다
    const v = dvoxels.filter(d => d.pos.y > 1.2 && d.pos.y < 6).sort((a, b) => Math.hypot(a.pos.x, a.pos.z) - Math.hypot(b.pos.x, b.pos.z) || a.idx - b.idx)[0].pos, r = Math.hypot(v.x, v.z);
    at = v.toArray(); from = [v.x * (1 - 12 / r), v.z * (1 - 12 / r)];
  }
  player.pos.set(from[0], 1.7, from[1]); player.vel.set(0, 0, 0);
  player.yaw = Math.atan2(from[0] - at[0], from[1] - at[2]); player.pitch = Math.atan2(at[1] - 1.7, Math.hypot(at[0] - from[0], at[2] - from[1]));
  __run(1); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const home = pieces.map(p => p.pos.clone()), k = SPELLS.findIndex(s => s.id === spell), push = pushDirectional;
  let hit = null;
  pushDirectional = function (center, dir, radius, ...rest) {
    const c = center.clone(), near = (o) => o.pos.distanceTo(c) <= radius + o.radius, was = pieces.map(p => p.disturbed), still = dvoxels.map(d => d.state !== 'active');
    push(center, dir, radius, ...rest);
    const pushed = pieces.filter((p, i) => p.disturbed && !was[i]), vox = dvoxels.filter((d, i) => d.state === 'active' && still[i]);
    hit = { center: c.toArray(), radius, gap: Math.min(...pieces.map(p => p.pos.distanceTo(c) - p.radius)), inRange: pieces.filter(near).length, pushed: pushed.length, wrong: pushed.filter(p => !near(p)).length,
      voxInRange: dvoxels.filter(near).length, vox: vox.length, voxWrong: vox.filter(d => !near(d)).length, voxAgainst: vox.filter(d => d.vel.x * dir.x + d.vel.z * dir.z <= 0).length };
  };
  selectSpell(k); castSpell(k, charge);
  for (let i = 0; i < 300 && !hit && spell === 'wind'; i++) __run(1);
  pushDirectional = push;
  if (!hit && spell === 'wind') throw Error('바람칼이 아무 데도 맞지 않음');
  __run(frames);
  const moved = {}, any = {};
  pieces.forEach((p, i) => { const d = p.pos.distanceTo(home[i]); if (d > 0) any[p.struct] = (any[p.struct] || 0) + 1; if (d > 0.3) moved[p.struct] = (moved[p.struct] || 0) + 1; });
  return { ...hit, moved, any, count: +debrisCountEl.textContent, active: pieces.filter(p => p.state === 'active').length };
}
const HOUSE = 1, TOWER = 2, TAP = 0.12; // struct 번호, 톡 눌렀을 때의 차지
const sum = (o, skip) => Object.entries(o).reduce((n, [k, v]) => n + (+k === skip ? 0 : v), 0);

// 시나리오마다 새 페이지에서 시작한다. 작업 묶음을 브라우저 여러 개에 나눠 동시에 돌린다
async function runAll(jobs) {
  const srv = {}, out = [], queue = jobs.map((j, i) => [j, i]);
  for (const j of jobs) srv[j.dir] = srv[j.dir] || await serve(j.dir);
  await Promise.all(Array.from({ length: Math.min(jobs.length, os.cpus().length) }, async () => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      for (let q; (q = queue.shift());) {
        const p = await open(browser, srv[q[0].dir].url);
        try { out[q[1]] = await p.evaluate(shoot, q[0]); } catch (e) { out[q[1]] = { error: e.message }; }
        if (p.logs.length) out[q[1]].error = '콘솔 오류: ' + p.logs.join(' | ');
        await p.context().close();
      }
    } finally { await browser.close(); }
  }));
  for (const s of Object.values(srv)) s.close();
  return out;
}

async function test() {
  let checks = 0, failed = 0;
  const EMPTY = [['남쪽 빈 땅', [0, 34], [0, 0, 44]], ['동쪽 빈 땅', [30, 20], [40, 0, 26]], ['서쪽 빈 땅', [-34, 12], [-44, 0, 16]]];
  const jobs = [];
  for (const charge of [TAP, 1]) {
    for (const [name, from, at] of EMPTY) jobs.push({ kind: 'empty', name, from, at, charge, frames: 180 });
    jobs.push({ kind: 'voxel', name: '시작점 화단', from: [0, 14], at: [0, 0.6, 4], charge, frames: 60 });
    jobs.push({ kind: 'voxel', name: '언덕 비탈', hill: true, charge, frames: 60 });
    jobs.push({ kind: 'hit', name: '집', self: HOUSE, from: [-10, -2], at: [-10, 2.4, -11], charge, frames: 180 });
    jobs.push({ kind: 'hit', name: '석탑', self: TOWER, from: [12, -5], at: [12, 3, -16], charge, frames: 180 });
  }
  const res = await runAll(jobs.map(j => ({ ...j, dir: DIRS[0] })));
  jobs.forEach((j, i) => {
    const r = res[i], at = `${j.name}, 차지 ${j.charge}`, ok = (c, msg) => { checks++; if (!c) { failed++; console.error(`  FAIL ${at}: ${msg}`); } };
    if (r.error) return ok(false, r.error);
    ok(r.pushed === r.inRange && r.wrong === 0, `범위 안 조각 ${r.inRange}개인데 ${r.pushed}개가 밀림 (범위 밖 ${r.wrong}개)`);
    ok(r.vox === r.voxInRange && r.voxWrong === 0, `범위 안 복셀 ${r.voxInRange}개인데 ${r.vox}개가 밀림 (범위 밖 ${r.voxWrong}개)`);
    if (j.kind === 'empty') {
      ok(r.inRange === 0 && r.gap > 5, `빈 땅이 아님: 가장 가까운 조각까지 ${r.gap.toFixed(1)} m`);
      ok(sum(r.any) === 0 && r.active === 0, `3초 뒤 움직인 조각 ${sum(r.any)}개, 깨어 있는 조각 ${r.active}개`);
    } else if (j.kind === 'voxel') {
      ok(r.vox > 0 && r.voxAgainst === 0, `밀린 복셀 ${r.vox}개, 바람을 거슬러 간 복셀 ${r.voxAgainst}개`);
      ok(r.count >= r.vox, `카운터 ${r.count} < 밀린 복셀 ${r.vox}`);
    } else {
      ok(r.pushed > 0 && r.moved[j.self] > 0, `맞은 건물에서 움직인 조각 ${r.moved[j.self] || 0}개`);
      ok(sum(r.any, j.self) === 0, `맞지 않은 건물에서 움직인 조각 ${sum(r.any, j.self)}개`);
    }
    console.log(`${at}: 중심 (${r.center.map(v => v.toFixed(1)).join(', ')}) 반경 ${r.radius.toFixed(1)}, 밀린 조각 ${r.pushed}/${r.inRange}, 밀린 복셀 ${r.vox}/${r.voxInRange}, 뒤에 움직인 조각 ${sum(r.any)}, 카운터 ${r.count}`);
  });
  console.log(failed ? `FAILED ${failed}/${checks}` : `이상 없음 (${checks} checks)`);
  return failed;
}

const AIM = [['집 벽', HOUSE, [-10, -2], [-10, 2.4, -11]], ['집 지붕', HOUSE, [-10, -2], [-10, 5.4, -13]], ['석탑 아래', TOWER, [12, -5], [12, 1.5, -16]], ['석탑 가운데', TOWER, [12, -5], [12, 5, -16]], ['석탑 꼭대기', TOWER, [12, -5], [12, 8.8, -16]]];
const CHARGES = [TAP, 0.5, 1];
async function table() {
  const jobs = AIM.flatMap(([name, self, from, at]) => CHARGES.flatMap(charge => DIRS.map(dir => ({ name, self, from, at, charge, frames: 240, dir }))));
  const res = await runAll(jobs);
  console.log(`| 겨눈 곳 | 차지 | ${DIRS.map((d, i) => `${i ? '후' : '전'}: 바람이 민 조각 | 4초 뒤 움직인 조각(맞은 건물 / 나머지)`).join(' | ')} |\n|${' --- |'.repeat(2 + DIRS.length * 2)}`);
  for (let i = 0; i < jobs.length; i += DIRS.length) console.log(`| ${jobs[i].name} | ${jobs[i].charge} | ` + DIRS.map((_, k) => { const r = res[i + k]; return r.error ? r.error + ' |' : `${r.pushed} | ${r.moved[jobs[i].self] || 0} / ${sum(r.moved, jobs[i].self)}`; }).join(' | ') + ' |');
  return res.some(r => r.error) ? 1 : 0;
}
async function others() {
  // 물보라는 뺀다: 날아가는 탄이 아니라 조준선이 닿는 곳에 터지는데, 이 두 자리의 조준선은 창문과 블록 틈을 지나간다
  const SPELL = [['불꽃탄', 'fire'], ['바람칼', 'wind'], ['바위 던지기', 'earth']];
  const jobs = [AIM[0], AIM[3]].flatMap(([name, self, from, at]) => SPELL.flatMap(([label, spell]) => CHARGES.map(charge => ({ name, label, self, from, at, spell, charge, frames: 240, dir: DIRS[0] }))));
  const res = await runAll(jobs), n = CHARGES.length;
  console.log(`4초 뒤 움직인 조각(맞은 건물 / 나머지)\n| 겨눈 곳 | 주문 | ${CHARGES.map(c => '차지 ' + c).join(' | ')} |\n|${' --- |'.repeat(2 + n)}`);
  for (let i = 0; i < jobs.length; i += n) console.log(`| ${jobs[i].name} | ${jobs[i].label} | ${CHARGES.map((_, k) => { const r = res[i + k]; return r.error || `${r.moved[jobs[i].self] || 0} / ${sum(r.moved, jobs[i].self)}`; }).join(' | ')} |`);
  return res.some(r => r.error) ? 1 : 0;
}
({ test, table, others })[MODE]().then(bad => process.exit(bad ? 1 : 0));
