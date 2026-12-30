/* 큰 마법을 그리는 층: 문양 원판, 룬 후프, 광선, 빛의 창, 공기의 고리, 나선 띠, 빛의 눈, 입자, 땅의 자국, 땅 한 장, 구름.
   층마다 그리기 호출이 하나다. 창과 고리와 입자는 시작할 때 한 번만 올려 보내고(still), 나머지는 보이는 것만 매 프레임 채운다.
   원소를 모른다: 색은 팔레트 네 단계, 문양은 텍스처의 칸으로 정한다. 뇌전 폭풍이나 해일은 팔레트와 부르는 차례만 바꾸면 된다.
   재질과 텍스처는 이 도구 상자의 것이라 시전 하나가 끝났다고 버리지 않는다. dispose()가 한 번에 모두 버린다. */
import COMMON from './shaders/arc-common.glsl';
import SEAL from './shaders/arc-seal.glsl';
import HOOP from './shaders/arc-hoop.glsl';
import BEAM from './shaders/arc-beam.glsl';
import LANCE from './shaders/arc-lance.glsl';
import RING from './shaders/arc-ring.glsl';
import RIBBON from './shaders/arc-ribbon.glsl';
import FLARE from './shaders/arc-flare.glsl';
import MOTE from './shaders/arc-mote.glsl';
import DECAL from './shaders/arc-decal.glsl';
import SHEET from './shaders/arc-sheet.glsl';
import CLOUD from './shaders/arc-cloud.glsl';
import ArcScore from './arc-score.ts';

export type Rgb = readonly [number, number, number];
export interface Palette { deep: Rgb; body: Rgb; pale: Rgb; core: Rgb; dust: Rgb; shade: Rgb; light: Rgb; mist: Rgb }
export const GOLD: Palette = { deep: [0.44, 0.17, 0.02], body: [1, 0.61, 0.12], pale: [1, 0.85, 0.46], core: [1, 0.965, 0.86], dust: [0.74, 0.60, 0.42], shade: [0.20, 0.175, 0.215], light: [1, 0.62, 0.22], mist: [0.76, 0.81, 0.95] };
export interface Detail { depth: number; cloud: number; seals: number; hoops: number; beams: number; ribbons: number; flares: number; decals: number; motes: number; lances: number; rings: number; sheet: number }
interface Vec { x: number; y: number; z: number }

const FIELD = 48; // 높이 지도의 한 변(점)
const premul = (): object => ({ transparent: true, depthWrite: false, depthTest: true, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

/* 같은 모양을 여러 번 그리는 층. begin → put(...) → end */
class Layer {
  readonly mesh: any; readonly data: Float32Array; readonly stride: number; readonly cap: number; n = 0; from = 0; to = Infinity; private buffer: any; private geo: any;
  constructor(name: string, cap: number, vecs: number, base: { position: Float32Array; size: number; index: number[] }, source: string, defines: Record<string, string>, uniforms: object, order: number) {
    this.cap = cap; this.stride = vecs * 4; this.data = new Float32Array(cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base.position, base.size)); g.setIndex(base.index); g.boundingSphere = new THREE.Sphere(); // 화면 밖을 가리지 않으므로 재지 않는다 (자리가 2성분이라 재면 NaN이 된다)
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride); this.buffer.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < vecs; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, material(name, source, defines, uniforms)); this.mesh.name = 'arc-' + name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.renderOrder = order;
  }
  begin(): void { this.n = 0; }
  /* 자리가 없으면 그리지 않는다. 먼저 넣은 것이 이긴다 */
  put(...v: number[]): void { if (this.n >= this.cap) return; this.data.set(v, this.n++ * this.stride); }
  end(): void { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.n * this.stride); this.buffer.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); this.mesh.material.dispose(); }
}
function material(name: string, source: string, defines: Record<string, string>, uniforms: object): any {
  return new THREE.RawShaderMaterial({ name: 'arc-' + name, glslVersion: THREE.GLSL3, uniforms, defines, vertexShader: '#define VERT\n' + COMMON + source, fragmentShader: COMMON + source, ...premul() });
}

/* ---------------- 바탕이 되는 모양 ---------------- */
const quad = (z = false, y0 = -1): { position: Float32Array; size: number; index: number[] } => ({ position: new Float32Array(z ? [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0] : [-1, y0, 1, y0, 1, 1, -1, 1]), size: z ? 3 : 2, index: [0, 1, 2, 0, 2, 3] });
/* 가로 nx칸, 세로 ny칸의 판. 좌표는 x0~x1, y0~y1 */
function grid(nx: number, ny: number, x0: number, x1: number, y0: number, y1: number): { position: Float32Array; size: number; index: number[] } {
  const position = new Float32Array((nx + 1) * (ny + 1) * 2), index: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = (j * (nx + 1) + i) * 2; position[k] = x0 + (x1 - x0) * i / nx; position[k + 1] = y0 + (y1 - y0) * j / ny; if (i < nx && j < ny) { const a = j * (nx + 1) + i; index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } } return { position, size: 2, index };
}
/* 이어 붙는 잡음. 채널마다 다른 결. 128×128이면 충분하다 (셰이더가 여러 크기로 겹쳐 읽는다) */
function noise(): any {
  const N = 128, R = ArcScore.rng(4177), px = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1; for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.56) { const g = Float32Array.from({ length: cells * cells }, R), s = cells / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, w = y * s, i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j, a = fu * fu * (3 - 2 * fu), b = fw * fw * (3 - 2 * fw), q = (p: number, r: number): number => g[(r % cells) * cells + p % cells]!; v[y * N + x]! += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } } let lo = 1e9, hi = -1e9; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let i = 0; i < v.length; i++) px[i * 4 + c] = Math.round((v[i]! - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

class Kit {
  readonly group = new THREE.Group(); readonly detail: Detail;
  readonly u: any; readonly seals: Layer; readonly hoops: Layer; readonly beams: Layer; readonly ribbons: Layer; readonly flares: Layer; readonly decals: Layer; readonly motes: Layer; readonly lances: Layer; readonly rings: Layer; readonly sheet: any; readonly cloud: any;
  private owned: any[]; private heights = new Float32Array(FIELD * FIELD);
  constructor(o: { seal: any; runes: any; detail: Detail }) {
    const D = this.detail = o.detail, v3 = (): any => ({ value: new THREE.Vector3() }), v4 = (): any => ({ value: new THREE.Vector4() }), field = new THREE.DataTexture(this.heights, FIELD, FIELD, THREE.RedFormat, THREE.FloatType), grain = noise();
    field.minFilter = field.magFilter = THREE.NearestFilter; field.needsUpdate = true; this.owned = [field, grain, o.seal, o.runes];
    const U = this.u = { uT: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uPal: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uDust: v3(), uMist: v3(), uSurge: { value: 0 }, uShade: v3(), uSun: v3(), uNoise: { value: grain }, uField: { value: field }, uFieldAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uSeal: { value: o.seal }, uRunes: { value: o.runes },
      uMark: v4(), uCrack: v4(), uWave: v4(), uAt: v3(), uSpan: { value: 1 }, uRoom: { value: 1 }, uCloud: v4(), uTurn: v4() } as any;
    const cloudU = { ...U, uAt: v4() }; const deep = { DEPTH: String(D.depth) };
    this.cloud = new THREE.Mesh(plain(grid(24, 24, -1, 1, -1, 1)), material('cloud', CLOUD, { LAYERS: String(D.cloud) }, cloudU)); this.sheet = new THREE.Mesh(plain(grid(72, D.sheet, 0, 1, 0, 1)), material('sheet', SHEET, {}, U)); this.sheet.material.side = THREE.DoubleSide;
    [this.cloud, this.sheet].forEach((m, i) => { m.name = i ? 'arc-sheet' : 'arc-cloud'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 20 + i; });
    this.decals = new Layer('decal', D.decals, 2, grid(8, 8, -1, 1, -1, 1), DECAL, {}, U, 22); this.hoops = new Layer('hoop', D.hoops, 4, grid(96, 1, 0, 1, -1, 1), HOOP, {}, U, 23); this.seals = new Layer('seal', D.seals, 5, quad(true), SEAL, deep, U, 24);
    this.ribbons = new Layer('ribbon', D.ribbons, 5, grid(1, 72, -1, 1, 0, 1), RIBBON, {}, U, 27); this.beams = new Layer('beam', D.beams, 4, quad(false, 0), BEAM, {}, U, 26); this.lances = new Layer('lance', D.lances, 4, quad(false, 0), LANCE, {}, U, 25.5); this.rings = new Layer('ring', D.rings, 4, grid(D.sheet, 1, 0, 1, -1, 1), RING, {}, U, 25); this.motes = new Layer('mote', D.motes, 4, quad(), MOTE, {}, U, 27.5); this.flares = new Layer('flare', D.flares, 3, quad(), FLARE, {}, U, 28);
    this.moving = [this.decals, this.hoops, this.seals, this.ribbons, this.beams, this.flares]; this.still = [this.rings, this.lances, this.motes]; this.layers = [...this.moving, ...this.still];
    this.group.name = 'arc'; this.group.matrixAutoUpdate = false; this.group.add(this.cloud, this.sheet, ...this.layers.map(l => l.mesh));
  }
  /* 매 프레임 채우는 층과, 시작할 때 한 번만 채우는 층. 뒤의 것은 제 시간(from~to)에만 보인다 */
  private readonly moving: Layer[]; readonly still: Layer[]; readonly layers: Layer[];
  play(t: number): void { for (const l of this.still) l.mesh.visible = l.n > 0 && t >= l.from && t < l.to; }
  /* 색과 햇빛의 방향 */
  paint(p: Palette, sun: Vec): void { const U = this.u; [p.deep, p.body, p.pale, p.core].forEach((c, i) => U.uPal.value[i].set(...c)); U.uDust.value.set(...p.dust); U.uMist.value.set(...p.mist); U.uShade.value.set(...p.shade); U.uSun.value.set(sun.x, sun.y, sun.z).normalize(); }
  /* 둘레의 땅 높이를 읽어 둔다. 시전할 때 한 번 */
  survey(x: number, z: number, half: number, ground: (x: number, z: number) => number): void { const base = ground(x, z), H = this.heights; for (let j = 0; j < FIELD; j++) for (let i = 0; i < FIELD; i++) H[j * FIELD + i] = ground(x + (i / (FIELD - 1) * 2 - 1) * half, z + (j / (FIELD - 1) * 2 - 1) * half) - base; this.u.uField.value.needsUpdate = true; this.u.uFieldAt.value.set(x, z, half, base); }
  begin(): void { for (const l of this.moving) l.begin(); this.cloud.visible = this.sheet.visible = false; }
  end(): void { for (const l of this.moving) l.end(); }
  /* 아무것도 그리지 않는다. 버리지는 않는다 */
  clear(): void { for (const l of this.layers) { l.begin(); l.end(); } this.cloud.visible = this.sheet.visible = false; }
  /* 지금 그리는 것의 수. 0이면 화면에 남은 것이 없다 */
  live(): { calls: number; items: number } { const on = this.layers.filter(l => l.mesh.visible); return { calls: on.length + (this.cloud.visible ? 1 : 0) + (this.sheet.visible ? 1 : 0), items: on.reduce((n, l) => n + l.n, 0) }; }
  dispose(): void { this.group.removeFromParent(); for (const l of this.layers) l.dispose(); for (const m of [this.cloud, this.sheet]) { m.geometry.dispose(); m.material.dispose(); } for (const t of this.owned) t.dispose(); }
}
function plain(b: { position: Float32Array; size: number; index: number[] }): any { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position, b.size)); g.setIndex(b.index); g.boundingSphere = new THREE.Sphere(); return g; }

/* 문양 텍스처를 받는다. 실패하면 거절한다. 부르는 쪽이 다시 받게 한다 */
async function load(url: string, wrap = false, sharp = 4): Promise<any> {
  const img: HTMLImageElement = await new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => no(Error('문양을 받지 못했다: ' + url)); i.src = url; }); if (img.decode) await img.decode();
  const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = sharp; t.needsUpdate = true; return t;
}

const ArcKit = { GOLD, load, make: (o: { seal: any; runes: any; detail: Detail }): Kit => new Kit(o) };
export type ArcKitBox = Kit;
export default ArcKit;
