/* 금빛 숲(땅이 최대 6 m 높다)과 평지에서 같은 공방 마법을 10 m 앞 적에게 쏘고 들어간 피해와 회오리 자리를 견준다.
   node docs/audit-20270101/repro/3-forest-height.cjs   (적은 체력만 크게 하고 제자리에 세운다. 주문은 castSlot으로 쏜다) */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } });
  await p.evaluate(() => {
    const E = EvidenceRules, s = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
    Evidence.book.save = s; localStorage.setItem(E.KEY, JSON.stringify(s)); __T.prepareCircle(6);
  });
  await H.enterField(p);
  const out = await p.evaluate(() => {
    const F = FieldRules, V = FieldView, CR = WorkshopRules; V.air.hold('clear'); __T.frames(3);
    const fox = V.field.packs.flatMap(q => q.foes).find(f => f.kind === 'fox');
    for (const q of V.field.packs) for (const f of q.foes) if (f !== fox) { f.dead = true; }
    run.foes.length = 0; run.foes.push(fox);
    const spots = { 평지: [0, 0], 숲: [0, 0] }; const res = {};
    const find = (x0, x1, z0, z1, ok) => { for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 2) { let lo = 9, hi = -9; for (let k = -2; k <= 14; k++) { const h = F.landBase(x, z + k); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo < 0.25 && ok(lo) && !pieces.some(q => Math.abs(q.pos.x - x) < 3 && q.pos.z > z - 4 && q.pos.z < z + 18)) return [x, z]; } return null; };
    spots.평지 = find(20, 90, 60, 200, h => Math.abs(h) < 0.1); spots.숲 = find(-120, -60, 224, 276, h => h > 1.3);
    res.spots = JSON.stringify(spots);
    for (const name of ['평지', '숲']) { const [x, z] = spots[name], tx = x, tz = z + 10;
      const pin = () => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); Object.assign(fox, { x: tx, z: tz, y: F.landBase(tx, tz), vx: 0, vz: 0, dead: false, act: 'rest', t: 0, burn: 0, wet: 0 }); V.field.hp = 100; __T.aim(tx, fox.y + InvasionRules.KINDS.fox.height * 0.5, tz); __T.look(); };
      for (let i = 0; i < 60; i++) { pin(); __frame(); }
      const R = (pr, f, a, b, h) => CR.recipe(pr, f, a || null, b || null, null, '', h || '');
      const list = { 탄: R('fire', 'bolt'), 칼날: R('fire', 'blade'), 솟음: R('fire', 'erupt'), 벽: R('fire', 'wall'), 회오리: R('fire', 'whirl'), 물벽: R('water', 'wall'),
        물수제비: null, 여우불: null, 맷돌: R('fire', 'bolt', 'tooth', 'stone', 'low'), 흩뿌리기: R('fire', 'bolt', 'tile', 'wood', 'low'), 세갈래: R('fire', 'bolt', 'wood', 'tile', 'high') };
      for (const r of CR.allHeats()) { const q = CR.secretOf(r); if (q && r.prop === 'fire' && r.form === 'bolt') { if (q.id === 'skip') list.물수제비 = r; if (q.id === 'foxes') list.여우불 = r; } }
      for (const k in list) { const plan = { ...CR.compile(list[k]), id: 900 }; let dist = null;
        fox.hp = 1e6; pin(); __frame(); pin();
        const s = V.shot(plan, 1); dist = s.spot ? Math.hypot(s.spot.x - x, s.spot.z - z) : null;
        castCraft(plan, 1, s.from, s.dir, s.spot, true);
        for (let i = 0; i < 420; i++) { pin(); __frame(); }
        (res[k] ||= {})[name] = Math.round(1e6 - fox.hp) + (dist !== null ? ' (자리 ' + dist.toFixed(1) + ' m)' : ''); }
      // 물벽: 8 m 앞에 세워 10.5 m 앞의 적에게 쓸려 가는지 (적의 키 절반 높이를 겨눈 것과 같은 자리 값)
      { const plan = { ...CR.compile(R('water', 'wall')), id: 900 }; fox.hp = 1e6; const pin2 = () => { pin(); fox.z = z + 10.5; fox.y = F.landBase(x, z + 10.5); }; pin2(); __frame(); pin2();
        castCraft(plan, 1, new THREE.Vector3(x, player.pos.y, z), new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 0, z + 8), true); for (let i = 0; i < 420; i++) { pin2(); __frame(); }
        (res['물벽이 2.5 m 쓸고 가 맞힌 피해'] ||= {})[name] = Math.round(1e6 - fox.hp); }
      // 마법책의 회오리 주문도 같은 자리를 쓴다
      pin(); __frame(); pin(); const t = V.spot({ form: 'whirl' }), e = V.spot({ form: 'erupt' }); (res['같은 조준의 회오리 자리 / 솟음 자리(m)'] ||= {})[name] = [t, e].map(q => Math.hypot(q.x - x, q.z - z).toFixed(1)).join(' / ');
    }
    let n = 0, hi = 0; for (let x = -160; x < -52; x++) for (let z = 222; z < 291; z++) if (F.edge(x, z) <= 0) { n++; if (F.landBase(x, z) > 0.73) hi++; }
    res['숲의 걷는 땅 가운데 0.73 m보다 높은 곳'] = (hi / n * 100).toFixed(0) + '% (' + n + ' m2)';
    res['숲 적 무리와 보스 자리의 높이'] = F.FOREST_PACKS.map(q => F.landBase(q.x, q.z).toFixed(1)).join(' ') + ' / ' + F.landBase(F.FOREST_BOSS.x, F.FOREST_BOSS.z).toFixed(1);
    return res;
  });
  for (const k in out) log(k, typeof out[k] === 'string' ? out[k] : JSON.stringify(out[k]));
  if (p.logs?.length) log('오류', p.logs.slice(0, 3));
});
