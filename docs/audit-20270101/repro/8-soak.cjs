'use strict';
/* 오래 켜 두기: 같은 일을 되풀이하며 메모리와 배열 길이가 회차마다 느는지 잰다 (고정 시계, 그리기 포함)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/8-soak.cjs [hunt|tower|shop|menu|title|meteor] [회차]
   heap은 강제로 쓰레기를 모은 뒤의 값(KB). 초당 프레임은 재지 않는다 */
const H = require('../harness.cjs');
const which = process.argv[2] || 'hunt', rounds = +process.argv[3] || 10;
const BODY = {
  // 들판 여러 무리를 돌며 아홉 칸을 쏘고 잡는다. 한 회차가 게임 시간 약 45초
  hunt: `(n) => { const F = FieldRules, V = FieldView, fd = V.field; let kills = 0;
    for (let k = 0; k < 6; k++) { const q = fd.packs[(n * 6 + k) % fd.packs.length]; if (q.boss) continue; const a = k * 1.1, x = q.x + Math.sin(a) * 13, z = q.z + Math.cos(a) * 13; player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0);
      for (let i = 0; i < 120; i++) { fd.hp = 400; mana = 999; const f = q.foes.find(f => !f.dead) || q; __T.aim(f.x, F.landBase(f.x, f.z) + .6, f.z); if (i % 8 === 0) { craftRest = 0; pickCraft((i / 8 + k) % loadout.length); if (!cleaveMode()) release(1); } if (i % 20 === 19) { const f = q.foes.find(f => !f.dead); if (f) { run.wound(f, 9999, 'craft', 0, 0, 0); kills++; } } i % 15 ? __frame(50) : __draw(); } }
    V.goHome(); for (let i = 0; i < 170; i++) i % 40 ? __frame(50) : __draw(); return '잡음 ' + kills; }`,
  // 1층에서 9층까지 홀과 서재, 승강기 창
  tower: `(n) => { const V = FieldView; V.leaveTower(); for (let k = 0; k < 60; k++) __frame(50); player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; player.vel.set(0, 0, 0); keys.KeyW = true; let i = 0; for (; i < 80 && !V.inTower(); i++) __frame(50); keys.KeyW = false; const key = c => { window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c, bubbles: true })); };
    const seen = []; for (let f = 1; f <= 9; f++) { if (f > 1) key('PageUp'); for (let j = 0; j < 30; j++) j % 10 ? __frame(50) : __draw(); seen.push(V.inTower() ? 1 : 0); key('KeyR'); const rs = [...document.querySelectorAll('dialog[open] button')].filter(b => b.dataset.room && b.dataset.room !== 'hall' && !b.disabled); if (rs.length) { rs[n % rs.length].click(); seen.push(rs[n % rs.length].dataset.room); for (let j = 0; j < 30; j++) j % 10 ? __frame(50) : __draw(); } else document.querySelector('dialog[open]')?.close(); playing = locked = true; } V.leaveTower(); for (let j = 0; j < 20; j++) j % 10 ? __frame(50) : __draw(); return '들어간 층 ' + seen.join(''); }`,
  shop: `(n) => { for (let k = 0; k < 6; k++) { openShop('field', true); for (let i = 0; i < 12; i++) i % 4 ? __frame(50) : __draw(); const t = [...document.querySelectorAll('#workshop [role=tab],#workshop [data-tab],#shop [data-tab],#shop [role=tab]')]; for (const b of t) { if (b.getClientRects().length) b.click(); __draw(); } closeShop(); playing = locked = true; pauseOverlay.classList.add('hidden'); for (let i = 0; i < 6; i++) i % 3 ? __frame(50) : __draw(); } return 'ok'; }`,
  menu: `(n) => { const key = c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true, cancelable: true })); let opened = 0; const V = FieldView; for (let k = 0; k < 4; k++) { for (const t of ['KeyB', 'KeyG', 'KeyJ', 'KeyP', 'KeyN', 'KeyM']) { key(t); if (Journey.busy || V.map.open) opened++; __draw(); key(t); if (Journey.busy) key('Escape'); playing = locked = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden'); } for (const t of ['growth', 'job', 'tech', 'book']) { Growth.open(t); __draw(); Growth.close(); playing = locked = true; } } pauseOverlay.classList.add('hidden'); for (let i = 0; i < 10; i++) __frame(50); return '연 창 ' + opened; }`,
  title: `(n) => { for (let k = 0; k < 3; k++) { document.getElementById('quit-btn').click(); for (let i = 0; i < 3; i++) __draw(); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); for (let i = 0; i < 30; i++) i % 10 ? __frame(50) : __draw(); } return 'ok'; }`,
  meteor: `(n) => { const F = FieldRules, V = FieldView, fd = V.field; let dug = 0; for (let k = 0; k < 4; k++) { const a = n * 1.7 + k * 1.57, x = Math.sin(a) * 75, z = 110 + Math.cos(a) * 45; player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.yaw = a; player.pitch = -.12; for (let i = 0; i < 4; i++) __frame(50); mana = 999; craftRest = 0; for (const s of [Growth.cool, Growth.rests].filter(Boolean)) try { s.clear(); } catch (e) {} Growth.tick(400); pickCraft(0); const c0 = crafts.length; release(1); dug += crafts.length - c0; for (let i = 0; i < 200; i++) { fd.hp = 400; i % 12 ? __frame(50) : __draw(); } } V.goHome(); for (let i = 0; i < 60; i++) i % 20 ? __frame(50) : __draw(); return '유성 ' + dug; }`,
}[which];
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 400, height: 240 } }); p.setDefaultTimeout(0);
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); });
  if (which !== 'title') await p.evaluate(() => __T.prepareCircle(9));
  if (which === 'meteor') await p.evaluate(() => { const g = shopSave().growth; g.job = 'gravity-mage'; g.branch = Growth.data.spells.find(s => s.id === 's148').branch; if (!g.learned.includes('s148')) g.learned.push('s148'); });
  await H.enterField(p); if (which === 'meteor') { await p.evaluate(() => { syncLoadout(); Growth.open('book'); Growth.act('slot', { slot: 0, id: 's148' }); Growth.close(); playing = locked = true; ArcCast.prepare(true); __draw(); }); await H.sleep(3000); }
  const cdp = await p.context().newCDPSession(p); await cdp.send('HeapProfiler.enable');
  const rows = [];
  for (let n = 0; n <= rounds; n++) {
    const note = n ? await p.evaluate(`(${BODY})(${n})`) : '시작';
    await cdp.send('HeapProfiler.collectGarbage'); const heap = Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1024), dom = await cdp.send('Memory.getDOMCounters');
    const r = await p.evaluate(() => { let n = 0; scene.traverse(() => n++); const V = FieldView, fd = V.field, a = {}; const len = (k, v) => { a[k] = v == null ? -1 : v.length ?? v.size ?? -1; }; len('proj', projectiles); len('crafts', crafts); len('chunks', chunks); len('flash', flashes); len('pieces', pieces);
      for (const [k, o] of [['fd', fd], ['run', run], ['rain', V.rain], ['bolt', V.bolt], ['air', V.air], ['fx', Vfx.fx], ['set', V.set]]) if (o) for (const q of Object.keys(o)) { const v = o[q]; if (Array.isArray(v) || v instanceof Map || v instanceof Set) len(k + '.' + q, v); }
      const m = renderer.info.memory; return { geo: m.geometries, tex: m.textures, prog: renderer.info.programs.length, scene: n, a }; });
    rows.push({ n, note, heap, nodes: dom.nodes, ev: dom.jsEventListeners, ...r }); const { a, ...s } = rows.at(-1); log(JSON.stringify(s));
  }
  const grew = Object.keys(rows[0].a).concat(Object.keys(rows.at(-1).a)).filter((k, i, l) => l.indexOf(k) === i).map(k => [k, rows.map(r => r.a[k])]).filter(([, v]) => v.at(-1) > (v[1] ?? 0) + 2).map(([k, v]) => k + ': ' + v.join(' '));
  log('늘어난 배열\n ' + (grew.join('\n ') || '없음')); const h = rows.slice(Math.ceil(rows.length / 3)), mx = h.reduce((s, r) => s + r.n, 0) / h.length, my = h.reduce((s, r) => s + r.heap, 0) / h.length; log('힙 기울기(뒤 2/3)', (h.reduce((s, r) => s + (r.n - mx) * (r.heap - my), 0) / h.reduce((s, r) => s + (r.n - mx) ** 2, 0)).toFixed(1), 'KB/회');
  log('오류', JSON.stringify([...new Set(p.logs)].slice(0, 4)).slice(0, 600));
});
