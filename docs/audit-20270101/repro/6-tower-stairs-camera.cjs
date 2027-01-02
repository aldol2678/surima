/* 점검 6: 마탑 층계 문의 북쪽(문과 큰 층계 사이)에 서면 카메라가 층계 속에 들어가 돌이 화면을 덮는다.
   화면을 탑이 있을 때와 없을 때 그려, 탑·층계가 덮은 화면의 몫을 잰다. 첫 인자로 폴더를 주면 그림을 남긴다.
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-tower-stairs-camera.cjs [폴더] */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake', vp: { width: 960, height: 540 } }); await H.enterField(p);
  for (const yaw of [1.6, 1.9, 2.2, 2.5, 3.14, 3.5]) {
    const r = await p.evaluate(yaw => {
      const R = MageTowerRules, gl = renderer.getContext(), W = gl.drawingBufferWidth, Q = gl.drawingBufferHeight, grab = () => { __draw(); const d = new Uint8Array(W * Q * 4); gl.readPixels(0, 0, W, Q, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
      player.pos.set(-7, 1.7, -46); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = -0.2;
      for (let i = 0; i < 260; i++) { const P = player.pos, tx = P.z > -50 ? -7 : 2, tz = -51.6; __T.walk(tx - P.x, tz - P.z); if (Math.hypot(2 - P.x, tz - P.z) < .15) __T.walk(0, 0); __frame(); } __T.walk(0, 0); __T.frames(40); // 기둥 밖으로 돌아 걸어간다
      const c = camera.position, a = grab(); MageTower.live.show(false); const b = grab(); MageTower.live.show(true); __draw(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++;
      const under = c.z < R.STAIRS.flights[0][0] && Math.abs(c.x - R.GATE.x) < R.STAIRS.half ? R.stairY(c.z) - c.y : 0;
      return { 선곳: [player.pos.x, player.pos.z].map(v => +v.toFixed(1)), 카메라: [c.x, c.y, c.z].map(v => +v.toFixed(2)), 층계겉면에서묻힌깊이: +Math.max(0, under).toFixed(2), 탑과층계가바꾼화면: Math.round(n / (W * Q) * 100) + '%' };
    }, yaw); log('yaw', yaw, JSON.stringify(r)); if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/stairs-' + yaw + '.png' });
  }
});
