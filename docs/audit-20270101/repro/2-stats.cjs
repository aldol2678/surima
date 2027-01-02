'use strict';
/* NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/2-stats.cjs
   스탯을 끝까지 올렸을 때 실제 값이 바뀌는가(고정 시계). 사거리·마력 회복과, 직업을 오갈 때 공방 칸이 어떻게 되는지 잰다. */
require('../harness.cjs').run(async ({ open, log }) => {
  const H = require('../harness.cjs'), p = await open({ clock: 'fake' });
  await p.evaluate(() => __T.prepareCircle(9)); await H.enterField(p);
  const out = await p.evaluate(() => {
    const R = GrowthRules.create(Growth.data, Growth.eq.data), F = FieldView.field, rows = [];
    JourneyRules.skip(Journey.save());
    const put = (...keys) => { const g = structuredClone(shopSave().growth); R.apply(g, 'reset'); for (const k of keys) for (let i = 0; i < 10; i++) R.apply(g, 'stat', { key: k, delta: 1 }); shopSave().growth = g; syncLoadout(); FieldView.refreshStats(); };
    const both = (name, key, f) => { put(); const a = f(); put(key); rows.push([name, +(+a).toFixed(3), +(+f()).toFixed(3)]); };
    const out = (x = 6, z = 70) => { F.inVillage = false; player.pos.set(x, FieldView.low(x, z) + 1.7, z); player.vel.set(0, 0, 0); };
    both('체력', 'hp', () => F.maxHp()); both('마력', 'mana', () => FieldView.maxMana());
    both('충전 시간(1번 칸)', 'cast', () => loadout[0].cast); both('마력 소모(1번 칸)', 'cost', () => loadout[0].mana); both('블링크 소모', 'cost', () => FieldView.blinkCost());
    both('전투 중 회복/초', 'regen', () => { F.inVillage = false; F.calm = 0; return F.manaRate(); });
    both('싸움이 끝난 뒤 회복/초', 'regen', () => { F.inVillage = false; F.calm = 3; return F.manaRate(); });
    both('블링크 대기', 'haste', () => { out(); F.dodgeRest = 0; F.phase = 'play'; F.safe = 0; F.dodge(0, 1, true, (x, z) => ({ x: player.pos.x + x, z: player.pos.z + z, d: 1 })); const r = F.dodgeRest; F.dodgeRest = F.safe = 0; return r; });
    // 사거리: 같은 자리에서 먼 땅을 겨눈다
    const far = f => { out(); __T.aim(player.pos.x + 60, FieldView.low(player.pos.x, player.pos.z), player.pos.z + 60); __T.look(); return f(); };
    const dist = s => Math.hypot(s.x - player.pos.x, s.z - player.pos.z);
    both('솟음·벽·지면 마법 거리', 'reach', () => far(() => dist(FieldView.spot({ form: 'erupt' }))));
    for (const spell of ['rain', 'thunder', 'stone']) both('거리 ' + { rain: '소나기', thunder: '낙뢰', stone: '돌기둥' }[spell], 'reach', () => far(() => { FieldView.wild.cancel(); FieldView.wild.down(spell, 'test'); __frame(); const a = FieldView.wild.shown(); FieldView.wild.cancel(); const l = a && a.look; if (!l) return NaN; const d = Math.hypot(l.px - l.x, l.pz - l.z), m = { rain: 24, thunder: 22, stone: 16 }[spell]; return Math.min(d, m); }));
    both('광역 날씨 대기', 'weather', () => Growth.rest(Growth.data.spells.find(s => s.id === 's121')));
    // 직업 마법 칸에 공방 마법을 새로 넣고 돌아온다
    put(); const g = shopSave().growth, name = () => { syncLoadout(); const q = loadout[0]; return q ? q.skill ? '마법서 · ' + q.skill.name : '공방 · ' + WorkshopRules.nameOf(WorkshopRules.find(shopSave(), q.id)) : '빈 칸'; };
    const walk = []; const own = shopSave().spells.map(q => q.id);
    R.apply(g, 'slot', { slot: 0, id: 's042' }); walk.push('중력술사: ' + name());
    R.apply(g, 'job', 'time-mage'); walk.push('시간술사로: ' + name());
    WorkshopRules.equip(shopSave(), 0, own[1]); Growth.clearSlot(0); walk.push('공방 마법을 1번 칸에 장착: ' + name()); // 가방과 공방의 장착 단추가 하는 일 그대로
    R.apply(g, 'job', 'gravity-mage'); walk.push('중력술사로 복귀: ' + name());
    return { rows, walk };
  });
  for (const [n, a, b] of out.rows) log(n.padEnd(20), a, '→', b, a === b ? '(그대로)' : '');
  log(out.walk.join('\n')); log('오류 기록', JSON.stringify((p.logs || []).slice(0, 3)));
});
