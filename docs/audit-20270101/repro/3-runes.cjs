/* 룬 384가지(이동 8 × 조건 8 × 형태 6)를 한 적·세 적에게 쏘아 피해 몫과 끝남을 센다. node docs/audit-20270101/repro/3-runes.cjs
   피해 몫은 공방 주문 본체 1에 더해지는 양. 요금은 룬이 더하는 마력 */
require('../../../src/rune-rules.js'); const R = globalThis.RuneRules, rows = []; let stuck = 0, nan = 0;
for (let m = 0; m < 8; m++) for (let g = 0; g < 8; g++) for (let h = 0; h < 6; h++) for (const many of [0, 1]) {
  const foes = [{ id: 1, x: 8, z: 0, rad: .5, burn: 3, wet: 3 }]; if (many) foes.push({ id: 2, x: 9.5, z: 1, rad: .5, burn: 3, wet: 3 }, { id: 3, x: 7, z: -1.5, rad: .5, burn: 3, wet: 3 });
  let sum = 0, one = 0; const e = R.create((kind, a, fx) => { if (!fx) return; fx.targets.forEach((f, i) => { const d = a.body * R.targetPower(kind, a, fx, i); if (!Number.isFinite(d)) nan++; sum += d; if (f.id === 1) one += d; }); });
  if (g === 7) { e.mark({ x: 8, z: 0 }, 1, 0); }
  e.fire({ x: 0, z: 0 }, { x: 8, z: 0 }, [m, g, h], 0, 1, 1, {}); for (let i = 0; i < 600; i++) e.step(1 / 60, { x: 0, z: 0 }, foes, f => f.wet > 0);
  if (e.shots.length || e.areas.length) stuck++; const fee = R.fee([m, g, h]); rows.push({ n: [R.moves[m][0], R.triggers[g][0], R.forms[h][0]].join(' · '), many, fee, sum, one });
}
console.log('판 수', rows.length, '· 10초 뒤에도 남은 것', stuck, '· NaN', nan, '· 한 번도 안 맞은 것', rows.filter(r => !r.sum).length);
for (const many of [0, 1]) { const a = rows.filter(r => r.many === many).sort((x, y) => y.sum - x.sum); console.log(many ? '세 적 합' : '한 적', a.slice(0, 5).map(r => r.n + ' 몫 ' + r.sum.toFixed(2) + ' 요금 ' + r.fee).join(' | ')); }
console.log('안 맞은 것 보기', [...new Set(rows.filter(r => !r.sum).map(r => r.n))].slice(0, 12).join(' | '));
