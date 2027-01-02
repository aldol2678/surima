/* 마법책 주문을 고정 시계로 하나씩 실제로 쏘고(castSlot) 표시값과 실제를 나란히 남긴다.
   export NODE_PATH="$(npm root -g)"; node docs/audit-20270101/repro/3-sweep.cjs <장면> <첫 번호> <끝 번호> [결과.json]
   장면: horns(8 m 앞에 묶어 둔 뿔멧 셋, 체력만 100만) · giant(10 m 앞에 묶어 둔 이끼거인) · empty(적 없이 땅) · near(1.3 m 앞 뿔멧) */
const fs = require('node:fs'), A = require('../harness.cjs');
const [scene = 'horns', a = '1', b = '40', out] = process.argv.slice(2);
A.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => __T.prepareCircle(9));
  await A.enterField(p, 13);
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); __T.frames(6); });
  const rows = [];
  for (let n = +a; n <= +b; n++) {
    const id = 's' + String(n).padStart(3, '0');
    if (id === 's036') continue; // 가르기는 선을 긋는 방식이라 따로 본다
    rows.push(await p.evaluate(({ id, scene }) => {
      const V = FieldView, field = V.field, P = player.pos, rules = GrowthRules.create(Growth.data, Growth.eq.data), eq = Growth.eq;
      const s = Growth.data.spells.find(s => s.id === id), must = e => { if (e) throw Error(id + ' ' + e); };
      // 정식 규칙만으로 그 주문을 쓸 수 있는 9서클 캐릭터를 만든다
      const g = rules.fresh(); g.xp10 = 160000; const job = s.class && s.class !== 'origin' ? s.class : null;
      for (let c = 2; c <= 9; c++) { must(rules.apply(g, 'promote')); if (c === 3 && s.class !== 'origin') { must(rules.apply(g, 'job', job || 'gravity-mage')); rules.apply(g, 'event', { type: 'castClass' }); } }
      if (s.branch && g.branch !== s.branch) must(rules.apply(g, 'job', s.branch));
      if (s.circle === 9) must(rules.apply(g, 'master'));
      if (s.access === 'mentor') must(rules.apply(g, 'learn', id));
      if (s.access === 'item') { eq.sample(g); const k = Object.keys(eq.goals).find(k => [eq.goals[k].first, eq.goals[k].second].includes(id));
        for (const q of ['equip', 'awake']) must(eq.trade(g, 45, q, { id: k })); rules.refresh(g); eq.progress(g, k, eq.goals[k].target); rules.refresh(g); }
      must(rules.apply(g, 'slot', { slot: 0, id }));
      shopSave().growth = g; field.inVillage = true; Growth.tick(1000); syncLoadout();
      field.inVillage = false; field.calm = 0; field.shots.length = 0; run.zones.length = 0;
      const x = -10, z = 72; P.set(x, V.low(x, z) + 1.7, z); player.vel.set(0, 0, 0);
      const kind = scene === 'giant' ? 'giant' : 'horn', want = scene === 'empty' ? 0 : scene === 'horns' ? 3 : 1;
      const mine = run.foes.filter(f => f.kind === kind && !f.dead).slice(0, want), at = scene === 'near' ? [[0, 1.3]] : scene === 'giant' ? [[0, 10]] : [[0, 8], [1.6, 8], [-1.2, 9.4]];
      const pin = (f, i) => { f.x = x + at[i][0]; f.z = z + at[i][1]; f.y = V.low(f.x, f.z); f.vx = f.vz = f.kx = f.ky = f.kz = 0; };
      for (const f of run.foes) { f.blind = f.daze = f.wet = f.burn = f.chill = f.frozen = f.thaw = f.root = f.exposed = 0; f.hold = false; }
      mine.forEach((f, i) => { pin(f, i); f.was ??= f.max; f.max = f.hp = 1e6; f.act = 'chase'; f.t = 0; f.stun = 0; });
      if (mine.length) __T.aim(mine[0].x, mine[0].y + (kind === 'giant' ? 2 : .7), mine[0].z); else __T.aim(x, V.low(x, z + 8), z + 8);
      __T.look(); pickCraft(0);
      const plan = loadout[0], info = Growth.spellInfo(s), r = { id, name: s.name, c: s.circle, form: s.form, access: s.access, tag: info.effect, data: s.damage, mana: info.mana, cast: info.cast, rest: info.rest };
      if (!plan || plan.skill?.id !== id) { r.error = '장착 안 됨'; return r; }
      r.chargeSec = +(1 / (() => { craftRest = 0; return chargeRate(); })()).toFixed(2);
      for (let i = 0; i < 240 && (V.rain?.casting || false); i++) __frame(33);
      mana = 100; craftRest = 0; const miss = field.stats.miss || 0; field.hp = 40; field.dodgeRest = 3;
      let burn = 0; const wound = run.wound; run.wound = (f, d, c, ...o) => { if (c === 'burn' && mine.includes(f)) burn += d; return wound(f, d, c, ...o); };
      castSlot(1); if (info.rest) castSlot(1); // 재사용 시간이 있으면 두 번째는 막혀야 한다
      r.spent = +(100 - mana).toFixed(2); r.ready = +Growth.readyIn(plan).toFixed(2);
      const st = {}, top = (k, v) => { if (v > (st[k] || 0)) st[k] = +v.toFixed(2); }; let hp = field.hp, heal = 0, z0 = 0, last = 0, t = 0, kick = [0, 0], first = 1e6, firstT = 0;
      const sec = s.id === 's148' ? 9 : 10;
      for (; t < sec; t += 1 / 30) {
        mine.forEach((f, i) => { f.act = f.act === 'stun' ? f.act : 'chase'; }); __T.look(); __frame(1000 / 30);
        mine.forEach((f, i) => { for (const k of ['blind', 'daze', 'wet', 'burn', 'chill', 'frozen', 'root', 'exposed']) top(k, f[k] || 0); top('up', f.ky + 9 / 30 || 0); const d = Math.hypot(f.kx, f.kz); if (d > kick[0]) kick = [d, f.kz]; pin(f, i); });
        if (mine[0] && !firstT && mine[0].hp < 1e6) firstT = t; if (mine.some(f => f.hp < first)) { first = Math.min(...mine.map(f => f.hp)); last = t; }
        if (field.hp - hp > 1) heal += field.hp - hp; hp = field.hp = Math.min(field.hp, 60); if (run.zones.length) { z0 = Math.max(z0, run.zones.length); }
      }
      run.wound = wound;
      r.dealt = mine.map(f => +(1e6 - f.hp).toFixed(1)); r.burnPart = +burn.toFixed(1); r.hitAt = +firstT.toFixed(2); r.lastAt = +last.toFixed(2); r.status = st; r.kick = [+kick[0].toFixed(1), +kick[1].toFixed(1)]; r.heal = +heal.toFixed(1); r.zones = z0; r.dodge = +field.dodgeRest.toFixed(2); r.miss = (field.stats.miss || 0) - miss;
      mine.forEach(f => { f.hp = f.max = f.was; }); r.say = document.querySelector('#field-say')?.textContent || ''; return r;
    }, { id, scene }));
  }
  if (out) fs.writeFileSync(out, JSON.stringify(rows));
  for (const r of rows) log([r.id, r.name, r.c, r.form, '표시 ' + r.data + '/마력 ' + r.mana + '/' + r.cast + '초/' + r.rest + '초', r.error || '실제 피해 ' + r.dealt + ' 화상 ' + r.burnPart + ' 마력 ' + r.spent + ' 충전 ' + r.chargeSec + ' 대기 ' + r.ready, JSON.stringify(r.status), 'kick ' + r.kick, '회복 ' + r.heal, '지대 ' + r.zones, '빗나감 ' + r.miss].join(' | '));
  if (p.logs.length) log('콘솔: ' + p.logs.slice(0, 5).join('\n'));
});
