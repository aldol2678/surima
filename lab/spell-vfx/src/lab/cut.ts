/* 가르기 표적: 벤 면을 따라 둘로 나뉘는 돌기둥. 게임에서는 본편의 가르기 물리가 하는 일이라 시험장에만 있다. */
export interface Plane { x: number; y: number; z: number; d: number } // n·p = d (기둥 자리 기준)
type P3 = [number, number, number];
const box = (hx: number, y0: number, y1: number, hz: number): P3[][] => { const v = (a: number, y: number, c: number): P3 => [a * hx, y, c * hz]; return [[v(1, y0, 1), v(1, y0, -1), v(1, y1, -1), v(1, y1, 1)], [v(-1, y0, -1), v(-1, y0, 1), v(-1, y1, 1), v(-1, y1, -1)], [v(-1, y1, 1), v(1, y1, 1), v(1, y1, -1), v(-1, y1, -1)], [v(-1, y0, -1), v(1, y0, -1), v(1, y0, 1), v(-1, y0, 1)], [v(-1, y0, 1), v(1, y0, 1), v(1, y1, 1), v(-1, y1, 1)], [v(1, y0, -1), v(-1, y0, -1), v(-1, y1, -1), v(1, y1, -1)]]; };
const STONES: { faces: P3[][]; c: number }[] = [{ faces: box(0.62, 0, 0.42, 0.62), c: 0.82 }, { faces: box(0.5, 0.42, 1.2, 0.5), c: 1 }, { faces: box(0.49, 1.2, 1.92, 0.5), c: 0.9 }, { faces: box(0.5, 1.92, 2.6, 0.48), c: 1.05 }, { faces: box(0.6, 2.6, 2.92, 0.6), c: 0.86 }];

/* 볼록한 덩이를 면의 한쪽만 남기고, 드러난 단면도 돌려준다 */
function slice(faces: P3[][], n: Plane, side: number): { faces: P3[][]; cap: P3[] } {
  const at = (p: P3): number => side * (p[0] * n.x + p[1] * n.y + p[2] * n.z - n.d), out: P3[][] = [], rim: P3[] = [];
  for (const f of faces) { const g: P3[] = []; f.forEach((a, i) => { const b = f[(i + 1) % f.length] as P3, u = at(a), v = at(b); if (u >= 0) g.push(a); if (u * v < 0) { const t = u / (u - v), m: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; g.push(m); rim.push(m); } }); if (g.length > 2) out.push(g); }
  if (rim.length < 3) return { faces: out, cap: [] };
  const c: P3 = [0, 1, 2].map(i => rim.reduce((s, p) => s + (p[i] as number), 0) / rim.length) as P3, a: P3 = Math.abs(n.y) < 0.9 ? [n.z, 0, -n.x] : [1, 0, 0], b: P3 = [n.y * a[2] - n.z * a[1], n.z * a[0] - n.x * a[2], n.x * a[1] - n.y * a[0]], ang = (p: P3): number => Math.atan2((p[0] - c[0]) * b[0] + (p[1] - c[1]) * b[1] + (p[2] - c[2]) * b[2], (p[0] - c[0]) * a[0] + (p[1] - c[1]) * a[1] + (p[2] - c[2]) * a[2]);
  return { faces: out, cap: rim.sort((p, q) => side * (ang(q) - ang(p))) };
}
export function cutTarget(): any {
  const L = FieldLand, C = L.C, group = new THREE.Group(), glow = { value: 0 }, capMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uHot: glow, uNight: { value: 0 } }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uHot, uNight; varying vec3 vP; void main() { vec3 g = floor(vP * 16.0); float n = fract(sin(dot(g, vec3(12.99, 78.23, 37.72))) * 437.58); vec3 c = mix(vec3(0.90, 0.86, 0.84) * (0.9 + 0.16 * n), vec3(0.17, 0.18, 0.25), uNight * 0.8); gl_FragColor = vec4(mix(c, vec3(0.93, 0.86, 1.0) * (0.86 + 0.14 * n), uHot), 1.0); }' });
  const solid = (list: { faces: P3[][]; c: number }[]): any => { L.seed(9); const g = new L.G(); for (const s of list) for (const f of s.faces) for (let i = 1; i + 1 < f.length; i++) g.tri(f[0], f[i], f[i + 1], g.tone(C.stone.map((v: number) => v * s.c), 0.05), {}); return g.build(); };
  const capGeo = (list: P3[][]): any => { const p: number[] = []; for (const f of list) for (let i = 1; i + 1 < f.length; i++) p.push(...(f[0] as P3), ...(f[i] as P3), ...(f[i + 1] as P3)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };
  const one = L.batch(DungeonView.kit, [new L.G().box(0, 0, 0, 0.001, 0.001, 0.001, C.stone)], 1).b.material.clone(); one.defines = {}; one.uniforms = { ...L.U }; // 들판의 돌 재질 그대로 (묶지 않은 것)
  const halves = [0, 1].map(() => { const g = new THREE.Group(), body = new THREE.Mesh(solid(STONES), one), cap = new THREE.Mesh(capGeo([]), capMat); g.add(body, cap); group.add(g); return { g, body, cap }; }), n = { x: 0, y: 1, z: 0, d: 0 }; halves[1]!.g.visible = false; let t = -1, slide = { x: 0, y: 0, z: 0 };
  const show = (h: any, faces: { faces: P3[][]; c: number }[], caps: P3[][]): void => { h.body.geometry.dispose(); h.cap.geometry.dispose(); h.body.geometry = solid(faces); h.cap.geometry = capGeo(caps); };
  return {
    group, mat: capMat, get cut() { return t; },
    whole(): void { t = -1; glow.value = 0; show(halves[0], STONES, []); halves[1]!.g.visible = false; halves[1]!.g.position.set(0, 0, 0); },
    slice(p: Plane, way: { x: number; y: number; z: number }): void { Object.assign(n, p); slide = way; t = 0; const s = n.y < 0 ? -1 : 1; [-s, s].forEach((side, i) => { const caps: P3[][] = [], list = STONES.map(q => { const r = slice(q.faces, n, side); if (r.cap.length) caps.push(r.cap); return { faces: r.faces, c: q.c }; }); show(halves[i], list, caps); }); halves[1]!.g.visible = true; },
    /* 벤 지 0.3초가 지나야 위쪽이 제 무게로 미끄러진다. 단면이 보이도록 벤 줄을 따라 옆으로 내려간다 */
    step(dt: number): void { if (t < 0) return; t += dt; const k = Math.min(1, Math.max(0, t - 0.3) / 1.05), far = 0.85 * k * k * (3 - 2 * k); halves[1]!.g.position.set(slide.x * far, slide.y * far, slide.z * far); glow.value = t < 0.07 ? 0 : Math.max(0, 1 - Math.max(0, t - 1.4) / 2.6); },
  };
}
