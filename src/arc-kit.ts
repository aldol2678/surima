/* 큰 마법을 그리는 층: 벽돌, 달빛 기둥, 빛의 눈, 입자, 땅 한 장, 달무리. 층마다 그리기 호출이 하나다.
   벽돌과 입자는 시작할 때 한 번만 올려 보내고(still), 나머지는 보이는 것만 매 프레임 채운다. 벽돌은 비치지 않는 몸이라 서로를 가리고, 겹쳐도 칠하는 값이 늘지 않는다.
   원소를 모른다: 색은 팔레트가, 모양은 벽돌공(src/arc-mason.ts)이 정한다. 뇌전 폭풍이나 해일은 팔레트와 쌓는 모양만 바꾸면 된다.
   받을 그림이 없다. 무늬는 src/arc-inlay.ts가 그 자리에서 굽는다. 재질과 텍스처는 이 도구 상자의 것이라 시전 하나가 끝났다고 버리지 않는다. dispose()가 한 번에 모두 버린다. */
import COMMON from './shaders/arc-common.glsl';
import BRICK from './shaders/arc-brick.glsl';
import BEAM from './shaders/arc-beam.glsl';
import FLARE from './shaders/arc-flare.glsl';
import MOTE from './shaders/arc-mote.glsl';
import SHEET from './shaders/arc-sheet.glsl';
import HALO from './shaders/arc-halo.glsl';
import ArcInlay from './arc-inlay.ts';
import ArcScore from './arc-score.ts';
import ArcWarn from './arc-warn.ts';

export type Rgb = readonly [number, number, number];
/* deep·body·pale·core 빛의 네 단계, stone 벽돌의 돌빛, rim 돌의 모서리에 걸리는 하늘빛, soil 땅, dust 먼지, light 둘레를 비추는 빛 */
export interface Palette { deep: Rgb; body: Rgb; pale: Rgb; core: Rgb; stone: Rgb; rim: Rgb; soil: Rgb; dust: Rgb; light: Rgb }
export const MOON: Palette = { deep: [0.46, 0.20, 0.03], body: [0.98, 0.65, 0.17], pale: [1, 0.86, 0.50], core: [1, 0.97, 0.88], stone: [0.105, 0.135, 0.335], rim: [0.42, 0.56, 1], soil: [0.30, 0.25, 0.20], dust: [0.66, 0.58, 0.50], light: [1, 0.68, 0.30] };
export interface Detail { bricks: number; groups: number; beams: number; flares: number; motes: number; sheet: number }
interface Vec { x: number; y: number; z: number }
interface Base { position: Float32Array; size: number; index: number[]; normal?: Float32Array }
export type Quat = readonly [number, number, number, number];
/* 마법 하나만 쓰는 층. defines는 모든 층의 셰이더에 켜 줄 갈래, uniforms는 함께 쓰는 값, sheets는 한 장짜리 그림, layers는 여러 번 그리는 층(시작할 때 한 번만 채운다)이다
   그 마법을 칸에 넣은 때에만 만들고 엮는다. 넣지 않으면 다른 마법의 셰이더는 한 글자도 달라지지 않는다 */
export interface More { defines: Record<string, string>; uniforms: () => Record<string, { value: any }>; sheets: { name: string; source: string; shape: 'screen' | 'quad' | 'polar'; order: number; defines?: Record<string, string>; rings?: number }[]; layers: { name: string; source: string; cap: number; vecs: number; along: number; order: number }[] }

const FIELD = 48; // 높이 지도의 한 변(점)
const premul = (): object => ({ transparent: true, depthWrite: false, depthTest: true, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
/* 비치지 않는 몸. 둘레를 누르는 어둠 뒤에 그려야 하므로 순서는 비치는 것들 사이에 둔다 */
const solid = (): object => ({ transparent: true, depthWrite: true, depthTest: true, toneMapped: false, side: THREE.FrontSide, blending: THREE.NoBlending });

/* 같은 모양을 여러 번 그리는 층. begin → put(...) → end */
export class Layer {
  readonly mesh: any; readonly data: Float32Array; readonly stride: number; readonly cap: number; n = 0; lost = 0; from = 0; to = Infinity; private buffer: any; private geo: any;
  constructor(name: string, cap: number, vecs: number, base: Base, source: string, defines: Record<string, string>, uniforms: object, order: number, look: object = premul()) {
    this.cap = cap; this.stride = vecs * 4; this.data = new Float32Array(cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base.position, base.size)); if (base.normal) g.setAttribute('normal', new THREE.BufferAttribute(base.normal, 3)); g.setIndex(base.index); g.boundingSphere = new THREE.Sphere(); // 화면 밖을 가리지 않으므로 재지 않는다 (자리가 2성분이라 재면 NaN이 된다)
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride); this.buffer.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < vecs; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, material(name, source, defines, uniforms, look)); this.mesh.name = 'arc-' + name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.renderOrder = order;
  }
  begin(): void { this.n = 0; }
  /* 자리가 없으면 그리지 않는다. 먼저 넣은 것이 이기고, 빠진 수는 lost에 남는다 */
  put(...v: number[]): void { if (this.n >= this.cap) { this.lost++; return; } this.data.set(v, this.n++ * this.stride); }
  end(): void { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.n * this.stride); this.buffer.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); this.mesh.material.dispose(); }
}
function material(name: string, source: string, defines: Record<string, string>, uniforms: object, look: object = premul()): any {
  return new THREE.RawShaderMaterial({ name: 'arc-' + name, glslVersion: THREE.GLSL3, uniforms, defines, vertexShader: '#define VERT\n' + COMMON + source, fragmentShader: COMMON + source, ...look });
}

/* ---------------- 바탕이 되는 모양 ---------------- */
const quad = (y0 = -1): Base => ({ position: new Float32Array([-1, y0, 1, y0, 1, 1, -1, 1]), size: 2, index: [0, 1, 2, 0, 2, 3] });
/* 면마다 꼭짓점이 따로인 상자. 한 변의 절반이 1 */
function box(): Base {
  const position: number[] = [], normal: number[] = [], index: number[] = []; for (let axis = 0; axis < 3; axis++) for (const s of [1, -1]) { const b = position.length / 3, u = (axis + 1) % 3, v = (axis + 2) % 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const c = [0, 0, 0], n = [0, 0, 0]; c[axis] = s; c[u] = p * s; c[v] = q; n[axis] = s; position.push(...c); normal.push(...n); } index.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { position: new Float32Array(position), size: 3, index, normal: new Float32Array(normal) };
}
/* 가로 nx칸, 세로 ny칸의 판. 좌표는 0~1 */
function grid(nx: number, ny: number): Base {
  const position = new Float32Array((nx + 1) * (ny + 1) * 2), index: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = (j * (nx + 1) + i) * 2; position[k] = i / nx; position[k + 1] = j / ny; if (i < nx && j < ny) { const a = j * (nx + 1) + i; index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } } return { position, size: 2, index };
}
/* 이어 붙는 잡음. 채널마다 다른 결. 128×128이면 충분하다 (셰이더가 여러 크기로 겹쳐 읽는다) */
function noise(): any {
  const N = 128, R = ArcScore.rng(4177), px = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) { const v = new Float32Array(N * N); let amp = 1; for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.56) { const g = Float32Array.from({ length: cells * cells }, R), s = cells / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * s, w = y * s, i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j, a = fu * fu * (3 - 2 * fu), b = fw * fw * (3 - 2 * fw), q = (p: number, r: number): number => g[(r % cells) * cells + p % cells]!; v[y * N + x]! += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } } let lo = 1e9, hi = -1e9; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let i = 0; i < v.length; i++) px[i * 4 + c] = Math.round((v[i]! - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

function inlay(): any { const s = ArcInlay.bake(), t = new THREE.DataTexture(s.px, s.w, s.h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }

class Kit {
  readonly group = new THREE.Group(); readonly detail: Detail; readonly u: any; readonly bricks: Layer; readonly beams: Layer; readonly flares: Layer; readonly motes: Layer; readonly sheet: any; readonly halo: any; readonly maps: any[]; private heights = new Float32Array(FIELD * FIELD);
  /* 매 프레임 채우는 층과, 시작할 때 한 번만 채우는 층. 뒤의 것은 제 시간(from~to)에만 보인다 */
  private readonly moving: Layer[]; readonly still: Layer[]; readonly layers: Layer[]; readonly more: Record<string, any> = {}; readonly extra: Record<string, Layer> = {}; private readonly sheets: any[];
  constructor(o: { detail: Detail; more?: More[] }) {
    const D = this.detail = o.detail, more = o.more ?? [], on: Record<string, string> = Object.assign({}, ...more.map(m => m.defines)), v3 = (): any => ({ value: new THREE.Vector3() }), v4 = (): any => ({ value: new THREE.Vector4() }), four = (n: number): any => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) }), field = new THREE.DataTexture(this.heights, FIELD, FIELD, THREE.RedFormat, THREE.FloatType), grain = noise(), marks = inlay();
    field.minFilter = field.magFilter = THREE.NearestFilter; field.needsUpdate = true; this.maps = [field, grain, marks];
    const U = this.u = { uT: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 }, uPal: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uStone: v3(), uRim: v3(), uSoil: v3(), uDust: v3(), uNoise: { value: grain }, uField: { value: field }, uInlay: { value: marks }, uFieldAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uTame: { value: new THREE.Vector4(0, 0, 0, 0) },
      uSpot: four(D.groups), uSpin: four(D.groups), uAct: four(D.groups), uCut: four(D.groups), uHit: four(D.groups), uSize: { value: 1 }, uDay: v4(), uRight: v3(), uFace: v3(), uKey: v3(), uMark: v4(), uWave: v4(), uUnder: { value: new THREE.Vector2(1, 0) }, uPit: v3(), uRound: { value: 0 }, uReach: { value: 1e4 }, uMarkAt: { value: new THREE.Vector2(0, 64) }, uAt: v3(), uSpan: { value: 1 }, uHalo: v4(), uHaloK: v4(), ...ArcWarn.own(), ...Object.assign({}, ...more.map(m => m.uniforms())) } as any;
    this.halo = new THREE.Mesh(plain(quad()), material('halo', ArcWarn.GLSL + HALO, on, U)); this.sheet = new THREE.Mesh(plain(grid(72, D.sheet)), material('sheet', ArcWarn.GLSL + SHEET, on, U));
    [this.halo, this.sheet].forEach((m, i) => { m.name = i ? 'arc-sheet' : 'arc-halo'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 20 + i; });
    this.bricks = new Layer('brick', D.bricks, 4, box(), ArcWarn.GLSL + BRICK, { GROUPS: String(D.groups), ...on }, U, 22, solid()); this.beams = new Layer('beam', D.beams, 4, quad(0), ArcWarn.GLSL + BEAM, on, U, 24); this.motes = new Layer('mote', D.motes, 4, quad(), ArcWarn.GLSL + MOTE, on, U, 25); this.flares = new Layer('flare', D.flares, 3, quad(), ArcWarn.GLSL + FLARE, on, U, 26);
    for (const m of more) {
      for (const s of m.sheets) { const q = new THREE.Mesh(plain(s.shape === 'screen' ? quad() : s.shape === 'quad' ? quad() : grid(72, s.rings ?? D.sheet)), material(s.name, ArcWarn.GLSL + s.source, { ...on, ...s.defines }, U)); q.name = 'arc-' + s.name; q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; q.renderOrder = s.order; this.more[s.name] = q; }
      for (const l of m.layers) this.extra[l.name] = new Layer(l.name, l.cap, l.vecs, grid(l.along, 1), ArcWarn.GLSL + l.source, on, U, l.order);
    }
    this.sheets = [this.halo, this.sheet, ...Object.values(this.more)]; this.moving = [this.beams, this.flares]; this.still = [this.bricks, this.motes, ...Object.values(this.extra)]; this.layers = [...this.still, ...this.moving];
    this.group.name = 'arc'; this.group.matrixAutoUpdate = false; this.group.add(...this.sheets, ...this.layers.map(l => l.mesh));
  }
  play(t: number): void { for (const l of this.still) l.mesh.visible = l.n > 0 && t >= l.from && t < l.to; }
  paint(p: Palette): void { const U = this.u; [p.deep, p.body, p.pale, p.core].forEach((c, i) => U.uPal.value[i].set(...c)); U.uStone.value.set(...p.stone); U.uRim.value.set(...p.rim); U.uSoil.value.set(...p.soil); U.uDust.value.set(...p.dust); }
  /* 무리 하나의 자리와 상태. turn: 달이 차오른 각(라디안, 0이 보름). 달이 아니면 null */
  pose(g: number, at: Vec, size: number, q: Quat, turn: number | null, hot: number, gap: number, gild: number): void { const U = this.u; U.uSpot.value[g].set(at.x, at.y, at.z, size); U.uSpin.value[g].set(...q); U.uAct.value[g].set(turn ?? -99, hot, gap, gild); }
  /* 무리마다 부서지는 때와 모양. at: 부서지는 때, slide: 벤 줄에서 두 쪽이 미끄러지는 거리, gone: 이때부터 사라진다
     hold: 깨진 채로 멈춘 듯 떠 있는 동안(초), heat: 깨진 면의 열, force: 튀어 나가는 힘, sweep: 벤 줄에서 바깥으로 번지며 깨지는 정도(0이면 한꺼번에) */
  cut(g: number, at: number, gone: number, o: { slide?: number; hold?: number; heat?: number; force?: number; sweep?: number } = {}): void { this.u.uCut.value[g].set(at, o.slide ?? 0, gone, 0); this.u.uHit.value[g].set(o.hold ?? 0, o.heat ?? 1, o.force ?? 1, o.sweep ?? 1); }
  /* 둘레의 땅 높이를 읽어 둔다. 시전할 때 한 번 */
  survey(x: number, z: number, half: number, ground: (x: number, z: number) => number): void { const base = ground(x, z), H = this.heights; for (let j = 0; j < FIELD; j++) for (let i = 0; i < FIELD; i++) H[j * FIELD + i] = ground(x + (i / (FIELD - 1) * 2 - 1) * half, z + (j / (FIELD - 1) * 2 - 1) * half) - base; this.u.uField.value.needsUpdate = true; this.u.uFieldAt.value.set(x, z, half, base); }
  begin(): void { for (const l of this.moving) l.begin(); for (const m of this.sheets) m.visible = false; }
  end(): void { for (const l of this.moving) l.end(); }
  /* 층마다 빈 조각 하나를 그리게 둔다. 화면 밖에 접혀 보이지 않지만, 그림 장치는 이때 층의 채비를 마친다 (Safari는 옮긴 셰이더도 처음 그릴 때 한 번 더 엮는다) */
  prime(): void { this.u.uT.value = -1; const none = new Array(16).fill(0); for (const l of this.layers) { l.begin(); l.put(...none.slice(0, l.stride)); l.end(); } for (const m of this.sheets) m.visible = true; }
  /* 아무것도 그리지 않는다. 버리지는 않는다 */
  clear(): void { for (const l of this.layers) { l.begin(); l.end(); } for (const m of this.sheets) m.visible = false; this.u.uTame.value.set(0, 0, 0, 0); }
  /* 지금 그리는 것의 수. 0이면 화면에 남은 것이 없다 */
  live(): { calls: number; items: number } { const on = this.layers.filter(l => l.mesh.visible); return { calls: on.length + this.sheets.filter(m => m.visible).length, items: on.reduce((n, l) => n + l.n, 0) }; }
  dispose(): void { this.group.removeFromParent(); for (const l of this.layers) l.dispose(); for (const m of this.sheets) { m.geometry.dispose(); m.material.dispose(); } for (const t of this.maps) t.dispose(); }
}
function plain(b: Base): any { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position, b.size)); g.setIndex(b.index); g.boundingSphere = new THREE.Sphere(); return g; }

const ArcKit = { MOON, Layer, make: (o: { detail: Detail; more?: More[] }): Kit => new Kit(o) };
export type ArcKitBox = Kit;
export default ArcKit;
