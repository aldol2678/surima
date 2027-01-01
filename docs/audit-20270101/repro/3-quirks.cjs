/* 마법책 주문의 이상 동작 재현. 고정 시계, 9서클 체험 상태(prepareCircle), 게임 코드의 시전 함수를 그대로 부른다.
   export NODE_PATH="$(npm root -g)"; node docs/audit-20270101/repro/3-quirks.cjs [miss|move|cloud|double|reset|item]  (생략하면 모두) */
const A = require('../harness.cjs'), only = process.argv[2];
A.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => __T.prepareCircle(9)); await A.enterField(p, 13);
  await p.evaluate(() => {
    JourneyRules.skip(Journey.save()); __T.frames(6);
    const V = FieldView, rules = GrowthRules.create(Growth.data, Growth.eq.data), eq = Growth.eq, field = V.field;
    const must = e => { if (e) throw Error(e); };
    // 규칙만으로 그 주문을 1번 칸에 든 9서클 캐릭터를 만들고 들판 (-10, 72)에 세운다
    window.__ready = (id, o = {}) => {
      const s = Growth.data.spells.find(s => s.id === id), g = rules.fresh(); g.xp10 = 160000;
      const job = s.class && s.class !== 'origin' ? s.class : null;
      for (let c = 2; c <= 9; c++) { must(rules.apply(g, 'promote')); if (c === 3 && s.class !== 'origin') { must(rules.apply(g, 'job', job || 'gravity-mage')); rules.apply(g, 'event', { type: 'castClass' }); } }
      if (s.branch && g.branch !== s.branch) must(rules.apply(g, 'job', s.branch));
      if (s.circle === 9) must(rules.apply(g, 'master'));
      if (s.access === 'mentor') must(rules.apply(g, 'learn', id));
      if (s.access === 'item') { eq.sample(g); const k = Object.keys(eq.goals).find(k => [eq.goals[k].first, eq.goals[k].second].includes(id));
        for (const q of ['equip', 'awake']) must(eq.trade(g, 45, q, { id: k })); rules.refresh(g); eq.progress(g, k, eq.goals[k].target); rules.refresh(g); }
      must(rules.apply(g, 'slot', { slot: 0, id }));
      shopSave().growth = g; field.inVillage = true; Growth.tick(1000); syncLoadout(); field.inVillage = false;
      __T.frames(60); mana = 100; craftRest = 0; run.zones.length = 0; field.shots.length = 0;
      player.pos.set(-10, V.low(-10, 72) + 1.7, 72); player.vel.set(0, 0, 0); pickCraft(0);
      for (const f of run.foes) { f.blind = f.daze = f.wet = f.burn = f.chill = f.frozen = f.root = f.exposed = 0; }
      return s;
    };
    window.__put = (kind, d, free) => { const f = run.foes.find(f => f.kind === kind && !f.dead); f.was ??= f.max; f.hp = f.max = 1e6; f.x = -10; f.z = 72 + d; f.y = V.low(f.x, f.z); f.vx = f.vz = f.kx = f.ky = f.kz = 0; f.act = 'chase'; f.t = f.stun = 0; f.free = free; return f; };
    window.__aim = f => { if (f) __T.aim(f.x, f.y + (f.kind === 'giant' ? 2 : .7), f.z); else __T.aim(-10, V.low(-10, 80), 80); __T.look(); };
  });
  const part = async (name, f) => { if (!only || only === name) { log('\n[' + name + ']'); await f(); } };

  await part('miss', async () => { // 적에게 효과가 들어갔거나 나를 회복했는데도 '빗나감'이 뜬다
    for (const id of ['s145', 's156', 's056', 's010', 's154', 's017', 's089', 's053']) log(JSON.stringify(await p.evaluate(id => {
      const V = FieldView, field = V.field, s = __ready(id), f = __put('horn', 8); __aim(f); field.hp = 30;
            const miss = field.stats.miss || 0; castSlot(1); let at = 0, text = '', st = {}, heal = 0;
      for (let t = 0; t < 9; t += 1 / 30) { const h = field.hp; __frame(1000 / 30); heal = Math.max(heal, field.hp - h); const e = [...document.querySelectorAll('.miss')].find(e => e.textContent === '빗나감'); if (e && !at) { at = +t.toFixed(2); text = e.textContent; }
        for (const k of ['blind', 'daze', 'root']) st[k] = Math.max(st[k] || 0, +(f[k] || 0).toFixed(2)); f.x = -10; f.z = 80; f.kx = f.ky = f.kz = 0; f.act = 'chase'; }
      return { id, 이름: s.name, 표시피해: s.damage, 실제피해: +(1e6 - f.hp).toFixed(1), 상태: st, 회복: +heal.toFixed(1), 글: text, 뜬때: at, 빗나감수: (field.stats.miss || 0) - miss };
    }, id)));
  });

  await part('move', async () => { // 묶지 않은 뿔멧과 제 자리에서 깬 이끼거인에게 쏜다. 체력만 100만으로 두고 누적 950(이끼거인의 체력)에 닿은 때를 잰다
    for (const [kind, ids] of [['horn', ['s149', 's018', 's153', 's158']], ['giant', ['s001', 's089', 's149', 's138', 's018', 's119', 's147', 's152', 's153', 's158', 's155', 's151']]]) for (const id of ids) log(JSON.stringify(await p.evaluate(({ id, kind }) => {
      const V = FieldView, field = V.field, s = __ready(id); let f;
      if (kind === 'giant') { f = run.foes.find(f => f.kind === 'giant'); f.hp = f.max = 1e6; window.__den ??= [f.x, f.z]; [f.x, f.z] = window.__den; f.kx = f.kz = 0; f.act = 'chase'; f.t = f.stun = 0; const P = player.pos; P.set(f.x, V.low(f.x, f.z - 9) + 1.7, f.z - 9); } else f = __put(kind, 9);
      for (const o of run.foes) if (o !== f && o.kind !== 'giant') { o.x = 75; o.z = -75; }
      __aim(f); const hp = f.hp, m = mana; let low = hp, beat = 0; castSlot(1); const spent = m - mana;
      for (let t = 0; t < 9; t += 1 / 30) { __frame(1000 / 30); field.hp = field.maxHp(); field.calm = 0; if (f.hp < low) low = f.hp; if (!beat && hp - f.hp >= 950) beat = +t.toFixed(2); }
      const r = { 적: kind, id, 이름: s.name, 형태: s.form, 마력: +spent.toFixed(0), 표시: s.damage, 실제: +(hp - low).toFixed(1), '950에 닿은 때': beat || '-', 끝행동: f.act, 끝거리: +Math.hypot(f.x - player.pos.x, f.z - player.pos.z).toFixed(1) }; return r;
    }, { id, kind })));
  });

  await part('cloud', async () => { // 먹구름(대기 12초)만 되풀이해 비를 유지한다
    for (const id of ['s029', 's030']) log(JSON.stringify(await p.evaluate(id => {
      const V = FieldView, s = __ready(id); __aim(); V.rain?.clear?.(); let wet = 0, n = 0, spent = 0; const x = -10, z = 80;
      for (let t = 0; t < 60; t += 1 / 30) { mana = Math.max(mana, 60); if (craftRest <= 0 && !Growth.readyIn(loadout[0])) { const m = mana; __aim(); castSlot(1); if (mana < m) { n++; spent += m - mana; } } __frame(1000 / 30); const r = V.wet ? V.wet(x, z) : V.rain.raining ? V.rain.raining(x, z) : V.rain.wetAt(x, z); if (r) wet += 1 / 30; }
      return { id, 이름: s.name, 마력: s.mana, 대기: s.cooldownSec, '60초에 시전': n, 쓴마력: +spent.toFixed(0), '비/젖음 유지(초)': +wet.toFixed(1) };
    }, id)));
  });

  await part('double', async () => { // 들판 주문은 마법책 칸에서 충전한 뒤 외우는 시간을 또 쓴다
    await p.evaluate(() => { __ready('s030'); __T.frames(90); });
    for (const id of ['s020', 's030', 's006']) for (const c of [0, 1]) log(JSON.stringify(await p.evaluate(({ id, c }) => {
      const V = FieldView, s = __ready(id), wild = { s020: 'thunder', s030: 'rain', s006: 'push' }[id]; while (V.wildState(wild).rest > 0 || V.rain.casting) __T.frames(30); player.pos.set(-10, V.low(-10, 72) + 1.7, 72); mana = 100; for (const o of run.foes) if (o.kind !== 'giant') { o.x = 75; o.z = -75; } const f = __put('horn', 8); __aim(f); charge = 0; charging = c > 0; let hold = 0;
      const full = 1 / chargeRate(); if (c) { while (hold < full - 1e-6) { __frame(1000 / 30); hold += 1 / 30; f.x = -10; f.z = 80; f.kx = f.kz = 0; __aim(f); } } charging = false;
      __aim(f); mana = 100; const m = mana; castSlot(c); const spent = m - mana; let t = 0, hit = 0; for (; t < 4; t += 1 / 30) { __frame(1000 / 30); f.x = -10; f.z = 80; f.act = 'chase'; __aim(f); if (!hit && f.hp < 1e6) hit = t; if (!V.rain.casting && id !== 's020' && t > .1) { break; } }
      const r = { id, 이름: s.name, 표시시전: s.castSec, 누른시간: +hold.toFixed(2), '놓은 뒤 터지기까지': +(hit || t).toFixed(2), 피해: +(1e6 - f.hp).toFixed(1), 마력: +spent.toFixed(1) }; f.hp = f.max = f.was; return r;
    }, { id, c })));
  });

  await part('item', async () => { // 대상이 없을 때 각성 주문
    for (const id of ['s057', 's061', 's066']) log(JSON.stringify(await p.evaluate(id => {
      const V = FieldView, s = __ready(id); for (const f of run.foes) { f.x = 60; f.z = -60; } __aim(); const say = document.querySelector('#field-say'); if (say) say.textContent = ''; const m = mana; castSlot(1); const spent = m - mana, rest = Growth.readyIn(loadout[0]); __T.frames(20);
      return { id, 이름: s.name, 쓴마력: +spent.toFixed(1), 대기: +rest.toFixed(1), '0.7초 뒤 대기': +Growth.readyIn(loadout[0]).toFixed(1), 안내: say?.textContent };
    }, id)));
  });

  await part('reset', async () => { // 제목 화면으로 나갔다 돌아오면 180초 대기가 사라진다
    log(JSON.stringify(await p.evaluate(() => { __ready('s151'); __aim(); castSlot(1); __T.frames(30); const before = Growth.readyIn(loadout[0]); return { 전: +before.toFixed(1) }; })));
    await p.evaluate(() => leaveInvasion()); await A.enterField(p, 13);
    log(JSON.stringify(await p.evaluate(() => ({ 나갔다들어온뒤: +Growth.readyIn(loadout[0] || { skill: Growth.data.spells.find(s => s.id === 's151') }).toFixed(1) }))));
  });
  if (p.logs.length) log('콘솔: ' + p.logs.slice(0, 5).join('\n'));
});
