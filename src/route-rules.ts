/* 길찾기: 들판을 2 m 칸으로 나누어, 가려는 곳에서 거꾸로 퍼져 나가며 칸마다 남은 거리를 적는다. 그 뒤에는 어디에 서 있든 숫자가 줄어드는 쪽으로 따라가면 길이 된다.
   구역의 끝(호수와 비탈)과 바위는 막고, 닦인 길은 싸게 쳐서 되도록 길로 간다. 화면은 모른다 (시험은 docs/route.test.mts) */
export type Spot = { x: number; z: number };
export type Ground = {
  AREA: { x0: number; x1: number; z0: number; z1: number }; PATHS: readonly (readonly (readonly number[])[])[]; GATE: { x: number; z: number; half: number };
  edge(x: number, z: number): number; solids(): { near(x: number, z: number): readonly (readonly number[])[] };
};
export type Grid = { w: number; h: number; x0: number; z0: number; cost: Float32Array }; // cost: 1 m를 가는 값. 0이면 막힘
export type Flow = { grid: Grid; to: Spot; far: Float32Array };                          // far: 칸에서 목적지까지 남은 값

const STEP = 2, ROAD = 0.7, BODY = 0.55; // 길 위는 0.7배, 마을 안에서 길을 벗어나면 2배 (집이 있다)
const SIDES: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
const toSeg = (x: number, z: number, a: readonly number[], b: readonly number[]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

function survey(G: Ground): Grid {
  const A = G.AREA, w = Math.ceil((A.x1 - A.x0) / STEP), h = Math.ceil((A.z1 - A.z0) / STEP), cost = new Float32Array(w * h), S = G.solids();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = A.x0 + (i + 0.5) * STEP, z = A.z0 + (j + 0.5) * STEP, d = G.edge(x, z); if (d > -1) continue;
    let near = 9; for (const c of S.near(x, z)) near = Math.min(near, Math.hypot(x - c[0], z - c[1]) - c[2]); if (near < BODY) continue;
    let road = 99; for (const p of G.PATHS) for (let k = 1; k < p.length; k++) road = Math.min(road, toSeg(x, z, p[k - 1], p[k]));
    cost[j * w + i] = (road < 2.6 ? ROAD : Math.hypot(x, z) < 34 ? 2 : 1) + (near < 1.6 ? 0.8 : 0) + (d > -4 ? 0.5 : 0);
  }
  return { w, h, x0: A.x0, z0: A.z0, cost };
}
const cellOf = (g: Grid, x: number, z: number) => { const i = Math.floor((x - g.x0) / STEP), j = Math.floor((z - g.z0) / STEP); return i < 0 || j < 0 || i >= g.w || j >= g.h ? -1 : j * g.w + i; };
const spotOf = (g: Grid, k: number): Spot => ({ x: g.x0 + (k % g.w + 0.5) * STEP, z: g.z0 + (Math.floor(k / g.w) + 0.5) * STEP });
// 막힌 칸이면 둘레에서 갈 수 있는 가장 가까운 칸
function openNear(g: Grid, x: number, z: number, most = 9): number {
  const k = cellOf(g, x, z); if (k >= 0 && g.cost[k]) return k; let best = -1, bd = 1e9; const i0 = Math.floor((x - g.x0) / STEP), j0 = Math.floor((z - g.z0) / STEP);
  for (let j = j0 - most; j <= j0 + most; j++) for (let i = i0 - most; i <= i0 + most; i++) { if (i < 0 || j < 0 || i >= g.w || j >= g.h || !g.cost[j * g.w + i]) continue; const s = spotOf(g, j * g.w + i), d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = j * g.w + i; } }
  return best;
}
// 갈 수 없는 곳이면 null
function toward(g: Grid, x: number, z: number): Flow | null {
  const start = openNear(g, x, z); if (start < 0) return null; const far = new Float32Array(g.w * g.h).fill(Infinity), heap: number[] = [start], key: number[] = [0]; far[start] = 0;
  const push = (k: number, d: number) => { let i = heap.length; heap.push(k); key.push(d); while (i) { const p = (i - 1) >> 1; if (key[p] <= d) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = k; key[i] = d; };
  const pop = (): [number, number] => { const k = heap[0], d = key[0], lk = heap.pop()!, ld = key.pop()!, n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= ld) break; heap[i] = heap[c]; key[i] = key[c]; i = c; } heap[i] = lk; key[i] = ld; } return [k, d]; };
  while (heap.length) {
    const [k, d] = pop(); if (d > far[k] + 1e-3) continue; const i = k % g.w, j = (k - i) / g.w;
    for (const [a, b, l] of SIDES) { const x2 = i + a, z2 = j + b; if (x2 < 0 || z2 < 0 || x2 >= g.w || z2 >= g.h) continue; const n = z2 * g.w + x2; if (!g.cost[n] || a && b && (!g.cost[j * g.w + x2] || !g.cost[z2 * g.w + i])) continue; const e = d + l * STEP * (g.cost[k] + g.cost[n]) / 2; if (e < far[n] - 1e-4) { far[n] = e; push(n, e); } }
  }
  return { grid: g, to: spotOf(g, start), far };
}
// (x, z)에서 목적지까지의 점들과 걸어갈 거리(m). 닿을 수 없으면 null
function path(f: Flow, x: number, z: number): { points: Spot[]; length: number } | null {
  const g = f.grid; let k = openNear(g, x, z, 3); if (k < 0 || !Number.isFinite(f.far[k])) return null; const cells = [k];
  for (let n = 0; n < 2000 && f.far[k] > 0; n++) { const i = k % g.w, j = (k - i) / g.w; let best = k; for (const [a, b] of SIDES) { const x2 = i + a, z2 = j + b; if (x2 < 0 || z2 < 0 || x2 >= g.w || z2 >= g.h) continue; const q = z2 * g.w + x2; if (a && b && (!g.cost[j * g.w + x2] || !g.cost[z2 * g.w + i])) continue; if (f.far[q] < f.far[best]) best = q; } if (best === k) break; k = best; cells.push(k); }
  // 모난 칸길을 세 점씩 고르게 펴서 부드럽게 한다
  const raw = cells.map(c => spotOf(g, c)), points: Spot[] = [{ x, z }]; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], c = raw[Math.min(raw.length - 1, i + 1)]; points.push(i === raw.length - 1 ? b : { x: (a.x + b.x + c.x) / 3, z: (a.z + b.z + c.z) / 3 }); }
  let length = 0; for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z); return { points, length };
}
// 길을 따라 d m 앞의 점. 들판에서 어느 쪽으로 갈지 가리킬 때 쓴다
function ahead(points: readonly Spot[], d: number): Spot { let left = d; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l >= left) { const t = l ? left / l : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; } left -= l; } return points[points.length - 1]; }

const RouteRules = { STEP, survey, toward, path, ahead, openNear, spotOf };
export default RouteRules;
