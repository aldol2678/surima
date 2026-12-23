'use strict';
/* 적의 눈과 귀 시험 페이지를 브라우저에서 확인한다: node docs/enemy-sense.e2e.js [이름 일부]
 * 파일 하나를 file://로 연다. 진행은 LAB.go로 시계를 돌려 확인하고, 손으로 움직이는 시험만 실제 시간으로 돈다. */
const assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url'), { execFileSync } = require('node:child_process'), B = require('./invasion.bot.js'), only = process.argv[2] || '';
const FILE = path.join(__dirname, '../lab/enemy-sense/enemy-sense-lab.html'), PC = { width: 1280, height: 720 }, PHONE = { width: 390, height: 844 }, SMALL = { width: 320, height: 568 }, WIDE = { width: 844, height: 390 };
const tests = [], test = (name, size, touch, f, quiet = true) => tests.push([name, size, touch, f, quiet]);
const hero = (p) => p.evaluate(() => { const h = LAB.world.hero; return { x: h.x, z: h.z, gait: h.gait }; });
const wait = (p, ms) => p.waitForTimeout(ms);
// 손가락 하나로 누르고 끈다
async function finger(p) { const c = await p.context().newCDPSession(p), send = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); return { down: (x, y) => send('touchStart', x, y), move: (x, y) => send('touchMove', x, y), up: () => send('touchEnd') }; }

test('설명 창이 처음에 열리고, 부채꼴은 여기서만 보인다고 적혀 있다', PC, false, async (p) => {
  assert.ok(await p.evaluate(() => document.getElementById('about').open)); assert.match(await p.textContent('.note'), /이 시험 페이지에서만 보인다.*게임 화면에 넣자는 뜻이 아니다/s);
  const t = await p.evaluate(() => LAB.world.time); await wait(p, 200); assert.equal(await p.evaluate(() => LAB.world.time), t, '설명을 읽는 동안 멈춘다');
  await p.click('dialog button'); await wait(p, 300); assert.ok(await p.evaluate(() => !document.getElementById('about').open && LAB.world.time > 0));
}, false);
test('가로로 든 폰에서도 설명은 첫 줄부터 보이고 시작 단추가 눌린다', WIDE, true, async (p) => { assert.equal(await p.evaluate(() => document.getElementById('about').scrollTop), 0); await p.tap('dialog button'); assert.ok(await p.evaluate(() => !document.getElementById('about').open)); }, false);

test('PC: WASD와 화살표로 걷고 Shift로 달린다. 떼면 멈춘다', PC, false, async (p) => {
  await p.focus('#map'); const a = await hero(p); await p.keyboard.down('KeyD'); await wait(p, 400); const b = await hero(p); assert.equal(b.gait, 'walk'); assert.ok(b.x > a.x + 0.8 && Math.abs(b.z - a.z) < 0.01, JSON.stringify([a, b]));
  await p.keyboard.down('Shift'); await wait(p, 250); assert.equal((await hero(p)).gait, 'run'); await p.keyboard.up('Shift'); await wait(p, 120); assert.equal((await hero(p)).gait, 'walk'); await p.keyboard.up('KeyD'); await wait(p, 120); assert.equal((await hero(p)).gait, 'still');
  const c = await hero(p); await p.keyboard.down('ArrowUp'); await wait(p, 300); await p.keyboard.up('ArrowUp'); assert.ok((await hero(p)).z < c.z - 0.5, '위가 북쪽');
});
test('폰: 살짝 끌면 걷고 멀리 끌면 달린다. 달리기 단추로도 달린다', PHONE, true, async (p) => {
  const f = await finger(p), a = await hero(p); await f.down(120, 600); await f.move(160, 600); await wait(p, 400); const b = await hero(p); assert.equal(b.gait, 'walk'); assert.ok(b.x > a.x + 0.8, JSON.stringify([a, b]));
  await f.move(220, 600); await wait(p, 200); assert.equal((await hero(p)).gait, 'run'); await f.up(); await wait(p, 120); assert.equal((await hero(p)).gait, 'still');
  await p.tap('#run'); assert.equal(await p.getAttribute('#run', 'aria-pressed'), 'true'); await f.down(120, 600); await f.move(120, 560); await wait(p, 200); assert.equal((await hero(p)).gait, 'run'); await f.up();
});
test('뒤에서 걸어가면 4 m 앞까지 표시가 없고, 더 다가가면 ?, 돌아본 뒤 !가 된다', PC, false, async (p) => {
  const r = await p.evaluate(() => {
    LAB.pause(true); LAB.start('back', 1); const w = LAB.world, fox = w.foes[0], m = () => w.sense.of(fox).mark, d = () => Math.hypot(w.hero.x - fox.x, w.hero.z - fox.z), out = {}; w.foes.splice(1).forEach(f => w.sense.remove(f));
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); let t = 0; while (!m() && t++ < 600) LAB.go(1 / 60); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); out.at = d(); out.first = m(); t = 0; while (m() !== '!' && t++ < 300) LAB.go(1 / 60); out.then = m(); out.sec = t / 60; return out;
  });
  assert.ok(r.at < 4 && r.at > 2.4, '거리 ' + r.at); assert.equal(r.first, '?'); assert.equal(r.then, '!'); assert.ok(r.sec > 0.2 && r.sec < 1.5, '알아채기까지 ' + r.sec);
});
test('쿵 소리를 들은 적은 돌아보고, 치면 바로 알아챈다', PC, false, async (p) => {
  await p.evaluate(() => { LAB.pause(true); LAB.start('back', 1); }); await p.focus('#map'); await p.keyboard.press('KeyC'); await p.evaluate(() => LAB.go(0.3)); assert.equal(await p.evaluate(() => LAB.world.sense.of(LAB.world.foes[0]).state), 'look');
  await p.evaluate(() => { LAB.start('back', 1); LAB.world.hero.z = 8; LAB.go(0.1); }); await p.click('#hit'); assert.equal(await p.evaluate(() => LAB.world.sense.of(LAB.world.foes[0]).mark), '!'); assert.match(await p.textContent('#say'), /맞혔다/);
});
test('봇 시범: 한 마리만 꾀어내고 끝났다고 알린다', PHONE, true, async (p) => {
  await p.evaluate(() => { LAB.pause(true); LAB.start('seven', 1); }); await p.tap('#bot'); const r = await p.evaluate(() => { let t = 0; while (LAB.bot && t++ < 65) LAB.go(1); return { over: LAB.over, awake: LAB.world.foes.filter(f => LAB.world.sense.of(f).mark === '!').length, say: document.getElementById('say').textContent }; }); assert.ok(r.over); assert.equal(r.awake, 1); assert.equal(r.say, '한 마리만 꾀어냈다');
});
test('들판 18: 적이 18마리이고 2분을 돌아도 값이 깨지지 않는다', PC, false, async (p) => {
  const r = await p.evaluate(() => { LAB.pause(true); LAB.start('field', 3); let bad = 0; const w = LAB.world, code = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; for (let i = 0; i < 60; i++) { const c = code[(i * 7 >> 2) % 4], k = i % 3 ? 'Shift' : 'x'; dispatchEvent(new KeyboardEvent('keydown', { code: c, key: 'w' })); dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: k })); LAB.go(2); dispatchEvent(new KeyboardEvent('keyup', { code: c, key: 'w' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' })); for (const f of w.foes) if (![f.x, f.z, f.face].every(Number.isFinite)) bad++; } return { n: w.foes.length, bad, alert: w.log.filter(e => e.type === 'alert').length }; });
  assert.equal(r.n, 18); assert.equal(r.bad, 0); assert.ok(r.alert > 0);
});
for (const [name, size, touch] of [['PC', PC, false], ['폰', PHONE, true], ['작은 폰', SMALL, true], ['가로 폰', WIDE, true]]) test(`${name}: 단추가 44 px 이상이고 서로, 안내 글과 겹치지 않으며 화면 안에 있다`, size, touch, async (p) => {
  for (const s of ['back', 'seven', 'field']) { await p.click(`[data-scene="${s}"]`); const bad = await p.evaluate(() => { const L = [...document.querySelectorAll('header button, #acts button, #say, #info')].filter(e => !e.hidden).map(e => [e.id || e.textContent, e.getBoundingClientRect(), e.tagName]), bad = []; for (const [n, r, t] of L) { if (t === 'BUTTON' && (r.width < 44 || r.height < 44)) bad.push(n + ' 작다'); if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(n + ' 화면 밖'); } for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i][1], b = L[k][1]; if (a.left < b.right - 1.5 && b.left < a.right - 1.5 && a.top < b.bottom - 1.5 && b.top < a.bottom - 1.5) bad.push(L[i][0] + '/' + L[k][0]); } return bad; }); assert.deepEqual(bad, [], s); }
});

(async () => {
  let ok = 0; const fails = []; if (!only) { execFileSync(process.execPath, [path.join(__dirname, '../lab/enemy-sense/tools/build.js'), '--check'], { stdio: 'pipe' }); ok++; console.log('확인  시험 페이지가 지금 소스로 만든 것과 같다'); }
  const b = await B.launch();
  for (const [name, viewport, touch, f, quiet] of tests.filter(t => t[0].includes(only))) {
    const c = await b.newContext({ viewport, hasTouch: touch, isMobile: touch }), p = await c.newPage(), logs = [], net = []; p.on('pageerror', e => logs.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && logs.push(m.text())); p.on('request', r => net.push(r.url()));
    try { await p.goto(pathToFileURL(FILE).href + (quiet ? '?quiet' : '')); await wait(p, 150); await f(p); assert.deepEqual(logs, []); assert.equal(net.filter(u => !/^(file|data):/.test(u)).length, 0, '밖으로 나간 요청'); ok++; console.log('확인  ' + name); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } await c.close();
  }
  await b.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
