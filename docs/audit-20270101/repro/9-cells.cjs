'use strict';
/* 남은 칸: 유성 × 마탑의 그림, 마을의 분화구, 날씨 × 마탑·귀환·하루, 장비 바꾸기 × 체력·마력, 체험 × 의뢰·우두머리, 처음 화면 × 우두머리 재료, 빗자루 × 시전·창, 공방 × 떠 있는 유성 (고정 시계)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/9-cells.cjs */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); });
  await H.enterField(p);
  await p.evaluate(() => {
    const F = FieldRules, V = FieldView, T = window.Q = { out: [] };
    T.say = (...a) => T.out.push(a.join(' ')); T.at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
    T.sec = (s, tough) => { for (let k = 0; k < s * 20; k++) { if (tough) V.field.hp = Math.max(V.field.hp, 500); __frame(50); } };
    T.act = (page, ...a) => { Growth.open(page); const e = Growth.act(...a); Growth.close(); playing = locked = true; return e || '됨'; };
    T.face = (x, z, pitch = -.05) => { player.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); player.pitch = pitch; };
    T.star = g => { g.job = 'gravity-mage'; g.branch = Growth.data.spells.find(s => s.id === 's148').branch; if (!g.learned.includes('s148')) g.learned.push('s148'); };
    T.cast = slot => { pickCraft(slot); mana = 999; craftRest = 0; release(1); };
    T.mats = () => { const m = shopSave().mats; return Object.keys(m).filter(k => m[k]).map(k => k + m[k]).join(' ') || '없음'; };
  });
  const part = async (name, fn) => { await p.evaluate(fn).catch(e => p.evaluate(m => Q.say('중단: ' + m), e.message.slice(0, 200))); log('[' + name + ']\n' + (await p.evaluate(() => Q.out.splice(0))).map(l => '  ' + l).join('\n')); };
  await part('체험 × 의뢰·우두머리', () => {
    const { say, at, sec, act, mats } = Q, V = FieldView, fd = V.field; Q.draw = renderer.render; renderer.render = () => {}; sec(.5); const S = Journey.save(), q = JourneyRules, D = Object.keys(S.quests);
    say('1서클 경험', Growth.state().xp10, '재료', mats(), '체험', act('growth', 'preview', 9)); S.quests['q.hunt.fox'] = { state: 'on', got: [0], made: [] };
    let n = 0; for (const k of fd.packs) for (const f of k.foes) if (f.kind === 'fox' && !f.dead && n < 3) { at(f.x, f.z - 30); sec(.1, 1); run.wound(f, 9999, 'craft', 0, 0, 0); n++; }
    const b = fd.boss; at(b.hx, b.hz - 14); fd.sense.hit(b, { x: b.hx, z: b.hz - 14 }); sec(12, 1); run.wound(b, 99999, 'craft', 0, 0, 0); sec(7, 1); const left = fd.drops.length; at(0, 20); sec(.5); say('거인을 이긴 뒤 주운 것 말고 땅에 남은 재료', left, '· 체험 종료', act('growth', 'restore')); const m0 = mats(); sec(47); say('47초 뒤 내 재료', m0, '→', mats());
    say('거인 이긴 수', S.foes.giant, '골짜기 길 열림', FieldRules.world.open, '의뢰', JSON.stringify(S.quests['q.hunt.fox']), '경험', Growth.state().xp10, '골드', Growth.state().gold, '보스 선택권', Growth.state().pending.length);
  });
  await part('장비 × 체력·마력', () => {
    const { say, at, sec, act } = Q, V = FieldView, fd = V.field; __T.prepareCircle(9); Q.star(shopSave().growth); syncLoadout(); V.refreshStats(); at(0, 20); sec(.2); act('growth', 'preview', 9); // 장비 33종은 체험에서 받는다. 갈아입는 길은 본 캐릭터와 같다
    const e = () => Object.values(Growth.state().equipped), robes = Growth.eq.data.items.filter(i => Growth.state().gear[i.id] !== undefined); say('가진 장비', robes.length); fd.hp = 40; mana = 20; const hp0 = fd.hp, m0 = mana; let hi = [hp0, m0], range = [fd.maxHp(), fd.maxHp(), V.maxMana(), V.maxMana()];
    for (let r = 0; r < 2; r++) for (const i of robes) { Q.act('gear', 'equip', { id: i.id }); hi = [Math.max(hi[0], fd.hp), Math.max(hi[1], mana)]; range = [Math.min(range[0], fd.maxHp()), Math.max(range[1], fd.maxHp()), Math.min(range[2], V.maxMana()), Math.max(range[3], V.maxMana())]; if (fd.hp > fd.maxHp() || mana > V.maxMana()) say('최대보다 많음', i.id, fd.hp, fd.maxHp(), mana, V.maxMana()); }
    act('growth', 'restore'); say('장비', robes.length * 2, '번 갈아입음 · 체력', hp0, '가장 높던 값', hi[0].toFixed(1), '마력', m0, '→', hi[1].toFixed(1), '· 최대 체력 범위', range.slice(0, 2).join('~'), '최대 마력 범위', range.slice(2).join('~'));
  });
  // 유성 그림은 따로 준비된다(셰이더 엮기). 준비를 기다린 뒤 쏜다
  await p.evaluate(() => { renderer.render = Q.draw; Q.act('growth', 'slot', { slot: 0, id: 's148' }); ArcCast.prepare(true); });
  for (let i = 0; i < 60 && !await p.evaluate(() => { __frame(50); return ArcCast.ready; }); i++) await H.sleep(300);
  await part('유성 × 마탑, 마을의 분화구', () => {
    const { say, at, sec, act, face, cast } = Q, V = FieldView; for (let i = 0; i < 4; i++) act('growth', 'slot', { slot: i, id: ['s148', 's121', 's124', 's122'][i] }); say('장착', loadout.map(x => x?.id).join());
    const A = ArcCast; say('유성 그림 준비', A.ready); at(2, -40); sec(.3); face(2, 10); V.camera(0); sec(.2); const s = V.spot({ form: 'erupt' }); cast(0); sec(1); say('마을 안에 쏨', s.x.toFixed(0), s.z.toFixed(0), '그림', A?.stats?.().live);
    player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !V.inTower(); i++) __frame(50); keys.KeyW = false; sec(.3); say('마탑', V.inTower(), '그림', A?.stats?.().live, '떠 있는 유성', crafts.length); V.leaveTower(); sec(.2); say('나온 뒤 그림', A?.stats?.().live, '떠 있는 유성', crafts.length); sec(4); say('4초 뒤 유성', crafts.length, '그림', A.stats().live); renderer.render = () => {};
    let low = 0, lx; for (let x = -50; x <= 50; x += 1) for (let z = -50; z <= 50; z += 1) if (Math.hypot(x, z) < 50) { const y = V.low(x, z); if (y < low) { low = y; lx = [x, z]; } } say('마을 안 가장 낮은 땅', low.toFixed(2), String(lx), '가장 깊은 땅', V.earth.deep);
  });
  await part('날씨 × 마탑·귀환', () => {
    const { say, at, sec, cast } = Q, V = FieldView; Growth.exit && 0; at(0, 75); sec(2, 1); cast(2); sec(1, 1); say('한파 시전 대기', Growth.readyIn(loadout[2]).toFixed(1)); sec(6, 1); say('7초 뒤 날씨', V.air.now, V.air.day); V.goHome(); sec(1); say('귀환', V.air.now, V.air.day, '대기', Growth.readyIn(loadout[2]).toFixed(1));
    player.pos.set(2, player.pos.y, -45.5); player.yaw = 0; keys.KeyW = true; for (let i = 0; i < 60 && !V.inTower(); i++) __frame(50); keys.KeyW = false; const r0 = Growth.readyIn(loadout[2]).toFixed(1); sec(20); say('마탑에서 20초', V.inTower(), '대기', r0, '→', Growth.readyIn(loadout[2]).toFixed(1)); V.leaveTower(); at(0, 20); sec(30); say('나와서 30초', V.air.now); sec(12); say('42초', V.air.now);
  });
  await part('빗자루 × 시전·창', () => {
    const { say, at, sec, cast } = Q, V = FieldView; at(0, 20); sec(1); say('타기', V.toggleBroom(), V.mounted()); cast(1); sec(.2); say('마법을 쏜 뒤 타고 있음', V.mounted(), '날씨 대기', Growth.readyIn(loadout[1]).toFixed(1)); if (!V.mounted()) V.toggleBroom(); Growth.open('gear'); say('장비창', Growth.busy, '탐', V.mounted()); Growth.close(); playing = locked = true; V.goHome(); say('귀환 뒤', V.mounted());
    openShop('field', true); say('공방', shop.open, '탐', V.mounted()); closeShop(); playing = locked = true; say('공방 닫은 뒤', V.mounted());
  });
  await part('공방 × 떠 있는 유성', () => {
    const { say, at, sec, cast, act } = Q, V = FieldView; act('growth', 'preview', 9); act('growth', 'restore'); at(0, 20); sec(.3); cast(0); sec(.5); const a = crafts.length, m = mana; openShop('field', true); closeShop(); playing = locked = true; say('유성', a, '→', crafts.length, '대기', Growth.readyIn(loadout[0]).toFixed(1));
  });
  await part('처음 화면 × 우두머리 재료', () => {
    const { say, at, sec, mats } = Q; let V = FieldView, fd = V.field; at(0, 20); let w = 0; while (!fd.boss && w < 60) { sec(1); w++; } const b = fd.boss; at(b.hx, b.hz - 16); fd.sense.hit(b, { x: b.hx, z: b.hz - 16 }); sec(12, 1); const m0 = mats(); run.wound(b, 99999, 'craft', 0, 0, 0); sec(3, 1); say('이긴 지 3초 · 장면', fd.scene?.kind, '땅에', fd.drops.map(d => d.cat).join(), '재료', m0, '→', mats()); document.getElementById('quit-btn').click(); FieldView.enter(); playing = started = locked = true; sec(50); say('나갔다 들어와 50초 뒤', mats(), '땅에', FieldView.field.drops.length);
  });
  log('오류 기록', JSON.stringify(p.logs.slice(0, 4)).slice(0, 900));
});
