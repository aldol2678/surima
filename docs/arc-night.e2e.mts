/* 바닥 없는 밤의 연출이 실제 게임과 맞물리는지 확인한다: node docs/arc-night.e2e.mts [이름 일부]
 * 판정과 땅은 night.e2e.mts가 본다. 여기서는 그림이 게임의 시각을 따라가는지, 하늘이 꺼지는지, 압축이 어둡고 조용한지, 번쩍임과 적의 예고, 끝나거나 끊긴 뒤에 남는 것이 없는지를 유성(arc-meteor.e2e.mts)과 같은 자로 잰다. 멋있는지, 폰에서 빠른지는 재지 않는다. */
import assert from 'node:assert/strict';
import B from './invasion.bot.js';
import { ready as into, VP } from './meteor.bots.mts';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]), ready = (p: any) => into(p, 's155');
const LOW = { vp: VP }, HIGH = { vp: VP, gfx: { v: 1, preset: 'custom', shadows: false, particles: 1, resolution: 1, fpsCap: 60 } }, WAYS = [['높음', HIGH, false], ['낮음+눈 보호', LOW, true]] as [string, any, boolean][];

for (const ms of [1000 / 60, 34, 77]) test(`${Math.round(1000 / ms)}fps에서도 그림이 터지는 순간과 방출의 피해가 들어가는 순간이 같은 프레임이다`, LOW, async (p) => {
  await ready(p); const r = await p.evaluate((ms: number) => {
    const cues: any[] = [], real = ArcVoice.night; ArcVoice.night = (s: any, c: any) => { cues.push(c.name); real(s, c); }; const spot = fire(8, 196); (window as any).clock = 0; log.length = 0; let gap = 0, was = -1; const seen: any[] = [], T = ArcNightRules.T, S = ArcCast.last, plan = loadout[0];
    for (let i = 0; i < 1200 && H.live; i++) { (window as any).clock += ms / 1000; V.field.hp = 100; const n = log.length; __frame(ms); const told = H.show?.clock(); if (told > 0) gap = Math.max(gap, Math.abs(now() - told)); if (log.length > n) seen.push({ was, t: now(), d: log[n].d, bottom: E.at(log[n].x, log[n].z) }); was = now(); } ArcVoice.night = real;
    return { cues, gap, seen, hit: log[0], spot, at: S.target, r: S.r, same: [T.burst, T.pull, T.shut], want: [NightRules.T.burst, NightRules.T.pull, NightRules.T.shut], ticks: NightRules.T.ticks, arc: plan.arc, live: H.live };
  }, ms); const slack = Math.min(0.05, ms / 1000) + 0.02;
  assert.equal(r.arc, 'night'); assert.deepEqual(r.same, r.want, '게임과 그림의 때가 같은 값이다'); assert.equal(r.seen.length, 6); for (const [i, t] of [...r.ticks, 4.5].entries()) assert.ok(r.seen[i].was < t + 0.003 && r.seen[i].t >= t - 0.004 && r.seen[i].t < t + slack, `${t}초의 피해가 들어간 프레임의 그림 ${r.seen[i].was} → ${r.seen[i].t}초`);
  assert.ok(r.seen[4].bottom === 0 && r.seen[5].bottom < -10.9, '땅은 터지는 프레임에 꺼진다'); assert.ok(r.gap <= ms / 1000 + 0.005, `어긋남 ${r.gap}`); assert.deepEqual([r.at.x, r.at.z, r.r], [r.spot[0], r.spot[1], r.hit.r]); assert.deepEqual(r.cues, ['begin', 'pull', 'hush', 'burst', 'slide']); assert.equal(r.live, false); console.log(`      그림과 게임의 어긋남 최대 ${(r.gap * 1000).toFixed(1)} ms, 방출 앞 프레임 ${r.seen[5].was.toFixed(3)}초, 방출 프레임 ${r.seen[5].t.toFixed(3)}초`);
});

for (const [name, opt, calm] of WAYS) test(`하늘이 꺼진다(${name}): 별은 구멍 쪽부터 사라지고, 압축에서는 하늘이 완전히 검다. 압축은 화면에서 가장 어둡고 방출은 가장 밝다`, opt, async (p) => {
  await ready(p); const r = await p.evaluate((calm: boolean) => {
    Settings.set('eyes.flash', calm); __T.aim(8, 12, 196); __frame(); const sky = (s: any): number => { let n = 0, m = 0; for (let y = Math.floor(s.H * 0.93); y < s.H; y++) for (let x = 0; x < s.W; x++) { const i = (y * s.W + x) * 4; m = Math.max(m, s.b[i], s.b[i + 1], s.b[i + 2]); n += Math.max(s.b[i], s.b[i + 1], s.b[i + 2]) > 40 ? 1 : 0; } return n + m / 1000; };
    const lum: any = {}, up: any = {}; { const s = shot(); lum.day = light(s).c[0]; up.day = sky(s); } fire(8, 196); player.pitch = 0.1; for (const t of [0.5, 2.6, 3.95, 4.2, 4.56, 5, 7]) { until(t); player.pitch = 0.1; const s = shot(); lum[t] = light(s).c[0]; up[t] = sky(s); } until(99); __T.frames(30); player.pitch = 0.1; up.after = sky(shot()); Settings.set('eyes.flash', false); return { lum, up };
  }, calm); const L = r.lum, U = r.up; console.log('      화면의 밝기 ' + Object.entries(L).map(([t, v]) => `${t} ${(100 * (v as number)).toFixed(1)}%`).join(' · ')); console.log('      하늘에 남은 빛(칸) ' + Object.entries(U).map(([t, v]) => `${t} ${Math.floor(v as number)}`).join(' · '));
  assert.ok(L['0.5'] < 0.5 * L.day && L['4.2'] < 0.5 * L['2.6'] && L['4.2'] < 0.03, '압축이 어둡다'); assert.ok(L['4.56'] > 6 * L['4.2'] && L['4.56'] >= Math.max(L['0.5'], L['2.6'], L['5']), '방출이 가장 밝다'); assert.ok(Math.floor(U['2.6']) > 20, '흡입에서는 끌려가는 별이 보인다'); for (const t of ['3.95', '4.2']) assert.equal(Math.floor(U[t]), 0, `${t}초의 하늘에 빛이 남았다`); assert.ok(Math.floor(U['5']) > 20, '별이 돌아온다'); assert.ok(Math.abs(U.after - U.day) < 0.03 * U.day, '하늘이 게임의 것으로 돌아온다');
});

test('압축: 효과음의 문이 6%까지, 음악이 0까지 닫히고, 새로 나는 소리는 가는 이명 하나뿐이다. 방출에서 다시 열린다. 도중에 끊겨도 소리는 돌아온다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const K = DungeonView.kit, rows: any[] = [], keep: any = {}; for (const n of ['tone', 'hiss', 'bell']) { keep[n] = K[n]; K[n] = (...a: any[]) => { rows.push([n, now(), a[0]]); return keep[n](...a); }; } const gate: [string, number, number][] = [], st = Settings.still, dm = Music.dim; Settings.still = (k: number, s: number) => { gate.push(['효과음', k, now()]); st(k, s); }; Music.dim = (a: any, k: number, s: number) => { gate.push(['음악', k, now()]); dm(a, k, s); };
    fire(8, 196); until(99); const full = gate.slice(), made = rows.slice(); gate.length = 0; __T.frames(40); at(8, 20); __T.frames(30); at(8, 178); __T.frames(30); fire(8, 196); until(3.9); V.goHome(); __T.frames(3); const cut = [H.live, gate.map(g => g[1])]; Object.assign(K, keep); Settings.still = st; Music.dim = dm; return { full, made, cut };
  });
  assert.deepEqual(r.full.map((g: any) => [g[0], g[1]]), [['효과음', 0.06], ['음악', 0], ['효과음', 1], ['음악', 1]]); assert.ok(Math.abs(r.full[0][2] - 3.5) < 0.03 && Math.abs(r.full[2][2] - 4.5) < 0.03); assert.deepEqual(r.made.filter((m: any) => m[1] > 3.6 && m[1] < 4.47), [], '압축에 새 소리가 없다'); assert.equal(r.made.filter((m: any) => m[1] >= 3.49 && m[1] < 3.56 && m[0] === 'tone' && m[2] > 2000).length, 1); assert.ok(r.made.filter((m: any) => m[1] >= 4.5 && m[1] < 4.55).length > 4); assert.deepEqual(r.cut, [false, [0.06, 0, 1, 1]]);
});

const FLASH = (r: any): string => `1초에 밝기가 뒤집힌 횟수 최대 ${r.top}번(여섯 번이 번쩍임 셋), 넘은 칸 ${r.bad}/144, 넘은 자리가 모인 넓이 ${(100 * r.area).toFixed(0)}%(한도 25%), 하얀 화면 최대 ${(100 * r.white).toFixed(0)}%`;
const steady = (r: any): void => { assert.equal(r.bad, 0, `1초에 세 번 넘게 번쩍이는 칸 ${r.bad}`); assert.ok(r.area <= 0.25, `번쩍이는 자리가 모인 넓이 ${r.area}`); };
for (const [name, opt, calm] of WAYS) test(`${name}: 구멍의 고리와 방출이 보이고 자리가 모자라지 않는다. 처음부터 끝까지 1초에 세 번 넘게 번쩍이지 않는다`, { ...opt, vp: { width: 320, height: 180 } }, async (p) => {
  await ready(p); const r = await p.evaluate((calm: boolean) => {
    Settings.set('eyes.flash', calm); __T.frames(3); fire(8, 196); const rows: number[][] = [light(shot(), 32, 18, 1).c]; let white = 0, most = 0, lost = 0, calls = 0, n = 0, glow = 0, ring = 0, over: number[] = [];
    while (H.live && n++ < 700) { V.field.hp = 100; const g = light(shot(), 32, 18, 1), s = ArcCast.stats(); rows.push(g.c); white = Math.max(white, g.white); most = Math.max(most, s.motes); lost = Math.max(lost, ...s.lost); calls = Math.max(calls, s.calls); if (now() > 2.5 && now() < 3.4) ring = Math.max(ring, ...g.c.slice(32 * 8)); if (now() > 4.5 && now() < 4.7) glow = Math.max(glow, ...g.c); if (now() < 4.45) over.push(Math.max(...g.c)); }
    Settings.set('eyes.flash', false); return { ...flicker(rows), grade: ArcCast.grade, frames: rows.length, white, most, lost, calls, ring, glow, before: Math.max(...over), cap: ArcNightRules.GRADES[ArcCast.grade].motes };
  }, calm);
  console.log(`      ${r.grade}: 입자 최대 ${r.most}/${r.cap}, 그리기 ${r.calls}, ${FLASH(r)} (${r.frames}장면), 고리 ${(100 * r.ring).toFixed(0)}%, 방출 ${(100 * r.glow).toFixed(0)}%`);
  assert.equal(r.grade, calm ? 'low' : 'high'); assert.ok(r.most <= r.cap + 7 && r.lost === 0 && r.calls <= 10, `${r.most} ${r.lost} ${r.calls}`); steady(r); assert.ok(r.ring > 0.08, `고리 ${r.ring}`); assert.ok(r.glow > 0.4, `방출 ${r.glow}`); if (calm) assert.ok(r.white < 0.15, `눈 보호의 하얀 화면 ${r.white}`);
});

/* 판정 반지름은 14 m다. 그 안에 서면 시전자는 꺼지는 땅과 함께 내려가고, 둘레의 표식과 둑과 물결이 렌즈 앞을 지난다. 멀리서만 재면 이 번쩍임을 놓친다. 가만히 서면 7 m까지 끌려 들어가고, 걸어서는 구멍 밑까지 간다. 거기서는 도는 고리와 나선이 화면을 채우므로 흡입부터 본다 */
for (const [name, opt, calm, d, vp, from] of [['12 m, 높음', HIGH, false, 12, [320, 180], 3.4], ['10 m, 높음', HIGH, false, 10, [320, 180], 3.4], ['10 m, 낮음+눈 보호', LOW, true, 10, [320, 180], 3.4], ['12 m, 낮음, 세로 화면', LOW, false, 12, [180, 320], 3.4], ['구멍 밑 1 m, 높음', HIGH, false, 1, [320, 180], 2.2]] as [string, any, boolean, number, number[], number][]) test(`반지름 안(${name})에 서 있어도 1초에 세 번 넘게 번쩍이지 않는다`, { ...opt, vp: { width: vp[0], height: vp[1] } }, async (p) => {
  await ready(p); const r = await p.evaluate(([calm, d, from]: [boolean, number, number]) => {
    Settings.set('eyes.flash', calm); at(8, 196 - d); __T.frames(30); fire(8, 196); until(from); const rows: number[][] = []; let white = 0, glow = 0, before = 0; while (H.live && now() < 5.7) { V.field.hp = 100; const g = light(shot(), 32, 18, 1); rows.push(g.c); white = Math.max(white, g.white); if (now() < 4.49) before = Math.max(before, ...g.c); else glow = Math.max(glow, ...g.c); }
    Settings.set('eyes.flash', false); return { ...flicker(rows), white, glow, before, frames: rows.length };
  }, [calm, d, from]); console.log(`      ${FLASH(r)} (${r.frames}장면), 방출 ${(100 * r.glow).toFixed(0)}%`); steady(r); assert.ok(r.frames > 130 && r.glow > 0.5 && r.glow > r.before, `방출 ${r.glow} ${r.before}`);
});

test('코앞 6 m에 열어도 화면의 절반 넘게 하얘지지 않는다. 눈 보호에서는 거의 하얘지지 않는다', { ...HIGH, vp: { width: 320, height: 180 } }, async (p) => {
  await ready(p); const r = await p.evaluate(() => { const out: number[] = []; for (const calm of [false, true]) { Settings.set('eyes.flash', calm); at(8, 178); __T.frames(30); fire(8, 184); until(4.3); let top = 0; while (H.live && now() < 5.2) { V.field.hp = 100; __frame(); top = Math.max(top, light(shot()).white); } out.push(top); until(99); at(0, 20); __T.frames(90); } Settings.set('eyes.flash', false); return out; });
  console.log(`      하얀 화면 최대 ${(100 * r[0]).toFixed(0)}%, 눈 보호 ${(100 * r[1]).toFixed(0)}%`); assert.ok(r[0] < 0.5 && r[1] < 0.15, r + '');
});

/* 재는 법은 meteor.bots.mts의 warns에 있다. 먼저 끌림의 밖에서, 그릇의 둑 바로 앞에 놓인 예고를 본다. 다음은 어두워진 나선의 땅 위로 지나가는 예고다: 끌리는 적은 돌진을 멈추므로, 끌림 바로 밖에 선 뿔멧이 구멍 앞 5 m를 가로지르게 둔다. 방출 뒤에는 그 땅이 꺼지므로 거기는 압축까지만 본다 */
for (const [name, opt, calm] of WAYS) for (const [where, tx, tz, times] of [['끌림 밖', 8, 201, [0.5, 1.9, 3, 3.7, 4.2, 4.45, 4.52, 4.6, 4.8, 5.5]], ['끌림 안', 16, 190, [0.5, 1.9, 3, 3.7, 4.2, 4.45]]] as [string, number, number, number[]][]) test(`적의 예고(${name}, ${where}): 하늘이 꺼진 동안에도, 압축에도, 방출에도 돌진 예고가 읽힌다`, opt, async (p) => {
  await ready(p); const r = await p.evaluate(([calm, tx, tz, times]: any) => { Settings.set('eyes.flash', calm); const r = warns(times, tx, tz); Settings.set('eyes.flash', false); return r; }, [calm, tx, tz, times]);
  assert.ok(r, '뿔멧이 없다'); console.log('      구별되는 예고: ' + r.rows.map((q: any) => `${q[0]}초 ${(100 * q[2]).toFixed(0)}%`).join(' · ')); assert.equal(r.same, 0, '멈춘 그림은 두 번 그려도 같다'); for (const [t, px, keep] of r.rows) { assert.ok(px > 300, `${t}초 예고가 ${px}칸뿐이다`); assert.ok(keep > 0.6, `${t}초 예고가 ${(keep * 100).toFixed(0)}%만 구별된다`); }
});

test('끌림의 둘레와 주인공은 압축에서도 보인다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const pic = (): Uint8Array => { renderer.render(scene, camera); const gl = renderer.getContext(), W = gl.drawingBufferWidth, T = gl.drawingBufferHeight, b = new Uint8Array(W * T * 4); gl.readPixels(0, 0, W, T, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }, out: any[] = [];
    fire(8, 196); for (const t of [1.2, 3, 4.2]) { until(t); __draw(); const u = H.kit.u.uGround.value, was = u.w, a = pic(); u.w = 0; const b = pic(); u.w = was; let px = 0; for (let i = 0; i < a.length; i += 4) if (Math.hypot(a[i]! - b[i]!, a[i + 1]! - b[i + 1]!, a[i + 2]! - b[i + 2]!) > 24) px++; const v = player.pos.clone().project(camera), gl = renderer.getContext(), W = gl.drawingBufferWidth, T = gl.drawingBufferHeight, x0 = Math.round((v.x + 1) / 2 * W), y0 = Math.round((v.y + 1) / 2 * T) - 25; let hero = 0; for (let y = y0 - 25; y < y0 + 25; y++) for (let x = x0 - 12; x < x0 + 12; x++) { const i = (y * W + x) * 4; hero = Math.max(hero, a[i]! + a[i + 1]! + a[i + 2]!); } out.push([t, px, hero]); } return out;
  }); console.log('      둘레가 바꾸는 칸 · 주인공의 가장 밝은 칸: ' + r.map((q: any) => `${q[0]}초 ${q[1]}칸 ${q[2]}`).join(' · ')); for (const [t, px, hero] of r) { assert.ok(px > 250, `${t}초 둘레 ${px}칸`); assert.ok(hero > 90, `${t}초 주인공 ${hero}`); }
});

/* 그릇의 벽은 1 m마다 1.2 m씩 솟아, 벽을 등지면 카메라가 뒤로 물러날 자리가 없다. 띄우지 않으면 1.5 m 앞의 모자가 화면의 4분의 1을 덮는다 */
for (const [name, opt, most] of [['PC', LOW, 0.12], ['폰 세로', { vp: { width: 390, height: 844 }, touch: true }, 0.2]] as [string, any, number][]) test(`그릇 안의 카메라(${name}): 벽을 등져도 주인공이 앞을 가리지 않고 화면에 남는다. 겨누는 쪽은 그대로다. 그릇 밖과 다른 구덩이에서는 아무것도 하지 않는다`, opt, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const C = HeroView.cam, X = 8, Z = 196, v = new THREE.Vector3(), gl = renderer.getContext(), W = gl.drawingBufferWidth, T = gl.drawingBufferHeight, pic = (): Uint8Array => { const b = new Uint8Array(W * T * 4); renderer.render(scene, camera); gl.readPixels(0, 0, W, T, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const hat = (): number[] => { v.set(player.pos.x, HeroView.root.y + 1.95, player.pos.z).project(camera); return [v.x, v.y]; }, hold = (x: number, z: number, pitch: number, yaw = Math.PI, n = 100): void => { at(x, z); for (let i = 0; i < n; i++) { V.field.hp = 100; player.pos.x = x; player.pos.z = z; player.vel.x = player.vel.z = 0; player.yaw = yaw; player.pitch = pitch; __frame(); } };
    const dig = (d: any): void => { V.earth.fill(); V.earth.dig([d], []); __T.frames(3); }, idle = (): number[] => [C.pit, C.lift];
    // 다른 구덩이: 유성의 분화구, 보통 주문의 구덩이, 충전하지 않은 얕은 그릇
    const others: number[][] = []; for (const d of [DigRules.crater({ x: X, z: Z }, 14), { ...DigRules.crater({ x: X, z: Z }, 14), r: 3, deep: 1.2, most: 1.25, whole: false }, DigRules.bowl({ x: X, z: Z }, 2.5)]) { dig(d); hold(X, Z - d.r / 2, -0.1); others.push([E.at(X, Z - d.r / 2), ...idle()]); }
    dig(DigRules.bowl({ x: X, z: Z }, 14)); const outside: number[][] = []; for (const d of [14.2, 16, 22]) for (const yaw of [0, Math.PI]) { hold(X, Z - d, -0.1, yaw, 40); outside.push(idle()); }
    const inside: any[] = []; for (const [d, pitch] of [[4, -0.1], [7, -0.35], [7, -0.1], [9, -0.1]] as [number, number][]) {
      hold(X, Z - d, pitch); __draw(); const fade = HeroView.set.own.uFade, was = fade.value, g = HeroView.set.group; fade.value = 1; const a = pic(); g.visible = false; const b = pic(); g.visible = true; fade.value = was; let n = 0, mid = 0; for (let y = 0; y < T; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 24) { n++; if (Math.abs(x / W - 0.5) < 0.1 && Math.abs(y / T - 0.5) < 0.1) mid++; } }
      const dir = aimDir(); inside.push({ d, pitch, dist: C.dist, cover: n / W / T, mid, hat: hat(), low: C.y - V.low(C.x, C.z), aim: [Math.asin(dir.y) - pitch, dir.x] }); }
    hold(X, Z, -0.1); let off = 0, under = 9, i = 0; for (; i < 200 && Math.hypot(player.pos.x - X, player.pos.z - Z) < 13; i++) { V.field.hp = 100; player.yaw = Math.PI; player.pitch = -0.1; keys.KeyS = true; __frame(); if (C.pit > 0.5) { if (hat()[1]! < -1) off++; under = Math.min(under, C.y - V.low(C.x, C.z)); } } keys.KeyS = false; return { others, outside, inside, off, under, i };
  });
  for (const q of r.inside) console.log(`      ${name}, 가운데에서 ${q.d} m, 고개 ${q.pitch}: 거리 ${q.dist.toFixed(2)} m, 주인공이 가린 화면 ${(100 * q.cover).toFixed(1)}%, 모자 (${q.hat.map((v: number) => v.toFixed(2))})`); console.log(`      뒷걸음으로 벽을 오르는 ${r.i}프레임: 땅에서 가장 가까울 때 ${r.under.toFixed(2)} m`);
  assert.ok(r.others[0][0] < -7 && r.others[1][0] < -0.3 && r.others[2][0] < -0.5, '구덩이가 있다 ' + r.others.map((q: number[]) => q[0])); assert.deepEqual([...r.others.map((q: number[]) => q.slice(1)), ...r.outside], new Array(9).fill([0, 0]));
  for (const q of r.inside) { assert.ok(q.cover < most, `가린 화면 ${q.cover}`); assert.equal(q.mid, 0, '조준점 둘레가 트여 있다'); assert.ok(q.hat[1] > -0.6 && Math.abs(q.hat[0]) < 0.6, `모자 ${q.hat}`); assert.ok(q.low > 0.25); assert.ok(Math.abs(q.aim[0]) < 1e-6 && Math.abs(q.aim[1]) < 1e-6, `겨눔 ${q.aim}`); } assert.equal(r.off, 0); assert.ok(r.i < 200 && r.under > 0, `땅속 ${r.under}`);
});

/* 싸우는 중이면 카메라가 6 m 뒤에 서고, 터질 때 0.9 m 더 밀린다. 그 자리가 솟은 둑 바로 뒤라, 막지 않으면 떨어지는 주인공 앞을 둑이 통째로 가린다 */
test('터져서 그릇으로 떨어지는 동안에도 둑이 주인공을 가리지 않는다. 카메라는 땅속에 들어가지 않는다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const X = 8, Z = 196, C = HeroView.cam, out: any[] = []; for (const [d, dt] of [[13, 1000 / 60], [12, 1000 / 60], [12, 50], [10, 1000 / 60], [8, 1000 / 60]] as [number, number][]) {
      V.earth.fill(); only('fox', X + 4, Z + 6); at(X, Z - d); __T.frames(60); fire(X, Z); let n = 0, hid = 0, under = 9, far = 0; while (now() < 6.4 && H.live) {
        V.field.hp = 100; V.field.calm = 0; __frame(dt); if (now() < 4.5) continue; const c = camera.position, R = HeroView.root; n++; far = Math.max(far, C.dist); under = Math.min(under, c.y - V.low(c.x, c.z)); let shut = false; for (let i = 0; i < 80; i++) { const t = (i / 80) ** 2; if (V.low(c.x + (R.x - c.x) * t, c.z + (R.z - c.z) * t) > c.y + (R.y + 1 - c.y) * t) shut = true; } if (shut) hid++; }
      while (H.live) __frame(); out.push({ d, dt, n, hid, under, far }); } return out;
  });
  for (const q of r) console.log(`      ${q.d} m에서 ${Math.round(1000 / q.dt)}fps로: ${q.n}프레임 가운데 둑에 가린 것 ${q.hid}, 땅에서 가장 가까울 때 ${q.under.toFixed(2)} m, 가장 멀리 ${q.far.toFixed(1)} m`);
  for (const q of r) { assert.ok(q.n > 20 && q.far > 5.5, '싸우는 중의 카메라'); assert.equal(q.hid, 0, `${q.d} m`); assert.ok(q.under > 0.05, `${q.d} m, ${q.under}`); }
});

test('블링크는 어느 때나 나가고, 몸짓을 끊고, 마법은 그 자리에서 그대로 이어진다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const out: any[] = []; for (const t of [0.3, 1.2, 2.5, 3.6, 4.3, 4.6, 5.5]) { at(8, 176); player.vel.set(0, 0, 0); __T.frames(20); fire(8, 196); log.length = 0; until(t); const from = player.pos.clone(); V.field.dodgeRest = 0; mana = 100; const e = V.roll(); __frame(); const d = Math.hypot(player.pos.x - from.x, player.pos.z - from.z), n = now(); __frame(); const on = H.live && now() > n, S = ArcCast.last; until(99); out.push([t, e?.kind, +d.toFixed(1), on, log.length, S.target.x === log[0]?.x, S.target.z === log[0]?.z]); at(0, 20); __T.frames(80); } return out;
  }); for (const [t, kind, d, on, n, x, z] of r) { assert.equal(kind, 'blink', `${t}초`); assert.ok(d > 1.9, `${t}초 ${d} m`); assert.deepEqual([on, n, x, z], [true, t > 4.5 ? 6 : 6, true, true], `${t}초`); }
});

test('끝난 뒤에 남는 것이 없다: 하늘·해·빛은 게임의 것으로 돌아오고, 거듭 쏴도 그림 장치의 자원이 늘지 않는다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const was = look(), mem: number[][] = []; for (let i = 0; i < 4; i++) { at(8, 178); __T.frames(10); fire(8 + i * 0.01, 196); let n = 0; while (H.live && n++ < 800) { V.field.hp = 100; if (n % 40 === 0) __draw(); else __frame(); } at(0, 20); __T.frames(80); __draw(); mem.push([renderer.info.memory.geometries, renderer.info.memory.textures, renderer.info.programs.length]); } at(8, 178); __T.frames(30); const s = ArcCast.stats();
    return { same: look() === was, mem, items: s.items, drawn: H.kit.group.children.some((m: any) => m.visible), held: H.caster?.act ?? null, live: s.live, dug: E.any };
  }); assert.ok(r.same); assert.deepEqual([r.items, r.drawn, r.live, r.dug, r.held], [0, false, false, false, null]); assert.deepEqual(r.mem[3], r.mem[2], JSON.stringify(r.mem)); assert.deepEqual(r.mem[2], r.mem[1], JSON.stringify(r.mem));
});

test('쓰러지거나 마을로 돌아가면 곧바로 걷히고, 하늘이 돌아온다. 일시정지하면 함께 멈춘다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const out: any = {}, was = look(); at(8, 178); __T.frames(5); fire(8, 196); until(2); const t = now(); playing = false; for (let i = 0; i < 20; i++) __frame(); const held = now() - t; playing = true; until(3.9); out.pause = [+held.toFixed(2), H.live]; V.goHome(); __T.frames(3); out.home = [H.live, crafts.length, H.kit ? H.kit.live().items : 0]; __T.frames(200); at(8, 178); __T.frames(30); out.sky = look() === was;
    fire(8, 196); until(3); V.field.phase = 'down'; V.field.down = 2.2; __T.frames(2); out.down = [H.live, H.kit.live().items]; __T.frames(260); return out;
  }); assert.deepEqual(r.pause, [0, true]); assert.deepEqual(r.home, [false, 0, 0]); assert.ok(r.sky); assert.deepEqual(r.down, [false, 0]);
});

test('채비가 안 됐거나 이미 하나가 열려 있으면 평소의 준비 고리로 알린다. 피해와 땅은 같다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const out: any = {}, den = () => crafts.map((c: any) => c.den?.kind).filter(Boolean), all = () => { for (let i = 0; i < 400 && log.length < 6; i++) step(1); return log.map((h: any) => +h.d.toFixed(1)); }; ArcCast.ready = false; log.length = 0; const s = fire(8, 196); out.cold = [H.live, den()]; out.hit = [all(), Math.hypot(log[0].x - s[0], log[0].z - s[1]) < 1e-6, E.at(s[0], s[1]) < -10.9]; at(0, 20); __T.frames(80); ArcCast.ready = true;
    at(8, 178); __T.frames(30); log.length = 0; fire(8, 196); step(20); fire(14, 190); out.two = [H.live, den(), H.show.stage.target.x < 9]; step(300); out.hits = log.length; return out;
  }); assert.deepEqual(r.cold, [false, ['erupt']]); assert.deepEqual(r.hit, [[48, 48, 48, 48, 48, 240], true, true]); assert.deepEqual(r.two, [true, ['wait', 'erupt'], true]); assert.equal(r.hits, 12);
});

test('칸에 넣은 마법의 것만 채비한다. 유성만 넣으면 밤의 층이 없고, 밤을 더하면 다시 채비해 둘 다 튼다. 하나도 없으면 아무것도 하지 않는다', LOW, async (p) => {
  const r = await p.evaluate(async () => {
    canvas.requestPointerLock = () => {}; const frame = FieldView.frame, slots = shopSave().growth.bookSlots, wait = async () => { for (let i = 0; i < 400; i++) { __frame(); await new Promise(f => setTimeout(f, 10)); if (ArcCast.host && ArcCast.ready) return true; } return false; }, has = () => { const k = ArcCast.host.kit; return [Object.keys(k.more).length, Object.keys(k.extra).length]; }; __T.prepareCircle(9); slots[0] = 's150'; enterField(); locked = playing = started = true; __T.frames(60); const none = [ArcCast.host, FieldView.frame === frame, scene.children.some((m: any) => /^arc-/.test(m.name))];
    ArcCast.prepare(['meteor']); const one = [await wait(), ...has()], grade = ArcCast.grade; ArcCast.prepare(['meteor', 'night']); for (let i = 0; i < 3; i++) __frame(); const two = [await wait(), ...has()], kit = ArcCast.host.kit; ArcCast.prepare(['night']); for (let i = 0; i < 10; i++) { __frame(); await new Promise(f => setTimeout(f, 10)); } return { none, one, two, kept: ArcCast.host.kit === kit && ArcCast.ready, grade };
  }); assert.deepEqual(r.none, [null, true, false]); assert.deepEqual(r.one, [true, 0, 0]); assert.deepEqual(r.two, [true, 5, 1]); assert.ok(r.kept, '뺀 마법의 것은 그대로 둔다');
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, t0 = Date.now(); let p: any; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log(`확인  ${name} (${((Date.now() - t0) / 1000).toFixed(0)}초)`); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 1200)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length || !ok ? 1 : 0);
})();
