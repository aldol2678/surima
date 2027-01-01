/* 점검 6: 다리를 부수고 곧바로 옆의 방앗간으로 뛰면 방앗간 벽을 뚫고 들어간다.
   stepCells(src/field-view.ts)는 조각이 움직이는 동안(최대 6초) 다음 물건 무리를 깨우지 않는다. 깨지 않은 무리는 그려지지만 부딪히지 않는다.
   쓰는 법: NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/6-asleep-walls.cjs */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake', vp: { width: 960, height: 540 } });
  await p.evaluate(() => __T.prepareCircle(9)); await H.enterField(p);
  const go = (hit, tx, tz) => p.evaluate(({ hit, tx, tz }) => {
    const V = FieldView, F = FieldRules; JourneyRules.skip(Journey.save()); F.unlock(true); // 거인을 이긴 뒤의 골짜기
    V.goHome(); __T.frames(60); const calm = () => { for (const f of run.foes.slice()) V.dropFoe(f.id); run.foes.length = 0; for (const q of V.field.packs) q.foes.length = 0; V.field.hp = 100; };
    player.pos.set(6, V.low(6, 494) + 1.7, 494); player.vel.set(0, 0, 0); __T.frames(30); calm();
    // 방앗간 벽(돌) 가운데 몸 높이에 있고 서 있는 것의 속에 몸 가운데가 들어갔는가
    const wallAt = () => { const P = player.pos, feet = P.y - 1.7, l = V.awake === 'mill' ? pieces : V.cells.mill.list; return l.find(q => { if (q.disturbed || q.den.kind === "gem" || q.pos.y - q.half.y > feet + 1.5 || q.pos.y + q.half.y < feet + 0.6) return false; const v = new THREE.Vector3(P.x - q.pos.x, 0, P.z - q.pos.z).applyQuaternion(q.mesh.quaternion.clone().invert()); return Math.abs(v.x) < q.half.x && Math.abs(v.z) < q.half.z; }); };
    let broke = 0; if (hit) for (let n = 0; n < 4; n++) { pickCraft(0); craftRest = 0; mana = 100; __T.aim(10.5, 0.6, 501); __T.look(); release(1); __T.frames(22); } // 첫 칸의 마법(불 화살)으로 다리를 쏜다
    for (const q of pieces) if (q.disturbed) broke++;
    const from = V.awake; let inside = 0, first = null, woke = null, t = 0; for (; t < 600; t++) { __T.walk(tx - player.pos.x, tz - player.pos.z); V.field.hp = 100; __frame(); const P = player.pos, q = wallAt(); if (q) { inside++; first ??= { 초: +(t / 60).toFixed(2), x: +P.x.toFixed(1), z: +P.z.toFixed(1), 깨어있는무리: V.awake, 벽: q.den.kind }; } if (V.awake === 'mill' && !woke) woke = { 초: +(t / 60).toFixed(2), x: +P.x.toFixed(1), z: +P.z.toFixed(1) }; }
    __T.walk(0, 0); return { 시작무리: from, 부순조각: broke, 벽속프레임: inside, 처음: first, 방앗간이깬때: woke, 끝: [+player.pos.x.toFixed(1), +player.pos.z.toFixed(1)] };
  }, { hit, tx, tz });
  for (const [tx, tz] of [[-4, 476], [-1, 474]]) { log('목표', tx, tz); log('  다리를 그대로 두고:', JSON.stringify(await go(false, tx, tz))); log('  다리를 쏘고 바로:  ', JSON.stringify(await go(true, tx, tz))); }
});
