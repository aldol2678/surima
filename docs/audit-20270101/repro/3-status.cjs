/* 들판의 실제 적에게 공방 마법을 쏘아 상태 이상과 자취를 잰다. node docs/audit-20270101/repro/3-status.cjs
   A 30초 동안 가만히 서서 4.6초마다 짧게(충전 0) 한 발만 쏠 때, 뿔멧 하나와 여우 둘이 움직이지 못한 시간과 주인공이 맞은 횟수. 마력은 싸움 중 회복(초당 4)만 쓴다
   B 약한 불 자취가 자취 밖 적에게 하는 일   C 약점(exposed)이 드러난 적이 자취에서 받는 피해 */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } });
  await p.evaluate(() => __T.prepareCircle(6)); await H.enterField(p);
  const out = await p.evaluate(() => {
    const F = FieldRules, V = FieldView, CR = WorkshopRules, res = {}, BIG = 1e6; V.air.hold('clear'); __T.frames(3);
    const all = V.field.packs.flatMap(q => q.foes), horn = all.find(f => f.kind === 'horn'), [fox, other] = all.filter(f => f.kind === 'fox');
    for (const f of all) if (f !== fox && f !== horn && f !== other) f.dead = true;
    const [X, Z] = [20, 60], at = () => { player.pos.set(X, F.landBase(X, Z) + F.BODY.eye, Z); player.vel.set(0, 0, 0); };
    const face = f => { __T.aim(f.x, f.y + InvasionRules.KINDS[f.kind].height * 0.5, f.z); __T.look(); };
    const mk = (pr, f, a, h) => ({ ...CR.compile(CR.recipe(pr, f, a || null, null, null, '', h || '')), id: 900 });
    const clean = () => { run.foes.length = 0; at(); for (let i = 0; i < 320; i++) { at(); __frame(); } run.zones.length = 0; };
    const fire = (plan, c, f) => { face(f); const s = V.shot(plan, c); castCraft(plan, c, s.from, s.dir, s.spot, true); };
    const trial = (plan, gap) => { clean(); const fs = [horn, fox, other]; run.foes.push(...fs);
      fs.forEach((f, i) => { Object.assign(f, { x: X - 2 + i * 2, z: Z + 6, y: 0, hx: X, hz: Z + 6, dead: false, burn: 0, wet: 0, daze: 0, blind: 0, chill: 0, frozen: 0, root: 0, act: 'chase', t: 0 }); V.field.sense.hit(f, { x: X, y: 0, z: Z }); });
      let m = 100, low = 100, hits = 0, lock = 0, shots = 0; V.field.hp = 100;
      for (let i = 0; i < 1800; i++) { at(); m = Math.min(100, m + 4 / 60); if (V.field.hp < 99.9) hits++; V.field.hp = 100; for (const f of fs) f.hp = BIG;
        if (plan && i % Math.round(gap * 60) === 0 && m >= plan.mana) { mana = 100; fire(plan, 0, fs.slice().sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z))[0]); m -= plan.mana; shots++; }
        low = Math.min(low, m); __frame(); for (const f of fs) if (f.daze > 0) lock++; }
      return '기절한 시간 ' + (lock / 5400 * 100).toFixed(0) + '% · 맞은 횟수 ' + hits + ' · 쏜 수 ' + shots + ' · 마력이 가장 적을 때 ' + low.toFixed(0); };
    res['A 안 쏨'] = trial(null, 1);
    for (const [n, pr, f, a, h] of [['불 탄·기와·약한 불', 'fire', 'bolt', 'tile', 'low'], ['흙 탄·기와', 'earth', 'bolt', 'tile', ''], ['흙 탄·기와·약한 불', 'earth', 'bolt', 'tile', 'low'], ['소리 탄·기와·약한 불', 'sound', 'bolt', 'tile', 'low'], ['흙 회오리', 'earth', 'whirl', null, '']]) { const q = mk(pr, f, a, h); res['A ' + n + ' (마력 ' + q.mana + ')'] = trial(q, 4.6); }
    const hold = (plan, d, open) => { clean(); run.foes.push(fox, other); let d1 = 0, d2 = 0, dz = 0, m1 = 0, m2 = 0; fox.hp = other.hp = BIG;
      const pin = () => { d1 += BIG - fox.hp; d2 += BIG - other.hp; Object.assign(fox, { x: X, z: Z + 8, y: 0, act: 'rest', t: 0, dead: false, hp: BIG, burn: 0, exposed: open ? 5 : 0 }); Object.assign(other, { x: X + d, z: Z + 8, y: 0, act: 'rest', t: 0, dead: false, hp: BIG, burn: 0 }); at(); V.field.hp = 100; };
      pin(); __frame(); pin(); d1 = d2 = 0; fire(plan, 1, fox);
      for (let i = 0; i < 330; i++) { pin(); __frame(); if (i > 90 && other.daze > 0) dz++; if (i === 90) { m1 = d1; m2 = d2; } } pin();
      return { 첫한방: +m1.toFixed(1), 그뒤자취: +(d1 - m1).toFixed(1), 옆적첫한방: +m2.toFixed(1), 옆적그뒤: +(d2 - m2).toFixed(1), 옆적이그뒤기절한초: +(dz / 60).toFixed(2) }; };
    res['B 번개 탄·이빨·약한 불, 자취 반지름 밖(5 m) 옆 적'] = hold(mk('lightning', 'bolt', 'tooth', 'low'), 5);
    res['B 불 탄·이빨·약한 불, 같은 자리'] = hold(mk('fire', 'bolt', 'tooth', 'low'), 5);
    res['C 불 탄·이빨·약한 불, 약점이 드러난 적'] = hold(mk('fire', 'bolt', 'tooth', 'low'), 15, true);
    res['C 불 탄·이빨·약한 불, 보통 적'] = hold(mk('fire', 'bolt', 'tooth', 'low'), 15);
    res['C 불 솟음·이빨·약한 불, 약점이 드러난 적'] = hold(mk('fire', 'erupt', 'tooth', 'low'), 15, true);
    res['C 불 솟음·이빨·약한 불, 보통 적'] = hold(mk('fire', 'erupt', 'tooth', 'low'), 15);
    res['자취 반지름'] = 'max(1.4, ' + CR.radiusAt(mk('lightning', 'bolt', 'tooth', 'low').radius, 1).toFixed(2) + ' × 0.9)';
    return res;
  });
  for (const k in out) log(k, typeof out[k] === 'string' ? out[k] : JSON.stringify(out[k]));
  if (p.logs?.length) log('오류', p.logs.slice(0, 3));
});
