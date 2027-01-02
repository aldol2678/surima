/* 상태 이상끼리 만날 때와 기본 조작 주문의 잠금·마력. node docs/audit-20270101/repro/3-react.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  for (const circle of [3, 6]) {
    const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } });
    await p.evaluate(n => __T.prepareCircle(n), circle); await H.enterField(p);
    const out = await p.evaluate((circle) => {
      const F = FieldRules, V = FieldView, CR = WorkshopRules, res = {}; V.air.hold('clear'); __T.frames(3);
      const all = V.field.packs.flatMap(q => q.foes), fox = all.find(f => f.kind === 'fox'), horn = all.find(f => f.kind === 'horn'), foxes = [fox];
      for (const f of all) if (!foxes.includes(f) && f !== horn) f.dead = true;
      const X = 20, Z = 60, at = () => { player.pos.set(X, F.landBase(X, Z) + F.BODY.eye, Z); player.vel.set(0, 0, 0); };
      const face = f => { __T.aim(f.x, f.y + InvasionRules.KINDS[f.kind].height * 0.5, f.z); __T.look(); };
      run.foes.length = 0; for (let i = 0; i < 320; i++) { at(); __frame(); }
      // 잠금: 서클마다 번개 화살(4) · 국지 날씨(5) · 가르기(6)
      res['잠김'] = ['bolt', 'thunder', 'rain', 'cleave'].map(k => k + '=' + Growth.lockCircle(k)).join(' ');
      const put = (f, x, z, o) => Object.assign(f, { x, z, y: 0, dead: false, hp: 1e6, act: 'rest', t: 0, daze: 0, burn: 0, wet: 0, chill: 0, frozen: 0, thaw: 0, nip: 0, exposed: 0, shell: 0 }, o);
      const before = mana = 50; put(fox, X, Z + 8); run.foes.push(fox); const aim = () => { const A = V.boltAim(), c = BoltRules.mid({ ...fox, h: 1 }), x = c.x - A.o.x, y = c.y - A.o.y, z = c.z - A.o.z; player.yaw = Math.atan2(-x, -z); player.pitch = Math.atan2(y, Math.hypot(x, z)); }; /* 어깨 너머 카메라라 몇 번 되풀이해 겨눈다 (docs/bolt.e2e.mts와 같다) */
      for (let i = 0; i < 8; i++) { at(); put(fox, X, Z + 8); aim(); __frame(); } mana = 50; const ok = V.castFromBook('bolt', 11); let hit = 0; for (let i = 0; i < 40; i++) { at(); put(fox, X, Z + 8); aim(); __frame(); hit += 1e6 - fox.hp; }
      res['번개 화살: 나감/피해/쓴 마력(0.67초 회복 포함)'] = [ok, Math.round(hit), (before - mana).toFixed(1)].join(' / ');
      if (circle === 3) return res;
      // 얼음: 젖은 뿔멧이 벽에 박아 비틀거리는 동안 얼음을 맞으면
      const ice = o => { run.foes.length = 0; run.foes.push(horn); put(horn, X, Z + 8, { wet: 3, ...o }); V.field.struck(horn, 'ice'); return { 언초: +(horn.frozen || 0).toFixed(1), 젖음: horn.wet, 다시얼때까지: +(horn.thaw || 0).toFixed(1) }; };
      res['젖은 뿔멧에게 얼음 (보통)'] = ice({}); res['젖은 뿔멧에게 얼음 (벽에 박아 비틀거리는 중)'] = ice({ act: 'stun' });
      const w = (a, b) => { put(horn, X, Z + 8); V.field.struck(horn, a); const m = horn.wet; V.field.struck(horn, b); return m.toFixed(1) + ' → ' + horn.wet.toFixed(1); };
      res['짙은 물 뒤 거품의 젖음(초)'] = w('dense-water', 'bubble');
      // 쓰러졌다 일어날 때 남는 상태: 이끼거인 아닌 적이 죽은 뒤 같은 자리에서 다시 나올 때
      put(fox, X, Z + 8, { hp: 1, burn: 3, chill: 3, daze: 2 }); run.foes.length = 0; run.foes.push(fox); let n = 0; run.hurt(fox.x, 0.5, fox.z, 1, 50, 'craft'); for (let i = 0; i < 120; i++) { at(); const h = fox.hp; __frame(); if (fox.hp < h) n++; } res['죽은 적이 더 받은 지속 피해 횟수'] = n;
      return res;
    }, circle);
    log('[' + circle + '서클]'); for (const k in out) log(k, typeof out[k] === 'string' ? out[k] : JSON.stringify(out[k]));
    if (p.logs?.length) log('오류', p.logs.slice(0, 3)); await p.close();
  }
});
