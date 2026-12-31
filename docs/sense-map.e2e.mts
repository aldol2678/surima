/* 적의 눈 표시, 미니맵, 구역 지도, 화면 밖 화살표를 실제 게임 페이지에서 확인한다: node docs/sense-map.e2e.mts [이름 일부]
 * 손가락은 크로미움의 터치 입력으로 넣는다. 시간은 시험용 시계로 돈다 */
import assert from 'node:assert';
import B from './invasion.bot.js';
const pick = process.argv[2] || '', PHONE = { v: 1, preset: 'low' }, tests: any[] = [], test = (name: string, opt: any, f: (p: any) => Promise<void>) => tests.push([name, opt, f]);
const enter = (p) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = !IS_TOUCH; playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
  window.F = FieldRules; window.V = FieldView; __T.frames(5); window.at = (x, z, yaw) => { player.pos.set(x, F.groundY(x, z) + 1.7, z); player.vel.set(0, 0, 0); if (yaw !== undefined) player.yaw = yaw; };
  window.only = (keep) => { run.foes = run.foes.filter(f => f === keep || (V.dropFoe(f.id), f.dead = true, false)); };
  // f가 보는 쪽 d m 앞의 트인 자리에 서서 f를 본다
  window.front = (f, d) => { f.wander = 99; f.tx = f.x; f.tz = f.z; for (let k = 0; k < 24; k++) { const a = f.face + k * Math.PI / 12, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; if (F.trace(f.x, 1.2, f.z, x, 1.1, z, 0.02) < 0 && F.grassIn(x, z) < -1 && F.edge(x, z) < -2) { f.face = a; at(x, z, Math.atan2(x - f.x, z - f.z)); return true; } } return false; };
});
const hands = async (p) => { const c = await p.context().newCDPSession(p), on: any = {}, send = (type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: Object.entries<any>(on).map(([id, [x, y]]) => ({ id: +id, x, y })) }); return { down: (id, x, y) => { on[id] = [x, y]; return send('touchStart'); }, move: (id, x, y) => { on[id] = [x, y]; return send('touchMove'); }, up: (id) => { const [x, y] = on[id]; delete on[id]; return c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); } }; };
const frames = (p, n) => p.evaluate((n) => __T.frames(n), n), mid = (p, sel): Promise<number[]> => p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const same = (p) => p.evaluate(() => ({ open: V.map.open, playing, cls: document.body.classList.contains('playing') }));

const VIEWS: [string, number, number, boolean][] = [['폰 320×568', 320, 568, true], ['폰 390×844', 390, 844, true], ['폰 412×915', 412, 915, true], ['폰 844×390', 844, 390, true], ['폰 915×412', 915, 412, true], ['PC 1280×720', 1280, 720, false], ['PC 1920×1080', 1920, 1080, false]];
for (const [name, w, h, touch] of VIEWS) test(`자리 ${name}: 미니맵이 단추와 판에 겹치지 않고, 지도가 화면 안에 든다`, { vp: { width: w, height: h }, touch, gfx: PHONE }, async (p) => {
  await enter(p); for (const left of touch ? [false, true] : [false]) for (const safe of touch ? [null, w > h ? { t: 0, l: 59, r: 59, b: 21 } : { t: 59, l: 0, r: 0, b: 34 }] : [null]) {
    const r = await p.evaluate(([left, safe]) => {
      V.ctl.left = left; HUD.place(safe); at(10.5, 95); __T.frames(8); const box = (e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.className, x: b.x, y: b.y, w: b.width, h: b.height }; }, vis = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; };
      const map = box(document.getElementById('field-map')), others = [...document.querySelectorAll<HTMLElement>('.tc-btn, .cslot, #joystick, #den-stat, #den-room, #field-goods, #field-act, #field-boss, #field-keys, #btn-pause')].filter(vis).map(box), over = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5, s = safe || { t: 0, l: 0, r: 0, b: 0 };
      const bad = others.filter(o => over(o, map)).map(o => o.id); if (map.x < s.l || map.y < s.t || map.x + map.w > innerWidth - s.r || map.y + map.h > innerHeight - s.b) bad.push('화면 밖'); const top = document.elementFromPoint(map.x + map.w / 2, map.y + map.h / 2); if (!document.getElementById('field-map').contains(top)) bad.push('눌리지 않음: ' + (top && top.id));
      V.map.toggle(true); const c = box(document.querySelector('#zone-map button')); if (c.w < 44 || c.x < s.l || c.y < s.t || c.x + c.w > innerWidth - s.r) bad.push('닫기 ' + JSON.stringify(c)); V.map.toggle(false); return { bad, w: map.w, n: others.length };
    }, [left, safe]);
    assert.deepEqual(r.bad, [], JSON.stringify([left, safe])); assert.ok(r.w >= 80 && r.n >= (touch ? 10 : 4), JSON.stringify(r));
  }
});
test('구역 지도: 미니맵을 누르면 열리고 세계가 멈춘다. 닫으면 이어진다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const [x, y] = await mid(p, '#field-map'), h = await hands(p), t = () => p.evaluate(() => [V.field.time, player.pos.x, player.pos.z]); await frames(p, 20); await h.down(1, x, y); await h.up(1); assert.deepEqual(await same(p), { open: true, playing: false, cls: false });
  const a = await t(); await frames(p, 60); assert.deepEqual(await t(), a, '멈춘 동안 시간이 흐른다'); const [cx, cy] = await mid(p, '#zone-map button'); await h.down(1, cx, cy); await h.up(1); assert.deepEqual(await same(p), { open: false, playing: true, cls: true }); await frames(p, 30); assert.ok((await t())[0] > a[0] + 0.4);
});
test('손가락 여럿: 조이스틱을 민 채로 지도를 열고 닫아도 이어서 달린다. 모으던 마법은 쏘지 않는다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); await p.evaluate(() => { only(null); at(1.2, 60, Math.PI); }); const h = await hands(p); await h.down(1, 75, 640); await h.move(1, 75, 555); await frames(p, 20); const go = () => p.evaluate(() => Math.hypot(player.vel.x, player.vel.z)); assert.ok(await go() > 9, '달리기');
  const [x, y] = await mid(p, '#field-map'); await h.down(2, x, y); await h.up(2); assert.equal((await same(p)).open, true); const [cx, cy] = await mid(p, '#zone-map button'); await h.down(2, cx, cy); await h.up(2); assert.equal((await same(p)).open, false); await frames(p, 20); assert.ok(await go() > 9, '지도를 닫은 뒤 달리기'); await h.up(1); await frames(p, 40); assert.ok(await go() < 0.5, '뗐는데 계속 간다');
  const [fx, fy] = await mid(p, '.cslot'); await h.down(3, fx, fy); await frames(p, 20); assert.ok(await p.evaluate(() => charging)); const casts = await p.evaluate(() => mana); await h.down(2, x, y); await h.up(2); await h.up(3); await h.down(2, cx, cy); await h.up(2); await frames(p, 5); assert.equal(await p.evaluate(() => charging), false); assert.ok(await p.evaluate(() => mana) >= casts, '지도 뒤에서 마법이 나갔다');
});
test('손가락 여럿: 움직이던 손가락을 먼저 떼도 다른 손가락의 입력이 이어진다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); await p.evaluate(() => { only(null); at(1.2, 60, Math.PI); }); const h = await hands(p), [fx, fy] = await mid(p, '.cslot'); await h.down(1, 75, 640); await h.move(1, 75, 555); await frames(p, 10); await h.down(2, fx, fy); await frames(p, 5); await h.up(1); await frames(p, 10);
  const a = await p.evaluate(() => ({ charging, charge, joy: joyVec.mag })); assert.ok(a.charging && a.charge > 0.05 && a.joy === 0, JSON.stringify(a)); await frames(p, 10); const b = await p.evaluate(() => charge); assert.ok(b > a.charge, '모으기가 멈춤'); await h.down(1, 75, 640); await h.move(1, 75, 555); await frames(p, 20); assert.ok(await p.evaluate(() => joyVec.mag > 0.9 && charging), '다시 댄 조이스틱'); await h.up(2); await frames(p, 3); assert.equal(await p.evaluate(() => charging), false); assert.ok(await p.evaluate(() => joyVec.mag > 0.9)); await h.up(1);
});
test('PC: M으로 열고 M으로 닫으면 이어지고, Esc로 닫으면 멈춤 화면이 나온다. 열린 동안 마우스는 시점을 돌리지 않는다. C를 누르면 걷는다', { vp: { width: 1280, height: 720 }, gfx: PHONE }, async (p) => {
  await enter(p); await p.evaluate(() => { only(null); at(1.2, 60, Math.PI); }); for (const k of ['m', 'Escape']) { await p.keyboard.press('m'); assert.deepEqual(await same(p), { open: true, playing: false, cls: false }); const yaw = await p.evaluate(() => player.yaw); await p.mouse.move(300, 300); await p.mouse.move(700, 380); assert.equal(await p.evaluate(() => player.yaw), yaw); await p.keyboard.press(k); const r = await p.evaluate(() => [V.map.open, wantPlay, pauseOverlay.classList.contains('hidden')]); assert.deepEqual(k === 'm' ? r : [r[0], r[2]], k === 'm' ? [false, true, true] : [false, false], k); await p.evaluate(() => { wantPlay = false; locked = playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); }); }
  const v = () => p.evaluate(() => [Math.hypot(player.vel.x, player.vel.z), V.field.sense.of(run.foes[0]) && 0]); await p.keyboard.down('w'); await frames(p, 40); assert.ok((await v())[0] > 9.5, '달리기'); await p.keyboard.down('c'); await frames(p, 40); const slow = (await v())[0]; assert.ok(slow > 4 && slow < 7, '걷기 ' + slow); await p.keyboard.up('c'); await p.keyboard.up('w');
});
test('표시: 모름은 감은 눈, 의심은 차오르는 ?, 발견은 !. 모르는 적은 미니맵에 없다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => {
    const f = run.foes.find(f => f.kind === 'horn'), out: any = { fill: [] }, tell = (label = '뿔멧') => { const e = [...document.querySelectorAll<HTMLElement>('.fp.on')].find(e => e.style.transform && e.querySelector('b').textContent === label); return e ? e.className : ''; }, red = () => { const from = document.querySelector<HTMLCanvasElement>('#field-map canvas'), c = document.createElement('canvas'); c.width = from.width; c.height = from.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(from, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let r = 0, y = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 240 && d[i + 1] > 45 && d[i + 1] < 75 && d[i + 2] < 50) r++; if (d[i] > 245 && d[i + 1] > 200 && d[i + 1] < 220 && d[i + 2] < 60) y++; } return [r, y]; };
    only(f); out.open = front(f, 16.5); __T.frames(40); out.calm = [tell(), red()]; front(f, 11); for (let i = 0; i < 200 && f.act !== 'notice'; i++) { __frame(); const m = V.field.sense.of(f); if (m.mark === '?') { out.ask = out.ask || [tell(), red()]; out.fill.push(+m.meter.toFixed(2)); } } __T.frames(3); out.known = [tell(), red()]; __T.frames(80);
    // 무속성 공격을 준비하는 동안에는 attackSign이 이름 앞에 ○를 붙인다.
    out.chase = tell(f.act === 'windup' && f.swing?.element === 'none' ? '○ 뿔멧' : '뿔멧');
    return out;
  });
  assert.ok(r.open); assert.ok(r.calm[0].includes('calm'), r.calm[0]); assert.deepEqual(r.calm[1], [0, 0], '모르는 적이 미니맵에 보인다'); assert.ok(r.ask[0].includes('ask') && r.ask[1][1] > 5 && r.ask[1][0] === 0, JSON.stringify(r.ask)); assert.ok(r.fill.length > 10 && r.fill.at(-1) > r.fill[0]); assert.ok(r.known[0].includes('bang') && r.known[1][0] > 5, JSON.stringify(r.known)); assert.ok(r.chase.includes('known'), r.chase);
});
test('화면 밖 공격: 닿기 전에 그쪽 가장자리에 화살표가 뜨고, 돌아보면 사라진다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { const f = run.foes.find(f => f.kind === 'horn'), out: any = {}; only(f); front(f, 9); V.field.sense.hit(f, player.pos); const back = Math.PI * 0.75; let n = 0; for (; n < 900 && !document.querySelector('#field-warn i.on'); n++) { V.field.hp = 100; player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z) + back; __frame(); } const e = document.querySelector<HTMLElement>('#field-warn i.on'); if (!e) return null; const hits = V.field.stats.hits, b = e.getBoundingClientRect(); out.x = b.x + b.width / 2; out.y = b.y + b.height / 2; let t = 0; for (; t < 120 && V.field.stats.hits === hits; t++) { V.field.hp = 100; __frame(); } out.lead = t / 60;
    for (n = 0; n < 900 && !document.querySelector('#field-warn i.on'); n++) { player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z) + back; V.field.hp = 100; __frame(); } player.yaw = Math.atan2(player.pos.x - f.x, player.pos.z - f.z); __T.frames(3); out.gone = !document.querySelector('#field-warn i.on'); return out; });
  assert.ok(r, '화살표가 뜨지 않음'); assert.ok(r.lead >= 0.5, '닿기까지 ' + r.lead); assert.ok(r.x > 10 && r.x < 380 && r.y > 422 && r.y < 834, '뒤쪽이면 아래 ' + JSON.stringify(r)); assert.ok(r.gone, '보고 있는데 화살표가 남음'); console.log('      ' + JSON.stringify(r));
});
test('미니맵은 바뀐 것이 있을 때만 다시 그리고, 다른 모드에서는 보이지 않는다', { vp: { width: 390, height: 844 }, touch: true, gfx: PHONE }, async (p) => {
  await enter(p); const r = await p.evaluate(() => { only(null); at(1.2, 60, Math.PI); __T.frames(90); const a = V.map.drawn; __T.frames(60); const still = V.map.drawn - a, shown = () => getComputedStyle(document.getElementById('field-map')).display !== 'none'; const on = shown(); V.exit(); const off = shown(); enterDungeon(); __T.frames(3); return { still, on, off, den: shown(), open: V.map ? V.map.open : false }; });
  assert.ok(r.still <= 1, '가만히 있는데 ' + r.still + '번 그림'); assert.deepEqual([r.on, r.off, r.den, r.open], [true, false, false, false]);
});

(async () => {
  const s = await B.serve(), list = tests.filter(t => t[0].includes(pick)), fails: string[] = []; let ok = 0;
  const lane = async () => { const b = await B.launch(); for (let t; (t = list.shift());) { const [name, o, f] = t, at = Date.now(); let p; try { p = await B.open(b, s.url, o); await f(p); assert.equal(await p.evaluate(() => document.getElementById('error-box').textContent), ''); assert.deepEqual(p.logs, []); ok++; console.log('확인  ' + name + '  (' + Math.round((Date.now() - at) / 1000) + '초)'); } catch (e: any) { fails.push(name); console.log('실패  ' + name + '\n      ' + String(e.stack || e).split('\n').slice(0, 14).join('\n      ')); } finally { if (p) await p.context().close(); } } await b.close(); };
  await Promise.all([lane(), lane(), lane()]); s.close(); console.log(ok + '가지 확인' + (fails.length ? ', ' + fails.length + '가지 실패' : '')); process.exit(fails.length ? 1 : 0);
})();
