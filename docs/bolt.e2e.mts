/* 들판의 번개를 실제 게임 페이지에서 확인한다: node docs/bolt.e2e.mts [이름 일부]
 * 규칙만 따로 보는 것은 bolt.test.mts다. 여기서는 마력·적·비·화면의 단추와 이어진 것을 본다. 눈과 귀로 느끼는 것은 재지 않는다.
 * SHOTS=폴더 를 주면 화면을 그 폴더에 찍어 둔다 (docs/LIGHTNING.md의 그림) */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import B from './invasion.bot.js';
const pick = process.argv[2] || '', SHOTS = process.env.SHOTS || '';
const PC = { vp: { width: 1280, height: 720 } }, PORT = { vp: { width: 412, height: 816 }, touch: true }, LAND = { vp: { width: 816, height: 412 }, touch: true }, TINY = { vp: { width: 320, height: 568 }, touch: true }, FLAT = { vp: { width: 568, height: 320 }, touch: true };
const tests: [string, any, (p: any) => Promise<void>][] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const shot = async (p: any, name: string) => { if (SHOTS) { await p.evaluate(() => __draw()); fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

const enter = (p: any) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); __T.prepareCircle(5); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  const w = window as any; w.F = FieldRules; w.V = FieldView; w.T = BoltRules.T; __T.frames(5);
  w.at = (x, z) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
  w.tank = () => { V.field.hp = 100; };
  // 적을 자리의 수만큼만 남기고 세워 둔다 (kind부터, 모자라면 여우로). 피해를 재기 쉽게 체력은 모두 500. spots: [x, z, 젖었는가]
  w.line = (kind, spots) => { const keep = [...run.foes.filter(f => f.kind === kind), ...run.foes.filter(f => f.kind === 'fox' && kind !== 'fox')].slice(0, spots.length); run.foes = run.foes.filter(f => keep.includes(f) || (V.dropFoe(f.id), false)); run.foes.forEach((f, i) => { f.home = spots[i]; f.hp = 500; }); w.hold(); return run.foes; };
  w.hold = () => run.foes.forEach(f => { const s = f.home; if (f.dead || !s) return; f.x = s[0]; f.z = s[1]; f.y = F.groundY(s[0], s[1]); f.act = 'idle'; f.t = 0; f.wet = s[2] ? 3 : 0; });
  w.log = []; const sayEl = DungeonView.kit.ui().say; // 떴던 안내 글을 모두 적어 둔다. 적이 소리를 들었다는 말이 곧 덮기도 한다
  w.roll = (n) => { for (let i = 0; i < n; i++) { tank(); hold(); __frame(); const t = sayEl.textContent; if (t && w.log[w.log.length - 1] !== t) w.log.push(t); } };
  // f를 겨눈다: 조준 줄이 f의 몸 가운데를 지나게 고개를 돌린다 (카메라가 어깨 너머에 있어 몇 번 되풀이한다)
  w.aimFoe = (f) => { V.bolt.target(V.boltAim()); for (let i = 0; i < 6; i++) { const A = V.boltAim(), c = BoltRules.mid(f), x = c.x - A.o.x, y = c.y - A.o.y, z = c.z - A.o.z; player.yaw = Math.atan2(-x, -z); player.pitch = Math.atan2(y, Math.hypot(x, z)); __frame(); hold(); } return V.bolt.planBolt(V.boltAim()).foe === f; };
  w.key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  w.said = (t) => document.body.textContent!.includes(t);
  // 안내 글은 큰 글자가 사라진 뒤에 잠깐 떴다 사라진다. n 프레임 동안 한 번이라도 떴는가
  w.heard = (t, n) => { const has = () => w.log.some(x => x.includes(t)); for (let i = 0; i < n && !has(); i++) roll(1); return has(); };
  at(-13, 174); __T.frames(20);
});

test('PC 번개 화살: 글쇠를 누르는 동안 맞을 적이 보이고, 떼면 0.4초 뒤에 그 적만 맞는다. 마른 적에게서는 옮아가지 않는다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = line('horn', [[-13, 186, 0], [-10, 188, 0]]), f = fs[0], hp = fs.map(q => q.hp); mana = 100; const ok = aimFoe(f);
    key('keydown', 'KeyX'); roll(2); const S = V.set.bolt.seen, pre = [S.links, S.rings, V.wild.shown().spell]; key('keyup', 'KeyX'); const cast = !!V.bolt.casting, m0 = mana; roll(20); const early = fs[0].hp; roll(12); const now = fs.map(q => q.hp), daze = f.daze > 0;
    return { n: fs.length, ok, pre, cast, m0, early, hp, now, daze, stats: { ...V.bolt.stats }, dry: heard('마른 적에게는 번개가 옮아가지 않는다', 700) };
  });
  assert.equal(r.n, 2); assert.ok(r.ok, '겨누지 못함'); assert.deepEqual(r.pre, [1, 1, 'bolt']); assert.ok(r.cast); assert.equal(Math.round(r.m0), 89); assert.equal(r.early, r.hp[0], '외우는 0.4초 동안은 맞지 않는다');
  assert.equal(Math.round(r.hp[0] - r.now[0]), 66); assert.equal(r.now[1], r.hp[1]); assert.deepEqual(r.stats, { bolts: 1, hits: 1, hops: 0, strikes: 0 }); assert.ok(r.dry, '마른 적 안내');
});

test('옮아가기: 젖은 적 셋에게 차례로 옮아가고 마른 적은 건너뛴다. 번개 줄과 잔빛이 보이고 안내가 나온다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = line('horn', [[-13, 186, 1], [-10, 189, 1], [-7, 187, 0], [-4, 190, 1], [-16, 190, 1], [-19, 187, 1]]), hp = fs.map(q => q.hp); mana = 100; const ok = aimFoe(fs[0]);
    key('keydown', 'KeyX'); roll(2); const S = V.set.bolt.seen, pre = [S.links, S.rings]; key('keyup', 'KeyX'); const when: number[] = fs.map(() => -1); let lines = 0;
    for (let i = 0; i < 110; i++) { roll(1); lines = Math.max(lines, S.lines); fs.forEach((q, k) => { if (when[k] < 0 && q.hp < hp[k]) when[k] = i; }); } const lost = fs.map((q, k) => Math.round((hp[k] - q.hp) * 10) / 10);
    return { n: fs.length, ok, pre, when, lost, lines, left: V.set.bolt.live.length, stats: { ...V.bolt.stats }, told: heard('옮아간다', 700) };
  });
  assert.equal(r.n, 6); assert.ok(r.ok); assert.deepEqual(r.pre, [4, 4], '미리 보기: 줄 넷(지팡이→적, 옮아갈 셋)과 고리 넷'); assert.deepEqual(r.stats, { bolts: 1, hits: 4, hops: 3, strikes: 0 });
  const hit = r.when.map((t: number, k: number) => [k, t]).filter((a: number[]) => a[1] >= 0).sort((a: number[], b: number[]) => a[1] - b[1]); assert.equal(hit.length, 4); assert.equal(r.when[2], -1, '마른 적은 맞지 않는다');
  for (let i = 1; i < hit.length; i++) assert.ok(hit[i][1] - hit[i - 1][1] >= 6, '옮아가는 사이가 0.1초보다 길다 ' + JSON.stringify(hit));
  assert.deepEqual(hit.map((a: number[]) => r.lost[a[0]]), [66, 39.6, 23.8, 14.3]); assert.ok(r.lines >= 6, '번개 줄 ' + r.lines); assert.ok(r.told);
  console.log('      맞은 차례(프레임): ' + JSON.stringify(hit) + ', 한 번에 보인 줄 ' + r.lines);
});

test('비 오는 날: 다섯까지 옮아가고 위력이 1.5배다. 비가 그치면 처음으로 돌아간다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = line('horn', [[-13, 186, 0], [-10, 188, 0], [-8, 191, 0], [-11, 193, 0], [-15, 193, 0], [-17, 189, 0]]), hp = fs.map(q => q.hp); mana = 100; V.rain.cast('rain', { x: -13, z: 174, ux: 0, uz: 1, px: -11, pz: 188 }); roll(60 * 5);
    const wet = fs.map(q => q.wet > 0), rain = V.rain.raining(-13, 186); mana = 100; const ok = aimFoe(fs[0]); key('keydown', 'KeyX'); roll(2); const pre = V.set.bolt.seen.links; key('keyup', 'KeyX'); roll(100);
    const lost = fs.map((q, k) => Math.round((hp[k] - q.hp) * 10) / 10).sort((a, b) => b - a); return { n: fs.length, wet, rain, ok, pre, lost, stats: { ...V.bolt.stats }, strong: heard('옮아간다', 700) && heard('비 오는 곳에서는 번개가 더 세다', 700) };
  });
  assert.equal(r.n, 6); assert.ok(r.rain); assert.ok(r.wet.every(Boolean), '비를 맞으면 젖는다'); assert.ok(r.ok); assert.equal(r.pre, 6); assert.deepEqual(r.stats, { bolts: 1, hits: 6, hops: 5, strikes: 0 });
  assert.deepEqual(r.lost, [99, 59.4, 35.6, 21.4, 12.8, 7.7]); assert.ok(r.strong);
});

test('PC 낙뢰: 글쇠를 누르면 떨어질 자리가 보이고, 떼면 0.9초 외운 뒤 0.8초 있다가 떨어진다. 가운데가 더 아프고 8초 쉰다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = line('horn', [[-13, 184, 0], [-11, 184, 0], [-13, 192, 0]]), hp = fs.map(q => q.hp); mana = 100; player.yaw = Math.PI; player.pitch = -0.3; roll(3);
    key('keydown', 'KeyZ'); roll(2); const a = V.wild.shown(), marks = () => { __draw(); let n = 0; const q = V.set.quads; for (let i = 0; i < q.g.instanceCount; i++) if (q.a.iB[i * 4 + 1] > 4.5 && q.a.iB[i * 4 + 1] < 5.5) n++; return n; }, pre = [a && a.spell, marks()]; key('keyup', 'KeyZ');
    // 조준점이 가리킨 땅이 어디든, 시험은 정한 자리에 떨어뜨린다
    V.bolt.clear(); mana = 100; const cost = V.bolt.cast('thunder', { x: -13, z: 174, px: -13, pz: 184 }); roll(60); const wait = [V.bolt.strikes.length, fs[0].hp === hp[0]]; roll(40); const mid = fs[0].hp === hp[0]; roll(20);
    return { pre, cost, wait, mid, lost: fs.map((q, k) => Math.round((hp[k] - q.hp) * 10) / 10), rest: V.bolt.rest.thunder, stats: { ...V.bolt.stats }, why: V.bolt.why('thunder', 100) };
  });
  assert.equal(r.pre[0], 'thunder'); assert.ok(r.pre[1] > 0, '떨어질 자리의 고리'); assert.equal(r.cost, 22); assert.deepEqual(r.wait, [1, true]); assert.ok(r.mid, '1.67초에는 아직 떨어지지 않았다');
  assert.equal(r.lost[0], 132); assert.ok(r.lost[1] > 80 && r.lost[1] < 132, '가장자리 ' + r.lost[1]); assert.equal(r.lost[2], 0); assert.ok(r.rest > 5 && r.rest < 8); assert.equal(r.why, 'rest');
});

test('젖은 땅의 낙뢰: 비 오는 자리에는 0.4초 만에 떨어지고, 둘레 밖의 젖은 적에게 옮아간다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const fs = line('horn', [[-13, 186.5, 0], [-8, 190, 0], [-4, 193, 0]]), hp = fs.map(q => q.hp); V.rain.cast('rain', { x: -13, z: 174, ux: 0, uz: 1, px: -11, pz: 188 }); roll(60 * 5);
    mana = 100; V.bolt.cast('thunder', { x: -13, z: 174, px: -13, pz: 185.5 }); roll(56); const lead = V.bolt.strikes[0] && V.bolt.strikes[0].full; roll(40);
    return { lead, lost: fs.map((q, k) => Math.round((hp[k] - q.hp) * 10) / 10), stats: { ...V.bolt.stats } };
  });
  assert.equal(r.lead, 0.4); assert.equal(r.stats.strikes, 1); assert.equal(r.stats.hops, 2); assert.ok(r.lost[0] > 132, '비 속에서는 더 세다 ' + r.lost); assert.ok(r.lost[1] > 0 && r.lost[2] > 0 && r.lost[1] > r.lost[2], '옮아갈수록 약하다 ' + r.lost);
});

test('쓸 수 없을 때: 마을 안, 마력이 모자랄 때, 다른 들판 마법을 외우는 중. 들판을 나가면 남은 번개가 없다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out: any = {}; mana = 5; key('keydown', 'KeyX'); roll(1); key('keyup', 'KeyX'); out.poor = [!!V.bolt.casting, Math.round(mana)]; mana = 100; V.rain.cast('stone', { x: -13, z: 174, ux: 0, uz: 1, px: -13, pz: 180 }); key('keydown', 'KeyX'); roll(1); key('keyup', 'KeyX'); out.busy = [!!V.bolt.casting, !!V.rain.casting];
    roll(120); mana = 100; key('keydown', 'KeyZ'); roll(1); key('keyup', 'KeyZ'); roll(60); out.live = [V.bolt.strikes.length + (V.bolt.casting ? 1 : 0)]; at(0, 20); __T.frames(60); mana = 100; key('keydown', 'KeyX'); key('keyup', 'KeyX'); __frame(); out.town = [mana, !!V.bolt.casting]; return out;
  });
  assert.deepEqual(r.poor, [false, 5]); assert.deepEqual(r.busy, [false, true]); assert.deepEqual(r.live, [1]); assert.deepEqual(r.town, [100, false]);
  const left = await p.evaluate(() => { const b = V.bolt, s = V.set.bolt; FieldView.exit(); return [b.strikes.length, b.due.length, !!b.casting, s.live.length]; }); assert.deepEqual(left, [0, 0, false, 0]);
});

for (const [name, view] of [['세로', PORT], ['가로', LAND]] as [string, any][]) test('폰 ' + name + ': 번개 화살 단추를 누르면 맞을 적이 보이고 떼면 쏜다. 낙뢰 단추는 끌어서 자리를 옮긴다', view, async (p) => {
  await enter(p); const c = await p.context().newCDPSession(p), at = await p.evaluate(() => { line('horn', [[-13, 186, 1], [-10, 189, 1], [-16, 189, 1]]); roll(2); document.querySelector('.hud-land')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 77 })); __draw(); return [...document.querySelectorAll('.hud-wild')].map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, e.getAttribute('aria-label')]; }); });
  assert.equal(at.length, 5); assert.ok(at.every((a: any[]) => a[2] >= 44)); assert.deepEqual(at.slice(3).map((a: any[]) => a[3]), ['번개 화살', '낙뢰']); const touch = (type: string, x?: number, y?: number) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] });
  assert.ok(await p.evaluate(() => { mana = 100; return aimFoe(run.foes[0]); })); const [bx, by] = at[3] as number[], [tx, ty] = at[4] as number[];
  await touch('touchStart', bx, by); const pre = await p.evaluate(() => { roll(2); const s = V.wild.shown(), S = V.set.bolt.seen; return [s && s.spell, S.links, S.rings]; }); await shot(p, 'phone-' + (view === PORT ? 'port' : 'land') + '-aim'); await touch('touchEnd');
  const fired = await p.evaluate(() => { const c = !!V.bolt.casting, m = Math.round(mana); roll(60); return [c, { ...V.bolt.stats }, m]; }); assert.deepEqual(pre, ['bolt', 3, 3]); assert.deepEqual(fired, [true, { bolts: 1, hits: 3, hops: 2, strikes: 0 }, 89]);
  await touch('touchStart', tx, ty); const look = () => p.evaluate(() => { roll(1); const s = V.wild.shown(); return s && [s.spell, ...Object.values(V.bolt.spot(s.look))]; }) as Promise<any>, a = await look(); await touch('touchMove', tx - 60, ty); const b = await look(); await touch('touchEnd');
  const cast = await p.evaluate(() => { const c = V.bolt.casting && V.bolt.casting.spell; roll(120); return [c, V.bolt.stats.strikes, V.bolt.rest.thunder > 0]; }); assert.equal(a[0], 'thunder'); assert.ok(Math.hypot(b[1] - a[1], b[2] - a[2]) > 2, '끌면 자리가 옮겨 간다 ' + JSON.stringify([a, b])); assert.deepEqual(cast, ['thunder', 1, true]);
  await p.evaluate(() => { V.bolt.rest.thunder = 0; mana = 100; }); await touch('touchStart', tx, ty); await touch('touchMove', tx - 200, ty - 60); assert.equal(await look(), null); await touch('touchEnd'); assert.deepEqual(await p.evaluate(() => { __frame(); return [V.bolt.rest.thunder, mana, !!V.bolt.casting]; }), [0, 100, false]);
});

// 전에는 자리가 없어 번개 화살 단추를 끌면 낙뢰가 되었다. 새 배치에서는 가장 작은 화면에도 단추가 따로 있다
for (const [name, view] of [['320×568', TINY], ['568×320', FLAT]] as [string, any][]) test('작은 폰 ' + name + ': 번개 화살과 낙뢰 단추가 따로 있다. 번개 화살 단추는 끌었다 떼어도 화살이다', view, async (p) => {
  await enter(p); const c = await p.context().newCDPSession(p), at = await p.evaluate(() => { line('horn', [[-13, 186, 0]]); roll(2); __draw(); return [...document.querySelectorAll('.hud-wild')].filter(e => getComputedStyle(e).display !== 'none').map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, e.getAttribute('aria-label')]; }); });
  assert.deepEqual(at.map((a: any[]) => a[3]), ['번개 화살', '낙뢰']); assert.ok(at.every((a: any[]) => a[2] >= 44)); const touch = (type: string, x?: number, y?: number) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] }), [x, y] = at[0] as number[], [tx, ty] = at[1] as number[];
  await p.evaluate(() => { mana = 100; }); await touch('touchStart', x, y); await touch('touchMove', x - 40, y - 30); const a = await p.evaluate(() => { roll(2); return V.wild.shown().spell; }); await touch('touchEnd'); const one = await p.evaluate(() => { const c = V.bolt.casting && V.bolt.casting.spell; roll(40); return [c, V.bolt.stats.bolts]; });
  await touch('touchStart', tx, ty); await touch('touchMove', tx - 20, ty + 10); const marks = await p.evaluate(() => { roll(1); __draw(); let n = 0; const q = V.set.quads; for (let i = 0; i < q.g.instanceCount; i++) if (Math.abs(q.a.iB[i * 4 + 1] - 5) < 0.5) n++; return n; }); await shot(p, 'phone-tiny-' + (view === TINY ? 'port' : 'land')); await touch('touchEnd');
  const two = await p.evaluate(() => { const c = V.bolt.casting && V.bolt.casting.spell; roll(120); return [c, V.bolt.stats.strikes]; }); assert.equal(a, 'bolt'); assert.deepEqual(one, ['bolt', 1]); assert.ok(marks > 0, '낙뢰 자리의 고리'); assert.deepEqual(two, ['thunder', 1]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); const e = await p.evaluate(() => document.getElementById('error-box')!.textContent); assert.equal(e, ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.message).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
