'use strict';
/* 들판을 오래 켜 둔 뒤 날씨가 바뀌는 2초: 빗줄기·눈·모래의 자리 = 바람(uBlow) × 켠 시간(uTime)이라, 바람이 조금만 바뀌어도 켠 시간만큼 곱해져 옆으로 튄다
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/8-fall.cjs [그림 폴더]
   uTime을 켠 시간으로 맞추는 것 말고는 게임의 달력(air.pass)을 그대로 쓴다. uTime은 dt를 더하기만 하므로 그만큼 켜 둔 상태와 같다 */
const H = require('../harness.cjs'), fs = require('node:fs'), dir = process.argv[2];
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } }); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); }); await H.enterField(p);
  for (const min of [1, 10, 60, 180]) {
    const r = await p.evaluate(({ min, snap }) => {
      const U = FieldLand.U, V = FieldView, air = V.air, F = FieldRules, pics = []; player.pos.set(0, F.landBase(0, 90) + F.BODY.eye, 90); player.yaw = Math.PI; player.pitch = .05;
      // 셰이더의 식 그대로: 씨앗 0.5인 조각의 옆 자리 (상자로 접기 전)
      const move = k => k === 'rain' ? [1.6, 1.6] : k === 'cold' ? [1.1, 1.1] : [9, 9], out = [];
      for (let d = 0; d < 7; d++) {
        const from = air.sky; air.pass(); const to = air.sky; for (let i = 0; i < 200; i++) { V.field.hp = 100; __frame(50); } // 다 바뀔 때까지 기다린 다음, 한 번 더 바꾸며 잰다
        const a = air.sky; U.uTime.value = min * 60; air.pass(); const b = air.sky; let was = null, top = 0, sum = 0, n = 0;
        for (let i = 0; i < 130; i++) { V.field.hp = 100; const big = i > 20 && snap && pics.length < 3 && (a === 'gale' || b === 'gale'); big ? __draw() : __frame(1000 / 60); if (big) pics.push(canvas.toDataURL('image/png')); let seen = '', m = .02; for (const k of ['rain', 'gale', 'cold']) if (air.inSky(k) > m) { m = air.inSky(k); seen = k; }
          if (!seen) { was = null; continue; } const q = move(seen), at = [U.uBlow.value.x * q[0] * U.uTime.value, U.uBlow.value.y * q[1] * U.uTime.value, seen]; if (was && was[2] === seen) { const s = Math.hypot(at[0] - was[0], at[1] - was[1]) * 60; top = Math.max(top, s); sum += s; n++; } was = at; }
        const q = move(b === 'clear' || b === 'drought' ? a : b); out.push(`${a}→${b}: 바뀌는 동안 가장 빠를 때 초속 ${top.toFixed(0)} m (다 바뀐 뒤의 바람은 초속 ${(Math.hypot(U.uBlow.value.x, U.uBlow.value.y) * q[0]).toFixed(1)} m)`);
      } return { out, pics };
    }, { min, snap: !!dir && (min === 1 || min === 180) });
    log(`켠 지 ${min}분\n  ` + r.out.join('\n  ')); r.pics.forEach((u, i) => fs.writeFileSync(`${dir}/fall-${min}-${i}.png`, Buffer.from(u.split(',')[1], 'base64')));
  }
  log('오류', JSON.stringify(p.logs.slice(0, 3)).slice(0, 300));
});
