/* 필드 사냥을 실제 게임 페이지에서 확인한다: node docs/field.e2e.mts [이름 일부]
 * 화면은 그리지 않고 진행만 돌린다 (배치와 그리기 횟수만 실제로 그린다). 속도는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '';
const PHONE = { v: 1, preset: 'custom', shadows: false, particles: 0.7, resolution: 1, fpsCap: 60 };
const tests = [], test = (name, opt, f) => tests.push([name, opt, f]);

const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; __T.frames(5);
  window.at = (x, z) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  window.only = (kind, n) => { let k = 0; run.foes = run.foes.filter(f => f.kind === kind && k++ < n || (V.dropFoe(f.id), false)); return run.foes[0]; };
  window.aim = (f) => { __T.aim(f.x, f.y + InvasionRules.KINDS[f.kind].height * 0.5, f.z); __T.look(); };
  window.shoot = (slot) => { charging = false; charge = 0; mana = 100; craftRest = 0; pickCraft(slot); release(1); };
  window.tank = () => { V.field.hp = 100; };
});

test('여우 자기 자리에서 29.87 m 밖에 서서 짧게 쏜 불꽃탄 한 발을 맞히고 가만히 있으면, 여우가 닿기 전에 돌아가 다 낫는다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out = [];
    for (let k = 0; k < 24 && out.length < 3; k++) {
      leaveInvasion(); enterField(); locked = false; playing = started = true; const f = only('fox', 1), a = k * Math.PI / 12, x = f.hx + Math.sin(a) * 29.87, z = f.hz + Math.cos(a) * 29.87; if (F.edge(x, z) > -3 || F.trace(f.x, 1, f.z, x, 1.4, z, 0.5) >= 0) continue;
      at(x, z); __T.frames(5); f.wander = 99; f.tx = f.x; f.tz = f.z; const hp = f.hp; V.field.hp = 100; __T.aim(f.x, f.y + 0.5, f.z); __T.look(); charging = false; charge = 0; mana = 100; craftRest = 0; pickCraft(0); release(0.1);
      let hit = false, back = false, near = 99, low = 100; for (let n = 0; n < 60 * 25; n++) { __frame(); hit = hit || f.hp < hp; back = back || f.act === 'back'; near = Math.min(near, Math.hypot(f.x - player.pos.x, f.z - player.pos.z)); low = Math.min(low, V.field.hp); }
      if (hit) out.push({ k, back, low, near: +near.toFixed(2), act: f.act, full: f.hp === f.max, stood: +Math.hypot(player.pos.x - f.hx, player.pos.z - f.hz).toFixed(2) });
    }
    return out;
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.length >= 2, '맞힌 판이 모자란다'); for (const o of r) { assert.equal(o.low, 100, '물렸다'); assert.ok(o.back && o.full && o.act === 'idle', JSON.stringify(o)); assert.ok(Math.abs(o.stood - 29.87) < 0.1); }
});

test('마을에서 선돌 터까지 걸어서: 로딩 없이 이어지고, 끼거나 떨어지지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none', 0); V.field.boss.z += 400; V.field.boss.hz += 400; /* 화면에서만 지운 거인이 등장 장면으로 걸음을 막지 않게 멀리 옮긴다 */ let low = 9, high = 0, stuck = 0, most = 0; const seen = [], log = [], cellsSeen = new Set();
    const go = (x, z) => { let still = 0; for (let i = 0; i < 60 * 60; i++) { const dx = x - player.pos.x, dz = z - player.pos.z; if (Math.hypot(dx, dz) < 1.2) return true; __T.walk(dx, dz); const a = player.pos.x, b = player.pos.z; __frame(); low = Math.min(low, player.pos.y - 1.7 - F.groundY(player.pos.x, player.pos.z)); high = Math.max(high, player.pos.y); cellsSeen.add(V.awake); if (V.awake !== 'village') most = Math.max(most, pieces.length); still = Math.hypot(player.pos.x - a, player.pos.z - b) < 0.01 ? still + 1 : 0; if (still > 90) { log.push([x, z, player.pos.x, player.pos.z]); return false; } } return false; };
    const t0 = V.clock(); let ok = true; for (const [x, z] of F.PATHS[0].slice(2)) ok = ok && go(x, z); const out = V.clock() - t0, ring = V.awake;
    for (const [x, z] of F.PATHS[0].slice(2).reverse()) ok = ok && go(x, z); ok = ok && go(2, 32); __T.walk(0, 0); __T.frames(3);
    return { ok, log, low, high, out, ring, back: V.field.inVillage, cells: [...cellsSeen], most };
  });
  assert.ok(r.ok, '걷다 멈춤 ' + JSON.stringify(r.log)); assert.ok(r.low > -0.3, '땅 아래 ' + r.low); assert.ok(r.high < 4, '솟음 ' + r.high); assert.equal(r.ring, 'ring'); assert.ok(r.back); assert.ok(r.most <= 120, '물리 조각 ' + r.most); assert.ok(r.cells.length >= 3, r.cells.join()); assert.ok(r.out > 25 && r.out < 90, '가는 데 ' + r.out + '초');
});

test('마구 걷고 뛰고 구르며 쏴도 구역 안이고 땅 위다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const bad = [], B2 = F.BOUNDS; let dir = 0; const spots = [[1, 33], [13, 91], [-40, 150], [50, 140], [8, 262], [-80, 60], [-20, 200], [0, -30]];
    for (let i = 0; i < 60 * 48; i++) {
      if (i % 360 === 0) { const s = spots[i / 360 % spots.length]; at(s[0], s[1]); } tank(); mana = 100; if (i % 40 === 0) dir = Math.random() * 6.28; __T.walk(Math.sin(dir), Math.cos(dir)); if (i % 70 === 0) touchJump = true; if (i % 53 === 0) { player.yaw = Math.random() * 6; pressReset(); }
      if (i % 90 === 0) { __T.look(); shoot(i / 90 % 4); } __frame(); touchJump = false;
      const { x, y, z } = player.pos; if (!(x > B2.x0 && x < B2.x1 && z > B2.z0 && z < B2.z1) || !(y - 1.7 > F.groundY(x, z) + V.earth.at(x, z) - 0.3) || y > 30 || ![x, y, z].every(Number.isFinite)) bad.push([i, x, y, z, F.groundY(x, z)]);
      for (const f of run.foes) if (!(f.y > V.earth.at(f.x, f.z) - 0.6 && f.y < 12 && Number.isFinite(f.x))) bad.push(['적', i, f.kind, f.x, f.y, f.z]);
    }
    return bad.slice(0, 6);
  });
  assert.deepEqual(r, []);
});

test('부서진 것은 멀어지면 잠들고, 돌아오면 부서진 그대로다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none', 0); at(13, 100); __T.frames(10); const a = V.awake; const box = pieces.find(p => p.den && p.den.kind === 'crate'); const n = pieces.length; physEngine.damageSphere(box.pos.x, box.pos.y, box.pos.z, 3, 300, 12, false); __T.frames(120);
    const count = () => pieces.filter(p => p.disturbed).length, broke = count(); at(8, 250); __T.frames(30); const far = V.awake, asleep = V.cells.camp.list.filter(p => p.disturbed).length; at(13, 104); __T.frames(30); return { a, n, broke, far, asleep, again: V.awake, still: count() };
  });
  assert.equal(r.a, 'camp'); assert.equal(r.far, 'ring'); assert.equal(r.again, 'camp'); assert.ok(r.broke > 0); assert.equal(r.asleep, r.broke); assert.ok(r.still >= r.broke, r.still + ' / ' + r.broke);
});

test('적: 멀면 그대로, 다가가면 알아챈 뒤 덤비고, 달아나면 돌아간다. 맞아도 덤빈다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out: any = {};
    for (const kind of ['fox', 'horn', 'spore']) {
      const f = run.foes.find(f => f.kind === kind), k = InvasionRules.KINDS[kind], home = [f.hx, f.hz], o: any = {}; const put = (d) => { const a = Math.atan2(4 - home[0], 60 - home[1]); at(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d); };
      put(k.sight + 16); __T.frames(120); o.far = f.act; /* 적은 앞만 본다. 쉬는 동안 어느 쪽을 보는지는 난수에 달렸으므로, 알아챌 때까지는 적이 보는 쪽 앞에 선다 (등 뒤에 가만히 서 있으면 못 알아채는 것이 맞다) */
      const front = (d) => { if (f.act === 'idle') at(f.x + Math.sin(f.face) * d, f.z + Math.cos(f.face) * d); };
      front(k.sight - 2); let seen = [], n = 0; for (; n < 900 && !['windup', 'leap', 'dash'].includes(f.act); n++) { tank(); __frame(); if (seen.at(-1) !== f.act) seen.push(f.act); front(n > 400 ? k.sight * 0.5 : k.sight - 2); } o.seen = seen;
      at(4, 40); let back = false; for (n = 0; n < 60 * 40; n++) { tank(); __frame(); back = back || f.act === 'back'; if (back && f.act === 'idle') break; } o.back = back; o.end = f.act; o.home = Math.hypot(f.x - home[0], f.z - home[1]); o.full = f.hp === f.max; out[kind] = o;
    }
    const g = run.foes.find(f => f.kind === 'horn' && f.act === 'idle'); g.hp -= 1; V.field.struck(g, 'fire'); out.hit = g.act; return out;
  });
  for (const k of ['fox', 'horn', 'spore']) { const o = r[k]; assert.equal(o.far, 'idle', k); assert.equal(o.seen.filter(a => a !== 'idle')[0], 'notice', k + ' ' + o.seen); assert.ok(o.seen.includes('chase'), k + ' ' + o.seen); assert.ok(o.back && o.end === 'idle' && o.home < 6 && o.full, k + ' ' + JSON.stringify(o)); }
  assert.equal(r.hit, 'notice');
});

test('사냥 → 재료 → 마을 공방에서 고쳐 다시 나간다. 새로고침해도 남는다', {}, async (p) => {
  await enter(p);
  const a = await p.evaluate(() => {
    const m0 = { ...shopSave().mats }, f = only('fox', 2); at(f.x + 6, f.z + 5); let shots = 0;
    for (let i = 0; i < 60 * 40 && run.foes.length; i++) { tank(); const g = run.foes[0]; aim(g); if (i % 50 === 0) { shoot(0); shots++; } __frame(); }
    const left = run.foes.length, kills = run.stats.kills, dropped = V.field.drops.length; for (let i = 0; i < 60 * 8 && V.field.drops.length; i++) { const d = V.field.drops[0]; __T.walk(d.x - player.pos.x, d.z - player.pos.z); __frame(); } __T.walk(0, 0);
    const m1 = { ...shopSave().mats }, got = { ...loot }, farShop = document.getElementById('field-act').className;
    at(10.5, 15); __T.frames(5); const near = document.getElementById('field-act').className; document.getElementById('field-act').click(); __T.frames(5); const open = shop.open, on = V.on;
    const s = shopSave(), made = CR.make(s, CR.recipe('fire', 'erupt'), '들불'), id = s.spells.find(q => q.name === '들불').id; s.slots[1] = id; saveShop(); closeShop(); locked = playing = true; __T.frames(5);
    const name = loadout[1] && loadout[1].form + ' ' + CR.find(shopSave(), shopSave().slots[1]).name, at2 = [player.pos.x, player.pos.z], m2 = { ...shopSave().mats }; __T.frames(60);
    return { left, kills, dropped, m0, m1, m2, got, farShop, near, open, on, made: !!made, name, at2, still: V.on && !shop.open, foes: V.field.phase };
  });
  assert.equal(a.left, 0); assert.equal(a.kills, 2); assert.ok(Object.values<number>(a.got).reduce((x, y) => x + y) >= 2, JSON.stringify(a.got)); for (const k of Object.keys(a.got)) assert.equal(a.m1[k], a.m0[k] + a.got[k], k);
  assert.equal(a.farShop, ''); assert.equal(a.near, 'on'); assert.ok(a.open && a.on && a.still, '공방 뒤에도 들판'); assert.equal(a.name, 'erupt 들불'); assert.ok(Math.hypot(a.at2[0] - 10.5, a.at2[1] - 15) < 1, a.at2.join());
  await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); const b = await p.evaluate(() => ({ m: { ...shopSave().mats }, has: shopSave().spells.some(s => s.name === '들불') })); assert.deepEqual(b.m, a.m2); assert.ok(b.has);
});

test('쓰러지면 마을에서 다시 일어나고 주운 것은 남는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { gain({ stone: 2 }); const had = { ...shopSave().mats }, f = only('horn', 1); at(f.x + 6, f.z); let hits = 0; for (let i = 0; i < 60 * 90 && V.field.phase === 'play'; i++) { const h = V.field.hp; aim(f); __frame(); if (V.field.hp < h) hits++; } const ph = V.field.phase; for (let i = 0; i < 60 * 5 && V.field.phase === 'down'; i++) __frame(); __T.frames(5); return { ph, hits, now: V.field.phase, hp: V.field.hp, village: V.field.inVillage, had, mats: { ...shopSave().mats }, got: loot.stone, act: f.act }; });
  assert.equal(r.ph, 'down'); assert.ok(r.hits >= 4, '맞은 횟수 ' + r.hits); assert.deepEqual([r.now, r.hp, r.village], ['play', 100, true]); assert.deepEqual(r.mats, r.had); assert.equal(r.got, 2);
});

test('우두머리: 예고하고, 선돌 뒤로 피하면 들이받고 어질어질하며, 잡으면 마을 재료 셋, 이빨, 거인이끼를 준다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('giant', 1), moves = new Set(), S = F.STONES; at(f.x, f.z - 15); let stun = 0, i = 0;
    for (; i < 60 * 50 && !stun; i++) { tank(); player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); __frame(); if (f.act === 'windup') moves.add(f.move); if (f.act === 'stun') stun = f.stun; if (f.act === 'chase' || f.act === 'windup' && f.t < 0.05) { const s = S.slice().sort((a, b) => Math.abs(Math.hypot(a.x - f.x, a.z - f.z) - 15) - Math.abs(Math.hypot(b.x - f.x, b.z - f.z) - 15))[0], d = Math.hypot(s.x - f.x, s.z - f.z); at(s.x + (s.x - f.x) / d * 2.4, s.z + (s.z - f.z) / d * 2.4); } }
    const weak = V.weak(f), hurt = f.max - f.hp; at(f.x + 2, f.z + 5); __T.frames(3); for (i = 0; i < 60 * 30 && !moves.has('slam'); i++) { tank(); at(f.x + Math.sin(f.face) * 5, f.z + Math.cos(f.face) * 5); __frame(); if (f.act === 'windup') moves.add(f.move); }
    f.hp = 1; at(f.x + 7, f.z); for (i = 0; i < 60 * 6 && run.foes.length; i++) { tank(); aim(f); if (i % 50 === 0) shoot(0); __frame(); } const drops = new Set(V.field.drops.map(d => d.cat)); return { moves: [...moves].sort(), stun, weak, hurt, dead: !run.foes.length, drops: [...drops].sort(), boss: V.field.stats.boss };
  });
  assert.deepEqual(r.moves, ['charge', 'slam', 'throw']); assert.ok(r.stun >= 4, '어질어질 ' + r.stun); assert.ok(r.weak > 1); assert.ok(r.hurt >= 60); assert.ok(r.dead); assert.deepEqual(r.drops, ['moss', 'stone', 'tile', 'tooth', 'wood']); /* 거인이끼(B3)까지 */ assert.equal(r.boss, 1);
});

test('명중·빗나감·처치가 다르게 보이고, 마력은 천천히 차다가 잡으면 돌아온다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('horn', 1), mark = () => document.getElementById('field-mark').className, o: any = {}; at(f.x + 8, f.z + 8); for (let i = 0; i < 400 && f.act !== 'chase'; i++) { if (f.act === 'idle') f.face = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); /* 등을 돌리고 있으면 못 알아챈다 */ tank(); aim(f); __frame(); }
    const wait = (want) => { for (let i = 0; i < 150; i++) { tank(); __frame(); if (mark() === want) return true; } return mark(); };
    aim(f); player.yaw += 0.8; __T.look(); shoot(0); o.miss = wait('miss'); o.word = !!document.querySelector('#pops .miss'); aim(f); shoot(0); o.hit = wait('hit'); o.burn = f.burn > 0; f.hp = 1; f.burn = 0; for (let i = 0; i < 60 && f.act === 'dash'; i++) __frame(); aim(f); charging = false; charge = 0; craftRest = 0; mana = 50; pickCraft(0); release(1); o.kill = wait('kill'); o.mana = mana;
    mana = 0; V.field.calm = 0; __T.frames(60); o.fight = mana; return o;
  });
  assert.deepEqual([r.miss, r.word, r.hit, r.burn, r.kill], [true, true, true, true, true], JSON.stringify(r)); assert.ok(r.mana > 44, '돌려받은 마력 ' + r.mana); assert.ok(r.fight > 3 && r.fight < 5, '1초에 ' + r.fight);
});

test('다른 모드에 다녀와도 그대로: 마을 조각·빛·장면·저장이 같고, 던전과 침략의 마력은 그대로 초당 12', {}, async (p) => {
  const r = await p.evaluate(() => {
    canvas.requestPointerLock = () => {}; const snap = () => JSON.stringify({ n: pieces.length, p: pieces.map(p => [p.idx, p.struct, p.state, ...p.pos.toArray().map(v => +v.toFixed(4))]), kids: scene.children.map(o => o.type + (o.geometry ? o.geometry.type : '') + o.visible), sun: [sun.intensity, sun.color.getHex(), ...sun.position.toArray()], hemi: hemi.intensity, bg: scene.background.getHex(), fog: [scene.fog.near, scene.fog.far, scene.fog.color.getHex()], walk: physEngine.walk(0, 0, -9, 0, 0, -9, 0.35, 1.8, 0.4), wand: wand.children.map(o => o.visible), cls: document.body.className });
    openShop(); saveShop(); __T.frames(5); const a = snap(), save = localStorage.getItem('surima-modes:workshop:v1'), outs = [];
    for (let k = 0; k < 3; k++) { enterField(); locked = playing = true; __T.frames(30); player.pos.set([13, -40, 8][k], 1.7, [96, 150, 255][k]); __T.frames(90); if (k === 1) { enterDungeon(); locked = playing = true; __T.frames(20); DungeonView.skip(); __T.frames(60); } openShop(); __T.frames(5); outs.push(snap() === a); }
    const b = snap(), A = JSON.parse(a), Z = JSON.parse(b), diff = Object.keys(A).filter(k => JSON.stringify(A[k]) !== JSON.stringify(Z[k])).map(k => k + ' ' + JSON.stringify(A[k]).slice(0, 160) + ' → ' + JSON.stringify(Z[k]).slice(0, 160)), kept = save === localStorage.getItem('surima-modes:workshop:v1');
    const fill = () => { mana = 0; __T.frames(60); return +mana.toFixed(1); }; enterDungeon(); locked = playing = true; __T.frames(20); DungeonView.skip(); __T.frames(5); const den = fill(); startInvasion(3, 'workshop'); playing = locked = true; __T.frames(5); const inv = fill(); return { outs, diff, kept, den, inv, on: FieldView.on, cls: document.body.classList.contains('field') };
  });
  assert.deepEqual(r.diff, []); assert.deepEqual(r.outs, [true, true, true]); assert.ok(r.kept, '공방 저장이 바뀜'); assert.ok(Math.abs(r.den - 12) < 0.5 && Math.abs(r.inv - 12) < 0.5, r.den + ' / ' + r.inv); assert.ok(!r.on && !r.cls);
});

test('일시정지에서 처음 화면으로 나가 자유 모드로 가고, 다시 필드로 들어온다', {}, async (p) => {
  await enter(p); const st = () => p.evaluate(() => ({ menu: !startOverlay.classList.contains('hidden'), pause: !pauseOverlay.classList.contains('hidden'), on: FieldView.on, quit: getComputedStyle(document.getElementById('quit-btn')).display !== 'none' }));
  await p.evaluate(() => { at(8, 245); __T.frames(30); locked = playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden'); }); assert.deepEqual(await st(), { menu: false, pause: true, on: true, quit: true });
  await p.click('#quit-btn'); assert.deepEqual(await st(), { menu: true, pause: false, on: false, quit: false }); await p.evaluate(() => { canvas.requestPointerLock = () => Promise.reject(Error('거절')); }); await p.click('#sr-pick'); await p.click('#start-btn'); await p.waitForTimeout(50);
  const f = await p.evaluate(() => { __T.frames(10); return { rule: rule.waves || rule.room || false, n: pieces.length, playing, at: player.pos.toArray().map(Math.round) }; }); assert.deepEqual(f, { rule: false, n: 441, playing: true, at: [0, 2, 17] });
  await p.evaluate(() => enterField()); await p.waitForTimeout(50); assert.deepEqual(await st(), { menu: false, pause: false, on: true, quit: true });
});

/* --- 마우스 고정이 거절될 때 (PC) --- */
for (const [name, how] of [['약속이 거절됨', 'reject'], ['오류 신호만 옴', 'event'], ['바로 예외', 'throw'], ['기능이 없음', 'none']]) test('마우스 고정 거절 · ' + name + ': 자유 모드와 필드에 들어가고, Esc로 멈추고, 다시 누르면 고정된다', {}, async (p) => {
  await p.evaluate((how) => { window.tries = 0; const no = () => new DOMException('거절', 'NotAllowedError'); canvas.requestPointerLock = how === 'none' ? undefined : () => { window.tries++; if (how === 'throw') throw no(); setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 5); return how === 'reject' ? Promise.reject(no()) : undefined; }; }, how);
  const look = () => p.evaluate(() => { __frame(); return { menu: !startOverlay.classList.contains('hidden'), pause: !pauseOverlay.classList.contains('hidden'), playing, locked }; });
  await p.click('#sr-pick'); await p.click('#start-btn'); /* 자유 모드는 모드 프리뷰의 메뉴 안에 있다 */ await p.waitForTimeout(60); assert.deepEqual(await look(), { menu: false, pause: false, playing: true, locked: false });
  await p.keyboard.press('Escape'); await p.waitForTimeout(30); assert.deepEqual(await look(), { menu: false, pause: true, playing: false, locked: false });
  // 다시 시작하는지 본다. CI에서 한 번, 60 ms 뒤에 시작되어 있지 않았다(까닭 모름). 늦으면 그때의 상태를 남기고, 5초 안에 시작하지 않으면 실패다
  await p.evaluate(() => { const w = window as any, t = Date.now(); w.trace = []; for (const [on, k] of [[window, 'blur'], [window, 'focus'], [document, 'visibilitychange'], [document, 'pointerlockerror'], [document, 'pointerlockchange'], [document, 'keydown'], [document, 'click']] as [EventTarget, string][]) on.addEventListener(k, () => w.trace.push([k, Date.now() - t, playing]), true); });
  await p.click('#resume-btn'); await p.waitForTimeout(60); const back = await look();
  if (!back.playing) { const why = () => p.evaluate(() => JSON.stringify({ trace: (window as any).trace, focus: document.hasFocus(), busy: Journey.busy, tries: (window as any).tries })), at = await why(), late = await p.waitForFunction(() => playing, null, { polling: 50, timeout: 5000 }).then(() => true, () => false); console.log('      계속하기를 눌렀는데 바로 시작되지 않음: ' + JSON.stringify(back) + ' ' + at + ' → ' + (late ? '늦게 시작됨 ' : '5초 뒤에도 그대로 ') + await why()); assert.ok(late, '계속하기를 눌러도 시작되지 않는다'); }
  await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady);
  await p.evaluate(() => { canvas.requestPointerLock = () => Promise.reject(new DOMException('거절', 'NotAllowedError')); }); await p.click('#field-btn'); await p.waitForTimeout(60); const s = await look(); assert.deepEqual(s, { menu: false, pause: false, playing: true, locked: false });
  const t = await p.evaluate(() => { const y = player.yaw, x = player.pos.x, z = player.pos.z; document.dispatchEvent(new MouseEvent('mousemove', { movementX: 120, movementY: 0, clientX: 400, clientY: 180, bubbles: true })); const turned = player.yaw !== y; keys.KeyW = true; for (let i = 0; i < 30; i++) __frame(); keys.KeyW = false; return { turned, moved: Math.hypot(player.pos.z - z, player.pos.x - x) > 0.5, on: FieldView.on }; }); assert.deepEqual(t, { turned: true, moved: true, on: true });
  const again = await p.evaluate(() => { let n = 0; delete canvas.requestPointerLock; const real = canvas.requestPointerLock; canvas.requestPointerLock = function () { n++; Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => canvas }); document.dispatchEvent(new Event('pointerlockchange')); }; for (let i = 0; i < 120; i++) __frame(); canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, clientX: 300, clientY: 150 })); return { n, locked, playing }; }); assert.deepEqual(again, { n: 1, locked: true, playing: true });
});

test('앞이 막혔다는 ×: 막힌 곳이 가까워도 주인공의 몸과 조준점에 겹치지 않는다. 멀면 막힌 자리에 그대로 뜬다', { vp: { width: 412, height: 815 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const out: any[] = [], v = new THREE.Vector3(), px = (x, y, z) => { v.set(x, y, z).project(camera); return [v.x * 0.5 * innerWidth, -v.y * 0.5 * innerHeight]; }; for (const f of [...run.foes]) V.dropFoe(f.id); run.foes = []; 
    for (const [x, z, yaw, pitch] of [[10, 95, Math.PI, -0.1], [10, 95, Math.PI, 0.1], [10, 95, 2.6, -0.2], [10, 95, 3.4, 0]]) { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = pitch; __T.frames(90); const e = document.getElementById('field-stop')!; if (!e.classList.contains('on')) continue; const [mx, my] = e.style.transform.match(/-?[\d.]+/g)!.map(Number); camera.updateMatrixWorld(); const h = HeroView.root, feet = px(h.x, h.y, h.z), hat = px(h.x, h.y + 2.1, h.z), half = Math.abs(feet[1] - hat[1]) * 0.27; out.push([mx, my, mx > feet[0] - half - 8 && mx < feet[0] + half + 8 && my > hat[1] - 8 && my < feet[1] + 8, Math.hypot(mx, my)].map(q => typeof q === 'number' ? +q.toFixed(1) : q)); } return out;
  }); console.log('      ' + JSON.stringify(r)); assert.ok(r.length >= 3, '막히지 않음'); for (const q of r) { assert.equal(q[2], false, '주인공과 겹침 ' + q); assert.ok(q[3] >= 22, '조준점과 겹침 ' + q); }
});
test('폰: 시작 화면에서 눌러 들어가고, 마법 단추로 싸워 잡고, 그리기 호출이 120 이하', { vp: { width: 412, height: 915 }, touch: true, gfx: PHONE }, async (p) => {
  await p.tap('#field-btn'); await p.waitForTimeout(80); await p.evaluate(() => { window.V = FieldView; window.F = FieldRules; __T.frames(5); }); assert.ok(await p.evaluate(() => V.on && playing && startOverlay.classList.contains('hidden')));
  const f = await p.evaluate(() => { let k = 0; run.foes = run.foes.filter(f => f.kind === 'fox' && k++ < 1 || (V.dropFoe(f.id), false)); const f = run.foes[0]; player.pos.set(f.x + 7, 1.7, f.z); f.hp = 20; __T.frames(2); __T.aim(f.x, 0.6, f.z); return true; }); assert.ok(f);
  const b = await p.evaluate(() => { const e = craftBar.children[0] as HTMLElement, r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e || e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))]; }); assert.ok(b[2], '마법 단추가 가려짐');
  const cdp = await p.context().newCDPSession(p); let dead = false;
  for (let n = 0; n < 8 && !dead; n++) { await p.evaluate(() => { const f = run.foes[0]; if (f) __T.aim(f.x, 0.6, f.z); }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b[0], y: b[1] }] }); await p.evaluate(() => { for (let i = 0; i < 30; i++) { V.field.hp = 100; const f = run.foes[0]; if (f) __T.aim(f.x, 0.6, f.z); __frame(); } }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); dead = await p.evaluate(() => { for (let i = 0; i < 40; i++) { V.field.hp = 100; __frame(); } return !run.foes.length; }); }
  assert.ok(dead, '단추로 잡지 못함');
  const calls = await p.evaluate(() => { const o = []; for (const [x, z, yaw] of [[1.2, 33, Math.PI], [4, 56, Math.PI], [13, 100, 0], [-20, 128, 2.4], [8, 245, Math.PI], [4, 40, 0.1]]) { player.pos.set(x, 1.7, z); player.yaw = yaw; __T.frames(10); __draw(); o.push(renderer.info.render.calls); } return o; }); assert.ok(Math.max(...calls) <= 120, '그리기 호출 ' + calls);
});

for (const [name, vp] of [['세로 360×740', { width: 360, height: 740 }], ['세로 412×915', { width: 412, height: 915 }], ['가로 740×360', { width: 740, height: 360 }], ['가로 915×412', { width: 915, height: 412 }]]) test('폰 배치 ' + name + ': 버튼 44px 이상, 겹치지 않고 화면 안이며 글자가 읽힌다', { vp, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); await p.evaluate(() => { at(10.5, 15); __T.frames(5); __draw(); }); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const vis = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && b.width > 0; }, box = (e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.innerText.replace(/\n/g, ' '), x: b.x, y: b.y, w: b.width, h: b.height }; }, over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const btn = [...document.querySelectorAll('.tc-btn, .cslot, #joystick')].filter(vis).map(box), plates = ['den-stat', 'den-room', 'field-goods', 'field-act'].map(i => box(document.getElementById(i))), hit = [], small = [], out = [];
    for (const [i, a] of [...btn, ...plates].entries()) { if (i < btn.length && Math.min(a.w, a.h) < 44) small.push(a); if (a.x < 0 || a.y < 0 || a.x + a.w > innerWidth || a.y + a.h > innerHeight) out.push(a); }
    for (const [i, a] of btn.entries()) { for (const b of btn.slice(i + 1)) if (Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) < (a.w + b.w) / 2 - 1) hit.push([a.id, b.id]); for (const b of plates) if (over(a, b)) hit.push([a.id, b.id]); } for (const [i, a] of plates.entries()) for (const b of plates.slice(i + 1)) if (over(a, b)) hit.push([a.id, b.id]);
    const tiny = [...document.querySelectorAll('#den em, #den-room, #field-goods span, #field-act, .cslot .nm, .tc-btn')].filter(vis).filter(e => parseFloat(getComputedStyle(e).fontSize) < 10.9).map(e => e.id || e.className); return { n: btn.map(b => b.id), act: plates[3].w > 0, hit, small, out, tiny, wide: document.documentElement.scrollWidth > innerWidth };
  });
  assert.ok(r.act, '공방 단추가 안 보임'); assert.ok(r.n.length >= 9, r.n.join()); assert.deepEqual([r.hit, r.small, r.out, r.tiny, r.wide], [[], [], [], [], false]);
});

test('?fps 표시가 필드에서도 나온다', { vp: { width: 412, height: 816 }, touch: true, gfx: PHONE, query: '?fps' }, async (p) => {
  await enter(p); const t = await p.evaluate(() => { for (let i = 0; i < 60; i++) __draw(); return document.getElementById('den-fps').textContent; }); assert.ok(/fps/.test(t) && /물리/.test(t) && /늦음/.test(t), t); /* 폰에서는 줄인 표시 */
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url + (o.query || ''), o); await f(p); const e = await p.evaluate(() => document.getElementById('error-box').textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
