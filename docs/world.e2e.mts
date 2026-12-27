/* 두 번째 구역으로 가는 길과 월드맵을 실제 게임 페이지에서 확인한다: node docs/world.e2e.mts [이름 일부]
 * 땅과 길의 셈은 world.test.mts가 본다. 시간은 시험용 시계로 돈다. PC의 Chromium에서 도는 것이라 실제 폰의 빠르기는 여기서 알 수 없다 */
import assert from 'node:assert';
import B from './invasion.bot.js';
const which = process.argv[2] || '', PHONE = { v: 1, preset: 'low' }, tests: any[] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const TALL = { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, PC = { vp: { width: 1280, height: 720 }, gfx: PHONE }, END = { x: 13, z: 574 };
const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = !IS_TOUCH; playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; JourneyRules.skip(Journey.save()); __T.frames(5); window.at = (x, z, yaw) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; };
  window.clear = () => { run.foes.slice().forEach(f => { V.dropFoe(f.id); f.dead = true; }); run.foes.length = 0; };
  window.spot = (x, z): [number, number] => { const M = MinimapRules, far = V.map.far, A = far ? M.WORLD : M.AREAS[F.zoneOf(player.pos.z).id], S = M.sheet(innerWidth, innerHeight, HUD.safe(), A), q = M.place({ x: (A.x0 + A.x1) / 2, z: (A.z0 + A.z1) / 2 }, S.face, x, z, 1); return [S.map.x + S.map.w / 2 + q.right * S.scale, S.map.y + S.map.h / 2 - q.up * S.scale]; };
  window.info = () => document.querySelector<any>('#zm-info').textContent;
  // 조이스틱으로 (dx, dz) 쪽으로 n프레임 걷는다
  window.stride = (dx, dz, n) => { for (let i = 0; i < n; i++) { __T.walk(dx, dz); V.field.hp = 100; __frame(); } __T.walk(0, 0); };
});
const hands = async (p) => { const c = await p.context().newCDPSession(p); return async (x: number, y: number) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }; };
const mid = (p, sel): Promise<[number, number]> => p.evaluate((sel) => { const e = document.querySelector<any>(sel); if (!e) throw new Error('없음 ' + sel); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const keys = (p) => p.evaluate(() => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k !== 'wizard-sandbox:world:v1') o[k] = localStorage.getItem(k)!; } return o; });

test('거인을 이기기 전: 목이 돌무더기로 막혀 걸어서 넘지 못하고, 월드맵의 골짜기는 ?이며 눌러도 깃발이 꽂히지 않는다', TALL, async (p) => {
  await enter(p); const tap = await hands(p); const r = await p.evaluate(() => { clear(); const out: number[] = []; for (const x of [2, 8, 14]) { at(x, 292, Math.PI); stride(0, 1, 420); out.push(+player.pos.z.toFixed(1)); } return { open: F.world.open, rocks: FieldLand.pass.visible, z: out }; });
  assert.equal(r.open, false); assert.equal(r.rocks, true); assert.ok(r.z.every(z => z < 303), JSON.stringify(r)); console.log('      멈춘 자리 z ' + r.z.join(', ') + ' (돌무더기는 z 303)');
  await p.evaluate(() => { at(8, 270, Math.PI); __T.frames(3); V.map.toggle(true); }); await tap(...await mid(p, '#zm-world')); assert.equal(await p.evaluate(() => V.map.far), true); assert.equal(await p.evaluate(() => document.querySelector('#zone-map h2')!.textContent), '월드맵');
  const t = await p.evaluate(() => info()); assert.ok(t.includes('?') && t.includes('아직 갈 수 없다') && t.includes('해 지는 들녘') && !t.includes('골짜기'), t);
  await tap(...(await p.evaluate(() => spot(0, 440)) as [number, number])); assert.equal(await p.evaluate(() => V.map.goal), null); assert.ok((await p.evaluate(() => info())).includes('아직 갈 수 없는'));
  await tap(...(await p.evaluate(() => spot(1.2, 95)) as [number, number])); assert.equal(await p.evaluate(() => V.map.goal && V.map.goal.name), '깃발', '월드맵에서도 첫 들판에는 깃발이 꽂힌다');
  await tap(...await mid(p, '#zm-world')); assert.equal(await p.evaluate(() => V.map.far), false); assert.equal(await p.evaluate(() => document.querySelector('#zone-map h2')!.textContent), '해 지는 들녘');
});
test('거인을 쓰러뜨리면 길이 열린다. 그 저장으로 다시 들어와도 열려 있고, 공방과 여정의 저장은 건드리지 않는다', TALL, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const g = run.foes.find(f => f.kind === 'giant'); at(g.x, g.z - 14, 0); __T.frames(3); const before = F.world.open; g.dead = true; run.events.push({ type: 'die', foe: g, cause: 'fire', damage: 9 }); __T.frames(30); const open = F.world.open; __T.frames(330); return { before, open, rocks: FieldLand.pass.visible, giant: Journey.save().foes.giant, said: document.querySelector<any>('#den-tip, #field-tip, .den-tip')?.textContent || document.body.innerText }; });
  assert.equal(r.before, false); assert.equal(r.open, true); assert.equal(r.rocks, false); assert.ok(r.giant >= 1); assert.ok(r.said.includes('골짜기로 가는 길이 열렸다'), '길이 열렸다는 안내가 없다');
  const walked = await p.evaluate(() => { clear(); at(8, 292, Math.PI); stride(0, 1, 420); return +player.pos.z.toFixed(1); }); assert.ok(walked > 312, '열린 목을 걸어서 넘지 못했다 ' + walked);
  const saved = await keys(p); assert.ok(Object.keys(saved).some(k => k.includes('journey')), Object.keys(saved).join());
  const q = await p.context().newPage(); await q.addInitScript(() => { window.AudioContext = (window as any).webkitAudioContext = undefined; }); await q.goto(p.url()); await q.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { timeout: 60000 });
  const again = await q.evaluate(() => { const before = JSON.stringify(Object.keys(localStorage).filter(k => k !== 'wizard-sandbox:world:v1').sort().map(k => [k, localStorage.getItem(k)])); canvas.requestPointerLock = () => {}; enterField(); return { open: FieldRules.world.open, rocks: FieldLand.pass.visible, giant: Journey.save().foes.giant, same: before === JSON.stringify(Object.keys(localStorage).filter(k => k !== 'wizard-sandbox:world:v1').sort().map(k => [k, localStorage.getItem(k)])), seen: JSON.parse(localStorage.getItem('wizard-sandbox:world:v1')!).seen.length }; });
  assert.deepEqual([again.open, again.rocks, again.same], [true, false, true], JSON.stringify(again)); assert.ok(again.giant >= 1 && again.seen >= 2); await q.close();
});
test('옛 저장: 거인을 이긴 적이 있는 저장(가 본 곳의 기록이 없는)으로 들어오면 처음부터 열려 있다', TALL, async (p) => {
  await p.evaluate(() => { const s = JourneyRules.fresh ? JourneyRules.fresh() : Journey.save(); s.foes = { ...(s.foes || {}), giant: 2 }; Object.assign(Journey.save(), { foes: s.foes }); localStorage.removeItem('wizard-sandbox:world:v1'); });
  await enter(p); const r = await p.evaluate(() => ({ open: F.world.open, rocks: FieldLand.pass.visible })); assert.deepEqual(r, { open: true, rocks: false });
  await p.evaluate(() => { at(1.2, 60, Math.PI); __T.frames(3); V.map.toggle(true); document.querySelector<any>('#zm-world').click(); }); const t = await p.evaluate(() => info()); assert.ok(t.includes('비 젖은 골짜기') && t.includes('가 본 곳 0%') && !t.includes('아직 갈 수 없다'), t);
});
test('마을에서 골짜기 끝까지 길 안내를 따라 멈춤 없이 걸어간다. 구역 이름이 바뀌고, 가 본 곳이 적히고, 되돌아오는 길도 난다', TALL, async (p) => {
  await enter(p); const r = await p.evaluate((END) => { F.unlock(true); FieldLand.pass.visible = false; V.map.redraw(); clear(); at(F.START.x, F.START.z, Math.PI); __T.frames(3);
    const trip = (to, name) => { const ok = V.map.go({ id: '', name, x: to.x, z: to.z }), from = V.map.goal ? V.map.goal.far : -1; let i = 0, most = from, back = 0, stuck = 0, last = { x: player.pos.x, z: player.pos.z }; const names = new Set<string>();
      for (; i < 60 * 240 && V.map.goal; i++) { const g = V.map.goal; back = Math.max(back, g.far - most); most = Math.min(most, g.far); __T.walk(g.next.x - player.pos.x, g.next.z - player.pos.z); V.field.hp = 100; for (const f of run.foes.slice()) V.dropFoe(f.id); run.foes.length = 0; __frame(); names.add(document.querySelector<any>('#den-room, .den-room')?.textContent || ''); if (i % 120 === 119) { if (Math.hypot(player.pos.x - last.x, player.pos.z - last.z) < 2) stuck++; last = { x: player.pos.x, z: player.pos.z }; } }
      __T.walk(0, 0); return { ok, from: Math.round(from), sec: Math.round(i / 60), back: Math.round(back), stuck, gap: Math.round(Math.hypot(player.pos.x - to.x, player.pos.z - to.z)), zone: F.zoneOf(player.pos.z).id, names: [...names].filter(Boolean) }; };
    const out = trip(END, '깃발'), home = trip({ x: F.STALL.x, z: F.STALL.z }, '마을 공방'), seen = JSON.parse(localStorage.getItem('wizard-sandbox:world:v1')!).seen; return { out, home, seen: seen.length, valley: seen.filter((k: string) => +k.split(',')[1] >= 8).length }; }, END);
  console.log('      ' + JSON.stringify(r)); for (const o of [r.out, r.home]) { assert.ok(o.ok && o.gap <= 9 && o.stuck === 0, JSON.stringify(o)); assert.ok(o.back < 14, '길이 도로 길어짐 ' + JSON.stringify(o)); assert.ok(o.from > 480 && o.from < 700 && o.sec < 230, JSON.stringify(o)); }
  assert.equal(r.out.zone, 'valley'); assert.equal(r.home.zone, 'meadow'); assert.ok(r.out.names.includes('비 젖은 골짜기') && r.out.names.includes('선돌 터'), r.out.names.join()); assert.ok(r.valley >= 5 && r.seen >= 12, JSON.stringify(r));
});
test('골짜기의 기둥과 잦은 비: 길이 닫힌 동안에는 골짜기의 기둥을 세지 않는다. 서 있으면 비가 저절로 와서 축대 밑의 땅이 무르고 기둥이 기운다. 첫 들판에는 저절로 오지 않는다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const o: any = {}, hold = (n) => { for (let i = 0; i < n; i++) { V.field.hp = 100; __frame(); } }; o.shut = [V.pillars(), V.columns().filter(c => c.z > 300).length]; F.unlock(true); o.open = [V.pillars(), V.columns().filter(c => c.z > 300).length]; clear();
    at(8, 150); hold(3600); o.meadow = V.rain.rains.length + V.rain.wet.size; /* 첫 들판에서 1분 */
    const t = F.SPOTS.find(s => s.id === 'terrace'); at(t.x + 14, t.z); hold(30); clear(); o.awake = V.awake; o.posts = V.rain.pillars.length; let first = -1, poured = 0, soft = 0, lean = 0;
    for (let i = 0; i < 3600; i++) { V.field.hp = 100; __frame(); if (V.rain.raining(t.x, t.z)) { poured++; if (first < 0) first = i / 60; } soft = Math.max(soft, V.rain.softAt(t.x - 0.6, t.z)); for (const q of V.rain.pillars) lean = Math.max(lean, q.a * 180 / Math.PI); }
    o.first = +first.toFixed(1); o.poured = +(poured / 60).toFixed(1); o.soft = +soft.toFixed(2); o.lean = +lean.toFixed(2); o.standing = V.pillars(); return o;
  });
  console.log('      ' + JSON.stringify(r)); assert.equal(r.meadow, 0, '첫 들판에 비가 저절로 왔다'); assert.deepEqual([r.shut, r.open], [[17, 0], [30, 13]], '닫힌 동안에는 골짜기의 기둥을 세지 않는다'); assert.equal(r.awake, 'terrace'); assert.equal(r.posts, 5);
  assert.ok(r.first > 0 && r.first < 20, '첫 비 ' + r.first); assert.ok(r.poured >= 12, '내린 시간 ' + r.poured); assert.ok(r.soft > 0.5, '땅이 무르지 않았다 ' + r.soft); assert.ok(r.lean > 0.3, '기둥이 기울지 않았다 ' + r.lean);
});
test('나무다리와 무리: 다리 위에 설 수 있고, 골짜기의 무리는 다가가면 알아채고 덤빈다', PC, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const o: any = {}; F.unlock(true); const b = F.SPOTS.find(s => s.id === 'bridge'); player.pos.set(b.x, 3, b.z); player.vel.set(0, 0, 0); for (let i = 0; i < 120; i++) { V.field.hp = 100; __frame(); }
    o.feet = +(player.pos.y - 1.7).toFixed(2); o.bed = +F.groundY(b.x, b.z).toFixed(2); o.logs = pieces.filter(q => q.den && q.den.kind === 'log' && q.cell === 'bridge' && !q.disturbed).length;
    const pack = V.field.packs.find(q => q.z > 380 && q.z < 390), f = pack.foes[0]; o.pack = pack.foes.map(q => q.kind); at(f.x + 6, f.z + 6); let woke = -1; for (let i = 0; i < 1500 && woke < 0; i++) { V.field.hp = 100; __T.aim(f.x, 1, f.z); __T.look(); __frame(); if (pack.foes.some(q => q.act !== 'idle')) woke = i; } o.woke = woke; o.acts = pack.foes.map(q => q.act); return o;
  });
  console.log('      ' + JSON.stringify(r)); assert.ok(r.feet > 0.3 && r.feet < 0.9, '다리 위가 아니다 ' + r.feet); assert.ok(r.bed < -0.4); assert.equal(r.logs, 10); assert.deepEqual(r.pack, ['horn', 'horn', 'fox']); assert.ok(r.woke >= 0, '무리가 알아채지 못했다');
});
test('열 번 오가도 그림의 메모리(도형·텍스처·장면의 물건)가 늘지 않는다', PC, async (p) => {
  await enter(p); const r = await p.evaluate(() => { F.unlock(true); FieldLand.pass.visible = false; clear(); const look = () => { const g = renderer.info.memory; return [g.geometries, g.textures, scene.children.length, pieces.length]; }, hop = () => { for (const [x, z, yaw] of [[8, 250, Math.PI], [8, 300, Math.PI], [0, 380, Math.PI], [4, 450, Math.PI], [13, 560, Math.PI], [0, 380, 0], [8, 300, 0], [8, 200, 0]]) { at(x, z, yaw); clear(); for (let i = 0; i < 12; i++) __frame(); __draw(); } };
    hop(); hop(); const a = look(); for (let i = 0; i < 10; i++) hop(); return { a, b: look(), heap: (performance as any).memory ? Math.round((performance as any).memory.usedJSHeapSize / 1e6) : -1 }; });
  console.log('      두 번 뒤 ' + r.a.join('/') + ' → 열두 번 뒤 ' + r.b.join('/') + ' (도형/텍스처/장면/조각), JS 힙 ' + r.heap + 'MB'); assert.deepEqual(r.b, r.a);
});
for (const [name, w, h] of [['320×568', 320, 568], ['390×844', 390, 844], ['844×390', 844, 390], ['1280×720', 1280, 720]] as [string, number, number][]) test('월드맵 ' + name + ': 단추가 44px 이상이고 화면 안이며 닫기·쪽지·이름과 겹치지 않는다. 쪽지가 넘치지 않는다', { vp: { width: w, height: h }, touch: w !== 1280, gfx: PHONE }, async (p) => {
  await enter(p); const bad = await p.evaluate(() => { const bad: string[] = [], R = (s: string) => document.querySelector<any>(s).getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const look = (what: string) => { const k = R('#zm-world'), i = document.querySelector<any>('#zm-info'); if (k.width < 44 || k.height < 44) bad.push(what + ' 단추가 작다 ' + k.width + 'x' + k.height); if (k.left < 0 || k.top < 0 || k.right > innerWidth || k.bottom > innerHeight) bad.push(what + ' 단추가 밖'); for (const s of ['#zm-x', '#zm-info', '#zone-map h2']) if (hit(k, R(s))) bad.push(what + ' 단추가 ' + s + '와 겹침'); const e = document.querySelector<any>('#zm-world'); if (e.scrollWidth > e.clientWidth + 1) bad.push(what + ' 단추 글자가 넘침');
      const a = i.getBoundingClientRect(), m = R('#zm-paper'); if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push(what + ' 쪽지가 밖'); if (hit(a, m)) bad.push(what + ' 쪽지가 지도를 덮음'); if (i.scrollWidth > i.clientWidth + 1 || i.scrollHeight > i.clientHeight + 1) bad.push(what + ' 쪽지가 넘침 ' + i.scrollHeight + '>' + i.clientHeight); if (m.left < -1 || m.top < -1 || m.right > innerWidth + 1 || m.bottom > innerHeight + 1) bad.push(what + ' 지도가 밖'); };
    clear(); at(1.2, 60, Math.PI); __T.frames(200); V.map.toggle(true); look('구역'); V.map.act('world'); look('월드맵 닫힘'); V.map.toggle(false); F.unlock(true); V.map.redraw(); playing = true; at(4, 450, Math.PI); __T.frames(20); V.map.go({ id: '', name: '깃발', x: 13, z: 574 }); playing = true; V.map.toggle(true); look('골짜기 구역'); V.map.act('world'); look('월드맵 열림'); return bad; });
  assert.deepEqual(bad, []);
});

(async () => {
  const s = await B.serve({ fieldOnly: true }), list = tests.filter(t => t[0].includes(which)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, { ...o, fieldOnly: true }); await f(p); assert.equal(await p.evaluate(() => document.querySelector<any>('#error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 14).join('\n      ')); } finally { if (p) await p.context().close(); } } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
