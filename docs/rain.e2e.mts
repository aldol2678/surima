/* 들판의 비와 무너짐을 실제 게임 페이지에서 확인한다: node docs/rain.e2e.mts [이름 일부]
 * 규칙만 따로 보는 것은 rain.test.mts다. 여기서는 마력·적·물리 조각·화면의 단추와 이어진 것을 본다. 속도와 재미는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '';
const PORT = { vp: { width: 412, height: 816 }, touch: true }, LAND = { vp: { width: 816, height: 412 }, touch: true };
const tests = [], test = (name, opt, f) => tests.push([name, opt, f]);

const enter = (p, foes = false) => p.evaluate((foes) => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; window.R = RainRules; __T.frames(5);
  window.at = (x, z) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  window.go = (x, z, tx, tz, pitch) => { at(x, z); player.yaw = Math.atan2(x - tx, z - tz); player.pitch = pitch || -0.15; __T.frames(2); };
  window.only = (kind, n) => { let k = 0; run.foes = run.foes.filter(f => f.kind === kind && k++ < n || (V.dropFoe(f.id), false)); return run.foes[0]; };
  window.wild = (spell, x, z) => { mana = 100; V.rain.rest[spell] = 0; __T.look(); const k = { x: player.pos.x, z: player.pos.z, ux: -Math.sin(player.yaw), uz: -Math.cos(player.yaw), px: x, pz: z }; const c = V.rain.cast(spell, k); if (c > 0) mana -= c; return c; };
  window.tank = () => { V.field.hp = 100; }; window.pillar = (tag) => V.rain.pillars.find(q => q.tag === tag); window.ups = (tag) => pieces.filter(q => q.struct === tag && !q.disturbed && !q.chunk).length;
  if (!foes) only('none', 0); go(-13, 174, -13, 190); __T.frames(30);
}, foes);

test('기둥 터: 여덟 기둥이 제자리에 서고, 무리를 바꿔도 세운 돌기둥은 그대로 있다. 마을에 들면 거둔다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const home = () => pieces.filter(q => q.struct >= 1000 && q.struct < 3000).every(q => q.pos.distanceTo(q.home) < 0.02 && q.pos.y > 0), a = [V.awake, V.rain.pillars.length, home()];
    const c = wild('stone', -13, 184); __T.frames(90); const b = V.rain.pillars.find(q => q.tag >= 3000), was = [b.x, b.z]; for (let i = 0; i < 40; i++) { at(-13 + i * 1.6, 184 - i * 0.6); __T.frames(4); } const far = V.awake;
    at(-13, 176); __T.frames(60); const d = V.rain.pillars.find(q => q.tag >= 3000), back = [V.awake, V.rain.pillars.length, home(), ups(3000)]; at(0, 20); __T.frames(120); const v = [V.awake, V.rain.pillars.length, V.raised.filter(g => g.on).length]; at(-13, 176); __T.frames(60); return { a, c, was, d: [d.x, d.z], far, back, v, z: [V.awake, V.rain.pillars.length, home()] };
  });
  assert.deepEqual(r.a, ['trial', 8, true]); assert.equal(r.c, 12); assert.notEqual(r.far, 'trial'); assert.deepEqual(r.d, r.was); assert.deepEqual(r.back, ['trial', 9, true, 6]); assert.deepEqual(r.v, ['village', 0, 0]); assert.deepEqual(r.z, ['trial', 8, true]);
});

test('비: 마력 20을 쓰고 40초를 쉰다. 젖은 땅에서 걸음이 느려지고, 그치면 땅이 처음과 똑같아진다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const h0 = V.rain.groundHash(), pace = () => { let d = 0; for (let i = 0; i < 90; i++) { if (i === 30) d = player.pos.z; __T.walk(0, -1); __frame(); } __T.walk(0, 0); return Math.abs(player.pos.z - d); };
    at(-4, 178); __T.frames(20); const dry = pace(); at(-4, 178); const c = wild('rain', -4, 176); __T.frames(170); const during = V.rain.raining(-4, 176); __T.frames(60 * 11); at(-4, 178); __T.frames(5); const soft = V.rain.softAt(-4, 178), mud = pace(), rest = V.rain.rest.rain, h1 = V.rain.groundHash(); let n = 0; while (V.rain.groundHash() !== h0 && n++ < 60 * 90) __frame(); return { c, during, dry, soft, mud, rest, same: h1 === h0, back: V.rain.groundHash() === h0, t: n / 60 };
  });
  console.log('      마른 땅 ' + r.dry.toFixed(2) + ' m, 진흙 ' + r.mud.toFixed(2) + ' m, 땅이 돌아오기까지 ' + r.t.toFixed(1) + '초'); assert.equal(r.c, 20); assert.ok(r.during); assert.ok(r.soft > 0.5, r.soft + ''); assert.ok(r.mud < r.dry * 0.92, r.mud + ' / ' + r.dry); assert.ok(r.rest > 20 && r.rest < 40); assert.equal(r.same, false); assert.ok(r.back);
});

test('비 → 돌기둥 → 등 떠밀기: 0.6초 넘게 미리 보이고, 보인 쪽으로 넘어가 그 자리의 적을 다치게 한다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('horn', 1); go(-13, 176, -13, 190); wild('rain', -13, 184); for (let i = 0; i < 60 * 7; i++) { tank(); f.x = -13; f.z = 186.6; f.act = 'idle'; f.t = 0; __frame(); }
    const c = wild('stone', -13, 182.5); let hp = f.hp; for (let i = 0; i < 40; i++) { tank(); f.x = -13; f.z = 186.6; f.act = 'idle'; f.t = 0; __frame(); } at(-13, 179.2); player.yaw = Math.PI; const g = wild('push', -13, 184); let dir = null, shown = 0, fell = 0, off = 0, top = 0;
    for (let i = 0; i < 60 * 5; i++) { tank(); f.x = -13; f.z = 186.6; f.act = 'idle'; f.t = 0; __frame(); const q = pillar(3000); if (!q) break; if (q.state === 'stand' && q.pre.on) { shown = q.pre.age; dir = [q.pre.x, q.pre.z]; } if (q.state === 'fall' && !fell) { fell = i; off = Math.acos(Math.min(1, q.hx * dir[0] + q.hz * dir[1])) * 57.3; } top = Math.max(top, q.a * 57.3); if (f.dead) break; }
    return { c, g, shown, off, fell, top, hp, left: f.dead ? 0 : f.hp };
  });
  console.log('      미리 보인 시간 ' + r.shown.toFixed(2) + '초, 어긋난 각 ' + r.off.toFixed(1) + '도, 뿔멧 체력 ' + r.hp + ' → ' + Math.round(r.left)); assert.equal(r.c, 12); assert.equal(r.g, 9); assert.ok(r.fell > 0, '넘어가지 않음'); assert.ok(r.shown >= 0.58, r.shown + ''); assert.ok(r.off < 15, r.off + ''); assert.ok(r.left < r.hp - 20, r.hp + ' → ' + r.left);
});

test('가르기: 땅에 그으면 틈이 벌어져 적이 빠지고, 마을에서는 벌어지지 않는다. 기둥을 베면 위만 떨어지고 밑동은 다시 기둥이다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('fox', 1); go(-15, 172, -15, 180, -0.35); const W = innerWidth, H = innerHeight, cut = (x0, y0, x1, y1) => { run.gauge = 1; __T.look(); selectSpell(CLEAVE_IDX); const ok = cleaveBegin(W * x0, H * y0, 't'); cleaveMove(W * x1, H * y1); __frame(); const tip = cleaveTip.textContent; cleaveEnd(); __T.frames(3); return [ok, tip]; };
    const a = cut(0.4, 0.55, 0.8, 0.6), g = V.rain.gaps[0], gauge = run.gauge; let hp = f.hp, sunk = 0; if (g) for (let i = 0; i < 60; i++) { tank(); if (!sunk) { f.x = (g.ax + g.bx) / 2; f.z = (g.az + g.bz) / 2; } __frame(); sunk = Math.max(sunk, f.sunk || 0); }
    const held = [f.x, f.z]; __T.frames(30); const moved = Math.hypot(f.x - held[0], f.z - held[1]), left = f.dead ? 0 : f.hp; only('none', 0); __T.frames(300); const closed = V.rain.gaps.length;
    go(-18.4, 176, -18.4, 181.8, 0.12); __T.frames(10); const tag = V.rain.pillars.reduce((m, q) => Math.hypot(q.x + 18.4, q.z - 181.8) < 0.5 ? q.tag : m, 0), h0 = pillar(tag).h, b = cut(0.3, 0.42, 0.7, 0.36); __T.frames(120); const q = pillar(tag);
    at(0, 20); __T.frames(120); go(0, 20, 0, 30, -0.4); const town = V.split(false); return { a, gap: !!g, gauge, hp, sunk, moved, left, closed, tag, h0, b, stump: q ? [q.h, q.state] : null, town };
  });
  assert.ok(r.a[0] && r.gap, JSON.stringify(r)); assert.equal(r.a[1], '놓으면 땅이 갈라집니다'); assert.ok(r.gauge < 1); assert.ok(r.sunk > 0.5, '빠지지 않음'); assert.ok(r.left <= r.hp - 19, r.hp + ' → ' + r.left); assert.ok(r.moved < 0.3, '빠졌는데 움직임 ' + r.moved); assert.equal(r.closed, 0); assert.equal(r.town, false);
  console.log('      기둥 ' + r.h0.toFixed(1) + ' m → 밑동 ' + (r.stump ? r.stump[0].toFixed(1) + ' m' : '없음')); assert.ok(r.b[0]); assert.ok(r.stump && r.stump[1] === 'stand' && r.stump[0] < r.h0 - 0.5, JSON.stringify(r.stump));
});

test('뿔멧이 기둥을 들이받으면 기둥이 기울고, 그 뿔멧은 비틀거린다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('horn', 1); at(-13, 173); wild('rain', -11.4, 183.4); for (let i = 0; i < 60 * 6; i++) { tank(); f.x = -11.4; f.z = 193; f.act = 'idle'; f.t = 0; __frame(); if (i % 20 === 0) at(-13, 173); }
    let hit = null; at(-11.4, 176); const q0 = V.rain.pillars.find(q => Math.hypot(q.x + 11.4, q.z - 183.4) < 0.5), tag = q0.tag; f.x = -11.4; f.z = 188; f.face = Math.PI; f.act = 'dash'; f.t = 0; f.dash = [0, -1]; let most = 0;
    for (let i = 0; i < 60 * 5; i++) { tank(); at(-11.4, 176); __frame(); const q = pillar(tag); if (q && q.pre.why === 'ram' && q.pre.on && !hit) hit = [f.act, f.x, f.z]; if (q) most = Math.max(most, q.a * 57.3); } return { hit, most, act: f.act };
  });
  assert.ok(r.hit, '들이받지 않음 ' + JSON.stringify(r)); assert.ok(r.most > 3, '기울지 않음 ' + r.most);
});

test('PC 글쇠: 누르는 동안 자리가 보이고 떼면 쓴다. 오른쪽 단추를 누르거나 마을 안이면 쓰지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })), out: any = {}; mana = 100; const marks = () => { __draw(); let n = 0; const q = V.set.quads; for (let i = 0; i < q.g.instanceCount; i++) if (q.a.iB[i * 4 + 1] > 2.5) n++; return n; };
    for (const [code, spell] of [['KeyT', 'stone'], ['KeyV', 'push'], ['KeyQ', 'rain']]) { const m = mana; key('keydown', code); __frame(); const s = V.wild.shown(), seen = marks(); key('keyup', code); const now = m - mana > 5 || !!V.rain.casting; __T.frames(100); out[spell] = [s && s.spell, seen > 0, now, V.rain.rest[spell] > 0]; }
    V.rain.rest.stone = 0; mana = 100; key('keydown', 'KeyT'); window.dispatchEvent(new MouseEvent('mousedown', { button: 2 })); key('keyup', 'KeyT'); __frame(); out.off = V.rain.rest.stone; at(0, 20); __T.frames(60); mana = 100; key('keydown', 'KeyQ'); key('keyup', 'KeyQ'); __frame(); out.town = [mana, !!V.rain.casting]; return out;
  });
  for (const s of ['stone', 'push', 'rain']) assert.deepEqual(r[s], [s, true, true, true], s); assert.equal(r.off, 0); assert.deepEqual(r.town, [100, false]);
});

for (const [name, view] of [['세로', PORT], ['가로', LAND]] as [string, any][]) test('폰 ' + name + ': 단추를 눌러 끌면 자리가 옮겨 가고 떼면 쓴다. 멀리 끌면 그만둔다', view, async (p) => {
  await enter(p); await p.evaluate(() => { go(-13, 172, -13, 190, -0.42); __draw(); }); const c = await p.context().newCDPSession(p), at = await p.evaluate(() => [...document.querySelectorAll('.hud-wild')].map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, e.getAttribute('aria-label')]; }));
  assert.equal(at.length, 3); assert.ok(at.every(a => (a[2] as number) >= 44)); assert.deepEqual(at.map(a => a[3]), ['소나기', '돌기둥', '등 떠밀기']); const touch = (type, x?, y?) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] }), look = () => p.evaluate(() => { __frame(); const s = V.wild.shown(); return s && [s.spell, ...Object.values(V.rain.spot(s.spell, s.look)).slice(0, 2)]; }) as Promise<any>;
  const [x, y] = at[1] as number[]; await touch('touchStart', x, y); const a = await look(); await touch('touchMove', x - 60, y); const b = await look(); await touch('touchMove', x - 60, y - 40); const d = await look(); await touch('touchEnd'); const cast = await p.evaluate(() => { __T.frames(50); return [V.rain.rest.stone > 0, mana < 100]; });
  assert.equal(a[0], 'stone'); assert.ok(b[1] - a[1] > 2, '왼쪽으로 끌면 왼쪽으로 (이 방향에서는 +x) ' + JSON.stringify([a, b])); assert.ok(d[2] - b[2] > 1 || Math.hypot(d[1] - b[1], d[2] - b[2]) > 1, '위로 끌면 멀리 ' + JSON.stringify([b, d])); assert.deepEqual(cast, [true, true]);
  await p.evaluate(() => { __T.frames(90); V.rain.rest.stone = 0; mana = 100; }); await touch('touchStart', x, y); await touch('touchMove', x - 200, y - 60); assert.equal(await look(), null); await touch('touchEnd'); assert.deepEqual(await p.evaluate(() => { __frame(); return [V.rain.rest.stone, mana]; }), [0, 100]);
});

test('비 속: 적이 덜 멀리 보고 젖는다. 나갔다 다시 들어오면 비도 돌기둥도 젖은 땅도 없다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('fox', 1); at(-13, 174); wild('rain', -13, 184); for (let i = 0; i < 60 * 4; i++) { tank(); f.x = -13; f.z = 186; __frame(); } const wet = f.wet; wild('stone', -8, 180); __T.frames(60); const on = [V.rain.rains.length, V.raised.filter(g => g.on).length, V.rain.wet.size > 0];
    leaveInvasion(); __T.frames(10); const out = V.rain; enterField(); locked = playing = started = true; __T.frames(10); only('none', 0); at(-13, 174); __T.frames(60); return { wet, on, out, again: [V.rain.rains.length, V.raised.filter(g => g.on).length, V.rain.wet.size, V.awake, V.rain.pillars.length] };
  });
  assert.ok(r.wet > 0.3, '젖음 ' + r.wet); assert.deepEqual(r.on, [1, 1, true]); assert.equal(r.out, null); assert.deepEqual(r.again, [0, 0, 0, 'trial', 8]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); const e = await p.evaluate(() => document.getElementById('error-box').textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
