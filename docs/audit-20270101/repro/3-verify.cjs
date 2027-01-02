/* 영역 3 반증용. 찾은 쪽의 스크립트와 달리 castSlot을 부르지 않고 마우스를 누르고 떼어 쏘며, 적을 묶지 않고 우두머리의 체력도 그대로 둔다.
   export NODE_PATH="$(npm root -g)"; node docs/audit-20270101/repro/3-verify.cjs [boss|miss|double|forest|stun|trail]  (생략하면 모두)
   준비만 규칙으로 한다: 주문을 1번 칸에 든 9서클 체험 상태, 주인공의 자리, 겨눔 */
const A = require('../harness.cjs'), only = process.argv[2];
A.run(async ({ open, log }) => {
  const fresh = async (forest) => {
    const p = await open({ clock: 'fake', vp: { width: 640, height: 360 } });
    await p.evaluate(forest => {
      if (forest) { const E = EvidenceRules, s = E.clean({ v: 1, solved: true, notes: { [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] }, [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } }); Evidence.book.save = s; localStorage.setItem(E.KEY, JSON.stringify(s)); }
      __T.prepareCircle(9);
    }, !!forest);
    await A.enterField(p, 13);
    await p.evaluate(() => {
      JourneyRules.skip(Journey.save()); __T.frames(6); const V = FieldView, rules = GrowthRules.create(Growth.data, Growth.eq.data), must = e => { if (e) throw Error(e); };
      window.V = V; V.air.hold('clear');
      window.__book = id => { const s = Growth.data.spells.find(s => s.id === id), g = rules.fresh(); g.xp10 = 160000; const job = s.class && s.class !== 'origin' ? s.class : null;
        for (let c = 2; c <= 9; c++) { must(rules.apply(g, 'promote')); if (c === 3 && s.class !== 'origin') { must(rules.apply(g, 'job', job || 'gravity-mage')); rules.apply(g, 'event', { type: 'castClass' }); } }
        if (s.branch && g.branch !== s.branch) must(rules.apply(g, 'job', s.branch)); if (s.circle === 9) must(rules.apply(g, 'master')); must(rules.apply(g, 'slot', { slot: 0, id }));
        shopSave().growth = g; V.field.inVillage = true; Growth.tick(1000); syncLoadout(); V.field.inVillage = false; mana = 100; craftRest = 0; pickCraft(0); return s; };
      window.__craft = r => { loadout[0] = { ...WorkshopRules.compile(r), id: 900 }; mana = 100; craftRest = 0; pickCraft(0); };
      window.__stand = (x, z) => { player.pos.set(x, FieldRules.landBase(x, z) + FieldRules.BODY.eye, z); player.vel.set(0, 0, 0); };
      window.__face = f => { __T.aim(f.x, f.y + InvasionRules.KINDS[f.kind].height * .5, f.z); __T.look(); };
      const send = (t) => canvas.dispatchEvent(new MouseEvent(t, { bubbles: true, button: 0 }));
      // 마우스를 눌러 c까지 모으고 뗀다. each: 모으는 동안 매 프레임. 걸린 초를 준다
      window.__shoot = (c, each) => { craftRest = 0; send('mousedown'); if (!charging) throw Error('모으기가 시작되지 않음'); let t = 0; while (charge < c - 1e-6 && t < 8) { each && each(); __frame(); t += 1 / 60; } each && each(); send('mouseup'); return +t.toFixed(2); };
      window.__miss = () => [...document.querySelectorAll('.miss')].some(e => e.textContent === '빗나감');
    });
    return p;
  };
  const part = async (name, forest, f) => { if (only && only !== name) return; log('\n[' + name + ']'); const p = await fresh(forest); try { await f(p); if (p.logs.length) log('콘솔 ' + p.logs.slice(0, 2)); } finally { await p.close(); } };

  await part('boss', false, async p => { // 체력 950 그대로의 이끼거인 9 m 앞에서 한 발
    for (const id of ['s152', 's119', 's147', 's149', 's089', 's001']) log(JSON.stringify(await p.evaluate(id => {
      leaveInvasion(); __seed(13); enterField(); locked = playing = started = true; for (let i = 0; i < 6; i++) __frame(); V.air.hold('clear');
      const s = __book(id), f = run.foes.find(f => f.kind === 'giant'); for (const o of run.foes) if (o !== f) { o.x = 75; o.z = -75; }
      const X = f.x, Z = f.z - 9; for (let i = 0; i < 900; i++) { __stand(X, Z); __face(f); V.field.hp = V.field.maxHp(); if (V.intro) V.skip(); __frame(); if (i > 30 && !V.intro && f.act !== 'idle' && !f.hold) break; } // 깨우고 등장 장면은 건너뛴다
      mana = 100; const max = f.hp, info = Growth.spellInfo(s).effect, win = V.field.stats.boss; let low = max, at = 0;
      const hold = __shoot(1, () => { __stand(X, Z); __face(f); V.field.hp = V.field.maxHp(); low = Math.min(low, f.hp); });
      const d0 = Math.hypot(f.x - X, f.z - Z); for (let t = 0; t < 8; t += 1 / 60) { __frame(); V.field.hp = V.field.maxHp(); if (V.field.stats.boss === win) low = Math.min(low, f.hp); else if (!at) { at = +t.toFixed(2); low = 0; } }
      return { id, 이름: s.name, 마법책: info, 누른초: hold, 거인체력: max, '쏠 때 거리': +d0.toFixed(1), 깎은체력: +(max - low).toFixed(0), 이긴때: at || '-' };
    }, id)));
  });
  await part('miss', false, async p => { // 체력 그대로의 뿔멧 하나
    for (const id of ['s156', 's056', 's017', 's089', '공방 돌담', '공방 불담', 's001']) for (const fps of [60, 30]) log(fps + 'fps ' + JSON.stringify(await p.evaluate(({ id, fps }) => {
      const R = WorkshopRules; if (id[0] === 's') __book(id); else __craft(R.recipe(id.includes('돌') ? 'earth' : 'fire', 'wall')); for (const e of document.querySelectorAll('.miss')) e.remove();
      __T.frames(120); const f = run.foes.find(f => f.kind === 'horn' && !f.dead); for (const o of run.foes) if (o !== f) { o.x = 75; o.z = -75; } run.zones.length = 0;
      Object.assign(f, { x: -10, z: 84, act: 'chase', t: 0, daze: 0, hp: f.max }); __stand(-10, 72); __face(f); V.field.hp = 30; V.field.sense.hit(f, { x: -10, y: 0, z: 72 }); const n = V.field.stats.miss || 0, hp0 = f.hp;
      __shoot(1, () => { __stand(-10, 72); Object.assign(f, { x: -10, z: 81, act: 'chase', t: 0 }); f.y = V.low(f.x, f.z); __face(f); V.field.hp = 30; f.hp = hp0; }); let miss = 0, daze = 0, hero = V.field.hp, low = f.hp, hurtAt = 0;
      for (let t = 0; t < 5; t += 1 / fps) { __frame(1000 / fps); if (!miss && __miss()) miss = +t.toFixed(2); daze = Math.max(daze, f.daze || 0); hero = Math.max(hero, V.field.hp); if (f.hp < low) { low = f.hp; hurtAt ||= +t.toFixed(2); } }
      return { id, 회복: +(hero - 30).toFixed(1), 기절: +daze.toFixed(2), 피해: +(hp0 - low).toFixed(1), '처음 맞은 때': hurtAt || '-', '빗나감 글이 뜬 때': miss || '-', 빗나감수: (V.field.stats.miss || 0) - n };
    }, { id, fps })));
  });
  await part('double', false, async p => { // 누르기 시작해서 벼락이 떨어질 때까지
    for (const id of ['s020', 's009']) for (const c of [0.12, 1]) log(JSON.stringify(await p.evaluate(({ id, c }) => {
      const s = __book(id); __T.frames(600); mana = 100; const f = run.foes.find(f => f.kind === 'horn' && !f.dead); for (const o of run.foes) if (o !== f) { o.x = 75; o.z = -75; }
      const pin = () => { __stand(-10, 72); Object.assign(f, { x: -10, z: 80, act: 'chase', t: 0, hp: 1e5 }); f.y = V.low(f.x, f.z); const A2 = V.aimAt && V.aimAt(); __face(f); }; for (let i = 0; i < 10; i++) { pin(); __frame(); } mana = 100;
      const hold = __shoot(c, pin); let busy = 0, hit = 0, dmg = 0; for (let t = 0; t < 4; t += 1 / 60) { pin(); __frame(); if (f.hp < 1e5) { dmg += 1e5 - f.hp; hit ||= +t.toFixed(2); } }
      return { id, 이름: s.name, '적힌 시전': s.castSec, 누른초: hold, '뗀 뒤 맞기까지': hit || '-', 피해: Math.round(dmg), 쓴마력: +(100 - mana).toFixed(0) };
    }, { id, c })));
  });
  await part('forest', true, async p => { // 숲의 다람쥐 무리와 들녘의 여우를 11 m에서 깨워 달려드는 그대로 쏜다
    for (const where of ['들녘', '숲']) for (const id of ['공방 불 회오리', 's014', 's018', '공방 불 솟음', '공방 불 탄', 's017', 's149']) log(where + ' ' + JSON.stringify(await p.evaluate(({ where, id }) => {
      const R = WorkshopRules, F = FieldRules; if (id[0] === 's') __book(id); else __craft(R.recipe('fire', id.includes('회오리') ? 'whirl' : id.includes('솟음') ? 'erupt' : 'bolt'));
      const pk = where === '숲' ? V.field.packs.find(q => Math.abs(q.x + 81) < 1 && Math.abs(q.z - 230) < 1) : null; let f, X, Z;
      if (pk) { [X, Z] = [-92, 236]; __stand(X, Z); for (let i = 0; i < 90; i++) { __stand(X, Z); __frame(); } f = pk.foes.find(f => f.kind === 'isle-025' && !f.dead) || pk.foes[0]; if (!f) return { 오류: '무리 없음 ' + pk.foes.length }; }
      else { [X, Z] = [-10, 72]; f = V.field.packs.flatMap(q => q.foes).find(f => f.kind === 'fox' && !f.dead); }
      for (const o of run.foes) if (o !== f) { o.x = 75; o.z = -75; } const [fx, fz] = where === '숲' ? [-92, 246] : [-10, 82]; f.hp = f.max = 1e5;
      const pin = () => { __stand(X, Z); Object.assign(f, { x: fx, z: fz, act: 'chase', t: 0, vx: 0, vz: 0 }); f.y = F.landBase(fx, fz); const A0 = V.boltAim(), c = BoltRules.mid({ ...f, h: InvasionRules.KINDS[f.kind].height }), x = c.x - A0.o.x, y = c.y - A0.o.y, z = c.z - A0.o.z; player.yaw = Math.atan2(-x, -z); player.pitch = Math.atan2(y, Math.hypot(x, z)); }; f.hx = fx; f.hz = fz; f.provoked = true; V.field.sense.hit(f, { x: X, y: 0, z: Z }); let sum = 0, was = 1e5;
      for (let i = 0; i < 20; i++) { pin(); __frame(); } const s1 = V.shot(loadout[0], 1), at = s1.spot ? +Math.hypot(s1.spot.x - X, s1.spot.z - Z).toFixed(1) : '-'; f.hp = 1e5; __shoot(1, pin); let first = 0, near = 99;
      for (let t = 0; t < 6; t += 1 / 60) { __frame(); V.field.hp = 100; if (f.hp < was) sum += was - f.hp; was = f.hp; if (!first && f.hp < 1e5) first = +t.toFixed(2); near = Math.min(near, Math.hypot(f.x - X, f.z - Z)); }
      return { id, '발밑 높이': +F.landBase(X, Z).toFixed(1), 적: f.kind, 자리: at, '풀어 둔 적이 받은 피해': +sum.toFixed(0), '가장 가까이 온 거리': +near.toFixed(1), '처음 맞은 때': first || '-' };
    }, { where, id })));
  });
  await part('stun', false, async p => { // 체력 그대로의 뿔멧 하나와 여우 둘 앞에 서서 4.6초마다 짧게 쏜다. 모두 쓰러지거나 40초가 될 때까지 맞은 횟수
    for (const [n, pr, form, a, h] of [['불 탄', 'fire', 'bolt', 'tile', 'low'], ['흙 탄·보통 불', 'earth', 'bolt', 'tile', ''], ['흙 탄·약한 불', 'earth', 'bolt', 'tile', 'low'], ['소리 탄·약한 불', 'sound', 'bolt', 'tile', 'low'], ['흙 회오리', 'earth', 'whirl', null, '']]) log(JSON.stringify(await p.evaluate(([n, pr, form, a, h]) => {
      leaveInvasion(); __seed(13); enterField(); locked = playing = started = true; for (let i = 0; i < 6; i++) __frame(); V.air.hold('clear');
      __craft(WorkshopRules.recipe(pr, form, a, null, null, '', h)); const all = V.field.packs.flatMap(q => q.foes), fs = [all.find(f => f.kind === 'horn'), ...all.filter(f => f.kind === 'fox').slice(0, 2)]; for (const o of run.foes) if (!fs.includes(o)) { o.x = 75; o.z = -75; }
      fs.forEach((f, i) => { Object.assign(f, { x: -12 + i * 2, z: 79, act: 'chase', t: 0 }); f.hx = -10; f.hz = 79; V.field.sense.hit(f, { x: -10, y: 0, z: 72 }); }); mana = 100; const plan = loadout[0]; let hits = 0, shots = 0, t = 0, next = 0, hold = -1;
      for (; t < 40 && fs.some(f => !f.dead); t += 1 / 60) { __stand(-10, 72); if (V.field.hp < V.field.maxHp() - .5) hits++; V.field.hp = V.field.maxHp(); const live = fs.filter(f => !f.dead).sort((a, b) => Math.hypot(a.x + 10, a.z - 72) - Math.hypot(b.x + 10, b.z - 72));
        loadout[0] = plan; /* 처치하면 칸을 다시 채우므로 매번 시험할 마법으로 둔다 */ if (live.length && t >= next && mana >= plan.mana) { __face(live[0]); __shoot(0.12, () => { __face(live[0]); }); shots++; next = t + 4.6; } __frame(); }
      return { 조합: n, 마력: plan.mana, '걸린 초': +t.toFixed(1), '남은 적': fs.filter(f => !f.dead).length, 맞은횟수: hits, 쏜수: shots, '마지막 마력': Math.round(mana) };
    }, [n, pr, form, a, h])));
  });
  await part('ice', false, async p => { // 물로 적신 뿔멧이 돌기둥에 박아 비틀거릴 때 얼음을 맞힌다. 상태는 직접 넣지 않는다
    log(JSON.stringify(await p.evaluate(() => {
      const f = run.foes.find(f => f.kind === 'horn' && !f.dead); for (const o of run.foes) if (o !== f) { o.x = 75; o.z = -75; } const W = WorkshopRules; f.hp = f.max = 1e5; const out = []; __stand(-10, 72); Object.assign(f, { x: -10, z: 80, act: 'chase', t: 0, hx: -10, hz: 80 }); V.field.sense.hit(f, { x: -10, y: 0, z: 72 }); __face(f); mana = 100;
      let tries = 0, got = null; for (let t = 0; t < 60 && !got; t += 1 / 60) { __stand(-10, 72); V.field.hp = 100; if (f.act === 'chase' && !V.rain.casting && !V.rain.pillars.some(q => Math.hypot(q.x + 10, q.z - 75) < 2)) { mana = 100; player.yaw = Math.PI; __T.aim(-10, 0, 75); if (V.castFromBook('stone', 12)) tries++; } __frame(); if (f.act === 'stun') got = +t.toFixed(1); }
      if (!got) return { 박음: '못 만듦', 기둥: tries, 상태: f.act, 자리: [f.x, f.z].map(Math.round) };
      const fire = pr => { const pl = { ...W.compile(W.recipe(pr, 'erupt')), id: 900 }; castCraft(pl, 1, new THREE.Vector3(-10, 2, 72), new THREE.Vector3(0, 0, 1), new THREE.Vector3(f.x, 0, f.z), true); }; fire('water'); let t1 = 0; while (!(f.wet > 0) && t1 < 1.5) { __frame(); t1 += 1 / 60; } const wet = f.wet, act = f.act; fire('ice'); let t2 = 0, fr = 0; while (!(f.thaw > 0) && t2 < 1.5) { __frame(); t2 += 1 / 60; fr = Math.max(fr, f.frozen || 0); }
      return { '박은 때': got, '물 맞은 뒤 상태': act, 젖음: +wet.toFixed(1), '얼음 맞은 뒤 상태': f.act, 언초: fr, '다시 얼 때까지': +(f.thaw || 0).toFixed(1), '남은 젖음': f.wet };
    })));
  });
});
