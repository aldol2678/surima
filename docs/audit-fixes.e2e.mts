/* 2027-01-01 점검에서 먼저 고친 넷 (docs/audit-20270101.md의 3-51~3-53, 1-01, 4-02, 7-02)
   NODE_PATH="$(npm root -g)" node docs/audit-fixes.e2e.mts [숲|탭|체험|단추]
   GAME=<다른 index.html>을 주면 그 판으로 돈다. 고치기 전 판(3f57912)에서는 네 가지 모두 실패해야 한다 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import B from './invasion.bot.js';
declare const clearCrafts: any, SECRET: any, FORM: any, crafts: any[], trap: any; // 본체의 이름. 이 시험만 쓴다
const html = readFileSync(process.env.GAME || new URL('../index.html', import.meta.url), 'utf8'), pick = process.argv[2];
const server = createServer((_, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); });
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const url = 'http://127.0.0.1:' + (server.address() as any).port + '/', browser = await B.launch();
let bad = 0;
const check = async (name: string, body: () => Promise<void>) => { if (pick && !name.startsWith(pick)) return; try { await body(); console.log('통과 ' + name); } catch (e: any) { bad++; console.log('실패 ' + name + '\n  ' + String(e.message).slice(0, 700)); } };
const enter = (p: any) => p.evaluate(() => {
  canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true;
  document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); for (let i = 0; i < 5; i++) __frame();
});
const clean = (p: any) => assert.deepEqual(p.logs, []);

await check('숲: 회오리, 물벽, 비법이 들녘과 같은 자리에서 같은 만큼 맞힌다', async () => {
  const p: any = await B.open(browser, url, { fieldOnly: true });
  await p.evaluate(() => {
    const E = EvidenceRules;
    Evidence.book.save = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } })!;
    __T.prepareCircle(6);
  });
  await enter(p);
  const r = await p.evaluate(() => {
    const F = FieldRules, V = FieldView, C = WorkshopRules, out: any = { spot: {}, sweep: {}, secret: {} }; V.air.hold('clear');
    const fox = V.field.packs.flatMap((q: any) => q.foes).find((f: any) => f.kind === 'fox');
    for (const q of V.field.packs) for (const f of q.foes) if (f !== fox) f.dead = true;
    run.foes.length = 0; run.foes.push(fox);
    const recipes: any = {}; for (const a of C.allHeats()) { const q = C.secretOf(a); if (q && a.prop === 'fire' && a.form === 'bolt') recipes[q.id] = a; }
    // 적을 (x,z)에 세우고 back m 뒤에서 본다
    const pin = (x: number, z: number, back: number) => {
      player.pos.set(x, F.landBase(x, z - back) + F.BODY.eye, z - back); player.vel.set(0, 0, 0); player.yaw = Math.PI; V.field.hp = 100;
      Object.assign(fox, { x, z, y: V.low ? V.low(x, z) : F.landBase(x, z), vx: 0, vz: 0, dead: false, act: 'rest', t: 0, burn: 0, wet: 0 }); player.pitch = Math.atan2(fox.y + 0.4 - player.pos.y, back);
    };
    const settle = (x: number, z: number, back: number) => { clearCrafts(); for (let i = 0; i < 40; i++) { pin(x, z, back); __frame(); } fox.hp = 1e6; };
    const spend = (x: number, z: number, back: number, n: number) => { for (let i = 0; i < n; i++) { pin(x, z, back); __frame(); } return Math.round(1e6 - fox.hp); };
    for (const [name, x, z] of [['들녘', 20, 70], ['숲', -68, 244], ['숲 2', -96, 250]] as [string, number, number][]) {
      settle(x, z, 10); const s = V.spot({ form: 'whirl' }), e = V.spot({ form: 'erupt' }); out.spot[name] = [s, e].map(q => Math.hypot(q.x - player.pos.x, q.z - player.pos.z)); // 같은 조준의 회오리와 솟음
      const wall = { ...C.compile(C.recipe('water', 'wall')), id: 900 }; fox.hp = 1e6;
      castCraft(wall, 1, player.pos.clone(), new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 0, z - 2.5), true); out.sweep[name] = spend(x, z, 10, 240);
      for (const id of ['skip', 'foxes', 'trident']) {
        const plan: any = { ...C.compile(recipes[id]), id: 900 }; settle(x, z, 10);
        const cast = { plan, c: 1, body: C.bodyAt(plan, 1), struct: C.structAt(plan, 1), seen: new Map() };
        SECRET[id](cast, new THREE.Vector3(x, 0.5 + F.landBase(x, z), z), new THREE.Vector3(0, 0, 1)); (out.secret[id] ||= {})[name] = spend(x, z, 10, 260);
      }
    }
    // 흩뿌리기는 맞은 수가 아니라 조각이 떨어진 자리로 본다: 가운데에 몰리지 않고 넷으로 흩어진다
    const plan: any = { ...C.compile(recipes.scatter), id: 900 }, x = -96, z = 250; settle(x, z, 10);
    const at: number[] = [], hurt = run.hurt; run.hurt = function (a: number, b: number, c: number, ...more: any[]) { at.push(Math.hypot(a - x, c - z)); return hurt.call(this, a, b, c, ...more); };
    SECRET.scatter({ plan, c: 1, body: C.bodyAt(plan, 1), struct: C.structAt(plan, 1), seen: new Map() }, new THREE.Vector3(x, 0.5 + F.landBase(x, z), z), new THREE.Vector3(0, 0, 1));
    spend(x, z, 10, 60); run.hurt = hurt; out.far = Math.max(...at);
    // 같은 높이를 쓰는 나머지: 끝 목재의 조각이 튀는가, 칼날 덫이 나아가는가, 땅을 겨눈 칼날이 미끄러져 가는가. 나무에 막히지 않게 여러 방향 가운데 가장 먼 것을 본다
    const reach = (x: number, z: number, go: (cast: any, d: any, h: number) => void, plan: any, frames: number) => {
      let best = 0; const h = F.landBase(x, z);
      for (let i = 0; i < 8; i++) {
        settle(x, z, 10); const a = i * Math.PI / 4, cast = { plan, c: 1, body: C.bodyAt(plan, 1), struct: C.structAt(plan, 1), seen: new Map() }; fox.x = 0; fox.z = 0; fox.dead = true; go(cast, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), h);
        for (let k = 0; k < frames; k++) { __frame(); for (const u of crafts) if (u.mesh && u.den?.kind !== 'wait') best = Math.max(best, Math.hypot(u.mesh.position.x - x, u.mesh.position.z - z)); }
      }
      fox.dead = false; return best;
    };
    const wood = { ...C.compile(C.recipe('fire', 'erupt', null, 'wood')), id: 900 }, blade = { ...C.compile(C.recipe('fire', 'blade')), id: 900 }, seed = { ...C.compile(C.recipe('fire', 'blade', 'spore')), id: 900 }; out.woods = wood.end; out.seed = seed.wait > 0; out.shard = {}; out.trap = {}; out.glide = {};
    for (const [name, x, z] of [['들녘', 20, 70], ['숲', -68, 244], ['숲 2', -96, 250]] as [string, number, number][]) {
      out.shard[name] = reach(x, z, (cast, d) => FORM.erupt(cast, player.pos.clone(), d, { x, z }), wood, 90);
      out.trap[name] = reach(x, z, (cast, d) => {
        Object.assign(fox, { dead: false, x: x + d.x * 1.2, z: z + d.z * 1.2, y: F.landBase(x + d.x * 1.2, z + d.z * 1.2) }); if (!run.foes.includes(fox)) run.foes.push(fox); trap(cast, player.pos.clone(), d, { x, z });
      }, seed, 70);
      out.glide[name] = reach(x, z, (cast, d, h) => FORM.blade(cast, new THREE.Vector3(x, 1.3 + h, z), d.clone().setY(-0.3).normalize(), null), blade, 60);
    }
    return out;
  });
  console.log('  ' + JSON.stringify(r));
  for (const n of ['숲', '숲 2']) {
    assert.ok(r.spot[n][1] > 5 && Math.abs(r.spot[n][0] - r.spot[n][1]) < 0.3, '회오리 자리 ' + n + ' ' + r.spot[n]);
    assert.ok(r.sweep[n] >= r.sweep['들녘'] * 0.7 && r.sweep[n] > 0, '물벽 ' + n + ' ' + r.sweep[n]);
    for (const id in r.secret) assert.ok(Math.abs(r.secret[id][n] / r.secret[id]['들녘'] - 1) < 0.35, id + ' ' + n + ' ' + JSON.stringify(r.secret[id]));
  }
  assert.deepEqual([r.woods, r.seed], ['wood', true]); for (const n of ['숲', '숲 2']) for (const k of ['shard', 'trap', 'glide']) assert.ok(r[k][n] > r[k]['들녘'] * 0.6, k + ' ' + n + ' ' + JSON.stringify(r[k]));
  assert.ok(r.far > 3, '흩뿌리기 조각이 가운데에 몰림 ' + r.far); clean(p); await p.context().close();
});

await check('탭: 먼저 연 탭이 나중 탭의 진행을 덮지 않고, 알린 뒤 새로 읽는다', async () => {
  const a: any = await B.open(browser, url, { fieldOnly: true }); await enter(a);
  const b: any = await a.context().newPage(); await b.goto(url); await B.wait(b, () => typeof physReady !== 'undefined' && physReady);
  const disk = () => a.evaluate(() => JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')!).mats.stone);
  await b.evaluate(() => { shopSave().mats.stone = 77; saveShop(); });
  await a.waitForSelector('#save-moved[open]', { timeout: 5000 });
  const r = await a.evaluate(() => { shopSave().mats.stone = 5; saveShop(); return { ok: shopStoreOk, playing, writer: JourneyRules.writer() }; });
  assert.deepEqual(r, { ok: false, playing: false, writer: false });
  assert.equal(await a.evaluate(() => { canvas.requestPointerLock = () => { throw Error('거절'); }; locked = false; beginPlay(); __frame(); return playing; }), false, '창 뒤에서 다시 시작함'); assert.equal(await disk(), 77);
  for (let i = 0; i < 3; i++) await a.keyboard.press('Escape'); assert.equal(await a.locator('#save-moved[open]').count(), 1);
  assert.equal(await b.evaluate(() => { shopSave().mats.stone++; saveShop(); return shopStoreOk; }), true);
  await Promise.all([a.waitForNavigation(), a.click('#save-moved button')]); await B.wait(a, () => typeof physReady !== 'undefined' && physReady);
  assert.deepEqual(await a.evaluate(() => { const n = shopSave().mats.stone; shopSave().mats.stone++; saveShop(); return [n, shopStoreOk]; }), [78, true]);
  await b.waitForSelector('#save-moved[open]', { timeout: 5000 }); assert.equal(await disk(), 79); clean(a); await a.context().close();
});

await check('체험: 땅에 남은 재료는 켜기 전의 것은 본 가방에, 체험의 것은 체험과 함께', async () => {
  const p: any = await B.open(browser, url, { fieldOnly: true }); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); }); await enter(p);
  const r = await p.evaluate(() => {
    const V = FieldView, fd = V.field, all = (m: any) => Object.values(m).reduce((a: any, n: any) => a + n, 0), mine = () => all(JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1')!).mats);
    const go = (x: number, z: number) => { player.pos.set(x, FieldRules.landBase(x, z) + FieldRules.BODY.eye, z); player.vel.set(0, 0, 0); };
    const sec = (s: number) => { for (let k = 0; k < s * 20; k++) { fd.hp = 100; __frame(50); } }, act = (...a: [string, any?]) => { Growth.open(); const e = Growth.act(...a); Growth.close(); playing = locked = true; if (e) throw Error(e); };
    const kill = () => { const q = fd.packs.find((q: any) => !q.boss && q.foes.some((f: any) => !f.dead)); go(q.x, q.z - 25); sec(0.2); for (const f of q.foes) if (!f.dead) run.wound(f, 9999, 'craft', 0, 0, 0); sec(1); for (let t = 0; V.fighting() && t < 40; t++) sec(0.5); V.goHome(); sec(0.5); return fd.drops.length; };
    saveShop(); const o: any = { was: mine() }; o.real = kill(); act('preview', 3); o.left = fd.drops.length; o.demoOn = mine(); sec(47); act('restore'); o.back = all(shopSave().mats); o.saved = mine();
    act('preview', 9); o.demo = kill(); act('restore'); sec(47); o.after = all(shopSave().mats); o.afterSaved = mine(); return o;
  });
  console.log('  ' + JSON.stringify(r)); const want = r.was + r.real;
  assert.ok(r.real > 0 && r.demo > 0, '땅에 재료가 없다'); assert.equal(r.left, 0);
  assert.deepEqual([r.demoOn, r.back, r.saved, r.after, r.afterSaved], [want, want, want, want, want]); clean(p); await p.context().close();
});

await check('단추: 조이스틱을 쥔 채로도, 그냥 눌러도 한 번씩 듣는다', async () => {
  const p: any = await B.open(browser, url, { fieldOnly: true, touch: true, vp: { width: 390, height: 844 } }); await enter(p); await p.evaluate(() => { __T.prepareCircle(9); __T.frames(20); });
  const c = await p.context().newCDPSession(p), touch = (type: string, pts: number[][]) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
  const mid = (s: string, i = 0) => p.evaluate(([s, i]: [string, number]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [s, i]);
  // 누르고 0.35초 뒤의 상태. 두 번 들으면 빗자루가 도로 내려가고, 뒤따르는 click이 새 창을 누르면 창이 닫혀 있다
  const press = async (s: string, hold: boolean, i = 0) => {
    const [x, y] = await mid(s, i), [jx, jy] = await mid('#joystick'), base = hold ? [[1, jx, jy - 50]] : [];
    if (hold) { await touch('touchStart', [[1, jx, jy]]); await touch('touchMove', base); await p.evaluate(() => __T.frames(5)); }
    await touch('touchStart', [...base, [2, x, y]]); await p.waitForTimeout(80); await touch('touchEnd', [[2, x, y]]); await p.waitForTimeout(350);
    const r = await p.evaluate(() => { __frame(); return { broom: !!FieldView.field.broom, open: Growth.busy, tower: FieldView.inTower() }; });
    if (hold) { await touch('touchEnd', base); await p.waitForTimeout(60); } return r;
  };
  const back = () => p.evaluate(() => { if (Growth.busy) Growth.close(); locked = false; playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); if (FieldView.field.broom) FieldView.toggleBroom(); __T.frames(3); });
  for (const hold of [true, false]) {
    const say = hold ? ' (쥔 채)' : '';
    assert.equal((await press('#growth-broom', hold)).broom, true, '빗자루' + say); await back();
    assert.equal((await press('#gear-open', hold)).open, true, '장비' + say); await back();
    assert.equal((await press('#growth-open', hold)).open, true, '성장' + say); await back();
  }
  for (const hold of [true, false]) {
    await p.evaluate(() => { player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !FieldView.inTower(); i++) __frame(50); keys.KeyW = false; __T.frames(60); });
    assert.equal(await p.evaluate(() => FieldView.inTower()), true, '마탑에 들어가지 못함');
    assert.equal((await press('#hall-ui button', hold)).open, true, '홀 성장'); await back();
    assert.equal((await press('#hall-ui button', hold, 3)).tower, false, '마을로'); await p.evaluate(() => __T.frames(40)); await back();
  }
  // 뒤로 당긴 채 '마을로'를 눌러도 등 뒤의 문으로 도로 들어가지 않는다
  await p.evaluate(() => { player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !FieldView.inTower(); i++) __frame(50); keys.KeyW = false; __T.frames(60); });
  const [jx, jy] = await mid('#joystick'), [x, y] = await mid('#hall-ui button', 3);
  await touch('touchStart', [[1, jx, jy]]); await touch('touchMove', [[1, jx, jy + 50]]); await touch('touchStart', [[1, jx, jy + 50], [2, x, y]]); await p.waitForTimeout(80); await touch('touchEnd', [[2, x, y]]); await p.waitForTimeout(100);
  const seen = await p.evaluate(() => { const o: boolean[] = []; for (let i = 0; i < 120; i++) { __frame(); o.push(FieldView.inTower()); } return o; }); await touch('touchEnd', [[1, jx, jy + 50]]);
  assert.equal(seen.includes(true), false, '마탑으로 도로 들어감');
  clean(p); await p.context().close();
});

await browser.close(); server.close();
if (bad) { console.log('실패 ' + bad); process.exitCode = 1; }
