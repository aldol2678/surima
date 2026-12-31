/* 마지막 유성의 연출이 실제 게임과 맞물리는지 확인한다: node docs/arc-meteor.e2e.mts [이름 일부]
 * 판정과 땅은 meteor.e2e.mts가 본다. 여기서는 그림이 게임의 시각을 따라가는지, 정적이 정말 어둡고 조용한지, 번쩍임과 적의 예고, 끝나거나 끊긴 뒤에 남는 것이 없는지를 본다. 멋있는지, 폰에서 빠른지는 재지 않는다. */
import assert from 'node:assert/strict';
import B from './invasion.bot.js';
import { ready, VP } from './meteor.bots.mts';
const pick = process.argv[2] || '', tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const LOW = { vp: VP }, HIGH = { vp: VP, gfx: { v: 1, preset: 'custom', shadows: false, particles: 1, resolution: 1, fpsCap: 60 } };

/* 번쩍임(flicker)은 WCAG 2.3.1을 따라 센다. 봇의 한 프레임은 1/60초이고 모든 프레임을 본다. 칸의 평균 상대 휘도가 0.1 이상 뒤집히고 어두운 쪽이 0.8 아래면 한 번의 전환이고, 두 번이 번쩍임 하나다. 1초(60프레임) 안에 일곱 번째 전환이 오면 세 번을 넘은 것이다.
 * bad: 16×9칸 가운데 넘은 칸. area: 화면의 3분의 1 네모(1024×768에서 341×256) 안에서 같은 때에 넘은 자리의 몫. 규격은 25%까지 받는다. 띄엄띄엄(30fps로) 재거나 멀리서만 재면 훨씬 적게 나온다 */

/* 4초를 나누어떨어뜨리지 않는 길이로 흘려야 닿는 프레임이 어긋날 수 있다 */
for (const ms of [1000 / 60, 34, 77]) test(`${Math.round(1000 / ms)}fps에서도 그림이 땅에 닿는 순간과 피해가 들어가는 순간이 같은 프레임이다`, LOW, async (p) => {
  await ready(p); const r = await p.evaluate((ms: number) => {
    const cues: any[] = [], real = ArcVoice.meteor; ArcVoice.meteor = (s: any, c: any) => { cues.push([c.name, +clock.toFixed(3)]); real(s, c); }; const spot = fire(8, 196); (window as any).clock = 0; log.length = 0; let gap = 0, was = -1, hit: any = null, seen: any = null; const T = ArcMeteorRules.T, S = ArcCast.last;
    for (let i = 0; i < 900 && H.live; i++) { (window as any).clock += ms / 1000; V.field.hp = 100; __frame(ms); const told = H.show?.clock(); if (!hit && told > 0) gap = Math.max(gap, Math.abs(now() - told)); if (log.length && !hit) { hit = log[0]; seen = { was, t: now(), bottom: E.at(hit.x, hit.z) }; } was = now(); } ArcVoice.meteor = real;
    return { cues, gap, hit, seen, n: log.length, spot, at: S.target, r: S.r, fall: [T.fall, loadout[0].fall], end: clock, live: H.live };
  }, ms);
  assert.deepEqual(r.fall, [4, 4], '게임과 그림의 때가 같은 값이다'); assert.equal(r.n, 1); assert.ok(r.seen.was < 4 && r.seen.t >= 4 && r.seen.t < 4 + ms / 1000 + 0.02, `피해가 들어간 프레임의 그림 ${r.seen.was} → ${r.seen.t}초`); assert.ok(r.seen.bottom < -10.9); assert.ok(r.gap <= ms / 1000 + 0.005, `어긋남 ${r.gap}`); assert.deepEqual([r.at.x, r.at.z, r.r], [r.spot[0], r.spot[1], r.hit.r]);
  assert.deepEqual(r.cues.map((c: any) => c[0]), ['begin', 'lock', 'lock', 'lock', 'hush', 'wake', 'fall', 'rain']); assert.equal(r.live, false); console.log(`      그림과 게임의 어긋남 최대 ${(r.gap * 1000).toFixed(1)} ms, 그 앞 프레임 ${r.seen.was.toFixed(3)}초, 닿은 프레임 ${r.seen.t.toFixed(3)}초`);
});

test('정적: 빛과 소리가 모두 꺼진다. 그 앞뒤보다 훨씬 어둡고, 새 소리도 울림도 없다. 도중에 끊겨도 소리는 돌아온다', HIGH, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const K = DungeonView.kit, rows: [string, number][] = [], keep: any = {}; for (const n of ['tone', 'hiss', 'bell']) { keep[n] = K[n]; K[n] = (...a: any[]) => { rows.push([n, now()]); return keep[n](...a); }; } const gate: [string, number, number][] = [], st = Settings.still, dm = Music.dim; Settings.still = (k: number, s: number) => { gate.push(['효과음', k, now()]); st(k, s); }; Music.dim = (a: any, k: number, s: number) => { gate.push(['음악', k, now()]); dm(a, k, s); };
    const lum: any = {}; lum.day = light(shot()).c[0]; fire(8, 196); for (const t of [2.35, 2.62, 2.8, 3.7, 4.06]) { until(t); lum[t] = light(shot()).c[0]; } until(9); const full = gate.slice(), made = rows.slice(); gate.length = 0; __T.frames(40);
    at(8, 20); __T.frames(30); at(8, 178); __T.frames(30); fire(8, 196); until(2.65); V.goHome(); __T.frames(3); const cut = [H.live, gate.map(g => g[1])]; Object.assign(K, keep); Settings.still = st; Music.dim = dm; return { lum, full, made, cut };
  });
  console.log('      화면의 밝기 ' + Object.entries(r.lum).map(([t, v]) => `${t} ${(100 * (v as number)).toFixed(1)}%`).join(' · ')); const L = r.lum; assert.ok(L['2.62'] < 0.35 * L['2.35'] && L['2.8'] < 0.35 * L['2.35'] && L['2.8'] < 0.03, '정적이 어둡다'); assert.ok(L['4.06'] > 8 * L['2.8'] && L['4.06'] > L['3.7'], '착탄이 가장 밝다');
  assert.deepEqual(r.full.map((g: any) => [g[0], g[1]]), [['효과음', 0], ['음악', 0], ['효과음', 1], ['음악', 1]]); assert.ok(Math.abs(r.full[0][2] - 2.5) < 0.03 && Math.abs(r.full[2][2] - 2.88) < 0.03); assert.deepEqual(r.made.filter((m: any) => m[1] > 2.51 && m[1] < 2.87), [], '정적에 새 소리가 없다'); assert.ok(r.made.some((m: any) => m[1] >= 4 && m[1] < 4.05)); assert.deepEqual(r.cut, [false, [0, 0, 1, 1]]);
});

const FLASH = (r: any): string => `1초에 밝기가 뒤집힌 횟수 최대 ${r.top}번(여섯 번이 번쩍임 셋), 넘은 칸 ${r.bad}/144, 넘은 자리가 모인 넓이 ${(100 * r.area).toFixed(0)}%(한도 25%), 하얀 화면 최대 ${(100 * r.white).toFixed(0)}%`;
const steady = (r: any): void => { assert.ok(r.bad <= 1, `1초에 세 번 넘게 번쩍이는 칸 ${r.bad}`); assert.ok(r.area <= 0.25, `번쩍이는 자리가 모인 넓이 ${r.area}`); };

for (const [name, opt, calm] of [['높음', HIGH, false], ['낮음+눈 보호', LOW, true]] as [string, any, boolean][]) test(`${name}: 별과 고리와 착탄이 보이고 자리가 모자라지 않는다. 처음부터 끝까지 1초에 세 번 넘게 번쩍이지 않는다`, { ...opt, vp: { width: 320, height: 180 } }, async (p) => {
  await ready(p); const r = await p.evaluate((calm: boolean) => {
    Settings.set('eyes.flash', calm); __T.frames(3); const base = light(shot(), 16, 9).c, rows: number[][] = [light(shot(), 32, 18, 1).c]; fire(8, 196); let white = 0, most = 0, lost = 0, calls = 0, n = 0, glow = 0; const sky: number[] = [];
    while (H.live && n++ < 700) { V.field.hp = 100; const pic = shot(), g = light(pic, 16, 9), s = ArcCast.stats(); rows.push(light(pic, 32, 18, 1).c); white = Math.max(white, g.white); most = Math.max(most, s.motes); lost = Math.max(lost, ...s.lost); calls = Math.max(calls, s.calls); if (now() > 1 && now() < 2.4) sky.push(Math.max(...g.c.slice(16 * 5))); if (now() > 4 && now() < 4.2) glow = Math.max(glow, ...g.c); }
    Settings.set('eyes.flash', false); return { ...flicker(rows), grade: ArcCast.grade, frames: rows.length, white, most, lost, calls, sky: Math.max(...sky), base: Math.max(...base), glow, cap: ArcMeteorRules.GRADES[ArcCast.grade].motes };
  }, calm);
  console.log(`      ${r.grade}: 입자 최대 ${r.most}/${r.cap}, 그리기 ${r.calls}, ${FLASH(r)} (${r.frames}장면)`);
  assert.equal(r.grade, calm ? 'low' : 'high'); assert.ok(r.frames > 540, '모든 프레임을 본다'); assert.ok(r.most <= r.cap + 7 && r.lost === 0 && r.calls <= 6); steady(r); assert.ok(r.sky > 0.15, `하늘의 별 ${r.sky}`); assert.ok(r.glow > 0.4, `착탄 ${r.glow}`); if (calm) assert.ok(r.white < 0.15, `눈 보호의 하얀 화면 ${r.white}`);
});

/* 분화구의 반지름은 14 m다. 그 안에 서면 폭발과 꺼지는 땅이 화면을 채워, 멀리서 볼 때보다 훨씬 심하게 번쩍일 수 있다. 착탄 앞뒤만 본다 */
for (const [name, opt, calm, vp] of [['높음', HIGH, false, [320, 180]], ['낮음+눈 보호', LOW, true, [320, 180]], ['낮음, 세로 화면', LOW, false, [180, 320]]] as [string, any, boolean, number[]][]) test(`10 m 앞(${name}): 폭발 안에 서 있어도 1초에 세 번 넘게 번쩍이지 않는다`, { ...opt, vp: { width: vp[0], height: vp[1] } }, async (p) => {
  await ready(p); const r = await p.evaluate((calm: boolean) => {
    Settings.set('eyes.flash', calm); at(8, 186); __T.frames(30); fire(8, 196); until(3.6); const rows: number[][] = []; let white = 0, glow = 0; while (H.live && now() < 5.9) { V.field.hp = 100; const g = light(shot(), 32, 18, 1); rows.push(g.c); white = Math.max(white, g.white); if (now() > 4 && now() < 4.2) glow = Math.max(glow, ...g.c); }
    Settings.set('eyes.flash', false); return { ...flicker(rows), white, glow, frames: rows.length };
  }, calm); console.log(`      ${name}: ${FLASH(r)}`); assert.ok(r.frames > 130); steady(r); assert.ok(r.glow > 0.6, `착탄 ${r.glow}`); assert.ok(r.white < (calm ? 0.15 : 0.5), `하얀 화면 ${r.white}`);
});

test('코앞 6 m에 떨어뜨려도 화면의 절반 넘게 하얘지지 않는다. 눈 보호에서는 거의 하얘지지 않는다', { ...HIGH, vp: { width: 320, height: 180 } }, async (p) => {
  await ready(p); const r = await p.evaluate(() => { const out: number[] = []; for (const calm of [false, true]) { Settings.set('eyes.flash', calm); at(8, 178); __T.frames(30); fire(8, 184); until(3.8); let top = 0; while (H.live && now() < 4.7) { V.field.hp = 100; __frame(); top = Math.max(top, light(shot()).white); } out.push(top); until(99); at(0, 20); __T.frames(90); } Settings.set('eyes.flash', false); return out; });
  console.log(`      하얀 화면 최대 ${(100 * r[0]).toFixed(0)}%, 눈 보호 ${(100 * r[1]).toFixed(0)}%`); assert.ok(r[0] < 0.5 && r[1] < 0.15, r + '');
});

/* 재는 법은 meteor.bots.mts의 warns에 있다.
 * 봇의 __draw()는 게임을 한 프레임 나아가게 하므로 멈춘 그림은 renderer.render로 그린다. 7 m는 분화구의 솟은 둘레 바로 앞이라, 예고의 바닥 높이를 잘못 알면 여기서 걸린다 */
for (const [name, opt, calm] of [['높음', HIGH, false], ['낮음+눈 보호', LOW, true]] as [string, any, boolean][]) test(`적의 예고(${name}): 정적에도, 착탄의 순간에도, 그 뒤에도 7 m 앞의 돌진 예고가 읽힌다`, opt, async (p) => {
  await ready(p); const r = await p.evaluate((calm: boolean) => {
    Settings.set('eyes.flash', calm); const r = warns([1.9, 2.7, 3.9, 4.02, 4.06, 4.3, 5]); Settings.set('eyes.flash', false); return r;
  }, calm); assert.ok(r, '뿔멧이 없다'); console.log('      구별되는 예고: ' + r.rows.map((q: any) => `${q[0]}초 ${(100 * q[2]).toFixed(0)}%`).join(' · ')); assert.equal(r.same, 0, '멈춘 그림은 두 번 그려도 같다'); assert.ok(r.lift[1] > 0.2 && Math.abs(r.lift[0] - r.lift[1]) < 1e-4, `비켜 주는 높이가 예고가 그려진 높이와 다르다 ${r.lift}`); for (const [t, px, keep] of r.rows) { assert.ok(px > 300, `${t}초 예고가 ${px}칸뿐이다`); assert.ok(keep > 0.6, `${t}초 예고가 ${(keep * 100).toFixed(0)}%만 구별된다`); }
});

test('끝난 뒤에 남는 것이 없다: 하늘·해·빛은 게임의 것으로 돌아오고, 거듭 쏴도 그림 장치의 자원이 늘지 않는다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const was = look(), mem: number[][] = []; for (let i = 0; i < 4; i++) { at(8, 178); __T.frames(10); fire(8 + i * 0.01, 196); let n = 0; while (H.live && n++ < 700) { V.field.hp = 100; if (n % 40 === 0) __draw(); else __frame(); } at(0, 20); __T.frames(80); __draw(); mem.push([renderer.info.memory.geometries, renderer.info.memory.textures, renderer.info.programs.length]); } at(8, 178); __T.frames(30); const s = ArcCast.stats();
    return { same: look() === was, mem, items: s.items, drawn: H.kit.group.children.some((m: any) => m.visible), held: H.caster?.act ?? null, live: s.live, dug: E.any };
  }); assert.ok(r.same); assert.deepEqual([r.items, r.drawn, r.live, r.dug], [0, false, false, false]); assert.deepEqual(r.mem[3], r.mem[2], JSON.stringify(r.mem)); assert.deepEqual(r.mem[2], r.mem[1], JSON.stringify(r.mem));
});

test('쓰러지거나 마을로 돌아가거나 들판을 나가면 곧바로 걷힌다. 일시정지하면 함께 멈춘다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const out: any = {}; at(8, 178); __T.frames(5); fire(8, 196); until(1.5); const t = now(); playing = false; for (let i = 0; i < 20; i++) __frame(); const held = now() - t; playing = true; until(3.2); out.pause = [+held.toFixed(2), H.live]; V.goHome(); __T.frames(3); out.home = [H.live, crafts.length, H.kit ? H.kit.live().items : 0]; __T.frames(200);
    at(8, 178); __T.frames(30); fire(8, 196); until(3.5); V.field.phase = 'down'; V.field.down = 2.2; __T.frames(2); out.down = [H.live, H.kit.live().items]; __T.frames(260); return out;
  }); assert.deepEqual(r.pause, [0, true]); assert.deepEqual(r.home, [false, 0, 0]); assert.deepEqual(r.down, [false, 0]);
});

test('채비가 안 됐거나 이미 하나가 떨어지는 중이면 평소의 준비 고리로 알린다. 피해와 땅은 같다', LOW, async (p) => {
  await ready(p); const r = await p.evaluate(() => {
    const out: any = {}, den = () => crafts.map((c: any) => c.den?.kind).filter(Boolean); /* 웅덩이처럼 준비 표시가 없는 것은 뺀다 */ ArcCast.ready = false; log.length = 0; let s = fire(8, 196); out.cold = [H.live, den()]; let h = fall(); out.hit = [h.r, h.d, Math.hypot(h.x - s[0], h.z - s[1]) < 1e-6, E.at(h.x, h.z) < -10.9]; at(0, 20); __T.frames(80); ArcCast.ready = true;
    at(8, 178); __T.frames(30); log.length = 0; fire(8, 196); step(20); fire(14, 190); out.two = [H.live, den(), H.show.stage.target.x < 9]; fall(); step(30); out.hits = log.length; return out;
  }); assert.deepEqual(r.cold, [false, ['erupt']]); assert.deepEqual(r.hit, [14, 480, true, true]); assert.deepEqual(r.two, [true, ['wait', 'erupt'], true]); assert.equal(r.hits, 2);
});

test('유성을 칸에 넣지 않으면 아무 채비도 하지 않는다', LOW, async (p) => {
  const r = await p.evaluate(() => { canvas.requestPointerLock = () => {}; const frame = FieldView.frame; __T.prepareCircle(9); shopSave().growth.bookSlots[0] = 's150'; enterField(); locked = playing = started = true; __T.frames(60); return [ArcCast.host, FieldView.frame === frame, scene.children.some((m: any) => /^arc-/.test(m.name))]; }); assert.deepEqual(r, [null, true, false]);
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, t0 = Date.now(); let p: any; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log(`확인  ${name} (${((Date.now() - t0) / 1000).toFixed(0)}초)`); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 1200)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length || !ok ? 1 : 0);
})();
