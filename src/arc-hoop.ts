/* 룬 고리와 틀: 큰 마법의 문양을 이루는 벽돌의 자리. 한 면(xy)에 눕힌 모양만 정하고, 어디에 띄우고 언제 쌓는지는 마법이 정한다.
   원소를 모른다. 달(arc-barrage.ts)과 유성(arc-meteor.ts)이 같은 고리를 크기만 달리 쓴다. */
import ArcInlay from './arc-inlay.ts';
import type { V3 } from './arc-mason.ts';

const { TILE } = ArcInlay, TAU = Math.PI * 2, PI = Math.PI;
/* u: 고리를 따라간 자리(0~1), lie: 눕는 법(arc-mason.ts) */
export interface Part { x: number; y: number; half: V3; tile: number; u: number; lie: 0 | 1 | 2 }
const v = (x: number, y: number, z: number): V3 => ({ x, y, z });
/* 룬을 새긴 돌 n개가 접선으로 늘어선 고리. turn: 룬의 차례를 민다 */
function runes(r: number, n: number, turn: number): Part[] { const w = PI * r / n; return Array.from({ length: n }, (_, i): Part => { const h = i / n * TAU; return { x: Math.sin(h) * r, y: Math.cos(h) * r, half: v(w * 0.93, w * 0.93, w * 0.55), tile: TILE.rune + (i * 7 + turn) % 22, u: i / n, lie: 1 }; }); }
/* 성벽처럼 이가 난 띠. 네 곳에 달의 모습을 새긴 큰 돌이 박힌다. medal을 주면 그 무늬를 박는다 */
function belt(r: number, n: number, medal?: number): Part[] {
  const out: Part[] = [], w = PI * r / n, four = n / 4; for (let i = 0; i < n; i++) { const h = i / n * TAU, big = i % 2, d = r + (big ? 0.35 * w : 0);
    if (i % four === 0) out.push({ x: Math.sin(h) * r, y: Math.cos(h) * r, half: v(w * 1.5, w * 1.5, w * 0.7), tile: medal ?? TILE.phase + i / four * 2 + 1, u: i / n, lie: 1 });
    else if (i % four !== 1 && i % four !== four - 1) out.push({ x: Math.sin(h) * d, y: Math.cos(h) * d, half: v(w * 0.95, w * (big ? 0.85 : 0.5), w * (big ? 0.6 : 0.45)), tile: big ? TILE.key : TILE.plain, u: i / n, lie: 1 }); } return out;
}
/* 네모 틀. 한 변의 절반이 side, 변마다 n개. 귀퉁이에는 corner 무늬 */
function frame(side: number, n: number, corner: number): Part[] {
  const out: Part[] = [], w = side / (n + 1); for (let e = 0; e < 4; e++) for (let i = 0; i <= n; i++) { const p = -side + i * 2 * w, q = side, [x, y] = (e === 0 ? [p, q] : e === 1 ? [q, -p] : e === 2 ? [-p, -q] : [-q, p]) as [number, number];
    out.push({ x, y, half: i === 0 ? v(w * 1.25, w * 1.25, w * 0.9) : e % 2 ? v(w * 0.42, w * 0.94, w * 0.42) : v(w * 0.94, w * 0.42, w * 0.42), tile: i === 0 ? corner : TILE.plain, u: (e * n + i) / (4 * n + 4), lie: 0 }); } return out;
}
const ArcHoop = { runes, belt, frame };
export default ArcHoop;
