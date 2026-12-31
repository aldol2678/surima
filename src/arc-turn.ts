/* 큰 마법이 함께 쓰는 자리와 자세의 셈: 벡터와 사원수. 화면을 모른다. */
import type { V3 } from './arc-mason.ts';
export type Quat = readonly [number, number, number, number];

const add = (a: V3, b: V3, k: number): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
/* 세 축에서 사원수로 */
function basis(X: V3, Y: V3, Z: V3): Quat {
  const t = X.x + Y.y + Z.z; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(Y.z - Z.y) / s, (Z.x - X.z) / s, (X.y - Y.x) / s, s / 4]; }
  if (X.x > Y.y && X.x > Z.z) { const s = Math.sqrt(1 + X.x - Y.y - Z.z) * 2; return [s / 4, (Y.x + X.y) / s, (Z.x + X.z) / s, (Y.z - Z.y) / s]; }
  if (Y.y > Z.z) { const s = Math.sqrt(1 + Y.y - X.x - Z.z) * 2; return [(Y.x + X.y) / s, s / 4, (Z.y + Y.z) / s, (Z.x - X.z) / s]; }
  const s = Math.sqrt(1 + Z.z - X.x - Y.y) * 2; return [(Z.x + X.z) / s, (Z.y + Y.z) / s, s / 4, (X.y - Y.x) / s];
}
const mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const spin = (axis: 0 | 1 | 2, a: number): Quat => { const s = Math.sin(a / 2); return [axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(a / 2)]; };
/* 앞면(z)이 n을 보고 옆(x)이 수평인 자세 */
const facing = (n: V3, side: V3): Quat => { const X = unit(cross(cross(n, side), n)); return basis(X, cross(n, X), n); };
const UP: V3 = { x: 0, y: 1, z: 0 };
const ArcTurn = { UP, add, cross, unit, basis, mul, spin, facing };
export default ArcTurn;
