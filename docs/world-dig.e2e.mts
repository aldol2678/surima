/* 골짜기(월드맵 확장)와 땅 파임이 만나는 곳을 실제 게임 페이지에서 확인한다: node docs/world-dig.e2e.mts [이름 일부]
 * 땅 파임만의 일은 dig.e2e.mts가, 골짜기만의 일은 world.e2e.mts가 본다. 재미와 폰의 속도는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '', tests: [string, (p: any) => Promise<void>][] = [], test = (name: string, f: (p: any) => Promise<void>) => tests.push([name, f]);
const enter = (p: any, open = true) => p.evaluate((open: boolean) => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; window.E = V.earth; F.unlock(open); __T.frames(5);
  window.at = (x, z) => { player.pos.set(x, F.groundY(x, z) + E.at(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  window.clear = () => { run.foes.slice().forEach(f => V.dropFoe(f.id)); run.foes.length = 0; };
  window.run1 = (n) => { for (let i = 0; i < n; i++) { V.field.hp = 100; __frame(); } };
  window.hit = (prop, x, z, r, n = 1, form = 'bolt') => { for (let i = 0; i < n; i++) V.splash({ plan: CR.compile(CR.recipe(prop, form)), c: 1 }, new THREE.Vector3(x, form === 'bolt' ? 0.05 + E.at(x, z) : 0.5, z), r, 1, new THREE.Vector3(0, 0, 1)); return E.at(x, z); }; // 맞은 순간만
  window.heap = (x, z, n = 6) => hit('earth', x, z, 1.7, n, 'erupt');
  window.site = (id) => { V.goHome(); __T.frames(40); const s = F.SPOTS.find(o => o.id === id); at(s.x + s.r + 3, s.z); __T.frames(60); clear(); return s; };
  clear();
}, open);

test('골짜기의 빈 땅은 파이고, 흙 솟음으로 메워지고 쌓인다. 안 되는 곳은 규칙에 적힌 곳뿐이고 내는 파이지 않는다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    let free = 0, bad: any[] = [], wet = 0, wetBad = 0; const list = F.solids().list;
    for (let z = 308; z < 600; z += 9) for (let x = -60; x < 70; x += 9) {
      if (F.edge(x, z) > -2.2 || F.streamD(x, z) < 3.6 || F.grassIn(x, z) > -1 || F.SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1) || list.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2] + 1.2)) continue;
      free++; E.off(); const a = hit('fire', x, z, 3, 3), b = heap(x, z, 1), c = heap(x, z, 6); if (!(a < -0.5 && b > a && c > 0.5 && c <= 1.25)) bad.push([x, z, a, b, c]);
    }
    E.off(); for (const [x, z] of [[10, 406], [2, 428], [12, 490], [6, 532], [2, 556]]) for (let d = -8; d <= 8; d++) hit('fire', x + d, z, 5, 2);
    for (let z = 380; z < 580; z++) for (let x = -10; x < 30; x++) if (F.toLine(F.RIVER, x, z) < F.RIVER_HALF + 1) { wet++; if (E.at(x, z) !== 0) wetBad++; }
    return { free, bad, wet, wetBad, near: physEngine.digCount() };
  });
  console.log('      빈 땅 ' + r.free + '곳, 내 ' + r.wet + '점'); assert.ok(r.free > 100); assert.deepEqual(r.bad, []); assert.ok(r.near > 0, '내 둘레도 파이지 않았다'); assert.ok(r.wet > 1000); assert.equal(r.wetBad, 0);
});

test('목을 막은 돌무더기 밑은 파이지도 쌓이지도 않고, 앞에 흙을 쌓아도 넘지 못한다. 열리면 그 자리도 파인다', async (p) => {
  await enter(p, false);
  const r = await p.evaluate(() => {
    at(8, 285); const each = (f) => { E.off(); return F.PASS.rocks.map(q => f(q[0], q[1])); }, dig = each((x, z) => hit('fire', x, z, 5, 3)), up = each((x, z) => heap(x, z)); let far = 0;
    for (const x of [5, 8, 11]) for (const how of ['walk', 'jump', 'blink']) {
      E.off(); for (const d of [3, 4.5, 6]) for (const e of [-1.5, 0, 1.5]) heap(x + e, 303 - d, 8); at(x, 296); player.yaw = Math.PI; __T.frames(2);
      for (let i = 0; i < 200; i++) { __T.walk(0, 1); if (how === 'jump' && player.onGround) { player.vel.y = 8; player.onGround = false; } if (how === 'blink' && i % 40 === 20) { V.field.dodgeRest = 0; V.roll(); } run1(1); far = Math.max(far, player.pos.z); } __T.walk(0, 0);
    }
    at(8, 285); F.unlock(true); const open = each((x, z) => hit('fire', x, z, 5, 3)); return { dig, up, far, open };
  });
  console.log('      가장 멀리 간 곳 z ' + r.far.toFixed(2)); assert.ok(r.dig.concat(r.up).every((h: number) => h === 0), JSON.stringify([r.dig, r.up])); assert.ok(r.far > 299 && r.far < 303, r.far + ''); assert.ok(r.open.some((h: number) => h < -1));
});

test('축대·나무다리·방앗간 둘레를 파고 쌓아도 서 있는 조각은 그대로고, 그 밑의 땅은 변하지 않는다', async (p) => {
  await enter(p);
  for (const id of ['terrace', 'bridge', 'mill']) {
    const r = await p.evaluate((id: string) => {
      const s = site(id), stand = () => pieces.filter(q => q.den && q.cell === id && !q.disturbed && q.pos.y > -10), b = stand(), y = b.map(q => q.pos.y), out: any[] = [];
      for (const dig of [true, false]) {
        E.off(); for (let x = s.x - s.r; x <= s.x + s.r; x += 2.5) for (let z = s.z - s.r; z <= s.z + s.r; z += 2.5) dig ? hit('fire', x, z, 3, 4) : heap(x, z, 4); run1(60);
        let most = 0; for (let x = s.x - s.r; x <= s.x + s.r; x += 0.5) for (let z = s.z - s.r; z <= s.z + s.r; z += 0.5) most = Math.max(most, E.at(x, z) * (dig ? -1 : 1));
        out.push({ most, still: stand().length, moved: Math.max(...b.map((q, i) => Math.abs(q.pos.y - y[i]))), under: Math.max(...b.filter(q => q.pos.y - q.half.y < 0.3).map(q => Math.abs(E.at(q.pos.x, q.pos.z)))) });
      }
      return { awake: V.awake, n: b.length, out };
    }, id);
    console.log('      ' + id + ' 조각 ' + r.n + '개, 둘레 ' + r.out.map((o: any) => o.most.toFixed(2)).join('/') + ' m'); assert.equal(r.awake, id); assert.ok(r.n > 10);
    for (const o of r.out) { assert.ok(o.most > 1, id + ' 둘레가 변하지 않았다'); assert.equal(o.still, r.n, id + '에서 조각이 떨어졌다'); assert.ok(o.moved < 0.001, id + ' ' + o.moved); assert.equal(o.under, 0); }
  }
});

test('넘어지는 축대 기둥은 평지, 쌓은 흙, 구덩이 어디에 선 주인공이든 똑같이 친다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => ['flat', 'heap', 'pit'].map(g => {
    const s = site('terrace'), q = V.rain.pillars.find(q => Math.abs(q.z - s.z) < 1) || V.rain.pillars[2], x = q.x + 4.2, z = q.z; if (g === 'heap') for (const d of [-1.5, 0, 1.5]) heap(x + d, z, 8); if (g === 'pit') hit('fire', x + 0.5, z, 6, 8);
    const h = E.at(x, z); at(x, z); V.field.hp = 100; let hp = 100; V.rain.ram(q.x - 0.9, q.z, 1, 0, 2.9);
    for (let i = 0; i < 200; i++) { player.pos.x = x; player.pos.z = z; V.field.safe = V.field.hurtRest = hp < 100 ? 9 : 0; __frame(); hp = Math.min(hp, V.field.hp); } return [h, hp];
  }));
  console.log('      ' + JSON.stringify(r)); assert.equal(r[0][0], 0); assert.ok(r[1][0] > 1 && r[2][0] < -1); assert.ok(r[0][1] < 100); assert.equal(r[1][1], r[0][1]); assert.equal(r[2][1], r[0][1]);
});

test('비에 무른 땅은 평지, 쌓은 흙, 구덩이에서 똑같이 발을 늦춘다. 비가 와도 파인 높이는 그대로다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => ['flat', 'heap', 'pit'].map(g => {
    const X = -14, Z = 350; E.off(); V.rain.wet.clear(); V.rain.rains.length = 0; at(X, Z); if (g === 'heap') for (const d of [-3, -1.5, 0, 1.5, 3]) heap(X, Z + d, 8); if (g === 'pit') hit('fire', X, Z, 9, 8);
    const go = () => { at(X, Z - 1); player.yaw = Math.PI; __T.frames(3); const z = player.pos.z; for (let i = 0; i < 20; i++) { __T.walk(0, -1); run1(1); } __T.walk(0, 0); return Math.abs(player.pos.z - z); };
    const h = E.at(X, Z), dry = go(); V.rain.pour(X, Z); for (let i = 0; i < 60 * 9; i++) { at(X, Z); run1(1); } return { h, after: E.at(X, Z), dry, soft: V.rain.softAt(X, Z), wet: go() };
  }));
  console.log('      ' + r.map((o: any) => o.h + ' m: ' + o.dry.toFixed(2) + ' → ' + o.wet.toFixed(2)).join(', ')); assert.deepEqual(r.map((o: any) => o.h), [0, 1.25, -1.25]);
  for (const o of r) { assert.equal(o.after, o.h); assert.ok(o.soft > 0.9); assert.ok(o.wet < o.dry * 0.95, '느려지지 않았다 ' + JSON.stringify(o)); assert.ok(Math.abs(o.wet - r[0].wet) < 0.03, JSON.stringify(o)); }
});

test('판 땅은 제 구역에만 생기고, 구역을 오가도 남다가 마을에 돌아가면 모두 메워진다. 무너진 조각도 땅 위에 남는다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const map = (z0, z1) => { let s = ''; for (let z = z0; z < z1; z++) for (let x = -60; x < 70; x++) { const h = E.at(x, z); if (h) s += x + ',' + z + ':' + h + ' '; } return s; }, A = () => map(40, 297), Z = () => map(297, 632), px = () => { const d = FieldLand.U.uDug.value.image.data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] || d[i + 1] !== 128) n++; return n; };
    at(8, 200); hit('fire', 8, 200, 5, 3); run1(20); const a = A(), none = Z();
    const s = F.SPOTS.find(o => o.id === 'mill'); at(s.x + s.r + 3, s.z); __T.frames(60); clear(); const q = V.rain.pillars[0]; for (let i = 0; i < 4; i++) hit('fire', s.x - 7, s.z, 6, 2); heap(s.x - 9, s.z - 9); V.rain.ram(q.x + 0.9, q.z, -1, 0, 2.9); run1(400); const z = Z(), stillA = A() === a;
    const list = () => (V.awake === 'mill' ? pieces : V.cells.mill.list).filter(o => o.disturbed && o.pos.y > -10), n = list().length, inPit = list().filter(o => E.at(o.pos.x, o.pos.z) < -0.3).length;
    at(8, 200); run1(60); const back = [A() === a, Z() === z, px() > 0]; at(-14, 350); run1(60); const again = [A() === a, Z() === z];
    V.goHome(); run1(60); const sunk = list().filter(o => o.pos.y < 0).length; const left = [A(), Z(), E.any, E.seen.tiles, physEngine.digCount(), px()]; at(s.x + 8, s.z); run1(60); return { a: a.length, none, z: z.length, stillA, n, inPit, back, again, sunk, left, whole: list().length <= n, after: Z() };
  });
  console.log('      무너진 조각 ' + r.n + '개, 구덩이에 ' + r.inPit + '개'); assert.ok(r.a > 0 && r.z > 0); assert.equal(r.none, '', '첫 들판을 팠는데 골짜기가 파였다'); assert.ok(r.stillA, '골짜기를 팠는데 첫 들판이 변했다'); assert.deepEqual(r.back, [true, true, true]); assert.deepEqual(r.again, [true, true]);
  assert.ok(r.n > 0 && r.inPit > 0); assert.deepEqual(r.left, ['', '', false, 0, 0, 0]); assert.equal(r.sunk, 0, '메운 땅에 묻힌 조각'); assert.ok(r.whole); assert.equal(r.after, '');
});

test('골짜기에서 쓰러져 마을에서 깨어나도 메워진다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { at(-14, 350); hit('fire', -14, 360, 5, 3); run1(20); const n = physEngine.digCount(); V.field.hp = 1; V.field.safe = V.field.hurtRest = 0; V.field.hurt(50, 'x', { x: -14, z: 351 }); __T.frames(400); return [n > 0, V.field.inVillage, physEngine.digCount(), E.any, E.seen.tiles, E.at(-14, 360)]; });
  assert.deepEqual(r, [true, true, 0, false, 0, 0]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, f] = t; let p: any; try { p = await B.open(b, s.url, {}); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
