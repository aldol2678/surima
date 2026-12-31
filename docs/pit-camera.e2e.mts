/* 9서클이 판 11 m 구덩이 안의 카메라: node docs/pit-camera.e2e.mts [이름 일부]
 * 마지막 유성의 분화구와 바닥 없는 밤의 그릇에서 같은 것을 본다. 평소의 카메라는 hero.e2e.js, 번쩍임은 arc-meteor.e2e.mts와 arc-night.e2e.mts가 본다. */
import assert from 'node:assert/strict';
import B from './invasion.bot.js';
import { ready, VP } from './meteor.bots.mts';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]), LOW = { vp: VP }, PORT = { vp: { width: 390, height: 844 }, touch: true };
/* 이름, 주문, 땅을 파는 셈, 터지는 때(초) */
const PITS: [string, string, 'crater' | 'bowl', number][] = [['유성의 분화구', 's148', 'crater', 4], ['바닥 없는 밤의 그릇', 's155', 'bowl', 4.5]];

/* 구덩이의 벽은 1 m마다 1.2 m씩 솟아, 벽을 등지면 카메라가 뒤로 물러날 자리가 없다. 띄우지 않으면 1.5 m 앞의 모자가 화면의 4분의 1을 덮는다 */
for (const [name, opt, most] of [['PC', LOW, 0.12], ['폰 세로', PORT, 0.2]] as [string, any, number][]) for (const [pit, id, kind] of PITS) test(`${pit} 안(${name}): 벽을 등져도 주인공이 앞을 가리지 않고 화면에 남는다. 겨누는 쪽은 그대로다. 구덩이 밖과 얕은 구덩이에서는 아무것도 하지 않는다`, opt, async (p) => {
  await ready(p, id); const r = await p.evaluate((kind: string) => {
    const C = HeroView.cam, X = 8, Z = 196, v = new THREE.Vector3(), gl = renderer.getContext(), W = gl.drawingBufferWidth, T = gl.drawingBufferHeight, pic = (): Uint8Array => { const b = new Uint8Array(W * T * 4); renderer.render(scene, camera); gl.readPixels(0, 0, W, T, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const hat = (): number[] => { v.set(player.pos.x, HeroView.root.y + 1.95, player.pos.z).project(camera); return [v.x, v.y]; }, hold = (x: number, z: number, pitch: number, yaw = Math.PI, n = 100): void => { at(x, z); for (let i = 0; i < n; i++) { V.field.hp = 100; player.pos.x = x; player.pos.z = z; player.vel.x = player.vel.z = 0; player.yaw = yaw; player.pitch = pitch; __frame(); } };
    const dig = (d: any): void => { V.earth.fill(); V.earth.dig([d], []); __T.frames(3); }, idle = (): number[] => [C.pit, C.lift];
    // 얕은 구덩이: 보통 주문의 것, 아주 조금 충전한 9서클의 것
    const others: number[][] = []; for (const d of [{ ...DigRules.crater({ x: X, z: Z }, 14), r: 3, deep: 1.2, most: 1.25, whole: false }, DigRules[kind]({ x: X, z: Z }, 2.5)]) { dig(d); hold(X, Z - d.r / 2, -0.1); others.push([E.at(X, Z - d.r / 2), ...idle()]); }
    dig(DigRules[kind]({ x: X, z: Z }, 14)); const outside: number[][] = []; for (const d of [14.2, 16, 22]) for (const yaw of [0, Math.PI]) { hold(X, Z - d, -0.1, yaw, 40); outside.push(idle()); }
    const inside: any[] = []; for (const [d, pitch] of [[4, -0.1], [7, -0.35], [7, -0.1], [9, -0.1]] as [number, number][]) {
      hold(X, Z - d, pitch); __draw(); const fade = HeroView.set.own.uFade, was = fade.value, g = HeroView.set.group; fade.value = 1; const a = pic(); g.visible = false; const b = pic(); g.visible = true; fade.value = was; let n = 0, mid = 0; for (let y = 0; y < T; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 24) { n++; if (Math.abs(x / W - 0.5) < 0.1 && Math.abs(y / T - 0.5) < 0.1) mid++; } }
      const dir = aimDir(); inside.push({ d, pitch, dist: C.dist, cover: n / W / T, mid, hat: hat(), low: C.y - V.low(C.x, C.z), aim: [Math.asin(dir.y) - pitch, dir.x] }); }
    hold(X, Z, -0.1); let off = 0, under = 9, i = 0; for (; i < 200 && Math.hypot(player.pos.x - X, player.pos.z - Z) < 13; i++) { V.field.hp = 100; player.yaw = Math.PI; player.pitch = -0.1; keys.KeyS = true; __frame(); if (C.pit > 0.5) { if (hat()[1]! < -1) off++; under = Math.min(under, C.y - V.low(C.x, C.z)); } } keys.KeyS = false; return { others, outside, inside, off, under, i };
  }, kind);
  for (const q of r.inside) console.log(`      ${pit}, ${name}, 가운데에서 ${q.d} m, 고개 ${q.pitch}: 거리 ${q.dist.toFixed(2)} m, 주인공이 가린 화면 ${(100 * q.cover).toFixed(1)}%, 모자 (${q.hat.map((v: number) => v.toFixed(2))})`); console.log(`      ${pit}, ${name}, 뒷걸음으로 벽을 오르는 ${r.i}프레임: 땅에서 가장 가까울 때 ${r.under.toFixed(2)} m`);
  assert.ok(r.others[0][0] < -0.3 && r.others[1][0] < -0.5, '구덩이가 있다 ' + r.others.map((q: number[]) => q[0])); assert.deepEqual([...r.others.map((q: number[]) => q.slice(1)), ...r.outside], new Array(8).fill([0, 0]));
  for (const q of r.inside) { assert.ok(q.cover < most, `가린 화면 ${q.cover}`); assert.equal(q.mid, 0, '조준점 둘레가 트여 있다'); assert.ok(q.hat[1] > -0.6 && Math.abs(q.hat[0]) < 0.6, `모자 ${q.hat}`); assert.ok(q.low > 0.25); assert.ok(Math.abs(q.aim[0]) < 1e-6 && Math.abs(q.aim[1]) < 1e-6, `겨눔 ${q.aim}`); } assert.equal(r.off, 0); assert.ok(r.i < 200 && r.under > 0, `땅속 ${r.under}`);
});

/* 싸우는 중이면 카메라가 6 m 뒤에 서고, 터질 때 0.9 m 더 밀린다. 그 자리가 솟은 둑 바로 뒤라, 막지 않으면 떨어지는 주인공 앞을 둑이 통째로 가린다 */
for (const [pit, id, , boom] of PITS) test(`${pit}: 터져서 떨어지는 동안에도 솟은 둑이 주인공을 가리지 않는다. 카메라는 땅속에 들어가지 않는다`, LOW, async (p) => {
  await ready(p, id); const r = await p.evaluate((boom: number) => {
    const X = 8, Z = 196, C = HeroView.cam, out: any[] = []; for (const [d, dt] of [[13, 1000 / 60], [12, 1000 / 60], [12, 50], [10, 1000 / 60], [8, 1000 / 60]] as [number, number][]) {
      V.earth.fill(); only('fox', X + 4, Z + 6); at(X, Z - d); __T.frames(60); fire(X, Z); let n = 0, hid = 0, under = 9, far = 0; while (now() < boom + 1.9 && H.live) {
        V.field.hp = 100; V.field.calm = 0; __frame(dt); if (now() < boom) continue; const c = camera.position, R = HeroView.root; n++; far = Math.max(far, C.dist); under = Math.min(under, c.y - V.low(c.x, c.z)); let shut = false; for (let i = 0; i < 80; i++) { const t = (i / 80) ** 2; if (V.low(c.x + (R.x - c.x) * t, c.z + (R.z - c.z) * t) > c.y + (R.y + 1 - c.y) * t) shut = true; } if (shut) hid++; }
      while (H.live) __frame(); out.push({ d, dt, n, hid, under, far }); } return out;
  }, boom);
  for (const q of r) console.log(`      ${pit}, ${q.d} m에서 ${Math.round(1000 / q.dt)}fps로: ${q.n}프레임 가운데 둑에 가린 것 ${q.hid}, 땅에서 가장 가까울 때 ${q.under.toFixed(2)} m, 가장 멀리 ${q.far.toFixed(1)} m`);
  for (const q of r) { assert.ok(q.n > 20 && q.far > 5.5, '싸우는 중의 카메라'); assert.equal(q.hid, 0, `${q.d} m`); assert.ok(q.under > 0.05, `${q.d} m, ${q.under}`); }
});

/* 벽 앞에서 반씩 좁혀 찾거나 어깨가 땅에 묻히면 거리가 0이 되어, 벽을 오르는 내내 화면이 몸속에 있었다. 가장자리에서는 발치를 다 보여 주려고 1 m까지 당기면 오히려 앞이 가린다 */
for (const [pit, id, kind] of PITS) test(`${pit}: 걸어 들어가 건너편 벽을 올라 나오는 내내 몸에 붙지 않고 주인공이 보인다. 가장자리에서도 물러서 있다`, LOW, async (p) => {
  await ready(p, id); const r = await p.evaluate((kind: string) => {
    const X = 8, Z = 196, C = HeroView.cam, v = new THREE.Vector3(); only('none'); V.earth.fill(); V.earth.dig([DigRules[kind]({ x: X, z: Z }, 14)], []);
    const set = (): void => { V.field.hp = 100; V.field.calm = 9; player.yaw = Math.PI; player.pitch = -0.1; }, rel = (): number[] => [camera.position.x - player.pos.x, camera.position.y - player.pos.y, camera.position.z - player.pos.z];
    // 허리(1 m)가 땅에 가리는가
    const hid = (): boolean => { const c = camera.position, R = HeroView.root; for (let i = 0; i < 80; i++) { const t = (i / 80) ** 2; if (V.low(c.x + (R.x - c.x) * t, c.z + (R.z - c.z) * t) > c.y + (R.y + 1 - c.y) * t) return true; } return false; };
    at(X, Z - 19); set(); __T.frames(40); let was = rel(), jump = 0, near = 9, under = 9, shut = 0, off = 0, n = 0; for (; n < 260 && player.pos.z < Z + 17; n++) { set(); keys.KeyW = true; __frame(); const q = rel(); jump = Math.max(jump, Math.hypot(q[0]! - was[0]!, q[1]! - was[1]!, q[2]! - was[2]!)); was = q; near = Math.min(near, C.dist); under = Math.min(under, camera.position.y - V.low(camera.position.x, camera.position.z)); if (hid()) shut++; v.set(HeroView.root.x, HeroView.root.y + 1.95, HeroView.root.z).project(camera); if (v.y < -1 || Math.abs(v.x) > 1) off++; } keys.KeyW = false; const end = player.pos.z - Z;
    const edge: number[][] = []; for (const d of [13, 13.6]) { at(X, Z - d); for (let i = 0; i < 150; i++) { set(); player.pos.x = X; player.pos.z = Z - d; __frame(); } edge.push([d, C.dist, hid() ? 1 : 0]); }
    return { n, end, jump, near, under, shut, off, edge };
  }, kind);
  console.log(`      ${pit}: ${r.n}프레임, 가장 가까울 때 ${r.near.toFixed(2)} m, 한 프레임에 가장 크게 ${r.jump.toFixed(2)} m, 땅에서 ${r.under.toFixed(2)} m, 허리가 가린 프레임 ${r.shut}, 모자가 벗어난 프레임 ${r.off}, 가장자리 ${r.edge.map((q: number[]) => `${q[0]} m에서 ${q[1]!.toFixed(1)} m`).join(', ')}`);
  assert.ok(r.end > 14, `건너편으로 나왔다 ${r.end}`); assert.ok(r.near > 1.5, `가장 가까울 때 ${r.near}`); assert.ok(r.jump < 2.5, `튐 ${r.jump}`); assert.ok(r.under > 0.15, `땅 위 ${r.under}`); assert.ok(r.shut < 6 && r.off < 9, `가린 ${r.shut}, 벗어난 ${r.off}`);
  for (const q of r.edge) assert.ok(q[1] > 1.5 && !q[2], `가장자리 ${q}`);
});

/* 띄울 높이를 고를 때와 실제로 설 때의 거리가 다르면, 가장자리에서 고개를 드는 동안 주인공이 2초 가까이 화면 아래로 빠졌다 */
for (const [name, opt] of [['PC', LOW], ['폰 세로', PORT]] as [string, any][]) for (const [pit, id, kind] of PITS) test(`${pit}(${name}): 어디에 서서 고개를 오르내리고 둘러봐도 주인공이 화면에 있고 땅에 가리지 않는다`, opt, async (p) => {
  await ready(p, id); const r = await p.evaluate((kind: string) => {
    const X = 8, Z = 196, v = new THREE.Vector3(), out: number[][] = []; only('none'); V.earth.fill(); V.earth.dig([DigRules[kind]({ x: X, z: Z }, 14)], []);
    for (const d of [7, 11, 12, 12.5, 12.8, 13, 13.3]) { const step = (yaw: number, pitch: number): void => { V.field.hp = 100; V.field.calm = 9; player.yaw = yaw; player.pitch = pitch; player.pos.x = X; player.pos.z = Z - d; __frame(); }; at(X, Z - d); for (let i = 0; i < 90; i++) step(Math.PI, -0.35);
      let off = 0, hid = 0; for (let i = 0; i < 480; i++) { step(i < 240 ? Math.PI : Math.PI + 0.9 * Math.sin((i - 240) * Math.PI / 120), i < 240 ? -0.1 - 0.3 * Math.cos(i * Math.PI / 120) : -0.1); const R = HeroView.root, c = camera.position; v.set(R.x, R.y + 1.95, R.z).project(camera); if (v.y < -1 || Math.abs(v.x) > 1 || v.z > 1) off++; for (let k = 0; k < 80; k++) { const t = (k / 80) ** 2; if (V.low(c.x + (R.x - c.x) * t, c.z + (R.z - c.z) * t) > c.y + (R.y + 1.3 - c.y) * t) { hid++; break; } } } out.push([d, off, hid]); } return out;
  }, kind);
  console.log(`      ${pit}, ${name}: 480프레임 가운데 화면 밖/가린 것 ${r.map((q: number[]) => `${q[0]} m ${q[1]}/${q[2]}`).join(', ')}`); for (const q of r) assert.deepEqual([q[1], q[2]], [0, 0], `${q[0]} m`);
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, t0 = Date.now(); let p: any; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log(`확인  ${name} (${((Date.now() - t0) / 1000).toFixed(0)}초)`); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 1200)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length || !ok ? 1 : 0);
})();
