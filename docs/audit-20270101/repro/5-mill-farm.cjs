'use strict';
/* 물레 망령을 쉬지 않고 되풀이하면 10분에 얼마나 버는가. 실제 주문만 쏘고(자동 조준, 피하지 않고 체력은 시험용으로 채운다) 물레 앞을 떠나지 않는다
   node docs/audit-20270101/repro/5-mill-farm.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  for (const circle of [3, 6]) {
    const p = await open({ clock: 'fake' });
    await p.evaluate(() => {
      const E = EvidenceRules, l = E.clean({ v: 1, solved: true, notes: {
        [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] },
        [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
      Evidence.book.save = l; localStorage.setItem(E.KEY, JSON.stringify(l)); JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1;
    });
    await p.evaluate(c => __T.prepareCircle(c), circle); await H.enterField(p);
    const r = await p.evaluate(() => {
      FieldRules.unlock?.(true); const F = FieldRules, V = FieldView, fd = V.field, g = shopSave().growth; for (let i = 0; i < 40; i++) __frame(50);
      const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); }; at(9, 485); __frame();
      const a = { gold: g.gold, xp: g.xp10, n: Journey.save().foes['isle-106'] || 0 }, t0 = fd.time; let hurt = 0, casts = 0, last = fd.hp;
      const click = () => document.querySelector('#field-act')?.click();
      while (fd.time - t0 < 600) {
        const b = run.foes.find(f => f.kind === 'isle-106' && !f.dead); if (!b) click(); else { __T.aim(b.x, b.y + 2.2, b.z); __T.look(); if (craftRest <= 0 && mana >= curPlan().mana) { release(1); casts++; } }
        __frame(33); if (fd.hp < last) hurt += last - fd.hp; fd.hp = last = 100; if (Math.hypot(player.pos.x - 9, player.pos.z - 485) > 1.5) at(9, 485);
      }
      return { 서클: g.circle, 주문: curPlan().prop + '/' + curPlan().form, 승리: Journey.save().foes['isle-106'] - a.n, 골드: g.gold - a.gold, 경험: (g.xp10 - a.xp) / 10, 시전: casts, 맞은피해: Math.round(hurt), 선택권: g.pending.length };
    });
    log(JSON.stringify(r)); await p.context().close();
  }
});
