'use strict';
/* 적 끼임·포기·복귀 표본: 모든 보통 무리를 여덟 방향에서 깨워 20초 싸우고, 60 m 달아나 20초 뒤 제자리로 돌아왔는지 본다
   node docs/audit-20270101/repro/5-stuck.cjs    (주인공 체력은 시험용으로 크게, 자리는 시험 코드로 옮긴다) */
const H = require('../harness.cjs');
H.run(async ({ open, log }) => {
  const p = await open({ clock: 'fake' });
  await p.evaluate(() => {
    const E = EvidenceRules, l = E.clean({ v: 1, solved: true, notes: {
      [E.R]: { zone: 'meadow', kind: 'R', how: 'read', got: true, seen: [] }, [E.E]: { zone: 'meadow', kind: 'E', how: 'watch', got: true, seen: ['fox'] },
      [E.W]: { zone: 'valley', kind: 'W', how: 'compare', got: true, seen: ['high', 'low'] } } });
    Evidence.book.save = l; localStorage.setItem(E.KEY, JSON.stringify(l)); JourneyRules.skip(Journey.save()); Journey.save().foes.giant = 1;
  });
  await H.enterField(p);
  const n = await p.evaluate(() => { FieldRules.unlock?.(true); for (let i = 0; i < 40; i++) __frame(50); return FieldView.field.packs.length; });
  let fights = 0, never = {}, late = [], bad = [];
  for (let i = 0; i < n; i++) {
    const r = await p.evaluate(i => {
      const F = FieldRules, V = FieldView, fd = V.field, pk = fd.packs[i], out = { kinds: pk.kinds, fights: 0, never: [], late: [], bad: [] };
      if (pk.boss || pk.single || !pk.foes.length) return out;
      const at = (x, z) => { player.pos.set(x, F.landBase(x, z) + F.BODY.eye, z); player.vel.set(0, 0, 0); };
      const sec = (s, f) => { for (let k = 0; k < s * 20; k++) { fd.hp = 1e5; __frame(50); f && f(); } };
      for (let d = 0; d < 8; d++) {
        const a = d * Math.PI / 4, X = pk.x + Math.sin(a) * 13, Z = pk.z + Math.cos(a) * 13;
        if (!F.inside || F.inside(X, Z)) {
          at(X, Z); const acted = new Set();
          for (const f of pk.foes) { f.provoked = true; fd.sense.hit(f, { x: X, z: Z }); }
          sec(20, () => { if (Math.hypot(player.pos.x - X, player.pos.z - Z) > 2.5) at(X, Z); const w = pk.foes.find(f => !acted.has(f.id)) || pk.foes[0]; __T.aim(w.x, w.y + 1, w.z); __T.look(); /* 화면 밖의 사수는 쏘지 않는 것이 약속이라 아직 공격하지 않은 적을 바라본다 */ for (const f of pk.foes) { if (['windup', 'dash', 'leap', 'shoot'].includes(f.act)) acted.add(f.id); if (!isFinite(f.x + f.y + f.z)) out.bad.push(f.kind + ' NaN'); } });
          for (const f of pk.foes) { out.fights++; if (!acted.has(f.id)) out.never.push(`${f.kind}@${d} ${f.act}/${fd.sense.of(f).sees ? '보임' : '안 보임'} (${X.toFixed(0)},${Z.toFixed(0)}) 거리${Math.hypot(f.x - X, f.z - Z).toFixed(1)}`); }
          at(0, 20); sec(20);
          for (const f of pk.foes) { const o = Math.hypot(f.x - f.hx, f.z - f.hz); if (o > 7 || f.hp < f.max || !['idle'].includes(f.act)) out.late.push(`${f.kind}@${d} ${f.act} 집에서 ${o.toFixed(1)}`); }
        }
      }
      return out;
    }, i);
    fights += r.fights; log(`#${i}`, r.kinds.join(','), '표본', r.fights, '| 한 번도 공격 못 함', r.never.length, r.never.slice(0, 4).join('; '), '| 못 돌아옴', r.late.length, r.late.slice(0, 3).join('; '), r.bad[0] || '');
  }
  log('합계 표본', fights, '콘솔 오류', p.logs.length, p.logs.slice(0, 2));
});
