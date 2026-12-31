/* 빙결 균열(절대영도)의 도구 상자. 층마다 그리기 호출이 하나다: 서리 균열(ground ribbon), 빙하 결정(ice), 다이아 파편(shard),
   찬 안개(mist), 서리 불티(spark), 빛의 눈(glow). 받을 그림이 없다: 잡음은 그 자리에서 만든다.
   시전 하나가 끝났다고 버리지 않으며 dispose()가 한 번에 모두 버린다. 색은 Palette가 정한다. */
import COMMON from './shaders/glacier-common.glsl';
import ICE from './shaders/glacier-ice.glsl';
import SHARD from './shaders/glacier-shard.glsl';
import CRACK from './shaders/glacier-crack.glsl';
import MIST from './shaders/glacier-mist.glsl';
import SPARK from './shaders/glacier-spark.glsl';
import GLOW from './shaders/glacier-glow.glsl';
import ArcScore from './arc-score.ts';
import ArcWarn from './arc-warn.ts';

export type Rgb = readonly [number, number, number];
export interface Palette { deep: Rgb; body: Rgb; pale: Rgb; core: Rgb; light: Rgb; veil: Rgb } // veil: 화면을 누르는 어둠의 빛깔
/* 빙하의 빛깔: 짙은 물빛 → 푸른 얼음 → 연한 서리 → 흰 심. light는 마법이 주변을 비추는 빛 */
export const GLACIER: Palette = { deep: [0.22, 0.48, 0.72], body: [0.42, 0.72, 0.92], pale: [0.84, 0.96, 1], core: [1, 1, 1], light: [0.52, 0.80, 1], veil: [0.34, 0.48, 0.58] };
export interface Detail { ice: number; shard: number; crack: number; mist: number; spark: number; glow: number }
export type Quat = readonly [number, number, number, number];
interface Base { position: Float32Array; normal?: Float32Array; size: number; index: number[] }

const premul = (depthWrite: boolean): object => ({ transparent: true, depthWrite, depthTest: true, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

/* 같은 모양을 여러 번 그리는 층. begin → put(...) → end */
export class Layer {
  readonly mesh: any; readonly data: Float32Array; readonly stride: number; readonly cap: number; n = 0; lost = 0; from = 0; to = Infinity; private buffer: any; private geo: any;
  constructor(name: string, cap: number, vecs: number, base: Base, source: string, uniforms: object, order: number, look: object) {
    this.cap = cap; this.stride = vecs * 4; this.data = new Float32Array(cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base.position, base.size)); if (base.normal) g.setAttribute('normal', new THREE.BufferAttribute(base.normal, 3)); g.setIndex(base.index); g.boundingSphere = new THREE.Sphere();
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride); this.buffer.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < vecs; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ name: 'glacier-' + name, glslVersion: THREE.GLSL3, uniforms, vertexShader: '#define VERT\n' + COMMON + ArcWarn.GLSL + source, fragmentShader: COMMON + ArcWarn.GLSL + source, ...look }));
    this.mesh.name = 'glacier-' + name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.renderOrder = order;
  }
  begin(): void { this.n = 0; }
  put(...v: number[]): void { if (this.n >= this.cap) { this.lost++; return; } this.data.set(v, this.n++ * this.stride); }
  end(): void { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.n * this.stride); this.buffer.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); this.mesh.material.dispose(); }
}

/* ---------------- 바탕이 되는 모양 ---------------- */
const quad = (): Base => ({ position: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), size: 2, index: [0, 1, 2, 0, 2, 3] });
/* 균열 한 토막: x 0→1(길이), y -1→1(너비) */
const ribbon = (): Base => ({ position: new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), size: 2, index: [0, 1, 2, 0, 2, 3] });
function face(pos: number[], nor: number[], idx: number[], a: number[], b: number[], c: number[], axisX: number, axisZ: number): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const mx = (a[0]! + b[0]! + c[0]!) / 3 - axisX, mz = (a[2]! + b[2]! + c[2]!) / 3 - axisZ;
  if (nx * mx + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const k = pos.length / 3; for (const p of [a, b, c]) { pos.push(p[0]!, p[1]!, p[2]!); nor.push(nx, ny, nz); } idx.push(k, k + 1, k + 2);
}
/* 빙하 결정: 각진 육각 기둥(밑 -0.12 ~ 0.68) + 비스듬한 뾰족한 끝(1.04). 반지름은 칸마다 조금씩 다르다 */
function crystal(): Base {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], N = 6, R = [1.0, 0.84, 1.04, 0.86, 1.02, 0.88];
  const ring = (y: number, k: number): number[][] => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, r = R[i]! * k; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const B = ring(-0.12, 1.0), M = ring(0.68, 0.86), T = [0.05, 1.04, 0.03];
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; face(pos, nor, idx, B[i]!, B[j]!, M[j]!, 0, 0); face(pos, nor, idx, B[i]!, M[j]!, M[i]!, 0, 0); face(pos, nor, idx, M[i]!, M[j]!, T, 0, 0); }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), size: 3, index: idx };
}
/* 다이아 파편: 위 꼭짓점(1.0) · 가운데 고리(0.16, 반지름 1) · 아래 꼭짓점(-0.72) */
function diamond(): Base {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], T = [0, 1, 0], B = [0, -0.72, 0], R = [[1, 0.16, 0], [0, 0.16, 1], [-1, 0.16, 0], [0, 0.16, -1]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(pos, nor, idx, T, R[i]!, R[j]!, 0, 0); face(pos, nor, idx, B, R[j]!, R[i]!, 0, 0); }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), size: 3, index: idx };
}
/* 이어 붙는 잡음. 채널마다 다른 결 (ArcKit과 같은 씨앗) */
function noise(): any {
  const N = 128, R = ArcScore.rng(4177), px = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1; for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.56) { const g = Float32Array.from({ length: cells * cells }, R), s = cells / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, w = y * s, i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j, a = fu * fu * (3 - 2 * fu), b = fw * fw * (3 - 2 * fw), q = (p: number, r: number): number => g[(r % cells) * cells + p % cells]!; v[y * N + x]! += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } } let lo = 1e9, hi = -1e9; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let i = 0; i < v.length; i++) px[i * 4 + c] = Math.round((v[i]! - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

class GlacierKit {
  readonly group = new THREE.Group(); readonly detail: Detail; readonly u: any; readonly maps: any[];
  readonly ice: Layer; readonly shard: Layer; readonly crack: Layer; readonly mist: Layer; readonly spark: Layer; readonly glow: Layer; readonly layers: Layer[];
  constructor(o: { detail: Detail }) {
    const D = this.detail = o.detail, v3 = (): any => ({ value: new THREE.Vector3() }), grain = noise(); this.maps = [grain];
    const U = this.u = { uT: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uCalm: { value: 0 }, uTwilight: { value: 1 }, uPal: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uAmb: v3(), uLit: v3(), uKeyDir: v3(), uNoise: { value: grain }, ...ArcWarn.own() } as any;
    this.crack = new Layer('crack', D.crack, 4, ribbon(), CRACK, U, 21, premul(false));
    this.ice = new Layer('ice', D.ice, 4, crystal(), ICE, U, 22, premul(true));
    this.shard = new Layer('shard', D.shard, 4, diamond(), SHARD, U, 23, premul(false));
    this.mist = new Layer('mist', D.mist, 4, quad(), MIST, U, 25, premul(false));
    this.spark = new Layer('spark', D.spark, 4, quad(), SPARK, U, 26, premul(false));
    this.glow = new Layer('glow', D.glow, 4, quad(), GLOW, U, 27, premul(false));
    this.layers = [this.crack, this.ice, this.shard, this.mist, this.spark, this.glow];
    this.group.name = 'glacier'; this.group.matrixAutoUpdate = false; this.group.add(...this.layers.map(l => l.mesh));
  }
  paint(p: Palette): void { const U = this.u; [p.deep, p.body, p.pale, p.core].forEach((c, i) => U.uPal.value[i].set(c[0], c[1], c[2])); }
  /* 해의 방향과 황혼의 정도에 맞춰 얼음이 받는 빛을 정한다 */
  light(twilight: number, calm: boolean, sun: Rgb): void {
    const U = this.u, tw = Math.max(0, Math.min(1, twilight)), mix = (a: number, b: number): number => a + (b - a) * tw;
    U.uTwilight.value = tw; U.uCalm.value = calm ? 1 : 0; U.uGlow.value = calm ? 0.55 : 1;
    U.uAmb.value.set(mix(0.60, 0.22), mix(0.62, 0.30), mix(0.64, 0.52));
    U.uLit.value.set(mix(0.52, 0.34), mix(0.50, 0.44), mix(0.46, 0.66));
    const kx = sun[0] * 0.75, ky = sun[1] * 0.75 + 0.95, kz = sun[2] * 0.75, l = Math.hypot(kx, ky, kz) || 1;
    U.uKeyDir.value.set(kx / l, ky / l, kz / l);
  }
  begin(): void { for (const l of this.layers) l.begin(); }
  end(): void { for (const l of this.layers) l.end(); }
  /* 층마다 빈 조각 하나를 그리게 둔다. 화면 밖에 접혀 보이지 않지만, 그림 장치는 이때 채비를 마친다 */
  prime(): void { this.u.uT.value = -1; const none = new Array(16).fill(0); for (const l of this.layers) { l.begin(); l.put(...none.slice(0, l.stride)); l.end(); } }
  clear(): void { for (const l of this.layers) { l.begin(); l.end(); } }
  live(): { calls: number; items: number } { const on = this.layers.filter(l => l.mesh.visible); return { calls: on.length, items: on.reduce((n, l) => n + l.n, 0) }; }
  dispose(): void { this.group.removeFromParent(); for (const l of this.layers) l.dispose(); for (const t of this.maps) t.dispose(); }
}

const ArcGlacierKit = { GLACIER, make: (o: { detail: Detail }): GlacierKit => new GlacierKit(o) };
export type ArcGlacierKitBox = GlacierKit;
export default ArcGlacierKit;
