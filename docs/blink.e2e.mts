/* 블링크·짧은 회피·딱 맞춘 회피를 실제 게임 페이지에서 확인한다: node docs/blink.e2e.mts [이름 일부]
 * 시간은 시험용 시계로 돈다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '';
const tests = [], test = (name, opt, f) => tests.push([name, opt, f]), PHONE = { v: 1, preset: 'low' };
const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; window.HV = HeroView; __T.frames(5);
  window.at = (x, z, yaw, pitch) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; if (pitch !== undefined) player.pitch = pitch; };
  window.onlyFoe = () => { run.foes = run.foes.filter(f => (V.dropFoe(f.id), false)); const g = V.field.boss; if (g && g.hz < 500) { g.z += 400; g.hz += 400; } }; /* 화면에서만 지운 거인이 등장 장면으로 카메라와 조작을 가져가지 않게 멀리 옮긴다 */
  window.ready = () => { V.field.dodgeRest = 0; V.field.slowRest = 0; mana = 100; };
  // 서 있는 자리가 온전한가. 막힌 것 속이면 이름을 돌려준다
  window.stuck = () => { const P = player.pos, y = P.y - 1.7; if (![P.x, P.y, P.z].every(Number.isFinite)) return '수가 아님'; if (F.edge(P.x, P.z) > 0) return '구역 밖'; if (F.slide(P.x, P.z, 0.3, y).bump) return '나무·바위 속'; if (pieces.length && physEngine.walk(P.x, y, P.z, 0, 0, 0, 0.3, 1.7, 0.45)[4]) return '조각 속'; return ''; };
  // 여덟 쪽 가운데 걸어서 나갈 수 있는 쪽의 수
  window.ways = () => { const P = player.pos, y = P.y - 1.7; let n = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, dx = Math.sin(a) * 0.6, dz = Math.cos(a) * 0.6, o = pieces.length ? physEngine.walk(P.x, y, P.z, dx, 0, dz, 0.35, 1.8, 0.45) : [P.x + dx, y, P.z + dz], s = F.slide(o[0], o[2], 0.35, y); if (Math.hypot(s.x - P.x, s.z - P.z) > 0.4) n++; } return n; };
});

for (const fps of [60, 30]) test(`무작위 10,000번 블링크: 벽을 뚫거나 갇히지 않는다 (${fps}fps)`, { gfx: PHONE }, async (p) => {
  await enter(p); const sum = { n: 0, far: 0, step: 0, over: 0, air: 0, d: 0, bad: [], least: 9 };
  for (let part = 0; part < 10; part++) {
    const r = await p.evaluate(([fps, part]) => {
      const R = F.rng(part * 77 + fps), dt = 1 / fps, T = F.TOWER, bad = [], o = { n: 0, far: 0, step: 0, over: 0, air: 0, d: 0, least: 9 }; onlyFoe(); shake = 0;
      const spots = [[T.x, T.z, T.r + 6], [F.MARKS.ruin.x, F.MARKS.ruin.z, 14], [F.MARKS.ring.x, F.MARKS.ring.z, 18], [F.TREE.x, F.TREE.z, 12], [13, 95, 9], [0, -6, 16], [2, 33, 10], [40, 150, 20], [-20, 128, 20], [1.2, 60, 12]];
      const [sx, sz, sr] = spots[part]; at(sx, sz); __T.frames(8); if (part % 2) { const q = pieces.filter(p => p.state === 'static' && p.pos.y < 3); for (let i = 0; i < 3 && q.length; i++) { const w = q[R() * q.length | 0]; physEngine.damageSphere(w.pos.x, w.pos.y, w.pos.z, 2.5, 400, 9, false); } __T.frames(150); } const want = ['ruin', 'ruin', 'ring', 'tree', 'camp', 'village', 'village', null, null, null][part]; for (let i = 0; i < 60 && want && V.awake !== want; i++) __T.frames(20); if (want && V.awake !== want) bad.push(['물건이 깨지 않음', V.awake]);
      const put = () => { for (let k = 0; k < 400; k++) { const x = sx + (R() - 0.5) * 2 * sr, z = sz + (R() - 0.5) * 2 * sr; if (F.edge(x, z) > -0.5) continue; const s = F.slide(x, z, 0.35); if (s.bump && F.slide(s.x, s.z, 0.35).bump) continue; at(s.x, s.z); if (!stuck() && ways() > 1) return true; } return false; };
      let ok = put(), idle = 0;
      while (o.n < 1000 && ok) {
        player.yaw = R() * 6.2832; const a = R() * 6.2832; joyVec.x = Math.sin(a); joyVec.y = Math.cos(a); joyVec.mag = 1; if (R() < 0.15) { joyVec.x = joyVec.y = joyVec.mag = 0; } touchJump = R() < 0.2; ready(); for (let i = R() * 5 | 0; i > 0; i--) stepPlayer(dt); touchJump = false;
        const settled = () => { let s = stuck(); for (let i = 0; s && i < 20; i++) { stepPlayer(dt); s = stuck(); } if (s) { joyVec.x = joyVec.y = joyVec.mag = 0; for (let i = 0; s && i < 60; i++) { stepPlayer(dt); s = stuck(); } } return s; }; // 내려서거나 벽을 밀며 뛰는 동안에는 잠깐 겹칠 수 있다 (걷기만 해도 그렇다). 풀리지 않으면 갇힌 것이다
        const was = settled(); if (was) { bad.push(['걷다가 ' + was, player.pos.toArray(), ways(), player.onGround, JSON.stringify(pieces.filter(p => Math.abs(p.pos.x - player.pos.x) < p.half.x + 0.4 && Math.abs(p.pos.z - player.pos.z) < p.half.z + 0.4 && p.pos.y - p.half.y < player.pos.y && p.pos.y + p.half.y > player.pos.y - 1.7).map(p => [p.state, p.pos.toArray().map(v => +v.toFixed(2)), p.half.toArray().map(v => +v.toFixed(2))]))]); ok = put(); continue; }
        ready(); const from = player.pos.clone(), air = !player.onGround, e = V.roll(); if (!e) { bad.push(['안 나감']); ok = put(); continue; }
        const to = player.pos.clone(), d = Math.hypot(to.x - from.x, to.z - from.z), w = [sx, sz, from.toArray().map(v => +v.toFixed(2)), to.toArray().map(v => +v.toFixed(2)), e.kind]; o.n++; if (air) o.air++; if (e.kind === 'step') o.step++; else { o.d += d; if (d > 5.99) o.far++; }
        const s = stuck(); if (s) bad.push([s, ...w]); if (d > 6.001) bad.push(['너무 멀리', ...w]); const n = ways(); o.least = Math.min(o.least, n); if (n < 1) bad.push(['갇힘', ...w]);
        // 지나온 길: 가슴 높이로 다시 훑는다. 낮은 잔해(0.9 m)보다 높은 것을 지났으면 뚫은 것이다
        const y = from.y - 1.7 + 1.35; if (d > 0.01 && (pieces.length && physEngine.ray(from.x, y, from.z, to.x, y, to.z, 0.15)[0] >= 0 || F.trace(from.x, y, from.z, to.x, y, to.z, 0.1) >= 0)) bad.push(['뚫음', ...w]); if (d > 0.01 && pieces.length && physEngine.ray(from.x, from.y - 1.4, from.z, to.x, from.y - 1.4, to.z, 0.2)[0] >= 0) o.over++;
        for (let i = 2 + (R() * 4 | 0); i > 0; i--) stepPlayer(dt); const s2 = settled(); if (s2) bad.push(['다음 걸음 ' + s2, ...w]); if (++idle % 40 === 0) { joyVec.x = joyVec.y = joyVec.mag = 0; __frame(1000 * dt); __frame(1000 * dt); }
        if (bad.length > 5) break; if (s || s2 || Math.hypot(player.pos.x - sx, player.pos.z - sz) > sr + 6) ok = put();
      }
      joyVec.x = joyVec.y = joyVec.mag = 0; return { ...o, bad: bad.slice(0, 6), awake: V.awake, pieces: pieces.length };
    }, [fps, part]);
    for (const k of ['n', 'far', 'step', 'over', 'air', 'd']) sum[k] += r[k]; sum.least = Math.min(sum.least, r.least); sum.bad.push(...r.bad); if (process.env.SHOW) console.log(JSON.stringify(r));
  }
  assert.equal(JSON.stringify(sum.bad.slice(0, 3)), '[]'); assert.equal(sum.n, 10000); assert.ok(sum.over > 50, '낮은 잔해를 넘은 적이 거의 없음 ' + sum.over);
  console.log(`      ${sum.n}번: 6 m를 다 간 것 ${sum.far}, 막혀서 짧은 회피가 된 것 ${sum.step}, 낮은 잔해를 넘은 것 ${sum.over}, 공중에서 ${sum.air}, 블링크 평균 ${(sum.d / (sum.n - sum.step)).toFixed(1)} m`);
});

test('마력 12를 쓰고, 모으던 것은 절반 남고, 마력이 모자라면 짧은 회피가 나간다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    onlyFoe(); at(1.2, 60, Math.PI, 0); __T.frames(20); const out: any = {}, P = player.pos; let was = P.clone();
    const go = (ms) => { was = P.clone(); mana = ms; V.field.dodgeRest = 0; const m0 = mana, e = V.roll(); return { kind: e && e.kind, d: Math.hypot(P.x - was.x, P.z - was.z), used: +(m0 - mana).toFixed(2), rest: V.field.dodgeRest, back: (P.x - was.x) * Math.sin(player.yaw) + (P.z - was.z) * Math.cos(player.yaw) }; };
    charging = true; charge = 0.8; out.blink = go(100); out.half = charge; out.again = V.roll(); charging = false; charge = 0; out.edge = go(12).kind; __T.frames(90);
    out.step = go(11.9); __T.frames(30); out.stepped = Math.hypot(P.x - was.x, P.z - was.z); joyVec.x = 1; joyVec.mag = 1; out.side = go(100); joyVec.x = joyVec.mag = 0; out.sideAt = (P.x - was.x) * Math.cos(player.yaw) - (P.z - was.z) * Math.sin(player.yaw);
    keys.KeyW = true; out.fwd = go(100).back; keys.KeyW = false; return out; });
  assert.equal(r.blink.kind, 'blink'); assert.ok(Math.abs(r.blink.d - 6) < 1e-6 && Math.abs(r.blink.back - 6) < 1e-6, JSON.stringify(r)); assert.equal(r.blink.used, 12); assert.equal(r.half, 0.4); assert.equal(r.again, null); assert.equal(r.edge, 'blink');
  assert.equal(r.step.kind, 'step'); assert.equal(r.step.used, 0); assert.ok(Math.abs(r.stepped - 2) < 0.05, '짧은 회피 거리 ' + r.stepped); assert.ok(r.sideAt > 5.99); assert.ok(r.fwd < -5.99);
});

test('적은 뚫고 지나가지만 벽은 못 뚫는다. 적 속에 서지도 않는다', {}, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const out: any = {}, f = run.foes.find(f => f.kind === 'giant'), k = InvasionRules.KINDS.giant, P = player.pos; run.foes = run.foes.filter(q => q === f || (V.dropFoe(q.id), false)); f.x = 8; f.z = 250; f.act = 'idle'; f.floor = f.y = 0;
    const from = (d) => { at(8, 250 + d, 0, 0); ready(); keys.KeyW = true; const e = V.roll(); keys.KeyW = false; return { kind: e.kind, z: P.z - 250, gap: Math.hypot(P.x - f.x, P.z - f.z) - k.radius }; };
    out.through = from(k.radius + 1.2); out.into = from(6); const T = F.TOWER; at(T.x + T.r + 1.6, T.z, 0, 0); player.yaw = Math.PI / 2; ready(); keys.KeyW = true; const e = V.roll(); keys.KeyW = false; __T.frames(20); out.wall = Math.hypot(P.x - T.x, P.z - T.z) - T.r; out.kind = e.kind; out.r = k.radius; return out; });
  assert.equal(r.through.kind, 'blink'); assert.ok(r.through.z < -1, '뚫고 지나가지 못함 ' + JSON.stringify(r)); assert.ok(r.through.gap > 0.3 && r.into.gap > 0.3, '적 속 ' + JSON.stringify(r)); assert.ok(r.wall > 0.3, '망루를 뚫음 ' + JSON.stringify(r));
});

for (const fps of [60, 30]) test(`딱 맞춘 회피: 0.4초 동안 세계만 0.4배로 흐르고 마법은 두 배로 빨리 모인다 (${fps}fps)`, {}, async (p) => {
  await enter(p); const r = await p.evaluate((fps) => {
    onlyFoe(); const ms = 1000 / fps, out: any = {}, rock = () => V.field.shots.push({ kind: 'rock', x: player.pos.x, y: 3, z: player.pos.z, vx: 0, vy: 0, vz: 0, r: 0.8, damage: 1, life: 0.15, full: 1, tx: player.pos.x, tz: player.pos.z, boom: 3, who: '시험' }), go = (slow) => {
      at(1.2, 60, Math.PI, 0); for (let i = 0; i < 90; i++) __frame(ms); V.field.shots.length = 0; ready(); pickCraft(0); craftRest = 0; V.ctl.slow = slow; rock(); const e = V.roll(), t0 = V.field.time, hp = V.field.hp; charging = true; charge = 0; let real = 0, blue = 0; const c1 = []; while (V.field.slow > 0 && real < 2) { __frame(ms); real += ms / 1000; blue = Math.max(blue, +document.getElementById('field-slow').style.opacity || 0); c1.push(charge); } const q: any = { perfect: e.perfect, real, world: V.field.time - t0, charge, blue, hurt: hp - V.field.hp }; const c0 = charge; for (let i = 0; i < 6; i++) __frame(ms); q.after = (charge - c0) / (6 * ms / 1000); q.during = c0 / real; charging = false; charge = 0; return q; };
    out.on = go(true); out.off = go(false); V.ctl.slow = true; return out; }, fps);
  const s = 1 / fps; assert.ok(r.on.perfect && r.off.perfect); assert.ok(Math.abs(r.on.real - 0.4) <= s * 1.5, JSON.stringify(r)); assert.ok(Math.abs(r.on.world / r.on.real - 0.4) < 0.06, '세계의 빠르기 ' + JSON.stringify(r)); assert.ok(r.on.blue > 0.9 && r.off.blue === 0); assert.ok(Math.abs(r.off.world / r.off.real - 1) < 0.06, '껐는데 느려짐'); assert.ok(Math.abs(r.on.during / r.on.after - 2) < 0.15, '모으는 빠르기 ' + JSON.stringify(r)); assert.equal(r.on.hurt, 0);
});

for (const fps of [60, 30]) test(`딱 맞춰 피한 돌진에는 맞지 않는다: 마력 없이 가만히 선 채로 눌러 뒤로 물러날 때 (${fps}fps)`, { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate((fps) => {
    const ms = 1000 / fps, out = []; for (const [kind, x, z, d] of [['horn', 1.2, 60, 8], ['giant', 1.2, 75, 15]] as [string, number, number, number][]) for (const wait of [0, 0.07, 0.13]) {
      const f = run.foes.find(q => q.kind === kind && !q.dead); run.foes = run.foes.filter(q => q === f || q.kind === 'giant' || (V.dropFoe(q.id), false)); // 거인은 멀리 제자리에 있다
      at(x, z, Math.PI, 0); __frame(ms); f.hx = f.x = x; f.hz = f.z = z - d; V.field.sense.of(f).home = { x: f.x, z: f.z }; V.field.sense.hit(f, player.pos); f.act = 'chase'; f.t = 0; f.n = 2; f.y = 0; f.daze = 0; V.field.shots.length = 0; ready(); mana = 0; V.field.hp = 100; V.field.hurtRest = 0; joyVec.x = joyVec.y = joyVec.mag = 0; let since = -1, t = 0;
      for (; t < 12; t += ms / 1000) { const by = V.field.threat(0.2); if (by && f.act === 'dash' && since < 0) since = 0; if (since >= wait) break; if (since >= 0) since += ms / 1000; player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); mana = 0; __frame(ms); }
      const hits = V.field.stats.hits, from = player.pos.clone(), e = V.roll(); let said = false, gap = 9; const act = f.act; for (let i = 0; i < 1.2 * fps; i++) { mana = 0; __frame(ms); if (f.act === 'dash') gap = Math.min(gap, Math.hypot(f.x - player.pos.x, f.z - player.pos.z) - F.KINDS[kind].radius - F.BODY.r); if (i < 4) said = said || document.body.innerText.includes('아슬아슬하게 피했다'); } out.push({ kind, wait, act, gap: +gap.toFixed(2), step: e && e.kind, perfect: e && e.perfect, said, hits: V.field.stats.hits - hits, back: +player.pos.distanceTo(from).toFixed(2) });
    } return out; }, fps);
  for (const q of r) assert.ok(q.step === 'step' && q.perfect && q.said && q.hits === 0 && q.back > 1.8 && q.act === 'dash' && q.gap > 0.3, JSON.stringify(q));
});

test('선돌 앞에서 딱 맞춰 피하면 거인은 주인공을 돌아 선돌에 부딪힌다. 몸을 지나가지 않고, 주인공은 맞지 않는다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  for (const [stone, back, turn] of [[2, 2.6, 0], [0, 1.6, 0], [3, 4, 1], [2, 1.6, -1]]) { // 선돌, 선돌에서 떨어진 거리, 피하는 쪽 (0 뒤, 1·-1 옆)
    await enter(p); const r = await p.evaluate(([stone, back, turn]) => {
      const f = run.foes.find(q => q.kind === 'giant'), S = F.STONES[stone], m = F.MARKS.ring, l = Math.hypot(m.x - S.x, m.z - S.z), ux = (m.x - S.x) / l, uz = (m.z - S.z) / l; run.foes = run.foes.filter(q => q === f || (V.dropFoe(q.id), false)); let fell = 0; const old = V.field.io.topple; V.field.io.topple = (...a) => { const o = old(...a); if (o) fell++; return o; };
      at(m.x, m.z + 3); __T.frames(20); f.x = S.x + ux * (13 + back); f.z = S.z + uz * (13 + back); V.field.sense.hit(f, { x: S.x + ux * back, z: S.z + uz * back }); f.act = 'chase'; f.t = 0; f.n = 2;
      for (let i = 0; i < 600; i++) { at(S.x + ux * back, S.z + uz * back, Math.atan2(S.x + ux * back - f.x, S.z + uz * back - f.z)); V.field.hp = 100; V.field.hurtRest = 0; ready(); mana = 0; if (f.act === 'dash' && V.field.threat(0.15)) break; __frame(); }
      const hits = V.field.stats.hits; joyVec.x = turn; joyVec.y = 0; joyVec.mag = Math.abs(turn); const e = V.roll(); joyVec.x = joyVec.mag = 0; let gap = 9; for (let i = 0; i < 110 && f.act !== 'stun'; i++) { mana = 0; __frame(); if (f.act === 'dash') gap = Math.min(gap, Math.hypot(f.x - player.pos.x, f.z - player.pos.z) - F.KINDS.giant.radius - F.BODY.r); }
      V.field.io.topple = old; return { perfect: e && e.perfect, act: f.act, fell, hits: V.field.stats.hits - hits, apart: gap > 0.05 || gap }; }, [stone, back, turn]);
    assert.deepEqual(r, { perfect: true, act: 'stun', fell: 1, hits: 0, apart: true }, `선돌 ${stone}, ${back} m, ${turn}`);
  }
});
test('선돌이 주인공을 가리면, 서 있든 기울든 성글게 비친다. 가리지 않으면 비치는 재질을 쓰지 않는다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const S = F.STONES[2], m = F.MARKS.ring, l = Math.hypot(m.x - S.x, m.z - S.z), ux = (m.x - S.x) / l, uz = (m.z - S.z) / l, thin = () => { let n = 0; scene.traverseVisible(o => { if (o.isMesh && o.material.defines && 'SEE' in o.material.defines) n++; }); return n; };
    onlyFoe(); at(m.x, m.z + 3, Math.PI, 0); __T.frames(60); const open = thin(); at(S.x + ux * 3, S.z + uz * 3, Math.atan2(-ux, -uz), -0.1); __T.frames(60); const wall = thin(); V.field.io.topple(S.x, S.z, uz, -ux); let most = 0, hid = 0;
    for (let i = 0; i < 90; i++) { __frame(); const P = player.pos, c = camera.position, d = Math.hypot(c.x - P.x, c.z - P.z), cut = pieces.some(q => { const t = ((q.pos.x - P.x) * (c.x - P.x) + (q.pos.z - P.z) * (c.z - P.z)) / d / d; return t > 0.1 && t < 0.9 && q.half.length() > 1 && Math.abs(q.pos.y - 1) < 0.8 && Math.hypot(q.pos.x - P.x - (c.x - P.x) * t, q.pos.z - P.z - (c.z - P.z) * t) < 0.5; }); if (cut) { hid++; if (thin()) most++; } }
    return { open, wall, hid, most }; });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.open === 0 && r.wall > 0 && r.hid > 10 && r.most === r.hid, JSON.stringify(r)); // 서 있는 선돌도 카메라를 당기지 않고 비친다
});
for (const [name, vp, touch] of [['세로 390×844', { width: 390, height: 844 }, true], ['가로 844×390', { width: 844, height: 390 }, true], ['PC 1280×720', { width: 1280, height: 720 }, false]]) test(`선돌을 등지고 막판에 피해도 카메라가 몸속으로 들어오지 않고 주인공이 늘 보인다. 피했다는 말은 0.8초 넘게 남는다: ${name}`, { vp, touch, gfx: PHONE }, async (p) => {
  for (const [kind, back] of [['step', 1.25], ['step', 2], ['blink', 2.8], ['blink', 3.5]]) { await enter(p); const r = await p.evaluate(([kind, back]) => {
    const f = run.foes.find(q => q.kind === 'giant'), S = F.STONES[2], m = F.MARKS.ring, l = Math.hypot(m.x - S.x, m.z - S.z), ux = (m.x - S.x) / l, uz = (m.z - S.z) / l; run.foes = run.foes.filter(q => q === f || (V.dropFoe(q.id), false)); at(m.x, m.z + 3, 0, -0.1); __T.frames(400); V.skip(); /* 그 사이 시작된 등장 장면은 건너뛴다 */
    f.x = S.x + ux * (12 + back); f.z = S.z + uz * (12 + back); f.act = 'chase'; f.t = 0; f.n = 2; for (let i = 0; i < 900 && !(f.act === 'dash' && V.field.threat(0.13)); i++) { at(S.x + ux * back, S.z + uz * back, Math.atan2(S.x + ux * back - f.x, S.z + uz * back - f.z)); V.field.hp = 100; V.field.hurtRest = 0; __frame(); }
    ready(); mana = kind === 'blink' ? 100 : 0; const full = HV.cam.dist, hits = V.field.stats.hits, e = V.roll(), say = document.getElementById('den-say'); let least = 99, fade = 9, kept = 0, stun = false; const word = kind === 'blink' ? '딱 맞춰 피했다' : '아슬아슬하게 피했다';
    for (let i = 0; i < 110; i++) { __frame(); least = Math.min(least, HV.cam.dist); if (i > 12) fade = Math.min(fade, HV.cam.fade); const on = say.classList.contains('on'); if (on && say.textContent === word && kept === i) kept++; if (on && say.textContent.includes('선돌에 부딪혀')) stun = true; }
    return { kind: e && e.kind, perfect: e && e.perfect, hits: V.field.stats.hits - hits, full, least, fade, kept, stun }; }, [kind, back]);
    assert.ok(r.kind === kind && r.perfect && r.hits === 0 && r.least > r.full - 0.5 && r.least > 4 && r.fade > 0.9 && r.kept >= 48 && r.stun, `${kind} ${back}: ` + JSON.stringify(r)); }
});
test('비치는 재질이 켜져도 카메라 옆에 선 다른 선돌은 그대로다', { vp: { width: 844, height: 390 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const S = F.STONES[2], m = F.MARKS.ring, L = FieldLand, out = []; onlyFoe(); at(m.x, m.z + 3, 0, 0); __T.frames(60); const see = L.see, list = []; L.see = (o, on) => { list.push(o); return see(o, on); }; __frame(); L.see = see; const props = list.at(-2);
    const cam = new THREE.PerspectiveCamera(62, 2.16, 0.05, 200), rt = new THREE.WebGLRenderTarget(216, 100), px = new Uint8Array(216 * 100 * 4), shown = (on) => { see(props, on); renderer.setRenderTarget(rt); renderer.setClearColor(0xff00ff, 1); renderer.clear(); const one = new THREE.Scene(), up = props.parent; one.add(props); renderer.render(one, cam); up.add(props); renderer.readRenderTargetPixels(rt, 0, 0, 216, 100, px); renderer.setRenderTarget(null); let n = 0; for (let i = 0; i < px.length; i += 4) if (!(px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200)) n++; return n; };
    // 조각의 반지름은 1.15 m다. col은 사이에 낀 선돌이 있을 때
    for (const [ahead, side, col] of [[1.2, 2.7, 0], [1.2, -2.7, 0], [1.9, -2.7, 0], [2.4, -3.4, 1], [3, 0, 1]]) { cam.position.set(S.x - side, 2.4, S.z + ahead); cam.lookAt(S.x - side, 1.6, S.z + ahead - 10); cam.updateMatrixWorld(); L.U.uSee.value.set(S.x - side, 1.2, S.z + ahead - 6.2, 0.95); props.material.uniforms.uCol && (props.material.uniforms.uCol.value = col); out.push([ahead, side, shown(false), shown(true)]); }
    return out; });
  console.log('      앞, 옆, 끈 점, 켠 점 ' + JSON.stringify(r)); for (const [a, s, off, on] of r.slice(0, 4)) assert.ok(off > 300 && on > off * 0.99, JSON.stringify([a, s, off, on])); assert.ok(r[4][3] < r[4][2] * 0.6, '사이에 낀 선돌은 비친다 ' + r[4]);
});
test('딱 맞춘 순간에도 블링크와 짧은 회피가 다르게 보인다: 문구와 화면 가장자리 색', { gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const out = []; onlyFoe(); at(1.2, 60, Math.PI, 0); __T.frames(400); // 장소 이름이 사라진 뒤에 본다
    for (const m of [100, 0, 100]) { at(1.2, 60, Math.PI, 0); __T.frames(120); ready(); mana = m; V.field.hurtRest = 0; const P = player.pos; V.field.shots.push({ kind: 'rock', x: P.x, y: 3, z: P.z, vx: 0, vy: 0, vz: 0, r: 0.8, damage: 1, life: 0.12, full: 1, tx: P.x, tz: P.z, boom: 3, who: '시험' }); const e = V.roll(); __T.frames(3); const t = document.body.innerText; out.push([e.kind, e.perfect, t.includes('딱 맞춰 피했다'), t.includes('아슬아슬하게 피했다'), getComputedStyle(document.getElementById('field-slow')).backgroundImage]); }
    return out; });
  assert.deepEqual(r.map(q => q.slice(0, 4)), [['blink', true, true, false], ['step', true, false, true], ['blink', true, true, false]]); assert.notEqual(r[0][4], r[1][4]); assert.equal(r[0][4], r[2][4]);
});

for (const [name, vp, touch] of [['세로 390×844', { width: 390, height: 844 }, true], ['PC 1280×720', { width: 1280, height: 720 }, false]]) test(`블링크할 때 카메라가 튀지 않고 0.3초 안에 따라붙는다: ${name}`, { vp, touch, gfx: touch ? PHONE : null }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { onlyFoe(); const out = []; for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) { at(1.2, 60, Math.PI, -0.1); __T.frames(60); ready(); const c = camera.position.clone(), rel = c.clone().sub(player.pos), last = c.clone(); keys[key] = true; V.roll(); keys[key] = false; player.vel.set(0, 0, 0); let most = 0; for (let i = 0; i < 18; i++) { __frame(); most = Math.max(most, camera.position.distanceTo(last)); last.copy(camera.position); } out.push([key, +most.toFixed(2), +camera.position.clone().sub(player.pos).distanceTo(rel).toFixed(2)]); } return out; });
  for (const [k, most, off] of r) { assert.ok(most < 1.4, k + ' 한 프레임에 ' + most + ' m'); assert.ok(off < 0.7, k + ' 0.3초 뒤에도 ' + off + ' m 떨어짐'); } console.log(`      ${name}: ` + r.map(q => q[0].slice(3) + ' 최대 ' + q[1] + ' m').join(', '));
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 6).join('\n      ')); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
