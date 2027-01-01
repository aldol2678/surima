'use strict';
/* 이끼거인·고목·물레 망령·늪왕: 싸우다 마을로, 싸우다 쓰러짐, 이긴 뒤 다시 도전까지 걸리는 시간과 보상, 처치 원인별 기록
   node docs/audit-20270101/repro/5-boss.cjs   (자리 옮기기와 피해는 시험 코드. 숫자는 들판 시계) */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => {
    const E = EvidenceRules, l = E.clean({ v: 1, solved: true, notes: {
      [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] },
      [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
    Evidence.book.save = l; localStorage.setItem(E.KEY, JSON.stringify(l)); const s = Journey.save(); JourneyRules.skip(s); s.foes.giant = 1;
    s.quests[JourneyRules.FOREST_QUEST] = { state: 'on', got: [1, 2, 1, 0], made: [] }; s.research = { 'isle-049': true };
    s.quests['q.hunt.fox'] = { state: 'on', got: [0], made: [] };
  });
  await H.enterField(p);
  const out = await p.evaluate(() => {
    FieldRules.unlock?.(true);
    const F = FieldRules, V = FieldView, fd = V.field, S = Journey.save(), out = [], g = () => shopSave().growth;
    const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    const sec = (s, tough) => { for (let k = 0; k < s * 20; k++) { if (tough) fd.hp = 1e5; __frame(50); } };
    const purse = () => `골드 ${g().gold} 경험 ${g().xp10} 보상표 ${g().pending.length}`;
    const bar = () => document.body.classList.contains('field-fight') ? '전투 화면' : '평시 화면';
    sec(2);
    // 1. 거인: 등장 도중 떠나기, 싸우다 마을로, 싸우다 쓰러지기
    const B = () => fd.boss, wake = () => { const b = B(); at(b.hx, b.hz - 14); fd.sense.hit(b, { x: b.hx, z: b.hz - 14 }); sec(.3, 1); };
    wake(); out.push('거인 깨움: 장면 ' + fd.scene?.kind + ' ' + B().act); at(0, 20); sec(1); out.push('등장 중 마을로: 장면 ' + fd.scene?.kind + ', ' + B().act + ' 체력 ' + B().hp + ', ' + bar());
    wake(); sec(11, 1); run.wound(B(), 600, 'craft', 0, 0, 0); sec(2, 1); out.push('싸우는 중: ' + B().act + ' 체력 ' + B().hp + ' 성남 ' + B().rage); at(0, 20); sec(1); const h1 = B().hp; sec(19);
    out.push('싸우다 마을로: 1초 뒤 체력 ' + h1.toFixed(0) + ', 20초 뒤 ' + B().hp + ' ' + B().act + ' 성남 ' + B().rage + ' 탄 ' + fd.shots.length + ' ' + bar());
    wake(); sec(11, 1); run.wound(B(), 600, 'craft', 0, 0, 0); sec(1, 1); fd.hp = 1; fd.hurtRest = 0; fd.hurt(50, '시험'); sec(.1); out.push('쓰러짐 직후 ' + fd.phase); sec(6);
    out.push('깨어난 뒤: ' + fd.phase + ' 마을 ' + fd.inVillage + ' 거인 ' + B().act + ' 체력 ' + B().hp + ' ' + bar());
    // 쓰러진 동안 거인이 죽으면(불길·기둥)
    wake(); sec(11, 1); fd.hp = 1; fd.hurtRest = 0; fd.hurt(50, '시험'); const n0 = S.foes.giant, p0 = purse(); run.wound(B(), 9999, 'burn', 0, 0, 0); sec(7);
    out.push(`쓰러진 동안 이김: 처치 ${n0} → ${S.foes.giant}, ${p0} → ${purse()}, 앉은 거인 ${!!fd.rested} 새 거인 ${B()?.act}`);
    // 이기고 다시: 25초
    wake(); sec(11, 1); run.wound(B(), 9999, 'craft', 0, 0, 0); sec(6, 1); out.push('승리 뒤: 쉬는 거인 ' + !!fd.rested + ' 장면 ' + fd.scene?.kind); at(0, 20); let w = 0; while (!B() && w < 60) { sec(1); w++; } out.push('마을에서 ' + w + '초 뒤 다시 웅크림, 쉬는 거인 ' + !!fd.rested);
    // 2. 원인별 처치
    const near = k => run.foes.find(f => !f.dead && f.kind === k);
    for (const c of ['craft', 'crush', 'burn', 'fall']) { const f = near('fox'); at(f.x + 12, f.z); const a = S.foes.fox || 0, q = S.quests['q.hunt.fox'].got[0]; if (c === 'burn') { fd.sense.hit(f, { x: f.x + 8, z: f.z }); f.hp = 2; f.burn = 3; sec(1.5, 1); } else run.wound(f, 999, c, 0, 0, 0); sec(.2, 1); out.push(`여우 ${c}: 죽음 ${f.dead}, 도감 ${a} → ${S.foes.fox}, 의뢰 ${q} → ${S.quests['q.hunt.fox'].got[0]}`); }
    // 3. 고목, 물레, 늪왕: 이긴 뒤 다시 걸 수 있을 때까지
    at(0, 20); sec(3);
    const A = F.FOREST_BOSS, act = () => document.querySelector('#field-act');
    const rounds = (name, spot, find, n, tag) => { const t0 = fd.time, a = purse(), k0 = S.foes[tag] || 0; let gap = 0, last = 0; for (let i = 0; i < n; i++) { spot(); let t = 0; while (!find() && t < 40) { sec(.25, 1); t += .25; const b = act(); if (b && !b.disabled && b.offsetParent !== null && !find()) b.click(); } if (!find()) { out.push(name + ' 다시 못 걸음 · 단추 ' + act()?.textContent); return; } if (i) { gap = Math.max(gap, fd.time - last); } run.wound(find(), 9999, 'craft', 0, 0, 0); sec(.1, 1); last = fd.time; } out.push(`${name} ${n}회: 처치 ${k0} → ${S.foes[tag]}, 다음 도전까지 최대 ${gap.toFixed(1)}초, ${a} → ${purse()}`); };
    for (const q of fd.packs) if (!q.boss) for (const f of q.foes) if (Math.hypot(f.hx - A.x, f.hz - A.z) < 45 || Math.hypot(f.hx + 29, f.hz - 386) < 30) run.wound(f, 9999, 'craft', 0, 0, 0);
    sec(1, 1);
    rounds('고목', () => at(A.x + 8, A.z), () => fd.ancient, 4, 'isle-108');
    rounds('물레 망령', () => at(9, 485), () => run.foes.find(f => f.kind === 'isle-106' && !f.dead), 4, 'isle-106');
    rounds('늪왕', () => at(-37, 398), () => run.foes.find(f => f.kind === 'isle-101' && !f.dead), 4, 'isle-101');
    // 4. 고목 중도 포기·쓰러짐 뒤 재도전
    at(A.x + 8, A.z); let t = 0; while (!fd.ancient && t < 20) { sec(.25, 1); t += .25; act()?.click(); } sec(1, 1); at(A.x + 26, A.z); sec(.5, 1); out.push('고목 23 m 밖: ' + (fd.ancient ? '남음' : '취소') + ' ' + bar());
    at(A.x + 8, A.z); t = 0; while (!fd.ancient && t < 20) { sec(.25, 1); t += .25; act()?.click(); } out.push('고목 다시 ' + !!fd.ancient); fd.hp = 1; fd.hurtRest = 0; fd.hurt(50, '시험'); sec(6); out.push('고목에게 쓰러짐: 고목 ' + !!fd.ancient + ' 마을 ' + fd.inVillage + ' ' + fd.phase + ' 목숨 ' + fd.hp.toFixed(0));
    // 5. 뒤영벌: 한 번 성난 뒤 주인공이 쓰러지면 다시 순해지는가
    const bee = near('isle-049') || (() => { sec(30); return near('isle-049'); })(); if (bee) { at(bee.x + 9, bee.z); run.wound(bee, 5, 'craft', 0, 0, 0); sec(1, 1); const was = bee.provoked; fd.hp = 1; fd.hurtRest = 0; fd.hurt(50, '시험'); sec(8); out.push(`뒤영벌: 맞은 뒤 성남 ${was}, 쓰러졌다 깬 뒤 ${bee.provoked} ${bee.act} 체력 ${bee.hp}/${bee.max}`); at(bee.x + 8, bee.z); __T.aim(bee.x, bee.y + 1, bee.z); __T.look(); const acts = new Set(); for (let i = 0; i < 30; i++) { sec(.5, 1); acts.add(bee.act); } out.push('아무것도 안 하고 8 m에 15초: ' + [...acts].join(',')); }
    return out;
  });
  out.forEach(l => log(l)); log('콘솔 오류', p.logs.length, p.logs.slice(0, 3));
});
