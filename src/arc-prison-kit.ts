/* 빙옥 · 봉인 사슬이 그리는 층. 황금 포격의 도구 상자(src/arc-kit.ts)는 건드리지 않고, 그 안의 Layer와 공용 셰이더 문법(arc-common)만 빌려 쓴다.
   층은 일곱: 땅의 서리 원(한 장), 결정면 벽과 지붕(반투명), 사슬 고리, 창의 벽돌 상자, 다이아 파편, 입자, 빛의 눈. 모두 시각만 보고 매 프레임 채운다.
   색은 팔레트(Palette)로 받는다. 받을 그림은 없다: 무늬는 셰이더가 그 자리에서 그린다. */
import COMMON from './shaders/arc-common.glsl';
import CRYSTAL from './shaders/prison-crystal.glsl';
import PANE from './shaders/prison-pane.glsl';
import SHEET from './shaders/prison-sheet.glsl';
import MOTE from './shaders/arc-mote.glsl';
import FLARE from './shaders/arc-flare.glsl';
import ArcKit from './arc-kit.ts';
import ArcScore from './arc-score.ts';
import ArcWarn from './arc-warn.ts';
import type { Palette } from './arc-kit.ts';

const { Layer } = ArcKit;
type Layer = InstanceType<typeof Layer>;
export interface Detail { blocks: number; links: number; panes: number; roof: number; shards: number; motes: number; flares: number; sheet: number }
interface Base { position: Float32Array; size: number; index: number[]; normal?: Float32Array }
const FIELD = 48;

/* 짙은 테·몸·밝은 살·심, 돌빛·모서리 하늘빛·흙·먼지·둘레를 비추는 빛 */
export const ICE: Palette = { deep: [0.035, 0.16, 0.38], body: [0.22, 0.60, 0.98], pale: [0.72, 0.93, 1], core: [0.97, 0.995, 1], stone: [0.10, 0.19, 0.36], rim: [0.58, 0.85, 1], soil: [0.30, 0.34, 0.40], dust: [0.78, 0.87, 0.96], light: [0.50, 0.80, 1] };

const premul = (): object => ({ transparent: true, depthWrite: false, depthTest: true, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
function material(name: string, source: string, defines: Record<string, string>, uniforms: object, look: object = premul()): any {
  return new THREE.RawShaderMaterial({ name: 'prison-' + name, glslVersion: THREE.GLSL3, uniforms, defines, vertexShader: '#define VERT\n' + COMMON + source, fragmentShader: COMMON + source, ...look });
}
function plain(b: Base): any { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position, b.size)); if (b.normal) g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3)); g.setIndex(b.index); g.boundingSphere = new THREE.Sphere(); return g; }

/* ---------------- 바탕이 되는 모양 ---------------- */
const quad = (): Base => ({ position: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), size: 2, index: [0, 1, 2, 0, 2, 3] });
/* 판 하나: (u,v) 0~1 사각 */
const paneQuad = (): Base => ({ position: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), size: 2, index: [0, 1, 2, 0, 2, 3] });
/* 지붕 세모: (0,0) (1,0) (0.5,1) */
const triBase = (): Base => ({ position: new Float32Array([0, 0, 1, 0, 0.5, 1]), size: 2, index: [0, 1, 2] });
/* 가로 nx칸, 세로 ny칸의 판. 좌표는 0~1 (땅 한 장) */
function gridSheet(nx: number, ny: number): Base {
  const position = new Float32Array((nx + 1) * (ny + 1) * 2), index: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = (j * (nx + 1) + i) * 2; position[k] = i / nx; position[k + 1] = j / ny; if (i < nx && j < ny) { const a = j * (nx + 1) + i; index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } } return { position, size: 2, index };
}
function quadFace(pos: number[], nor: number[], idx: number[], a: number[], b: number[], c: number[], d: number[]): void {
  const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
  let nx = u[1]! * v[2]! - u[2]! * v[1]!, ny = u[2]! * v[0]! - u[0]! * v[2]!, nz = u[0]! * v[1]! - u[1]! * v[0]!; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const base = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(p[0]!, p[1]!, p[2]!); nor.push(nx, ny, nz); } idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function triFace(pos: number[], nor: number[], idx: number[], a: number[], b: number[], c: number[]): void {
  const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
  let nx = u[1]! * v[2]! - u[2]! * v[1]!, ny = u[2]! * v[0]! - u[0]! * v[2]!, nz = u[0]! * v[1]! - u[1]! * v[0]!; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const base = pos.length / 3; for (const p of [a, b, c]) { pos.push(p[0]!, p[1]!, p[2]!); nor.push(nx, ny, nz); } idx.push(base, base + 1, base + 2);
}
function addBox(pos: number[], nor: number[], idx: number[], cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void {
  const X0 = cx - hx, X1 = cx + hx, Y0 = cy - hy, Y1 = cy + hy, Z0 = cz - hz, Z1 = cz + hz;
  quadFace(pos, nor, idx, [X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]); quadFace(pos, nor, idx, [X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0]);
  quadFace(pos, nor, idx, [X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1]); quadFace(pos, nor, idx, [X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0]);
  quadFace(pos, nor, idx, [X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0]); quadFace(pos, nor, idx, [X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1]);
}
/* 한 변의 절반이 1인 상자 (창의 벽돌) */
function boxBase(): Base { const pos: number[] = [], nor: number[] = [], idx: number[] = []; addBox(pos, nor, idx, 0, 0, 0, 1, 1, 1); return { position: new Float32Array(pos), normal: new Float32Array(nor), size: 3, index: idx }; }
/* 사슬 고리 하나: 긴 축 y의 네모난 고리 틀(가운데가 비었다). 바깥 반길이 1, 반너비 0.56, 바 두께 0.10, 두께 0.16 */
function linkBase(): Base {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], t = 0.11, w = 0.56, d = 0.16;
  addBox(pos, nor, idx, 0, 1 - t, 0, w, t, d); addBox(pos, nor, idx, 0, -(1 - t), 0, w, t, d); addBox(pos, nor, idx, -(w - t), 0, 0, t, 1 - 2 * t, d); addBox(pos, nor, idx, w - t, 0, 0, t, 1 - 2 * t, d);
  return { position: new Float32Array(pos), normal: new Float32Array(nor), size: 3, index: idx };
}
/* 다이아 조각: 위아래가 뾰족하고 가운데가 네 귀인 8면체 */
function diamondBase(): Base {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], T = [0, 1, 0], D = [0, -1, 0], R0 = [1, 0, 0], R1 = [0, 0, 1], R2 = [-1, 0, 0], R3 = [0, 0, -1], ring = [R0, R1, R2, R3];
  for (let i = 0; i < 4; i++) { const a = ring[i]!, b = ring[(i + 1) % 4]!; triFace(pos, nor, idx, T, a, b); triFace(pos, nor, idx, D, b, a); }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), size: 3, index: idx };
}
/* 이어 붙는 잡음 (arc-kit과 같은 결) */
function noise(): any {
  const N = 128, R = ArcScore.rng(4177), px = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1; for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.56) { const g = Float32Array.from({ length: cells * cells }, R), s = cells / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, w = y * s, i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j, a = fu * fu * (3 - 2 * fu), b = fw * fw * (3 - 2 * fw), q = (p: number, r: number): number => g[(r % cells) * cells + p % cells]!; v[y * N + x]! += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } } let lo = 1e9, hi = -1e9; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let i = 0; i < v.length; i++) px[i * 4 + c] = Math.round((v[i]! - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class PrisonKit {
  readonly group = new THREE.Group(); readonly detail: Detail; readonly u: any; readonly maps: any[];
  readonly spears: Layer; readonly links: Layer; readonly panes: Layer; readonly roof: Layer; readonly shards: Layer; readonly motes: Layer; readonly flares: Layer;
  readonly sheet: any;
  readonly still: Layer[]; readonly layers: Layer[];
  private readonly moving: Layer[]; private heights = new Float32Array(FIELD * FIELD);
  constructor(o: { detail: Detail }) {
    const D = this.detail = o.detail, v3 = (): any => ({ value: new THREE.Vector3() }), v4 = (): any => ({ value: new THREE.Vector4() });
    const field = new THREE.DataTexture(this.heights, FIELD, FIELD, THREE.RedFormat, THREE.FloatType); field.minFilter = field.magFilter = THREE.NearestFilter; field.needsUpdate = true;
    const grain = noise(), marks = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); marks.needsUpdate = true;
    this.maps = [field, grain, marks];
    const U = this.u = {
      uT: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uPal: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uStone: v3(), uRim: v3(), uSoil: v3(), uDust: v3(), uNoise: { value: grain }, uField: { value: field }, uInlay: { value: marks }, uFieldAt: { value: new THREE.Vector4(0, 0, 1, 0) },
      uKey: v3(), uDay: v4(), uFrost: v4(), uWave: v4(), uAt: v3(), uSpan: { value: 1 }, ...ArcWarn.own(),
    } as any;
    this.sheet = new THREE.Mesh(plain(gridSheet(72, D.sheet)), material('sheet', ArcWarn.GLSL + SHEET, {}, U));
    this.sheet.name = 'prison-sheet'; this.sheet.frustumCulled = false; this.sheet.matrixAutoUpdate = false; this.sheet.visible = false; this.sheet.renderOrder = 20;
    this.panes = new Layer('prison-pane', D.panes, 5, paneQuad(), ArcWarn.GLSL + PANE, {}, U, 21);
    this.roof = new Layer('prison-roof', D.roof, 5, triBase(), ArcWarn.GLSL + PANE, {}, U, 21.5);
    this.links = new Layer('prison-link', D.links, 4, linkBase(), ArcWarn.GLSL + CRYSTAL, {}, U, 22.5);
    this.spears = new Layer('prison-spear', D.blocks, 4, boxBase(), ArcWarn.GLSL + CRYSTAL, {}, U, 23);
    this.shards = new Layer('prison-shard', D.shards, 4, diamondBase(), ArcWarn.GLSL + CRYSTAL, {}, U, 24);
    this.motes = new Layer('prison-mote', D.motes, 4, quad(), ArcWarn.GLSL + MOTE, { HAZE_NEAR: '9.0' }, U, 25);
    this.flares = new Layer('prison-flare', D.flares, 3, quad(), ArcWarn.GLSL + FLARE, {}, U, 26);
    this.moving = [this.panes, this.roof, this.links, this.spears, this.shards, this.flares]; this.still = [this.motes]; this.layers = [...this.still, ...this.moving];
    this.group.name = 'prison'; this.group.matrixAutoUpdate = false; this.group.add(this.sheet, ...this.layers.map(l => l.mesh));
  }
  play(t: number): void { for (const l of this.still) l.mesh.visible = l.n > 0 && t >= l.from && t < l.to; }
  paint(p: Palette): void { const U = this.u; [p.deep, p.body, p.pale, p.core].forEach((c, i) => U.uPal.value[i].set(...c)); U.uStone.value.set(...p.stone); U.uRim.value.set(...p.rim); U.uSoil.value.set(...p.soil); U.uDust.value.set(...p.dust); }
  /* 둘레의 땅 높이를 읽어 둔다. 시전할 때 한 번 */
  survey(x: number, z: number, half: number, ground: (x: number, z: number) => number): void { const base = ground(x, z), H = this.heights; for (let j = 0; j < FIELD; j++) for (let i = 0; i < FIELD; i++) H[j * FIELD + i] = ground(x + (i / (FIELD - 1) * 2 - 1) * half, z + (j / (FIELD - 1) * 2 - 1) * half) - base; this.u.uField.value.needsUpdate = true; this.u.uFieldAt.value.set(x, z, half, base); }
  begin(): void { for (const l of this.moving) l.begin(); this.sheet.visible = false; }
  end(): void { for (const l of this.moving) l.end(); }
  /* 층마다 빈 조각 하나를 그리게 둔다. 첫 시전에서 셰이더를 기다리지 않게 */
  prime(): void { this.u.uT.value = -1; const none = new Array(24).fill(0); for (const l of this.layers) { l.begin(); l.put(...none.slice(0, l.stride)); l.end(); } this.sheet.visible = true; }
  clear(): void { for (const l of this.layers) { l.begin(); l.end(); } this.sheet.visible = false; }
  live(): { calls: number; items: number } { const on = this.layers.filter(l => l.mesh.visible); return { calls: on.length + (this.sheet.visible ? 1 : 0), items: on.reduce((n, l) => n + l.n, 0) }; }
  dispose(): void { this.group.removeFromParent(); for (const l of this.layers) l.dispose(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); for (const t of this.maps) t.dispose(); }
}
const ArcPrisonKit = { ICE, make: (o: { detail: Detail }): PrisonKit => new PrisonKit(o) };
export default ArcPrisonKit;
