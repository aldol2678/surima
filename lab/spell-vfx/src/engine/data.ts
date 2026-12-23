/* 마법의 표. 성질 일곱은 색·입자·착탄·흔적을, 형태 넷은 움직임·크기를 맡는다.
 * 스물여덟 가지를 따로 적은 곳은 없다: engine.ts가 성질의 줄(Puff)을 형태의 자리(form.ts)에 놓아 만든다.
 * 키는 workshop-rules.js의 PROPS·FORMS와 같다. */
export type Prop = 'fire' | 'water' | 'wind' | 'earth' | 'steam' | 'storm' | 'lava';
export type Form = 'bolt' | 'blade' | 'whirl' | 'erupt';
export type Surface = 'grass' | 'stone';
export type Stage = 'gather' | 'cast' | 'fly' | 'hit' | 'trace';
export const PROP_KEYS: Prop[] = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'];
export const FORM_KEYS: Form[] = ['bolt', 'blade', 'whirl', 'erupt'];

/* ---------------- 입자 그림 여덟. 한 장(atlas.ts)의 칸 번호이고, 칸마다 네 장이 있다 ---------------- */
export const ART = { flame: 0, smoke: 1, spark: 2, drop: 3, leaf: 4, rock: 5, bolt: 6, ring: 7, glow: 8 } as const; // glow는 그림이 아니라 셰이더의 둥근 빛
export type Art = keyof typeof ART;

/* ---------------- 색띠: 0(식은 겉) → 1(뜨거운 심). 다섯 색과 불투명도 다섯. 화면 색 그대로다 (톤매핑을 거치지 않는다)
   lit: 세상의 빛을 받는 정도(1 = 돌처럼, 0 = 스스로 빛난다). hot: 이보다 뜨거운 곳은 밤에도 스스로 빛난다 ---------------- */
interface Ramp { c: [string, string, string, string, string]; a: [number, number, number, number, number]; lit: number; hot: number }
export const RAMPS = {
  fire: { c: ['#3a0d08', '#a81f06', '#f0530c', '#ff9d24', '#ffe08c'], a: [0.85, 0.9, 0.88, 0.8, 0.7], lit: 0, hot: 0 },
  water: { c: ['#0b3a86', '#1a66c8', '#3f9fee', '#9fd8fa', '#eefaff'], a: [0.72, 0.78, 0.8, 0.86, 0.92], lit: 0.75, hot: 2 },
  wind: { c: ['#1c6a48', '#3c9f5c', '#78cf72', '#b9ee93', '#ecffc4'], a: [0.55, 0.55, 0.6, 0.66, 0.75], lit: 0.45, hot: 2 },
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
} satisfies Record<string, Ramp>;
export type Row = keyof typeof RAMPS;
export const ROW_KEYS = Object.keys(RAMPS) as Row[];
export const ROW = Object.fromEntries(ROW_KEYS.map((k, i) => [k, i])) as Record<Row, number>;

/* ---------------- 입자 한 줄. 어디에서 어느 쪽으로 나가는지는 적지 않는다: at이 이름만 말하고, 그 자리는 형태가 정한다 ----------------
   크기는 반지름 3 m짜리 효과를 기준으로 한 m, 빠르기 1은 형태가 정한 기본 빠르기 */
export type Place = 'core' | 'body' | 'low' | 'up' | 'mote' | 'root'; // 심, 몸, 바닥을 타고, 위로 튀는 것, 떠도는 것, 땅에 박히는 것
export interface Puff {
  at: Place; art: Art | 'cube'; row: Row; n: number; v?: [number, number]; size: [number, number]; grow?: number; life: [number, number];
  g?: number; drag?: number; heat?: [number, number]; alpha?: number; wait?: [number, number]; lift?: number; swirl?: number; stretch?: number; tall?: number; upright?: boolean; frame?: number; flat?: boolean;
}
/* 날아가는 몸의 겉 (body.frag.glsl). cut: 뚫린 정도, streak: 결의 길이, crust: 식은 딱지, soft: 가장자리의 부드러움, flow: 흐르는 빠르기 */
export interface Skin { row: Row; row2: Row; two: number; cut: number; streak: number; crust: number; soft: number; flow: number; heat: number }
export interface Element {
  name: string; color: string; light: [number, number, number]; glow: number; lightK: number; skin: Skin;
  gather: { art: Art | 'cube'; row: Row; art2: Art | 'cube'; row2: Row; rise: boolean };
  shed: Puff[]; hit: Puff[]; linger: (Puff & { rate: number; for: number })[];
  mark: { kind: number; row: Row; life: number; grass: { flat: number; char: number; wet: number } };
  crown: number; // 착탄에 솟는 몸(기둥 모양)의 몫: 물과 증기, 용암은 어떤 형태로 맞아도 솟는다
}
export const MARK = { ring: 0, scorch: 1, wet: 2, swept: 3, crater: 4, lava: 5, call: 6, pool: 7, seam: 8, whorl: 9 } as const;

export const ELEMENTS: Record<Prop, Element> = {
  /* 불은 솟는다: 혀 모양 불길, 검은 연기, 오래 뜨는 불티 */
  fire: {
    name: '불', color: '#ff7a26', light: [1, 0.46, 0.13], glow: 1, lightK: 1, crown: 0,
    skin: { row: 'fire', row2: 'fire', two: 0, cut: 0.62, streak: 0.35, crust: 0, soft: 0.16, flow: 1.5, heat: 1 },
    gather: { art: 'spark', row: 'spark', art2: 'flame', row2: 'fire', rise: true },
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
    gather: { art: 'drop', row: 'water', art2: 'cube', row2: 'water', rise: false },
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
    gather: { art: 'leaf', row: 'leaf', art2: 'ring', row2: 'wind', rise: false },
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
    gather: { art: 'cube', row: 'stone', art2: 'rock', row2: 'earth', rise: true },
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
    gather: { art: 'spark', row: 'spark', art2: 'drop', row2: 'water', rise: true },
    shed: [
      { at: 'body', art: 'smoke', row: 'steam', n: 26, v: [0, 0.35], size: [0.3, 0.52], grow: 2.1, life: [0.4, 0.85], g: 0.5, drag: 2, alpha: 0.6, heat: [0.62, 0.4] },
      { at: 'body', art: 'spark', row: 'spark', n: 8, v: [0.2, 0.8], size: [0.05, 0.08], life: [0.2, 0.4], stretch: 1.4, heat: [0.9, 0.3] },
      { at: 'body', art: 'drop', row: 'water', n: 10, v: [0.2, 0.8], size: [0.07, 0.13], life: [0.3, 0.5], g: -11, stretch: 0.8, heat: [0.8, 0.6] },
    ],
    hit: [
      { at: 'core', art: 'flame', row: 'fire', n: 8, v: [0.4, 0.9], size: [0.45, 0.8], life: [0.16, 0.3], drag: 3, heat: [0.9, 0.2], upright: true },
      { at: 'low', art: 'smoke', row: 'steam', n: 22, v: [0.9, 1.5], size: [0.65, 1.15], grow: 2, life: [1.3, 2.6], g: 0.12, drag: 2.7, alpha: 0.46, heat: [0.6, 0.36] },
      { at: 'body', art: 'smoke', row: 'steam', n: 13, v: [0.4, 0.9], size: [0.75, 1.25], grow: 1.8, life: [0.8, 1.7], g: 1.5, drag: 3.2, alpha: 0.52, heat: [0.72, 0.42], lift: 0.6 },
      { at: 'body', art: 'drop', row: 'water', n: 18, v: [0.7, 1.5], size: [0.1, 0.2], life: [0.4, 0.8], g: -13, stretch: 1, heat: [0.9, 0.6], lift: 0.5 },
      { at: 'body', art: 'spark', row: 'spark', n: 10, v: [1, 2], size: [0.05, 0.09], life: [0.25, 0.5], g: -4, stretch: 2, heat: [0.9, 0.2] },
    ],
    linger: [{ at: 'low', art: 'smoke', row: 'steam', n: 1, rate: 9, for: 3.2, v: [0.03, 0.22], size: [0.7, 1.05], grow: 1.6, life: [1.2, 2], g: 0.1, drag: 0.8, alpha: 0.34, heat: [0.6, 0.45] }],
    mark: { kind: 2, row: 'steam', life: 8, grass: { flat: 0.35, char: 0, wet: 0.8 } },
  },
  /* 불폭풍: 갈라지는 번개가 먼저 뻗고, 불과 바람의 빛줄기가 함께 돈다. 번개는 바람의 색이라 불 속에서도 보인다. 불과 달리 검은 연기를 거의 남기지 않는다 */
  storm: {
    name: '불폭풍', color: '#ffb03a', light: [1, 0.64, 0.2], glow: 0.9, lightK: 0.95, crown: 0,
    skin: { row: 'storm', row2: 'wind', two: 0.46, cut: 0.72, streak: 0.95, crust: 0, soft: 0.1, flow: 2.3, heat: 1 },
    gather: { art: 'bolt', row: 'volt', art2: 'ring', row2: 'wind', rise: true },
    shed: [
      { at: 'body', art: 'flame', row: 'storm', n: 11, size: [0.16, 0.34], life: [0.16, 0.32], g: 2, heat: [1, 0.25], swirl: 11, upright: true },
      { at: 'body', art: 'ring', row: 'wind', n: 7, v: [0, 0.2], size: [0.32, 0.6], grow: 1.4, life: [0.15, 0.28], alpha: 0.75, heat: [0.72, 0.35], frame: 2, swirl: 12 },
      { at: 'body', art: 'spark', row: 'spark', n: 24, v: [0.4, 1.2], size: [0.05, 0.09], life: [0.3, 0.8], stretch: 2, heat: [1, 0.3], swirl: 9 },
      { at: 'body', art: 'bolt', row: 'volt', n: 8, v: [0.7, 1.4], size: [0.8, 1.3], life: [0.1, 0.18], drag: 6, stretch: 0.2, heat: [1, 0.85] },
    ],
    hit: [
      { at: 'mote', art: 'smoke', row: 'soot', n: 3, v: [0.3, 0.6], size: [0.5, 0.8], grow: 1.6, life: [0.7, 1.2], g: 1.8, drag: 2.2, alpha: 0.32, heat: [0.7, 0.3], swirl: 3.5, wait: [0.3, 0.5] },
      { at: 'body', art: 'flame', row: 'storm', n: 13, v: [0.5, 1.25], size: [0.35, 1.15], life: [0.32, 0.72], wait: [0.05, 0.13], g: 4, drag: 3.4, heat: [1.15, 0.2], swirl: 8, lift: 0.35, upright: true },
      { at: 'body', art: 'ring', row: 'wind', n: 12, v: [0.4, 1], size: [1, 1.8], grow: 1.4, life: [0.22, 0.42], drag: 2.4, alpha: 0.8, heat: [0.72, 0.3], frame: 2, swirl: 11, wait: [0, 0.2] },
      { at: 'mote', art: 'bolt', row: 'volt', n: 5, v: [0, 0.1], size: [1.1, 1.9], life: [0.08, 0.16], heat: [1, 0.7], wait: [0, 0.42], lift: 0.5 },
      { at: 'body', art: 'spark', row: 'spark', n: 34, v: [0.9, 2.1], size: [0.05, 0.11], life: [0.5, 1.3], g: 0.5, drag: 1.4, stretch: 2.6, heat: [1, 0.2], swirl: 7, lift: 0.4 },
      { at: 'up', art: 'cube', row: 'fire', n: 14, v: [0.6, 1.4], size: [0.07, 0.18], life: [0.8, 1.4], g: -11, heat: [0.9, 0] },
      { at: 'body', art: 'leaf', row: 'ash', n: 12, v: [0.5, 1.3], size: [0.11, 0.2], life: [0.8, 1.6], g: -1, drag: 1.8, heat: [0.1, 0.8], swirl: 6, lift: 0.6 },
      { at: 'core', art: 'bolt', row: 'volt', n: 8, v: [2, 3.6], size: [1.5, 2.3], life: [0.2, 0.38], drag: 16, stretch: 0.2, heat: [1, 0.9] }, // 맨 나중에 적어 불 위에 그린다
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
    gather: { art: 'cube', row: 'lava', art2: 'spark', row2: 'spark', rise: true },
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
};

/* ---------------- 소리를 붙일 자리: 이름과 시각. 날아가는 소리는 형태가, 착탄 소리는 성질이 정한다 ----------------
   at: 그 단계가 시작되고 몇 초 뒤인가. 소리 파일은 여기에 없다 (따로 만드는 중) */
export interface Cue { stage: Stage; name: string; at: number }
export const cuesOf = (stage: Stage, prop: Prop, form: Form): Cue[] => ({
  gather: [{ stage, name: `gather.${prop}`, at: 0 }, { stage, name: 'gather.full', at: -1 }], // -1: 다 모인 순간 (엔진이 알린다)
  cast: [{ stage, name: `cast.${form}`, at: 0 }],
  fly: form === 'erupt' ? [{ stage, name: 'fly.erupt', at: 0 }] : [{ stage, name: `fly.${form}`, at: 0.02 }],
  hit: [{ stage, name: `hit.${prop}`, at: 0 }, { stage, name: `hit.${prop}.tail`, at: 0.12 }],
  trace: [{ stage, name: `trace.${prop}`, at: 0.5 }],
} satisfies Record<Stage, Cue[]>)[stage];
export const CLEAVE_CUES = { aim: 'cleave.aim', still: 'cleave.still', cut: 'cleave.cut', slide: 'cleave.slide', trace: 'cleave.trace' } as const;

/* ---------------- 줄이는 단계. 효과 조각 → 연기 → 빛의 차례로 줄인다. most는 한꺼번에 살아 있을 입자의 예산(폰 600, PC 1,500)이다. 적의 예고와 피해는 이 표에 없다: 줄이지 않는다 ---------------- */
export interface Tier { name: string; most: number; count: number; smoke: number; sprites: number; cubes: number; lights: number; marks: number; orbit: number; body2: boolean }
export const TIERS: Tier[] = [
  { name: '아주 낮음', most: 300, count: 0.34, smoke: 0.4, sprites: 320, cubes: 160, lights: 1, marks: 20, orbit: 0.4, body2: false },
  { name: '낮음', most: 450, count: 0.55, smoke: 0.6, sprites: 560, cubes: 260, lights: 2, marks: 28, orbit: 0.6, body2: false },
  { name: '보통', most: 600, count: 0.78, smoke: 0.85, sprites: 900, cubes: 420, lights: 3, marks: 40, orbit: 0.85, body2: true },
  { name: '높음', most: 1500, count: 1, smoke: 1, sprites: 1500, cubes: 700, lights: 3, marks: 48, orbit: 1, body2: true },
];
