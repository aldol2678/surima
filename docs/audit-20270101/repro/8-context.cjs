'use strict';
/* 그래픽 칩을 잃었다 되찾을 때 (WEBGL_lose_context). 앞은 진짜 시계로 놀이가 어떻게 되는가, 뒤는 고정 시계로 복구 뒤 그림이 같은가
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/8-context.cjs [그림 둘 폴더] */
const H = require('../harness.cjs'), fs = require('node:fs'), dir = process.argv[2];
const shot = (n, u) => { if (dir) fs.writeFileSync(`${dir}/${n}.png`, Buffer.from(u.split(',')[1], 'base64')); };
H.run(async ({ open, log }) => {
  { const p = await open({ clock: 'real', vp: { width: 640, height: 360 } }); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); }); await H.play(p); await H.sleep(1000);
    await p.evaluate(() => { const F = FieldRules, q = FieldView.field.packs.find(q => !q.boss && q.foes.some(f => !f.dead)); window.__seen = []; canvas.addEventListener('webglcontextlost', () => __seen.push('잃음')); canvas.addEventListener('webglcontextrestored', () => __seen.push('되찾음')); player.pos.set(q.x, F.landBase(q.x, q.z + 7) + F.BODY.eye, q.z + 7); });
    await H.sleep(1500);
    const st = () => p.evaluate(() => { const px = new Uint8Array(4); const words = [...document.querySelectorAll('body *')].filter(e => !e.children.length && e.getClientRects().length && /그래픽|화면을 그|새로 고|다시 열|WebGL|오류/.test(e.textContent)).map(e => e.textContent.slice(0, 60)); return { 사건: __seen.join(), lost: renderer.getContext().isContextLost(), playing, paused: !pauseOverlay.classList.contains('hidden'), 체력: FieldView.field.hp, 놀이시간: +FieldView.field.time.toFixed(1), phase: FieldView.field.phase, 안내: words, errorBox: errorBox.style.display }; });
    log('잃기 전', JSON.stringify(await st())); await p.evaluate(() => { window.__lose = renderer.getContext().getExtension('WEBGL_lose_context'); __lose.loseContext(); }); await H.sleep(9000); log('9초 뒤 ', JSON.stringify(await st())); if (dir) await p.screenshot({ path: dir + '/lost.png' });
    await p.evaluate(() => __lose.restoreContext()); await H.sleep(3000); log('되찾은 3초 뒤', JSON.stringify(await st())); if (dir) await p.screenshot({ path: dir + '/back.png' }); log('기록', JSON.stringify([...new Set(p.logs)].slice(0, 5)).slice(0, 600)); await p.close(); }
  const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } }); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); __T.prepareCircle(9); }); await H.enterField(p);
  await p.evaluate(() => {
    window.__snap = () => { __draw(); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0); return c; };
    window.__diff = (a, b) => { const A = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, B = b.getContext('2d').getImageData(0, 0, b.width, b.height).data; let s = 0, n = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); s += d / 3; if (d > 60) n++; } return '평균 ' + (s / (A.length / 4)).toFixed(2) + ' · 크게 다른 점 ' + (n / (A.length / 4) * 100).toFixed(2) + '%'; };
    window.__ev = n => new Promise(r => canvas.addEventListener(n, () => setTimeout(r, 30), { once: true }));
    window.__cycle = async () => { const x = window.__x || (window.__x = renderer.getContext().getExtension('WEBGL_lose_context')); let w = __ev('webglcontextlost'); x.loseContext(); await w; for (let i = 0; i < 3; i++) __draw(); w = __ev('webglcontextrestored'); x.restoreContext(); await w; };
  });
  const scenes = {
    마을: `player.pos.set(0, player.pos.y, 20); player.yaw = 0; player.pitch = 0;`,
    비오는들판과구덩이: `{ const F = FieldRules; player.pos.set(0, F.landBase(0, 90) + F.BODY.eye, 90); player.yaw = Math.PI; player.pitch = -.15; for (let i = 0; i < 20; i++) __frame(50); FieldView.castFromBook && FieldView.castFromBook('rain', 5); player.pitch = -.35; for (let i = 0; i < 12; i++) { mana = 999; craftRest = 0; pickCraft(i % loadout.length); if (!cleaveMode()) release(1); for (let j = 0; j < 12; j++) __frame(50); } for (let i = 0; i < 60; i++) { FieldView.field.hp = 100; __frame(50); } }`,
    마탑홀: `{ FieldView.goHome(); for (let i = 0; i < 80; i++) __frame(50); player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; player.vel.set(0,0,0); keys.KeyW = true; for (let i = 0; i < 80 && !FieldView.inTower(); i++) __frame(50); keys.KeyW = false; }`,
    공방: `{ FieldView.leaveTower(); player.pos.set(0, player.pos.y, 20); for (let i = 0; i < 60; i++) __frame(50); openShop('field', true); for (let i = 0; i < 30; i++) __frame(50); }`,
  };
  for (const k in scenes) { const r = await p.evaluate(`(async () => { ${scenes[k]} for (let i = 0; i < 12; i++) __draw(); const a = __snap(), b = __snap(), c = __snap(); for (let i = 0; i < 3; i++) __draw(); const e = __snap(); await __cycle(); for (let i = 0; i < 4; i++) __draw(); const d = __snap(); return [__diff(a, e), __diff(e, d), e.toDataURL(), d.toDataURL(), FieldView.inTower(), shop.open, FieldView.earth.any]; })()`); log(k, '| 잃지 않고 4장 사이', r[0], '| 되찾은 뒤', r[1], r[4] ? '마탑 안' : '', r[5] ? '공방' : '', r[6] ? '파인 땅 있음' : ''); shot(k + '-전', r[2]); shot(k + '-뒤', r[3]); }
  // 잃은 동안 연 도감: 그림을 기억해 두므로 되찾은 뒤에도 빈 그림인가
  const art = await p.evaluate(async () => { closeShop(); playing = locked = true; __draw(); const ink = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, w = __ev('webglcontextlost'); __x.loseContext(); await w; const a = ink(FieldView.beastArt('fox', true)); const r = __ev('webglcontextrestored'); __x.restoreContext(); await r; __draw(); return { '잃은 동안 그린 여우 그림의 점': a, '되찾은 뒤 다시 청한 여우': ink(FieldView.beastArt('fox', true)), '되찾은 뒤 처음 그린 뿔멧': ink(FieldView.beastArt('horn', true)) }; }); log(JSON.stringify(art));
  log('기록', JSON.stringify([...new Set(p.logs)].slice(0, 6)).slice(0, 700));
});
