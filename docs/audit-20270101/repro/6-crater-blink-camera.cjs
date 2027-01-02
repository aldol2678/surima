/* 점검 6: 유성 분화구의 가파른 벽을 블링크로 넘으면 0.26초 동안 카메라가 땅속을 지나간다(땅 밑면이 보인다).
   hero-view.js의 look은 블링크 전후를 곧은 선으로 이은 점에서 시야를 재는데, 그 점 자체가 땅속에 놓이는 것으로 보인다(코드로 짐작).
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-crater-blink-camera.cjs [그림을 둘 폴더] */
require('../harness.cjs').run(async ({ open, log }) => {
  const M = await import('../../meteor.bots.mts'), p = await open({ clock: 'fake', vp: { width: 960, height: 540 } }); await M.enter(p);
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); at(6, 80); __T.frames(20); fire(4, 62); for (let i = 0; i < 270; i++) { V.field.hp = 100; __frame(); } }); // 마을 문 앞에 분화구를 만든다
  for (const [x, z, yaw] of [[3, 57, 0], [3, 56, 0], [1, 55, 0], [-4, 57, 0.4]]) {
    const r = await p.evaluate(({ x, z, yaw }) => {
      for (const f of run.foes.slice()) V.dropFoe(f.id); run.foes.length = 0; player.pos.set(x, V.low(x, z) + 1.7, z); player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = 0; V.field.hp = 100; __T.frames(60);
      const from = [x, +(player.pos.y - 1.7).toFixed(1), z]; V.field.dodgeRest = 0; mana = 100; keys.KeyW = true; const b = V.roll(); keys.KeyW = false; const P = player.pos, to = [P.x, P.y - 1.7, P.z].map(v => +v.toFixed(1)); let n = 0, deep = 0;
      for (let i = 0; i < 40; i++) { __frame(); const c = camera.position, g = (F.edge(c.x, c.z) > 0 ? F.groundY(c.x, c.z) : V.low(c.x, c.z)) - c.y; if (g > 0.05) { n++; deep = Math.max(deep, g); if (n === 5) { __draw(); } } }
      return { 블링크: b && b.kind, 에서: from, 으로: to, 땅속프레임: n, 가장깊이: +deep.toFixed(2) };
    }, { x, z, yaw }); log(JSON.stringify(r));
    if (process.argv[2] && r.땅속프레임 > 5) { await p.evaluate(({ x, z, yaw }) => { player.pos.set(x, V.low(x, z) + 1.7, z); player.vel.set(0, 0, 0); player.yaw = yaw; __T.frames(60); V.field.dodgeRest = 0; mana = 100; keys.KeyW = true; V.roll(); keys.KeyW = false; for (let i = 0; i < 40; i++) { __frame(); const c = camera.position; if (V.low(c.x, c.z) - c.y > 1) { __draw(); break; } } }, { x, z, yaw }); await p.screenshot({ path: process.argv[2] + '/blink-' + x + '-' + z + '.png' }); }
  }
});
