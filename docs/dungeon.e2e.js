'use strict';
/* 던전 첫 방을 실제 게임 페이지에서 확인한다: node docs/dungeon.e2e.js [이름 일부]
 * 화면은 그리지 않고 진행만 돌린다 (배치 확인만 실제 크기로 그린다). 속도는 재지 않는다. */
const assert = require('node:assert'), B = require('./invasion.bot.js'), only = process.argv[2] || '';
const PHONE = { v: 1, preset: 'custom', shadows: false, particles: 0.7, resolution: 1, fpsCap: 60 };
const tests = [], test = (name, opt, f) => tests.push([name, opt, f]);

// 방에 들어가 연출을 건너뛰고 싸움을 연다
const enter = (p, intro) => p.evaluate((intro) => {
  canvas.requestPointerLock = () => {}; __seed(11); enterDungeon(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.R = DungeonRules; window.V = DungeonView; if (intro) return;
  __T.frames(20); V.skip(); __T.frames(3); if (V.room.phase !== 'fight') throw Error('싸움이 열리지 않음: ' + V.room.phase);
  // 가까운 적에게 끝까지 차지해 쏜다
  window.bot = (() => { let rest = 0; return (move) => {
    rest -= 1 / 60; const f = run.foes.filter(f => !f.dead).sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0]; __T.walk(0, 0); if (!f) { charging = false; charge = 0; return; }
    const d = Math.hypot(f.x - player.pos.x, f.z - player.pos.z); __T.aim(f.x, f.y + 0.5, f.z); if (move && d < 2.2) { __T.walk(player.pos.x - f.x, player.pos.z - f.z); if (f.act === 'windup') pressReset(); }
    if (rest > 0) return; if (!charging) { charging = true; charge = 0; return; } if (charge < 0.5) return; __T.look(); charging = false; release(charge); charge = 0; rest = 0.25;
  }; })();
}, intro);

test('입장 연출: 순서대로 켜지고, 움직이면 건너뛰며, 두 번째부터는 1초', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const at = {}; let t = 0; const F = 1 / 60;
    while (V.intro && t < 10) { __frame(); t += F; for (const [k, v] of [['불', V.lights()[0] > 0.9], ['먼 불', V.lights()[2] > 0.9], ['달', V.lights()[4] > 0.9], ['제목', document.getElementById('den-title').classList.contains('on')]]) if (v && !at[k]) at[k] = +t.toFixed(2); }
    const full = t, hidden = document.body.classList.contains('den-intro'); __T.frames(5); const ph = V.room.phase;
    leaveInvasion(); enterDungeon(); playing = locked = true; let s = 0; while (V.intro && s < 10) { __frame(); s += F; }
    return { at, full, hidden, ph, s };
  });
  assert.ok(r.at['불'] < r.at['먼 불'] && r.at['먼 불'] < r.at['달'] && r.at['달'] <= r.at['제목'] + 0.2, JSON.stringify(r.at)); assert.ok(r.full > 4 && r.full < 5.2, '연출 ' + r.full); assert.ok(!r.hidden && r.ph === 'fight'); assert.ok(r.s <= 1.3, '두 번째 ' + r.s);
});

test('벽: 30·60fps 걸음으로 어디서 어디로 가도 뚫지 않고, 갇히는 자리가 없다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const { ROOM: M, BODY: H } = R, solid = R.solids(), inside = (x, y, z) => solid.some(b => x > b[0] + 0.02 && x < b[3] - 0.02 && y + H.h > b[1] + 0.02 && y < b[4] - 0.02 && z > b[2] + 0.02 && z < b[5] - 0.02), bad = [], stuck = []; let n = 0;
    for (const dt of [1 / 30, 1 / 60]) for (const v of [5.4, 14]) for (let x = -7; x <= 7; x += 0.7) for (let z = -17.4; z <= 15.5; z += 0.7) {
      const s = physEngine.walk(x, 3, z, 0, -3, 0, H.r, H.h, H.step), y0 = s[1]; if (Math.hypot(s[0] - x, s[2] - z) > 0.01 || inside(x, y0, z) || y0 > 1) continue; // 걸어 다닐 수 있는 자리만
      let free = 0; n++;
      for (let a = 0; a < 8; a++) {
        const dx = Math.sin(a * Math.PI / 4) * v * dt, dz = Math.cos(a * Math.PI / 4) * v * dt; let o = [x, y0, z];
        for (let k = 0; k < 0.6 / dt; k++) { o = physEngine.walk(o[0], o[1], o[2], dx, 0, dz, H.r, H.h, H.step); if (o[1] - o[3] > 0) o[1] = Math.max(o[3], o[1] - 5 * dt); if (Math.abs(o[0]) > M.x - H.r + 0.01 || o[2] < M.z0 + H.r - 0.01 || o[2] > M.z1 - H.r + 0.01 || inside(o[0], o[1], o[2])) { bad.push([x, z, a, dt, v]); break; } }
        if (Math.hypot(o[0] - x, o[2] - z) > 1) free++;
      }
      if (!free) stuck.push([x, z]);
    }
    return { n, bad: bad.slice(0, 5), stuck: stuck.slice(0, 5) };
  });
  assert.ok(r.n > 2000, '살핀 자리 ' + r.n); assert.deepEqual(r.bad, []); assert.deepEqual(r.stuck, []);
});

test('마구 걷고 뛰고 구르며 쏴도 방 안이고, 떼도 벽을 뚫지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const M = R.ROOM, out = []; let low = 9, dir = 0, rolls = 0;
    for (let i = 0; i < 60 * 45; i++) {
      V.room.hurtRest = 9; mana = 100; if (i % 25 === 0) dir = Math.random() * 6.28; __T.walk(Math.sin(dir), Math.cos(dir)); if (i % 70 === 0) touchJump = true; if (i % 53 === 0) { player.yaw = Math.random() * 6; pressReset(); }
      if (i % 90 === 0) { charging = false; __T.look(); craftRest = 0; pickCraft(i / 90 % 4); release(1); charge = 0; }
      __frame(); touchJump = false; low = Math.min(low, player.pos.y - 1.7);
      const all = [['나', player.pos.x, player.pos.y - 1.7, player.pos.z, 0.34], ...run.foes.map(f => ['떼', f.x, f.y, f.z, 0.36])]; for (const [w, x, y, z, r] of all) if (!(Math.abs(x) <= M.x - r + 0.02 && z >= M.z0 + r - 0.02 && z <= M.z1 - r + 0.02 && y > -0.05 && y < M.h)) out.push([w, i, x, y, z]);
      if (V.room.phase !== 'fight') break;
    }
    return { out: out.slice(0, 4), low, rolls: V.room.stats.rolls, bad: pieces.filter(p => !(Math.abs(p.pos.x) < 9 && p.pos.z > -20 && p.pos.z < 18 && p.pos.y < 13 && p.pos.y > -1) && !p.den?.hide).map(p => [p.den && p.den.kind, p.pos.x, p.pos.y, p.pos.z]) };
  });
  assert.deepEqual(r.out, []); assert.deepEqual(r.bad, [], '벽 밖으로 나간 조각'); assert.ok(r.low > -0.05); assert.ok(r.rolls > 0);
});

test('처음부터 끝까지: 떼 여덟 → 촉매 → 결과 → 공방, 주운 것이 남는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const mats = () => shopSave().mats, before = JSON.stringify(mats()), t0 = V.room.phase; let i = 0; for (; i < 60 * 150 && V.room.phase !== 'clear'; i++) { if (V.room.phase === 'out') break; V.room.hp = Math.max(V.room.hp, 60); mana = 100; bot(true); __frame(); }
    const k = run.stats.kills, ph = V.room.phase, at = [i, V.room.pack, ...run.foes.map(f => [f.x, f.y, f.z, f.hp, f.act]), player.pos.toArray()]; charging = false; charge = 0; // 제단까지 걸어간다
    for (let j = 0; j < 60 * 20 && V.room.phase === 'clear'; j++) { __T.aim(0, 2, -7); const x = player.pos.x, z = player.pos.z; Math.abs(x) > 1 && z > 0 ? __T.walk(-x, -1) : __T.walk(-x, -7 - z); __frame(); }
    const done = V.room.phase; __T.walk(0, 0); __T.frames(60 * 3); const end = document.getElementById('den-end'), text = end.innerText, shown = end.classList.contains('on'); const got = { ...loot }; (end.querySelector('[data-go=shop]') || { click() {} }).click();
    return { at, me: player.pos.toArray(), sec: i / 60, k, ph, done, shown, text, got, before: JSON.parse(before), after: { ...mats() }, shop: document.body.classList.contains('shop') || !document.getElementById('shop').classList.contains('hidden'), on: V.on, saved: localStorage.getItem('wizard-sandbox:workshop:v1') };
  });
  assert.equal(r.ph, 'clear', '방이 끝나지 않음 ' + JSON.stringify(r.at)); assert.equal(r.k, 8); assert.equal(r.done, 'done', '제단에 못 닿음 ' + r.me); assert.ok(r.shown && /방을 넘었다/.test(r.text) && /8 \/ 8/.test(r.text), r.text);
  assert.ok(r.got.stone >= 2 && r.got.tooth >= 1); for (const k of Object.keys(r.got)) assert.equal(r.after[k], r.before[k] + r.got[k], k); assert.ok(r.shop); assert.ok(r.saved);
});

test('세 번 쓰러지면 공방으로: 두 번은 시작 자리에서 다시, 주운 것은 남는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const log = []; gain({ stone: 1 }); const had = shopSave().mats.stone; player.pos.x = 3; let bites = 0;
    for (let k = 0; k < 3; k++) { const h = V.room.hp; for (let i = 0; i < 60 * 40 && V.room.phase === 'fight'; i++) { const was = V.room.hp; __frame(); if (V.room.hp < was) bites++; } log.push(V.room.phase, V.room.revives); for (let i = 0; i < 60 * 3 && V.room.phase === 'down'; i++) __frame(); log.push(V.room.phase, V.room.hp, +Math.hypot(player.pos.x, player.pos.z - 13.2).toFixed(1)); }
    __T.frames(150); const t = document.getElementById('den-end').innerText; return { log, t, bites, had, now: shopSave().mats.stone, busy: V.busy() };
  });
  assert.deepEqual(r.log.slice(0, 10), ['down', 1, 'fight', 100, 0, 'down', 0, 'fight', 100, 0]); assert.equal(r.log[10], 'out'); assert.ok(/떼에게 세 번/.test(r.t) && /솟는 마법/.test(r.t), r.t); assert.equal(r.now, r.had); assert.ok(r.bites >= 30, '물린 횟수 ' + r.bites);
});

test('푸른 금 기둥: 굴뚝 한 번에 넘어가 떼를 깔고, 움직이는 조각은 상한 안이다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const pl = WorkshopRules.compile({ ...WorkshopRules.recipe('steam', 'erupt'), path: 'stone', end: 'wood' }), near = run.foes; let most = 0, tall = 9, n = pieces.length; loadout[0] = pl; pickCraft(0); mana = 100; V.room.hurtRest = 999;
    for (const f of near) { f.x = 0.5; f.z = 4.5; } __T.aim(3.2, 0, 4.5); __T.look(); release(1); const P = pieces.filter(p => p.den && p.den.kind !== 'crate' && p.den.kind !== 'urn' && Math.abs(p.home.x - 4.4) < 0.1 && Math.abs(p.home.z - 4.5) < 0.1);
    for (let i = 0; i < 60 * 7; i++) { V.room.hurtRest = 9; for (const f of near) if (!f.dead && i > 60) { f.x = -1 + near.indexOf(f) * 0.8; f.z = 4.5; } __frame(); most = Math.max(most, pieces.filter(p => p.chunk || p.state === 'active').length); }
    return { n, most, fell: P.filter(p => p.pos.y < 2.5).length, P: P.length, crushed: run.stats.crushed || 0, out: P.filter(p => Math.abs(p.pos.x) > 7.5).length, others: pieces.filter(p => p.struct >= 1000 && p.home.y > 6 && p.pos.y < 5).length };
  });
  assert.equal(r.P, 9); assert.ok(r.fell >= 8, '내려앉은 토막 ' + r.fell); assert.ok(r.crushed >= 1, '깔린 떼 ' + r.crushed); assert.ok(r.most <= DungeonMax(), '움직인 조각 ' + r.most); assert.equal(r.out, 0); assert.ok(r.others <= 3, '다른 기둥도 무너짐 ' + r.others);
});
const DungeonMax = () => require('../dungeon-rules.js').MAX_FALLING;

test('떼는 어디에 세워도, 기둥이 무너져 길을 막아도 찾아온다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const far = []; let climbed = 0;
    for (const broken of [false, true]) {
      if (broken) { for (const p of pieces) if (p.den && p.den.floor < 3 && p.den.pillar >= 0 && [2, 5].includes(p.den.pillar)) { const at = p.home.clone(); explode(at, 1, 14, { struct: 400, up: 0.3 }); } for (let i = 0; i < 420; i++) { V.room.hurtRest = 9; __frame(); } }
      for (const [mx, mz] of [[0, 13.2], [-6.6, -8], [6.4, 1]]) for (const spots of [[[-6.4, -14], [6.4, -9], [3.9, -2.35], [-3.9, -2.35]], [[-6.9, 4.5], [6.9, 4.5], [0, -9.4], [6.9, 15]]]) {
        while (run.foes.length < 4) run.place('den', 0, 5); player.pos.set(mx, 1.7, mz); run.foes.slice(0, 4).forEach((f, i) => { [f.x, f.z] = spots[i]; f.y = 0; f.hp = 40; f.act = 'walk'; f.goal = null; }); const best = run.foes.map(() => 99);
        for (let i = 0; i < 60 * 14; i++) { V.room.hurtRest = 9; __T.walk(0, 0); __frame(); run.foes.forEach((f, k) => { best[k] = Math.min(best[k], Math.hypot(f.x - player.pos.x, f.z - player.pos.z)); if (f.y > 0.6 && f.act === 'walk') climbed++; }); if (best.slice(0, 4).every(d => d < 4)) break; }
        best.slice(0, 4).forEach((d, k) => { if (d >= 4) far.push([broken, mx, mz, spots[k], d, run.foes[k].x, run.foes[k].z].join(' ')); });
      }
    }
    return { far, climbed };
  });
  assert.deepEqual(r.far, []);
});

test('가르기: 기둥을 자르면 위가 미끄러져 내린다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { V.room.hurtRest = 999; run.gauge = 1; player.pos.set(-1.5, 1.7, 4.5); __T.aim(-4.4, 2.4, 4.5); const before = pieces.length, ok = __T.slash(1); let cut = 0, low = 0; for (let i = 0; i < 300; i++) { V.room.hurtRest = 9; __frame(); cut = Math.max(cut, chunks.length); } low = pieces.filter(p => (p.home.x + 4.4) ** 2 < 0.6 && (p.home.z - 4.5) ** 2 < 0.6 && p.home.y - p.pos.y > 0.5).length; return { ok, cut, low, err: document.getElementById('error-box').textContent, more: pieces.length - before }; });
  assert.ok(r.ok, '가르기가 시작되지 않음'); assert.equal(r.err, ''); assert.ok(r.low > 0, '내려온 토막 ' + JSON.stringify(r));
});

test('상자와 항아리는 깨져 파편이 되고, 위에 얹힌 상자도 떨어진다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { V.room.hurtRest = 999; const c = pieces.filter(p => p.den && p.den.kind === 'crate' && p.home.z > 7), top = c.find(p => p.home.y > 1), n = c.length; player.pos.set(2, 1.7, 8.6); __T.aim(6.35, 0.4, 8.6); __T.look(); pickCraft(0); mana = 100; release(1); for (let i = 0; i < 240; i++) { V.room.hurtRest = 9; __frame(); } return { n, gone: c.filter(p => p.den.hide).length, top: top.den.hide || top.pos.y < 0.6, deep: c.filter(p => p.den.hide && p.pos.y > -30).length }; });
  assert.ok(r.gone >= 1, JSON.stringify(r)); assert.ok(r.top, '위 상자가 떠 있음'); assert.equal(r.deep, 0, '치운 상자가 되돌아옴');
});

test('나가면 마을이 그대로: 조각·빛·장면 순서·침략 모드·저장이 같다', {}, async (p) => {
  const r = await p.evaluate(() => {
    canvas.requestPointerLock = () => {}; const snap = () => JSON.stringify({ n: pieces.length, p: pieces.map(p => [p.idx, p.struct, p.state, ...p.pos.toArray().map(v => +v.toFixed(4))]), kids: scene.children.map(o => o.type + (o.geometry ? o.geometry.type : '') + o.visible), sun: sun.intensity, hemi: hemi.intensity, bg: scene.background.getHex(), fog: [scene.fog.near, scene.fog.far, scene.fog.color.getHex()], walk: physEngine.walk(0, 0, -9, 0, 0, -9, 0.35, 1.8, 0.4), wand: wand.children.map(o => o.visible), cls: document.body.className });
    openShop(); saveShop(); __T.frames(5); const a = snap(), save = localStorage.getItem('wizard-sandbox:workshop:v1'); const outs = [];
    for (let k = 0; k < 3; k++) { enterDungeon(); locked = playing = true; __T.frames(30); DungeonView.skip(); __T.frames(200); openShop(); __T.frames(5); outs.push(snap() === a); }
    const b = snap(), A = JSON.parse(a), Z = JSON.parse(b), diff = Object.keys(A).filter(k => JSON.stringify(A[k]) !== JSON.stringify(Z[k])).map(k => k + ' ' + JSON.stringify(A[k]).slice(0, 160) + ' → ' + JSON.stringify(Z[k]).slice(0, 160)); startInvasion(3); playing = locked = true; __T.frames(60); return { outs, diff, save: save === localStorage.getItem('wizard-sandbox:workshop:v1'), rule: rule.waves, n: pieces.length, on: DungeonView.on, plate: getComputedStyle(document.getElementById('den')).display };
  });
  assert.deepEqual(r.diff, []); assert.deepEqual(r.outs, [true, true, true]); assert.ok(r.save, '공방 저장이 바뀜'); assert.ok(r.rule && !r.on && r.plate === 'none');
});

test('연출 끄기: 흔들림과 멈춤이 사라지고, 다시 열어도 남는다', {}, async (p) => {
  const shakeOf = () => p.evaluate(() => { let s = 0, h = 0; V.room.hurtRest = 999; mana = 100; craftRest = 0; pickCraft(0); shake = 0; const f = run.foes[0]; __T.aim(f.x, 0.5, f.z); __T.look(); release(1); for (let i = 0; i < 90; i++) { V.room.hurtRest = 9; __frame(); s = Math.max(s, shake); if (V.time(1, 0) === 0) h++; } return { s, h }; });
  await enter(p); const on = await shakeOf(); assert.ok(on.s > 0.15 && on.h > 0, '켬 ' + JSON.stringify(on));
  await p.evaluate(() => { Settings.set('eyes.shake', false); Settings.set('eyes.freeze', false); Settings.set('eyes.flash', true); }); const off = await shakeOf(); assert.ok(off.s < 0.02 && off.h === 0, '끔 ' + JSON.stringify(off));
  await p.reload(); await B.wait(p, () => typeof physReady !== 'undefined' && physReady); assert.deepEqual(await p.evaluate(() => ({ ...DungeonView.feel })), { shake: false, flash: false, freeze: false, buzz: false });
});

for (const [name, vp] of [['세로 360×740', { width: 360, height: 740 }], ['세로 412×816', { width: 412, height: 816 }], ['가로 816×412', { width: 816, height: 412 }]]) test('폰 배치 ' + name + ': 버튼 44px 이상, 겹치지 않고 화면 안이며 글자가 읽힌다', { vp, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); await p.evaluate(() => __draw()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const vis = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && b.width > 0; }, box = (e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.innerText.replace(/\n/g, ' '), x: b.x, y: b.y, w: b.width, h: b.height }; };
    const btn = [...document.querySelectorAll('.tc-btn, .cslot, #joystick')].filter(vis).map(box), plates = ['den-stat', 'den-room'].map(i => box(document.getElementById(i))), hit = [], small = [], out = [];
    for (const [i, a] of btn.entries()) { if (Math.min(a.w, a.h) < 44) small.push(a); if (a.x < 0 || a.y < 0 || a.x + a.w > innerWidth || a.y + a.h > innerHeight) out.push(a); for (const b of btn.slice(i + 1)) if (Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) < (a.w + b.w) / 2 - 1) hit.push([a.id, b.id]); for (const b of plates) if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) hit.push([a.id, b.id]); }
    const tiny = [...document.querySelectorAll('#den em, #den-room, #den-lives, .cslot .nm, .tc-btn')].filter(vis).filter(e => parseFloat(getComputedStyle(e).fontSize) < 10.9).map(e => e.id || e.className); return { n: btn.map(b => b.id), hit, small, out, tiny, wide: document.documentElement.scrollWidth > innerWidth };
  });
  assert.ok(r.n.length >= 9, r.n.join()); assert.deepEqual([r.hit, r.small, r.out, r.tiny, r.wide], [[], [], [], [], false]);
});

test('?fps 표시와 구르기 단추', { vp: { width: 412, height: 816 }, touch: true, gfx: PHONE, query: '?fps' }, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { V.room.hurtRest = 999; const z = player.pos.z; player.pos.z = 8; __T.frames(2); pressReset(); __T.frames(40); const moved = player.pos.z - 8; for (let i = 0; i < 60; i++) __draw(); return { moved, t: document.getElementById('den-fps').textContent }; });
  assert.ok(Math.abs(r.moved - 4.4) < 0.5, '구른 거리 ' + r.moved); assert.ok(/fps/.test(r.t) && /물리/.test(r.t) && /늦음/.test(r.t), r.t); /* 폰에서는 줄인 표시 */
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(only)), fails = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url + (o.query || ''), o); await f(p); const e = await p.evaluate(() => document.getElementById('error-box').textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
