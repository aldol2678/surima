'use strict';
/* 영역 9 반증용. 찾은 쪽의 시험과 다르게, 실제로 걷고(W) 실제 마법을 쏘고 화면 단추를 눌러 같은 결과가 나오는지 본다 (고정 시계)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/9-verify.cjs [그림을 둘 폴더] */
const H = require('../harness.cjs'), SHOT = process.argv[2];
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); });
  await H.enterField(p);
  await p.evaluate(() => {
    const V = FieldView, T = window.Q = { out: [], draw: renderer.render, t: 0 };
    renderer.render = () => {};
    T.say = (...a) => T.out.push(a.join(' '));
    T.step = (ms = 50) => { __frame(ms); T.t += ms / 1000; };
    T.sec = s => { for (let k = 0; k < s * 20; k++) T.step(); };
    T.mats = m => { m = m || shopSave().mats; return Object.keys(m).filter(k => m[k]).map(k => k + m[k]).join(' ') || '없음'; };
    T.saved = () => T.mats(JSON.parse(localStorage.getItem('wizard-sandbox:workshop:v1') || '{}').mats || {});
    T.sum = () => Object.values(shopSave().mats).reduce((a, b) => a + b, 0);
    T.dist = (x, z) => Math.hypot(x - player.pos.x, z - player.pos.z);
    T.face = (x, y, z) => { player.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); player.pitch = Math.atan2(y - player.pos.y, T.dist(x, z)); };
    // W 글쇠로 걷는다. 겨누는 쪽만 마우스 대신 적는다
    T.go = (x, z, near, most = 60) => { const t0 = T.t; keys.KeyW = true; while (T.dist(x, z) > near && T.t - t0 < most) { T.face(x, player.pos.y, z); T.step(); } keys.KeyW = false; return (T.t - t0).toFixed(1) + '초'; };
    // 멀리서 실제 마법으로 무리를 잡는다. 피해·재사용·마력은 게임의 것
    T.hunt = (q, slot, far) => { const t0 = T.t, k0 = run.stats.kills; pickCraft(slot); let shots = 0; while (q.foes.some(f => !f.dead) && T.t - t0 < 90 && V.field.phase === 'play') { const f = q.foes.filter(f => !f.dead).sort((a, b) => T.dist(a.x, a.z) - T.dist(b.x, b.z))[0]; if (T.dist(f.x, f.z) > far) { keys.KeyW = true; T.face(f.x, player.pos.y, f.z); } else { keys.KeyW = false; keys.KeyS = T.dist(f.x, f.z) < 9; T.face(f.x, f.y + .6, f.z); V.camera(0); T.step(); const m = mana; if (craftRest <= 0) { release(1); if (mana < m) shots++; } } T.step(); } keys.KeyW = keys.KeyS = false; return '잡은 수 ' + (run.stats.kills - k0) + ' · ' + shots + '발 · ' + (T.t - t0).toFixed(0) + '초 · 체력 ' + Math.round(V.field.hp) + ' ' + V.field.phase; };
    T.key = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
    T.press = (s, what) => { const b = document.querySelector(s); if (!b) { T.say('단추 없음', s); return; } b.click(); };
    T.demo = n => { T.key('KeyU'); if (!Growth.busy) { T.say('성장 창이 안 열림'); return; } const to = document.querySelector('#growth-win [data-do=to-preview]'); if (to) to.click(); const sel = [...document.querySelectorAll('#growth-win select')].find(s => s.id === 'growth-preview'); if (sel && n) { sel.value = n; sel.dispatchEvent(new Event('change', { bubbles: true })); } T.press('#growth-win [data-do=preview]'); T.back(); };
    T.undemo = () => { T.key('KeyU'); T.press('#growth-win [data-do=restore]'); T.back(); };
    T.back = () => { T.press('#growth-win [data-do=close]'); playing = locked = true; };
    T.home = () => { const t0 = T.t; while (V.fighting() && T.t - t0 < 30) T.step(); document.getElementById('restart-btn').click(); playing = locked = true; T.sec(.3); return (T.t - t0).toFixed(1) + '초'; };
  });
  const part = async (name, fn) => { await p.evaluate(fn).catch(e => p.evaluate(m => Q.say('중단: ' + m), e.message.slice(0, 300))); log('[' + name + ']\n' + (await p.evaluate(() => Q.out.splice(0))).map(l => '  ' + l).join('\n')); };
  await part('9-01 진짜 사냥 → 귀환 → 체험', () => {
    const { say, sec } = Q, fd = FieldView.field, q = fd.packs[2]; sec(1);
    say('걸어서', Q.go(24, 88, 2)); say('홀씨 무리', Q.hunt(q, 0, 17)); sec(1.5); const n = fd.drops.length; say('땅에', n, '가방', Q.mats(), '거리', fd.drops.map(d => Q.dist(d.x, d.z).toFixed(0)).join());
    say('귀환까지', Q.home(), FieldView.atHome(), '땅에', fd.drops.length); const a = Q.mats(); Q.demo(3); say('체험', Growth.sandbox(), Growth.state().circle); const d0 = Q.sum(); sec(50); say('50초 뒤 땅에', fd.drops.length, '체험 가방 +', Q.sum() - d0); Q.undemo(); sec(1); say('체험 끝', !Growth.sandbox(), '가방', a, '→', Q.mats(), '저장', Q.saved());
  });
  await part('9-02 체험에서 진짜 사냥 → 귀환 → 종료', () => {
    const { say, sec } = Q, fd = FieldView.field, m0 = Q.mats(), x = Growth.state().xp10, g = Growth.state().gold; Q.demo(9); say('체험', Growth.sandbox(), Growth.state().circle, '칸', loadout.map(l => l?.name || l?.skill?.name || '-').join());
    say('걸어서', Q.go(24, 88, 2)); let q = fd.packs[2]; if (q.foes.every(f => f.dead)) { q = fd.packs[0]; } say(q.kinds.join(), Q.hunt(q, 0, 17)); sec(1.5); say('땅에', fd.drops.length); say('귀환까지', Q.home(), '땅에', fd.drops.length); Q.undemo(); say('체험 끝', !Growth.sandbox()); sec(50); say('본 가방', m0, '→', Q.mats(), '저장', Q.saved(), '경험', x, '→', Growth.state().xp10, '골드', g, '→', Growth.state().gold);
  });
  await part('9-05 처음 화면으로 나갔다 이어하기', () => {
    const { say, sec } = Q, fd = FieldView.field; say('걸어서', Q.go(24, 88, 2)); const q = fd.packs[2]; say('홀씨 무리', Q.hunt(q, 0, 17)); sec(1); const n = fd.drops.length, m = Q.mats(), m2 = Q.sum(); document.getElementById('quit-btn').click(); say('떠날 때 땅에', n, '가방', m, '처음 화면', !startOverlay.classList.contains('hidden')); FieldView.enter(); startOverlay.classList.add('hidden'); document.body.classList.add('playing'); playing = started = locked = true; sec(50); say('다시 들어와 50초 뒤 가방 +', Q.sum() - m2, '땅에', FieldView.field.drops.length);
  });
  await part('9-07 체험에서 이긴 거인 (처치만 시험 함수)', () => {
    const { say, sec } = Q, V = FieldView, fd = V.field, S = Journey.save(); const win = () => { const b = fd.packs.find(q => q.boss && q.foes.some(f => f.kind === 'giant')).foes[0]; player.pos.set(b.hx, FieldRules.landBase(b.hx, b.hz - 14) + FieldRules.BODY.eye, b.hz - 14); fd.sense.hit(b, { x: b.hx, z: b.hz - 14 }); for (let i = 0; i < 12; i++) { fd.hp = 500; sec(1); } run.wound(b, 99999, 'craft', 0, 0, 0); for (let i = 0; i < 20; i++) { fd.hp = 500; sec(1); } fd.hp = fd.maxHp(); };
    say('앞: 길', FieldRules.world.open, '거인', S.foes.giant || 0, '서클', Growth.state().circle); Q.demo(9); win(); Q.home(); Q.undemo(); say('체험 뒤: 길', FieldRules.world.open, '거인', S.foes.giant, '선택권', Growth.state().pending.length, '서클', Growth.state().circle); sec(25); win(); say('본 캐릭터로 이긴 뒤: 거인', S.foes.giant, '선택권', Growth.state().pending.length); Q.home(); sec(50);
  });
  const star = `(g => { g.job = 'gravity-mage'; g.branch = Growth.data.spells.find(s => s.id === 's148').branch; if (!g.learned.includes('s148')) g.learned.push('s148'); })`;
  await p.evaluate(s => { Q.star = eval(s); }, star);
  await part('9-03 체험 유성을 쏘고 뛰어 들어와 종료', () => {
    const { say, sec } = Q, V = FieldView, fd = V.field; Q.demo(9); Q.star(Growth.state()); Growth.open('book'); say('장착', Growth.act('slot', { slot: 0, id: 's148' }) || '됨'); Q.back(); sec(25);
    const q = fd.packs.find(q => !q.boss && q.z < 125 && q.foes.length && q.foes.every(f => !f.dead)); const l = Math.hypot(q.x, q.z), k = (l - 21) / l; say('무리', q.kinds.join(), '마을에서', l.toFixed(0)); say('걸어서', Q.go(q.x * k, q.z * k, 1)); const f = q.foes[0]; Q.face(f.x, f.y, f.z); V.camera(0); Q.step(); pickCraft(0); mana = Math.max(mana, 90); const x = [shopSave().growth.xp10], n0 = crafts.length, m0 = mana; release(1); say('쏨', crafts.length - n0, '마력', m0.toFixed(0) + '→' + mana.toFixed(0));
    const t0 = Q.t; keys.KeyW = true; while (!V.atHome() && Q.t - t0 < 4) { Q.face(0, player.pos.y, 20); Q.step(); } keys.KeyW = false; say('마을까지 W 글쇠로', (Q.t - t0).toFixed(2) + '초', V.atHome(), '떠 있는 유성', crafts.length); Q.key('KeyU'); sec(5); say('창을 연 채 5초: 유성', crafts.length, '창', Growth.busy); Q.press('#growth-win [data-do=restore]'); Q.back(); const a = [Growth.state().xp10, Growth.state().gold]; say('체험 끝', !Growth.sandbox(), '서클', Growth.state().circle, '유성', crafts.length); sec(5); say('경험', a[0], '→', Growth.state().xp10, '골드', a[1], '→', Growth.state().gold);
  });
  await part('9-04 본 캐릭터의 대기 시간과 체험', () => {
    const { say, sec } = Q, V = FieldView; Q.home(); __T.prepareCircle(9); Q.star(shopSave().growth); syncLoadout(); V.refreshStats(); Growth.open('book'); Growth.act('slot', { slot: 0, id: 's148' }); Growth.act('slot', { slot: 1, id: 's121' }); Q.back(); say('본 캐릭터', !Growth.sandbox(), Growth.state().circle + '서클');
    const wait = () => [0, 1].map(i => Growth.readyIn(loadout[i]).toFixed(0)).join('/'); Q.face(0, 0, 60); V.camera(0); mana = V.maxMana(); pickCraft(0); release(1); sec(5); mana = V.maxMana(); pickCraft(1); craftRest = 0; release(1); sec(1); const a = wait(); Q.key('KeyU'); Q.back(); const b = wait(); document.getElementById('restart-btn').click(); playing = locked = true; const c = wait(); Q.demo(3); Q.undemo(); say('대기 유성/비', a, '· 창만 열고 닫음', b, '· 마을 귀환', c, '· 체험을 켰다 끔', wait());
  });
  // 9-06: 그림을 켜고, 마탑을 들른 유성과 들르지 않은 유성을 같은 시각에 견준다
  await p.evaluate(() => { renderer.render = Q.draw; for (let i = 0; i < 3; i++) __draw(); Growth.open('book'); Growth.act('slot', { slot: 0, id: 's148' }); Q.back(); ArcCast.prepare(true); });
  for (let i = 0; i < 60 && !await p.evaluate(() => { __frame(50); return ArcCast.ready; }); i++) await H.sleep(300);
  for (const tower of [false, true]) {
    await p.evaluate(tower => {
      const { say, sec } = Q, V = FieldView; Q.demo(3); Q.undemo(); player.pos.set(2, FieldRules.landBase(2, -40) + FieldRules.BODY.eye, -40); player.vel.set(0, 0, 0); sec(.5); Q.face(2, 0, 0); player.pitch = -.05; V.camera(0); sec(.2); mana = V.maxMana(); pickCraft(0); craftRest = 0; release(1); const live = () => ArcCast.stats().live; sec(.5); const a = live(); let t = .5;
      if (tower) { keys.KeyS = true; let k = 0; while (!V.inTower() && k++ < 50) { sec(.05); t += .05; } keys.KeyS = false; if (!V.inTower()) { keys.KeyW = true; k = 0; while (!V.inTower() && k++ < 50) { Q.face(2, player.pos.y, -47); sec(.05); t += .05; } keys.KeyW = false; } say('마탑에 들어감', V.inTower(), t.toFixed(1) + '초', '유성', crafts.length, '그림', live()); sec(2); document.querySelector('#tower-leave')?.click(); if (V.inTower()) V.leaveTower(); sec(.05); t += .05; }
      const left = 3.6 - t; if (left > 0) sec(left); Q.face(2, 0, 0); player.pitch = .15; V.camera(0); sec(.05); say(tower ? '마탑 들름' : '그냥', '쏜 직후 그림', a, '· 3.6초 그림', live(), '유성', crafts.length); Q.tower = tower;
    }, tower).catch(e => log('중단', e.message.slice(0, 200)));
    if (SHOT) require('node:fs').writeFileSync(SHOT + '/fall-' + tower + '.jpg', Buffer.from((await p.evaluate(() => { __draw(); return canvas.toDataURL('image/jpeg', .85); })).split(',')[1], 'base64'));
    await p.evaluate(() => { Q.sec(.6); Q.say('4.2초 그림', ArcCast.stats().live, '유성', crafts.length); });
    if (SHOT) require('node:fs').writeFileSync(SHOT + '/land-' + tower + '.jpg', Buffer.from((await p.evaluate(() => { __draw(); return canvas.toDataURL('image/jpeg', .85); })).split(',')[1], 'base64'));
    await p.evaluate(() => { const r = renderer.render; renderer.render = () => {}; Q.sec(8); renderer.render = r; });
  }
  await part('9-06 유성과 마탑', () => {});
  log('오류 기록', JSON.stringify(p.logs.slice(0, 4)).slice(0, 900));
});
