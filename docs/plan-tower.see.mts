// 마탑이 들판 어디서 보이는지 셈한다 (docs/PLAN_TOWER.md의 표).
// PR #27의 src/field-rules.ts가 있어야 한다. 돌리는 법:
//   node --experimental-strip-types docs/plan-tower.see.mts <field-rules.ts의 절대 경로> 2,-36
// 걸을 수 있는 땅을 2 m 간격으로 찍고, 눈높이 2 m에서 탑의 꼭대기 5분의 1이
// 비탈(groundY)과 나무(키 7 x 크기, 폭 1.9 x 크기로 어림) 위로 나오는지 본다.
const F = (await import(process.argv[2])).default; const fs = await import('node:fs');
const { trees } = F.scenery(); const EYE = 2.0, CROWN = (s: number) => 1.9 * s, TREEH = (s: number) => 7 * s;
const [tx, tz] = (process.argv[3] || '2,-36').split(',').map(Number);
const pts: [number, number][] = []; for (let x = F.BOUNDS.x0; x <= F.BOUNDS.x1; x += 2) for (let z = F.BOUNDS.z0; z <= F.BOUNDS.z1; z += 2) if (F.edge(x, z) < -1 && F.lakeAt(x, z) < 0.5) pts.push([x, z]);
const grid = new Map<string, any[]>(); for (const t of trees) { const k = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(t); }
function lowest(x: number, z: number, useTrees: boolean) {
  const D = Math.hypot(tx - x, tz - z); if (D < 12) return 0; let need = 0; const ux = (tx - x) / D, uz = (tz - z) / D;
  const n = Math.ceil(D); for (let i = 1; i < n; i++) { const d = i / n * D, px = x + ux * d, pz = z + uz * d; if (D - d < 8) break;
    const g = F.groundY(px, pz); if (g > EYE) need = Math.max(need, EYE + (g - EYE) * D / d);
    if (useTrees && i % 4 === 0) { const cx = Math.floor(px / 8), cz = Math.floor(pz / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of grid.get((cx + a) + ',' + (cz + b)) || []) {
      const along = (t.x - x) * ux + (t.z - z) * uz, off = Math.abs((t.x - x) * uz - (t.z - z) * ux); if (along < 2 || along > D - 8 || off > CROWN(t.s)) continue; need = Math.max(need, EYE + (t.y + TREEH(t.s) - EYE) * D / along); } } }
  return need;
}
const rows = pts.map(([x, z]) => ({ x, z, D: Math.hypot(tx - x, tz - z), bare: lowest(x, z, false), need: lowest(x, z, true), near: 0 }));
const cell = new Map<string, any[]>(); for (const r of rows) { const k = Math.floor(r.x / 6) + ',' + Math.floor(r.z / 6); if (!cell.has(k)) cell.set(k, []); cell.get(k)!.push(r); }
for (const r of rows) { let m = r.need; const cx = Math.floor(r.x / 6), cz = Math.floor(r.z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cell.get((cx + a) + ',' + (cz + b)) || []) if (Math.hypot(o.x - r.x, o.z - r.z) <= 6) m = Math.min(m, o.need); r.near = m; }
console.log('자리', tx, tz, 'edge', F.edge(tx, tz).toFixed(1), '표본', rows.length, '가장 먼 곳', Math.max(...rows.map(r => r.D)).toFixed(0), 'm');
const pct = (n: number) => (n / rows.length * 100).toFixed(1) + '%';
for (const H of [11.5, 17, 30, 45, 54, 60, 66, 72, 90]) { const lim = H - Math.max(4, H * 0.2), f = (k: string) => rows.filter((r: any) => r[k] <= lim).length;
  console.log(`높이 ${String(H).padStart(4)}: 비탈만 ${pct(f('bare'))} | 나무까지(서 있는 그 자리) ${pct(f('need'))} | 6 m 안에 보이는 자리가 있음 ${pct(f('near'))}`); }
// 높이 60에서 비탈에 가려 못 보는 곳
const H = 60, lim = 48, lost = rows.filter(r => r.bare > lim); const box = (l: any[]) => l.length ? `x ${Math.min(...l.map(r => r.x))}~${Math.max(...l.map(r => r.x))}, z ${Math.min(...l.map(r => r.z))}~${Math.max(...l.map(r => r.z))}` : '없음';
console.log('60 m, 비탈에 가림:', lost.length, '곳 ·', 'x>40:', box(lost.filter(r => r.x > 40)), '· x<-20:', box(lost.filter(r => r.x < -20)), '· 나머지:', box(lost.filter(r => r.x >= -20 && r.x <= 40)));
const lostN = rows.filter(r => r.near > lim && r.bare <= lim); console.log('60 m, 6 m를 움직여도 나무에 가림:', lostN.length, '곳 · 동쪽(x>30)', lostN.filter(r => r.x > 30).length, '서쪽(x<-20)', lostN.filter(r => r.x < -20).length, '가운데', lostN.filter(r => r.x >= -20 && r.x <= 30).length);
// 먼 산(배경 세 겹)의 높이: 남쪽 끝(8,290)에서 탑 쪽을 볼 때
for (const [ex, ez] of [[8, 290], [8, 150], [1.2, 33]]) { const a0 = Math.atan2(tx - ex, tz - ez), out: string[] = [];
  for (const [r, tall, n, , sd] of [[290, 62, 96, 0.8, 11], [276, 40, 80, 0.62, 47], [262, 23, 72, 0.44, 83]]) { let best = 0; for (let k = -2; k <= 2; k++) { const u = ((Math.round(((a0 + 6.2832) % 6.2832) / 6.2832 * n) + k) % n + n) % n, q = Math.abs(F.noise(u * 0.31 + sd, sd) - 0.5) * 2, h = tall * (0.32 + 0.5 * F.noise(u * 0.15 + sd, 7.7) + 0.55 * (1 - q) * F.noise(u * 0.07 + sd, 3.1)) + (F.noise(u * 1.3 + sd, 1) - 0.5) * tall * 0.2; best = Math.max(best, h); } out.push((Math.atan((best - 2.9 * 0.6) / r) * 180 / Math.PI).toFixed(1) + '°'); }
  const D = Math.hypot(tx - ex, tz - ez); console.log(`(${ex},${ez})에서 탑까지 ${D.toFixed(0)} m: 먼 산 세 겹의 능선 ${out.join(' / ')}, 탑 꼭대기 45 m ${(Math.atan(43 / D) * 180 / Math.PI).toFixed(1)}° · 60 m ${(Math.atan(58 / D) * 180 / Math.PI).toFixed(1)}° · 72 m ${(Math.atan(70 / D) * 180 / Math.PI).toFixed(1)}°`); }
// 뒷산: 탑 뒤(북쪽) 비탈이 탑 뒤로 얼마나 올라오는가 (남쪽 끝에서 볼 때)
let back = 0; for (let z = tz - 8; z >= -120; z -= 2) { const g = F.groundY(tx, z), D = 290 - z; back = Math.max(back, Math.atan((g + 9 - 2) / D)); } console.log('탑 뒤 비탈과 숲(나무 9 m 더함)의 능선:', (back * 180 / Math.PI).toFixed(1) + '°');
