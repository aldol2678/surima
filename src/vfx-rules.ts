/* 마법 그림의 표. 화면 없이 셈만 한다 (시험: node docs/vfx.test.mts).
   속성(ELEMENTS)은 색·입자·착탄·흔적을, 형태(FORMS)는 자리·움직임·크기를 맡는다. 짝마다 따로 적은 그림은 없다: vfx.ts가 속성의 줄(Puff)을 형태의 자리에 놓아 만든다.
   새 속성은 ELEMENTS에 한 줄, 새 형태는 FORMS에 한 줄이면 나머지와 저절로 짝지어진다. 표에 없는 속성(짙은 것, 겹친 것, 앞으로 생길 것)은 learn이 workshop-parts.json의 칸을 읽어 만든다.
   쓰는 법과 약속은 docs/SPELL_VFX.md */

/* ============================================================ 셈 ============================================================ */
/* 효과 전용 난수. 게임의 난수(Math.random)를 쓰지 않는다: 효과를 켜고 끄거나 줄여도 게임의 결과가 같아야 한다 */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed | 0; }
  next(): number { this.s = (this.s + 0x6D2B79F5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  in(a: number, b: number): number { return a + (b - a) * this.next(); }
  sign(): number { return this.next() < 0.5 ? -1 : 1; }
}
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

/* ============================================================ 입자 그림 열여섯. 한 장(vfx-parts.ts)의 칸 번호이고, 칸마다 네 장이 있다 ============================================================ */
const ART = { flame: 0, smoke: 1, spark: 2, drop: 3, leaf: 4, rock: 5, bolt: 6, ring: 7, vine: 8, star: 9, bubble: 10, crystal: 11, wave: 12, petal: 13, filing: 14, snow: 15, glow: 16 } as const; // glow는 그림이 아니라 셰이더의 둥근 빛
export type Art = keyof typeof ART;
const COLS = 16, NEXT = 32; // NEXT: 그림 번호에 장 × 32를 더해 보낸다

/* ============================================================ 색띠: 0(식은 겉) → 1(뜨거운 심). 다섯 색과 불투명도 다섯. 화면 색 그대로다 (톤매핑을 거치지 않는다)
   lit: 세상의 빛을 받는 정도(1 = 돌처럼, 0 = 스스로 빛난다). hot: 이보다 뜨거운 곳은 밤에도 스스로 빛난다 ============================================================ */
export type Ramp = { c: [string, string, string, string, string]; a: [number, number, number, number, number]; lit: number; hot: number };
const RAMPS: Record<string, Ramp> = {
  fire: { c: ['#3a0d08', '#a81f06', '#f0530c', '#ff9d24', '#ffe08c'], a: [0.85, 0.9, 0.88, 0.8, 0.7], lit: 0, hot: 0 },
  water: { c: ['#0b3a86', '#1a66c8', '#3f9fee', '#9fd8fa', '#eefaff'], a: [0.72, 0.78, 0.8, 0.86, 0.92], lit: 0.75, hot: 2 },
  wind: { c: ['#275f4c', '#4f9170', '#8fc28f', '#cbe5b2', '#f5fbe0'], a: [0.55, 0.55, 0.6, 0.66, 0.75], lit: 0.45, hot: 2 },
  earth: { c: ['#352314', '#5e4126', '#8e623a', '#ba8850', '#e4bf82'], a: [1, 1, 1, 1, 1], lit: 1, hot: 2 },
  steam: { c: ['#5b6b98', '#8797bd', '#b0bfd9', '#d3dcea', '#f0f1f2'], a: [0.55, 0.62, 0.7, 0.76, 0.82], lit: 0.8, hot: 2 },
  storm: { c: ['#4a1408', '#c23a06', '#ff8516', '#ffc43a', '#f3f7a6'], a: [0.82, 0.88, 0.85, 0.8, 0.72], lit: 0, hot: 0 },
  lava: { c: ['#1d1110', '#4a150c', '#d63204', '#ff8412', '#ffe27a'], a: [1, 1, 1, 0.95, 0.9], lit: 1, hot: 0.4 },
  soot: { c: ['#191414', '#2e2523', '#4a3d39', '#6d5d54', '#94816f'], a: [0.9, 0.9, 0.86, 0.8, 0.75], lit: 0.85, hot: 2 },
  dirt: { c: ['#3a2a1c', '#5c4329', '#7d6434', '#94823e', '#adaa50'], a: [1, 1, 1, 1, 1], lit: 1, hot: 2 },
  stone: { c: ['#4c4751', '#6e6870', '#90837b', '#af9d8a', '#d3c3af'], a: [1, 1, 1, 1, 1], lit: 1, hot: 2 },
  leaf: { c: ['#24481a', '#457a24', '#86b034', '#c6c848', '#efdc72'], a: [1, 1, 1, 1, 1], lit: 0.9, hot: 2 },
  dust: { c: ['#3a291a', '#62472c', '#8f6a42', '#b58c5a', '#dcbb88'], a: [0.84, 0.84, 0.82, 0.8, 0.78], lit: 0.95, hot: 2 },
  spark: { c: ['#a81c04', '#ff5a10', '#ff9a2a', '#ffcb5c', '#fff0b8'], a: [0.6, 0.5, 0.4, 0.35, 0.3], lit: 0, hot: 0 },
  volt: { c: ['#0f5a4a', '#2fae86', '#8df0b4', '#e2ffe0', '#ffffff'], a: [0.9, 0.85, 0.8, 0.8, 0.8], lit: 0, hot: 0 },
  cut: { c: ['#241a3e', '#5c449c', '#a68be6', '#dccffc', '#fbf7ff'], a: [0.5, 0.5, 0.5, 0.55, 0.6], lit: 0, hot: 0 },
  ash: { c: ['#4a1408', '#8e2a0a', '#5a4a44', '#7d6d66', '#a09088'], a: [0.8, 0.8, 0.8, 0.8, 0.8], lit: 0.7, hot: 2 },
  zap: { c: ['#7a4e00', '#dd9f0a', '#ffdb3a', '#fff4a0', '#ffffff'], a: [0.85, 0.82, 0.8, 0.8, 0.85], lit: 0, hot: 0 },
  vine: { c: ['#17380f', '#2f6a1c', '#57a02c', '#93cc48', '#d8f08c'], a: [1, 1, 1, 1, 1], lit: 0.95, hot: 2 },
  petal: { c: ['#8a2f4e', '#c9587a', '#ec8fa6', '#f9c2c8', '#fff0e6'], a: [1, 1, 1, 1, 1], lit: 0.85, hot: 2 },
  cloud: { c: ['#8494bb', '#a9b7d6', '#cbd6ea', '#e6ecf6', '#ffffff'], a: [0.72, 0.78, 0.84, 0.88, 0.92], lit: 0.85, hot: 2 },
  ray: { c: ['#c98414', '#f6b930', '#ffdf68', '#fff1b0', '#ffffff'], a: [0.5, 0.42, 0.36, 0.34, 0.4], lit: 0, hot: 0 },
  foam: { c: ['#1f6f8c', '#5fc2d6', '#a6e8f1', '#dcf8fb', '#ffffff'], a: [0.4, 0.48, 0.6, 0.8, 0.95], lit: 0.7, hot: 2 },
  tone: { c: ['#3d2470', '#7450b4', '#ab84e8', '#d6bdff', '#f8f2ff'], a: [0.62, 0.6, 0.6, 0.64, 0.72], lit: 0.15, hot: 0.5 },
  iron: { c: ['#1c1c25', '#383a48', '#5f6377', '#969cb4', '#e2e7f5'], a: [1, 1, 1, 1, 1], lit: 1, hot: 2 },
  flux: { c: ['#31105f', '#7230cc', '#ad66ff', '#d9b2ff', '#fcf2ff'], a: [0.72, 0.66, 0.6, 0.55, 0.55], lit: 0, hot: 0 },
  ice: { c: ['#1d4b94', '#3585d2', '#69b8ee', '#a9ddf9', '#f2fcff'], a: [0.96, 0.95, 0.94, 0.95, 1], lit: 0.75, hot: 2 },
  frost: { c: ['#5f93c4', '#86b8de', '#b0d6ef', '#d6edf9', '#ffffff'], a: [0.55, 0.6, 0.66, 0.74, 0.82], lit: 0.8, hot: 2 },
};
const ROW: Record<string, number> = {}, ROW_KEYS: string[] = [];
const rank = (): void => { ROW_KEYS.length = 0; for (const k in RAMPS) { ROW[k] = ROW_KEYS.length; ROW_KEYS.push(k); } };

/* ============================================================ 입자 한 줄. 어디에서 어느 쪽으로 나가는지는 적지 않는다: at이 이름만 말하고, 그 자리는 형태가 정한다
   크기는 반지름 3 m짜리 효과를 기준으로 한 m, 빠르기 1은 형태가 정한 기본 빠르기 ============================================================ */
export type Place = 'core' | 'body' | 'low' | 'up' | 'mote' | 'root'; // 심, 몸, 바닥을 타고, 위로 튀는 것, 떠도는 것, 땅에 박히는 것
export type Puff = {
  at: Place; art: Art | 'cube'; row: string; n: number; v?: [number, number]; size: [number, number]; grow?: number; life: [number, number];
  g?: number; drag?: number; heat?: [number, number]; alpha?: number; wait?: [number, number]; lift?: number; swirl?: number; stretch?: number; tall?: number; upright?: boolean; frame?: number; flat?: boolean;
  sure?: boolean;    // 살짝 쏘거나 줄이는 단계에서도 개수를 지킨다 (물결처럼 하나하나가 뜻인 것)
  pull?: boolean;    // 밖에서 한가운데로 빨려든다
  pointed?: boolean; // 덩이(cube)의 위를 뾰족하게 깎는다
};
export type Linger = Puff & { rate: number; for: number };
/* 날아가는 몸의 겉. cut: 뚫린 정도, streak: 결의 길이, crust: 식은 딱지, soft: 가장자리의 부드러움, flow: 흐르는 빠르기, two: 둘째 색의 몫 */
export type Skin = { row: string; row2: string; two: number; cut: number; streak: number; crust: number; soft: number; flow: number; heat: number };
/* 모으는 길. 색을 빼도 갈리도록 속성마다 조각이 움직이는 길이 다르다 (자리는 way가 셈한다) */
export type Way = 'rise' | 'fall' | 'spin' | 'clump' | 'breathe' | 'vortex' | 'drip' | 'strike' | 'grow' | 'drift' | 'shine' | 'float' | 'pulse' | 'pull' | 'set';
export type Bit = { art: Art | 'cube'; row: string; size: [number, number]; alpha: number; frame?: number; fast?: number; stand?: boolean; roll?: number; glowing?: boolean; pointed?: boolean };
/* 나는 모습. tail: 꼬리 길이, rings: 몸을 감는 초승달, beats: 일정한 사이로 뒤에 서는 물결, arcs: 튀는 번개, solid: 몸이 단단한 덩이(심, 곁) */
export type Fly = { tail: number; rings?: string; beats?: string; arcs?: string; solid?: [string, string]; pointed?: boolean };
/* 벽. sheet: 너머가 비치는 장막, slab: 막아서는 덩이 (게임의 벽이 막는가는 workshop-parts.json이 정하고, 여기는 그림만) */
export type WallLook = { body: 'sheet' | 'slab'; art: Art | 'cube'; row: string };
export type Element = {
  name: string; color: string; light: [number, number, number]; glow: number; lightK: number; skin: Skin;
  gather: { art: Art | 'cube'; row: string; art2: Art | 'cube'; row2: string; way: Way };
  fly: Fly; orbit: Bit[]; sign: number[]; wall: WallLook; // sign: hit 가운데 이 속성을 한눈에 알리는 줄. 겹친 속성은 둘째 것의 sign만 빌린다
  shed: Puff[]; hit: Puff[]; linger: Linger[];
  mark: { kind: number; row: string; life: number; grass: { flat: number; char: number; wet: number } };
  mark2?: { kind: number; row: string };
  crown: number;  // 착탄에 솟는 몸(기둥)의 몫
  bind?: string;  // 이 속성에 맞아 멈칫하거나 눈이 먼 적에게 그릴 상태 (STATUS의 이름). 없으면 별이 돈다
  wave?: string;  // 바닥에 퍼지는 고리의 색띠. 빈 글자면 고리가 없다. 적지 않으면 몸의 색
  soil?: number;  // 맞은 땅에서 튀는 흙과 돌의 몫 (적지 않으면 1)
  dense?: boolean; over?: [string, string];
};
const MARK = { ring: 0, scorch: 1, wet: 2, swept: 3, crater: 4, lava: 5, call: 6, pool: 7, seam: 8, whorl: 9, branch: 10, vines: 11, mist: 12, rays: 13, foam: 14, ripples: 15, field: 16, frost: 17 } as const;

const ELEMENTS: Record<string, Element> = {
  /* 불은 솟는다: 혀 모양 불길, 검은 연기, 오래 뜨는 불티 */
  fire: {
    name: '불', color: '#ff7a26', light: [1, 0.46, 0.13], glow: 1, lightK: 1, crown: 0,
    skin: { row: 'fire', row2: 'fire', two: 0, cut: 0.62, streak: 0.35, crust: 0, soft: 0.16, flow: 1.5, heat: 1 },
    gather: { art: 'flame', row: 'fire', art2: 'spark', row2: 'spark', way: 'rise' },
    fly: { tail: 3.1 }, orbit: [{ art: 'flame', row: 'fire', size: [0.32, 0.56], alpha: 0.95, stand: true }], sign: [2, 5], wall: { body: 'sheet', art: 'flame', row: 'fire' },
    shed: [
      { at: 'body', art: 'flame', row: 'fire', n: 24, size: [0.16, 0.36], life: [0.16, 0.34], g: 3, heat: [0.95, 0.25], upright: true },
      { at: 'body', art: 'spark', row: 'spark', n: 22, v: [0.4, 1], size: [0.05, 0.09], life: [0.35, 0.8], g: -1, stretch: 1.6, heat: [1, 0.3] },
      { at: 'body', art: 'smoke', row: 'soot', n: 7, size: [0.3, 0.5], grow: 1.8, life: [0.5, 0.9], g: 1.4, alpha: 0.4, heat: [0.6, 0.2], wait: [0.08, 0.16] },
    ],
    hit: [
      { at: 'mote', art: 'smoke', row: 'soot', n: 9, v: [0.2, 0.55], size: [0.75, 1.2], grow: 1.7, life: [1, 1.9], g: 1.7, drag: 2.4, alpha: 0.62, heat: [0.75, 0.3], wait: [0.14, 0.4], lift: 0.25 },
      { at: 'core', art: 'smoke', row: 'fire', n: 12, v: [0.25, 0.7], size: [0.7, 1.1], grow: 1.35, life: [0.26, 0.46], g: 2, drag: 4, heat: [1.25, 0.2] },
      { at: 'body', art: 'flame', row: 'fire', n: 22, v: [0.35, 1.15], size: [0.4, 1.35], grow: 0.8, life: [0.32, 0.72], g: 6, drag: 4.6, heat: [1.1, 0.15], lift: 0.3, upright: true },
      { at: 'low', art: 'flame', row: 'fire', n: 12, v: [0.6, 1], size: [0.4, 0.7], life: [0.35, 0.8], g: 2, drag: 3.4, heat: [0.9, 0.1], upright: true, wait: [0.03, 0.12] },
      { at: 'up', art: 'cube', row: 'fire', n: 14, v: [0.7, 1.5], size: [0.08, 0.2], life: [0.7, 1.3], g: -13, heat: [0.95, 0] },
      { at: 'body', art: 'spark', row: 'spark', n: 28, v: [1.2, 2.4], size: [0.06, 0.12], life: [0.35, 0.95], g: -7, drag: 1.8, stretch: 2.6, heat: [1, 0.2] },
      { at: 'mote', art: 'spark', row: 'spark', n: 14, v: [0.1, 0.4], size: [0.045, 0.08], life: [1.2, 2.4], g: 1.5, drag: 1, heat: [0.85, 0.1], wait: [0.1, 0.5], lift: 0.5 },
    ],
    linger: [
      { at: 'low', art: 'flame', row: 'fire', n: 1, rate: 9, for: 2.6, v: [0, 0.05], size: [0.28, 0.5], life: [0.4, 0.75], g: 0.5, heat: [0.85, 0.2], upright: true },
      { at: 'mote', art: 'spark', row: 'spark', n: 1, rate: 7, for: 3.6, v: [0, 0.12], size: [0.035, 0.06], life: [0.9, 1.8], g: 1.1, drag: 0.8, heat: [0.8, 0.1], lift: 0.15 },
      { at: 'low', art: 'smoke', row: 'soot', n: 1, rate: 2.4, for: 4.2, v: [0, 0.05], size: [0.35, 0.5], grow: 2.2, life: [1.4, 2.2], g: 0.7, drag: 1, alpha: 0.32, heat: [0.6, 0.35] },
    ],
    mark: { kind: 1, row: 'fire', life: 9, grass: { flat: 0.75, char: 1, wet: 0 } },
  },
  /* 물은 떨어진다: 솟은 물기둥, 튀는 물방울, 퍼지는 물결, 젖은 땅 */
  water: {
    name: '물', color: '#3fa9f5', light: [0.22, 0.5, 1], glow: 0.35, lightK: 0.45, crown: 1,
    skin: { row: 'water', row2: 'water', two: 0, cut: 0.34, streak: 0.8, crust: 0, soft: 0.05, flow: 1.1, heat: 0.82 },
    gather: { art: 'drop', row: 'water', art2: 'cube', row2: 'water', way: 'fall' },
    fly: { tail: 3.1 }, orbit: [{ art: 'drop', row: 'water', size: [0.2, 0.4], alpha: 0.95, fast: 1.4 }], sign: [2, 0], wall: { body: 'sheet', art: 'drop', row: 'water' },
    shed: [
      { at: 'body', art: 'drop', row: 'water', n: 42, v: [0.3, 1.1], size: [0.09, 0.19], life: [0.3, 0.6], g: -13, stretch: 0.9, heat: [0.75, 0.55] },
      { at: 'body', art: 'cube', row: 'water', n: 14, v: [0.2, 0.7], size: [0.05, 0.11], life: [0.3, 0.6], g: -13, heat: [0.7, 0.5] },
    ],
    hit: [
      { at: 'low', art: 'ring', row: 'water', n: 3, v: [0, 0], size: [1.1, 1.5], grow: 3, life: [0.5, 0.85], alpha: 0.75, heat: [0.9, 0.5], flat: true, frame: 3, wait: [0, 0.3] },
      { at: 'body', art: 'smoke', row: 'steam', n: 6, v: [0.3, 0.7], size: [0.6, 0.95], grow: 1.5, life: [0.5, 0.9], g: -1, drag: 3, alpha: 0.4, heat: [0.65, 0.45] },
      { at: 'body', art: 'drop', row: 'water', n: 40, v: [0.4, 1.1], size: [0.12, 0.32], life: [0.55, 1.05], g: -15, drag: 0.6, stretch: 0.2, heat: [0.95, 0.5], lift: 1 },
      { at: 'core', art: 'drop', row: 'water', n: 16, v: [0.35, 0.8], size: [0.3, 0.52], life: [0.45, 0.8], g: -15, stretch: 0.15, heat: [1, 0.6], lift: 1.2 },
      { at: 'up', art: 'cube', row: 'water', n: 26, v: [0.7, 1.6], size: [0.08, 0.19], life: [0.8, 1.3], g: -15, heat: [0.85, 0.45] },
      { at: 'low', art: 'drop', row: 'water', n: 14, v: [0.9, 1.4], size: [0.12, 0.22], life: [0.35, 0.6], g: -9, stretch: 1.4, heat: [0.9, 0.6] },
    ],
    linger: [
      { at: 'low', art: 'ring', row: 'water', n: 1, rate: 3.2, for: 3, v: [0, 0], size: [0.3, 0.6], grow: 2.4, life: [0.6, 0.9], alpha: 0.5, heat: [0.85, 0.6], flat: true, frame: 0 },
      { at: 'mote', art: 'drop', row: 'water', n: 1, rate: 7, for: 1.1, v: [0, 0.3], size: [0.07, 0.13], life: [0.4, 0.7], g: -11, stretch: 0.8, heat: [0.8, 0.6], lift: 0.9 },
    ],
    mark: { kind: 2, row: 'water', life: 10, grass: { flat: 0.55, char: 0, wet: 1 } },
  },
  /* 바람은 스친다: 몸이 없다. 휘는 빛줄기와 잘린 잎, 누운 풀 */
  wind: {
    name: '바람', color: '#9fe870', light: [0.55, 0.95, 0.4], glow: 0.18, lightK: 0.22, crown: 0,
    skin: { row: 'wind', row2: 'wind', two: 0, cut: 0.9, streak: 1, crust: 0, soft: 0.1, flow: 2.6, heat: 0.8 },
    gather: { art: 'leaf', row: 'leaf', art2: 'ring', row2: 'wind', way: 'spin' },
    fly: { tail: 3.1, rings: 'wind' }, orbit: [{ art: 'leaf', row: 'leaf', size: [0.17, 0.21], alpha: 1, roll: 1 }, { art: 'leaf', row: 'leaf', size: [0.17, 0.21], alpha: 1, roll: 1 }, { art: 'ring', frame: 2, row: 'wind', size: [0.95, 0.95], alpha: 0.75, roll: 2 }], sign: [0, 3], wall: { body: 'sheet', art: 'ring', row: 'wind' },
    shed: [
      { at: 'body', art: 'ring', row: 'wind', n: 16, v: [0, 0.2], size: [0.35, 0.7], grow: 1.5, life: [0.16, 0.3], alpha: 0.8, heat: [0.75, 0.35], frame: 2, swirl: 9 },
      { at: 'body', art: 'leaf', row: 'leaf', n: 14, v: [0.3, 1], size: [0.1, 0.2], life: [0.5, 1.1], g: -2.4, drag: 2.2, heat: [0.8, 0.5], swirl: 5 },
    ],
    hit: [
      { at: 'body', art: 'ring', row: 'wind', n: 14, v: [0.5, 1.2], size: [0.8, 1.7], grow: 1.5, life: [0.2, 0.42], drag: 3, alpha: 0.85, heat: [0.72, 0.3], frame: 2, swirl: 7, wait: [0, 0.12] },
      { at: 'core', art: 'spark', row: 'wind', n: 16, v: [1.6, 3], size: [0.05, 0.1], life: [0.14, 0.32], drag: 3, stretch: 5, heat: [1, 0.6] },
      { at: 'low', art: 'smoke', row: 'dust', n: 7, v: [0.7, 1.2], size: [0.45, 0.8], grow: 1.8, life: [0.4, 0.8], drag: 3.6, alpha: 0.36, heat: [0.9, 0.7] },
      { at: 'body', art: 'leaf', row: 'leaf', n: 28, v: [0.5, 1.4], size: [0.13, 0.27], life: [0.8, 1.8], g: -2.6, drag: 2.1, heat: [0.85, 0.45], swirl: 5, lift: 0.5 },
      { at: 'up', art: 'cube', row: 'leaf', n: 16, v: [0.6, 1.3], size: [0.04, 0.09], life: [0.7, 1.2], g: -10, heat: [0.6, 0.3] },
    ],
    linger: [
      { at: 'mote', art: 'leaf', row: 'leaf', n: 1, rate: 10, for: 2.8, v: [0, 0.25], size: [0.12, 0.2], life: [1, 1.8], g: -0.9, drag: 1.4, heat: [0.8, 0.5], swirl: 1.4, lift: 0.7 },
      { at: 'low', art: 'ring', row: 'wind', n: 1, rate: 2.5, for: 1, v: [0, 0.3], size: [0.6, 0.9], grow: 1.5, life: [0.3, 0.5], alpha: 0.4, heat: [0.8, 0.4], frame: 2, flat: true, swirl: 4 },
    ],
    mark: { kind: 3, row: 'wind', life: 8, grass: { flat: 0.92, char: 0, wet: 0 } },
  },
  /* 흙은 튄다: 무겁고, 스스로 빛나지 않는다. 솟아 박히는 돌, 먼지 */
  earth: {
    name: '흙', color: '#d9a45b', light: [1, 0.72, 0.38], glow: 0, lightK: 0, crown: 0,
    skin: { row: 'earth', row2: 'dust', two: 0.35, cut: 0.34, streak: 0.4, crust: 0, soft: 0.2, flow: 1, heat: 0.8 },
    gather: { art: 'cube', row: 'stone', art2: 'rock', row2: 'earth', way: 'clump' },
    fly: { tail: 1.6, solid: ['stone', 'earth'] }, orbit: [{ art: 'cube', row: 'stone', size: [0.13, 0.37], alpha: 1 }, { art: 'cube', row: 'stone', size: [0.13, 0.37], alpha: 1 }, { art: 'cube', row: 'earth', size: [0.13, 0.37], alpha: 1 }], sign: [3, 6], wall: { body: 'slab', art: 'cube', row: 'stone' },
    shed: [
      { at: 'body', art: 'smoke', row: 'dust', n: 13, v: [0, 0.3], size: [0.25, 0.42], grow: 1.8, life: [0.25, 0.55], drag: 2, alpha: 0.7, heat: [0.5, 0.15] },
      { at: 'body', art: 'cube', row: 'stone', n: 18, v: [0.2, 0.8], size: [0.12, 0.27], life: [0.5, 0.9], g: -14, heat: [0.7, 0.4] },
    ],
    hit: [
      { at: 'low', art: 'smoke', row: 'dust', n: 14, v: [0.8, 1.3], size: [0.65, 1.1], grow: 1.9, life: [0.6, 1.3], drag: 4.2, alpha: 0.72, heat: [0.85, 0.45] },
      { at: 'core', art: 'smoke', row: 'dust', n: 9, v: [0.4, 0.9], size: [0.55, 0.9], grow: 1.5, life: [0.22, 0.4], drag: 4, alpha: 0.95, heat: [1.05, 0.7] },
      { at: 'body', art: 'smoke', row: 'dust', n: 9, v: [0.4, 0.9], size: [0.8, 1.25], grow: 1.6, life: [0.6, 1.2], g: -0.6, drag: 4, alpha: 0.78, heat: [0.75, 0.4], lift: 0.4 },
      { at: 'up', art: 'cube', row: 'stone', n: 24, v: [0.7, 1.5], size: [0.2, 0.62], life: [1.3, 2.2], g: -17, heat: [0.95, 0.7] },
      { at: 'up', art: 'cube', row: 'earth', n: 24, v: [0.5, 1.6], size: [0.1, 0.32], life: [1, 1.8], g: -17, heat: [0.7, 0.4] },
      { at: 'body', art: 'rock', row: 'stone', n: 12, v: [0.7, 1.4], size: [0.16, 0.34], life: [0.6, 1.1], g: -16, heat: [0.9, 0.7], lift: 0.6 },
      { at: 'root', art: 'cube', row: 'stone', n: 9, size: [0.34, 0.62], life: [6, 7.5], heat: [0.95, 0.75], tall: 2.3, wait: [0, 0.09] },
    ],
    linger: [
      { at: 'low', art: 'smoke', row: 'dust', n: 1, rate: 4, for: 1.6, v: [0, 0.12], size: [0.5, 0.8], grow: 1.8, life: [0.9, 1.6], g: 0.2, drag: 1.4, alpha: 0.32, heat: [0.8, 0.6] },
      { at: 'root', art: 'cube', row: 'earth', n: 1, rate: 5, for: 0.8, v: [0, 0.2], size: [0.05, 0.1], life: [0.6, 1], g: -9, heat: [0.6, 0.4], lift: 1 },
    ],
    mark: { kind: 4, row: 'earth', life: 10, grass: { flat: 1, char: 0.45, wet: 0 } },
  },
  /* 증기: 불과 물이 맞돈다. 하얀 김이 바닥을 타고 퍼진다 */
  steam: {
    name: '증기', color: '#eef4f6', light: [0.8, 0.84, 1], glow: 0.16, lightK: 0.28, crown: 0.5,
    skin: { row: 'steam', row2: 'fire', two: 0.12, cut: 0.42, streak: 0.12, crust: 0, soft: 0.3, flow: 0.8, heat: 0.78 },
    gather: { art: 'smoke', row: 'steam', art2: 'drop', row2: 'water', way: 'breathe' },
    fly: { tail: 3.1 }, orbit: [{ art: 'smoke', row: 'steam', size: [0.6, 0.6], alpha: 0.5 }, { art: 'smoke', row: 'steam', size: [0.6, 0.6], alpha: 0.5 }, { art: 'drop', row: 'water', size: [0.13, 0.13], alpha: 0.9, fast: 0.8 }], sign: [1, 3], wall: { body: 'sheet', art: 'smoke', row: 'steam' },
    shed: [
      { at: 'body', art: 'smoke', row: 'steam', n: 26, v: [0, 0.35], size: [0.3, 0.52], grow: 2.1, life: [0.4, 0.85], g: 0.5, drag: 2, alpha: 0.6, heat: [0.62, 0.4] },
      { at: 'body', art: 'spark', row: 'spark', n: 8, v: [0.2, 0.8], size: [0.05, 0.08], life: [0.2, 0.4], stretch: 1.4, heat: [0.9, 0.3] },
      { at: 'body', art: 'drop', row: 'water', n: 10, v: [0.2, 0.8], size: [0.07, 0.13], life: [0.3, 0.5], g: -11, stretch: 0.8, heat: [0.8, 0.6] },
    ],
    hit: [
      { at: 'core', art: 'flame', row: 'fire', n: 8, v: [0.4, 0.9], size: [0.45, 0.8], life: [0.16, 0.3], drag: 3, heat: [0.9, 0.2], upright: true },
      { at: 'low', art: 'smoke', row: 'steam', n: 22, v: [0.6, 1.1], size: [0.6, 1.05], grow: 1.75, life: [1.3, 2.6], g: 0.12, drag: 2.7, alpha: 0.46, heat: [0.6, 0.36] },
      { at: 'body', art: 'smoke', row: 'steam', n: 13, v: [0.4, 0.9], size: [0.75, 1.25], grow: 1.8, life: [0.8, 1.7], g: 1.5, drag: 3.2, alpha: 0.52, heat: [0.72, 0.42], lift: 0.6 },
      { at: 'body', art: 'drop', row: 'water', n: 18, v: [0.7, 1.5], size: [0.1, 0.2], life: [0.4, 0.8], g: -13, stretch: 1, heat: [0.9, 0.6], lift: 0.5 },
      { at: 'body', art: 'spark', row: 'spark', n: 10, v: [1, 2], size: [0.05, 0.09], life: [0.25, 0.5], g: -4, stretch: 2, heat: [0.9, 0.2] },
    ],
    linger: [{ at: 'low', art: 'smoke', row: 'steam', n: 1, rate: 9, for: 3.2, v: [0.03, 0.22], size: [0.7, 1.05], grow: 1.6, life: [1.2, 2], g: 0.1, drag: 0.8, alpha: 0.34, heat: [0.6, 0.45] }],
    mark: { kind: 2, row: 'steam', life: 8, grass: { flat: 0.35, char: 0, wet: 0.8 } },
  },
  /* 불바람: 불이 바람에 감긴다. 불의 초승달과 바람의 초승달이 서로 엇갈려 돌고, 솟으면 불 회오리 기둥이 된다. 불과 달리 곧게 선 불길도 검은 연기도 거의 없고, 번개와 달리 꺾인 줄이 없다 */
  storm: {
    name: '불바람', color: '#ffb03a', light: [1, 0.64, 0.2], glow: 0.9, lightK: 0.95, crown: 0,
    skin: { row: 'storm', row2: 'wind', two: 0.46, cut: 0.72, streak: 0.95, crust: 0, soft: 0.1, flow: 2.3, heat: 1 },
    gather: { art: 'ring', row: 'wind', art2: 'flame', row2: 'storm', way: 'vortex' },
    fly: { tail: 3.1, rings: 'wind' }, orbit: [{ art: 'flame', row: 'storm', size: [0.3, 0.52], alpha: 0.95, stand: true }, { art: 'ring', frame: 2, row: 'storm', size: [0.9, 0.9], alpha: 0.9, roll: 2 }, { art: 'ring', frame: 2, row: 'wind', size: [0.85, 0.85], alpha: 0.8, roll: 2 }], sign: [7, 1], wall: { body: 'sheet', art: 'flame', row: 'storm' },
    shed: [
      { at: 'body', art: 'flame', row: 'storm', n: 11, size: [0.16, 0.34], life: [0.16, 0.32], g: 2, heat: [1, 0.25], swirl: 11, upright: true },
      { at: 'body', art: 'ring', row: 'wind', n: 7, v: [0, 0.2], size: [0.32, 0.6], grow: 1.4, life: [0.15, 0.28], alpha: 0.75, heat: [0.72, 0.35], frame: 2, swirl: 12 },
      { at: 'body', art: 'spark', row: 'spark', n: 24, v: [0.4, 1.2], size: [0.05, 0.09], life: [0.3, 0.8], stretch: 2, heat: [1, 0.3], swirl: 9 },
      { at: 'body', art: 'ring', row: 'storm', n: 7, v: [0, 0.2], size: [0.36, 0.66], grow: 1.3, life: [0.14, 0.26], alpha: 0.9, heat: [1, 0.4], frame: 2, swirl: 13 },
    ],
    hit: [
      { at: 'mote', art: 'smoke', row: 'soot', n: 3, v: [0.3, 0.6], size: [0.5, 0.8], grow: 1.6, life: [0.7, 1.2], g: 1.8, drag: 2.2, alpha: 0.32, heat: [0.7, 0.3], swirl: 3.5, wait: [0.3, 0.5] },
      { at: 'body', art: 'flame', row: 'storm', n: 13, v: [0.5, 1.25], size: [0.35, 1.15], life: [0.32, 0.72], wait: [0.05, 0.13], g: 4, drag: 3.4, heat: [1.15, 0.2], swirl: 8, lift: 0.35, upright: true },
      { at: 'body', art: 'ring', row: 'wind', n: 12, v: [0.4, 1], size: [1, 1.8], grow: 1.4, life: [0.22, 0.42], drag: 2.4, alpha: 0.8, heat: [0.72, 0.3], frame: 2, swirl: 11, wait: [0, 0.2] },
      { at: 'mote', art: 'ring', row: 'storm', n: 5, v: [0.1, 0.4], size: [0.9, 1.5], grow: 1.3, life: [0.2, 0.36], heat: [1, 0.4], frame: 2, swirl: 10, wait: [0.12, 0.42], lift: 0.5 },
      { at: 'body', art: 'spark', row: 'spark', n: 34, v: [0.9, 2.1], size: [0.05, 0.11], life: [0.5, 1.3], g: 0.5, drag: 1.4, stretch: 2.6, heat: [1, 0.2], swirl: 7, lift: 0.4 },
      { at: 'up', art: 'cube', row: 'fire', n: 14, v: [0.6, 1.4], size: [0.07, 0.18], life: [0.8, 1.4], g: -11, heat: [0.9, 0] },
      { at: 'body', art: 'leaf', row: 'ash', n: 12, v: [0.5, 1.3], size: [0.11, 0.2], life: [0.8, 1.6], g: -1, drag: 1.8, heat: [0.1, 0.8], swirl: 6, lift: 0.6 },
      { at: 'core', art: 'ring', row: 'storm', n: 7, v: [0.35, 1], size: [1.4, 2.3], grow: 1.35, life: [0.28, 0.52], drag: 3, heat: [1.15, 0.35], frame: 2, swirl: 12 }, // 맨 나중에 적어 불 위에 그린다
    ],
    linger: [
      { at: 'low', art: 'spark', row: 'spark', n: 1, rate: 14, for: 2.6, v: [0.1, 0.3], size: [0.04, 0.07], life: [0.7, 1.4], g: 0.9, drag: 0.6, stretch: 1.2, heat: [0.9, 0.2], swirl: 3.4 },
      { at: 'low', art: 'flame', row: 'storm', n: 1, rate: 5, for: 1.8, v: [0, 0.1], size: [0.25, 0.42], life: [0.35, 0.6], g: 0.5, heat: [0.85, 0.2], swirl: 3, upright: true },
      { at: 'low', art: 'smoke', row: 'soot', n: 1, rate: 2, for: 3.4, v: [0, 0.05], size: [0.35, 0.5], grow: 2.1, life: [1.2, 2], g: 0.7, drag: 1, alpha: 0.28, heat: [0.6, 0.35] },
    ],
    mark: { kind: 9, row: 'storm', life: 9, grass: { flat: 0.85, char: 0.85, wet: 0 } },
  },
  /* 용암: 무겁고 느리다. 튀어 오른 덩이가 검은 돌로 굳는다 */
  lava: {
    name: '용암', color: '#ff4d00', light: [1, 0.3, 0.05], glow: 0.85, lightK: 1, crown: 0.75,
    skin: { row: 'lava', row2: 'lava', two: 0, cut: 0.2, streak: 0.2, crust: 0.85, soft: 0.06, flow: 0.55, heat: 0.95 },
    gather: { art: 'cube', row: 'lava', art2: 'spark', row2: 'spark', way: 'drip' },
    fly: { tail: 2 }, orbit: [{ art: 'cube', row: 'lava', size: [0.12, 0.31], alpha: 1, glowing: true }], sign: [3, 2], wall: { body: 'slab', art: 'cube', row: 'lava' },
    shed: [
      { at: 'body', art: 'cube', row: 'lava', n: 26, v: [0.2, 0.9], size: [0.07, 0.17], life: [0.6, 1.1], g: -12, heat: [0.9, 0.1] },
      { at: 'body', art: 'drop', row: 'lava', n: 14, v: [0.1, 0.5], size: [0.16, 0.3], life: [0.3, 0.6], g: -11, stretch: 0.8, heat: [0.95, 0.5] },
      { at: 'body', art: 'smoke', row: 'soot', n: 7, size: [0.28, 0.44], grow: 1.8, life: [0.5, 0.9], g: 1.2, alpha: 0.4, heat: [0.5, 0.2] },
    ],
    hit: [
      { at: 'mote', art: 'smoke', row: 'soot', n: 7, v: [0.2, 0.5], size: [0.75, 1.15], grow: 1.6, life: [1, 1.9], g: 1.3, drag: 2.6, alpha: 0.6, heat: [0.5, 0.15], wait: [0.12, 0.4] },
      { at: 'core', art: 'smoke', row: 'lava', n: 8, v: [0.3, 0.7], size: [0.6, 0.95], grow: 1.2, life: [0.28, 0.5], g: -4, drag: 3, heat: [1.15, 0.5] },
      { at: 'body', art: 'drop', row: 'lava', n: 20, v: [0.6, 1.4], size: [0.22, 0.46], life: [0.5, 1], g: -14, stretch: 0.9, heat: [1, 0.45], lift: 0.75 },
      { at: 'up', art: 'cube', row: 'lava', n: 34, v: [0.6, 1.5], size: [0.13, 0.36], life: [1.8, 3], g: -15, heat: [1, 0] },
      { at: 'low', art: 'cube', row: 'lava', n: 12, v: [0.7, 1.2], size: [0.1, 0.22], life: [1.6, 2.6], g: -14, heat: [0.9, 0], lift: 0.4 },
      { at: 'root', art: 'cube', row: 'lava', n: 6, size: [0.24, 0.42], life: [6, 7.5], heat: [0.62, -0.1], tall: 1.25, wait: [0, 0.12] },
      { at: 'body', art: 'spark', row: 'spark', n: 14, v: [1, 1.9], size: [0.06, 0.1], life: [0.4, 0.8], g: -8, stretch: 1.8, heat: [1, 0.2] },
    ],
    linger: [
      { at: 'low', art: 'cube', row: 'lava', n: 1, rate: 8, for: 2.4, v: [0, 0.2], size: [0.07, 0.15], life: [0.6, 1], g: -8, heat: [1, 0.2], lift: 1.1 },
      { at: 'low', art: 'spark', row: 'spark', n: 1, rate: 5, for: 3.2, v: [0, 0.1], size: [0.04, 0.06], life: [0.8, 1.5], g: 1, heat: [0.9, 0.1], lift: 0.3 },
      { at: 'low', art: 'smoke', row: 'soot', n: 1, rate: 2.6, for: 4, v: [0, 0.04], size: [0.35, 0.55], grow: 2, life: [1.2, 2], g: 0.6, alpha: 0.3, heat: [0.45, 0.25] },
    ],
    mark: { kind: 5, row: 'lava', life: 9, grass: { flat: 1, char: 1, wet: 0 } },
  },
  /* 번개는 꺾인다: 굵은 줄기가 한순간에 뻗고 사라진다. 남는 것은 나뭇가지 모양으로 탄 자국과 잔 불꽃뿐이다 */
  lightning: {
    bind: 'shock',
    name: '번개', color: '#ffe45c', light: [1, 0.88, 0.42], glow: 0.7, lightK: 0.9, crown: 0, wave: '', soil: 0.7,
    skin: { row: 'zap', row2: 'volt', two: 0.2, cut: 0.82, streak: 1, crust: 0, soft: 0.06, flow: 3.6, heat: 1.1 },
    gather: { art: 'bolt', row: 'zap', art2: 'spark', row2: 'zap', way: 'strike' },
    fly: { tail: 4.4, arcs: 'zap' }, orbit: [{ art: 'bolt', row: 'zap', size: [0.7, 1.2], alpha: 0.85 }, { art: 'spark', row: 'zap', size: [0.07, 0.12], alpha: 0.95, fast: 3 }, { art: 'spark', row: 'zap', size: [0.07, 0.12], alpha: 0.95, fast: 3 }], sign: [0, 2], wall: { body: 'sheet', art: 'bolt', row: 'zap' },
    shed: [
      { at: 'body', art: 'bolt', row: 'zap', n: 13, v: [0.7, 1.5], size: [0.6, 1.1], life: [0.08, 0.16], drag: 6, stretch: 0.2, heat: [1, 0.85] },
      { at: 'body', art: 'spark', row: 'zap', n: 24, v: [0.6, 1.6], size: [0.045, 0.08], life: [0.2, 0.5], g: -8, stretch: 3, heat: [1, 0.4] },
    ],
    hit: [
      { at: 'core', art: 'bolt', row: 'zap', n: 11, v: [2, 3.8], size: [1.4, 2.5], life: [0.2, 0.38], drag: 16, stretch: 0.2, heat: [1, 0.85] },
      { at: 'low', art: 'bolt', row: 'zap', n: 7, v: [0.5, 1], size: [0.9, 1.5], life: [0.12, 0.3], drag: 9, flat: true, heat: [0.95, 0.6], wait: [0, 0.16] },
      { at: 'body', art: 'spark', row: 'zap', n: 40, v: [1.4, 3], size: [0.05, 0.1], life: [0.22, 0.55], g: -9, drag: 1.6, stretch: 3.6, heat: [1, 0.35] },
      { at: 'mote', art: 'bolt', row: 'volt', n: 4, v: [0, 0.1], size: [0.45, 0.8], life: [0.07, 0.13], heat: [1, 0.7], wait: [0.1, 0.4], lift: 0.4 },
      { at: 'mote', art: 'smoke', row: 'ash', n: 4, v: [0.1, 0.3], size: [0.4, 0.65], grow: 1.8, life: [0.7, 1.2], g: 1.2, drag: 2, alpha: 0.32, heat: [0.8, 0.6], wait: [0.12, 0.3] },
    ],
    linger: [
      { at: 'low', art: 'bolt', row: 'zap', n: 1, rate: 6, for: 1, v: [0, 0.1], size: [0.35, 0.6], life: [0.08, 0.14], heat: [1, 0.7], flat: true },
      { at: 'low', art: 'spark', row: 'zap', n: 1, rate: 9, for: 1.4, v: [0.1, 0.4], size: [0.035, 0.06], life: [0.25, 0.5], g: -9, stretch: 2.4, heat: [1, 0.3], lift: 0.9 },
    ],
    mark: { kind: 10, row: 'zap', life: 8, grass: { flat: 0.3, char: 0.6, wet: 0 } },
  },
  /* 식물은 자란다: 덩굴이 땅에서 뻗어 감고, 잎과 꽃잎이 늦게 진다 */
  plant: {
    bind: 'vine',
    name: '식물', color: '#5fbf4a', light: [0.5, 0.95, 0.35], glow: 0.08, lightK: 0.12, crown: 0, wave: 'vine',
    skin: { row: 'vine', row2: 'leaf', two: 0.3, cut: 0.36, streak: 0.75, crust: 0, soft: 0.1, flow: 0.9, heat: 0.8 },
    gather: { art: 'vine', row: 'vine', art2: 'petal', row2: 'petal', way: 'grow' },
    fly: { tail: 1.9, rings: 'vine' }, orbit: [{ art: 'leaf', row: 'vine', size: [0.2, 0.32], alpha: 1, roll: 1 }, { art: 'vine', row: 'vine', size: [0.5, 0.75], alpha: 1, stand: true }, { art: 'petal', row: 'petal', size: [0.13, 0.19], alpha: 1, roll: 1 }], sign: [0, 3], wall: { body: 'slab', art: 'vine', row: 'dirt' },
    shed: [
      { at: 'body', art: 'leaf', row: 'vine', n: 17, v: [0.2, 0.8], size: [0.11, 0.2], life: [0.5, 1], g: -2.6, drag: 2, heat: [0.8, 0.5] },
      { at: 'body', art: 'petal', row: 'petal', n: 9, v: [0.2, 0.7], size: [0.08, 0.14], life: [0.7, 1.4], g: -1.4, drag: 2, heat: [0.85, 0.6] },
    ],
    hit: [
      { at: 'root', art: 'vine', row: 'vine', n: 14, size: [0.95, 1.55], life: [2.6, 3.5], heat: [0.95, 0.65], upright: true, wait: [0, 0.16] },
      { at: 'low', art: 'smoke', row: 'dust', n: 6, v: [0.6, 1], size: [0.45, 0.8], grow: 1.7, life: [0.4, 0.8], drag: 3.6, alpha: 0.4, heat: [0.8, 0.5] },
      { at: 'body', art: 'leaf', row: 'vine', n: 28, v: [0.5, 1.3], size: [0.14, 0.3], life: [0.8, 1.7], g: -4, drag: 2, heat: [0.9, 0.5], lift: 0.5 },
      { at: 'mote', art: 'petal', row: 'petal', n: 18, v: [0.3, 0.9], size: [0.1, 0.18], life: [1.4, 2.6], g: -0.9, drag: 1.4, heat: [0.9, 0.6], swirl: 1.6, lift: 0.7 },
      { at: 'up', art: 'cube', row: 'dirt', n: 14, v: [0.5, 1.2], size: [0.08, 0.2], life: [0.8, 1.4], g: -16, heat: [0.7, 0.4] },
    ],
    linger: [
      { at: 'mote', art: 'petal', row: 'petal', n: 1, rate: 5, for: 3, v: [0, 0.2], size: [0.09, 0.15], life: [1.2, 2], g: -0.7, drag: 1.2, heat: [0.9, 0.6], swirl: 0.8, lift: 0.7 },
      { at: 'low', art: 'leaf', row: 'vine', n: 1, rate: 3, for: 2.4, v: [0, 0.15], size: [0.1, 0.17], life: [0.9, 1.5], g: -1.6, drag: 1.4, heat: [0.8, 0.5], lift: 0.6 },
    ],
    mark: { kind: 11, row: 'vine', life: 9, grass: { flat: 0.35, char: 0, wet: 0 } },
  },
  /* 구름은 뭉친다: 둥글고 큰 덩이가 천천히 부풀어 오래 머문다. 김(증기)과 달리 불티도 물방울도 없고 솟구치지 않는다 */
  cloud: {
    name: '구름', color: '#c9d6e8', light: [0.8, 0.88, 1], glow: 0.06, lightK: 0.12, crown: 0, wave: '', soil: 0.25,
    skin: { row: 'cloud', row2: 'cloud', two: 0, cut: 0.18, streak: 0, crust: 0, soft: 0.38, flow: 0.35, heat: 0.92 },
    gather: { art: 'smoke', row: 'cloud', art2: 'smoke', row2: 'frost', way: 'drift' },
    fly: { tail: 1.3 }, orbit: [{ art: 'smoke', row: 'cloud', size: [0.7, 1.05], alpha: 0.72 }], sign: [0, 1], wall: { body: 'sheet', art: 'smoke', row: 'cloud' },
    shed: [{ at: 'body', art: 'smoke', row: 'cloud', n: 16, v: [0, 0.25], size: [0.34, 0.6], grow: 1.5, life: [0.6, 1.2], g: 0.15, drag: 2.4, alpha: 0.72, heat: [0.85, 0.6] }],
    hit: [
      { at: 'body', art: 'smoke', row: 'cloud', n: 13, v: [0.3, 0.75], size: [1, 1.8], grow: 1.25, life: [1.4, 2.8], g: 0.2, drag: 2.9, alpha: 0.8, heat: [0.95, 0.65], lift: 0.25 },
      { at: 'low', art: 'smoke', row: 'cloud', n: 15, v: [0.6, 1.1], size: [0.9, 1.5], grow: 1.3, life: [2.6, 4.6], g: 0.02, drag: 3, alpha: 0.5, heat: [0.8, 0.55] },
      { at: 'core', art: 'smoke', row: 'cloud', n: 6, v: [0.2, 0.5], size: [0.9, 1.4], grow: 1.5, life: [0.4, 0.8], drag: 4, alpha: 0.9, heat: [1.05, 0.8] },
    ],
    linger: [{ at: 'low', art: 'smoke', row: 'cloud', n: 1, rate: 5, for: 4.4, v: [0.02, 0.12], size: [0.95, 1.5], grow: 1.3, life: [1.6, 2.6], g: 0.05, drag: 0.8, alpha: 0.42, heat: [0.8, 0.55] }],
    mark: { kind: 12, row: 'cloud', life: 6, grass: { flat: 0.1, char: 0, wet: 0.3 } },
  },
  /* 빛은 곧다: 굽지도 떨어지지도 않는 살과 네 갈래 별. 연기도 조각도 없다 */
  light: {
    bind: 'dazzle',
    name: '빛', color: '#fff3b0', light: [1, 0.93, 0.66], glow: 1, lightK: 1, crown: 0.9, soil: 0.3,
    skin: { row: 'ray', row2: 'ray', two: 0, cut: 0.42, streak: 1, crust: 0, soft: 0.34, flow: 0.5, heat: 0.82 },
    gather: { art: 'star', row: 'ray', art2: 'spark', row2: 'ray', way: 'shine' },
    fly: { tail: 6 }, orbit: [{ art: 'star', row: 'ray', size: [0.24, 0.42], alpha: 0.95 }, { art: 'spark', row: 'ray', size: [0.08, 0.13], alpha: 0.9, fast: 4 }], sign: [0, 1], wall: { body: 'sheet', art: 'star', row: 'ray' },
    shed: [
      { at: 'body', art: 'star', row: 'ray', n: 9, v: [0, 0.2], size: [0.14, 0.26], life: [0.25, 0.6], heat: [1, 0.6] },
      { at: 'body', art: 'spark', row: 'ray', n: 16, v: [0, 0.2], size: [0.04, 0.07], life: [0.3, 0.7], heat: [1, 0.4] },
    ],
    hit: [
      { at: 'core', art: 'star', row: 'ray', n: 2, v: [0, 0], size: [1.7, 2.4], grow: 1.25, life: [0.26, 0.42], heat: [1, 0.7], frame: 0, sure: true },
      { at: 'body', art: 'spark', row: 'ray', n: 30, v: [2.4, 3.8], size: [0.05, 0.1], life: [0.2, 0.42], drag: 2, stretch: 7, heat: [1, 0.6] },
      { at: 'low', art: 'spark', row: 'ray', n: 14, v: [1.6, 2.2], size: [0.06, 0.1], life: [0.25, 0.5], drag: 2.6, stretch: 6, heat: [0.95, 0.4] },
      { at: 'mote', art: 'star', row: 'ray', n: 16, v: [0.3, 1], size: [0.12, 0.3], life: [0.7, 1.7], g: 0.5, drag: 1.8, heat: [1, 0.4], wait: [0.05, 0.4], lift: 0.4 },
    ],
    linger: [{ at: 'mote', art: 'star', row: 'ray', n: 1, rate: 7, for: 2.2, v: [0, 0.06], size: [0.08, 0.17], life: [0.7, 1.4], g: 0.5, heat: [1, 0.4], lift: 0.3 }],
    mark: { kind: 13, row: 'ray', life: 5, grass: { flat: 0.15, char: 0, wet: 0 } },
  },
  /* 거품은 뜬다: 속이 빈 동그라미가 비틀거리며 떠올라 하나씩 터진다 */
  bubble: {
    name: '거품', color: '#9be8f0', light: [0.55, 0.9, 1], glow: 0.12, lightK: 0.2, crown: 0.3, wave: 'foam', soil: 0.4,
    skin: { row: 'foam', row2: 'water', two: 0.3, cut: 0.5, streak: 0.1, crust: 0.25, soft: 0.06, flow: 0.7, heat: 0.95 },
    gather: { art: 'bubble', row: 'foam', art2: 'bubble', row2: 'water', way: 'float' },
    fly: { tail: 0.9 }, orbit: [{ art: 'bubble', row: 'foam', size: [0.18, 0.46], alpha: 0.95 }], sign: [0, 1], wall: { body: 'sheet', art: 'bubble', row: 'foam' },
    shed: [
      { at: 'body', art: 'bubble', row: 'foam', n: 22, v: [0.1, 0.5], size: [0.09, 0.24], life: [0.5, 1.2], g: 1.4, drag: 2.6, heat: [0.8, 0.95] },
      { at: 'body', art: 'drop', row: 'water', n: 7, v: [0.2, 0.6], size: [0.05, 0.09], life: [0.25, 0.45], g: -12, stretch: 0.8, heat: [0.8, 0.6] },
    ],
    hit: [
      { at: 'body', art: 'bubble', row: 'foam', n: 26, v: [0.3, 1], size: [0.2, 0.58], life: [0.8, 2], g: 1.7, drag: 3, heat: [0.8, 1], lift: 0.25 },
      { at: 'core', art: 'bubble', row: 'foam', n: 3, v: [0.1, 0.3], size: [0.8, 1.3], grow: 1.5, life: [0.3, 0.55], heat: [0.95, 1], sure: true },
      { at: 'low', art: 'bubble', row: 'foam', n: 16, v: [0.6, 1.1], size: [0.14, 0.34], life: [0.7, 1.6], g: 0.9, drag: 3.4, heat: [0.85, 0.95] },
      { at: 'body', art: 'drop', row: 'water', n: 18, v: [0.6, 1.3], size: [0.07, 0.15], life: [0.35, 0.7], g: -14, stretch: 1, heat: [0.9, 0.6], lift: 0.5 },
    ],
    linger: [{ at: 'low', art: 'bubble', row: 'foam', n: 1, rate: 8, for: 3.2, v: [0, 0.1], size: [0.1, 0.28], life: [0.9, 1.8], g: 0.7, drag: 0.9, heat: [0.8, 1], lift: 0.1 }],
    mark: { kind: 14, row: 'foam', life: 8, grass: { flat: 0.25, char: 0, wet: 0.7 } },
  },
  /* 소리는 되풀이한다: 같은 사이를 둔 물결이 넷 잇달아 퍼지고, 흙알이 제자리에서 튄다 */
  sound: {
    name: '소리', color: '#d8b8ff', light: [0.78, 0.6, 1], glow: 0.2, lightK: 0.3, crown: 0, wave: '', soil: 0.5,
    skin: { row: 'tone', row2: 'tone', two: 0, cut: 0.62, streak: 0.15, crust: 0, soft: 0.14, flow: 2.2, heat: 0.62 },
    gather: { art: 'wave', row: 'tone', art2: 'wave', row2: 'tone', way: 'pulse' },
    fly: { tail: 1, beats: 'tone' }, orbit: [{ art: 'wave', row: 'tone', size: [0.6, 1], alpha: 0.7 }, { art: 'spark', row: 'tone', size: [0.07, 0.12], alpha: 0.9, fast: 1 }], sign: [0, 2], wall: { body: 'sheet', art: 'wave', row: 'tone' },
    shed: [
      { at: 'body', art: 'wave', row: 'tone', n: 6, v: [0, 0.05], size: [0.4, 0.6], grow: 1.7, life: [0.25, 0.4], alpha: 0.7, heat: [0.8, 0.4], frame: 0 },
      { at: 'body', art: 'spark', row: 'tone', n: 12, v: [0.3, 0.9], size: [0.04, 0.07], life: [0.2, 0.4], stretch: 1.4, heat: [0.95, 0.4] },
    ],
    hit: [
      { at: 'low', art: 'wave', row: 'tone', n: 1, v: [0, 0], size: [0.85, 0.85], grow: 3.4, life: [0.5, 0.5], heat: [0.66, 0.4], flat: true, frame: 0, sure: true },
      { at: 'low', art: 'wave', row: 'tone', n: 1, v: [0, 0], size: [0.85, 0.85], grow: 3.4, life: [0.5, 0.5], heat: [0.62, 0.38], flat: true, frame: 0, wait: [0.14, 0.14], sure: true },
      { at: 'core', art: 'wave', row: 'tone', n: 2, v: [0, 0], size: [0.8, 1], grow: 2, life: [0.3, 0.4], alpha: 0.9, heat: [0.8, 0.5], frame: 1, sure: true },
      { at: 'low', art: 'wave', row: 'tone', n: 1, v: [0, 0], size: [0.85, 0.85], grow: 3.4, life: [0.5, 0.5], alpha: 0.85, heat: [0.58, 0.34], flat: true, frame: 0, wait: [0.28, 0.28], sure: true },
      { at: 'low', art: 'wave', row: 'tone', n: 1, v: [0, 0], size: [0.85, 0.85], grow: 3.4, life: [0.55, 0.55], alpha: 0.7, heat: [0.54, 0.3], flat: true, frame: 0, wait: [0.42, 0.42], sure: true },
      { at: 'body', art: 'spark', row: 'tone', n: 22, v: [0.9, 1.8], size: [0.05, 0.09], life: [0.25, 0.5], drag: 3, stretch: 1.6, heat: [1, 0.4] },
      { at: 'mote', art: 'cube', row: 'dirt', n: 16, v: [0.2, 0.6], size: [0.05, 0.12], life: [0.5, 0.9], g: -13, heat: [0.8, 0.5], lift: 0.6, wait: [0, 0.4] },
    ],
    linger: [{ at: 'low', art: 'wave', row: 'tone', n: 1, rate: 2.6, for: 1.6, v: [0, 0], size: [0.35, 0.6], grow: 2.2, life: [0.4, 0.6], alpha: 0.5, heat: [0.85, 0.4], flat: true, frame: 0 }],
    mark: { kind: 15, row: 'tone', life: 5, grass: { flat: 0.4, char: 0, wet: 0 } },
  },
  /* 자석은 당긴다: 다른 속성은 밖으로 터지는데 이것만 쇳가루가 한가운데로 빨려들어 곤두선다 */
  magnet: {
    name: '자석', color: '#b06cff', light: [0.66, 0.36, 1], glow: 0.4, lightK: 0.5, crown: 0, wave: '', soil: 0.6,
    skin: { row: 'flux', row2: 'iron', two: 0.4, cut: 0.62, streak: 0.9, crust: 0, soft: 0.07, flow: -2, heat: 0.95 },
    gather: { art: 'filing', row: 'iron', art2: 'spark', row2: 'flux', way: 'pull' },
    fly: { tail: 2.2, solid: ['iron', 'iron'] }, orbit: [{ art: 'filing', row: 'iron', size: [0.16, 0.28], alpha: 1, fast: 0.6 }, { art: 'cube', row: 'iron', size: [0.1, 0.24], alpha: 1 }, { art: 'spark', row: 'flux', size: [0.1, 0.16], alpha: 0.95, fast: 1.6 }], sign: [1, 0], wall: { body: 'slab', art: 'filing', row: 'iron' },
    shed: [
      { at: 'body', art: 'filing', row: 'iron', n: 20, v: [0.2, 0.7], size: [0.1, 0.18], life: [0.25, 0.5], drag: 2, stretch: 0.8, heat: [0.85, 0.5] },
      { at: 'body', art: 'spark', row: 'flux', n: 12, v: [0.3, 0.9], size: [0.05, 0.08], life: [0.2, 0.4], stretch: 2, heat: [1, 0.4] },
    ],
    hit: [
      { at: 'core', art: 'ring', row: 'flux', n: 2, v: [0, 0], size: [2.3, 3], grow: 0.12, life: [0.26, 0.42], heat: [0.5, 0.9], frame: 0, wait: [0, 0.14], sure: true },
      { at: 'body', art: 'filing', row: 'iron', n: 46, v: [0.8, 1.3], size: [0.26, 0.48], life: [0.34, 0.5], drag: 0.1, stretch: 1.2, heat: [0.95, 0.6], pull: true, wait: [0, 0.22] },
      { at: 'body', art: 'spark', row: 'flux', n: 24, v: [0.9, 1.5], size: [0.09, 0.15], life: [0.28, 0.45], drag: 0.1, stretch: 3, heat: [0.6, 1], pull: true, wait: [0, 0.18] },
      { at: 'root', art: 'filing', row: 'iron', n: 17, size: [0.42, 0.78], life: [1.6, 2.6], heat: [0.8, 0.5], upright: true, wait: [0.2, 0.4], frame: 0 },
      { at: 'up', art: 'cube', row: 'iron', n: 14, v: [0.3, 0.8], size: [0.12, 0.28], life: [0.8, 1.4], g: -15, heat: [0.9, 0.6], wait: [0.3, 0.42] },
    ],
    linger: [{ at: 'low', art: 'spark', row: 'flux', n: 1, rate: 8, for: 1.6, v: [0.1, 0.3], size: [0.035, 0.06], life: [0.4, 0.8], g: 0.6, stretch: 1.6, heat: [0.9, 0.4], swirl: 2.4 }],
    mark: { kind: 16, row: 'flux', life: 6, grass: { flat: 0.55, char: 0, wet: 0 } },
  },
  /* 얼음은 멈춘다: 뾰족한 결정이 한꺼번에 솟아 그대로 서 있고, 서리가 바닥을 긴다 */
  ice: {
    name: '얼음', color: '#a8e6ff', light: [0.5, 0.82, 1], glow: 0.22, lightK: 0.35, crown: 0, wave: 'frost', soil: 0.5,
    skin: { row: 'ice', row2: 'frost', two: 0.35, cut: 0.26, streak: 0.3, crust: 0.4, soft: 0.03, flow: 0.25, heat: 0.78 },
    gather: { art: 'crystal', row: 'ice', art2: 'snow', row2: 'frost', way: 'set' },
    fly: { tail: 1.7, solid: ['ice', 'ice'], pointed: true }, orbit: [{ art: 'crystal', row: 'ice', size: [0.2, 0.4], alpha: 1 }, { art: 'snow', row: 'frost', size: [0.14, 0.22], alpha: 0.95, roll: 1 }], sign: [0, 1], wall: { body: 'slab', art: 'crystal', row: 'ice' },
    shed: [
      { at: 'body', art: 'smoke', row: 'frost', n: 12, v: [0, 0.2], size: [0.2, 0.36], grow: 1.6, life: [0.3, 0.6], g: -0.8, drag: 2, alpha: 0.5, heat: [0.8, 0.5] },
      { at: 'body', art: 'snow', row: 'frost', n: 12, v: [0.1, 0.4], size: [0.07, 0.14], life: [0.6, 1.2], g: -1.4, drag: 1.6, heat: [0.95, 0.7] },
    ],
    hit: [
      { at: 'root', art: 'cube', row: 'ice', n: 13, size: [0.3, 0.52], life: [2.4, 3.2], heat: [0.66, 0.5], tall: 3, pointed: true, wait: [0, 0.07] },
      { at: 'low', art: 'smoke', row: 'frost', n: 13, v: [0.7, 1.2], size: [0.55, 0.95], grow: 1.8, life: [0.8, 1.7], g: -0.1, drag: 3.2, alpha: 0.42, heat: [0.7, 0.4] },
      { at: 'body', art: 'crystal', row: 'ice', n: 20, v: [0.8, 1.7], size: [0.16, 0.36], life: [0.4, 0.8], g: -13, stretch: 0.5, heat: [0.8, 0.5], lift: 0.4 },
      { at: 'up', art: 'cube', row: 'ice', n: 16, v: [0.5, 1.2], size: [0.07, 0.18], life: [0.7, 1.3], g: -16, heat: [0.7, 0.5] },
      { at: 'mote', art: 'snow', row: 'frost', n: 16, v: [0.1, 0.5], size: [0.09, 0.18], life: [1.2, 2.2], g: -0.6, drag: 1.4, heat: [1, 0.7], lift: 0.6 },
    ],
    linger: [
      { at: 'low', art: 'smoke', row: 'frost', n: 1, rate: 4, for: 2.4, v: [0.02, 0.14], size: [0.5, 0.85], grow: 1.6, life: [0.9, 1.6], g: 0, drag: 0.8, alpha: 0.3, heat: [0.8, 0.5] },
      { at: 'mote', art: 'snow', row: 'frost', n: 1, rate: 5, for: 2.4, v: [0, 0.12], size: [0.07, 0.13], life: [0.9, 1.5], g: -0.5, drag: 1, heat: [1, 0.7], lift: 0.6 },
    ],
    mark: { kind: 17, row: 'ice', life: 8, grass: { flat: 0.3, char: 0, wet: 0.35 } },
  },
};
for (const k in ELEMENTS) if (ELEMENTS[k].skin.row === 'storm') ELEMENTS[k].wave = 'spark'; // 불바람의 고리는 불티 색, 흙의 고리는 먼지 색
ELEMENTS.earth.wave = 'dust'; ELEMENTS.wind.soil = ELEMENTS.steam.soil = 0.5;

/* ============================================================ 표에 없는 속성: 짙은 것, 겹친 것, 새로 생긴 것 ============================================================ */
const hex = (s: string): number[] => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const css = (c: number[]): string => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const blend = (a: string, b: string, t: number, k = 1): string => { const p = hex(a), q = hex(b); return css(p.map((v, i) => mix(v, q[i], t) * k)); };
const glowOf = (s: string): [number, number, number] => { const c = hex(s).map(v => v / 255), m = Math.max(...c, 0.01); return [Math.pow(c[0] / m, 1.6), Math.pow(c[1] / m, 1.6), Math.pow(c[2] / m, 1.6)]; };
const some = (p: Puff, k: number): Puff => ({ ...p, n: p.sure ? p.n : p.n * k });
type Prop = { id: string; css: string; look?: string; dense?: string | null; over?: string[] | null; name?: string };

/* 짙은 것: 같은 속성을 더 깊은 색으로, 더 촘촘하게. 몸이 덜 뚫리고 심이 하나 더 있다. 크기는 그대로다 (판정이 같으므로) */
function deepen(id: string, E: Element, color: string): Element {
  const from = RAMPS[E.skin.row], row = id; RAMPS[row] = { c: from.c.map((c, i) => blend(c, color, [0.25, 0.45, 0.5, 0.3, 0.08][i], [0.62, 0.76, 0.9, 1, 1][i])) as Ramp['c'], a: from.a.map(a => Math.min(1, a * 1.18)) as Ramp['a'], lit: from.lit, hot: from.hot };
  const re = <T extends { row: string }>(p: T): T => p.row === E.skin.row ? { ...p, row } : p, G = E.gather;
  return { ...E, color, light: glowOf(color), glow: Math.min(1, E.glow * 1.15 + 0.05), lightK: E.lightK * 1.15, dense: true, skin: { ...E.skin, row, row2: E.skin.row2 === E.skin.row ? row : E.skin.row2, cut: E.skin.cut * 0.62, heat: E.skin.heat * 1.05 },
    gather: { ...G, row: G.row === E.skin.row ? row : G.row, row2: G.row2 === E.skin.row ? row : G.row2 }, orbit: E.orbit.map(re), shed: E.shed.map(p => re(some(p, 1.3))), hit: E.hit.map(p => re(some(p, 1.3))), linger: E.linger.map(p => ({ ...re(p), rate: p.rate * 1.3 })),
    mark: re(E.mark), wave: E.wave === undefined || E.wave ? row : '', wall: re(E.wall) };
}
/* 겹친 것: 첫째가 몸(움직임·자국), 둘째가 결과 대표 조각. 두 가지가 한눈에 함께 보인다 */
function overlay(a: string, b: string, color: string): Element {
  const A = ELEMENTS[a], B = ELEMENTS[b], S = A.skin, X = A.mark.grass, Y = B.mark.grass;
  return { ...A, color, light: glowOf(color), glow: Math.max(A.glow, B.glow) * 0.9, lightK: Math.max(A.lightK, B.lightK) * 0.9, over: [a, b], crown: Math.max(A.crown, B.crown * 0.6),
    skin: { ...S, row2: B.skin.row, two: 0.46, cut: (S.cut + B.skin.cut) / 2, crust: Math.max(S.crust, B.skin.crust * 0.5) }, gather: { ...A.gather, art2: B.gather.art, row2: B.gather.row },
    fly: { ...A.fly, rings: A.fly.rings || B.fly.rings, arcs: A.fly.arcs || B.fly.arcs, solid: A.fly.solid || (B.fly.solid && A.skin.streak < 0.9 ? B.fly.solid : undefined), pointed: A.fly.pointed || B.fly.pointed }, orbit: [A.orbit[0], A.orbit[A.orbit.length - 1], B.orbit[0]],
    shed: [...A.shed.map(p => some(p, 0.75)), some(B.shed[0], 0.6)], hit: [...A.hit.map(p => some(p, 0.74)), ...B.sign.map(i => some(B.hit[i], 0.62))], linger: [...A.linger.map(p => ({ ...p, rate: p.rate * 0.75 })), { ...B.linger[0], rate: B.linger[0].rate * 0.6 }],
    mark: { ...A.mark, grass: { flat: Math.max(X.flat, Y.flat), char: Math.max(X.char, Y.char * 0.6), wet: Math.max(X.wet, Y.wet * 0.7) } }, mark2: { kind: B.mark.kind, row: B.mark.row } };
}
/* 아직 표에 없는 속성: 빌린 속성(look)의 그림에 제 색을 입힌다 */
function tint(id: string, E: Element, color: string): Element { const D = deepen(id, E, color); RAMPS[id] = { ...RAMPS[id], c: RAMPS[E.skin.row].c.map((c, i) => blend(c, color, [0.35, 0.6, 0.65, 0.4, 0.1][i])) as Ramp['c'], a: RAMPS[E.skin.row].a }; return { ...D, dense: false, skin: { ...D.skin, cut: E.skin.cut } }; }
/* 게임의 속성 표(WorkshopRules.PROPS)를 읽어 없는 줄을 채운다. 색띠의 줄 수가 늘므로 그림을 만들기 전에 부른다 */
function learn(props: Record<string, Prop>): string[] {
  const made: string[] = [];
  for (const id in props) { const p = props[id]; if (ELEMENTS[id]) continue; const base = ELEMENTS[p.look || ''] || ELEMENTS.fire; ELEMENTS[id] = p.dense && ELEMENTS[p.dense] ? deepen(id, ELEMENTS[p.dense], p.css) : p.over && ELEMENTS[p.over[0]] && ELEMENTS[p.over[1]] ? overlay(p.over[0], p.over[1], p.css) : tint(id, base, p.css); ELEMENTS[id].name = p.name || id; made.push(id); }
  rank(); return made;
}
const recipe = (prop: string): Element => ELEMENTS[prop] || ELEMENTS.fire;
rank();

/* ============================================================ 형태: 어디에서 어느 쪽으로 나가는가, 얼마나 큰가. 속성은 전혀 모른다 ============================================================ */
/* 놓을 자리. x·y·z: 한가운데에서 떨어진 m, vx·vy·vz: 빠르기 1일 때의 m/s, wait: 늦게 태어나는 초, tx·tz: 박힌 것이 기우는 각 */
export type Spot = { x: number; y: number; z: number; vx: number; vy: number; vz: number; wait: number; size: number; tx: number; tz: number };
export type Flat = { x: number; z: number }; // 날아온 쪽 (길이 1). 벽은 바라보는 쪽
export type FormShape = {
  count: Record<Place, number>; // 속성이 적은 개수에 곱하는 몫
  place(at: Place, r: Rng, R: number, way: Flat, o: Spot): void;
  mark(R: number): [number, number]; // 자국의 폭과 길이의 반
  wave: number;       // 바닥에 퍼지는 고리의 크기 (0이면 없다)
  turn: number;       // 자국을 돌리는 각. 0 날아온 쪽, 1 그 옆 (벽), -1 아무 쪽
  up: boolean;        // 아래에서 솟는 형태인가 (빛과 기둥의 자리)
  gather: [number, number, number]; // 모을 때 줄·높이·흩어짐의 몫 (way가 쓴다)
};
const set = (o: Spot, x: number, y: number, z: number, vx: number, vy: number, vz: number, wait: number, size: number): void => { o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.wait = wait; o.size = size; o.tx = o.tz = 0; };
const FORMS: Record<string, FormShape> = {
  /* 탄: 한 점에서 둥글게 터진다 */
  bolt: {
    wave: 1.15, turn: -1, up: false, gather: [0, 1, 1], count: { core: 1, body: 1, low: 1, up: 1, mote: 1, root: 1 }, mark: (R) => [R * 0.9, R * 0.9],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, s = Math.sin(a), c = Math.cos(a);
      if (at === 'core') { const h = r.in(-0.3, 1), q = Math.sqrt(1 - h * h); set(o, s * q * R * 0.1, h * R * 0.08, c * q * R * 0.1, s * q * R * 1.6, h * R * 1.3 + 0.6, c * q * R * 1.6, r.next() * 0.03, 1); }
      else if (at === 'body') { const h = r.in(-0.25, 1), q = Math.sqrt(1 - h * h), d = R * r.in(0.08, 0.26); set(o, s * q * d, h * d, c * q * d, s * q * R * 2.5, h * R * 1.7 + 0.8, c * q * R * 2.5, r.next() * 0.05, 1); }
      else if (at === 'low') set(o, s * R * 0.22, -9, c * R * 0.22, s * R * 2.5, 0.3, c * R * 2.5, r.next() * 0.04, 1);
      else if (at === 'up') { const q = Math.sqrt(r.next()); set(o, s * q * R * 0.2, 0, c * q * R * 0.2, s * q * R * 1.5, 5 + 4.5 * r.next(), c * q * R * 1.5, r.next() * 0.04, 1); }
      else if (at === 'mote') { const q = Math.sqrt(r.next()) * R * 0.5; set(o, s * q, r.next() * R * 0.3, c * q, s * R * 0.8, 1.2, c * R * 0.8, r.next() * 0.06, 1); }
      else { const q = R * r.in(0.42, 0.66); set(o, s * q, 0, c * q, 0, 0, 0, 0, r.in(0.7, 1.1)); o.tx = c * 0.55; o.tz = -s * 0.55; } // 가장자리에 바깥으로 기운 돌
    },
  },
  /* 칼날: 옆으로 긴 줄에서 앞으로 스쳐 나간다 */
  blade: {
    wave: 0, turn: 0, up: false, gather: [1, 0.3, 0.45], count: { core: 0.9, body: 1, low: 0.75, up: 0.8, mote: 0.8, root: 1.5 }, mark: (R) => [R * 0.6, R * 1.6],
    place(at, r, R, way, o) {
      const u = r.in(-1, 1), side = u * R * 0.92, /* 베는 폭(R)을 넘지 않는다 */ x = way.z * side, z = -way.x * side, push = 9.5 * (1 - 0.45 * Math.abs(u)), wide = u * 0.9;
      const vx = way.x * push + way.z * wide, vz = way.z * push - way.x * wide, w = 0.05 + 0.04 * Math.abs(u);
      if (at === 'core') set(o, x * 0.7, r.in(-0.1, 0.12), z * 0.7, vx * 0.7, r.in(-0.3, 0.9), vz * 0.7, 0, 1.8);
      else if (at === 'body') set(o, x, r.in(-0.15, 0.2), z, vx, r.in(0, 2.2), vz, r.next() * w, 1.75);
      else if (at === 'low') set(o, x * 0.8, -9, z * 0.8, vx * 0.75, 0.2, vz * 0.75, r.next() * w, 1.2);
      else if (at === 'up') set(o, x * 0.7, 0, z * 0.7, vx * 0.4 + r.in(-1.4, 1.4), 3 + 3.6 * r.next(), vz * 0.4 + r.in(-1.4, 1.4), r.next() * 0.04, 1.3);
      else if (at === 'mote') set(o, x + way.x * r.in(-0.5, 1.6), r.in(0, 0.6), z + way.z * r.in(-0.5, 1.6), vx * 0.25, 1, vz * 0.25, r.next() * 0.1, 1.15);
      else { const l = r.in(-1, 1), k = l * R * 0.98, b = (0.35 - 0.75 * l * l + r.in(-0.08, 0.08)) * R; set(o, way.x * b + way.z * k, 0, way.z * b - way.x * k, 0, 0, 0, Math.abs(l) * 0.07, 2.9 - 1.5 * Math.abs(l)); o.tx = way.z * 0.35; o.tz = -way.x * 0.35; } // 칼날의 모양대로 옆으로 휘어 늘어선 돌: 가운데가 높고 앞으로 기운다
    },
  },
  /* 회오리: 돌던 것이 풀리며 옆으로 흩어진다 */
  whirl: {
    wave: 1.2, turn: -1, up: true, gather: [0.3, 1.3, 0.7], count: { core: 0.8, body: 1, low: 1, up: 0.9, mote: 1.1, root: 0.7 }, mark: (R) => [R * 1.05, R * 1.05],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, h = r.next(), q = R * (0.28 + 0.5 * h), s = Math.sin(a), c = Math.cos(a), spin = 5.6, out = 2.4;
      if (at === 'low') set(o, s * R * 0.5, -9, c * R * 0.5, s * out * 1.6 + c * spin * 0.7, 0.3, c * out * 1.6 - s * spin * 0.7, r.next() * 0.1, 0.95);
      else if (at === 'root') { const d = R * r.in(0.5, 0.85); set(o, s * d, 0, c * d, 0, 0, 0, r.next() * 0.1, r.in(0.6, 0.95)); o.tx = s * 0.5; o.tz = c * 0.5; } // 도는 쪽으로 누운 돌
      else set(o, s * q, h * (at === 'core' ? 1.8 : at === 'up' ? 2 : 3.4) - 0.2, c * q, s * out + c * spin, at === 'up' ? 2 + 4 * r.next() : r.in(0.4, 2), c * out - s * spin, r.next() * 0.12, 0.95);
    },
  },
  /* 솟음: 좁은 바닥에서 0.45초 동안 잇달아 밀어 올린다 */
  erupt: {
    wave: 1.3, turn: -1, up: true, gather: [0.2, 1.6, 0.8], count: { core: 1.1, body: 1.35, low: 1, up: 1.3, mote: 1.1, root: 1.35 }, mark: (R) => [R * 1.02, R * 1.02],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, q = Math.sqrt(r.next()), s = Math.sin(a), c = Math.cos(a);
      if (at === 'core') set(o, s * q * R * 0.16, 0.1, c * q * R * 0.16, s * 0.7, r.in(7, 13), c * 0.7, r.next() * 0.34, 1);
      else if (at === 'body') set(o, s * q * R * 0.34, 0.1, c * q * R * 0.34, s * q * 2.6, r.in(5.5, 13), c * q * 2.6, r.next() * 0.42, 0.95);
      else if (at === 'low') set(o, s * R * 0.4, -9, c * R * 0.4, s * R * 1.75, 0.3, c * R * 1.75, r.next() * 0.16, 1);
      else if (at === 'up') set(o, s * q * R * 0.5, 0, c * q * R * 0.5, s * r.in(0.5, 3.4), r.in(7, 13), c * r.in(0.5, 3.4), r.next() * 0.26, 1.05);
      else if (at === 'mote') set(o, s * q * R * 0.5, r.in(0.4, 3.2), c * q * R * 0.5, s * 1.4, r.in(1, 3), c * 1.4, 0.12 + r.next() * 0.3, 1.05);
      else { const d = R * Math.pow(r.next(), 0.7) * 0.72; set(o, s * d, 0, c * d, 0, 0, 0, d / R * 0.12, mix(2, 0.75, d / R / 0.72)); o.tx = c * d / R * 0.75; o.tz = -s * d / R * 0.75; } // 가운데가 가장 높은 돌 무더기
    },
  },
  /* 벽: 바라보는 쪽에 가로로 길게 늘어서서 밑에서부터 솟는다. R은 폭의 반 */
  wall: {
    wave: 0, turn: 1, up: true, gather: [1, 0.35, 0.4], count: { core: 0.7, body: 0.95, low: 0.9, up: 0.9, mote: 0.8, root: 1 }, mark: (R) => [0.62, R * 1.02],
    place(at, r, R, way, o) {
      const u = r.in(-1, 1), x = way.z * u * R, z = -way.x * u * R, w = Math.abs(u) * 0.12, out = r.sign() * r.in(0.4, 1);
      if (at === 'core') set(o, x, 0.1, z, way.x * out * 0.6, r.in(3, 6), way.z * out * 0.6, w, 0.95);
      else if (at === 'body') set(o, x, r.in(0, 0.6), z, way.x * out * 1.8, r.in(1.6, 5), way.z * out * 1.8, w + r.next() * 0.08, 0.9);
      else if (at === 'low') set(o, x, -9, z, way.x * out * 4.4, 0.3, way.z * out * 4.4, w, 0.85);
      else if (at === 'up') set(o, x, 0, z, way.x * out * 1.8, r.in(3.5, 7), way.z * out * 1.8, w, 0.9);
      else if (at === 'mote') set(o, x, r.in(0.3, 2), z, way.x * out * 0.8, 1.2, way.z * out * 0.8, w + r.next() * 0.2, 0.95);
      else { set(o, x + way.x * out * 0.25, 0, z + way.z * out * 0.25, 0, 0, 0, w, r.in(0.6, 0.95)); o.tx = way.z * out * 0.3; o.tz = -way.x * out * 0.3; }
    },
  },
};

/* ============================================================ 모으는 길: 조각 i의 자리. 손끝에서 본 옆(x)·위(y)·앞(z)과 크기, 뜨거움, 보이는 정도를 준다
   n: 조각 수, T: 시각, c: 모인 정도 0~1. 색을 빼도 갈리도록 길마다 윤곽이 다르다 ============================================================ */
export type Mote = { x: number; y: number; z: number; size: number; heat: number; alpha: number; roll: number; stand: boolean; odd: boolean };
const frac = (x: number): number => x - Math.floor(x);
type Path = (i: number, n: number, T: number, c: number, o: Mote) => void;
const WAYS: Record<Way, Path> = {
  /* 불: 혀 모양 불길이 밑에서 위로 좁아지며 타오른다 (세로로 선 촛불) */
  rise(i, _n, T, c, o) { const f = frac(T * (1.1 + 0.5 * c) + i * 0.618), a = i * 2.399, q = (0.05 + 0.2 * c) * (1 - f) * (1 - f * 0.4); o.x = Math.sin(a) * q + Math.sin(T * 6 + i) * 0.012; o.z = Math.cos(a) * q; o.y = -0.2 - 0.14 * c + f * (0.36 + 0.3 * c); o.size = (1.35 - 0.9 * f) * (0.8 + 0.5 * c); o.heat = 1 - 0.6 * f; o.alpha = smooth(0, 0.15, f) * smooth(1, 0.6, f); o.roll = i; o.stand = true; },
  /* 물: 물방울이 기운 고리 셋을 따라 돌다 안으로 떨어진다 */
  fall(i, _n, T, c, o) { const f = frac(T * 0.55 + i * 0.618), k = i % 3, a = i * 2.399 + T * 3.4, q = (0.1 + 0.36 * c) * (1 - f * f) + 0.03, tilt = k * 1.047 + 0.4; o.x = Math.cos(a) * q; o.y = Math.sin(a) * q * Math.sin(tilt); o.z = Math.sin(a) * q * Math.cos(tilt); o.size = 0.75 + 0.5 * f; o.heat = 0.6 + 0.35 * f; o.alpha = smooth(0, 0.15, f); o.roll = 0; },
  /* 바람: 납작한 원반 위를 빠르게 돈다 */
  spin(i, n, T, c, o) { const u = (i + 0.5) / n, a = i * 2.399 - T * (13 - 5 * u), q = (0.08 + (0.24 + 0.3 * c) * u); o.x = Math.sin(a) * q; o.z = Math.cos(a) * q; o.y = (u - 0.5) * 0.06 + Math.sin(a * 2) * 0.02; o.size = 0.9; o.heat = 0.85; o.alpha = 0.95; o.roll = a; },
  /* 흙: 땅에서 덩이가 뛰어올라 제자리에 끼워진다 */
  clump(i, n, T, c, o) { const f = clamp(c * 1.25 - i / n * 0.6 + 0.15, 0, 1), a = i * 2.399, h = 1 - 2 * ((i + 0.5) / n), q = Math.sqrt(1 - h * h), far = mix(0.5, 0.09 + 0.09 * c, smooth(0, 1, f)), turn = T * 0.9; o.x = Math.sin(a + turn) * q * far; o.z = Math.cos(a + turn) * q * far; o.y = h * far - (1 - f) * 0.55 + Math.abs(Math.sin(T * 5 + i * 2)) * 0.05 * (1 - f); o.size = 0.8 + 0.55 * c + 0.25 * frac(i * 0.37); o.heat = 0.55 + 0.3 * frac(i * 0.61); o.alpha = smooth(0, 0.2, f); o.roll = a; },
  /* 증기: 숨 쉬듯 부풀었다 줄고, 반대로 도는 두 겹 */
  breathe(i, _n, T, c, o) { const side = i % 2 ? 1 : -1, b = 0.5 + 0.5 * Math.sin(T * 2.6 + (i % 2) * 1.2), a = i * 2.399 + T * 1.1 * side, q = (0.09 + 0.22 * c) * (0.55 + 0.6 * b); o.x = Math.sin(a) * q; o.z = Math.cos(a) * q; o.y = Math.sin(i * 1.7 + T) * 0.09 + 0.1 * b; o.size = 1.1 + 0.8 * b; o.heat = 0.7; o.alpha = 0.7; o.roll = a * 0.4; },
  /* 불바람: 옆으로 누운 두 가닥 나선이 손끝을 빨아올린다 (불은 곧게 서고, 이것은 옆으로 넓게 감긴다) */
  vortex(i, n, T, c, o) { const u = (i + 0.5) / n, arm = i % 2, a = u * 7 - T * 12 + arm * Math.PI, q = 0.05 + (0.18 + 0.42 * c) * Math.pow(u, 0.8); o.x = Math.sin(a) * q; o.z = Math.cos(a) * q; o.y = (0.5 - u) * -(0.12 + 0.26 * c) + 0.02; o.size = 0.55 + 0.65 * u; o.heat = 1 - 0.35 * u; o.alpha = 0.95; o.roll = a; },
  /* 용암: 무거운 덩이가 처져 돌다가 뚝뚝 떨어진다 */
  drip(i, _n, T, c, o) { const drop = i % 4 === 3, a = i * 2.399 + T * 1.5; if (drop) { const f = frac(T * 1.1 + i * 0.41); o.x = Math.sin(i * 3.1) * 0.07; o.z = Math.cos(i * 3.1) * 0.07; o.y = -0.08 - 0.62 * f * f; o.size = 0.75 * (1 - f * 0.5); o.heat = 1 - 0.7 * f; o.alpha = 1; } else { const q = 0.08 + 0.15 * c; o.x = Math.sin(a) * q; o.z = Math.cos(a) * q; o.y = -0.05 + Math.sin(a * 2 + i) * 0.05; o.size = 0.9 + 0.7 * c; o.heat = 0.5 + 0.45 * Math.sin(T * 2 + i); o.alpha = 1; } o.roll = a; },
  /* 번개: 짧은 가지가 손끝에서 이리저리 튄다. 자리는 1초에 여덟 번만 바뀐다 */
  strike(i, _n, T, c, o) { const b = Math.floor(T * 8 + i * 0.37), a = frac(Math.sin(b * 12.9898 + i * 78.233) * 43758.5) * TAU, e = frac(Math.sin(b * 39.34 + i * 11.13) * 24634.6) * 2 - 1, q = (0.1 + 0.22 * c); o.x = Math.sin(a) * q * Math.sqrt(1 - e * e); o.z = Math.cos(a) * q * Math.sqrt(1 - e * e) * 0.6; o.y = e * q; o.size = 0.8 + 1.1 * c * frac(i * 0.37 + b * 0.21); o.heat = 0.95; o.alpha = frac(i * 0.53 + b * 0.31) < 0.62 ? 0.9 : 0; o.roll = -a; },
  /* 식물: 덩굴이 지팡이를 감아 오르며 길어지고, 끝에 꽃잎이 핀다 */
  grow(i, n, T, c, o) { const u = i / n, on = smooth(u - 0.08, u + 0.04, c * 1.05 + 0.1), a = u * 11 + T * 0.35, q = 0.07 + 0.1 * u + 0.1 * c * u; o.x = Math.sin(a) * q; o.z = Math.cos(a) * q; o.y = -0.42 + u * (0.5 + 0.16 * c); o.size = (0.85 + 0.5 * (1 - u)) * on; o.heat = 0.55 + 0.4 * u; o.alpha = on; o.roll = a; },
  /* 구름: 큰 덩이 몇이 느리게 떠다닌다 */
  drift(i, n, T, c, o) { const big = i < n * 0.55, a = i * 2.399 + T * 0.5, q = (0.06 + 0.24 * c) * (0.5 + 0.5 * frac(i * 0.37)); o.x = Math.sin(a) * q * 1.35; o.z = Math.cos(a) * q; o.y = Math.sin(T * 0.8 + i * 1.7) * 0.05 + 0.04 * (i % 2); o.size = 1.7 + 0.7 * frac(i * 0.61); o.heat = 0.75 + 0.2 * frac(i * 0.23); o.alpha = big ? 0.85 : 0; o.roll = i * 1.3; },
  /* 빛: 곧은 살이 별 모양으로 서서 길이만 숨 쉰다 */
  shine(i, n, T, c, o) { const m = 8, k = i % m, ring = Math.floor(i / m), f = frac(T * 0.8 + ring * 0.37), a = k / m * TAU + 0.196, q = (0.52 * c + 0.16) * (1 - f) + 0.03; o.x = Math.cos(a) * q; o.y = Math.sin(a) * q; o.z = 0; o.size = (k % 2 ? 0.6 : 1) * (0.7 + 0.5 * f) * (n > 0 ? 1 : 0); o.heat = 0.9; o.alpha = smooth(0, 0.2, f); o.roll = 0; },
  /* 거품: 밑에서 비틀거리며 떠올라 손끝에서 터진다 */
  float(i, _n, T, c, o) { const f = frac(T * 0.42 + i * 0.618), a = i * 2.399; o.x = Math.sin(a) * (0.08 + 0.24 * c) * (1 - 0.6 * f) + Math.sin(T * 4 + i * 2) * 0.03; o.z = Math.cos(a) * (0.08 + 0.24 * c) * (1 - 0.6 * f); o.y = -0.42 + 0.62 * f; o.size = (0.55 + 0.9 * frac(i * 0.37)) * (0.6 + 0.6 * f); o.heat = 0.75 + 0.2 * f; o.alpha = f > 0.94 ? 0 : 0.95; o.roll = i; },
  /* 소리: 같은 사이를 둔 물결이 밖에서 안으로 좁혀 온다 */
  pulse(i, _n, T, c, o) { const m = 4; if (i >= m) { o.alpha = 0; o.size = 0; o.x = o.y = o.z = 0; o.heat = 0; o.roll = 0; return; } const f = frac(T * 1.1 + i / m); o.x = o.y = o.z = 0; o.size = (1.4 + 5 * c) * (1 - f) + 0.8; o.heat = 0.5 + 0.5 * f; o.alpha = smooth(0, 0.3, f) * 0.85; o.roll = 0; },
  /* 자석: 쇳가루가 두 극을 잇는 휜 줄을 따라 빨려든다 */
  pull(i, _n, T, c, o) { const f = frac(T * 0.9 + i * 0.618), g = 1 - f * f, side = i % 2 ? 1 : -1, bow = 0.35 + 0.65 * frac(i * 0.37), a = Math.PI * f; o.x = side * Math.sin(a) * bow * (0.14 + 0.34 * c); o.y = Math.cos(a) * (0.1 + 0.26 * c) * bow; o.z = Math.sin(i * 2.4) * 0.08 * g; o.size = 0.95; o.heat = 0.6 + 0.35 * f; o.alpha = smooth(0, 0.12, f) * smooth(1, 0.88, f); o.roll = -side * a; },
  /* 얼음: 뾰족한 결정이 제자리에서 하나씩 돋아 멈춘다 */
  set(i, n, _T, c, o) { const u = i / n, on = smooth(u * 0.9, u * 0.9 + 0.06, c * 1.05 + 0.08), a = i * 2.399, q = (0.07 + 0.17 * c) * (0.6 + 0.4 * frac(i * 0.61)); o.x = Math.sin(a) * q; o.y = Math.cos(a) * q; o.z = (frac(i * 0.37) - 0.5) * 0.14; o.size = (0.85 + 0.85 * frac(i * 0.53)) * on * (1 + 0.3 * smooth(1, 0.94, on)); o.heat = 0.7 + 0.25 * frac(i * 0.23); o.alpha = on; o.roll = -a; },
};

/* ============================================================ 상태 효과: 적의 몸에 붙는 그림. 이름은 게임의 상태, 값은 부품의 조합 ============================================================
   on: 몸에서 피어나는 입자 (rate는 키 1 m의 적이 1초에 내는 개수, band는 키의 어느 높이에서), ring: 몸을 도는 것, cling: 몸에 붙어 서 있는 것, glow: 몸을 감싸는 빛 */
export type Status = { on?: (Linger & { band: [number, number] })[]; ring?: { art: Art; row: string; n: number; size: number; y: number; spin: number; alpha: number; frame?: number }; cling?: { art: Art | 'cube'; row: string; n: number; size: number; band: [number, number]; pointed?: boolean }; glow?: { row: string; size: number; alpha: number } };
const STATUS: Record<string, Status> = {
  burn: { on: [{ at: 'body', art: 'flame', row: 'fire', n: 1, rate: 16, for: 1, band: [0.1, 0.9], v: [0, 0.1], size: [0.2, 0.42], life: [0.28, 0.5], g: 2, heat: [1, 0.2], upright: true }, { at: 'body', art: 'spark', row: 'spark', n: 1, rate: 8, for: 1, band: [0.3, 1], v: [0.1, 0.4], size: [0.035, 0.06], life: [0.5, 0.9], g: 1.4, heat: [1, 0.2] }, { at: 'body', art: 'smoke', row: 'soot', n: 1, rate: 3, for: 1, band: [0.8, 1.1], v: [0, 0.1], size: [0.2, 0.32], grow: 1.8, life: [0.6, 1], g: 1.2, alpha: 0.35, heat: [0.6, 0.3] }], glow: { row: 'fire', size: 1.1, alpha: 0.3 } },
  wet: { on: [{ at: 'body', art: 'drop', row: 'water', n: 1, rate: 18, for: 1, band: [0.25, 1], v: [0, 0.04], size: [0.07, 0.13], life: [0.35, 0.55], g: -11, stretch: 0.9, heat: [0.9, 0.6] }, { at: 'low', art: 'ring', row: 'water', n: 1, rate: 2.6, for: 1, band: [0, 0], v: [0, 0], size: [0.2, 0.32], grow: 2.2, life: [0.4, 0.65], alpha: 0.75, heat: [0.9, 0.6], flat: true, frame: 0 }] },
  frozen: { cling: { art: 'cube', row: 'ice', n: 9, size: 0.2, band: [0, 0.65], pointed: true }, on: [{ at: 'body', art: 'snow', row: 'frost', n: 1, rate: 4, for: 1, band: [0.4, 1], v: [0, 0.1], size: [0.06, 0.11], life: [0.7, 1.2], g: -0.7, heat: [1, 0.7] }, { at: 'low', art: 'smoke', row: 'frost', n: 1, rate: 3, for: 1, band: [0, 0.2], v: [0.05, 0.2], size: [0.25, 0.4], grow: 1.6, life: [0.7, 1.1], g: -0.1, alpha: 0.35, heat: [0.8, 0.5] }] },
  shock: { on: [{ at: 'body', art: 'bolt', row: 'zap', n: 1, rate: 26, for: 1, band: [0.15, 1], v: [0, 0.05], size: [0.3, 0.62], life: [0.08, 0.15], heat: [1, 0.8] }, { at: 'body', art: 'spark', row: 'zap', n: 1, rate: 12, for: 1, band: [0.3, 1], v: [0.3, 0.8], size: [0.03, 0.055], life: [0.2, 0.4], g: -8, stretch: 2.4, heat: [1, 0.4] }] },
  vine: { cling: { art: 'vine', row: 'vine', n: 6, size: 0.42, band: [0, 0] }, on: [{ at: 'body', art: 'leaf', row: 'vine', n: 1, rate: 3, for: 1, band: [0.2, 0.7], v: [0, 0.2], size: [0.07, 0.12], life: [0.6, 1], g: -2.4, drag: 1.4, heat: [0.8, 0.5] }] },
  fog: { on: [{ at: 'body', art: 'smoke', row: 'steam', n: 1, rate: 13, for: 1, band: [0.6, 1.05], v: [0, 0.2], size: [0.24, 0.42], grow: 1.5, life: [0.6, 1], g: 0.3, drag: 1.5, alpha: 0.6, heat: [0.8, 0.5] }] },
  dazzle: { ring: { art: 'star', row: 'ray', n: 4, size: 0.28, y: 1.06, spin: 1.6, alpha: 0.95, frame: 0 }, glow: { row: 'ray', size: 0.7, alpha: 0.35 }, on: [{ at: 'body', art: 'spark', row: 'ray', n: 1, rate: 5, for: 1, band: [0.7, 1.1], v: [0.1, 0.3], size: [0.04, 0.07], life: [0.3, 0.6], heat: [1, 0.4] }] },
  stun: { ring: { art: 'star', row: 'zap', n: 5, size: 0.17, y: 1.12, spin: 4, alpha: 1, frame: 1 } },
  lift: { ring: { art: 'bubble', row: 'foam', n: 3, size: 0.3, y: 0.55, spin: 0.9, alpha: 0.9 }, on: [{ at: 'body', art: 'bubble', row: 'foam', n: 1, rate: 6, for: 1, band: [0, 0.6], v: [0, 0.1], size: [0.07, 0.17], life: [0.6, 1.1], g: 1.1, heat: [0.85, 1] }] },
  slow: { ring: { art: 'ring', row: 'frost', n: 1, size: 0.8, y: 0.08, spin: 0.5, alpha: 0.5, frame: 0 }, on: [{ at: 'body', art: 'snow', row: 'frost', n: 1, rate: 7, for: 1, band: [0.35, 1.05], v: [0, 0.12], size: [0.08, 0.15], life: [0.6, 1], g: -1.2, drag: 1, heat: [1, 0.7] }, { at: 'low', art: 'smoke', row: 'frost', n: 1, rate: 2.4, for: 1, band: [0, 0.1], v: [0, 0.2], size: [0.2, 0.34], grow: 1.4, life: [0.7, 1.1], drag: 1.5, alpha: 0.5, heat: [0.9, 0.6] }] },
};

/* ============================================================ 순간: 속성 × 형태로 말할 수 없는 것. 전용 마법, 날씨, 무너지는 돌이 부르는 작은 조합 ============================================================
   puffs: 한 번 터지는 것 (play), on: 이어지는 것 (emit, rate는 1초에 내는 개수). 놓을 자리는 형태(form)가 정한다: 줄을 따라 놓으려면 wall이다
   ring: 퍼지는 고리 [색띠, 반지름의 몫, 초], stain: 남는 자국 [종류, 색띠, 폭의 몫, 길이의 몫, 초], grass: 풀이 눕고 타고 젖는 정도 */
export type Moment = { form?: string; puffs?: Puff[]; on?: Linger[]; ring?: [string, number, number]; stain?: [keyof typeof MARK, string, number, number, number]; grass?: { flat: number; char: number; wet: number } };
const MOMENTS: Record<string, Moment> = {
  /* 낙뢰가 내리칠 자리: 땅에서 불똥이 곤두서 오른다 */
  charge: { on: [{ at: 'low', art: 'spark', row: 'zap', n: 1, rate: 34, for: 1, v: [0, 0.05], size: [0.04, 0.08], life: [0.3, 0.6], g: 7, stretch: 2.6, heat: [0.7, 1], lift: 0.3 }, { at: 'low', art: 'bolt', row: 'volt', n: 1, rate: 12, for: 1, v: [0, 0.05], size: [0.35, 0.7], life: [0.07, 0.13], flat: true, heat: [1, 0.7] }] },
  /* 젖은 땅을 타고 번진 번개 */
  conduct: { ring: ['volt', 1.05, 0.34], puffs: [{ at: 'low', art: 'bolt', row: 'volt', n: 12, v: [0.7, 1.3], size: [0.8, 1.4], life: [0.14, 0.34], drag: 5, flat: true, heat: [1, 0.6], wait: [0, 0.2] }, { at: 'low', art: 'smoke', row: 'steam', n: 10, v: [0.5, 1], size: [0.5, 0.9], grow: 1.8, life: [0.6, 1.4], g: 1.1, drag: 3, alpha: 0.4, heat: [0.8, 0.5], wait: [0.08, 0.3] }, { at: 'up', art: 'drop', row: 'water', n: 14, v: [0.5, 1], size: [0.07, 0.14], life: [0.4, 0.8], g: -14, stretch: 1, heat: [0.9, 0.6] }] },
  /* 소나기를 부르는 동안: 물방울이 땅에서 하늘로 거슬러 오른다 */
  raincall: { on: [{ at: 'mote', art: 'drop', row: 'water', n: 1, rate: 46, for: 1, v: [0, 0.04], size: [0.06, 0.13], life: [0.7, 1.3], g: 5, stretch: 1.6, heat: [0.95, 0.7], lift: 0.4 }, { at: 'low', art: 'ring', row: 'water', n: 1, rate: 14, for: 1, v: [0, 0], size: [0.24, 0.5], grow: 0.3, life: [0.4, 0.7], flat: true, alpha: 0.7, heat: [0.7, 0.9], frame: 0 }] },
  /* 비가 땅에 닿는 자리: 동그란 물결과 튀는 방울. 부른 소나기와 비 오는 날이 함께 쓴다 */
  rain: { on: [{ at: 'low', art: 'ring', row: 'water', n: 1, rate: 40, for: 1, v: [0, 0], size: [0.09, 0.2], grow: 2.6, life: [0.28, 0.5], flat: true, alpha: 0.75, heat: [0.95, 0.7], frame: 0 }, { at: 'low', art: 'drop', row: 'water', n: 1, rate: 34, for: 1, v: [0, 0.14], size: [0.03, 0.055], life: [0.16, 0.3], g: -11, stretch: 0.8, heat: [1, 0.8], lift: 0.6 }] },
  /* 돌기둥이 올라올 자리: 자갈이 튀고 흙먼지가 샌다 */
  rumble: { on: [{ at: 'low', art: 'cube', row: 'dirt', n: 1, rate: 34, for: 1, v: [0.02, 0.2], size: [0.05, 0.14], life: [0.35, 0.6], g: -13, heat: [0.8, 0.5], lift: 1 }, { at: 'low', art: 'cube', row: 'stone', n: 1, rate: 12, for: 1, v: [0.02, 0.16], size: [0.06, 0.16], life: [0.35, 0.6], g: -13, heat: [0.85, 0.5], lift: 1.1 }, { at: 'low', art: 'smoke', row: 'dust', n: 1, rate: 14, for: 1, v: [0.1, 0.3], size: [0.35, 0.65], grow: 1.8, life: [0.6, 1.1], drag: 2.4, alpha: 0.42, heat: [0.85, 0.5] }] },
  /* 떠민 바람이 바닥을 쓸고 가며 일으키는 흙먼지 */
  sweep: { on: [{ at: 'low', art: 'smoke', row: 'dust', n: 1, rate: 46, for: 1, v: [0.1, 0.4], size: [0.4, 0.8], grow: 1.9, life: [0.5, 1], g: 0.3, drag: 2.6, alpha: 0.4, heat: [0.95, 0.6] }, { at: 'low', art: 'leaf', row: 'leaf', n: 1, rate: 50, for: 1, v: [0.2, 0.7], size: [0.1, 0.19], life: [0.7, 1.4], g: -2, drag: 1.8, heat: [0.85, 0.5], lift: 0.8 }] },
  /* 돌이 깨지는 자리 */
  chip: { puffs: [{ at: 'body', art: 'cube', row: 'stone', n: 18, v: [0.5, 1.4], size: [0.07, 0.24], life: [0.7, 1.4], g: -16, heat: [0.85, 0.5], lift: 0.4 }, { at: 'body', art: 'smoke', row: 'dust', n: 7, v: [0.3, 0.8], size: [0.45, 0.85], grow: 1.8, life: [0.5, 1.1], drag: 3, alpha: 0.5, heat: [0.95, 0.6] }, { at: 'core', art: 'spark', row: 'spark', n: 6, v: [0.6, 1.4], size: [0.04, 0.07], life: [0.15, 0.35], g: -8, stretch: 3, heat: [1, 0.4] }] },
  /* 밑동이 갈리며 기운다 */
  grind: { puffs: [{ at: 'low', art: 'smoke', row: 'dust', n: 9, v: [0.4, 0.9], size: [0.5, 0.9], grow: 1.9, life: [0.7, 1.4], drag: 3, alpha: 0.5, heat: [0.9, 0.5] }, { at: 'up', art: 'cube', row: 'stone', n: 9, v: [0.3, 0.7], size: [0.07, 0.2], life: [0.6, 1.1], g: -16, heat: [0.85, 0.5] }] },
  /* 넘어진 기둥이 땅을 친다: 누운 길이를 따라 먼지가 양옆으로 터진다 */
  slam: { form: 'wall', grass: { flat: 0.95, char: 0, wet: 0 }, puffs: [{ at: 'low', art: 'smoke', row: 'dust', n: 26, v: [0.7, 1.3], size: [0.8, 1.4], grow: 1.9, life: [0.8, 1.7], drag: 3.2, alpha: 0.58, heat: [0.95, 0.5] }, { at: 'up', art: 'cube', row: 'stone', n: 26, v: [0.5, 1.2], size: [0.1, 0.36], life: [0.8, 1.5], g: -17, heat: [0.85, 0.5] }, { at: 'up', art: 'cube', row: 'dirt', n: 18, v: [0.5, 1.1], size: [0.07, 0.2], life: [0.7, 1.3], g: -16, heat: [0.7, 0.4] }, { at: 'up', art: 'leaf', row: 'leaf', n: 10, v: [0.4, 0.9], size: [0.12, 0.2], life: [0.9, 1.6], g: -5, drag: 1.6, heat: [0.7, 0.4] }] },
  /* 진흙에 넘어지면 먼지 대신 낮게 튄다 */
  splat: { form: 'wall', grass: { flat: 0.95, char: 0, wet: 0.7 }, puffs: [{ at: 'up', art: 'drop', row: 'earth', n: 34, v: [0.4, 1], size: [0.14, 0.3], life: [0.5, 1], g: -15, stretch: 0.8, heat: [0.35, 0.12] }, { at: 'up', art: 'cube', row: 'earth', n: 16, v: [0.4, 0.8], size: [0.08, 0.2], life: [0.6, 1.1], g: -17, heat: [0.3, 0.12] }, { at: 'up', art: 'drop', row: 'water', n: 12, v: [0.4, 0.9], size: [0.08, 0.15], life: [0.4, 0.8], g: -15, stretch: 1, heat: [0.9, 0.6] }] },
  /* 땅이 갈라진 줄 */
  rift: { form: 'wall', grass: { flat: 0.9, char: 0, wet: 0 }, puffs: [{ at: 'up', art: 'cube', row: 'dirt', n: 28, v: [0.5, 1.2], size: [0.09, 0.26], life: [0.7, 1.4], g: -16, heat: [0.7, 0.4] }, { at: 'up', art: 'cube', row: 'stone', n: 12, v: [0.4, 1], size: [0.09, 0.26], life: [0.7, 1.3], g: -17, heat: [0.8, 0.5] }, { at: 'low', art: 'smoke', row: 'dust', n: 16, v: [0.5, 1], size: [0.6, 1.1], grow: 1.8, life: [0.7, 1.4], drag: 3.2, alpha: 0.5, heat: [0.85, 0.5] }, { at: 'up', art: 'leaf', row: 'leaf', n: 9, v: [0.4, 0.8], size: [0.1, 0.18], life: [0.8, 1.4], g: -5, drag: 1.6, heat: [0.7, 0.4] }] },
  /* 틈에 발이 빠진다 */
  scuff: { puffs: [{ at: 'low', art: 'smoke', row: 'dust', n: 7, v: [0.4, 0.8], size: [0.5, 0.9], grow: 1.7, life: [0.5, 1], drag: 3, alpha: 0.5, heat: [0.9, 0.5] }, { at: 'up', art: 'cube', row: 'dirt', n: 9, v: [0.3, 0.7], size: [0.08, 0.2], life: [0.5, 1], g: -16, heat: [0.7, 0.4] }] },
  /* 젖은 적이 한꺼번에 얼어붙는다 */
  freeze: { ring: ['frost', 1.3, 0.4], puffs: [{ at: 'body', art: 'crystal', row: 'ice', n: 18, v: [0.5, 1.2], size: [0.2, 0.42], life: [0.4, 0.8], g: -11, stretch: 0.5, heat: [0.85, 0.5], lift: 0.4 }, { at: 'low', art: 'smoke', row: 'frost', n: 9, v: [0.5, 1], size: [0.5, 0.9], grow: 1.7, life: [0.7, 1.4], drag: 3, alpha: 0.5, heat: [0.8, 0.5] }, { at: 'mote', art: 'snow', row: 'frost', n: 14, v: [0.1, 0.5], size: [0.1, 0.19], life: [0.9, 1.7], g: -0.7, drag: 1.4, heat: [1, 0.7], lift: 0.6 }] },
  /* 언 땅에서 미끄러진다 */
  slip: { puffs: [{ at: 'low', art: 'snow', row: 'frost', n: 14, v: [0.4, 1], size: [0.09, 0.17], life: [0.4, 0.8], g: -5, drag: 2, heat: [1, 0.7], lift: 0.5 }, { at: 'up', art: 'crystal', row: 'ice', n: 7, v: [0.3, 0.6], size: [0.12, 0.24], life: [0.4, 0.7], g: -14, heat: [0.85, 0.5] }] },
  /* 가뭄의 들불 */
  wildfire: { on: [{ at: 'low', art: 'flame', row: 'fire', n: 1, rate: 20, for: 1, v: [0, 0.03], size: [0.5, 1.05], life: [0.35, 0.7], g: 1.4, heat: [1, 0.2], upright: true }, { at: 'mote', art: 'spark', row: 'spark', n: 1, rate: 9, for: 1, v: [0, 0.2], size: [0.035, 0.065], life: [0.7, 1.5], g: 1.6, drag: 0.8, stretch: 1.4, heat: [1, 0.3], lift: 0.6 }, { at: 'mote', art: 'smoke', row: 'soot', n: 1, rate: 4, for: 1, v: [0, 0.08], size: [0.5, 0.9], grow: 2, life: [1, 1.9], g: 1.4, drag: 0.7, alpha: 0.4, heat: [0.7, 0.4], lift: 0.8 }] },
  /* 비에 식은 불, 가뭄에 마른 물: 힘이 빠졌다는 표시 */
  quench: { puffs: [{ at: 'body', art: 'smoke', row: 'steam', n: 9, v: [0.15, 0.4], size: [0.5, 0.9], grow: 1.7, life: [0.6, 1.2], g: 1.6, drag: 2.6, alpha: 0.6, heat: [0.9, 0.6] }] },
};

/* ============================================================ 줄이는 단계. 조각 → 연기 → 빛의 차례로 줄인다. most는 한꺼번에 살아 있을 입자의 예산이다. 적의 예고와 피해는 이 표에 없다: 줄이지 않는다 ============================================================ */
export type Tier = { name: string; most: number; count: number; smoke: number; sprites: number; cubes: number; lights: number; marks: number; orbit: number; body2: boolean };
const TIERS: Tier[] = [
  { name: '아주 낮음', most: 300, count: 0.34, smoke: 0.4, sprites: 320, cubes: 160, lights: 1, marks: 20, orbit: 0.4, body2: false },
  { name: '낮음', most: 450, count: 0.55, smoke: 0.6, sprites: 560, cubes: 260, lights: 2, marks: 28, orbit: 0.6, body2: false },
  { name: '보통', most: 600, count: 0.78, smoke: 0.85, sprites: 900, cubes: 420, lights: 3, marks: 40, orbit: 0.85, body2: true },
  { name: '높음', most: 1500, count: 1, smoke: 1, sprites: 1500, cubes: 700, lights: 3, marks: 48, orbit: 1, body2: true },
];
/* 스스로 줄이기: 그린 화면 사이의 진짜 시간을 받아 단계를 내리고 올린다. 느린 프레임이 1.2초 이어지면 한 단계 내리고, 제때 그리는 일이 이어지면 올린다.
   올렸다가 또 느려지기를 되풀이하지 않게, 내릴 때마다 다시 올리기까지 두 배씩 더 기다린다 (6초에서 1분까지) */
export class Governor {
  slow = 0; ok = 0; avg = 16; rest = 6; budget: number; low: number; high: number;
  constructor(budget: number, low = 0, high = 3) { this.budget = budget; this.low = low; this.high = high; }
  step(ms: number, tier: number): number {
    if (ms > 250) return tier; this.avg += (ms - this.avg) * 0.08; const s = ms / 1000; // 0.25초를 넘는 틈은 화면을 껐다 켠 것이다
    if (this.avg > this.budget * 1.12) { this.slow += s; this.ok = 0; } else if (this.avg < this.budget * 1.04) { this.ok += s; this.slow = 0; } else this.slow = this.ok = 0;
    if (this.slow > 1.2 && tier > this.low) { this.slow = 0; this.rest = Math.min(60, this.rest * 2); return tier - 1; }
    if (this.ok > this.rest && tier < this.high) { this.ok = 0; return tier + 1; } return tier;
  }
}
/* 번쩍임 세기: 어느 1초 안에서도 셋까지만 허락한다 */
export class Flashes {
  at: number[] = [];
  ask(t: number): boolean { while (this.at.length && t - this.at[0] > 1.02) this.at.shift(); if (this.at.length >= 3) return false; this.at.push(t); return true; }
}

export default { Rng, Governor, Flashes, clamp, mix, smooth, TAU, ART, COLS, NEXT, RAMPS, ROW, ROW_KEYS, MARK, ELEMENTS, FORMS, WAYS, STATUS, MOMENTS, TIERS, learn, recipe };
