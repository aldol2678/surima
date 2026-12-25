/* 오늘의 날씨가 골짜기, 땅 파임과 만나는 곳을 실제 게임 페이지에서 확인한다: node docs/world-weather.e2e.mts [이름 일부]
 * 날씨만의 일은 weather.e2e.mts가, 골짜기와 땅 파임만의 일은 world-dig.e2e.mts가 본다. 재미와 폰의 속도는 재지 않는다. */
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

test('구역을 오가도 하늘은 하나다. 골짜기에서도 다섯 날씨가 돌고, 날씨만으로 다치지 않는다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => WeatherRules.KINDS.map((k: string) => {
    V.air.hold(k); at(8, 200); run1(60); const a = V.air.now; at(-14, 350); run1(200); let low = 100; V.field.hp = 60;
    for (const [x, z] of [[-14, 350], [12, 490], [6, 532]]) { at(x, z); for (let i = 0; i < 90; i++) { __T.walk(Math.sin(i / 20), Math.cos(i / 20)); __frame(); low = Math.min(low, V.field.hp); } } __T.walk(0, 0);
    return [k, a, V.air.now, document.getElementById('den-room')!.textContent!.includes(WeatherRules.NAME[k]) || k === 'clear', low >= 60];
  }));
  console.log('      ' + JSON.stringify(r)); for (const [k, a, b, shown, safe] of r) { assert.equal(a, k); assert.equal(b, k); assert.ok(shown, k + '가 화면에 적히지 않는다'); assert.ok(safe, k); }
});

test('한파에는 골짜기의 내도 언다: 얼음이 비치고, 발이 빠지지 않고, 미끄럽다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    let mid: any = null; for (let z = 400; z < 560 && !mid; z += 0.5) for (let x = -20; x < 40; x += 0.5) if (F.streamD(x, z) < 0.3 && F.toLine(F.STREAM, x, z) > 30 && F.edge(x, z) < -6) { mid = [x, z]; break; }
    const go = (sky: string) => { V.air.hold(sky); at(mid[0], mid[1]); run1(200); at(mid[0], mid[1]); player.yaw = Math.PI; __T.frames(2); const z0 = player.pos.z, x0 = player.pos.x; for (let i = 0; i < 24; i++) { __T.walk(0, 1); run1(1); } const run = Math.hypot(player.pos.x - x0, player.pos.z - z0); __T.walk(0, 0); const a = player.pos.clone(); run1(40); return { run, slide: Math.hypot(player.pos.x - a.x, player.pos.z - a.z) }; };
    return { mid, wet: go('clear'), ice: go('cold') };
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.ice.slide > r.wet.slide * 2, '미끄럽지 않다');
});

test('물보라가 남긴 진흙도 한파에 언다: 적이 느려지지 않고, 구덩이는 얼어도 깊이만큼 느리다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const X = -14, Z = 350, go = (sky: string, deep: boolean) => { V.air.hold(sky); E.off(); at(X, Z - 12); if (deep) hit('fire', X, Z, 8, 8); hit('water', X, Z, 3.5, 1); run1(200); return [E.at(X, Z), V.field.io.mud(X, Z), V.field.io.ice(X, Z)]; };
    return { mud: go('clear', false), ice: go('cold', false), pit: go('cold', true) };
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(Math.abs(r.mud[1] - 0.6) < 0.01 && r.mud[2] === 0); assert.equal(r.ice[1], 1); assert.ok(r.ice[2] > 0.9); assert.ok(r.pit[0] < -1 && r.pit[1] < 0.65);
});

test('들불은 땅의 높이에서 탄다. 구덩이 바닥에도, 쌓은 흙 위에도', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const X = -14, Z = 350; return ['flat', 'heap', 'pit'].map(g => {
      V.air.hold('drought'); E.off(); V.air.douse(X, Z, 99); at(X, Z - 8); if (g === 'heap') heap(X, Z, 8); if (g === 'pit') hit('fire', X, Z, 8, 8); V.air.douse(X, Z, 99); run1(2); V.air.ignite(X, Z); const h = E.at(X, Z), n = V.air.flames.length; run1(8); return { h, n, y: V.set.air.seen.fireY, all: V.air.flames.length };
    });
  });
  console.log('      ' + JSON.stringify(r)); for (const o of r) { assert.ok(o.n > 0); assert.equal(o.y, o.h, JSON.stringify(o)); }
});

test('얼음 마법은 땅을 파지 않는다. 골짜기의 안개는 날씨의 안개에 더해진다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    at(-14, 350); const cut = Object.keys(CR.PROPS).filter(k => CR.PROPS[k].els[0] === 'ice').map(k => { E.off(); return [k, hit(k, -14, 360, 4, 6), hit(k, -14, 360, 4, 6, 'erupt')]; }); E.off();
    const haze = (sky: string, x: number, z: number) => { V.air.hold(sky); at(x, z); run1(400); return FieldLand.U.uHaze.value; }, out: any = {}; for (const k of WeatherRules.KINDS) out[k] = [haze(k, 8, 200), haze(k, -14, 350)]; return { cut, out };
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.cut.length > 3); for (const [k, a, b] of r.cut) { assert.equal(a, 0, k); assert.equal(b, 0, k); } for (const [k, [a, b]] of Object.entries<any>(r.out)) assert.ok(Math.abs(b - a - 0.0032) < 1e-4, k + ' ' + a + ' ' + b);
});

test('마을에 돌아가면 땅이 메워지고 날도 넘어간다. 골짜기에 넉넉히 있다 와도 같다', async (p) => {
  await enter(p);
  const r = await p.evaluate(() => { const d = V.air.day; at(-14, 350); run1(10); hit('fire', -14, 360, 5, 3); V.air.step(200, true); const n = physEngine.digCount(); V.goHome(); run1(60); return [n > 0, physEngine.digCount(), V.air.day - d, JSON.parse(localStorage.getItem('wizard-sandbox:weather:v1')!).day - d]; });
  assert.deepEqual(r, [true, 0, 1, 1]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, f] = t; let p: any; try { p = await B.open(b, s.url, {}); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box')!.textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).slice(0, 900)); } if (p) await p.context().close(); } await b.close(); };
  await Promise.all([lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
