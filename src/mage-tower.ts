/* 마탑의 겉 (마1). 마을 뒤 산자락에 선 300 m 탑, 큰 층계, 층계 문을 그린다. 치수와 자리는 mage-tower-rules.ts, 설계는 docs/PLAN_TOWER.md.
   - 물리 조각은 없다. 돌은 한 덩어리(그리기 한 번)이고 거리에 따라 세 모양 가운데 하나만 그린다.
   - 카메라가 그리는 거리(400 m) 밖에서도 잘리지 않게 깊이를 눌러 담는다 (shaders/mage-tower-depth.glsl). 탑만 흐림을 멈춘다.
   - 투명한 판은 다섯이다: 구름 띠 셋과 수정의 빛, 층계 문.
   - 고리와 창은 서클만큼 켜진다. 마을에서 승급하거나 체험 캐릭터를 바꾸면 바로 반영한다. */
import R from './mage-tower-rules.ts';
import DEPTH from './shaders/mage-tower-depth.glsl';
import vert from './shaders/mage-tower.vert.glsl';
import frag from './shaders/mage-tower.frag.glsl';
import gateFrag from './shaders/tower-gate.frag.glsl';
import cloudVert from './shaders/mage-tower-cloud.vert.glsl';
import cloudFrag from './shaders/mage-tower-cloud.frag.glsl';

type P = readonly [number, number, number];
type Edge = (x: number, z: number) => number; // 걷는 땅의 끝까지의 거리 (FieldRules.edge)
type Col = readonly [number, number, number];
const STONE: Col = [0.6, 0.54, 0.46], PALE: Col = [0.7, 0.64, 0.55], ROOF: Col = [0.2, 0.22, 0.28], DARK: Col = [0.09, 0.08, 0.1], BAND: Col = [0.3, 0.3, 0.34];
const GLOW = [0.42, 0.86, 1.0]; // 수정과 켜진 고리의 색. 9서클의 갈래 색은 F10에 바뀐다

/* 면마다 꼭짓점을 따로 둔 모양. 면의 바깥쪽은 from(그 덩어리의 속)에서 멀어지는 쪽으로 정한다 */
class Shape {
  pos: number[] = []; nor: number[] = []; col: number[] = []; k: number[] = []; idx: number[] = [];
  tri(a: P, b: P, c: P, from: P, color: Col, glow = 0, ao = 1) {
    let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / l); let list = [a, b, c];
    if (n[0] * (a[0] - from[0]) + n[1] * (a[1] - from[1]) + n[2] * (a[2] - from[2]) < 0) { n = n.map(x => -x); list = [a, c, b]; }
    const at = this.pos.length / 3; for (const p of list) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(color[0], color[1], color[2]); this.k.push(glow, ao); } this.idx.push(at, at + 1, at + 2);
  }
  quad(a: P, b: P, c: P, d: P, from: P, color: Col, glow = 0, ao = 1) { this.tri(a, b, c, from, color, glow, ao); this.tri(a, c, d, from, color, glow, ao); }
  // 네모난 덩어리. 위와 아래의 한 변이 달라도 된다 (hx0·hz0: 아래의 절반, hx1·hz1: 위의 절반). ends: 아래와 위의 면도 그린다
  block(x: number, z: number, y0: number, y1: number, hx0: number, hz0: number, hx1 = hx0, hz1 = hz0, color: Col = STONE, glow = 0, ends = 3, ao = 1) {
    const from: P = [x, (y0 + y1) / 2, z], lo: P[] = [[x - hx0, y0, z - hz0], [x + hx0, y0, z - hz0], [x + hx0, y0, z + hz0], [x - hx0, y0, z + hz0]], hi: P[] = [[x - hx1, y1, z - hz1], [x + hx1, y1, z - hz1], [x + hx1, y1, z + hz1], [x - hx1, y1, z + hz1]];
    for (let i = 0; i < 4; i++) this.quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i], from, color, glow, ao);
    if (ends & 1) this.quad(lo[0], lo[1], lo[2], lo[3], from, color, glow, ao * 0.6); if (ends & 2) this.quad(hi[0], hi[1], hi[2], hi[3], from, color, glow, ao);
  }
  // 네모 둘레를 한 바퀴 도는 점들. 귀로 갈수록 lift만큼 들린다 (지붕돌의 들린 귀)
  ring(x: number, z: number, half: number, y: number, lift: number, n: number): P[] {
    const out: P[] = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const t = n === 3 ? [0, 0.2, 0.8][i] : i / n, a = corner[s], b = corner[(s + 1) % 4], e = Math.abs(2 * t - 1); /* 셋일 때는 귀 가까이에 둔다: 가운데는 곧고 귀만 들린다 */ out.push([x + (a[0] + (b[0] - a[0]) * t) * half, y + lift * e * e * e * e, z + (a[1] + (b[1] - a[1]) * t) * half]); }
    return out;
  }
  band(a: P[], b: P[], from: P, color: Col, glow = 0, ao = 1) { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; this.quad(a[i], a[j], b[j], b[i], from, color, glow, ao); } }
  // 둥근 기둥의 한 마디
  tube(x: number, z: number, r0: number, y0: number, r1: number, y1: number, sides: number, color: Col, glow = 0, ao = 1) {
    const from: P = [x, (y0 + y1) / 2 - (r1 - r0), z], at = (r: number, y: number, i: number): P => [x + Math.sin(i / sides * 6.2832) * r, y, z + Math.cos(i / sides * 6.2832) * r];
    for (let i = 0; i < sides; i++) this.quad(at(r0, y0, i), at(r0, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i), from, color, glow, ao);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2)); g.setIndex(this.idx); return g;
  }
}

/* 탑의 모양. level 0 = 가까이(지붕돌의 들린 귀, 창, 디딤돌 하나하나), 1 = 중간, 2 = 먼 곳(단과 관, 수정뿐) */
function shape(level: number, edge: Edge = () => 1): Shape {
  const s = new Shape(), X = R.AT.x, Z = R.AT.z, n = [6, 3, 1][level], T = R.TIERS;
  if (level < 2) for (const [half, y0, y1] of R.PLINTH) s.block(X, Z, y0, y1, half, half, half - 0.4, half - 0.4, PALE, 0, 2);
  T.forEach((t, i) => {
    const next = i < 8 ? T[i + 1].half : R.NECK.r + 1.2, top = t.half - 0.5, lift = 2.4 * t.half / 18;
    s.block(X, Z, t.y0, t.y1, t.half, t.half, top, top, STONE, 0, 0);
    // 지붕돌: 밑면, 옆면, 지붕. 그 밑을 고리가 두른다
    const under = s.ring(X, Z, top, t.y1 - 2.6, 0, n), low = s.ring(X, Z, top * R.EAVE, t.y1 - 1.1, lift, n), high = s.ring(X, Z, top * R.EAVE, t.y1 - 0.1, lift, n), roof = s.ring(X, Z, next + 0.3, t.y1 + 2.4, 0, n);
    if (level < 2) { s.band(under, low, [X, t.y1 + 30, Z], PALE, 0, 0.55); s.band(low, high, [X, t.y1, Z], PALE); } s.band(level < 2 ? high : low, roof, [X, t.y1 - 30, Z], ROOF);
    if (level < 2) s.block(X, Z, t.y1 - 4.4, t.y1 - 2.6, top + 1.3, top + 1.3, top + 1.3, top + 1.3, BAND, i + 1, 1);
    if (level === 0) { // 창: 면마다 셋. 한 단이 한 서클이라 그 단의 고리와 함께 켜진다
      const y = t.y0 + (t.y1 - t.y0) * 0.34, w = 1.2, h = Math.min(6, (t.y1 - t.y0) * 0.24), r = (t.half + top) / 2 + 0.2 - (0.34 - 0.5) * (t.half - top);
      for (const m of [-0.5, 0, 0.5]) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cx = X + ax * r + az * m * t.half, cz = Z + az * r + ax * m * t.half; s.block(cx, cz, y, y + h, ax ? 0.12 : w, az ? 0.12 : w, ax ? 0.12 : w, az ? 0.12 : w, STONE, 11 + i, 0); } // 색은 벽과 같고 셰이더가 어둡게 한다: 멀어져 묻힐 때 벽과 똑같아진다
    }
  });
  // 목과 관: 가늘어졌다가 다시 벌어진다
  const sides = [16, 16, 6][level], N = R.NECK, C = R.CROWN;
  if (level < 2) s.tube(X, Z, N.r + 1.2, N.y0, N.r, N.y0 + 6, sides, STONE); s.tube(X, Z, N.r, level < 2 ? N.y0 + 6 : N.y0, N.r, C.y0, sides, STONE);
  s.tube(X, Z, N.r, C.y0, 13, C.y0 + 5, sides, PALE, 0, 0.6); s.tube(X, Z, 13, C.y0 + 5, C.r, C.wide, sides, PALE, 0, 0.7); s.tube(X, Z, C.r, C.wide, C.r, C.y1, sides, STONE); s.tube(X, Z, C.r, C.y1, 0.01, C.y1 + 0.01, sides, ROOF);
  if (level < 2) s.tube(X, Z, C.r + 0.6, C.y1 - 3, C.r + 0.6, C.y1 - 1.4, sides, BAND);
  // 뿔 셋: 관의 가장자리에서 안으로 휘어 오른다
  for (let h = 0; h < 3; h++) { const a = h * 2.0944 + 0.52, seg = [5, 3, 1][level], at = (t: number): [P, number] => { const rad = 19 - 9.5 * t * t, y = C.y1 + (R.HIGH - C.y1) * t; return [[X + Math.sin(a) * rad, y, Z + Math.cos(a) * rad], 3.2 * (1 - t) + 0.15]; };
    for (let k = 0; k < seg; k++) { const [p0, w0] = at(k / seg), [p1, w1] = at((k + 1) / seg), sq = (p: P, w: number): P[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p[0] + (Math.cos(a) * u + Math.sin(a) * v * 0.6) * w, p[1], p[2] + (-Math.sin(a) * u + Math.cos(a) * v * 0.6) * w] as P); s.band(sq(p0, w0), sq(p1, w1), [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], PALE); } }
  // 떠 있는 수정
  { const o = R.ORB, c: P = [X, o.y, Z], top: P = [X, o.y + o.r * 1.5, Z], bot: P = [X, o.y - o.r * 1.5, Z], mid: P[] = [0, 1, 2, 3].map(i => [X + Math.sin(i * 1.5708 + 0.4) * o.r * 0.7, o.y, Z + Math.cos(i * 1.5708 + 0.4) * o.r * 0.7] as P);
    for (let i = 0; i < 4; i++) { s.tri(mid[i], mid[(i + 1) % 4], top, c, GLOW as unknown as Col, 20); s.tri(mid[i], mid[(i + 1) % 4], bot, c, GLOW as unknown as Col, 20); } }
  if (level === 2) return s;
  // 정문: 첫 단의 앞면에 닫혀 있다
  { const t = T[0], z = Z + t.half + 0.25; s.block(X, z, t.y0, t.y0 + 13.4, 4.6, 0.5, 4.6, 0.5, PALE, 0, 2); s.block(X, z + 0.4, t.y0, t.y0 + 12, 3.4, 0.2, 3.4, 0.2, DARK, 0, 0); s.block(X, z + 0.55, t.y0 + 5.4, t.y0 + 6.6, 0.6, 0.1, 0.6, 0.1, BAND, 1, 0); }
  // 큰 층계: 마을 끝에서 기단 위까지. 보는 것이고 오르지 않는다. 세로 띠마다 걷는 땅이 끝난 곳에서 솟고, 양옆은 층계를 따라 오르는 난간 벽이다
  { const S = R.STAIRS, G = R.GATE, tread = 0.42, from: P = [G.x, -40, -62], zs: number[] = [S.z0]; for (const f of S.flights) { const n = Math.round((f[3] - f[1]) / tread); for (let i = 1; i <= n; i++) zs.push(f[0] + (f[2] - f[0]) * i / n); }
    for (let a = G.x - S.half; a < G.x + S.half - 0.01; a += S.strip) { const b = a + S.strip, start = R.foot(a, b, edge); let first = true;
      /* 멀리서는 디딤돌 대신 비탈 한 장으로 그린다 */ if (level) { const cut = [start, ...S.flights.map(f => f[2]).filter(z => z < start)]; s.quad([a, -1, start], [b, -1, start], [b, R.stairY(start), start], [a, R.stairY(start), start], from, PALE, 0, 0.8); for (let i = 1; i < cut.length; i++) s.quad([a, R.stairY(cut[i - 1]), cut[i - 1]], [b, R.stairY(cut[i - 1]), cut[i - 1]], [b, R.stairY(cut[i]), cut[i]], [a, R.stairY(cut[i]), cut[i]], from, PALE, 0, 0.9); if (a === G.x - S.half || R.foot(a - S.strip, a, edge) < start) s.quad([a, -1, start], [a, R.stairY(start), start], [a, R.stairY(S.z1), S.z1], [a, -1, S.z1], [a + 1, -40, -62], STONE); continue; }
      for (let i = 1; i < zs.length; i++) { const za = zs[i - 1], zb = zs[i], ya = R.stairY(za), yb = R.stairY(zb); if (za > start + 1e-6) continue; /* 걷는 땅 위의 디딤돌은 두지 않는다 */
        s.quad([a, first ? -1 : ya, za], [b, first ? -1 : ya, za], [b, yb, za], [a, yb, za], from, i % 2 ? STONE : PALE, 0, 0.8); s.quad([a, yb, za], [b, yb, za], [b, yb, zb], [a, yb, zb], from, PALE);
        if (first) { s.quad([a, -1, za], [a, yb, za], [a, R.stairY(S.z1), S.z1], [a, -1, S.z1], [a + 1, -40, -62], STONE); s.quad([b, -1, za], [b, yb, za], [b, R.stairY(S.z1), S.z1], [b, -1, S.z1], [b - 1, -40, -62], STONE); first = false; } } }
    for (const side of [-1, 1]) { const x0 = G.x + side * S.half, x1 = x0 + side * 1.8, lo = Math.min(x0, x1), start = R.foot(lo, lo + 1.8, edge), mid: P = [(x0 + x1) / 2, -40, -62], h = 1.5, cut = [start, ...S.flights.map(f => f[2]).filter(z => z < start)];
      s.quad([x0, -1, start], [x1, -1, start], [x1, R.stairY(start) + h, start], [x0, R.stairY(start) + h, start], mid, PALE);
      for (let i = 1; i < cut.length; i++) { const z0 = cut[i - 1], z1 = cut[i], y0 = R.stairY(z0), y1 = R.stairY(z1); s.quad([x0, y0 + h, z0], [x1, y0 + h, z0], [x1, y1 + h, z1], [x0, y1 + h, z1], mid, PALE); s.quad([x1, -1, z0], [x1, y0 + h, z0], [x1, y1 + h, z1], [x1, -1, z1], mid, STONE); s.quad([x0, y0, z0], [x0, y0 + h, z0], [x0, y1 + h, z1], [x0, y1, z1], mid, STONE, 0, 0.7); } }
  }
  // 층계 문: 기둥 둘과 이마돌, 작은 지붕돌. 이마에 서클만큼 켜질 불 아홉
  { const G = R.GATE, z = G.z; for (const side of [-1, 1]) { s.block(G.x + side * G.half, z, 0, G.high, G.post + 0.25, G.post + 0.25, G.post, G.post, STONE, 0, 0); s.block(G.x + side * G.half, z, 0, 0.9, G.post + 0.6, G.post + 0.6, G.post + 0.45, G.post + 0.45, PALE, 0, 2); }
    s.block(G.x, z, G.high - 1.6, G.high, G.half + 1.6, 0.85, G.half + 1.6, 0.85, PALE); const low = s.ring(G.x, z, 1, G.high, 0, 2).map(p => [G.x + (p[0] - G.x) * (G.half + 2.6), p[1] + 0.5 * Math.pow(Math.abs(p[0] - G.x), 4), z + (p[2] - z) * 1.7] as P), top = s.ring(G.x, z, 1, G.high + 1.5, 0, 2).map(p => [G.x + (p[0] - G.x) * (G.half + 0.6), p[1], z + (p[2] - z) * 0.5] as P);
    s.band(low, top, [G.x, G.high - 20, z], ROOF); s.quad(low[0], low[2], low[4], low[6], [G.x, G.high + 20, z], PALE, 0, 0.55);
    for (let i = 0; i < 9; i++) for (const f of [-1, 1]) s.block(G.x + (i - 4) * 1.15, z + f * 0.9, G.high - 1.1, G.high - 0.5, 0.3, 0.08, 0.3, 0.08, BAND, i + 1, 0); }
  return s;
}

type Eye = { x: number; y: number; z: number };
type Live = { tris: number[]; readonly level: number; step(eye: Eye, hero: { x: number; z: number }): string; show(on: boolean): void; force(n: number): void; lit(circle: number): void };
export type TowerKit = { common: string; uniforms: Record<string, { value: unknown } | null>; edge: Edge }; // field-land의 공통 셰이더와 공용 값
function make(group: { add(o: unknown): void }, phone: boolean, kit: TowerKit) {
  // three.js는 물체를 만들 때마다 Math.random으로 이름표를 짓는다. 씨앗 난수의 차례가 밀려 적의 움직임이 달라지지 않게, 만드는 동안만 다른 난수를 쓴다
  const real = Math.random; let q = 20261224; Math.random = () => (q = q * 48271 % 2147483647) / 2147483647;
  try {
    const head = kit.common + DEPTH, U = { ...kit.uniforms, uFar: { value: new THREE.Vector3(0.1, 400, 340) }, uHazeCap: { value: new THREE.Vector3(R.HAZE.low, R.HAZE.top, R.HIGH) }, uLit: { value: 0 }, uWin: { value: R.LOD.near * (phone ? R.LOD.phone : 1) }, uGlow: { value: new THREE.Vector3(...GLOW) } };
    const stone = new THREE.ShaderMaterial({ uniforms: U, vertexShader: head + vert, fragmentShader: head + frag }), box = new THREE.Group(); box.visible = R.state.on; group.add(box);
    const tris: number[] = [], lods = [0, 1, 2].map(level => { const g = shape(level, kit.edge).build(), m = new THREE.Mesh(g, stone); tris.push(g.index.count / 3); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = level === 0; box.add(m); return m; });
    // 구름 띠 셋: 목을 두른 얇은 판. 아래에서 올려다보면 관과 수정을 가린다
    const C = R.CLOUD, cu = { ...U, uCloud: { value: new THREE.Vector4(R.AT.x, R.AT.z, C.r, 1) }, uHalo: { value: 0 } }, cg = new THREE.BufferGeometry(), cp: number[] = [], ci: number[] = [];
    [0.22, 0.52, 0.82].forEach((t, k) => { const y = C.y0 + (C.y1 - C.y0) * t, at = cp.length / 3; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; cp.push(R.AT.x + Math.sin(a) * C.r, y, R.AT.z + Math.cos(a) * C.r); } cp.push(R.AT.x, y, R.AT.z); for (let i = 0; i < 24; i++) ci.push(at + 24, at + i, at + (i + 1) % 24); void k; });
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('aQ', new THREE.Float32BufferAttribute(new Float32Array(cp.length / 3 * 2), 2)); cg.setIndex(ci);
    const cloud = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: cu, vertexShader: head + cloudVert, fragmentShader: head + cloudFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide })); cloud.frustumCulled = false; cloud.matrixAutoUpdate = false; cloud.renderOrder = 4; box.add(cloud);
    // 수정의 빛: 카메라를 보는 판 하나를 더해 그린다
    const HALO = 34, hg = new THREE.BufferGeometry(), o = [R.AT.x, R.ORB.y, R.AT.z]; hg.setAttribute('position', new THREE.Float32BufferAttribute([...o, ...o, ...o, ...o], 3)); hg.setAttribute('aQ', new THREE.Float32BufferAttribute([-HALO, -HALO, HALO, -HALO, HALO, HALO, -HALO, HALO], 2)); hg.setIndex([0, 1, 2, 0, 2, 3]);
    const halo = new THREE.Mesh(hg, new THREE.ShaderMaterial({ uniforms: { ...U, uCloud: cu.uCloud, uHalo: { value: HALO } }, vertexShader: head + cloudVert, fragmentShader: head + cloudFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.frustumCulled = false; halo.matrixAutoUpdate = false; halo.renderOrder = 5; box.add(halo);
    // 마을 쪽에서만 보인다. 나갈 때는 등 뒤에 있는 문이 카메라를 가리지 않는다.
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(7.6,7.4), new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, fragmentShader: gateFrag,
      vertexShader: `varying vec2 vP; void main() {
        vP = position.xy + vec2(0.,3.7);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`
    }));
    portal.position.set(R.GATE.x,3.7,R.GATE.z);
    box.add(portal);
    let nearGate = false, level = 0, forced = -1;
    return api.live = {
      tris,
      get level() { return level; },
      /* 프레임마다: 그리는 거리, 거리에 맞는 모양, 구름의 짙기. 층계 문에 막 다가섰으면 띄울 한 줄을 돌려준다 */
      step(eye: Eye, hero: { x: number; z: number }): string {
        if (!box.visible) return '';
        U.uFar.value.set(camera.near, camera.far, camera.far * R.DEPTH.from);
        const d = Math.hypot(eye.x - R.AT.x, eye.z - R.AT.z), cut = phone ? R.LOD.phone : 1; level = forced >= 0 ? forced : d < R.LOD.near * cut ? 0 : d < R.LOD.mid ? 1 : 2; lods.forEach((m, i) => { m.visible = i === level; });
        cu.uCloud.value.w = C.least + (1 - C.least) * (1 - Math.min(1, Math.max(0, (d - C.dense) / (C.thin - C.dense))));
        portal.visible = level === 0 && hero.z > R.GATE.z && hero.z - R.GATE.z < 95;
        const near = Math.hypot(hero.x - R.GATE.x, hero.z - R.GATE.z) < R.GATE.near, say = near && !nearGate ? '마탑 층계 문 · 걸어서 고리의 홀로' : ''; nearGate = near; return say;
      },
      show(on: boolean) { box.visible = R.state.on = on; },       // 켜고 끄기: 같은 자리에서 프레임을 견줄 때 쓴다. 기둥의 부딪힘은 들판에 들어갈 때 정해진다
      force(n: number) { forced = n; },                           // 거리와 상관없이 한 모양만 그린다 (-1이면 거리대로). 모양이 바뀌는 곳을 견주는 시험이 쓴다
      lit(circle: number) { U.uLit.value = circle; },             // 서클만큼 고리와 창을 켠다
    };
  } finally { Math.random = real; }
}

const api: { make: typeof make; shape: typeof shape; live: Live | null } = { make, shape, live: null }; // live: 지금 들판에 선 탑 (시험과 켜고 끄기에 쓴다)
export default api;
