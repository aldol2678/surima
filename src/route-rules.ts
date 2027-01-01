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

// 선분마다 양쪽으로 2.6 m 넓힌 상자와 겹치는 칸만 원래 거리식으로 검사한다.
// 칸 중심이 경계에 걸려도 빠뜨리지 않도록 칸 전체를 후보로 잡는다.
const WIDTH = 2.6;
function roadMask(G: Ground, w: number, h: number) {
  const { x0, z0 } = G.AREA, road = new Uint8Array(w * h);
  for (const line of G.PATHS) for (let k = 1; k < line.length; k++) {
    const a = line[k - 1], b = line[k];
    const left = Math.max(0, Math.floor((Math.min(a[0], b[0]) - WIDTH - x0) / STEP));
    const right = Math.min(w - 1, Math.floor((Math.max(a[0], b[0]) + WIDTH - x0) / STEP));
    const top = Math.max(0, Math.floor((Math.min(a[1], b[1]) - WIDTH - z0) / STEP));
    const bottom = Math.min(h - 1, Math.floor((Math.max(a[1], b[1]) + WIDTH - z0) / STEP));
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      const n = j * w + i;
      if (!road[n] && toSeg(x0 + (i + 0.5) * STEP, z0 + (j + 0.5) * STEP, a, b) < WIDTH) road[n] = 1;
    }
  }
  return road;
}

// 마지막 한 장만 보관한다. 좌표를 제자리에서 바꿔도 구별한다.
// edge의 입력을 보증할 수 없는 호출은 도로만 재사용한다. 잠금과 장애물은 매번 확인한다.
type Terrain = { version: string; lockedAt(x: number, z: number): boolean };
let last: { key: string; roads: Uint8Array; edge?: Ground['edge']; version?: string; rim?: Int8Array } | undefined;
function survey(G: Ground, terrain?: Terrain): Grid {
  const A = G.AREA, w = Math.ceil((A.x1 - A.x0) / STEP), h = Math.ceil((A.z1 - A.z0) / STEP);
  const cost = new Float32Array(w * h), S = G.solids();
  const key = JSON.stringify([STEP, A.x0, A.z0, A.x1, A.z1, G.PATHS]);
  if (!last || last.key !== key) last = { key, roads: roadMask(G, w, h) };
  const road = last.roads;
  const reuse = terrain && last.edge === G.edge && last.version === terrain.version && last.rim;
  const rim = reuse || (terrain ? new Int8Array(cost.length) : undefined);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = j * w + i, x = A.x0 + (i + 0.5) * STEP, z = A.z0 + (j + 0.5) * STEP;
    let border;
    if (reuse) border = reuse[n];
    else {
      const d = G.edge(x, z);
      border = d > -1 ? -1 : d > -4 ? 1 : 0;
      if (rim) rim[n] = border;
    }
    if (border < 0 || terrain?.lockedAt(x, z)) continue;
    let near = 9;
    for (const c of S.near(x, z)) {
      const dx = x - c[0], dz = z - c[1];
      if (Math.abs(dx) - c[2] >= 1.6 || Math.abs(dz) - c[2] >= 1.6) continue;
      near = Math.min(near, Math.hypot(dx, dz) - c[2]);
      if (near < BODY) break;
    }
    if (near < BODY) continue;
    cost[n] = (road[n] ? ROAD : Math.hypot(x, z) < 34 ? 2 : 1) + (near < 1.6 ? 0.8 : 0) + (border ? 0.5 : 0);
  }
  if (terrain && !reuse) last = { key, roads: road, version: terrain.version, edge: G.edge, rim };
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
  const pop = () => { const lk = heap.pop()!, ld = key.pop()!, n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= ld) break; heap[i] = heap[c]; key[i] = key[c]; i = c; } heap[i] = lk; key[i] = ld; } };
  const { w, h, cost } = g;
  while (heap.length) {
    const k = heap[0], d = key[0]; pop();
    if (d > far[k] + 1e-3) continue;
    const i = k % w, j = (k - i) / w;
    for (let s = 0; s < SIDES.length; s++) {
      const side = SIDES[s], a = side[0], b = side[1], x2 = i + a, z2 = j + b;
      if (x2 < 0 || z2 < 0 || x2 >= w || z2 >= h) continue;
      const n = z2 * w + x2;
      if (!cost[n] || a && b && (!cost[k + a] || !cost[k + b * w])) continue;
      const e = d + side[2] * STEP * (cost[k] + cost[n]) / 2;
      if (e < far[n] - 1e-4) { far[n] = e; push(n, e); }
    }
  }
  return { grid: g, to: spotOf(g, start), far };
}
// (x, z)에서 목적지까지의 점들과 걸어갈 거리(m). 닿을 수 없으면 null
function path(f: Flow, x: number, z: number): { points: Spot[]; length: number } | null {
  const g = f.grid, { w, h, cost } = g, { far } = f;
  let k = openNear(g, x, z, 3);
  if (k < 0 || !Number.isFinite(far[k])) return null;
  const points: Spot[] = [{ x, z }];
  let prev: Spot | undefined, here = spotOf(g, k);
  // 매번 값이 엄격히 작아져 같은 칸을 다시 밟을 수 없다. 최장 이동은 전체 칸 수 - 1이다.
  while (far[k] > 0) {
    const i = k % w, j = (k - i) / w;
    let best = k;
    for (let s = 0; s < SIDES.length; s++) {
      const side = SIDES[s], a = side[0], b = side[1], x2 = i + a, z2 = j + b;
      if (x2 < 0 || z2 < 0 || x2 >= w || z2 >= h) continue;
      if (a && b && (!cost[k + a] || !cost[k + b * w])) continue;
      const q = z2 * w + x2;
      if (far[q] < far[best]) best = q;
    }
    if (best === k) return null;
    // 다음 칸이 정해지면 가운데 점을 편다. 긴 경로도 원본 배열을 따로 쌓지 않는다.
    const next = spotOf(g, best);
    if (prev) points.push({ x: (prev.x + here.x + next.x) / 3, z: (prev.z + here.z + next.z) / 3 });
    prev = here;
    here = next;
    k = best;
  }
  if (prev) points.push(here);
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return { points, length };
}
// 길을 따라 d m 앞의 점. 들판에서 어느 쪽으로 갈지 가리킬 때 쓴다
function ahead(points: readonly Spot[], d: number): Spot { let left = d; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l >= left) { const t = l ? left / l : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; } left -= l; } return points[points.length - 1]; }

const RouteRules = { STEP, survey, toward, path, ahead, openNear, spotOf };
export default RouteRules;
