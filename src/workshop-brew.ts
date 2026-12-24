/* 공방 미리 보기의 무대. 공방이 둘이다: 연금술 공방은 가마솥과 살림(약장, 작업대), 마법 공방은 구슬 받침과 모루. 떠 있는 구슬과 (들판에서는) 허수아비는 두 곳에 다 있다.
   모두 코드로 만든 모형이고 받아 온 파일은 없다. 두 공방은 같은 자리에 서고, room()이 어느 쪽을 보일지 고른다.
   무엇을 언제 보일지는 workshop-motion.ts가, 누르는 일은 workshop-view.ts가 안다. 여기서는 그리기만 한다.
   - 게임을 켤 때가 아니라 공방을 처음 열 때 만든다. three.js는 물체를 만들 때마다 난수를 쓰므로, 켤 때 만들면 자유 모드의 기준값이 밀린다
   - 빛(Light)을 더하지 않는다. 빛의 수가 바뀌면 장면의 셰이더를 모두 다시 엮느라 폰이 멈칫한다. 솥의 빛은 스스로 빛나는 재질과 바닥의 빛무리로 낸다
   - 솥의 물, 김과 불티, 구슬은 GLSL(src/shaders/brew-*.glsl)이 움직인다. 자바스크립트는 프레임마다 숫자 몇 개만 바꾼다 */
import M from './workshop-motion.ts';
import type { Look, Motion, Kind } from './workshop-motion.ts';
import liquidV from './shaders/brew-liquid.vert.glsl';
import liquidF from './shaders/brew-liquid.frag.glsl';
import puffV from './shaders/brew-puff.vert.glsl';
import puffF from './shaders/brew-puff.frag.glsl';
import orbV from './shaders/brew-orb.vert.glsl';
import orbF from './shaders/brew-orb.frag.glsl';

type V3 = { x: number; y: number; z: number; set(x: number, y: number, z: number): V3; copy(v: V3): V3; lerpVectors(a: V3, b: V3, k: number): V3 };
type Spot = { x: number; y: number; z: number };
type Rect = { left: number; top: number; width: number; height: number };
/** 구슬의 생김새: 형태, 벼리기, 길과 끝에 넣은 재료의 색 */
export type Shape = { form: string; forge: string | null; chips: string[] };
/** 솥으로 던질 것: el 속성의 불씨, form 형태의 틀, mat 재료 조각, none 덜어 냄 */
export type Toss = { what: 'el' | 'form' | 'mat' | 'none'; css: string; id: string };
type Token = { mesh: any; t: number; from: V3; on: boolean; toss: Toss };

// 무대 안의 자리 (m). 솥이 가운데이고 +z가 쏘는 쪽이다
const POT_TOP = 0.86, HOVER = [0, 1.78, 0], HIGH = [0, 2.2, 0], ANVIL = [1.9, 0, 0.2], ANVIL_TOP = 1.04, EYE = [2.2, 2.2, -5.2], LOOK = [-0.3, 1.0, 7];
// 허수아비가 서는 자리. 본편 사격장(RANGE.dummies)과 같다
const DUMMIES = [[-2.4, 11.5], [-1, 12.4], [-2.6, 13.4], [3.4, 13.2], [0.4, 18.5]];
// 형태마다의 구슬: [x, y, z 배율, 도는 빠르기]. 표에 새 형태가 생기면 둥근 구슬로 보인다
const FORM: Record<string, number[]> = { bolt: [1, 1, 1, 0.6], blade: [1.5, 0.3, 0.95, 2.4], whirl: [0.72, 1.45, 0.72, 5], erupt: [0.62, 1.6, 0.62, 0.4], wall: [1.5, 0.9, 0.4, 0.2] };
const FORGED: Record<string, number[]> = { big: [1.3, 1.3, 1.3], swift: [0.74, 0.74, 1.5] };

let root: any = null, pot: any, liquid: any, steam: any, sparks: any, glow: any, orb: any, orbCore: any, halo: any, hammer: any, embers: any[] = [], chips: any[] = [], props: any[] = [], tokens: Token[] = [];
let motion: Motion | null = null, queued: (() => void) | null = null, clock = 0, kick = 0, burstT = 0, held = false, forged: string | null = null, side = 0, shown = false, view = 720;
const uTime = { value: 0 }, heard: Record<string, ((name: string, data?: unknown) => void)[]> = {};
// 지금 보이는 값(now)이 가야 할 값(goal)을 따라간다
const goal: Look = M.lookOf(undefined, []), now: Look = { ...goal }; let shape: Shape = { form: 'bolt', forge: null, chips: [] };
const NUMS: (keyof Look)[] = ['two', 'boil', 'steam', 'swirl', 'glow', 'spark', 'crust'];
let v1: any, v2: any, v3: any, cA: any, cB: any, cT: any;

const mat = (color: number, o?: object) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o });
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const put = (geo: any, m: any, x: number, y: number, z: number, at: any) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); at.add(o); return o; };

/* --- 공방의 살림: 천막 친 약장, 작업대, 술통과 상자 ---
   쏘는 길과 허수아비를 가리지 않게 양옆 뒤쪽에 둔다. 조각은 색을 꼭짓점에 실어 덩어리마다 하나로 합친다(그리는 횟수를 줄인다).
   [모양, 색, x, y, z, y축 돌림, x축 돌림] */
type Part = [any, number, number, number, number, number?, number?];
const DECOR: { x: number; z: number; turn: number }[] = [{ x: -4.4, z: 7.4, turn: -0.5 }, { x: 3.6, z: 4.6, turn: 0.16 }];
let decor: any[] = [], potions: any[] = [];
/** 어느 공방인가. 연금술 공방에만 있는 것(alc)과 마법 공방에만 있는 것(mag)을 번갈아 보인다 */
export type Room = 'alchemy' | 'magic';
let roomNow: Room = 'magic', fire = 0, alc: any[] = [], mag: any[] = [], rune: any = null, shards: any[] = [];
function fuse(parts: Part[], lit: boolean) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], o = new THREE.Object3D(), c = new THREE.Color();
  for (const [geo, color, x, y, z, ry, rx] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); o.updateMatrix(); g.applyMatrix4(o.matrix);
    const P = g.attributes.position.array, N = g.attributes.normal.array; c.set(color);
    for (let i = 0; i < P.length; i += 3) { pos.push(P[i], P[i + 1], P[i + 2]); nor.push(N[i], N[i + 1], N[i + 2]); col.push(c.r, c.g, c.b); }
    g.dispose(); geo.dispose();
  }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); all.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); all.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(all, lit ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }) : new THREE.MeshBasicMaterial({ vertexColors: true }));
  m.castShadow = lit; return m;
}
function decorate() {
  const WOOD = 0x7a5532, DARK = 0x4a3220, PALE = 0xa67c4e, RED = 0xb8402f, CREAM = 0xf0e2c0, IRON = 0x3a3a42, CORK = 0xc9a26a, GLASS = 0xcfe3e6, PAPER = 0xe9d9a8;
  const JUICE = [0xff7a33, 0x4fb4ff, 0x7be36a, 0xd9a55a, 0xb478ff, 0xff6fa8, 0xffe45c]; // 불, 물, 바람, 흙과 그 밖의 약
  const cyl = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
  // 약병 하나: 유리 몸통 속에 빛나는 약, 목과 마개. kind 0 곧은 병, 1 둥근 병, 2 키 큰 병
  const bottle = (solid: Part[], glow: Part[], x: number, y: number, z: number, kind: number, juice: number) => {
    const h = [0.24, 0.22, 0.34][kind], r = [0.09, 0.12, 0.07][kind];
    glow.push([kind === 1 ? new THREE.IcosahedronGeometry(r, 0) : cyl(r * 0.85, r, h, 6), juice, x, y + h / 2, z, x * 7]);
    solid.push([cyl(0.035, 0.045, 0.1, 5), GLASS, x, y + h + 0.04, z], [cyl(0.04, 0.035, 0.05, 5), CORK, x, y + h + 0.11, z]);
  };
  /* 1. 천막 친 약장 (오른쪽 뒤) */
  const a: Part[] = [], ag: Part[] = [];
  a.push([box(2.0, 1.95, 0.06), DARK, 0, 1.03, 0.25], [box(2.0, 0.3, 0.5), WOOD, 0, 0.15, 0]);
  for (const sx of [-1, 1]) a.push([box(0.08, 2.05, 0.5), WOOD, sx * 1.0, 1.03, 0], [box(0.09, 2.95, 0.09), PALE, sx * 1.28, 1.47, -0.95], [box(0.09, 3.3, 0.09), PALE, sx * 1.28, 1.65, 0.45]);
  for (const y of [0.62, 1.14, 1.66]) a.push([box(2.0, 0.07, 0.5), PALE, 0, y, 0]);
  const rows = [[0, 4, 1, 2, 0], [1, 6, 2, 3, 1], [2, 0, 5, 1]]; // 선반마다 놓인 약의 차례 (JUICE의 번호)
  rows.forEach((row, k) => row.forEach((j, i) => bottle(a, ag, -0.74 + i * (1.48 / Math.max(1, row.length - 1)), [0.3, 0.655, 1.175][k], -0.04, (i + k) % 3, JUICE[j])));
  a.push([box(0.34, 0.09, 0.26), RED, -0.62, 1.74, 0, 0.2], [box(0.3, 0.08, 0.24), 0x3f6fa8, -0.6, 1.825, 0, -0.1], [cyl(0.05, 0.05, 0.42, 5), PAPER, 0.5, 1.75, 0, 0, Math.PI / 2 - 1.2]);
  for (let i = 0; i < 6; i++) { const x = -1.075 + i * 0.43; a.push([box(0.43, 0.05, 1.62), i % 2 ? CREAM : RED, x, 3.06, -0.25, 0, -0.23], [box(0.43, 0.24, 0.04), i % 2 ? RED : CREAM, x, 2.76, -1.04]); }
  /* 2. 작업대와 술통, 상자 (왼쪽 뒤) */
  const b: Part[] = [], bg: Part[] = [];
  b.push([box(1.7, 0.09, 0.75), PALE, 0, 0.82, 0]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.push([box(0.1, 0.78, 0.1), WOOD, sx * 0.75, 0.39, sz * 0.28]);
  b.push([cyl(0.15, 0.1, 0.16, 7), 0x8d8f96, -0.5, 0.95, -0.05], [box(0.05, 0.05, 0.3), IRON, -0.44, 1.08, -0.05, 0.4, 0.9], [box(0.36, 0.07, 0.27), 0x3f6fa8, 0.5, 0.9, 0.05, 0.3], [box(0.32, 0.06, 0.25), PAPER, 0.5, 0.965, 0.05, -0.15]);
  bottle(b, bg, -0.08, 0.865, 0.1, 1, JUICE[0]); bottle(b, bg, 0.14, 0.865, -0.14, 2, JUICE[2]);
  b.push([cyl(0.36, 0.3, 0.84, 9), WOOD, -1.45, 0.42, 0.1], [cyl(0.375, 0.375, 0.06, 9), IRON, -1.45, 0.62, 0.1], [cyl(0.335, 0.335, 0.06, 9), IRON, -1.45, 0.18, 0.1], [cyl(0.3, 0.3, 0.03, 9), DARK, -1.45, 0.85, 0.1]);
  b.push([box(0.6, 0.5, 0.6), PALE, 1.5, 0.25, 0.25, 0.3], [box(0.62, 0.06, 0.62), WOOD, 1.5, 0.5, 0.25, 0.3], [box(0.4, 0.34, 0.4), WOOD, 1.46, 0.7, 0.22, -0.25]);
  bottle(b, bg, 1.46, 0.87, 0.22, 0, JUICE[4]);
  [[a, ag], [b, bg]].forEach(([solid, glow], i) => { const g = new THREE.Group(), lit = fuse(solid, true), shine = fuse(glow, false); g.add(lit, shine); g.position.set(DECOR[i].x, 0, DECOR[i].z); g.rotation.y = DECOR[i].turn; root.add(g); decor.push(g); potions.push(shine); });
}
const tell = (name: string, data?: unknown) => { for (const f of heard[name] || []) f(name, data); };

function points(n: number, kind: number, size: number, add: boolean) {
  const geo = new THREE.BufferGeometry(), seed = new Float32Array(n * 4); let s = 12345 + kind * 77;
  // 무대의 난수는 스스로 굴린다. Math.random을 쓰지 않아 켤 때마다 같은 모습이다
  for (let i = 0; i < seed.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; seed[i] = i % 4 === 0 ? (Math.floor(i / 4) + 0.5) / n : s / 4294967296; }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: puffV, fragmentShader: puffF,
    uniforms: { uTime, uAmount: { value: 0 }, uSwirl: { value: 0 }, uRise: { value: 1.6 }, uSpread: { value: 0.4 }, uSize: { value: size }, uKind: { value: kind }, uView: { value: 720 }, uBurst: { value: 0 }, uColor: { value: new THREE.Color(0xffffff) }, uOpacity: { value: 1 } } });
  const o = new THREE.Points(geo, m); o.frustumCulled = false; return o;
}

function build() {
  if (root) return; root = new THREE.Group(); root.visible = false;
  v1 = new THREE.Vector3(); v2 = new THREE.Vector3(); v3 = new THREE.Vector3(); cA = new THREE.Color(); cB = new THREE.Color(); cT = new THREE.Color();
  const iron = mat(0x2b2a30, { metalness: 0.55, roughness: 0.55 }), wood = mat(0x7a5532), dark = mat(0x3a2a1c), steel = mat(0x6d737c, { metalness: 0.6, roughness: 0.45 });
  /* --- 가마솥: 돌려 깎은 몸통, 다리 셋, 밑의 장작과 잉걸 --- */
  pot = new THREE.Group(); root.add(pot);
  const side2 = [[0.02, 0.17], [0.42, 0.17], [0.62, 0.33], [0.7, 0.6], [0.63, 0.84], [0.68, 0.9], [0.73, 0.95], [0.66, 0.98], [0.58, 0.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = put(new THREE.LatheGeometry(side2, 10), new THREE.MeshStandardMaterial({ color: 0x2b2a30, metalness: 0.55, roughness: 0.55, flatShading: true, side: THREE.DoubleSide }), 0, 0, 0, pot); body.castShadow = true;
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; put(box(0.12, 0.3, 0.12), iron, Math.cos(a) * 0.46, 0.13, Math.sin(a) * 0.46, pot); }
  for (const s of [-1, 1]) put(new THREE.TorusGeometry(0.11, 0.03, 4, 6, Math.PI), iron, s * 0.74, 0.8, 0, pot).rotation.set(0, Math.PI / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.3, log = put(box(0.16, 0.14, 0.86), i % 2 ? wood : dark, Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2, root); log.rotation.y = -a + 1.571; alc.push(log); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257, e = put(box(0.13, 0.1, 0.13), new THREE.MeshBasicMaterial({ color: 0xff7a26 }), Math.cos(a) * 0.3, 0.13, Math.sin(a) * 0.3, root); embers.push(e); alc.push(e); }
  const plane = new THREE.PlaneGeometry(2, 2, 12, 12); plane.rotateX(-Math.PI / 2);
  liquid = put(plane, new THREE.ShaderMaterial({ vertexShader: liquidV, fragmentShader: liquidF, uniforms: { uTime, uBoil: { value: 0 }, uSwirl: { value: 0 }, uGlow: { value: 0 }, uCrust: { value: 0 }, uKick: { value: 0 }, uTwo: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } } }), 0, POT_TOP, 0, pot);
  liquid.scale.set(0.62, 1, 0.62);
  steam = points(64, 0, 0.62, false); steam.position.y = POT_TOP + 0.05; root.add(steam); alc.push(pot, steam);
  sparks = points(40, 1, 0.09, true); sparks.position.y = POT_TOP; root.add(sparks);
  // 솥이 둘레를 비추는 빛: 바닥에 깔린 빛무리
  const ring = new THREE.CircleGeometry(2.2, 20); ring.rotateX(-Math.PI / 2);
  glow = put(ring, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color() }, uPower: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz / 2.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uPower; varying vec2 vP; void main() { float d = length(vP); gl_FragColor = vec4(uColor * uPower * pow(max(0.0, 1.0 - d), 2.0), 1.0); }' }), 0, 0.04, 0, root);
  /* --- 마법 구슬 --- */
  orb = new THREE.Group(); root.add(orb);
  orbCore = put(new THREE.IcosahedronGeometry(0.3, 3), new THREE.ShaderMaterial({ vertexShader: orbV, fragmentShader: orbF, uniforms: { uTime, uHeat: { value: 0 }, uWobble: { value: 1 }, uTwo: { value: 0 }, uFlash: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } } }), 0, 0, 0, orb);
  halo = points(1, 2, 1.7, true); orb.add(halo);
  for (let i = 0; i < 2; i++) chips.push(put(box(0.12, 0.12, 0.12), mat(0xffffff, { emissive: 0x222222 }), 0, 0, 0, orb));
  /* --- 모루와 망치 --- */
  const anvil = new THREE.Group(); anvil.position.set(ANVIL[0], 0, ANVIL[2]); anvil.rotation.y = 0.35; root.add(anvil); mag.push(anvil);
  put(new THREE.CylinderGeometry(0.34, 0.4, 0.36, 7), wood, 0, 0.18, 0, anvil).castShadow = true;
  put(box(0.5, 0.16, 0.34), steel, 0, 0.44, 0, anvil); put(box(0.26, 0.28, 0.2), steel, 0, 0.66, 0, anvil); put(box(0.8, 0.22, 0.32), steel, 0, 0.91, 0, anvil).castShadow = true;
  const horn = put(new THREE.ConeGeometry(0.13, 0.42, 5), steel, -0.6, 0.93, 0, anvil); horn.rotation.z = Math.PI / 2;
  hammer = new THREE.Group(); hammer.position.set(ANVIL[0] + 0.62, ANVIL_TOP + 0.5, ANVIL[2] - 0.1); root.add(hammer);
  put(box(0.7, 0.07, 0.07), wood, -0.3, 0, 0, hammer); put(box(0.2, 0.3, 0.2), steel, -0.66, 0, 0, hammer); hammer.visible = false;
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(box(0.2, 0.2, 0.2), mat(0xffffff, { emissive: 0x000000 })); m.visible = false; root.add(m); tokens.push({ mesh: m, t: 0, from: new THREE.Vector3(), on: false, toss: { what: 'none', css: '#888888', id: '' } }); }
  /* --- 마법 공방의 구슬 받침: 돌려 깎은 돌기둥, 위에 빛나는 고리, 둘레를 도는 수정 조각 셋 --- */
  const stand = new THREE.Group(); root.add(stand); mag.push(stand);
  const prof = [[0.02, 0], [0.56, 0], [0.52, 0.12], [0.26, 0.2], [0.21, 0.58], [0.4, 0.72], [0.52, 0.84], [0.46, 0.88], [0.3, 0.8], [0.02, 0.78]].map(([r, y]) => new THREE.Vector2(r, y));
  put(new THREE.LatheGeometry(prof, 8), mat(0x8d8f96, { roughness: 0.95 }), 0, 0, 0, stand).castShadow = true;
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; put(box(0.5, 0.08, 0.5), mat(i % 2 ? 0x7c7f86 : 0x9a9da3), Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62, stand).rotation.y = a; }
  rune = put(new THREE.TorusGeometry(0.4, 0.035, 4, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, POT_TOP + 0.03, 0, stand); rune.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) shards.push(put(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 0, stand));
  decorate(); for (const g of decor) alc.push(g); scene.add(root); room(roomNow);
}
/** 어느 공방을 보일지 고른다 */
function room(kind: Room) { roomNow = kind; if (!root) return; for (const o of alc) o.visible = kind === 'alchemy'; for (const o of mag) o.visible = kind === 'magic'; if (kind === 'alchemy') hammer.visible = false; shadowDirty = true; }
/** 솥 밑의 불 세기: -1 약한 불, 0 보통 불, 1 센 불 */
function heat(level: number) { fire = Math.max(-1, Math.min(1, level || 0)); }
/* 허수아비: 들판에는 사격장의 허수아비가 없어서 모양만 세운다. 맞으면 흔들릴 뿐 피해를 받지 않는다 */
function scarecrows(on: boolean) {
  if (on && !props.length) {
    const straw = mat(0xd8b765), wood = mat(0x7a5532), face = mat(0xead6a0);
    for (const [x, z] of DUMMIES) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI; g.userData = { x, z, sway: 0, t: 0 };
      put(box(0.62, 0.7, 0.42), straw, 0, 0.85, 0, g).castShadow = true; put(box(0.16, 0.6, 0.16), wood, 0, 0.3, 0, g); put(box(1.2, 0.14, 0.14), wood, 0, 1.02, 0, g); put(box(0.4, 0.38, 0.38), face, 0, 1.38, 0, g); root.add(g); props.push(g); }
  }
  for (const g of props) g.visible = on;
}
const local = (a: number[], to: V3) => to.set(a[0], a[1], a[2]);

/** 무대를 세운다. spot: 솥의 자리(땅 높이 포함), dummies: 모양만 있는 허수아비도 세울지, ground: 허수아비가 설 땅의 높이 */
function place(spot: Spot, dummies: boolean, ground?: (x: number, z: number) => number) {
  build(); root.position.set(spot.x, spot.y, spot.z); root.visible = true; shown = true; scarecrows(dummies);
  if (ground) for (const g of props) g.position.y = ground(spot.x + g.userData.x, spot.z + g.userData.z) - spot.y;
  for (const g of decor) g.position.y = ground ? ground(spot.x + g.position.x, spot.z + g.position.z) - spot.y : 0;
  motion = null; queued = null; held = false; hammer.visible = false; for (const t of tokens) { t.on = false; t.mesh.visible = false; }
  Object.assign(now, goal); orb.position.set(HOVER[0], HOVER[1], HOVER[2]); orb.scale.setScalar(1); shadowDirty = true;
}
function hide() { if (!root) return; root.visible = false; shown = false; motion = null; queued = null; held = false; shadowDirty = true; }

/** 솥과 구슬이 가야 할 모습. 값은 조금씩 따라간다 */
function look(l: Look, s: Shape) { Object.assign(goal, l); shape = s; if (!motion || motion.kind !== 'forge') forged = s.forge; }

function begin(kind: Kind, data?: unknown) { if (motion && !motion.done) finish(M.skip(motion)); motion = M.start(kind, data); if (kind === 'make') held = false; }
/** 부품 하나를 솥으로 던진다. from: 화면에서 그 단추가 있는 쪽 (-1 왼쪽 ~ 1 오른쪽) */
function toss(what: Toss, from: number) {
  if (!shown) return; begin('toss', what); const t = tokens.find(k => !k.on) || tokens[0], m = t.mesh;
  t.on = true; t.t = 0; t.toss = what; m.visible = what.what !== 'none'; cT.set(what.css); m.material.color.copy(cT); m.material.emissive.copy(cT).multiplyScalar(what.what === 'el' ? 0.9 : 0.12);
  m.scale.set(what.what === 'form' ? (FORM[what.id] || FORM.bolt)[0] : 1, what.what === 'form' ? (FORM[what.id] || FORM.bolt)[1] : what.what === 'mat' ? 0.8 : 1, 1);
  // 화면 아래쪽(누른 손가락 쪽)에서 날아온다: 카메라 앞 아래에서 솥으로
  root.worldToLocal(v1.copy(camera.position)); v2.set(EYE[0] - LOOK[0], 0, EYE[2] - LOOK[2]).normalize(); t.from.set(v1.x * 0.55 - v2.z * from * 1.3, 0.25, v1.z * 0.55 + v2.x * from * 1.3);
}
const make = () => { if (shown) begin('make'); };
/** 떠 있는 마법을 고른 칸으로 보낸다. to: 그 칸이 화면에서 있는 쪽 (-1 ~ 1) */
const equip = (to: number) => { if (!shown) return; side = to; begin('equip'); };
const later = () => { if (shown) begin('later'); };
const forge = (way: string) => { if (!shown) return; begin('forge', way); forged = null; hammer.visible = true; };
const unforge = () => { if (!shown) return; begin('unforge'); forged = null; };
/** 흐르던 모션을 바로 끝낸다. 남는 모습은 끝까지 본 것과 같다 */
function skip() { if (!motion || motion.done) return false; finish(M.skip(motion)); for (const t of tokens) { t.on = false; t.mesh.visible = false; } settle(); return true; }
const busy = () => !!motion && !motion.done;
/** 시험 사격을 해도 되는가: 모션이 흐르지 않고, 만든 마법이 칸을 기다리며 떠 있지도 않다 */
const calm = () => shown && !busy() && !held;

function spray(at: number[], n: number, speed: number, css: string, up: number) {
  root.localToWorld(local(at, v1)); cT.set(css); burst(pFire, v1, n, { speed, life: 0.5, color: [cT.r, cT.g, cT.b], grav: -6, up, upBias: 0.8 });
}
// 박자가 넘어갈 때 한 번씩 일어나는 일
function finish(passed: string[]) {
  if (!motion) return; const kind = motion.kind;
  for (const b of passed) {
    if (kind === 'toss' && b === 'fly') { const t = motion.data as Toss; kick = 1; if (t.what !== 'none') spray([0, POT_TOP + 0.1, 0], 10, 2.2, t.css, 1.6); tell('splash', t); }
    else if (kind === 'make' && b === 'boil') { burstT = 0.5; kick = 1; spray([0, POT_TOP + 0.2, 0], 22, 3.4, goal.a, 2.6); tell('boiled'); }
    else if (kind === 'make' && b === 'rise') { held = true; spray(HIGH, 14, 2.4, '#fff1c8', 0.4); tell('risen'); }
    else if (kind === 'equip' && b === 'fly') tell('out', side);
    else if (kind === 'equip' && b === 'land') { held = false; tell('landed'); }
    else if (kind === 'later' && b === 'sink') { held = false; tell('landed'); }
    else if (kind === 'forge' && (b === 'hit1' || b === 'hit2')) { kick = 1; spray([ANVIL[0], ANVIL_TOP + 0.25, ANVIL[2]], 16, 4.2, '#ffd27a', 1.8); tell('strike', b === 'hit2'); }
    else if (kind === 'forge' && b === 'shape') forged = motion.data as string;
    else if (kind === 'forge' && b === 'back') { hammer.visible = false; tell('forged'); }
    else if (kind === 'unforge' && b === 'cool') { forged = shape.forge; tell('forged'); }
  }
}
function settle() { hammer.visible = false; forged = shape.forge; orb.position.set(held ? HIGH[0] : HOVER[0], held ? HIGH[1] : HOVER[1], held ? HIGH[2] : HOVER[2]); orbCore.material.uniforms.uHeat.value = 0; }

/** 프레임마다. crafts: 날아가고 있는 진짜 마법들 (허수아비가 맞았는지 본다) */
function frame(dt: number, flying?: { mesh?: any }[]) {
  if (!shown) return; clock += dt; uTime.value = clock; for (let i = 0; i < potions.length; i++) potions[i].material.color.setScalar(0.86 + 0.14 * Math.sin(clock * 1.7 + i * 2)); kick = Math.max(0, kick - dt * 2.6); burstT = Math.max(0, burstT - dt);
  const ease = Math.min(1, dt * 5); for (const k of NUMS) (now[k] as number) += ((goal[k] as number) - (now[k] as number)) * ease; now.a = goal.a; now.b = goal.b;
  let boil = Math.max(0, now.boil + (roomNow === 'alchemy' ? fire * 0.3 : 0)), heat = 0, wob = 1, scale = 1, hot = 0; const U = liquid.material.uniforms, O = orbCore.material.uniforms, home = held ? HIGH : HOVER;
  local(home, v3); let ox = v3.x, oy = v3.y + Math.sin(clock * 1.9) * 0.05, oz = v3.z;
  if (motion) {
    const was = motion.done; finish(M.step(motion, dt)); const p = M.at(motion), k = p.k;
    if (motion.kind === 'make') {
      if (p.beat === 'boil') { boil = 1; hot = k; scale = 0; oy = POT_TOP; pot.rotation.z = Math.sin(clock * 55) * 0.035 * k; pot.position.y = Math.abs(Math.sin(clock * 38)) * 0.03 * k; }
      else if (!motion.done) { boil = 1 - k * 0.5; hot = 1 - k; scale = M.back(k); oy = POT_TOP + (HIGH[1] - POT_TOP) * M.out(k); wob = 2 - k; }
    } else if (motion.kind === 'equip' && !motion.done) {
      // 카메라 앞 아래(화면의 칸이 있는 쪽)로 날아가며 작아진다
      if (p.beat === 'fly') { root.worldToLocal(v1.copy(camera.position)); v2.set(LOOK[0] - EYE[0], LOOK[1] - EYE[1], LOOK[2] - EYE[2]).normalize(); const e = M.ease(k);
        v1.x += v2.x * 1.5 - v2.z * side * 0.5; v1.y += v2.y * 1.5 - 0.55; v1.z += v2.z * 1.5 + v2.x * side * 0.5; ox = HIGH[0] + (v1.x - HIGH[0]) * e; oy = HIGH[1] + (v1.y - HIGH[1]) * e + M.arc(k, 0.25); oz = HIGH[2] + (v1.z - HIGH[2]) * e; scale = 1 - 0.7 * e; }
      else scale = 0;
    } else if (motion.kind === 'later' && !motion.done) { oy = HIGH[1] + (POT_TOP - HIGH[1]) * M.ease(k); scale = 1 - k; }
    else if (motion.kind === 'forge' && !motion.done) {
      const ax = ANVIL[0], ay = ANVIL_TOP + 0.3, az = ANVIL[2], go = p.beat === 'go' ? M.ease(k) : p.beat === 'back' ? 1 - M.ease(k) : 1;
      ox = HOVER[0] + (ax - HOVER[0]) * go; oy = HOVER[1] + (ay - HOVER[1]) * go + M.arc(go, 0.3); oz = HOVER[2] + (az - HOVER[2]) * go;
      heat = p.beat === 'go' ? 0 : p.beat === 'heat' ? k : p.beat === 'back' ? 1 - k : 1; wob = 1 + heat;
      // 망치: 들었다가(0.4) 내리친다(1)
      const swing = p.beat === 'hit1' || p.beat === 'hit2' ? (k < 0.45 ? -M.out(k / 0.45) * 0.9 : -0.9 + M.ease((k - 0.45) / 0.55) * 1.35) : p.beat === 'heat' ? -0.3 * k : 0;
      hammer.rotation.z = -swing; if ((p.beat === 'hit1' || p.beat === 'hit2') && k > 0.9) scale = 1.12; if (p.beat === 'shape') scale = 1 + Math.sin(k * Math.PI) * 0.25;
    } else if (motion.kind === 'unforge' && !motion.done) { wob = 1 + (1 - k); scale = 1 - Math.sin(k * Math.PI) * 0.18; }
    if (motion.done && !was) { settle(); pot.rotation.z = 0; pot.position.y = 0; tell('idle'); }
  }
  // 던진 부품
  for (const t of tokens) {
    if (!t.on) continue; t.t += dt / M.SEQ.toss[0][1]; const k = Math.min(1, t.t), e = M.ease(k);
    t.mesh.position.set(t.from.x * (1 - e), t.from.y + (POT_TOP + 0.1 - t.from.y) * e + M.arc(k, 1.3), t.from.z * (1 - e)); t.mesh.rotation.set(clock * 7, clock * 5, 0);
    if (k >= 1) { t.on = false; t.mesh.visible = false; }
  }
  const quality = Math.max(0.35, gfx.particles === undefined ? 1 : gfx.particles), more = burstT * 2;
  cA.set(now.a); cB.set(now.b); U.uA.value.copy(cA); U.uB.value.copy(cB); U.uTwo.value = now.two; U.uBoil.value = Math.min(1, boil + more); U.uSwirl.value = now.swirl; U.uGlow.value = now.glow + hot * 0.8; U.uCrust.value = now.crust * (1 - hot * 0.6); U.uKick.value = kick;
  const S = steam.material.uniforms, K = sparks.material.uniforms; S.uAmount.value = Math.min(1, (now.steam + more) * quality); S.uSwirl.value = now.swirl; S.uSpread.value = 0.42 + more * 0.3; S.uBurst.value = more; S.uView.value = K.uView.value = halo.material.uniforms.uView.value = view;
  S.uColor.value.copy(cA).lerp(cT.set(0xffffff), 0.72); S.uOpacity.value = 0.5; K.uAmount.value = Math.min(1, (now.spark * 0.75 + more) * quality); K.uRise.value = 1.1 + more; K.uSpread.value = 0.5; K.uBurst.value = more; K.uColor.value.copy(cA); K.uSwirl.value = now.swirl * 0.3;
  glow.material.uniforms.uColor.value.copy(cA).lerp(cB, now.two * 0.5); glow.material.uniforms.uPower.value = (0.16 + 0.34 * now.glow + hot * 0.5 + kick * 0.2) * (0.9 + 0.1 * Math.sin(clock * 9));
  embers.forEach((e, i) => { const f = 0.55 + 0.45 * Math.sin(clock * (5 + i * 1.7) + i * 2); e.material.color.setRGB(1, 0.32 + 0.3 * f, 0.08 * f); e.scale.setScalar((0.8 + 0.3 * f + hot * 0.3) * (1 + fire * 0.55)); e.position.y = 0.13 + Math.max(0, fire) * 0.1 * f; });
  if (roomNow === 'magic') { // 받침의 고리와 수정 조각은 구슬의 빛깔을 따른다
    rune.material.color.copy(cA).lerp(cB, now.two * 0.5).multiplyScalar(0.75 + 0.25 * Math.sin(clock * 3) + hot); rune.rotation.z = clock * 0.6;
    shards.forEach((c, i) => { const a = clock * 0.9 + i * 2.094; c.position.set(Math.cos(a) * 0.95, 1.15 + Math.sin(clock * 1.6 + i * 2) * 0.16, Math.sin(a) * 0.95); c.rotation.set(a, clock * 1.3 + i, 0); c.material.color.copy(i % 2 ? cA : cB); });
  }
  // 구슬: 형태와 벼리기에 따른 모양, 길과 끝의 재료는 둘레를 도는 조각
  const f = FORM[shape.form] || FORM.bolt, g = forged ? FORGED[forged] || [1, 1, 1] : [1, 1, 1], lerp = Math.min(1, dt * 9), sx = f[0] * g[0], sy = f[1] * g[1], sz = f[2] * g[2];
  orb.position.set(ox, oy, oz); orb.scale.setScalar(Math.max(0.001, scale)); orbCore.scale.set(orbCore.scale.x + (sx - orbCore.scale.x) * lerp, orbCore.scale.y + (sy - orbCore.scale.y) * lerp, orbCore.scale.z + (sz - orbCore.scale.z) * lerp); orbCore.rotation.y += dt * f[3] * (1 + heat * 2);
  O.uA.value.copy(cA); O.uB.value.copy(cB); O.uTwo.value = now.two; O.uHeat.value = heat; O.uWobble.value = wob; O.uFlash.value = kick * (motion && motion.kind === 'forge' ? 0.5 : 0.15);
  halo.material.uniforms.uColor.value.copy(heat > 0.3 ? cT.set(0xffb060) : cA); halo.material.uniforms.uAmount.value = (0.5 + 0.25 * now.glow + heat * 0.4) * (held ? 1.5 : 1) * (scale > 0.05 ? 1 : 0);
  chips.forEach((c, i) => { const css = shape.chips[i]; c.visible = !!css && scale > 0.5; if (!css) return; const a = clock * 2.2 + i * Math.PI; c.material.color.set(css); c.position.set(Math.cos(a) * 0.52, Math.sin(a * 1.3) * 0.12, Math.sin(a) * 0.52); c.rotation.set(a, a * 0.7, 0); });
  // 허수아비: 진짜 마법이 가까이 오면 흔들린다
  for (const d of props) {
    const u = d.userData; u.t += dt; u.sway *= Math.max(0, 1 - dt * 3.2);
    if (flying && u.sway < 0.3) for (const c of flying) { if (!c.mesh) continue; root.worldToLocal(v1.copy(c.mesh.position)); if (Math.hypot(v1.x - u.x, v1.z - u.z) < 1.5 && v1.y < 3.2) { u.sway = 1; u.t = 0; break; } }
    d.rotation.x = Math.sin(u.t * 13) * 0.42 * u.sway; d.rotation.z = Math.cos(u.t * 11) * 0.16 * u.sway;
  }
  if (queued && !busy()) { const q = queued; queued = null; q(); }
}

/** 카메라를 미리 보기 창(rect)의 한가운데에 무대가 오도록 놓는다. 창이 화면의 일부여도 그 안에 솥, 모루, 허수아비가 다 들어온다 */
function aim(rect: Rect, W: number, H: number) {
  if (!shown || rect.width < 8 || rect.height < 8) return; const a = rect.width / rect.height;
  let tv = Math.max(0.33, 0.44 / a), back = 1; const full = tv * H / rect.height, MAX = 4.2; // 창의 세로 절반이 보는 각(탄젠트). 좁은 창에서는 옆이 잘리지 않게 넓힌다
  if (full > MAX) back = full / MAX; // 화면에 견주어 창이 아주 작으면 뒤로 물러선다
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.min(full, MAX))); camera.setViewOffset(W, H, W / 2 - (rect.left + rect.width / 2), H / 2 - (rect.top + rect.height / 2), W, H);
  view = H * (renderer.getPixelRatio ? renderer.getPixelRatio() : 1);
  const sx = Math.sin(clock * 0.5) * 0.14, sy = Math.sin(clock * 0.37) * 0.05, push = kick * 0.16;
  v1.set(LOOK[0] + (EYE[0] - LOOK[0]) * back + sx, EYE[1] * back + sy + (Math.sin(clock * 47) * 0.02) * kick, LOOK[2] + (EYE[2] - LOOK[2]) * (back - push * 0.05)); root.localToWorld(v1); camera.position.copy(v1);
  local(LOOK, v2); root.localToWorld(v2); camera.rotation.order = 'YXZ'; camera.lookAt(v2);
}
/** 카메라를 게임의 것으로 돌려놓는다 */
function release() { camera.clearViewOffset(); applyViewport(); }
/** 시험 사격이 나가는 자리 (세계 좌표) */
function origin(to: V3) { root.localToWorld(local(HOVER, to)); return to; }
/** 허수아비의 자리 (세계 좌표의 [x, z]) */
const targets = () => DUMMIES.map(([x, z]) => [root.position.x + x, root.position.z + z]);
/** 구슬이 화면의 어디에 있는가 (px). 화면 밖의 칸으로 이어 날릴 때 쓴다 */
function onScreen(W: number, H: number) { orb.getWorldPosition(v1); v1.project(camera); return { x: (v1.x + 1) / 2 * W, y: (1 - v1.y) / 2 * H }; }
function on(name: string, f: (name: string, data?: unknown) => void) { (heard[name] = heard[name] || []).push(f); }
/** 흐르는 모션이 끝난 뒤에 할 일 하나. 새로 맡기면 앞의 것은 잊는다 */
function after(f: () => void) { if (busy()) queued = f; else f(); }

export default { place, hide, room, heat, look, toss, make, equip, later, forge, unforge, skip, busy, calm, frame, aim, release, origin, targets, onScreen, on, after, DUMMIES, get shown() { return shown; }, get held() { return held; }, get motion() { return motion; }, get root() { return root; }, get decor() { return decor; }, get roomNow() { return roomNow; }, get stand() { return mag; } };
