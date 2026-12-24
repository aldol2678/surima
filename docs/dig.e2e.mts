/* 들판의 땅 파임을 실제 게임 페이지에서 확인한다: node docs/dig.e2e.mts [이름 일부]
 * 높이 셈과 주문마다의 값은 dig.test.mts와 terrain.rs의 시험이 본다. 여기서는 걷기·적·조각·겨누기·풀·메우기와 이어진 것을 본다. 재미와 폰의 속도는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const enter = (p: any, foes = false) => p.evaluate((foes: boolean) => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; window.E = V.earth; __T.frames(5);
  window.at = (x, z) => { player.pos.set(x, F.groundY(x, z) + E.at(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  window.go = (x, z, tx, tz, pitch) => { at(x, z); player.yaw = Math.atan2(x - tx, z - tz); player.pitch = pitch || -0.15; __T.frames(2); };
  window.only = (kind, n) => { let k = 0; run.foes = run.foes.filter(f => f.kind === kind && k++ < n || (V.dropFoe(f.id), false)); return run.foes[0]; };
  window.tank = () => { V.field.hp = 100; };
  window.boom = (prop, form, x, z, c = 1) => { const from = new THREE.Vector3(player.pos.x, player.pos.y - 0.2, player.pos.z), to = new THREE.Vector3(x, form === 'bolt' ? 0.1 : 0.6, z); castCraft(CR.compile(CR.recipe(prop, form)), c, from, to.clone().sub(from).normalize(), to.clone().setY(0)); };
  window.hit = (prop, x, z, r, n = 1) => { for (let i = 0; i < n; i++) V.splash({ plan: CR.compile(CR.recipe(prop, 'bolt')), c: 1 }, new THREE.Vector3(x, 0.05 + E.at(x, z), z), r, 1, new THREE.Vector3(0, 0, 1)); }; // 맞은 순간만
  if (!foes) only('none', 0); go(8, 192, 8, 202); __T.frames(30);
}, foes);

test('진짜 주문을 쏘면 땅이 파이고, 그림과 풀이 읽는 지도가 따라온다. 한 프레임에 묶음 둘까지만 만든다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const was = [E.any, physEngine.digCount(), E.seen.built]; boom('fire', 'bolt', 8, 201); let most = 0, late = 0; for (let i = 0; i < 90; i++) { const b = E.seen.built; __frame(); most = Math.max(most, E.seen.built - b); if (E.any && E.seen.waiting) late++; }
    let low = 0, spot = [0, 0]; for (let z = 194; z < 206; z += 0.25) for (let x = 2; x < 14; x += 0.25) if (E.at(x, z) < low) { low = E.at(x, z); spot = [x, z]; }
    const px = FieldLand.U.uDug.value.image.data; let gone = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200) gone++; return { was, low, spot, most, late, gone, tiles: E.seen.tiles, count: physEngine.digCount(), waiting: E.seen.waiting, steep: physEngine.digSteepest() };
  });
  console.log('      깊이 ' + (-r.low).toFixed(2) + ' m, 묶음 ' + r.tiles + '개, 다 그리기까지 ' + r.late + '프레임'); assert.deepEqual(r.was, [false, 0, 0]); assert.ok(r.low < -0.5 && r.low >= -1.25, r.low + ''); assert.ok(r.most <= 2); assert.equal(r.waiting, 0); assert.equal(r.tiles, r.count); assert.ok(r.gone > 20); assert.ok(r.steep <= 32);
});

test('바람칼은 땅을 파지 않고 지나간 줄의 풀을 눕힌다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { go(8, 192, 8, 210, -0.2); boom('wind', 'blade', 8, 200); __T.frames(90); let worn = 0, deep = 0; for (let z = 192; z < 225; z += 0.5) { worn += (E.look(8, z) & 255) > 60 ? 1 : 0; for (let x = 5; x <= 11; x += 0.5) deep = Math.max(deep, Math.abs(E.at(x, z))); } return { worn, deep }; });
  assert.ok(r.worn > 15, r.worn + ''); assert.equal(r.deep, 0);
});

test('가장 깊은 구덩이의 바닥에서 여덟 방향으로, 뛰지 않고 걸어 나온다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    hit('fire', 8, 200, 9, 8); const out: any[] = [], bottom = E.at(8, 200);
    for (let k = 0; k < 8; k++) { at(8, 200); __T.frames(2); const a = k * Math.PI / 4, y0 = player.pos.y - 1.7; player.yaw = a; let i = 0, off = 0, last = player.pos.y; for (; i < 60 * 6; i++) { __T.walk(0, -1); __frame(); off = Math.max(off, Math.abs(player.pos.y - 1.7 - E.at(player.pos.x, player.pos.z))); if (Math.hypot(player.pos.x - 8, player.pos.z - 200) > 7) break; } __T.walk(0, 0); __T.frames(2); out.push([y0, Math.hypot(player.pos.x - 8, player.pos.z - 200), i, off]); }
    return { bottom, out };
  });
  console.log('      바닥 ' + r.bottom + ' m, 나오기까지 ' + r.out.map((o: number[]) => (o[2] / 60).toFixed(1)).join('·') + '초'); assert.equal(r.bottom, -1.25); for (const [y0, d, , off] of r.out) { assert.ok(Math.abs(y0 + 1.25) < 0.01, '바닥을 딛지 않음 ' + y0); assert.ok(d > 7, '갇힘 ' + d); assert.ok(off < 0.02, '땅에서 뜨거나 묻힘 ' + off); }
});

test('빠진 적은 바닥까지 내려가고, 기어오르느라 느려진다. 진흙에서도 느리다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('fox', 1) || only('horn', 1); at(8, 180); const still = (x, z) => { f.x = x; f.z = z; f.act = 'idle'; f.t = 0; f.vx = f.vz = 0; };
    still(8, 200); __T.frames(5); const flat = f.y; still(8, 200); hit('fire', 8, 200, 9, 8); let down = 0; for (let i = 0; i < 60; i++) { tank(); still(8, 200); __frame(); down = f.y; } hit('water', 2, 212, 2.7);
    const out = [flat, down, E.at(8, 200), E.slow(8, 200), E.slow(2, 212), E.slow(8, 188)]; at(0, 20); __T.frames(30); return { out, after: f.dead ? 0 : f.y, slow: E.slow(8, 200) };
  });
  const [flat, down, h, pit, mud, dry] = r.out; assert.equal(flat, 0); assert.ok(Math.abs(down - h) < 0.03 && h === -1.25, down + ' ' + h); assert.ok(Math.abs(pit - 0.5) < 0.01); assert.ok(mud <= 0.6); assert.equal(dry, 1);
  assert.ok(Math.abs(r.after) < 0.01, '메운 뒤 땅에 묻힌 적 ' + r.after); assert.equal(r.slow, 1);
});

test('마을에 돌아가면 메워지고, 구덩이에 남은 조각은 땅 위로 올라온다. 마을과 개울은 파이지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const flat = physEngine.digHash.call(physEngine), S = F.STREAM[2], tries = [[0, 40], [S[0], S[1]]].map(([x, z]) => { hit('fire', x, z, 9, 3); return E.at(x, z); }); const none = physEngine.digSteepest();
    hit('fire', 8, 200, 9, 8); at(8, 150); __T.frames(60); const kept = E.at(8, 200), n = physEngine.digCount(); at(0, 20); __T.frames(30); return { tries, none, kept, n, any: E.any, left: physEngine.digCount(), h: E.at(8, 200), tiles: E.seen.tiles };
  });
  assert.deepEqual(r.tries.map(Math.abs), [0, 0]); assert.equal(r.kept, -1.25, '들판에 있는 동안은 그대로'); assert.ok(r.n > 0); assert.deepEqual([r.any, r.left, r.h, r.tiles], [false, 0, 0, 0]);
});

test('부서진 조각은 구덩이로 굴러들고, 서 있는 물건의 밑은 파이지 않으며, 메우면 묻히지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    go(-13, 170, -13, 184); __T.frames(60); const stand = pieces.filter(q => !q.disturbed && !q.chunk && q.pos.y - q.half.y < 0.3), a = stand[0], x = a.pos.x, z = a.pos.z, y0 = a.pos.y; hit('fire', x + 1.6, z, 5, 1); const under = E.at(x, z), beside = E.at(x + 2.4, z);
    const pit = [x + 5.5, z - 9]; for (let i = 0; i < 6; i++) hit('fire', pit[0], pit[1], 7, 1); const box = pieces.filter(q => q.struct === 1084 && q.pos.y > 2).slice(-3); box.forEach((q, i) => { q.pos.set(pit[0] + i - 1, 1.5, pit[1]); q.vel.set(0, 0, 0); q.disturbed = true; q.state = 'active'; sendPiece(q); }); __T.frames(300); const depth = E.at(pit[0], pit[1]), dbg = box.map(q => [q.pos.x - pit[0], q.pos.y, q.pos.z - pit[1], q.half.y, q.state, E.at(q.pos.x, q.pos.z)]);
    const sunk = pieces.filter(q => q.pos.y > -10 && q.pos.y < -0.05).length, buried = pieces.filter(q => q.pos.y > -10 && q.pos.y < E.at(q.pos.x, q.pos.z) - 0.05).length; at(0, 20); __T.frames(120); at(-13, 170); __T.frames(120); const low = pieces.filter(q => q.pos.y > -10 && q.pos.y < 0).length; return { y0, under, beside, depth, dbg, sunk, buried, low, n: pieces.length };
  });
  console.log('      구덩이에 든 조각 ' + r.sunk + '개'); assert.equal(r.under, 0); assert.ok(r.beside < -0.3); assert.ok(r.sunk >= 3, '구덩이에 들지 않음 ' + JSON.stringify(r)); assert.equal(r.buried, 0, '땅에 묻힌 조각'); assert.equal(r.low, 0, '메운 땅에 묻힌 조각');
});

test('겨누기: 구덩이 안을 가리키면 그 바닥이 겨눠진다. 판 자리에는 돌기둥이 서지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const aim = () => { __T.look(); return V.spot(14, 0); }; go(8, 194, 8, 200, -0.32); __T.frames(20); const flat = aim(); hit('fire', 8, 200, 9, 8); const pit = aim();
    const wild = (x, z) => { mana = 100; V.rain.rest.stone = 0; __T.look(); V.rain.cast('stone', { x: player.pos.x, z: player.pos.z, ux: 0, uz: 1, px: x, pz: z }); __T.frames(120); return V.rain.pillars.filter(q => q.tag >= 3000).length; };
    return { flat: flat && [flat.x, flat.z], pit: pit && [pit.x, pit.z], h: pit && E.at(pit.x, pit.z), inside: wild(8, 200), side: wild(8, 208.5) };
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.h < -0.5, '구덩이 바닥이 겨눠지지 않음'); assert.ok(r.pit[1] > r.flat[1] + 0.5, '더 낮은 바닥은 더 멀리서 만난다'); assert.equal(r.inside, 0, '구덩이에 돌기둥이 섬'); assert.equal(r.side, 1, '고른 땅에는 선다');
});

test('겨눈 자리에 닿는다: 파인 땅과 둔덕을 겨눠도 지나쳐 떨어지지 않는다. 먼저 터지면 그 자리가 더 높은 둔덕이다', {}, async (p) => {
  await enter(p);
  for (const fps of [60, 30]) {
    const r = await p.evaluate((fps: number) => {
      const out: any[] = [], keep = V.hit, step = () => __frame(fps === 30 ? 1000 / 30 : undefined);
      const field = () => { E.off(); for (const [x, z, n] of [[8, 201, 2], [5.6, 205, 1], [9.4, 206, 3], [7, 210, 2], [11, 211, 1], [8, 215, 3], [4.5, 214, 2], [9, 220, 2]]) hit('fire', x, z, 2.4, n); }; // 쏠 때마다 같은 땅
      for (const slot of [0, 1, 3]) for (let i = 0; i < 24; i++) {
        field(); go(8, 192, 8 + (i % 5 - 2) * 1.2, 210, -0.1 - 0.006 * i); for (let k = 0; k < 20; k++) step(); charging = false; charge = 0; mana = 100; craftRest = 0; pickCraft(slot); const a = V.aimAt(); if (!a.ground) continue; const T = { x: a.x, y: E.at(a.x, a.z), z: a.z };
        let c: any = null; V.hit = (...v: any[]) => { const h = keep(...v); if (h && !c) c = { x: h.x, y: E.at(h.x, h.z), z: h.z }; return h; }; release(1); for (let k = 0; k < 200 && !c; k++) step(); V.hit = keep; if (!c) { out.push([slot, i, 99, 0]); continue; }
        const far = (q) => Math.hypot(q.x - player.pos.x, q.z - player.pos.z); out.push([slot, i, far(c) - far(T), c.y - T.y, T.y]); for (let k = 0; k < 40; k++) step();
      }
      return out;
    }, fps);
    const near = r.filter((s: any) => Math.abs(s[2]) <= 0.3), short = r.filter((s: any) => s[2] < -0.3), over = r.filter((s: any) => s[2] > 0.3), dug = r.filter((s: any) => Math.abs(s[4]) > 0.05);
    console.log(`      ${fps}fps ${r.length}발(파이거나 솟은 곳 ${dug.length}발): 0.3 m 안 ${near.length}, 앞 둔덕에 먼저 닿음 ${short.length}, 지나침 ${over.length}${over.length ? ' ' + JSON.stringify(over) : ''}`);
    assert.ok(r.length > 50 && dug.length > 15); assert.ok(near.length >= r.length * 0.85, near.length + ''); assert.equal(over.length, 0); for (const s of short) assert.ok(s[3] > 0.05, s + '');
  }
});

test('구덩이 속의 적도 땅에서 솟는 마법에 평지와 같이 아프다', {}, async (p) => {
  await enter(p, true);
  const r = await p.evaluate(() => {
    const f = only('horn', 1), out: any = {}, one = (form, deep) => { E.off(); if (deep) hit('fire', 8, 201, 5, 8); go(8, 192, 8, 201); f.hp = f.max = 1e4; f.burn = 0; let y = 0; const hold = () => { tank(); f.x = 8; f.z = 201; f.vx = f.vz = f.kx = f.ky = f.kz = 0; f.act = 'idle'; f.t = 0; f.y = E.at(8, 201); f.floor = f.y; }; hold(); boom('water', form, 8, 201); for (let i = 0; i < 60 * 5; i++) { hold(); y = Math.min(y, f.y); __frame(); } return [1e4 - f.hp, y]; };
    for (const form of ['erupt', 'whirl', 'wall']) out[form] = [one(form, false), one(form, true)]; return out;
  });
  console.log('      ' + JSON.stringify(r)); for (const k of Object.keys(r)) { const [[a], [b, y]] = r[k]; assert.ok(a > 2 && y < -1, k + a + ',' + y); assert.ok(Math.abs(b / a - 1) < 0.1, `${k} ${a} → ${b}`); }
});

test('들판을 나가면 다른 모드의 땅은 평평하다. 저장에는 아무것도 남지 않는다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const keys = () => JSON.stringify(Object.keys(localStorage).sort()), a = keys(); hit('fire', 8, 200, 9, 8); __T.frames(60); const n = physEngine.digCount(), b = keys(), dug = JSON.stringify(localStorage).includes('dig'); V.exit(); return { n, left: physEngine.digCount(), same: a === b, dug, h: physEngine.digHeight(8, 200) }; });
  assert.ok(r.n > 0); assert.equal(r.left, 0); assert.equal(r.h, 0); assert.ok(r.same && !r.dug);
});

test('메우는 때를 다른 쪽(time)으로 바꿔도 돈다: 저절로 메워지고, 그 안에 선 주인공이 함께 올라온다', {}, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const T = E.T, was = [T.fill, T.heal]; T.fill = 'time'; T.heal = 0.05; hit('fire', 8, 200, 9, 8); at(8, 200); __T.frames(3); const y0 = player.pos.y - 1.7; let i = 0, off = 0; while (physEngine.digCount() && i++ < 60 * 20) { __frame(); off = Math.max(off, Math.abs(player.pos.y - 1.7 - E.at(player.pos.x, player.pos.z))); } __T.frames(5); const out = { y0, y: player.pos.y - 1.7, i, off, tiles: E.seen.tiles, any: E.any }; [T.fill, T.heal] = was; return out; });
  assert.ok(r.y0 < -1.2); assert.ok(Math.abs(r.y) < 0.01, r.y + ''); assert.ok(r.off < 0.06, '땅과 어긋남 ' + r.off); assert.deepEqual([r.tiles, r.any], [0, false]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t; let p: any; try { p = await B.open(b, s.url, o); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
