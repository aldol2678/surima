'use strict';
/* 3인칭 주인공·카메라·조준을 실제 게임 페이지에서 확인한다: node docs/hero.e2e.js [이름 일부]
 * 시간은 시험용 시계로 돈다. 그리기 속도는 재지 않는다. */
const assert = require('node:assert'), B = require('./invasion.bot.js'), only = process.argv[2] || '';
const tests = [], test = (name, opt, f) => tests.push([name, opt, f]), PHONE = { v: 1, preset: 'low' };
const SHAPES = [['세로 390×844', { width: 390, height: 844 }, true], ['가로 844×390', { width: 844, height: 390 }, true], ['PC 1280×720', { width: 1280, height: 720 }, false]];
const enter = (p, circle = 1) => p.evaluate(circle => {
  if (circle > 1) __T.prepareCircle(circle);
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; window.HV = HeroView; __T.frames(5);
  window.at = (x, z, yaw, pitch) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; if (pitch !== undefined) player.pitch = pitch; };
  window.clearFoes = () => { run.foes = run.foes.filter(f => (V.dropFoe(f.id), false)); const g = V.field.boss; if (g && !run.foes.includes(g) && g.hz < 500) { g.z += 400; g.hz += 400; } }; /* 화면에서만 지운 거인이 등장 장면으로 카메라를 가져가지 않게 멀리 옮긴다 */
  window.pick = (slot) => { charging = false; charge = 0; mana = 100; craftRest = 0; pickCraft(slot); };
}, circle);

// 겨눈 곳(화면 가운데가 가리키는 곳)과 마법이 실제로 터진 곳. 닿은 곳은 탄의 겉면이 닿은 자리로 본다. 탄의 가운데가 지나는 선이 조준점에서 벗어난 거리도 함께 잰다
for (const [name, vp, touch] of SHAPES) for (const fps of [60, 30]) test(`조준점과 닿는 곳의 차이가 20 m에서 0.3 m 이하: ${name}, ${fps}fps`, { vp, touch, gfx: touch ? PHONE : null }, async (p) => {
  await enter(p);
  const r = await p.evaluate((fps) => {
    const step = () => { __frame(fps === 30 ? 1000 / 30 : undefined); }, out = []; clearFoes(); let rec = null, at2 = null; const dress = V.dress, hit = V.hit; V.dress = (u, k, c, o) => { rec = o; return dress(u, k, c, o); }; V.hit = (...a) => { const h = hit(...a); if (h && !at2) at2 = { p: h.clone(), v: a[2].clone().normalize() }; return h; };
    const shot = (kind, slot) => { for (let i = 0; i < 20; i++) step(); V.earth.off(); /* 앞선 탄이 판 땅을 비운다: 여기서는 평지를 잰다. 파인 땅은 dig.e2e */ pick(slot); at2 = rec = null; const a = V.aimAt(), T = new THREE.Vector3(a.x, a.y, a.z), far = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); release(1); for (let i = 0; i < 160 && !at2; i++) step(); if (!at2) { out.push([kind, slot, far, 99, 99]); return; } const c = at2.p, w = Math.hypot(c.x - F.TOWER.x, c.z - F.TOWER.z), Q = kind === '벽' ? new THREE.Vector3(F.TOWER.x + (c.x - F.TOWER.x) / w * F.TOWER.r, c.y, F.TOWER.z + (c.z - F.TOWER.z) / w * F.TOWER.r) : new THREE.Vector3(c.x, 0, c.z), off = T.clone().sub(Q), o2 = T.clone().sub(c), miss = o2.addScaledVector(at2.v, -o2.dot(at2.v)).length(); out.push([kind, slot, +far.toFixed(1), +off.length().toFixed(3), +miss.toFixed(3)]); for (let i = 0; i < 30; i++) step(); };
    const T = F.TOWER;
    for (const slot of [0, 1, 3]) {
      for (const yaw of [Math.PI, Math.PI + 0.7]) { at(1.2, 60, yaw, -0.05); for (let i = 0; i < 60; i++) { step(); const a = V.aimAt(), d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (Math.abs(d - 20) < 0.5) break; player.pitch += (d > 20 ? -1 : 1) * Math.min(0.01, Math.abs(d - 20) * 0.001); } shot('땅', slot); }
      for (const a of [1.6, 3.2]) { at(T.x + Math.sin(a) * (T.r + 20), T.z + Math.cos(a) * (T.r + 20)); __T.aim(T.x, 3, T.z); shot('벽', slot); }
    }
    return out;
  }, fps);
  for (const [k, slot, far, d, miss] of r) { assert.ok(far > 17 && far < 23, `${k} ${slot} 거리 ${far}`); assert.ok(d <= 0.3 && miss <= 0.3, `${k} 마법 ${slot + 1} ${far} m: 닿은 자리까지 ${d}, 빗나감 ${miss}`); }
  console.log(`      ${name} ${fps}fps: 닿은 자리까지 최대 ${Math.max(...r.map(x => x[3])).toFixed(2)} m, 빗나감 최대 ${Math.max(...r.map(x => x[4])).toFixed(3)} m (${r.length}발)`);
});

test('마법은 지팡이 끝에서 나간다. 걸으면서 쏴도 그렇다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => { clearFoes(); const out = [], dress = V.dress; let rec; V.dress = (u, k, c, o) => { rec = o.pos.clone(); return dress(u, k, c, o); }; for (const key of [null, 'KeyW', 'KeyA', 'KeyD', 'KeyS']) for (const pitch of [-0.4, 0, 0.5]) { at(1.2, 60, Math.PI, pitch); if (key) keys[key] = true; __T.frames(30); charging = true; __T.frames(40); charging = false; mana = 100; craftRest = 0; pickCraft(0); release(1); const t = HV.tip(), mv = Math.hypot(player.vel.x, player.vel.z); out.push([key, pitch, +Math.hypot(rec.x - t[0], rec.y - t[1], rec.z - t[2]).toFixed(3), +mv.toFixed(1), +HV.state.move.toFixed(2)]); if (key) keys[key] = false; __T.frames(20); } return out; });
  for (const [k, , d, v, m] of r) { assert.ok(d < 0.06, JSON.stringify(r)); if (k) assert.ok(v > 5 && m > 0.8, '걸음이 멈춤 ' + JSON.stringify(r)); }
});

for (const [name, vp, touch] of SHAPES) test(`카메라: 벽·땅·지붕 속으로 들어가지 않고 튀지 않는다: ${name}`, { vp, touch, gfx: touch ? PHONE : null }, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    clearFoes(); const bad = [], T = F.TOWER, spots = [[T.x + T.r + 0.6, T.z], [T.x - T.r - 0.5, T.z + 1], [2, 33], [-6, 18], [9, 12], [13, 95], [8, 250], [-20, 128], [40, 150], [1.2, 60]]; let jump = 0, pulled = 9, n = 0, where = 0; const px = new THREE.Vector3();
    for (const [x, z] of spots) { at(x, z, 0, -0.05); __T.frames(30); px.copy(camera.position); for (let i = 0; i < 200; i++) { player.yaw += 0.035; player.pitch = -0.1 + 0.55 * Math.sin(i * 0.05); if (i % 50 < 25) keys.KeyW = true; else keys.KeyW = false; V.field.hp = 100; __frame(); n++; const c = camera.position, g = F.groundY(c.x, c.z), tow = Math.hypot(c.x - T.x, c.z - T.z); if (!(c.y > g + 0.1)) bad.push(['땅', x, z, i, c.y - g]); if (tow < T.r - 0.02 && c.y < T.h) bad.push(['망루', x, z, i, tow]); if (F.trace(c.x, c.y, c.z, c.x, c.y, c.z, 0) >= 0 && c.y < 2 && tow < T.r) bad.push(['속', x, z, i]); const j = c.distanceTo(px); if (j > jump) { jump = j; where = [x, z, i, +HV.cam.dist.toFixed(2)]; } px.copy(c); pulled = Math.min(pulled, HV.cam.dist); if (![c.x, c.y, c.z, camera.fov].every(Number.isFinite)) bad.push(['NaN', i]); } keys.KeyW = false; }
    return { bad: bad.slice(0, 5), jump, where, pulled, n }; });
  assert.deepEqual(r.bad, []); assert.ok(r.pulled < 3, '당겨진 적이 없음 ' + r.pulled); console.log(`      ${name}: ${r.n}프레임, 한 프레임에 가장 많이 움직인 거리 ${r.jump.toFixed(2)} m (${r.where}), 가장 가까이 당긴 거리 ${r.pulled.toFixed(2)} m`);
});

for (const [name, vp, touch] of SHAPES) test(`가르기: 그은 선과 잘린 단면이 화면에서 겹친다: ${name}`, { vp, touch, gfx: touch ? PHONE : null }, async (p) => {
  await enter(p, 6); const r = await p.evaluate(() => {
    clearFoes(); const cut = cleaveExecute; cleaveExecute = () => (window.done = cut()); const out = [], m = F.MARKS.ring; 
    for (const [k, tilt] of [[0, 0.5], [1, -0.45], [2, 0.08]]) {
      const S = F.STONES[k], x = m.x - S.x, z = m.z - S.z, l = Math.hypot(x, z); at(S.x + x / l * 9, S.z + z / l * 9); __T.frames(30); __T.aim(S.x, 3, S.z); __T.frames(30); run.gauge = 1; selectSpell(CLEAVE_IDX); const W = innerWidth, Hh = innerHeight, r = 0.2 * Math.min(W, Hh), L = [W / 2 - r, Hh / 2 - r * tilt, W / 2 + r, Hh / 2 + r * tilt], cam = camera.position.clone(), had = pieces.length;
      cleaveBegin(L[0], L[1], 't'); cleaveMove(L[2], L[3]); __frame(); const still = camera.position.distanceTo(cam), seen = cleavePreview.visible; cleaveEnd(); __frame(); const plan = window.done; const nx = -(L[3] - L[1]), ny = L[2] - L[0], nl = Math.hypot(nx, ny), v = new THREE.Vector3(); let worst = 0, caps = 0;
      for (const s of plan.secs) for (const q of s) { if (q.x === undefined) v.set(q[0], q[1], q[2]); else v.copy(q); v.project(camera); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * Hh; worst = Math.max(worst, Math.abs((sx - L[0]) * nx + (sy - L[1]) * ny) / nl); caps++; } out.push({ cut: pieces.length - had, caps, worst: +worst.toFixed(2), still, seen }); __T.frames(80);
    } return out; });
  for (const o of r) { assert.ok(o.cut > 0 && o.caps > 0 && o.seen, JSON.stringify(r)); assert.ok(o.still < 0.02, '긋는 동안 카메라가 움직임 ' + o.still); assert.ok(o.worst < 1.5, '선에서 벗어난 단면 ' + o.worst + 'px'); }
});

test('가르기는 카메라와 주인공 사이에 있는 것을 베지 않는다', {}, async (p) => {
  await enter(p, 6); const r = await p.evaluate(() => { clearFoes(); const S = F.STONES[0], m = F.MARKS.ring, x = m.x - S.x, z = m.z - S.z, l = Math.hypot(x, z); at(S.x + x / l * 3.2, S.z + z / l * 3.2); player.yaw = Math.atan2(-x, -z); player.pitch = 0; __T.frames(40); run.gauge = 1; selectSpell(CLEAVE_IDX); const had = pieces.length; cleaveBegin(innerWidth * 0.1, innerHeight * 0.52, 't'); cleaveMove(innerWidth * 0.9, innerHeight * 0.48); __frame(); const plan = cleave.plan.cut.filter(p => (p.pos.x - player.pos.x) * x + (p.pos.z - player.pos.z) * z < -1.5 * l).length; cleaveEnd(); __T.frames(5); return { plan, had, now: pieces.length }; }); assert.equal(r.plan, 0, JSON.stringify(r));
});

for (const [name, vp, touch] of SHAPES) test(`땅에 놓는 마법: 자리 표시가 겨눈 곳에 뜨고, 카메라가 올라가도 주인공이 화면에 남는다: ${name}`, { vp, touch, gfx: touch ? PHONE : null }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { clearFoes(); const out = []; for (const form of ['erupt', 'whirl']) { loadout[0] = CR.compile(CR.recipe('earth', form)); at(1.2, 60, Math.PI, -0.28); pick(0); __T.frames(60); const y0 = camera.position.y; charging = true; __T.frames(50); const m = craftKit.mark, v = new THREE.Vector3(m.position.x, 0, m.position.z).project(camera), px = Math.hypot(v.x * innerWidth, v.y * innerHeight) / 2, scr = (h) => { v.set(HV.root.x, HV.root.y + h, HV.root.z).project(camera); return v.y; }; out.push({ form, on: m.visible && !!m.children.length, off: px, rise: camera.position.y - y0, feet: scr(0.35), hat: scr(2.1) }); charging = false; charge = 0; } return out; });
  for (const o of r) { assert.ok(o.on, JSON.stringify(o)); assert.ok(o.off < 1.5, '표시가 화면 가운데에서 벗어남 ' + o.off + 'px'); assert.ok(o.rise > 0.5, '올라가지 않음 ' + o.rise); assert.ok(o.feet > -1 && o.hat < 1, '주인공이 화면 밖 ' + JSON.stringify(o)); }
});

test('주인공 모형은 6,000 삼각형 이하이고, 다른 모드에서는 만들지도 그리지도 않는다', { touch: true, gfx: PHONE, vp: { width: 390, height: 844 } }, async (p) => {
  const r = await p.evaluate(() => { const o = {}; o.before = !!HeroView.set; startInvasion(3); playing = locked = true; __T.frames(10); __draw(); o.inv = !!HeroView.set; o.wand = wand.visible; const y = camera.position.y - player.pos.y; o.eye = Math.abs(y) < 0.3; enterField(); playing = locked = true; __T.frames(10); __draw(); o.tris = HeroView.set.tris; o.shade = HeroView.shadeTris; o.back = camera.position.distanceTo(player.pos); startInvasion(3); playing = locked = true; __T.frames(10); __draw(); o.gone = !scene.children.includes(HeroView.set.group) && !Object.hasOwn(scene, 'onBeforeRender'); o.wand2 = wand.visible; o.fov = camera.fov; return o; });
  assert.deepEqual([r.before, r.inv, r.wand, r.eye, r.gone, r.wand2], [false, false, true, true, true, true], JSON.stringify(r)); assert.ok(r.tris <= 6000, '삼각형 ' + r.tris); assert.ok(r.back > 5, '카메라 거리 ' + r.back); console.log(`      몸 ${r.tris}, 그림자용 ${r.shade} 삼각형`);
});

test('옷 색: 캐릭터 창에서 고르고, 새로고침해도 남는다. 단추는 44 px 이상이다', { touch: true, gfx: PHONE, vp: { width: 320, height: 568 } }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { Journey.show('me'); const b = [...document.querySelectorAll('#jn-win [data-do=wear]')], q = b.map(e => e.getBoundingClientRect()), out = { n: b.length, small: q.filter(r => r.width < 44 || r.height < 44).length, off: q.filter(r => r.left < 0 || r.right > innerWidth).length }; b[2].click(); out.dye = HV.dyeName; out.saved = localStorage.getItem('wizard-sandbox:hero:v1'); return out; });
  assert.deepEqual([r.n, r.small, r.off, r.dye], [6, 0, 0, 'moss'], JSON.stringify(r)); await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); assert.equal(await p.evaluate(() => { canvas.requestPointerLock = () => {}; enterField(); return HeroView.dyeName; }), 'moss');
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(only)), fails = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 6).join('\n      ')); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
