'use strict';
/* 진짜 브라우저(Chromium)로 시험 페이지를 연다. 손가락·마우스·글쇠를 실제로 눌러 본다
     node lab/rain-collapse/tools/e2e.test.js      Playwright가 있어야 한다 */
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict'), { chromium } = require('playwright');
const LAB = path.join(__dirname, '..'), URL0 = 'file://' + path.join(LAB, 'rain-collapse-lab.html'), BOTS = fs.readFileSync(path.join(LAB, 'src/bots.js'), 'utf8');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function open(b, w, h, touch) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), p = await c.newPage(), bad = [], out = [];
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (m.type() === 'error') bad.push(m.text()); }); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) out.push(r.url()); });
  await p.goto(URL0); await p.waitForSelector('#go:not([disabled])'); return { c, p, bad, out, cdp: await c.newCDPSession(p) };
}
/** 보이는 단추: 화면 안에 있고, 44 px 이상이고, 서로 겹치지 않는다. 가장 작은 변을 돌려준다 */
async function layout(p, name) {
  const r = await p.evaluate(() => { const top = [...document.querySelectorAll('.sheet')].find(e => !e.hidden), els = [...(top || document).querySelectorAll('button')].filter(e => e.offsetParent !== null || e.getClientRects().length); const box = (e) => { const b = e.getBoundingClientRect(); return [e.id || e.dataset.s, b.left, b.top, b.right, b.bottom]; }; const L = els.map(box), st = document.getElementById('stick'); if (!top && getComputedStyle(st).display !== 'none') L.push(box(st)); const side = top ? [] : ['bars', 'wave', 'hint', 'chain', 'perf'].map(i => document.getElementById(i)).filter(e => e.getClientRects().length).map(box); return { L, side, w: innerWidth, h: innerHeight, scroll: top ? top.scrollHeight > top.clientHeight + 1 : false }; });
  const over = (a, b) => a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5 && a[2] < b[4] - 0.5 && b[2] < a[4] - 0.5; let min = 1e9;
  for (const a of r.L) { min = Math.min(min, a[3] - a[1], a[4] - a[2]); assert(a[3] - a[1] >= 44 && a[4] - a[2] >= 44, `${name}: ${a} 44 px보다 작다`); assert(r.scroll || (a[1] >= 0 && a[2] >= 0 && a[3] <= r.w && a[4] <= r.h), `${name}: ${a} 화면 밖`); for (const b of r.L) assert(a === b || !over(a, b), `${name}: ${a[0]} 과 ${b[0]} 이 겹친다`); for (const b of r.side) assert(b[0] === 'perf' && ['stage', 'copy1'].includes(a[0]) || !over(a, b), `${name}: ${a[0]} 이 ${b[0]} 과 겹친다`); }
  for (const a of r.side) assert(a[1] >= 0 && a[2] >= 0 && a[3] <= r.w + 0.5 && a[4] <= r.h, `${name}: ${a} 화면 밖`);
  for (const a of r.side) for (const b of r.side) assert(a === b || !over(a, b), `${name}: ${a[0]} 과 ${b[0]} 이 겹친다`); return `${r.L.length}개, 가장 작은 변 ${min.toFixed(0)} px`;
}
/** 지형 봇이 두는 한 판을 끝까지 (그림은 건너뛴다) */
const round = (p, seed, kind = 'terrain') => p.evaluate(([seed, kind]) => { const L = __lab; L.manual(true); L.begin(seed); const bot = RainBots.make(kind, L.sim, seed); L.pilot(bot); L.view.blind = true; let n = 0; while (L.mode === 'play' && n++ < 9000) L.frame(1 / 60); L.view.blind = false; L.pilot(null); return { mode: L.mode, s: L.sim.summary(), n }; }, [seed, kind]);

const T = {
  async 'PC: 글쇠·마우스·한 판·다시 하기'(b) {
    const { c, p, bad, out } = await open(b, 1280, 720, false), said = [await layout(p, '시작')]; await p.click('#go'); await wait(400); said.push(await layout(p, '놀이')); const st = () => p.evaluate(() => ({ x: __lab.sim.hero.x, z: __lab.sim.hero.z, yaw: __lab.view.cam.yaw, casts: { ...__lab.sim.stat.casts }, cast: __lab.sim.hero.cast && __lab.sim.hero.cast.spell, sp: __lab.ui.spell, t: __lab.sim.t }));
    const a = await st(); await p.keyboard.down('KeyD'); await wait(700); await p.keyboard.up('KeyD'); const d = await st(); assert(d.x > a.x + 0.4, 'D로 오른쪽으로 걷는다'); await p.keyboard.press('Digit5'); assert.equal((await st()).sp, 'rock');
    await p.mouse.move(640, 360); await p.mouse.down(); await wait(120); await p.mouse.up(); for (let i = 0; i < 40 && !(await st()).cast && !(await st()).casts.rock; i++) { await p.keyboard.press('Space'); await wait(100); } const e = await st(); assert(e.cast === 'rock' || e.casts.rock > 0, '바위를 던진다');
    await p.keyboard.press('KeyR'); await wait(150); assert((await st()).t < 1.5, 'R로 바로 다시 시작한다');
    await p.evaluate(BOTS); const r = await round(p, 3); assert.equal(r.mode, 'over'); said.push(await layout(p, '끝')); const txt = await p.evaluate(() => [document.getElementById('oT').textContent, document.getElementById('oD').textContent, document.getElementById('how').textContent]); assert.equal(+txt[0], Math.round(r.s.terrain)); assert.equal(+txt[1], 0);
    const same = await p.evaluate((s) => { __lab.begin(3); return __lab.sim.seed === 3; }, 0); assert(same); const q = await round(p, 3, 'direct'); assert.equal(+(await p.textContent('#oT')), Math.round(q.s.terrain)); assert(+(await p.textContent('#oD')) > 500);
    const t0 = Date.now(); await p.click('#again'); assert(await p.evaluate(() => __lab.mode === 'play' && __lab.sim.t < 0.2), '다시 하기'); const took = Date.now() - t0; const x = await round(p, 5, 'mix'); assert.equal(x.mode, 'over'); said.push('섞은 판 끝 ' + await layout(p, '섞은 판 끝')); const cells = await p.$$eval('#react div', a => a.map(e => parseInt(e.querySelector('b').textContent))); assert.deepEqual(cells, ['spark', 'stone', 'ram', 'domino', 'burn', 'doused'].map(k => x.s.react[k]), '결과 화면의 반응 수'); assert.equal(await p.$$eval('#route svg', a => a.length), Math.min(9, x.s.route.length)); said.push(`반응 ${cells.join('·')}, 이어짐 ${x.s.route.join('→')}`);
    assert.deepEqual([bad, out], [[], []]); await c.close(); return said.join(' / ') + ` / 지형 판 ${txt[2]} ${txt[0]}, 다시 하기 ${took} ms`;
  },
  async '폰 세로 412×915'(b) { return phone(b, 412, 915); }, async '폰 가로 915×412'(b) { return phone(b, 915, 412); }, async '작은 폰 360×640'(b) { return phone(b, 360, 640, true); },
  // 언제 무엇을 쓸지는 지형 봇이 정하고, 겨누기는 사람처럼 시점을 돌려 십자선으로 한다. 겨누기 코드(app.js의 aim)가 규칙에 바로 넣은 값만큼 통하는지 본다
  async '십자선으로 겨누는 판'(b) {
    const said = []; await Promise.all([true, false].map(async (touch) => {
      const { c, p, bad } = await open(b, touch ? 412 : 1280, touch ? 915 : 720, touch); await p.evaluate(BOTS); const r = await p.evaluate(() => {
        const L = __lab, sum = { raw: [0, 0, 0], eye: [0, 0, 0] }; L.manual(true); L.view.blind = true;
        for (const seed of [3, 6, 9, 12]) for (const way of ['raw', 'eye']) {
          L.begin(seed); const s = L.sim, bot = RainBots.make('terrain', s, seed), cast = s.cast.bind(s); if (way === 'eye') s.cast = (spell) => { const { x, z } = s.aim, v = L.view, y = spell === 'push' ? 0.4 : 0; for (let i = 0; i < 12; i++) { const c = v.camera.position; v.cam.yaw = Math.atan2(x - c.x, c.z - z); v.cam.pitch = Math.max(-0.25, Math.min(0.85, Math.atan2(c.y - y, Math.hypot(x - c.x, z - c.z)))); v.trauma = v.dip = 0; v.drawCamera(s, 1, v.t, 0, L.ui); } L.aim(spell); return cast(spell); };
          L.pilot(bot); let n = 0; while (L.mode === 'play' && n++ < 9000) L.frame(1 / 60); L.pilot(null); const q = s.summary(); sum[way][0] += q.terrain; sum[way][1] += q.mana; sum[way][2] += q.kills.terrain;
        } return sum;
      }); const [e, w] = [r.eye[0] / r.eye[1], r.raw[0] / r.raw[1]]; assert(e > w * 0.7, `십자선 ${e.toFixed(2)}, 바로 넣은 값 ${w.toFixed(2)}`); assert.deepEqual(bad, []); said.push(`${touch ? '폰' : 'PC'}: 마력 1에 십자선 ${e.toFixed(1)} / 바로 넣은 값 ${w.toFixed(1)} (4판, 쓰러뜨림 ${r.eye[2]} / ${r.raw[2]})`); await c.close();
    })); return said.join(' · ');
  },
  // 번개·바람도 십자선으로 겨눠 본다: 웅덩이에 선 적을 화면 가운데에 두고 쏘면 규칙의 미리 보기와 같은 적이 감전된다
  async '십자선으로 번개와 바람'(b) {
    const { c, p, bad } = await open(b, 412, 915, true), r = await p.evaluate(() => {
      const L = __lab; L.manual(true); L.view.blind = true; L.begin(4, { foes: false }); const s = L.sim, look = (x, z, y) => { const v = L.view; for (let i = 0; i < 12; i++) { const c = v.camera.position; v.cam.yaw = Math.atan2(x - c.x, c.z - z); v.cam.pitch = Math.atan2(c.y - y, Math.hypot(x - c.x, z - c.z)); v.trauma = v.dip = 0; v.drawCamera(s, 1, v.t, 0, L.ui); } };
      s.rains.push({ x: 0, z: 0, r: 8, t: 0, lead: 0, last: 4 }); for (let i = 0; i < 200; i++) L.frame(1 / 60); for (const x of [-3, -1, 1, 3]) s.spawn('imp', x, 0); L.frame(1 / 60); const f = s.foes[1]; look(f.x, f.z, 0.5); L.aim('bolt'); const locked = s.aim.foe, plan = s.boltPlan(s.aim).hit.length, no = L.cast('bolt'); for (let i = 0; i < 40; i++) L.frame(1 / 60); const spark = s.stat.react.spark;
      for (const f of s.foes) f.hp = 0, f.dead = true; const id = s.pillars.findIndex(q => q.loose), q = s.pillars[id]; s.hero.x = q.x + 1.5; s.hero.z = q.z + 5; s.hero.mana = 100; L.frame(1 / 60); look(q.x, q.z, 1.5); L.aim('push'); const hit = s.aim.pillar === id, no2 = L.cast('push'); for (let i = 0; i < 540; i++) L.frame(1 / 60); return { locked, id: f.id, plan, no, spark, hit, no2, domino: s.stat.react.domino };
    }); assert.equal(r.locked, r.id); assert.equal(r.no, ''); assert.equal(r.plan, 4); assert.equal(r.spark, 4); assert(r.hit && r.no2 === ''); assert.equal(r.domino, 5); assert.deepEqual(bad, []); await c.close(); return `번개 하나에 ${r.spark}마리 감전, 줄 끝을 밀어 도미노 ${r.domino}개`;
  },
  // 엄지 둘로 단추 둘을 함께 눌러도 먼저 누른 마법만 나간다. 누른 채 다른 앱에 다녀와도 시점이 튀지 않는다
  async '단추 둘을 함께, 누른 채 앱 바꾸기'(b) {
    const { c, p, bad } = await open(b, 412, 915, true), cdp = await c.newCDPSession(p); await p.tap('#go'); const ev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), mid = (s) => p.$eval(s, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), st = () => p.evaluate(() => ({ yaw: __lab.view.cam.yaw, hold: __lab.ui.hold, n: { ...__lab.sim.stat.casts }, cast: __lab.sim.hero.cast && __lab.sim.hero.cast.spell }));
    const [ax, ay] = await mid('[data-s=rain]'), [bx, by] = await mid('[data-s=pillar]'); await ev('touchStart', [[ax, ay, 1]]); await wait(80); await ev('touchStart', [[ax, ay, 1], [bx, by, 2]]); await wait(80); assert.equal((await st()).hold, 'rain', '나중 단추가 먼저 누른 마법을 밀어냈다'); await ev('touchMove', [[ax, ay, 1]]); await wait(80); let q = await st(); assert.equal(q.hold, 'rain'); assert.equal(q.cast, null, '나중 단추를 떼자 마법이 나갔다'); await ev('touchEnd', []); await wait(120); q = await st(); assert.equal(q.cast, 'rain', '먼저 누른 마법이 나가지 않았다'); assert.equal(q.n.pillar, 0);
    await wait(1500); await ev('touchStart', [[bx, by, 1]]); await wait(60); const y0 = (await st()).yaw; await p.evaluate(() => dispatchEvent(new Event('blur'))); await ev('touchMove', [[bx - 50, by, 1]]); await wait(60); q = await st(); assert(Math.abs(q.yaw - y0) < 1e-6, `시점이 ${((q.yaw - y0) * 57.3).toFixed(1)}도 튀었다`); assert.equal(q.hold, null); await ev('touchEnd', []); await wait(200); assert.equal((await st()).n.pillar, 0); assert.deepEqual(bad, []); await c.close(); return '먼저 누른 마법만 나감, 시점 그대로';
  },
  async '측정과 결과 복사'(b) {
    const { c, p, bad, out } = await open(b, 412, 915, true); await p.tap('#go'); await p.tap('#meter'); await wait(1500); assert.match(await p.textContent('#stats'), /fps [\d.]+[\s\S]*가장 느린 장 [\d.]+ ms/);
    const m = await p.evaluate(() => { const L = __lab; L.startStage(); L.manual(true); L.view.blind = false; let n = 0; const hot = () => L.sim.pillars.filter(q => q.state === 'fall').length; let most = 0; const t0 = performance.now(); while (L.M.stage && n < 800) { L.view.blind = n % 12 !== 0; L.frame(1 / 60); most = Math.max(most, hot()); n++; } L.view.blind = false; return { n, most, best: L.M.best, ms: performance.now() - t0 }; }); assert(m.most >= 3, `셋이 함께 무너진다 (${m.most})`); assert(m.best && m.best.simMax > 0);
    const text = await p.evaluate(async () => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } }); document.getElementById('copy1').click(); await new Promise(r => setTimeout(r, 50)); return window.__copied; }); assert.match(text, /붕괴 장면[\s\S]*fps[\s\S]*가장 느린 장/); assert.deepEqual([bad, out], [[], []]); await c.close(); return `계산 가운데 ${m.best.sim.toFixed(2)} / 최대 ${m.best.simMax.toFixed(2)} ms (클라우드 값)`;
  },
};
async function phone(b, w, h, small) {
  const { c, p, bad, out, cdp } = await open(b, w, h, true), said = [await layout(p, '시작')]; await p.tap('#go'); await wait(300); said.push(await layout(p, '놀이')); await p.evaluate(() => { const c = document.getElementById('chain'), h = document.getElementById('hint'); h.textContent = '적이 웅덩이에 모였다: 번개를 쏘면 함께 감전된다'; c.innerHTML = '<svg></svg><i></i>'.repeat(6); c.hidden = false; }); said.push('글과 이어짐이 뜬 채 ' + await layout(p, '글과 이어짐')); await p.evaluate(() => { document.getElementById('chain').hidden = true; }); await p.tap('#meter'); await wait(150); said.push('측정 ' + await layout(p, '측정')); await p.tap('#meter');
  const ev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), mid = (s) => p.$eval(s, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), st = () => p.evaluate(() => ({ z: __lab.sim.hero.z, yaw: __lab.view.cam.yaw, cast: __lab.sim.hero.cast && __lab.sim.hero.cast.spell, n: { ...__lab.sim.stat.casts }, hold: __lab.ui.hold }));
  // 두 손가락: 왼손으로 걸으면서 오른손으로 소나기를 누른 채 끌어 겨누고 뗀다
  const [sx, sy] = await mid('#stick'), [rx, ry] = await mid('[data-s=rain]'), a = await st(); await ev('touchStart', [[sx, sy, 1]]); await ev('touchMove', [[sx, sy - 45, 1]]); await wait(500); await ev('touchStart', [[sx, sy - 45, 1], [rx, ry, 2]]); await wait(120); assert.equal((await st()).hold, 'rain'); for (let k = 1; k <= 5; k++) { await ev('touchMove', [[sx, sy - 45, 1], [rx - k * 8, ry, 2]]); await wait(40); }
  const m = await st(); assert(m.z < a.z - 0.4, '막대를 올리면 앞으로 간다'); assert(m.yaw < a.yaw - 0.05, '단추를 누른 채 끌면 시점이 돈다'); await ev('touchEnd', []); await wait(150); const d = await st(); assert(d.cast === 'rain' || d.n.rain === 1, '떼면 소나기를 쓴다');
  if (small) { assert.deepEqual([bad, out], [[], []]); await c.close(); return said.join(' / '); }
  await p.evaluate(BOTS); const r = await round(p, 6); assert.equal(r.mode, 'over'); said.push('끝 ' + await layout(p, '끝')); await p.tap('#again'); assert.equal(await p.evaluate(() => __lab.mode), 'play'); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); assert.deepEqual([bad, out], [[], []]); await c.close(); return said.join(' / ');
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let no = 0; const only = process.argv[2], list = Object.entries(T).filter(([k]) => !only || k.includes(only)), run = async ([name, f]) => { const t = Date.now(); try { const s = await f(b); console.log(`확인  ${name}  (${((Date.now() - t) / 1000).toFixed(1)}초)\n   ${s}`); } catch (e) { no++; console.log(`실패  ${name}\n   ${e.stack.split('\n').slice(0, 4).join('\n   ')}`); } };
  await Promise.all([0, 1].map(async () => { while (list.length) await run(list.shift()); })); await b.close(); process.exit(no ? 1 : 0);
})();
