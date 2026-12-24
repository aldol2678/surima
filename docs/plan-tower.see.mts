// 300 m 마탑이 들판 어디서 얼마나 보이는지 셈한다 (docs/PLAN_TOWER.md의 표).
// PR #27의 src/field-rules.ts가 있어야 한다. 돌리는 법 (자리를 여럿 줄 수 있다):
//   node --experimental-strip-types docs/plan-tower.see.mts <field-rules.ts의 절대 경로> 2,-92 2,-36
// 걸을 수 있는 땅을 2 m 간격으로 찍고, 눈높이 2 m에서 탑까지 그은 선이 비탈(groundY)과
// 나무(키 7 x 크기, 폭 1.9 x 크기로 어림)에 걸려 탑의 아래쪽이 어디까지 가리는지 본다.
const F = (await import(process.argv[2])).default; const fs = await import('node:fs');
const { trees } = F.scenery(); const EYE = 2.0, CROWN = (s: number) => 1.9 * s, TREEH = (s: number) => 7 * s, R = 24;
const pts: [number, number][] = []; for (let x = F.BOUNDS.x0; x <= F.BOUNDS.x1; x += 2) for (let z = F.BOUNDS.z0; z <= F.BOUNDS.z1; z += 2) if (F.edge(x, z) < -1 && F.lakeAt(x, z) < 0.5) pts.push([x, z]);
const grid = new Map<string, any[]>(); for (const t of trees) { const k = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(t); }
function run(tx: number, tz: number, dump: boolean) {
  function lowest(x: number, z: number, useTrees: boolean) {
    const D = Math.hypot(tx - x, tz - z); let need = 0; const ux = (tx - x) / D, uz = (tz - z) / D;
    const n = Math.ceil(D); for (let i = 1; i < n; i++) { const d = i / n * D, px = x + ux * d, pz = z + uz * d; if (D - d < R) break;
      const g = F.groundY(px, pz); if (g > EYE) need = Math.max(need, EYE + (g - EYE) * D / d);
      if (useTrees && i % 4 === 0) { const cx = Math.floor(px / 8), cz = Math.floor(pz / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of grid.get((cx + a) + ',' + (cz + b)) || []) {
        const along = (t.x - x) * ux + (t.z - z) * uz, off = Math.abs((t.x - x) * uz - (t.z - z) * ux); if (along < 2 || along > D - R || off > CROWN(t.s)) continue; need = Math.max(need, EYE + (t.y + TREEH(t.s) - EYE) * D / along); } } }
    return need;
  }
  const rows = pts.map(([x, z]) => ({ x, z, D: Math.hypot(tx - x, tz - z), bare: lowest(x, z, false), need: lowest(x, z, true), near: 0 }));
  const cell = new Map<string, any[]>(); for (const r of rows) { const k = Math.floor(r.x / 6) + ',' + Math.floor(r.z / 6); if (!cell.has(k)) cell.set(k, []); cell.get(k)!.push(r); }
  for (const r of rows) { let m = r.need; const cx = Math.floor(r.x / 6), cz = Math.floor(r.z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cell.get((cx + a) + ',' + (cz + b)) || []) if (Math.hypot(o.x - r.x, o.z - r.z) <= 6) m = Math.min(m, o.need); r.near = m; }
  const pct = (n: number) => (n / rows.length * 100).toFixed(1) + '%', f = (k: string, lim: number) => pct(rows.filter((r: any) => r[k] <= lim).length);
  const q = (k: string, p: number) => { const a = rows.map((r: any) => r[k]).sort((a, b) => a - b); return a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(0); };
  console.log(`자리 (${tx},${tz}) 땅 ${F.groundY(tx, tz).toFixed(0)} m, edge ${F.edge(tx, tz).toFixed(0)}, 가장 먼 곳 ${Math.max(...rows.map(r => r.D)).toFixed(0)} m, 가장 가까운 곳 ${Math.min(...rows.map(r => r.D)).toFixed(0)} m`);
  for (const [name, lim] of [['꼭대기 5분의 1(240 m 위)', 240], ['관의 아래(230 m)', 230], ['위쪽 절반(150 m 위)', 150], ['고리 아홉 모두(40 m 위)', 40], ['맨 위 고리(168 m)', 168]] as any) console.log(`  ${name}: 비탈만 ${f('bare', lim)} | 그 자리 나무까지 ${f('need', lim)} | 6 m 안 ${f('near', lim)}`);
  console.log(`  가려지는 높이(비탈만) 중앙 ${q('bare', .5)} · 90% ${q('bare', .9)} · 99% ${q('bare', .99)} · 최대 ${q('bare', 1)} m | (6 m 안, 나무까지) 중앙 ${q('near', .5)} · 90% ${q('near', .9)} · 99% ${q('near', .99)} · 최대 ${q('near', 1)} m`);
}
const sites = process.argv.slice(3).map(s => s.split(',').map(Number)); sites.forEach(([x, z], i) => run(x, z, i === 0));
