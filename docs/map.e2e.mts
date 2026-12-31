/* 지도 창과 길찾기를 실제 게임 페이지에서 손가락과 마우스로 확인한다: node docs/map.e2e.mts [이름 일부]
 * 미니맵과 적의 표시는 sense-map.e2e.mts, 길의 셈은 route.test.mts가 본다. 시간은 시험용 시계로 돈다 */
import assert from 'node:assert';
import B from './invasion.bot.js';
const which = process.argv[2] || '', PHONE = { v: 1, preset: 'low' }, tests: any[] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const TALL = { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, PC = { vp: { width: 1280, height: 720 }, gfx: PHONE };
const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = !IS_TOUCH; playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; JourneyRules.skip(Journey.save()); __T.frames(5); window.at = (x, z, yaw) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; };
  window.clear = () => { run.foes.slice().forEach(f => { V.dropFoe(f.id); f.dead = true; }); run.foes.length = 0; };
  // 땅 위의 자리가 지도 창의 어디에 그려지는가
  window.spot = (x, z): [number, number] => { const M = MinimapRules, S = M.sheet(innerWidth, innerHeight, HUD.safe()), A = M.AREA, q = M.place({ x: (A.x0 + A.x1) / 2, z: (A.z0 + A.z1) / 2 }, S.face, x, z, 1); return [S.map.x + S.map.w / 2 + q.right * S.scale, S.map.y + S.map.h / 2 - q.up * S.scale]; };
  window.info = () => document.querySelector<any>('#zm-info').textContent;
});
const hands = async (p) => { const c = await p.context().newCDPSession(p); return async (x: number, y: number) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }; };
const mid = (p, sel): Promise<[number, number]> => p.evaluate((sel) => { const e = document.querySelector<any>(sel); if (!e) throw new Error('없음 ' + sel); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const seat = (p, id: string): Promise<[number, number]> => p.evaluate((id) => { const m = id === 'stall' ? F.STALL : F.MARKS[id]; return spot(m.x, m.z); }, id), now = (p) => p.evaluate(() => ({ map: V.map.open, menu: Journey.open, playing, goal: V.map.goal && V.map.goal.name }));

test('폰: 미니맵을 누르면 지도 창이 따로 뜨고, 곳을 누르면 깃발이 꽂히고, 닫으면 들판에 방향과 거리가 남는다', TALL, async (p) => {
  await enter(p); const tap = await hands(p); await p.evaluate(() => { clear(); at(1.2, 60, Math.PI); __T.frames(3); }); await tap(...await mid(p, '#field-map')); assert.deepEqual(await now(p), { map: true, menu: false, playing: false, goal: null }); assert.ok((await p.evaluate(() => info())).includes('누르면'));
  await tap(...await seat(p, 'tree')); let n = await now(p); assert.equal(n.goal, '가 보지 않은 곳', '아직 모르는 곳의 이름은 알려 주지 않는다'); assert.match(await p.evaluate(() => info()), /걸어서 \d+m/); await tap(...await mid(p, '[data-map=walk]')); n = await now(p); assert.deepEqual([n.map, n.playing, n.goal], [false, true, '가 보지 않은 곳']);
  const r = await p.evaluate(() => { __T.frames(4); const m = document.querySelector<any>('#jn-mark'), a = V.map.goal.far; return { on: m.className, far: m.querySelector('u').textContent, a }; }); assert.ok(r.on.includes('way') && r.on.includes('on'), r.on); assert.equal(r.far, Math.round(r.a) + 'm');
});
test('마을 공방과 마탑 층계 문을 따로 찍고 마탑 문까지 길을 찾는다', TALL, async (p) => {
  await enter(p);
  const tap = await hands(p);
  await p.evaluate(() => { clear(); __T.frames(5); V.map.toggle(true); });
  await tap(...await seat(p, 'stall'));
  assert.equal((await now(p)).goal, '마을 공방');
  const gate: [number,number] = await p.evaluate(() => {
    const { x, z } = MageTowerRules.GATE;
    return spot(x,z);
  });
  await tap(...gate);
  assert.equal((await now(p)).goal, '마탑 층계 문');
  assert.match(await p.evaluate(() => info()), /걸어서 [1-9]\d*m/);
  await tap(...await mid(p, '[data-map=walk]'));
  const reached = await p.evaluate(() => {
    const { x, z } = MageTowerRules.GATE;
    at(x,z+4,0); __T.frames(5);
    return !V.map.goal && document.querySelector('#field-act.on')?.textContent?.includes('마탑 들어가기');
  });
  assert.ok(reached);
});

test('길찾기: 표시를 따라 걸으면 거리가 줄고, 막힌 곳에 걸리지 않고 닿으며, 닿으면 깃발이 사라진다', TALL, async (p) => {
  await enter(p); const r = await p.evaluate(() => { clear(); at(1.2, 40, Math.PI); __T.frames(3); const out: any[] = []; for (const id of ['ruin', 'tree', 'ring']) { const m = F.MARKS[id], ok = V.map.go({ id, name: m.name, x: m.x, z: m.z }), from = V.map.goal.far; let i = 0, most = from, back = 0; for (; i < 60 * 90 && V.map.goal; i++) { const g = V.map.goal; back = Math.max(back, g.far - most); most = Math.min(most, g.far); __T.walk(g.next.x - player.pos.x, g.next.z - player.pos.z); V.field.hp = 100; for (const f of run.foes.slice()) V.dropFoe(f.id); run.foes.length = 0; __frame(); } __T.walk(0, 0); out.push({ id, ok, from: Math.round(from), sec: Math.round(i / 60), back: Math.round(back), gap: Math.round(Math.hypot(player.pos.x - m.x, player.pos.z - m.z)) }); } return out; });
  for (const o of r) { assert.ok(o.ok && o.sec < 88 && o.gap <= 9, JSON.stringify(r)); assert.ok(o.back < 12, '길이 도로 길어짐 ' + JSON.stringify(o)); } console.log('      ' + JSON.stringify(r));
});
test('지도의 빈 땅에는 깃발만, 갈 수 없는 산과 호수에는 꽂히지 않는다. 뽑으면 사라진다', TALL, async (p) => {
  await enter(p); const tap = await hands(p); await p.evaluate(() => { clear(); at(1.2, 60, Math.PI); __T.frames(2); V.map.toggle(true); }); const no: [number, number] = await p.evaluate(() => { const A = MinimapRules.AREA; for (let x = A.x0 + 6; x < A.x1 - 6; x += 5) for (let z = A.z0 + 6; z < A.z1 - 6; z += 5) if (F.edge(x, z) > 12) return spot(x, z); });
  await tap(...no); assert.equal((await now(p)).goal, null); assert.ok((await p.evaluate(() => info())).includes('갈 수 없는')); await tap(...(await p.evaluate(() => spot(1.2, 95)) as [number, number])); assert.equal((await now(p)).goal, '깃발'); await tap(...await mid(p, '[data-map=pull]')); assert.deepEqual(await now(p), { map: true, menu: false, playing: false, goal: null }); await tap(...await mid(p, '#zm-x')); assert.equal((await now(p)).playing, true); await p.evaluate(() => __T.frames(3)); assert.ok(!await p.evaluate(() => document.querySelector<any>('#jn-mark').classList.contains('on')));
});
test('마을로 돌아가기: 지도에서 마을을 눌러 바로 돌아간다. 싸우는 중에는 막힌다', TALL, async (p) => {
  await enter(p); const tap = await hands(p); await p.evaluate(() => { const f = run.foes.find(f => f.kind === 'horn'); at(f.x + 8, f.z); V.field.sense.hit(f, player.pos); __T.frames(4); V.map.toggle(true); }); await tap(...await seat(p, 'stall')); assert.ok(await p.evaluate(() => document.querySelector<any>('[data-map=home]').disabled && info().includes('싸우는 중'))); await tap(...await mid(p, '[data-map=home]')); assert.equal((await now(p)).map, true); assert.equal(await p.evaluate(() => V.atHome()), false);
  await tap(...await mid(p, '[data-map=pull]')); await tap(...await mid(p, '#zm-x')); await p.evaluate(() => { at(1.2, 60); __T.frames(200, () => { clear(); V.field.hp = 100; }); V.map.toggle(true); }); await tap(...await seat(p, 'stall')); await tap(...await mid(p, '[data-map=home]')); await p.evaluate(() => __T.frames(5)); assert.deepEqual(await p.evaluate(() => V.atHome()), true); assert.deepEqual(await now(p), { map: false, menu: false, playing: true, goal: null });
});
test('메뉴에서 지도로: 메뉴가 접히고 지도가 뜨며, 닫으면 들판이다. 미니맵을 꺼도 열린다', TALL, async (p) => {
  await enter(p); const tap = await hands(p); await p.evaluate(() => { Settings.set('hud.map', false); __T.frames(2); }); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector<any>('#field-map')).display), 'none'); await tap(...await mid(p, '#jn-menu')); assert.equal((await now(p)).menu, true); await p.touchscreen.tap(...await mid(p, '#jn-tabs [data-val=map]')); assert.deepEqual(await now(p), { map: true, menu: false, playing: false, goal: null }); await tap(...await mid(p, '#zm-x')); assert.deepEqual(await now(p), { map: false, menu: false, playing: true, goal: null });
  await p.evaluate(() => { playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden'); Journey.show('bag'); document.querySelector<any>('#jn-tabs [data-val=map]').click(); }); assert.equal((await now(p)).map, true, '멈춤 화면에서 연 메뉴에서도');
});
test('기둥 의뢰의 길 찾기는 아직 서 있는 가장 가까운 기둥으로 간다. 불꽃탄을 끝까지 모아 쏘면 넘어가고 의뢰가 오른다', TALL, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const J = JourneyRules, S = Journey.save(), q = Journey.data.quests.find(q => q.id === 'q.fell.pillar'), out: any[] = []; J.accept(S, q); at(-38, 168, 0, 0); __T.frames(20); for (let k = 0; k < 3; k++) { clear(); const to = Journey.wayTo(q), all = V.columns(), least = Math.min(...all.map(c => Math.hypot(c.x - player.pos.x, c.z - player.pos.z))), near = Math.hypot(to.x - player.pos.x, to.z - player.pos.z) - least < 0.01; at(to.x + 1, to.z + 9); let n = 0; const was = S.quests[q.id].got[0];
    while (n < 4 && S.quests[q.id].got[0] === was) { clear(); for (let i = 0; i < 12; i++) { const c = HeroView.cam; player.yaw = Math.atan2(c.x - to.x, c.z - to.z); player.pitch = Math.atan2(F.groundY(to.x, to.z) + 1.8 - c.y, Math.hypot(to.x - c.x, to.z - c.z)); __frame(); } charging = false; mana = 100; craftRest = 0; pickCraft(0); release(1); n++; __T.frames(170); } out.push([to.name, V.map.go(to), near, n, S.quests[q.id].got[0], V.columns().length === all.length - 1, V.pillars() === V.columns().length]); } return out; });
  assert.deepEqual(r, [1, 2, 3].map(k => ['돌기둥', true, true, 1, k, true, true]), JSON.stringify(r));
});
test('의뢰의 길 찾기: 사냥감 무리, 기둥이 선 곳, 공방으로 길을 표시하고 창을 닫는다', TALL, async (p) => {
  await enter(p);
  const r = await p.evaluate(() => {
    const out: any = {}, J = JourneyRules, S = Journey.save(), Q = Journey.data.quests;
    const way = (id) => {
      Journey.show('quest');
      const button = document.querySelector<HTMLButtonElement>('[data-do=way][data-val="' + id + '"]');
      if (!button) throw Error('길 찾기 단추 없음 ' + id);
      button.click();
      const g = V.map.goal;
      return [Journey.open, playing, g && g.name];
    };
    // 새 모험에서 골짜기의 연구일지 의뢰는 아직 열리지 않는다.
    const valley = 'q.valley.tracks';
    Journey.show('quest');
    out.valleyVisible = !!document.querySelector('.jn-quest[data-id="' + valley + '"]');
    Journey.close();
    S.foes.giant = 1; F.unlock(true); Evidence.book.save.solved = true;
    __T.frames(5); // 마을에 있는 동안 골짜기 무리를 배치한다.
    for (const q of Q) J.accept(S, q);
    at(1.2, 60); __T.frames(3);
    for (const q of Q) out[q.id] = way(q.id);
    Journey.tell('kill', 'fox', 9);
    out.ready = way('q.hunt.fox'); out.track = S.track;
    return out;
  });
  assert.equal(r.valleyVisible, false);
  assert.deepEqual(r['q.valley.tracks'], [false, true, '도롱뇽 물길']);
  assert.deepEqual(r['q.hunt.fox'], [false, true, '덤불여우 무리']); assert.ok(/무리$/.test(r['q.gather.wood'][2]), r['q.gather.wood'][2]); assert.ok(['돌기둥', '선돌'].includes(r['q.fell.pillar'][2]), r['q.fell.pillar'][2]); assert.equal(r['q.craft.new'][2], '마을 공방'); assert.equal(r.ready[2], '마을 공방', '다 했으면 보상을 받을 곳으로');
});
test('PC: M으로 열고 마우스로 꽂는다. 메뉴에서도 M으로 넘어간다. 들판을 나가면 깃발이 남지 않는다', PC, async (p) => {
  await enter(p); await p.evaluate(() => { clear(); at(1.2, 60, Math.PI); __T.frames(2); }); await p.keyboard.press('KeyM'); await p.mouse.click(...await seat(p, 'ruin')); assert.ok((await now(p)).goal); await p.keyboard.press('Tab'); await p.keyboard.press('KeyM'); assert.equal((await now(p)).map, false); await p.evaluate(() => { wantPlay = false; locked = playing = true; }); await p.keyboard.press('KeyB'); assert.equal((await now(p)).menu, true); await p.keyboard.press('KeyM'); const n = await now(p); assert.deepEqual([n.map, n.menu], [true, false]);
  await p.keyboard.press('Escape'); assert.ok(!await p.evaluate(() => pauseOverlay.classList.contains('hidden'))); await p.evaluate(() => leaveInvasion()); assert.equal(await p.evaluate(() => V.map.goal), null);
});
test('멈춤 화면의 마을로 돌아가기도 싸우는 중에는 막힌다', TALL, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const b = document.querySelector<any>('#restart-btn'), stop = () => { playing = false; pauseOverlay.classList.remove('hidden'); }, out: any[] = [], on = () => new Promise(f => setTimeout(f, 30)); return (async () => {
    at(1.2, 60); __T.frames(200, () => { clear(); V.field.hp = 100; }); stop(); await on(); out.push(b.disabled, b.textContent); pauseOverlay.classList.add('hidden'); V.field.calm = 0; stop(); await on(); out.push(b.disabled, b.textContent); b.click(); out.push(Math.round(player.pos.z)); pauseOverlay.classList.add('hidden'); V.field.calm = 9; stop(); await on(); b.click(); __T.frames(3); out.push(V.atHome()); return out; })(); });
  assert.deepEqual(r, [false, '마을로 돌아가기', true, '싸우는 중에는 돌아갈 수 없어요', 60, true]);
});
test('PC: 진짜로 마우스를 붙잡은 채 M으로 열고 닫으면, 멈춤 화면 없이 놓았다가 다시 붙잡는다', PC, async (p) => {
  await p.click('#field-btn');
  await p.evaluate(() => __T.frames(2)); // 타이틀의 준비 화면을 그린 뒤 필드를 연다.
  assert.ok(await p.evaluate(() => FieldView.on)); await B.wait(p, () => locked && playing); await p.evaluate(() => __T.frames(10)); const s = () => p.evaluate(() => [FieldView.map.open, locked, playing, pauseOverlay.classList.contains('hidden')]);
  await p.keyboard.press('KeyM'); await B.wait(p, () => !locked); assert.deepEqual(await s(), [true, false, false, true]); await p.keyboard.press('KeyM'); await B.wait(p, () => locked); assert.deepEqual(await s(), [false, true, true, true]); await p.evaluate(() => document.exitPointerLock());
});
for (const [name, w, h] of [['320×568', 320, 568], ['390×844', 390, 844], ['568×320', 568, 320], ['844×390', 844, 390], ['1280×720', 1280, 720]] as [string, number, number][]) test('지도 창 ' + name + ': 단추 44px 이상, 쪽지가 넘치거나 지도를 덮지 않는다', { vp: { width: w, height: h }, touch: w !== 1280, gfx: PHONE }, async (p) => {
  await enter(p); const bad = await p.evaluate((touch) => { const bad: string[] = [], look = (what) => { const i = document.querySelector<any>('#zm-info'), a = i.getBoundingClientRect(), m = document.querySelector<any>('#zm-paper').getBoundingClientRect(); if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push(what + ' 쪽지가 밖'); if (a.left < m.right - 1 && m.left < a.right - 1 && a.top < m.bottom - 1 && m.top < a.bottom - 1) bad.push(what + ' 쪽지가 지도를 덮음'); if (i.scrollWidth > i.clientWidth + 1 || i.scrollHeight > i.clientHeight + 1) bad.push(what + ' 쪽지가 넘침 ' + [i.scrollWidth, i.clientWidth, i.scrollHeight, i.clientHeight]); for (const b of document.querySelectorAll<any>('#zone-map button')) { const r = b.getBoundingClientRect(); if (Math.min(r.width, r.height) < 44) bad.push(what + ' 작다 ' + b.textContent); if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) bad.push(what + ' 글이 넘침 ' + b.textContent); } };
    clear(); at(1.2, 60); __T.frames(200); for (const safe of touch ? [null, innerWidth > innerHeight ? { t: 0, l: innerWidth < 600 ? 24 : 59, r: innerWidth < 600 ? 24 : 59, b: 21 } : { t: 59, l: 0, r: 0, b: 34 }] : [null]) { HUD.place(safe); V.map.go(null); V.map.toggle(true); look('범례'); for (const id of ['tree', 'ruin']) { V.map.toggle(false); V.map.go({ id, name: F.MARKS[id].name, x: F.MARKS[id].x, z: F.MARKS[id].z }); playing = true; V.map.toggle(true); look(id); } V.map.toggle(false); V.map.go({ id: 'stall', name: '마을 공방', x: F.STALL.x, z: F.STALL.z }); playing = true; V.map.toggle(true); if (document.querySelector<any>('[data-map=home]').disabled) bad.push('마을 단추가 막힘'); look('마을'); V.map.toggle(false); playing = true; } return bad; }, w !== 1280); assert.deepEqual(bad, []);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(which)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); assert.equal(await p.evaluate(() => document.querySelector<any>('#error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 14).join('\n      ')); } finally { if (p) await p.context().close(); } } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
