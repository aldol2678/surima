/* 9서클 "마지막 유성"(s148)의 판정과 땅을 실제 게임 페이지에서 확인한다: node docs/meteor.e2e.mts [이름 일부]
 * 구덩이의 모양과 빠져나오기는 terrain.rs, 값은 dig.test.mts와 growth.test.mts도 본다. 보스가 걸어 나갈 때의 피해는 meteor.measure.mts가 잰다. 여기서는 진짜로 시전해 착탄의 때와 자리, 거리마다의 피해, 분화구에서 걷기·겨누기·예고를 본다. 재미와 폰의 속도는 재지 않는다. */
import assert from 'node:assert';
import B from './invasion.bot.js';
import { enter, VP } from './meteor.bots.mts';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const PC = { vp: VP };

test('쏘고 4초 뒤, 쏠 때 겨눈 자리에 한 번 떨어진다. 돌아서도, 걸어도, 강풍이 불어도 그대로다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out: any[] = []; for (const sky of ['clear', 'gale']) {
      only('none'); at(8, 180); __T.frames(5); V.air.hold(sky); __T.frames(60); log.length = 0; const spot = fire(8, 196); (window as any).clock = 0;
      const hit = fall((i) => { player.yaw += 0.03; player.pitch = -0.4; __T.walk(1, 0.3); }); __T.walk(0, 0); step(180); out.push({ sky, spot, hit, n: log.length, bottom: E.at(hit.x, hit.z) }); at(0, 20); __T.frames(60);
    } return out;
  });
  for (const { sky, spot, hit, n, bottom } of r) { console.log(`      ${sky}: ${hit.t.toFixed(2)}초, 겨눈 곳에서 ${Math.hypot(hit.x - spot[0], hit.z - spot[1]).toFixed(3)} m, 바닥 ${bottom} m`); assert.ok(Math.abs(hit.t - 4) < 0.04, sky + ' ' + hit.t); assert.ok(Math.hypot(hit.x - spot[0], hit.z - spot[1]) < 1e-6, spot + ''); assert.equal(n, 1); assert.ok(Math.abs(hit.r - 14) < 1e-9 && Math.abs(hit.d - 480) < 1e-9, hit.r + ' ' + hit.d); assert.ok(bottom <= -10.9, '바닥 ' + bottom); }
});

test('몸의 겉면까지 0 · 7 · 14 m에서 480 · 336 · 192, 그 밖은 0. 덜 충전하면 좁고 약하다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('fox'), R = InvasionRules.KINDS.fox.radius, out: any[] = []; for (const [d, c] of [[0, 1], [3.5, 1], [7, 1], [10.5, 1], [13.99, 1], [14.05, 1], [0, 0], [2.4, 0], [2.6, 0], [0, 0.5], [8.2, 0.5], [8.3, 0.5]]) {
      at(8, 180); __T.frames(3); const s = fire(8, 194, c), x = s[0] + (d > 0 ? d + R : 0); f.hp = f.max = 5000; let was = 0; const hit = fall(() => { pin(f, x, s[1]); f.tick = 0; f.wet = 0; was = f.hp; }); out.push([d, c, was - f.hp, hit.r, hit.d]); at(0, 20); __T.frames(20);
    } return out;
  });
  for (const [d, c, got, R, D] of r) { const want = d > R ? 0 : D * (1 - 0.6 * d / R); console.log(`      충전 ${c}, ${d} m: ${got.toFixed(1)} (셈 ${want.toFixed(1)}, 반지름 ${R})`); assert.ok(Math.abs(got - want) < 1.5, `${d} m ${got} ${want}`); }
  const full = (d: number) => r.find((q: number[]) => q[0] === d && q[1] === 1)![2]; assert.ok(Math.abs(full(0) - 480) < 0.5 && Math.abs(full(7) - 336) < 0.5 && Math.abs(full(13.99) - 192) < 0.5 && full(14.05) === 0);
});

test('분화구는 반지름 14 m, 깊이 11 m다. 바닥에서 여덟 방향으로 걸어 나오고, 떨어져도 다치지 않는다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none'); at(8, 180); __T.frames(5); const s = fire(8, 194); fall(() => { at(s[0] + 3, s[1]); }); V.field.hp = 100; let low = 0, hurt = 0; for (let i = 0; i < 240; i++) { __frame(); low = Math.min(low, player.pos.y - 1.7); hurt = Math.max(hurt, 100 - V.field.hp); }
    let wide = 0, deep = 0; for (let d = 0; d < 20; d += 0.25) for (let k = 0; k < 16; k++) { const h = E.at(s[0] + d * Math.sin(k * Math.PI / 8), s[1] + d * Math.cos(k * Math.PI / 8)); deep = Math.min(deep, h); if (h < -0.05) wide = Math.max(wide, d); }
    const out: number[][] = []; for (let k = 0; k < 8; k++) { at(s[0], s[1]); __T.frames(2); const y0 = player.pos.y - 1.7; player.yaw = k * Math.PI / 4; let i = 0, off = 0; for (; i < 60 * 15; i++) { __T.walk(-Math.sin(player.yaw), -Math.cos(player.yaw)); __frame(); off = Math.max(off, Math.abs(player.pos.y - 1.7 - E.at(player.pos.x, player.pos.z))); if (Math.hypot(player.pos.x - s[0], player.pos.z - s[1]) > 15) break; } __T.walk(0, 0); __T.frames(2); out.push([y0, Math.hypot(player.pos.x - s[0], player.pos.z - s[1]), i, off]); }
    return { low, hurt, wide, deep, steep: physEngine.digSteepest(), tiles: E.seen.tiles, waiting: E.seen.waiting, out };
  });
  console.log(`      깊이 ${-r.deep} m, 반지름 ${r.wide} m, 가파름 ${r.steep}, 묶음 ${r.tiles}, 나오기까지 ${r.out.map((o: number[]) => (o[2] / 60).toFixed(1)).join('·')}초`); assert.equal(r.deep, -11); assert.ok(Math.abs(r.wide - 14) <= 0.5, r.wide + ''); assert.ok(r.steep <= 32 && r.low < -9 && r.hurt === 0 && r.waiting === 0, JSON.stringify([r.steep, r.low, r.hurt, r.waiting])); for (const [y0, d, , off] of r.out) { assert.ok(y0 < -10.4, y0 + ''); assert.ok(d > 15, '갇힘 ' + d); assert.ok(off < 0.05, '땅에서 뜨거나 묻힘 ' + off); }
});

for (const [who, name] of [['giant', '이끼거인'], ['lord', '제방의 늪왕'], ['ancient', '나이테 기어가는 고목']] as const) test(`${name}의 몸 안에 떨어지면 배율을 뺀 피해가 480이고, 한 번만 맞는다`, PC, async (p) => {
  await enter(p, who);
  const r = await p.evaluate(() => {
    const f = boss(), k = InvasionRules.KINDS[f.kind], hp0 = f.hp, out: any = { hp0, max: f.max }; f.hp = 5000; const d = 16, l = Math.hypot(player.pos.x - f.x, player.pos.z - f.z) || 1; at(f.x + (player.pos.x - f.x) / l * d, f.z + (player.pos.z - f.z) / l * d); out.spot = fire(f.x, f.z);
    let was = 0, weak = 1, big = 0, last = 0; const each = () => { f.x = out.spot[0]; f.z = out.spot[1]; f.burn = 0; if (last - f.hp > 100) big++; last = f.hp; was = f.hp; weak = V.weak(f, 'lava'); }; last = f.hp; const hit = fall(each); out.got = was - f.hp; out.weak = weak; out.t = hit.t; const g = E.at(f.x, f.z), L = f.x + ',' + f.z; step(150, each); out.big = big; out.n = log.length; out.ground = [g, E.at(f.x, f.z), f.y - V.low(f.x, f.z), L]; out.r = k.radius; return out;
  });
  console.log(`      본래 체력 ${r.hp0}, 들어간 피해 ${r.got.toFixed(1)}, 배율 ${r.weak}, 배율을 빼면 ${(r.got / r.weak).toFixed(1)}. 밑의 땅 ${r.ground[1].toFixed(2)} m, 몸이 땅에서 ${r.ground[2].toFixed(2)} m`); assert.ok(Math.abs(r.got / r.weak - 480) < 1, r.got + ' / ' + r.weak); assert.equal(r.n, 1); assert.equal(r.big, 1, '크게 맞은 횟수'); assert.ok(Math.abs(r.ground[2]) < 0.05, '뜨거나 묻힘 ' + r.ground[2]);
});

test('구덩이 너머와 바닥을 겨눈 대로 겨누고, 적의 예고는 구덩이의 땅에 붙는다. 마을에 돌아가면 메워진다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const f = only('fox'); at(8, 180); __T.frames(3); const s = fire(8, 194); fall(() => pin(f, 60, 180)); step(60, () => pin(f, 60, 180)); const out: any = { aim: [], deep: E.deep };
    for (const [px, pz, tx, tz] of [[0, -15, 0, 0], [0, -15, 0, 6], [0, 0, 0, 9], [0, 0, 9, 0], [0, -8, 0, 8]]) { at(s[0] + px, s[1] + pz); const x = s[0] + tx, z = s[1] + tz; for (let i = 0; i < 12; i++) { const e = camera.position, y = E.at(x, z); player.yaw = Math.atan2(e.x - x, e.z - z); player.pitch = Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)); __frame(); } const a = V.aimAt(), q = V.spot(loadout[0]); out.aim.push([Math.hypot(a.x - x, a.z - z), a.y - E.at(a.x, a.z), Math.hypot(q.x - x, q.z - z)]); }
    at(s[0], s[1] - 3); out.marks = []; for (const [x, z] of [[0, 0], [5, 0], [0, 9]]) { pin(f, s[0] + x, s[1] + z); __T.frames(2); f.ax = f.x; f.az = f.z; f.act = 'windup'; f.t = 0.2; __frame(); const A = V.set.alarm; let best = 1e9, up = 0; for (let i = 0; i < A.g.instanceCount; i++) { const a = A.a.iA, b = A.a.iB, d = A.a.iD, l = Math.hypot(a[i * 4] - f.ax, a[i * 4 + 1] - f.az); if (l > best) continue; best = l; up = 0; for (let k = 0; k < 8; k++) { const u = Math.sin(k * Math.PI / 4) * a[i * 4 + 2], v = Math.cos(k * Math.PI / 4) * a[i * 4 + 2]; up = Math.max(up, Math.abs(b[i * 4 + 3] + d[i * 2] * u + d[i * 2 + 1] * v - E.at(a[i * 4] + u, a[i * 4 + 1] + v))); } } out.marks.push([best, up]); }
    at(0, 20); __T.frames(30); out.home = [E.any, E.deep, physEngine.digCount(), E.at(s[0], s[1])]; return out;
  });
  console.log('      겨눈 곳과의 거리 ' + r.aim.map((a: number[]) => a[0].toFixed(2) + '/' + a[2].toFixed(2)).join(' · ') + ' m, 예고가 땅에서 뜬 높이 ' + r.marks.map((m: number[]) => m[1].toFixed(2)).join(' · ') + ' m'); assert.equal(r.deep, 11); for (const [d, y, q] of r.aim) assert.ok(d < 0.6 && Math.abs(y) < 0.12 && q < 0.6, JSON.stringify(r.aim)); for (const [d, up] of r.marks) assert.ok(d < 0.1 && up < 0.9, JSON.stringify(r.marks)); assert.deepEqual(r.home, [false, 0, 0, 0]);
});

test('다음에 놓을 자리의 표시가 땅을 뚫고 발치에 비치지 않는다. 바닥이 보이면 바닥에 놓인다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    only('none'); at(8, 174); __T.frames(3); const flat = (): number => craftKit.mark.position.y, before = (__T.aim(8, 0, 196), __T.frames(2), flat()), s = fire(8, 196); fall(() => 0); step(60, () => 0); const out: any = { before, deep: E.deep, rows: [] };
    for (const [back, to] of [[22, 0], [18, 0], [15, 6], [15, 0], [12, 0], [3, 3]] as const) { at(s[0], s[1] - back); const x = s[0], z = s[1] + to; for (let i = 0; i < 12; i++) { const e = camera.position; player.yaw = Math.atan2(e.x - x, e.z - z); player.pitch = Math.atan2(back > 14 ? -e.y : V.low(x, z) - e.y, Math.hypot(x - e.x, z - e.z)); __frame(); }
      const m = craftKit.mark, e = camera.position, q = m.position, floor = V.low(q.x, q.z); let gap = 1e9; for (let i = 8; i < 100; i++) { const k = i / 100, y = e.y + (q.y - e.y) * k; gap = Math.min(gap, y - V.low(e.x + (q.x - e.x) * k, e.z + (q.z - e.z) * k)); } out.rows.push({ back, on: m.visible, up: q.y - 0.12 - floor, gap, y: q.y }); }
    return out;
  });
  console.log('      ' + r.rows.map((o: any) => `${o.back} m 뒤: 높이 ${o.y.toFixed(1)}(바닥에서 ${o.up.toFixed(1)}), 시선과 땅 사이 ${o.gap.toFixed(2)}`).join(' · ')); assert.equal(r.deep, 11); assert.ok(Math.abs(r.before - 0.12) < 0.02, '평지 ' + r.before);
  for (const o of r.rows) { assert.ok(o.on); assert.ok(o.gap > -0.25, `${o.back} m 뒤에서 표시가 땅에 ${-o.gap} m 가렸다`); assert.ok(o.y < 0.7, `${o.back} m 뒤에서 너무 높이 떴다 ${o.y}`); } assert.ok(r.rows[0].up > 1, '가려진 바닥에 그대로 있다'); assert.ok(r.rows.at(-1).up < 0.05, '보이는 바닥에서 떴다 ' + r.rows.at(-1).up);
});

test('유성만 바뀌었다. 다른 9서클 주문은 반지름도 때도 전과 같다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const g = Growth.state(), slots = g.bookSlots.slice(), have = Growth.available, out: any = {}; Growth.available = () => Growth.data.spells; try { for (const s of Growth.data.spells) if (s.circle === 9) { g.bookSlots[0] = s.id; const q = GrowthMagic.hooks.compile(0, null); out[s.id] = [q.radius, q.damage, q.fall || 0, !!q.crater]; } } finally { Growth.available = have; g.bookSlots.splice(0, 4, ...slots); } return out; });
  assert.deepEqual(r.s148, [[2.5, 11.5], 480, 4, true]); for (const id of ['s150', 's152', 's153', 's158']) assert.deepEqual(r[id], [[2.5, 10], id === 's150' ? 0 : 480 / 4.6, 0, false], id); /* 내 주변 주문은 480을 4.6초에 나눠 준다 */ assert.equal(Object.keys(r).length, 11); for (const id in r) if (id !== 's148') assert.deepEqual(r[id].slice(2), [0, false], id);
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t; let p: any; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
