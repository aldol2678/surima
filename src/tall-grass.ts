/* 숨는 풀숲의 그림. 자리는 규칙(FieldRules.GRASS, grassIn)이 정하고, 여기서는 그 안을 허리 높이의 풀로 채운다.
   풀숲마다 메시가 하나라 화면 밖의 것은 그리지 않는다. 셰이더는 src/shaders/tall-grass.*.glsl */
import vert from './shaders/tall-grass.vert.glsl';
import frag from './shaders/tall-grass.frag.glsl';
export type GrassKit = {
  patches: readonly (readonly number[])[]; inside(x: number, z: number): number; random(): number; phone: boolean; uniforms: Record<string, { value: unknown }>;
  head: string; body: string; out: string; // field-land의 공통 셰이더 조각: 정점 앞, 색 앞, 색 맞춤
};
const FAR = 85, HIGH = 1.32; // 이보다 멀면 그리지 않는다(m). 셰이더가 그 전에 땅으로 낮춘다 · 풀의 높이(m). 주인공(1.8 m)의 가슴까지 온다
const THIN = { from: 10, to: 55, least: 0.2 }, LEVEL = [0.7, 1, 1]; // 멀수록 포기를 줄이고 셰이더가 그만큼 넓힌다 · 품질 낮음, 보통, 높음

function tuft(random: () => number) { // 풀 한 포기: 휜 잎 다섯과 이삭 둘
  const pos: number[] = [], up: number[] = [], head: number[] = [], idx: number[] = [], rr = (a: number, b: number) => a + (b - a) * random();
  for (let b = 0; b < 7; b++) {
    const ear = b > 4, a = b * 2.4, l = 0.06 + 0.035 * b, x = Math.sin(a) * l, z = Math.cos(a) * l, w = ear ? 0.012 : rr(0.034, 0.052), t = a + rr(-0.8, 0.8), h = ear ? rr(0.95, 1.12) : rr(0.62, 1), lean = ear ? rr(0.06, 0.16) : rr(0.14, 0.4), c = Math.cos(t), s = Math.sin(t), k = pos.length / 3;
    const at = (y: number, wide: number, out: number, u: number, e: number) => { for (const q of wide ? [-1, 1] : [0]) { pos.push(x + s * out + c * wide * q, y, z - c * out + s * wide * q); up.push(u); head.push(e); } };
    at(0, w, 0, 0, 0);
    if (!ear) { at(h * 0.55, w * 0.8, lean * 0.32, 0.55, 0); at(h, 0, lean, 1, 0); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4); }
    else { at(h * 0.84, w, lean * 0.75, 0.84, 0); at(h * 0.92, 0.04, lean * 0.88, 0.92, 1); at(h * 1.12, 0, lean * 1.15, 1, 1); for (const i of [0, 2]) idx.push(k + i, k + i + 1, k + i + 2, k + i + 2, k + i + 1, k + i + 3); idx.push(k + 4, k + 5, k + 6); }
  }
  return { pos, up, head, idx };
}

function makeTallGrass(group: { add(o: unknown): void }, kit: GrassKit) {
  const shape = tuft(kit.random), base = { position: new THREE.Float32BufferAttribute(shape.pos, 3), aU: new THREE.Float32BufferAttribute(shape.up, 1), aHead: new THREE.Float32BufferAttribute(shape.head, 1) };
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: kit.uniforms, vertexShader: kit.head + vert, fragmentShader: kit.body + frag.replace('//OUT', kit.out) });
  const gap = kit.phone ? 0.38 : 0.28, meshes = kit.patches.map(([px, pz, r]) => {
    const all: number[][] = [], n = Math.ceil((r + 1) / gap), mine = (x: number, z: number) => kit.patches.every(([a, b]) => Math.hypot(x - a, z - b) >= Math.hypot(x - px, z - pz)); // 맞닿은 풀숲에 두 번 심지 않는다
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = px + (i + (j & 1) * 0.5 + (kit.random() - 0.5) * 0.7) * gap, z = pz + (j * 0.87 + (kit.random() - 0.5) * 0.7) * gap, d = kit.inside(x, z); if (d < 0 || !mine(x, z)) continue;
      all.push([x, z, HIGH * (0.72 + 0.28 * Math.min(1, d / 0.8)) * (0.84 + 0.3 * kit.random()), kit.random()]);
    }
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(kit.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } // 앞에서부터 덜 그려도 고르게 성기도록 섞는다
    const list = all.flat();
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(shape.idx); for (const [k, a] of Object.entries(base)) g.setAttribute(k, a); g.setAttribute('iG', new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); g.instanceCount = list.length / 4;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(px, 0.8, pz), r + 2); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; group.add(m); return { m, g, x: px, z: pz, n: all.length };
  });
  return { count: meshes.reduce((n, o) => n + o.n, 0), step(x: number, z: number, level = 1) { for (const o of meshes) { const d = Math.hypot(o.x - x, o.z - z); o.m.visible = d < FAR; o.g.instanceCount = Math.ceil(o.n * LEVEL[level] * (1 - (1 - THIN.least) * Math.min(1, Math.max(0, (d - THIN.from) / (THIN.to - THIN.from))))); } } };
}

export default { FAR, HIGH, makeTallGrass };
