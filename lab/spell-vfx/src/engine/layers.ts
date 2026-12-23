/* 묶어 그리는 층. 층 하나가 그리기 한 번이다: 바닥 무늬 · 단단한 조각 · 몸(다섯 모양) · 그림 입자.
 * 입자는 태어날 때 한 번 적고 그래픽 칩이 움직인다. 매 프레임 새로 적는 것은 "이번 프레임만" 자리(손끝에 모이는 것, 도는 돌)뿐이다. */
import common from '../shaders/common.glsl';
import warnG from '../shaders/warn.glsl';
import spriteV from '../shaders/sprite.vert.glsl';
import spriteF from '../shaders/sprite.frag.glsl';
import cubeV from '../shaders/cube.vert.glsl';
import cubeF from '../shaders/cube.frag.glsl';
import markV from '../shaders/mark.vert.glsl';
import markF from '../shaders/mark.frag.glsl';
import bodyV from '../shaders/body.vert.glsl';
import bodyF from '../shaders/body.frag.glsl';
import edgeV from '../shaders/edge.vert.glsl';
import edgeF from '../shaders/edge.frag.glsl';
import { RAMPS, ROW_KEYS } from './data.ts';
import { atlasTexture, flowTexture, rampTexture } from './atlas.ts';

export type Uniforms = Record<string, { value: any }>;
export function makeUniforms(cell: number): Uniforms {
  return {
    uTime: { value: 0 }, uAmb: { value: new THREE.Vector3(0.62, 0.6, 0.62) }, uSun: { value: new THREE.Vector3(-0.6, 0.3, 0.74) }, uSunC: { value: new THREE.Vector3(0.72, 0.56, 0.36) },
    uL: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uKeep: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uKeepR: { value: [0, 0, 0, 0] }, uKeepOn: { value: new THREE.Vector2(0, 0) },
    uHero: { value: new THREE.Vector4(0, -99, 0, 0.55) }, uRowK: { value: ROW_KEYS.map(k => new THREE.Vector2(RAMPS[k].lit, RAMPS[k].hot)) },
    uAtlas: { value: atlasTexture(cell) }, uRamp: { value: rampTexture() }, uFlow: { value: flowTexture() }, uPixel: { value: 16 },
  };
}
const HEAD = `#define ROWS ${ROW_KEYS.length}\n`;
const PRE = { transparent: true, depthWrite: false, blending: 5 /* Custom */, blendSrc: 201 /* One */, blendDst: 205 /* OneMinusSrcAlpha */, blendEquation: 100 /* Add */ }; // 색에 짙음을 미리 곱해, 한 층에서 연기(덮기)와 빛(더하기)이 섞인다

/* 자리표 하나. [0, live): 이번 프레임만, [live, cap): 태어난 차례대로 도는 고리 (넘치면 가장 오래된 것부터 양보한다) */
export class Layer {
  mesh: any; data: Float32Array; buf: any; geo: any; stride: number; cap: number; live: number;
  head = 0; top = 0; quiet = -1; lo = 1e9; hi = -1; now = 0; was = 0; born = 0; owe = 0; owe0 = 1e9; owe1 = -1; // owe: 적었지만 아직 그래픽 칩에 못 보낸 자리. 그리지 않고 여러 걸음을 넘겨도 잃지 않는다
  constructor(shape: any, mat: any, names: string[], cap: number, live: number, order: number) {
    this.stride = names.length * 4; this.cap = cap + live; this.live = live; this.data = new Float32Array(this.cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage); names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0; const m = this.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.buf.onUpload(() => { this.owe = 0; this.owe0 = 1e9; this.owe1 = -1; }); this.reset();
  }
  reset(): void { for (let i = 0; i < this.cap; i++) this.data[i * this.stride + 3] = -1e6; this.head = 0; this.top = 0; this.quiet = -1; this.lo = 0; this.hi = this.cap - 1; this.now = this.was = 0; }
  /* 새 입자의 자리. until: 언제 죽는가 */
  spawn(until: number): number { const span = this.cap - this.live, i = this.live + this.head; this.head = (this.head + 1) % span; if (i >= this.top) this.top = i + 1; if (until > this.quiet) this.quiet = until; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.born++; return i * this.stride; }
  /* 이번 프레임만 보이는 자리. 없으면 -1 */
  flash(): number { return this.now < this.live ? this.now++ * this.stride : -1; }
  flush(time: number): void {
    const b = this.buf, S = this.stride; if (this.quiet < time) { this.head = 0; this.top = 0; }
    for (let i = this.now; i < this.was; i++) this.data[i * S + 3] = -1e6;
    this.owe = Math.max(this.owe, this.now, this.was); this.owe0 = Math.min(this.owe0, this.lo); this.owe1 = Math.max(this.owe1, this.hi); b.clearUpdateRanges();
    if (this.owe) b.addUpdateRange(0, this.owe * S); if (this.owe1 >= this.owe0) b.addUpdateRange(this.owe0 * S, (this.owe1 - this.owe0 + 1) * S); if (this.owe || this.owe1 >= this.owe0) b.needsUpdate = true;
    this.was = this.now; this.now = 0; this.lo = 1e9; this.hi = -1; this.geo.instanceCount = Math.max(this.top, this.was); this.mesh.visible = this.geo.instanceCount > 0;
  }
}
const buffer = (list: number[], index: number[], extra?: number[]): any => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); if (extra) g.setAttribute('normal', new THREE.Float32BufferAttribute(extra, 3)); g.setIndex(index); return g; };
const quad = (): any => buffer([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]);
function sheet(nu: number, nv: number, u0: number): any { const p: number[] = [], x: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(u0 + (1 - u0) * i / nu, j / nv, 0); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; x.push(a, a + 1, b + 1, a, b + 1, b); } return buffer(p, x); }
const material = (uniforms: Uniforms, v: string, f: string, o: object, defines?: object): any => new THREE.ShaderMaterial({ uniforms, vertexShader: HEAD + common + warnG + v, fragmentShader: HEAD + 'uniform float uTime;\n' + warnG + f, defines: defines || {}, ...o });

export const SHAPE = { orb: 0, tail: 1, blade: 2, funnel: 3, column: 4, sheet: 5 } as const;
export class Layers {
  marks: Layer; cubes: Layer; sprites: Layer; edges: Layer; bodies: Layer[]; all: Layer[]; veil: any;
  constructor(u: Uniforms, sprites: number, cubes: number, marks: number) {
    const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 3), two = { ...PRE, side: THREE.DoubleSide };
    const flat = quad(); { const p = flat.attributes.position; for (let i = 0; i < 4; i++) p.setXYZ(i, p.getX(i), p.getY(i), 0); }
    this.marks = new Layer(flat, material(u, markV, markF, { ...two, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), ['iA', 'iB', 'iC'], marks, 6, 2);
    this.cubes = new Layer({ index: box.index, attributes: { position: box.attributes.position, normal: box.attributes.normal } }, material(u, cubeV, cubeF, {}), ['iA', 'iB', 'iC', 'iD', 'iE'], cubes, 64, 0);
    this.sprites = new Layer(quad(), material(u, spriteV, spriteF, { ...PRE, side: THREE.DoubleSide }), ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], sprites, 64, 4);
    this.edges = new Layer(quad(), material(u, edgeV, edgeF, { ...two, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), ['iA', 'iB'], 0, 4, 5); // 우리 효과의 맨 위, 적의 예고(6)의 바로 아래
    const shapes = [{ index: null, attributes: { position: ball.attributes.position } }, sheet(2, 12, -1), sheet(28, 6, -1), sheet(28, 14, 0), sheet(24, 14, 0), sheet(2, 12, -1)];
    this.bodies = shapes.map((g, i) => new Layer(g, material(u, bodyV, bodyF, i === 5 ? { ...two, depthTest: false } : i ? two : PRE, { SHAPE: i }), ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], 0, 12, 3));
    /* 가르기의 정적: 세상만 어두워지고, 뒤에 그리는 선과 예고는 그대로 밝다 */
    const veil = this.veil = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4(vec3(0.13, 0.115, 0.2) * uK, uK); }', ...PRE, depthTest: false })); veil.frustumCulled = false; veil.renderOrder = 1; veil.visible = false;
    this.all = [this.marks, this.cubes, this.sprites, this.edges, ...this.bodies];
  }
  flush(time: number): void { for (const l of this.all) l.flush(time); }
  get drawn(): number { let n = 0; for (const l of this.all) if (l.mesh.visible) n++; return n + (this.veil.visible ? 1 : 0); }
}
