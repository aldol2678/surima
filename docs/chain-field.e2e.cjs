// QA_CHROMIUM=/path/to/chromium node docs/chain-field.e2e.cjs
// Disposable field profile, deterministic virtual RAF from the existing bot.
// Advance the rune layer separately when isolating it from regeneration and body shots.
'use strict';
const assert = require('node:assert/strict');
const B = require('./invasion.bot.js');

async function prepare(p) {
  p.setDefaultTimeout(90000);
  p.on('pageerror', e => console.error(e.stack));
  await p.evaluate(() => {
    canvas.requestPointerLock = () => {};
    __seed(11); __T.prepareCircle(4); enterField(); locked = !IS_TOUCH; playing = started = true;
    document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
    JourneyRules.skip(Journey.save()); __T.frames(8);
    const v = FieldView, field = v.field, w = RuneField, s = shopSave(), g = Growth.state(), eq = Growth.eq;
    const check = (ok, label) => { if (!ok) throw Error(label + ' ' + JSON.stringify(w.log.slice(-5))); };
    const ok = msg => check(!msg, msg);
    const rules = GrowthRules.create(Growth.data, eq.data);
    eq.sample(g);
    for (const action of ['equip', 'awake']) ok(eq.trade(g, Growth.level().level, action, {id:'hand-mirror'}));
    rules.refresh(g); ok(rules.apply(g, 'slot', {slot:2, id:'s067'}));
    // Same first element avoids a mark reaction killing the last-HP target before B's pulse.
    const b = CR.find(s, s.slots[1]);
    Object.assign(b, {prop:'fire', name:'검사용 굴뚝', path:'stone', end:'wood', heat:'high'});
    syncLoadout();
    for (const i of [0, 1]) ok(w.equip(i, loadout[i], [7, 0, 4]));
    const cfg = { ...ChainRules.defaults(), chain:true, b:{slot:1, aim:'point', when:'HIT', land:'', delay:12} };
    ok(w.apply(cfg));
    const f = run.foes.find(f => f.kind === 'fox');
    for (const other of run.foes) if (other !== f) v.dropFoe(other.id);
    run.foes = [f];
    function place() {
      clearSpells();
      const x = -10, z = 72;
      player.pos.set(x, v.low(x,z) + 1.7, z); player.vel.set(0,0,0);
      field.inVillage = false; field.calm = 0; v.camera(0);
      Object.assign(f, { x, z:z+6, y:v.low(x,z+6), hp:130, max:130, act:'chase', burn:0, wet:0, root:0 });
      __T.aim(f.x, f.y + .7, f.z); __T.look(); mana = 100;
    }
    function shoot(i, c = 1) { pickCraft(i); craftRest = 0; castSlot(c); }
    function ticks(n) { for (let i = 0; i < n; i++) w.step(1/60); }
    function pending(n = 1) {
      place(); shoot(0); ticks(n);
      check(w.pending?.due === 12 && w.tick === n, '후속 예약');
    }
    const count = t => w.log.filter(e => e.type === t).length;
    window.qa = { v, field, w, s, g, f, b, cfg, place, shoot, ticks, pending, ok, check, count };
  });
}

async function fieldCases(p) {
  console.log(JSON.stringify(await p.evaluate(() => {
    const { v, field, w, s, b, cfg, ok, check } = qa;
    const key = ChainRules.key;
    const mismatches = [];
    function mismatch(change) {
      const current = localStorage.getItem(key);
      change();
      const info = w.links();
      check(!info.config.chain && !!info.reason && current === localStorage.getItem(key), '장착 변경');
      mismatches.push(info.reason);
    }
    const swap = () => { [s.slots[0], s.slots[1]] = [s.slots[1], s.slots[0]]; syncLoadout(); };
    mismatch(swap); swap();
    check(!w.links().config.chain, '재장착으로 자동 복원');
    ok(w.apply(cfg));
    mismatch(() => { b.heat = 'low'; syncLoadout(); });
    b.heat = 'high'; syncLoadout(); ok(w.apply(cfg));
    mismatch(() => ok(w.equip(1, loadout[1], [1, 0, 4])));
    ok(w.equip(1, loadout[1], [7, 0, 4])); ok(w.apply(cfg));
    const previous = localStorage.getItem(key);
    field.inVillage = false;
    const away = w.apply(ChainRules.defaults());
    check(!!away && localStorage.getItem(key) === previous, '마을 밖 저장');
    field.inVillage = true;
    const errors = [];
    for (const mode of ['quota', 'readback']) {
      const proto = Storage.prototype, get = proto.getItem, set = proto.setItem;
      let written = false;
      proto.setItem = function(k, value) {
        if (k === key && mode === 'quota') throw Error('quota');
        written = true;
        return set.call(this, k, value);
      };
      proto.getItem = function(k) {
        return k === key && written && mode === 'readback' ? 'mismatch' : get.call(this, k);
      };
      try { errors.push(w.apply(ChainRules.defaults())); }
      finally { proto.setItem = set; proto.getItem = get; }
      check(errors.at(-1).includes('다시') && w.links().config.chain &&
        previous === localStorage.getItem(key), mode + ' 오류 후 원본 복구');
    }
    ok(w.apply(cfg));
    return { A07:away, E06:mismatches, E08:errors, restored:w.links().config.chain, village:v.atHome() };
  })));

  console.log(JSON.stringify(await p.evaluate(() => {
    const { field, w, f, cfg, ok, check, place, shoot, ticks, count } = qa;
    // A's rune never opens at 50% charge. Produce three different non-rune hits
    // during the same active HIT window, including a live hand mirror deflection.
    ok(w.equip(0, loadout[0], [7, 6, 4])); ok(w.apply(cfg));
    place(); shoot(2); shoot(0, .5);
    const start = f.hp;
    check(field.io.gearBlock({ kind:'spore', owner:f, r:.4, damage:10, y:player.pos.y }, -10, 74), '반사');
    const reflected = f.hp;
    for (let n = 0; n < 25; n++) { stepCrafts(1/60); ticks(1); }
    const body = f.hp;
    f.burn = 1; f.tick = .5; field.mind(f, 1/60);
    const burned = f.hp;
    ticks(225);
    check(start > reflected && reflected > body && body > burned, '세 피해 경로');
    check(!count('pulse') && !count('reserve') && !count('auto') && !w.pending, '룬 외 적중 제외');
    field.inVillage = true;
    ok(w.equip(0, loadout[0], [7, 0, 4])); ok(w.apply(cfg));
    return { A13:{ start, reflected, body, burned, reserve:count('reserve'), hit:count('pulse') } };
  })));

  console.log(JSON.stringify(await p.evaluate(() => {
    const { w, cfg, pending, shoot, ticks, check, count, field, ok, v, s } = qa;
    const manual = [];
    for (const success of [true, false]) {
      pending(12);
      const before = mana;
      if (!success) mana = 0;
      shoot(3);
      check(!!w.pending !== success, '수동 입력 우선순위');
      if (!success) mana = before;
      ticks(19);
      const due = success ? loadout[3].mana : ChainRules.fee(loadout[1].mana);
      check(before - mana === due && count('auto') === +!success, '중복 마력');
      manual.push({ success, before, mana, auto:count('auto'), stopped:count('stop') });
    }
    pending(); v.goHome(); ticks(20);
    check(!w.pending && !count('auto'), '귀환 후 발사');
    pending();
    const restored = [...s.slots];
    [s.slots[0], s.slots[1]] = [s.slots[1], s.slots[0]]; syncLoadout(); ticks(16);
    const changed = w.links().reason;
    check(!w.pending && !count('auto') && !!changed, '교체 후 발사');
    s.slots = restored; field.inVillage = true; syncLoadout(); ok(w.apply(cfg));
    pending(); field.hurtRest = field.safe = 0; field.hurt(10000, 'fox');
    check(field.phase === 'down', '사망');
    ticks(3); const down = field.phase;
    field.phase = 'play'; field.hp = field.maxHp(); ticks(18);
    check(!w.pending && !count('auto'), '부활 후 발사');
    pending();
    playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden');
    window.atPause = { tick:w.tick, left:w.pending.due - w.tick, mana };
    return { B14_B15:manual, B22:{home:true, changed, down}, B21:atPause };
  })));

  const mark = Date.now();
  await p.waitForTimeout(10030);
  const waited = Date.now() - mark;
  console.log(JSON.stringify(await p.evaluate(waited => {
    const { w, ticks, check, count } = qa;
    __frame(waited);
    const after = { tick:w.tick, left:w.pending?.due - w.tick, mana };
    check(JSON.stringify(after) === JSON.stringify(atPause), '정지 시간 누수');
    playing = true; document.body.classList.add('playing'); pauseOverlay.classList.add('hidden');
    ticks(after.left); check(!count('auto'), '조기 발사');
    ticks(20); check(count('auto') === 1, '복귀 후 예약');
    return { B21:{ waited, after, auto:count('auto'), fireAt:w.log.find(e => e.type === 'auto').tick } };
  }, waited)));

  console.log(JSON.stringify(await p.evaluate(() => {
    const { w, g, field, f, pending, ticks, count, check, v, ok } = qa;
    pending(12);
    check(g.awake === 'hand-mirror' && loadout[1].secret === 'chimney', '비법과 장비');
    const calls = [];
    const watch = (o, k) => {
      const fn = o[k];
      o[k] = function(...args) { calls.push(k); return fn.apply(this, args); };
    };
    for (const k of ['proc','onCast','loot','killReward']) watch(Growth, k);
    watch(field.io, 'drop'); watch(v, 'cast');
    const seen = [];
    const orig = v.watch;
    v.watch = function(cast, ...args) {
      if (cast.autoRune) seen.push({ struct:cast.struct, secret:cast.plan.secret, body:cast.body });
      return orig.call(this, cast, ...args);
    };
    const state = () => ({rest:craftRest, crafts:crafts.length, structures:pieces.map(p => p.state).join(),
      gains:JSON.stringify(field.gains), cooldown:JSON.stringify(g.cooldown)});
    const old = state(), start = mana, kills = run.stats.kills;
    run.events.length = 0; f.hp = 1;
    ticks(1);
    check(count('auto') === 1 && start - mana === ChainRules.fee(loadout[1].mana), '후속 마력');
    check(seen.length === 1 && seen[0].struct === 0 && !calls.length &&
      JSON.stringify(old) === JSON.stringify(state()), '장비·비법·구조·후딜');
    const died = run.events.filter(e => e.type === 'die');
    check(died.length === 1 && died[0].foe === f && f.dead, '후속 처치');
    for (const event of run.events.splice(0)) v.event(event);
    ticks(120);
    const num = name => calls.filter(k => k === name).length;
    check(num('drop') === 1 && num('killReward') === 1 && num('loot') === 1 && !num('proc') &&
      run.stats.kills - kills === 1 && !run.events.some(e => e.type === 'die'), '보상 경로');
    const result = { B10:{ seen, equipped:g.awake, rest:old.rest, paid:start - w.log.find(e => e.type === 'cast' && e.token.node === 'B').mana },
      B11:{ kills:run.stats.kills - kills, deaths:died.length, calls:[...calls], hit:w.log.filter(e => e.type === 'pulse' && e.token.node === 'B' && e.before > e.after) } };
    // Start another run using OPEN so no live foe is required.
    field.inVillage = true; ok(w.apply({...qa.cfg, b:{...qa.cfg.b, when:'OPEN'}}));
    qa.place(); qa.shoot(0); ticks(1); check(w.pending?.aim, '새 모험 준비');
    ok(w.newAdventure()); ticks(30);
    check(!w.pending && !count('auto') && !w.links().config.chain, '새 모험 예약');
    result.B22 = { newAdventure:w.links().config.chain, pending:w.pending };
    return result;
  })));
}

async function brokenStorage(p) {
  const original = await p.evaluate(() => {
    FieldView.field.inVillage = true;
    const issue = RuneField.apply(qa.cfg);
    if (issue) throw Error(issue);
    saveShop();
    return localStorage.getItem(ChainRules.key);
  });
  for (const [label, raw] of [
    ['JSON', '{'],
    ['version', JSON.stringify({...JSON.parse(original), v:2})],
    ['slot', original.replace('"slot":1', '"slot":99')],
  ]) {
    await p.evaluate(raw => localStorage.setItem(ChainRules.key, raw), raw);
    await p.reload();
    await B.wait(p, () => typeof physReady !== 'undefined' && physReady);
    const data = await p.evaluate(raw => {
      canvas.requestPointerLock = () => {};
      enterField(); locked = !IS_TOUCH; playing = started = true;
      for (let i = 0; i < 6; i++) __frame();
      const { config, reason } = RuneField.links();
      return { enabled:config.chain || config.terrain, reason, kept:localStorage.getItem(ChainRules.key) === raw,
        active:FieldView.on, slots:loadout.filter(q => !!q?.runes).length };
    }, raw);
    console.log(JSON.stringify({E07:label, ...data}));
    assert(!data.enabled && data.reason && data.kept && data.active && data.slots === 2);
  }
}

async function main() {
  const browser = await B.launch(process.env.QA_CHROMIUM), srv = await B.serve({fieldOnly:true});
  try {
    for (const touch of [false, true]) {
      console.log(touch ? 'Touch 390×844' : 'PC 1280×720');
      const vp = touch ? { width:390, height:844 } : { width:1280, height:720 };
      const p = await B.open(browser, srv.url, {fieldOnly:true, vp, touch});
      await prepare(p);
      await fieldCases(p);
      await brokenStorage(p);
      assert.deepEqual(p.logs.filter(x => x.startsWith('pageerror')), []);
      await p.context().close();
    }
    // Practice is available only in the existing optional modes build.
    const modes = await B.serve();
    try {
      const p = await B.open(browser, modes.url, {touch:true});
      await prepare(p);
      const data = await p.evaluate(() => {
        const { w, pending, v, field, ticks, check, count } = qa;
        pending();
        field.inVillage = true;
        check(v.practice('isle-002', true), '모의전 진입');
        ticks(30);
        const result = { loan:field.practice.loan, pending:w.pending, auto:count('auto') };
        v.goHome(); ticks(30);
        check(!w.pending && !count('auto'), '모의전 복귀');
        return result;
      });
      console.log(JSON.stringify({B22_practice:data}));
      assert(data.loan && !data.pending && data.auto === 0);
      assert.deepEqual(p.logs.filter(x => x.startsWith('pageerror')), []);
    } finally { modes.close(); }
    console.log('PASS A07 A13 B10 B11 B14 B15 B21 B22 E06 E07 E08');
  } finally { await browser.close(); srv.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
