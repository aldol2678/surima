/* 《마법사 샌드박스》 마법 효과 엔진. lab/spell-vfx/src/engine에서 만들어진 파일이다: 직접 고치지 말고 tools/build.js로 다시 만든다.
 * three.js를 전역 THREE로 받는다. 붙이는 방법은 docs/SPELL_VFX.md */
(function (root) {
'use strict';
/* ---- engine/rng.ts ---- */
/* 효과 전용 난수. 게임의 난수(Math.random, RND)를 절대 쓰지 않는다: 효과를 켜고 끄거나 줄여도 게임의 결과가 같아야 한다. */
class Rng {
  s        ;
  constructor(seed        ) { this.s = seed | 0; }
  next()         { this.s = (this.s + 0x6D2B79F5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  in(a        , b        )         { return a + (b - a) * this.next(); }
  sign()         { return this.next() < 0.5 ? -1 : 1; }
}
const clamp = (x        , a        , b        )         => Math.max(a, Math.min(b, x));
const mix = (a        , b        , t        )         => a + (b - a) * t;
const smooth = (a        , b        , x        )         => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

/* ---- engine/data.ts ---- */
/* 마법의 표. 성질 일곱은 색·입자·착탄·흔적을, 형태 넷은 움직임·크기를 맡는다.
 * 스물여덟 가지를 따로 적은 곳은 없다: engine.ts가 성질의 줄(Puff)을 형태의 자리(form.ts)에 놓아 만든다.
 * 키는 workshop-rules.js의 PROPS·FORMS와 같다. */

const PROP_KEYS         = ['fire', 'water', 'wind', 'earth', 'steam', 'storm', 'lava'];
const FORM_KEYS         = ['bolt', 'blade', 'whirl', 'erupt'];

/* ---------------- 입자 그림 여덟. 한 장(atlas.ts)의 칸 번호이고, 칸마다 네 장이 있다 ---------------- */
const ART = { flame: 0, smoke: 1, spark: 2, drop: 3, leaf: 4, rock: 5, bolt: 6, ring: 7, glow: 8 }         ; // glow는 그림이 아니라 셰이더의 둥근 빛

/* ---------------- 색띠: 0(식은 겉) → 1(뜨거운 심). 다섯 색과 불투명도 다섯. 화면 색 그대로다 (톤매핑을 거치지 않는다)
   lit: 세상의 빛을 받는 정도(1 = 돌처럼, 0 = 스스로 빛난다). hot: 이보다 뜨거운 곳은 밤에도 스스로 빛난다 ---------------- */

const RAMPS = {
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
}                               ;

const ROW_KEYS = Object.keys(RAMPS)         ;
const ROW = Object.fromEntries(ROW_KEYS.map((k, i) => [k, i]))                       ;

/* ---------------- 입자 한 줄. 어디에서 어느 쪽으로 나가는지는 적지 않는다: at이 이름만 말하고, 그 자리는 형태가 정한다 ----------------
   크기는 반지름 3 m짜리 효과를 기준으로 한 m, 빠르기 1은 형태가 정한 기본 빠르기 */
                                                                      // 심, 몸, 바닥을 타고, 위로 튀는 것, 떠도는 것, 땅에 박히는 것

/* 날아가는 몸의 겉 (body.frag.glsl). cut: 뚫린 정도, streak: 결의 길이, crust: 식은 딱지, soft: 가장자리의 부드러움, flow: 흐르는 빠르기 */

                                                                 

const MARK = { ring: 0, scorch: 1, wet: 2, swept: 3, crater: 4, lava: 5, call: 6, pool: 7, seam: 8, whorl: 9 }         ;

const ELEMENTS                        = {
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

const cuesOf = (stage       , prop      , form      )        => ({
  gather: [{ stage, name: `gather.${prop}`, at: 0 }, { stage, name: 'gather.full', at: -1 }], // -1: 다 모인 순간 (엔진이 알린다)
  cast: [{ stage, name: `cast.${form}`, at: 0 }],
  fly: form === 'erupt' ? [{ stage, name: 'fly.erupt', at: 0 }] : [{ stage, name: `fly.${form}`, at: 0.02 }],
  hit: [{ stage, name: `hit.${prop}`, at: 0 }, { stage, name: `hit.${prop}.tail`, at: 0.12 }],
  trace: [{ stage, name: `trace.${prop}`, at: 0.5 }],
}                               )[stage];
const CLEAVE_CUES = { aim: 'cleave.aim', still: 'cleave.still', cut: 'cleave.cut', slide: 'cleave.slide', trace: 'cleave.trace' }         ;

/* ---------------- 줄이는 단계. 효과 조각 → 연기 → 빛의 차례로 줄인다. most는 한꺼번에 살아 있을 입자의 예산(폰 600, PC 1,500)이다. 적의 예고와 피해는 이 표에 없다: 줄이지 않는다 ---------------- */

const TIERS         = [
  { name: '아주 낮음', most: 300, count: 0.34, smoke: 0.4, sprites: 320, cubes: 160, lights: 1, marks: 20, orbit: 0.4, body2: false },
  { name: '낮음', most: 450, count: 0.55, smoke: 0.6, sprites: 560, cubes: 260, lights: 2, marks: 28, orbit: 0.6, body2: false },
  { name: '보통', most: 600, count: 0.78, smoke: 0.85, sprites: 900, cubes: 420, lights: 3, marks: 40, orbit: 0.85, body2: true },
  { name: '높음', most: 1500, count: 1, smoke: 1, sprites: 1500, cubes: 700, lights: 3, marks: 48, orbit: 1, body2: true },
];

/* ---- engine/form.ts ---- */
/* 형태 넷: 어디에서 어느 쪽으로 나가는가, 얼마나 큰가. 성질은 전혀 모른다.
 * 성질의 줄(Puff)이 부르는 자리 여섯(심·몸·바닥·위로·떠도는 것·박히는 것)을 형태마다 다르게 놓는다. */

/* 놓을 자리. x·y·z: 한가운데에서 떨어진 m, vx·vy·vz: 빠르기 1일 때의 m/s, wait: 늦게 태어나는 초, tilt: 박힌 돌이 기우는 각 */

                                              // 날아온 쪽 (길이 1)

                                                   
                                                   

                                                    
                                         

const set = (o      , x        , y        , z        , vx        , vy        , vz        , wait        , size        )       => { o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.wait = wait; o.size = size; o.tx = o.tz = 0; };

const FORMS                          = {
  /* 탄: 한 점에서 둥글게 터진다 */
  bolt: {
    speed: 44, wave: 1.15, count: { core: 1, body: 1, low: 1, up: 1, mote: 1, root: 1 }, mark: (R) => [R * 0.72, R * 0.72],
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
    speed: 44, wave: 0, count: { core: 0.9, body: 1, low: 0.75, up: 0.8, mote: 0.8, root: 1.5 }, mark: (R) => [R * 0.38, R * 1.9],
    place(at, r, R, way, o) {
      const u = r.in(-1, 1), side = u * R * 1.45, x = way.z * side, z = -way.x * side, push = 9.5 * (1 - 0.45 * Math.abs(u)), wide = u * 2.6;
      const vx = way.x * push + way.z * wide, vz = way.z * push - way.x * wide, w = 0.05 + 0.04 * Math.abs(u);
      if (at === 'core') set(o, x * 0.7, r.in(-0.1, 0.12), z * 0.7, vx * 0.7, r.in(-0.3, 0.9), vz * 0.7, 0, 1.8);
      else if (at === 'body') set(o, x, r.in(-0.15, 0.2), z, vx, r.in(0, 2.2), vz, r.next() * w, 1.75);
      else if (at === 'low') set(o, x * 0.8, -9, z * 0.8, vx * 0.75, 0.2, vz * 0.75, r.next() * w, 1.2);
      else if (at === 'up') set(o, x * 0.7, 0, z * 0.7, vx * 0.4 + r.in(-1.4, 1.4), 3 + 3.6 * r.next(), vz * 0.4 + r.in(-1.4, 1.4), r.next() * 0.04, 1.3);
      else if (at === 'mote') set(o, x + way.x * r.in(-0.5, 1.6), r.in(0, 0.6), z + way.z * r.in(-0.5, 1.6), vx * 0.25, 1, vz * 0.25, r.next() * 0.1, 1.15);
      else { const l = r.in(-1, 1), k = l * R * 1.6, b = (0.35 - 0.75 * l * l + r.in(-0.08, 0.08)) * R; set(o, way.x * b + way.z * k, 0, way.z * b - way.x * k, 0, 0, 0, Math.abs(l) * 0.07, 2.9 - 1.5 * Math.abs(l)); o.tx = way.z * 0.35; o.tz = -way.x * 0.35; } // 칼날의 모양대로 옆으로 휘어 늘어선 돌: 가운데가 높고 앞으로 기운다
    },
  },
  /* 회오리: 돌던 것이 풀리며 옆으로 흩어진다 */
  whirl: {
    speed: 2.6, wave: 1.2, count: { core: 0.8, body: 1, low: 1, up: 0.9, mote: 1.1, root: 0.7 }, mark: (R) => [R * 1.05, R * 1.05],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, h = r.next(), q = R * (0.28 + 0.5 * h), s = Math.sin(a), c = Math.cos(a), spin = 5.6, out = 2.4;
      if (at === 'low') set(o, s * R * 0.5, -9, c * R * 0.5, s * out * 1.6 + c * spin * 0.7, 0.3, c * out * 1.6 - s * spin * 0.7, r.next() * 0.1, 0.95);
      else if (at === 'root') { const d = R * r.in(0.5, 0.85); set(o, s * d, 0, c * d, 0, 0, 0, r.next() * 0.1, r.in(0.6, 0.95)); o.tx = s * 0.5; o.tz = c * 0.5; } // 도는 쪽으로 누운 돌
      else set(o, s * q, h * (at === 'core' ? 1.8 : at === 'up' ? 2 : 3.4) - 0.2, c * q, s * out + c * spin, at === 'up' ? 2 + 4 * r.next() : r.in(0.4, 2), c * out - s * spin, r.next() * 0.12, 0.95);
    },
  },
  /* 솟음: 좁은 바닥에서 0.45초 동안 잇달아 밀어 올린다 */
  erupt: {
    speed: 0, wave: 1.3, count: { core: 1.1, body: 1.35, low: 1, up: 1.3, mote: 1.1, root: 1.35 }, mark: (R) => [R * 1.02, R * 1.02],
    place(at, r, R, _way, o) {
      const a = r.next() * TAU, q = Math.sqrt(r.next()), s = Math.sin(a), c = Math.cos(a);
      if (at === 'core') set(o, s * q * R * 0.16, 0.1, c * q * R * 0.16, s * 0.7, r.in(7, 13), c * 0.7, r.next() * 0.34, 1);
      else if (at === 'body') set(o, s * q * R * 0.34, 0.1, c * q * R * 0.34, s * q * 2.6, r.in(5.5, 13), c * q * 2.6, r.next() * 0.42, 0.95);
      else if (at === 'low') set(o, s * R * 0.4, -9, c * R * 0.4, s * R * 2.1, 0.3, c * R * 2.1, r.next() * 0.16, 1);
      else if (at === 'up') set(o, s * q * R * 0.5, 0, c * q * R * 0.5, s * r.in(0.5, 3.4), r.in(7, 13), c * r.in(0.5, 3.4), r.next() * 0.26, 1.05);
      else if (at === 'mote') set(o, s * q * R * 0.5, r.in(0.4, 3.2), c * q * R * 0.5, s * 1.4, r.in(1, 3), c * 1.4, 0.12 + r.next() * 0.3, 1.05);
      else { const d = R * Math.pow(r.next(), 0.7) * 0.72; set(o, s * d, 0, c * d, 0, 0, 0, d / R * 0.12, mix(2, 0.75, d / R / 0.72)); o.tx = c * d / R * 0.75; o.tz = -s * d / R * 0.75; } // 가운데가 가장 높은 돌 무더기
    },
  },
};

/* ---- engine/atlas.ts ---- */
/* 입자 그림 한 장: 여덟 모양 × 네 장 (가로 8칸, 세로 4칸). 가져온 그림 없이 코드로 그린다.
 * 색은 들어 있지 않다. 한 점에 담긴 것: R 색띠의 자리(0 겉 ~ 1 심), G 흩어지는 차례(작은 곳부터 사라진다), B 결(얼룩), A 가장자리까지의 거리(0.5가 테두리)
 * 그래서 한 장으로 불도 물도 되고, 크게 늘려도 테두리가 또렷하다. */

                               // 색띠의 자리, 거리 (양수가 안쪽, 칸의 반이 1)

function lattice(seed        , n        )                                   { // 부드러운 얼룩 (n칸마다 되풀이)
  const r = new Rng(seed), g = Array.from({ length: n * n }, () => r.next()), at = (i        , j        ) => g[((j % n + n) % n) * n + (i % n + n) % n]          ;
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return mix(mix(at(i, j), at(i + 1, j), s), mix(at(i, j + 1), at(i + 1, j + 1), s), t); };
}
const seg = (x        , y        , ax        , ay        , bx        , by        )                   => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return [Math.hypot(x - ax - dx * t, y - ay - dy * t), t]; };

/* ---------------- 여덟 모양 ---------------- */
function flame(k        , r     )       { // 혀 셋이 갈라져 오르는 불길
  const ph = k * 1.7, tongues = [[0.03, 0.93, 0.4, 0.2], [-0.36, 0.42 + 0.2 * (k % 2), 0.27, 0.14], [0.37, 0.22 + 0.24 * ((k + 1) % 2), 0.25, -0.12]].map(([x, top, w, bend]) => ({ x: x          , top: (top          ) - r.next() * 0.1, w: w          , bend: bend           }));
  return (x, y) => {
    let best = -1, heat = 0;
    for (const t of tongues) {
      const base = -0.55, h = (y - base) / (t.top - base), low = y < base ? Math.sqrt(Math.max(0, 1 - ((base - y) / 0.34) ** 2)) : Math.pow(Math.max(0, 1 - h), 0.72) * (1 + 0.32 * Math.sin(Math.min(1, Math.max(0, h)) * Math.PI));
      const cx = t.x * (1 - 0.35 * clamp(-h, 0, 1)) + t.bend * h * h + 0.1 * Math.sin(h * 5 + ph) * clamp(h, 0, 1), d = t.w * low - Math.abs(x - cx) - Math.max(0, h - 0.97) - (low <= 0 ? 0.05 : 0);
      if (d > best) { best = d; heat = clamp(d / 0.36, 0, 1) * (1.12 - 0.55 * clamp(h, 0, 1)); }
    }
    return [heat, best];
  };
}
function smoke(_k        , r     )       { // 뭉게구름: 공 여럿에 왼쪽 위의 빛
  const balls = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * TAU + r.next(), d = i ? 0.3 + 0.16 * r.next() : 0; return [Math.cos(a) * d, Math.sin(a) * d * 0.9, i ? 0.25 + 0.17 * r.next() : 0.46]         ; });
  return (x, y) => {
    let best = -1, z = 0, shade = 0;
    for (const [a, b, q] of balls) { const dx = x - a, dy = y - b, d = q - Math.hypot(dx, dy); if (d > best) best = d; if (d > 0) { const h = Math.sqrt(q * q - dx * dx - dy * dy); if (h + q * 0.3 > z) { z = h + q * 0.3; shade = (-0.42 * dx + 0.74 * dy + 0.52 * h) / q; } } }
    return [clamp(0.42 + 0.56 * shade, 0.04, 1), best];
  };
}
function spark(k        )       { const w = [0.24, 0.3, 0.2, 0.27][k]          , l = [0.9, 0.7, 0.92, 0.6][k]          ; return (x, y) => { const d = 1 - Math.pow(Math.abs(x) / w, 0.9) - Math.pow(Math.abs(y) / l, 0.9); return [clamp(0.3 + d * 1.1, 0, 1), d * w * 0.9]; }; }
function drop(k        )       { // 위가 뾰족한 물방울. 왼쪽에 밝은 빛 자리
  const fat = [0.46, 0.4, 0.52, 0.36][k]          , tip = [0.9, 0.95, 0.6, 0.85][k]          ;
  return (x, y) => {
    const cy = -0.38, up = (y - cy) / (tip - cy), w = y < cy ? Math.sqrt(Math.max(0, fat * fat - (y - cy) ** 2)) : fat * Math.pow(Math.max(0, 1 - up), 0.8) * (1 + 0.25 * up), d = Math.min(w - Math.abs(x), y < cy ? fat - Math.hypot(x, y - cy) : tip - 0.04 - y);
    const lamp = 1 - Math.hypot((x + fat * 0.36) / 0.13, (y + 0.24) / 0.24), rim = smooth(0.14, 0.02, d) * smooth(0.1, -0.6, y);
    return [clamp(0.42 + 0.22 * (x / fat) * -1 + (lamp > 0 ? 0.6 : 0) + rim * 0.34 - 0.12 * smooth(-0.1, 0.6, y), 0, 1), d];
  };
}
function leaf(k        )       { // 돌아가는 잎: 네 장이 네 각도
  const thin = [1, 0.66, 0.3, 0.8][k]          , bend = [0.08, 0.2, -0.1, -0.22][k]          ;
  return (x, y) => { const t = (y + 0.9) / 1.8, c = bend * Math.sin(t * Math.PI), w = 0.42 * thin * Math.pow(Math.max(0, Math.sin(clamp(t, 0, 1) * Math.PI)), 0.72) * (1.15 - 0.45 * t), dx = x - c, d = w - Math.abs(dx), vein = Math.abs(dx) < 0.028 || Math.abs(((t * 6 + Math.abs(dx) * 5) % 1) - 0.5) < 0.05 && Math.abs(dx) < w * 0.8; return [clamp((dx < 0 ? 0.82 : 0.52) - (vein ? 0.26 : 0) + t * 0.1, 0, 1), t < 0 || t > 1 ? -0.3 : Math.min(d, 0.3)]; };
}
function rock(_k        , r     )       { // 깎인 면이 있는 돌조각
  const n = 7, pts = Array.from({ length: n }, (_, i) => { const a = (i + r.next() * 0.55) / n * TAU, d = 0.62 + 0.26 * r.next(); return [Math.cos(a) * d, Math.sin(a) * d]         ; }), top = [-0.12 + 0.2 * r.next(), 0.14 + 0.18 * r.next()]         ;
  return (x, y) => {
    let d = 9, face = 0;
    for (let i = 0; i < n; i++) { const a = pts[i]                             , b = pts[(i + 1) % n]                             , ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey); d = Math.min(d, (ex * (y - a[1]) - ey * (x - a[0])) / l); const s = (p                           , q                           ) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (s(top, a) >= 0 && s(top, b) < 0) face = clamp(0.5 + 0.42 * (-(ey) * -0.5 + ex * -0.85) / l, 0.12, 0.98); }
    return [face, d];
  };
}
function zap(_k        , r     )       { // 번개: 꺾인 줄기와 가지 둘
  const line                     = [[(r.next() - 0.5) * 0.3, 0.95]]; for (let i = 1; i < 8; i++) line.push([clamp((r.next() - 0.5) * 0.85 * (i % 2 ? 1 : 0.55) + (i % 2 ? 0.16 : -0.16), -0.5, 0.5), 0.95 - i / 7 * 1.88]);
  const lines = [{ p: line, w: 0.075 }]; for (const at of [2, 4]) { const [x, y] = line[at]                    , s = x > 0 ? 1 : -1; lines.push({ p: [[x, y], [x + s * 0.2, y - 0.22], [x + s * 0.24, y - 0.4], [x + s * 0.42, y - 0.62]], w: 0.045 }); }
  return (x, y) => { let best = -1, heat = 0; for (const { p, w } of lines) for (let i = 0; i + 1 < p.length; i++) { const a = p[i]                    , b = p[i + 1]                    , [d, t] = seg(x, y, a[0], a[1], b[0], b[1]), q = w * (1 - 0.75 * (i + t) / (p.length - 1)) + 0.012 - d; if (q > best) { best = q; heat = clamp(q / w * 1.5, 0, 1); } } return [heat, best * 2]; };
}
function ring(k        , r     )       { // 0 가는 고리, 1 붓자국 고리, 2 바람의 초승달, 3 물 왕관
  const s = r.next() * 6, wob = lattice(77 + k, 8);
  return (x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x), n = wob(a / TAU * 8 + 8, 2.5);
    if (k === 0) { const w = 0.055 + 0.035 * n, q = w - Math.abs(d - 0.82); return [clamp(0.5 + q * 7, 0, 1), q]; }
    if (k === 1) { const w = 0.15 * smooth(0.18, 0.62, n) + 0.02, q = w - Math.abs(d - 0.74 - 0.06 * n); return [clamp(0.25 + q * 6, 0, 1), q]; }
    if (k === 2) { const t = clamp(1 - Math.abs(a - Math.PI / 2) / 1.42, 0, 1), w = 0.17 * Math.pow(t, 1.15), q = Math.min(w - Math.abs(d - 0.76 - w * 0.4), t > 0 ? 1 : -0.2), split = Math.abs(d - 0.76) < 0.016 && t < 0.72 ? 0.05 : 0; return [clamp(0.35 + (d - 0.7) * 2.6 + q * 2.4, 0, 1), q - split]; }
    const teeth = Math.abs(Math.sin(a * 7 + s)) * 0.13 * (0.6 + 0.8 * n), w = 0.075 + teeth * 0.6, q = w - Math.abs(d - 0.7 - teeth * 0.55); return [clamp(0.3 + (d - 0.6) * 2.4, 0, 1), q];
  };
}
const SHAPES                                  = [flame, smoke, spark, drop, leaf, rock, zap, ring];

/* 한 장을 그려 RGBA로 돌려준다. cell: 한 칸의 점 수 */
function paintAtlas(cell        )                                             {
  const w = cell * 8, h = cell * 4, data = new Uint8Array(w * h * 4), big = lattice(5, 64), small = lattice(9, 128), fine = lattice(13, 256), grow = 1.09; // grow: 칸 가장자리에 비운 테
  for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) {
    const draw = (SHAPES[col]                               )(row, new Rng(100 + col * 17 + row * 131)), ox = col * 9, oy = row * 9;
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
      const x = ((i + 0.5) / cell * 2 - 1) * grow, y = ((j + 0.5) / cell * 2 - 1) * grow, [heat, d] = draw(x, y), k = ((row * cell + j) * w + col * cell + i) * 4, u = (x + 1) * 2.2 + ox, v = (y + 1) * 2.2 + oy;
      const n = big(u, v) * 0.55 + small(u * 2.3, v * 2.3) * 0.3 + fine(u * 5, v * 5) * 0.15, wipe = clamp((n - 0.5) * 1.5 + 0.5, 0, 1) * 0.72 + 0.28 * clamp(d * 3.4, 0, 1); // 겉부터, 얼룩대로 흩어진다
      data[k] = 255 * clamp(heat, 0, 1); data[k + 1] = 255 * clamp(wipe, 0.02, 1); data[k + 2] = 255 * fine(u * 6, v * 6); data[k + 3] = 255 * clamp(0.5 + d * 1.6, 0, 1);
    }
  }
  return { data, w, h };
}
function atlasTexture(cell        )      {
  const { data, w, h } = paintAtlas(cell), t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* 색띠 한 장: 한 줄이 한 색띠. A는 불투명도 */
const RAMP_W = 64;
function rampTexture()      {
  const h = ROW_KEYS.length, px = new Uint8Array(RAMP_W * h * 4), hex = (s        ) => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  ROW_KEYS.forEach((key, j) => { const r = RAMPS[key]; for (let i = 0; i < RAMP_W; i++) { const t = i / (RAMP_W - 1) * 4, a = Math.min(3, Math.floor(t)), f = t - a, p = hex(r.c[a]          ), q = hex(r.c[a + 1]          ), k = (j * RAMP_W + i) * 4; for (let c = 0; c < 3; c++) px[k + c] = mix(p[c]          , q[c]          , f); px[k + 3] = 255 * mix(r.a[a]          , r.a[a + 1]          , f); } });
  const t = new THREE.DataTexture(px, RAMP_W, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

/* 흐르는 결 한 장 (되풀이된다): R 구름, G 능선(실 같은 줄), B 거북등, A 잔 얼룩 */
function flowTexture()      {
  const N = 128, px = new Uint8Array(N * N * 4), r = new Rng(31), a = lattice(1, 4), b = lattice(2, 8), c = lattice(3, 16), d = lattice(4, 32), e = lattice(6, 8), f = lattice(7, 16), G = 7, pts = Array.from({ length: G * G }, () => [r.next(), r.next()]         );
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4, n = a(u * 4, v * 4) * 0.45 + b(u * 8, v * 8) * 0.3 + c(u * 16, v * 16) * 0.25, q = 1 - Math.abs(e(u * 8, v * 8) * 0.65 + f(u * 16, v * 16) * 0.35 - 0.5) * 3.4;
    let d1 = 9, d2 = 9; const gi = Math.floor(u * G), gj = Math.floor(v * G); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const p = pts[((gj + y + G) % G) * G + (gi + x + G) % G]                             , l = Math.hypot(gi + x + p[0] - u * G, gj + y + p[1] - v * G); if (l < d1) { d2 = d1; d1 = l; } else if (l < d2) d2 = l; }
    px[k] = 255 * clamp((n - 0.5) * 1.9 + 0.5, 0, 1); px[k + 1] = 255 * clamp(q, 0, 1); px[k + 2] = 255 * clamp((d2 - d1) * 1.6, 0, 1); px[k + 3] = 255 * d(u * 32, v * 32);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* ---- engine/layers.ts ---- */
/* 묶어 그리는 층. 층 하나가 그리기 한 번이다: 바닥 무늬 · 단단한 조각 · 몸(다섯 모양) · 그림 입자.
 * 입자는 태어날 때 한 번 적고 그래픽 칩이 움직인다. 매 프레임 새로 적는 것은 "이번 프레임만" 자리(손끝에 모이는 것, 도는 돌)뿐이다. */
const common = "/* 모든 효과가 함께 쓰는 것: 세상의 빛, 마법의 빛, 주인공을 가리지 않기 */\nuniform float uTime;\nuniform vec3 uAmb, uSun, uSunC;   // 하늘빛, 해 쪽, 햇빛 (화면 색의 배수)\nuniform vec4 uL[4]; uniform vec3 uLc[4]; // 마법의 빛 (게임과 같은 묶음)\nuniform vec4 uHero;               // 주인공 가슴, w: 가리지 않을 반지름\nuniform vec2 uRowK[ROWS];         // 색띠마다: 빛을 받는 정도, 스스로 빛나기 시작하는 뜨거움\n\nvec3 spellLight(vec3 p, vec3 n, float wrap) {\n  vec3 c = vec3(0.0);\n  for (int i = 0; i < 4; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.01, k = max(0.0, 1.0 - l / uL[i].w); c += uLc[i] * k * k * (wrap + (1.0 - wrap) * max(0.0, dot(n, d / l))); }\n  return c;\n}\n/* 카메라와 주인공 사이에 온 효과는 비쳐 보인다. 코앞에 온 것도 옅어진다 */\nfloat clearView(vec3 p, float size) {\n  vec3 h = uHero.xyz - cameraPosition, v = p - cameraPosition; float l = length(h) + 0.001, t = dot(v, h) / l, far = length(v);\n  float q = length(v - h / l * t) / (uHero.w * clamp(t / l, 0.25, 1.0) + size * 0.55);\n  float front = smoothstep(l + 0.9, l - 0.3, t) * step(0.0, t);\n  return mix(1.0, mix(0.1, 1.0, smoothstep(0.45, 1.25, q)), front) * smoothstep(0.5, 2.4 + size, far);\n}\n";
const warnG = "/* 적의 예고 비켜 주기.\n   onWarn: 예고 위에 선 만큼(0~1). seeWarn: 화면에서 예고를 가리는 만큼(0~1). 카메라에서 이 점을 지나 땅에 닿는 곳을 본다: 예고 앞에 솟은 기둥도 알아챈다.\n   우리 그림이 그만큼 옅어진다. 테두리는 많이, 안쪽은 조금 */\nuniform vec4 uKeep[4]; uniform float uKeepR[4]; // 적의 예고가 놓인 자리: 줄의 두 끝(xz)과 반지름. 반지름 0은 없음\nuniform vec2 uKeepOn; // 예고가 하나라도 있는가, 바닥 높이\nfloat farWarn(int i, vec2 p) { vec2 a = p - uKeep[i].xy, d = uKeep[i].zw - uKeep[i].xy; return length(a - d * clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0)); }\nfloat onWarn(vec2 p) { float k = 0.0; if (uKeepOn.x < 0.5) return k; for (int i = 0; i < 4; i++) { float r = uKeepR[i]; if (r > 0.0) k = max(k, smoothstep(r + 0.5, r - 0.1, farWarn(i, p))); } return k; }\nfloat seeWarn(vec3 w) {\n  float up = cameraPosition.y - w.y, k = 0.0; if (uKeepOn.x < 0.5 || up < 0.05) return k;\n  vec2 g = cameraPosition.xz + (w.xz - cameraPosition.xz) * (cameraPosition.y - uKeepOn.y) / up;\n  for (int i = 0; i < 4; i++) { float r = uKeepR[i]; if (r <= 0.0) continue; float d = farWarn(i, g); k = max(k, max(smoothstep(0.42, 0.16, abs(d - r + 0.04)), 0.5 * step(d, r))); }\n  return k;\n}\n";
const spriteV = "/* 그림 입자. 태어날 때 한 번만 적고, 움직임은 모두 여기서 셈한다 (프로세서는 매 프레임 할 일이 없다) */\nattribute vec4 iA; // 태어난 자리, 태어난 때\nattribute vec4 iB; // 빠르기, 목숨\nattribute vec4 iC; // 처음 크기, 커지는 배수, 중력, 저항\nattribute vec4 iD; // 그림(0~7, 8은 빛) + 장 × 16, 색띠, 도는 빠르기, 늘어남\nattribute vec4 iE; // 처음 뜨거움, 끝 뜨거움, 기울기, 짙음\nattribute vec4 iF; // 놓는 법(0 카메라 쪽 1 가는 쪽으로 늘임 2 바닥에 눕힘 3 가는 쪽을 보고 섬 4 곧게 섬), 도는 반지름, 도는 각, 바닥 높이\nvarying vec2 vP; varying vec4 vT; varying vec4 vK; varying vec3 vL, vW;\nvoid main() {\n  float age = uTime - iA.w, life = iB.w;\n  if (age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n  float t = age / life, k = max(iC.w, 0.02), e = (1.0 - exp(-k * age)) / k, g = iC.z, art = mod(iD.x, 16.0), mode = iF.x;\n  vec3 v = iB.xyz, p = iA.xyz + v * e; p.y += g / k * (age - e); vec3 now = v * exp(-k * age); now.y += g * e;\n  if (iD.z != 0.0) { float a = iF.z + iD.z * e * 1.4, r = iF.y + length(v.xz) * e; vec2 d = vec2(sin(a), cos(a)); p.xz = iA.xz + d * r; now = vec3(d.y * iD.z * r, now.y, -d.x * iD.z * r); }\n  float size = iC.x * mix(1.0, iC.y, 1.0 - (1.0 - t) * (1.0 - t)) * smoothstep(0.0, 0.08, t + 0.02);\n  if (art < 7.5 && mode < 1.5 || mode > 3.5) p.y = max(p.y, iF.w + size * (mode > 3.5 ? 0.62 : art > 2.5 && art < 5.5 ? 0.3 : 0.55)); // 바닥에 반쯤 묻히지 않게\n  if (mode > 1.5 && mode < 2.5) p.y = iF.w + 0.07 + iE.z * 0.01;\n  vec2 q = position.xy; float s = sin(iE.z), c = cos(iE.z); vec3 w; vec3 toEye = normalize(cameraPosition - p);\n  if (mode < 0.5) { float a = iE.z + (art > 3.5 && art < 5.5 ? age * (3.0 + 5.0 * fract(iE.z * 3.7)) * sign(iE.z - 3.14) : art > 0.5 && art < 1.5 ? age * 0.35 * sign(iE.z - 3.14) : 0.0); s = sin(a); c = cos(a); vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), y = cross(toEye, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }\n  else if (mode < 1.5) { vec3 f = now / (length(now) + 0.001), x = cross(f, toEye); x /= length(x) + 0.02; float l = size * (1.0 + iD.w * min(length(now) * 0.12, 3.0)); w = p + x * q.x * size + f * q.y * l; }\n  else if (mode < 2.5) w = p + vec3(q.x * c - q.y * s, 0.0, q.x * s + q.y * c) * size;\n  else if (mode < 3.5) { vec3 f = v / (length(v) + 0.001), x = normalize(cross(vec3(0.0, 1.0, 0.0), f)), y = cross(f, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }\n  else { vec3 x = normalize(vec3(toEye.z, 0.0, -toEye.x)); float lean = sin(iE.z * 5.0 + uTime * 7.0) * 0.12 + clamp(dot(v.xz, x.xz) * 0.09, -0.42, 0.42); w = p + x * (q.x * sign(iE.z - 3.14) + (q.y + 1.0) * lean) * size + vec3(0.0, 1.0, 0.0) * q.y * size * 1.15; }\n  int row = int(iD.y + 0.5); vec2 rk = uRowK[row];\n  vL = mix(vec3(1.0), uAmb * 0.95 + uSunC * 0.4 + spellLight(p, vec3(0.0, 1.0, 0.0), 0.8) * 0.55, rk.x);\n  float turn = art < 0.5 ? floor(age * 11.0 + iE.z) : art > 5.5 && art < 6.5 ? floor(age * 26.0 + iE.z) : 0.0; // 불길과 번개는 장을 넘긴다\n  vP = q; vW = w; if (art > 5.5 && art < 6.5 && mode > 0.5) { q.y = -q.y; turn = 0.0; } // 뻗어 나가는 번개는 뿌리가 안쪽이고, 장을 넘기지 않는다 (깜빡이지 않게)\n  vT = vec4((q.x * 0.459 + 0.5 + art) / 8.0, (q.y * 0.459 + 0.5 + mod(floor(iD.x / 16.0) + turn, 4.0)) / 4.0, (iD.y + 0.5) / float(ROWS), art);\n  vK = vec4(mix(iE.x, iE.y, t), iE.w * clearView(p, size) * (1.0 - (mode > 1.5 && mode < 2.5 || art > 0.5 && art < 1.5 || art > 7.5 ? 0.78 : 0.4) * onWarn(p.xz)), smoothstep(art > 1.5 && art < 5.5 ? 0.75 : 0.22, 1.0, t), rk.y);\n  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);\n}\n";
const spriteF = "/* 그림 한 장 + 색띠. 네 단으로 끊어 칠해 저폴리 들판과 어울리게 한다 */\nuniform sampler2D uAtlas, uRamp;\nvarying vec2 vP; varying vec4 vT; varying vec4 vK; varying vec3 vL, vW;\nvoid main() {\n  if (vK.y < 0.004) discard; float see = 1.0 - 0.82 * seeWarn(vW);\n  if (vT.w > 7.5) { float d = max(0.0, 1.0 - length(vP)); vec3 c = texture2D(uRamp, vec2(clamp(vK.x, 0.02, 0.98), vT.z)).rgb; gl_FragColor = vec4(c * (d * d * 0.55 + d * d * d * d * 0.55) * vK.y * (1.0 - vK.z) * see, 0.0); return; }\n  vec4 t = texture2D(uAtlas, vT.xy); float w = max(fwidth(t.a) * 0.8, 0.012), e = vK.z * 1.06;\n  float a = smoothstep(0.5 - w, 0.5 + w, t.a) * smoothstep(e - 0.05, e + 0.05, t.g + 0.055); if (a < 0.01) discard;\n  float heat = t.r * (0.45 + 0.55 * vK.x) + vK.x * 0.42 - 0.2 + (t.b - 0.5) * 0.1; heat = mix(heat, floor(heat * 5.0) / 5.0 + 0.1, 0.8);\n  vec4 c = texture2D(uRamp, vec2(clamp(heat, 0.01, 0.99), vT.z)); vec3 lit = mix(vL, vec3(1.0), smoothstep(vK.w - 0.02, vK.w + 0.2, heat));\n  a *= vK.y * see; gl_FragColor = vec4(min(c.rgb * lit, vec3(1.0)) * a, a * c.a);\n}\n";
const cubeV = "/* 단단한 조각. 던지고, 한 번 튀고, 멈추는 것까지 식 하나로 셈한다 */\nattribute vec4 iA; // 태어난 자리, 태어난 때\nattribute vec4 iB; // 빠르기, 목숨\nattribute vec4 iC; // 크기, 위로 긴 정도, 중력, 저항\nattribute vec4 iD; // 색띠, 처음 뜨거움, 끝 뜨거움, 놓는 법(0 던진 것 1 땅에서 솟아 박힌 것 2 이번 프레임만)\nattribute vec4 iE; // 씨앗, 기울기 x, 기울기 z, 바닥 높이\nvarying vec3 vN, vC, vP; varying vec4 vK;\nmat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y) * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x) * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0); }\nvoid main() {\n  float age = uTime - iA.w, life = iB.w; if (iD.w > 1.5 ? iA.w < -1e5 : age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n  float t = clamp(age / life, 0.0, 1.0), s = iE.x, size = iC.x, g = iC.z, k = max(iC.w, 0.02); vec3 p = iA.xyz, a; vec3 v = iB.xyz;\n  vec3 box = vec3(0.82 + 0.36 * fract(s * 7.3), 0.82 + 0.36 * fract(s * 3.1), 0.82 + 0.36 * fract(s * 11.7)) * vec3(1.0, iC.y, 1.0);\n  if (iD.w > 1.5) { a = vec3(s * 6.28 + uTime * (1.0 + 2.0 * fract(s * 5.0)), s * 40.0 + uTime * 1.7, 0.0); }\n  else if (iD.w > 0.5) { // 솟아 박힌 돌: 0.12초에 올라오고, 끝에 가라앉는다\n    float up = 1.0 - pow(1.0 - clamp(age / 0.13, 0.0, 1.0), 3.0), over = 1.0 + 0.16 * sin(clamp(age / 0.26, 0.0, 1.0) * 3.1416), sink = smoothstep(0.86, 1.0, t); a = vec3(iE.y, s * 6.28, iE.z);\n    p.y = iE.w + size * iC.y * (0.5 * up * over - 0.5 + 0.34 * up - 1.5 * sink);\n  } else {\n    float r = size * 0.45, floorY = iE.w + r, live = age, spin = 1.0;\n    if (g < -0.5) {\n      float y0 = max(p.y, floorY), th = (-v.y - sqrt(max(0.0, v.y * v.y - 2.0 * g * (y0 - floorY)))) / g;\n      if (age > th) { float up = -(v.y + g * th) * 0.33, t2 = age - th, th2 = -2.0 * up / g, m = min(t2, th2); p.y = floorY + max(0.0, up * m + 0.5 * g * m * m); live = th + m * 0.45; spin = 0.4 + 0.6 * th / max(age, 0.01); }\n      else p.y = y0 + v.y * age + 0.5 * g * age * age;\n    } else { float e = (1.0 - exp(-k * age)) / k; p.y += v.y * e + g / k * (age - e); }\n    p.xz += v.xz * (1.0 - exp(-k * live)) / k; float w = live * (4.0 + 9.0 * fract(s * 5.7)) * spin; a = vec3(w + s * 9.0, s * 6.28 + w * 0.4, w * 0.3);\n    size *= smoothstep(0.0, 0.05, age + 0.02) * (1.0 - smoothstep(0.78, 1.0, t));\n  }\n  mat3 R = turn(a); vec3 n = R * normal, w = R * (position * box * size) + p; float heat = iD.w > 1.5 ? iD.y : mix(iD.y, iD.z, clamp(t * 1.5 + (fract(s * 17.0) - 0.5) * 0.3, 0.0, 1.0));\n  float fade = clearView(p, size) * (1.0 - 0.85 * seeWarn(p + vec3(0.0, size * iC.y * 0.4, 0.0))); if (fade < 0.4) w = mix(p, w, fade / 0.4); // 단단한 조각은 비치지 않으니 줄여서 비킨다\n  vN = normal; vP = position; vK = vec4(heat, (iD.x + 0.5) / float(ROWS), s, uRowK[int(iD.x + 0.5)].y);\n  vC = mix(vec3(1.0), uAmb * (1.02 + 0.3 * n.y) + uSunC * max(0.0, dot(n, uSun)) * 1.35 + spellLight(p, n, 0.25) * 0.7, uRowK[int(iD.x + 0.5)].x);\n  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);\n}\n";
const cubeF = "uniform sampler2D uRamp; varying vec3 vN, vC, vP; varying vec4 vK;\nfloat h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }\nvoid main() {\n  vec3 a = abs(vN), b = vP + 0.5; vec2 q = a.x > 0.5 ? b.yz : a.y > 0.5 ? b.xz : b.xy, g = floor(q * 3.999); float n = h(g + floor(vK.z * 97.0) + a.xy * 7.0), edge = max(abs(q.x - 0.5), abs(q.y - 0.5));\n  float heat = clamp(vK.x + (n - 0.5) * 0.2 - smoothstep(0.38, 0.5, edge) * 0.08, 0.01, 0.99); vec3 c = texture2D(uRamp, vec2(heat, vK.y)).rgb;\n  gl_FragColor = vec4(min(c * mix(vC, vec3(1.0), smoothstep(vK.w - 0.02, vK.w + 0.16, heat)), vec3(1.0)), 1.0);\n}\n";
const markV = "/* 바닥에 남는 것: 한 장의 네모를 땅에 눕힌다. 둥근 자국과 길게 그은 자국이 같은 셰이더다 */\nattribute vec4 iA; // x, 높이, z, 태어난 때\nattribute vec4 iB; // 폭의 반, 길이의 반, 도는 각, 목숨\nattribute vec4 iC; // 종류, 색띠, 씨앗, 짙음\nvarying vec2 vP, vW; varying vec4 vK; varying vec4 vR; varying vec3 vL;\nvoid main() {\n  float age = uTime - iA.w; if (age < 0.0 || age >= iB.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n  float s = sin(iB.z), c = cos(iB.z); vec2 q = position.xy * iB.xy * 1.12; vec3 p = vec3(iA.x + q.x * c + q.y * s, iA.y, iA.z - q.x * s + q.y * c);\n  vP = q; vW = p.xz; vK = vec4(iC.x, age, iB.w, iC.z); vR = vec4(iB.x, iB.y, (iC.y + 0.5) / float(ROWS), iC.w); vL = uAmb * 0.9 + uSunC * 0.35 + spellLight(p, vec3(0.0, 1.0, 0.0), 0.3) * 0.6;\n  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);\n}\n";
const markF = "/* 종류: 0 퍼지는 고리 1 그을음 2 젖은 땅 3 누운 풀 4 파인 땅 5 용암 6 솟음을 부르는 원 7 빛 웅덩이 8 베인 금 9 소용돌이 그을음 */\nuniform sampler2D uRamp, uFlow; uniform float uPixel;\nvarying vec2 vP, vW; varying vec4 vK; varying vec4 vR; varying vec3 vL;\nfloat h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }\nvec3 ramp(float x) { return texture2D(uRamp, vec2(clamp(x, 0.01, 0.99), vR.z)).rgb; }\n/* 가운데에서 뻗는 금: n갈래 */\nfloat crack(vec2 p, float n, float wide) { float a = atan(p.y, p.x) / 6.2832 * n, d = length(p), c = floor(a), u = d * 2.4, w = mix(h(vec2(floor(u), c)), h(vec2(floor(u) + 1.0, c)), fract(u)) - 0.5; return smoothstep(wide, wide * 0.35, abs(fract(a) - 0.5 + w * 0.7) * d * 6.2832 / n) * step(d / vR.x, 0.5 + 0.5 * h(vec2(c, 9.0))); }\nvoid main() {\n  float kind = vK.x + 0.5, age = vK.y, life = vK.z, t = age / life; vec2 q = (floor(vP * uPixel) + 0.5) / uPixel; // 땅의 무늬도 네모 눈금에 맞춘다\n  float rx = vR.x, over = max(abs(q.y) - (vR.y - rx), 0.0) * sign(q.y); vec2 c = vec2(q.x, over); float d = length(c) / rx; // 길게 그은 자국은 알약 모양의 거리로 잰다\n  vec4 n = texture2D(uFlow, q * 0.19 + vK.w * 7.0), m = texture2D(uFlow, q * 0.47 + vK.w * 3.0); float rough = (n.r - 0.5) * 0.5 + (m.r - 0.5) * 0.28, end = smoothstep(1.0, 0.72, t);\n  vec3 col = vec3(0.0); float a = 0.0; // col은 이미 짙음을 곱한 색\n  if (kind < 1.0) { float p = 1.0 - pow(1.0 - t, 2.4), w = mix(0.2, 0.05, t), r = smoothstep(w, w * 0.3, abs(length(vP) / rx - p * 0.93 + (n.r - 0.5) * 0.06)); a = r * (1.0 - t) * 0.75; col = ramp(0.55 + 0.4 * (1.0 - t)) * a; }\n  else if (kind < 2.0 || kind > 9.0) {\n    float e = smoothstep(1.0, 0.5, d + rough); vec2 s = q; if (kind > 9.0) { float l = length(q), g = 2.6 * log(l + 0.35) + vK.w * 6.0; s = mat2(cos(g), sin(g), -sin(g), cos(g)) * q; e *= 0.45 + 0.55 * smoothstep(0.15, 0.6, 0.5 + 0.5 * sin(atan(s.y, s.x) * 3.0) + rough); }\n    float cool = exp(-age * 0.85), vein = kind > 9.0 ? smoothstep(0.75, 0.98, 0.5 + 0.5 * sin(atan(s.y, s.x) * 3.0 + 1.6)) * smoothstep(1.0, 0.2, d) : max(crack(q, 9.0, 0.11), smoothstep(0.55, 0.9, m.g) * 0.7), ember = vein * e * cool * (0.75 + 0.25 * sin(uTime * 5.0 + h(q) * 30.0)) + e * e * exp(-age * 3.2) * 0.8;\n    a = e * 0.74 * end; col = vec3(0.075, 0.052, 0.045) * vL * a * (0.7 + 0.6 * m.a); col += ramp(0.32 + 0.6 * ember) * min(ember * 1.4, 1.0) * end; a = max(a, min(ember, 1.0) * 0.8 * end);\n  }\n  else if (kind < 3.0) { // 젖은 땅: 짙어지고, 물결이 돌고, 하늘이 비친다\n    float spread = 1.0 - exp(-age * 7.0), e = smoothstep(1.0, 0.86, d / max(spread, 0.05) + rough * 0.7), wave = sin(length(q) * 9.0 - age * 11.0) * exp(-age * 1.1), shine = smoothstep(0.72, 0.9, m.r + wave * 0.12 + 0.06 * sin(uTime * 1.6 + q.x * 3.0)) * smoothstep(1.0, 0.7, d);\n    a = e * 0.62 * end; col = mix(vec3(0.075, 0.085, 0.1), ramp(0.12) * 0.55, 0.45) * vL * a; float rim = smoothstep(0.06, 0.0, abs(d / max(spread, 0.05) + rough * 0.7 - 0.93)) * exp(-age * 1.6);\n    col += ramp(0.8) * vL * (shine * 0.42 + rim * 0.6 + max(0.0, wave) * 0.28 * e) * end * e; a = max(a, (shine * 0.4 + rim * 0.6) * end * e);\n  }\n  else if (kind < 4.0) { // 누운 풀: 한쪽으로 쓸린 결\n    float e = smoothstep(1.0, 0.7, d + rough * 0.5), l = texture2D(uFlow, vec2(q.x * 0.9, q.y * 0.075) + vK.w).g, line = smoothstep(0.25, 0.75, l); a = e * 0.4 * end; col = mix(vec3(0.16, 0.2, 0.07), vec3(0.52, 0.55, 0.24), line) * vL * a; float glow = exp(-age * 4.5) * line * e; col += ramp(0.75) * glow * 0.6; a = max(a, glow * 0.5);\n  }\n  else if (kind < 5.0) { // 파인 땅: 어두운 바닥, 밝은 둔덕, 뻗은 금\n    float e = d + rough * 0.45, pit = smoothstep(0.72, 0.5, e), lip = smoothstep(0.62, 0.76, e) * smoothstep(1.0, 0.84, e), sun = 0.5 + 0.5 * dot(normalize(c + 0.0001), normalize(vec2(0.6, -0.74))), cr = crack(q, 11.0, 0.1) * smoothstep(1.05, 0.85, d);\n    a = max(max(pit * 0.86, lip * 0.8), cr * 0.85) * end; col = (ramp(0.05 + 0.18 * m.a + 0.18 * (1.0 - sun) * smoothstep(0.2, 0.65, e)) * pit * 0.86 * (1.0 - lip) + ramp(0.35 + 0.4 * sun + 0.12 * m.a) * lip * 0.8) * vL; col = mix(col, vec3(0.05, 0.035, 0.03) * a, cr * 0.9 * (1.0 - lip * 0.4)) * end;\n  }\n  else if (kind < 6.0) { // 용암: 겉부터 검게 굳고 금 사이가 오래 빨갛다\n    float e = smoothstep(1.0, 0.9, d + rough * 0.6), cell = texture2D(uFlow, q * 0.24 + vK.w + vec2(0.012, 0.007) * age).b, cool = smoothstep(0.5, 6.5, age + d * 2.2), heat = (1.0 - cool) * (0.62 + 0.4 * m.r) + smoothstep(0.34, 0.04, cell) * (1.0 - smoothstep(3.0, 8.0, age + d * 2.0)) * 0.75;\n    a = e * end; col = ramp(heat) * mix(vL, vec3(1.0), smoothstep(0.3, 0.55, heat)) * a; float rim = smoothstep(1.35, 0.85, d) * (1.0 - e) * (1.0 - cool); col += vec3(1.0, 0.3, 0.05) * rim * 0.35;\n  }\n  else if (kind < 7.0) { // 솟음을 부르는 원: 금이 안에서 밖으로 자란다. t = 0→1\n    float edge = smoothstep(0.075, 0.03, abs(d - 0.95) * rx) * step(0.16, fract(atan(q.y, q.x) * 1.9099 + uTime * 0.5)), cr = crack(q, 12.0, 0.13) * step(d, 0.12 + t * 0.9), core = smoothstep(0.75 * t + 0.1, 0.0, d) * t; a = (edge * 0.85 + cr * (0.55 + 0.45 * t) + core * 0.55) * step(d, 1.02);\n    col = ramp(0.45 + 0.35 * t + 0.2 * core) * min(a, 1.0) + ramp(0.35) * step(d, 0.98) * 0.1 * t; a = min(a * 0.8 + step(d, 0.97) * 0.22 * t, 1.0);\n  }\n  else if (kind < 8.0) { float r = max(0.0, 1.0 - length(vP) / rx); col = ramp(0.62) * r * r * (1.0 - t) * 0.8; }\n  else { // 베인 금: 곧고 얇다. 처음에는 빛나고 곧 검은 금만 남는다\n    float side = abs(vP.x), taper = smoothstep(vR.y, vR.y * 0.55, abs(vP.y)), w = 0.055 * taper, line = smoothstep(w, w * 0.4, side), hot = exp(-age * 2.4), glow = exp(-side * 7.0) * taper * hot; a = line * 0.85 * end; col = mix(vec3(0.05, 0.045, 0.06), ramp(0.85), hot) * a + ramp(0.5) * glow * 0.55; a = max(a, glow * 0.3);\n  }\n  float keep = vR.w * (1.0 - 0.82 * onWarn(vW)); a *= keep; col *= keep; if (a + col.r + col.g + col.b < 0.012) discard; gl_FragColor = vec4(min(col, vec3(1.0)), min(a, 1.0));\n}\n";
const bodyV = "/* 날아가고 도는 몸의 겉. SHAPE: 0 덩어리 1 꼬리 2 초승달 3 깔때기 4 기둥 5 얇은 면. 모양은 여기서, 결은 body.frag.glsl에서 */\nattribute vec4 iA; // 자리, 크기(반지름)\nattribute vec4 iB; // 향하는 쪽, 나이\nattribute vec4 iC; // 색띠, 둘째 색띠, 씨앗, 짙음\nattribute vec4 iD; // 뚫림, 결, 딱지, 부드러움\nattribute vec4 iE; // 자라남 0~1, 흩어짐 0~1, 길이, 뜨거움\nattribute vec4 iF; // 둘째 색의 몫, 흐름, 옆 방향 x, z (얇은 면) 또는 겹(깔때기·기둥)\nvarying vec2 vUv; varying vec4 vA, vB, vD; varying vec3 vL, vW; varying float vEdge, vRim;\nuniform sampler2D uFlow;\nvoid main() {\n  vec3 p = iA.xyz, f = iB.xyz, w = p, n = vec3(0.0, 1.0, 0.0); float R = iA.w, age = iB.w, u = position.x, v = position.y, grow = iE.x, seed = iC.z; vEdge = 1.0; vRim = 1.0; vec2 flow = vec2(u, v);\n#if SHAPE == 0\n  n = position; float bump = texture2D(uFlow, vec2(atan(n.x, n.z) * 0.16 + seed, n.y * 0.35 + uTime * 0.35 * iF.y)).r - 0.5; vec3 q = n * R * (1.0 + bump * 0.55); q += f * dot(q, f) * 0.22; w = p + q; flow = vec2(atan(n.x, n.z) * 0.32 + uTime * 0.6, n.y * 0.5); vRim = abs(dot(n, normalize(cameraPosition - w))); vEdge = 0.35 + vRim;\n#elif SHAPE == 1\n  vec3 eye = normalize(cameraPosition - p), x = cross(f, eye); x /= length(x) + 0.06; float wide = R * (0.18 + 0.95 * pow(1.0 - v, 0.8)) * smoothstep(-0.02, 0.1, v + 0.06); w = p - f * v * iE.z * grow + x * u * wide; w.y += sin(v * 9.0 - uTime * 16.0 + seed * 9.0) * R * 0.12 * v; flow = vec2(u * 0.35, v * iE.z * 0.22); vEdge = (1.0 - abs(u)) * (1.0 - v * 0.85); n = eye;\n#elif SHAPE == 2\n  /* 칼날: 앞선이 날카롭고 뒤로 갈수록 들리며 흩어진다. 뒤에서도 옆에서도 얇아지지 않게 뒤쪽을 세운다 */\n  float a = u * 1.36, r = 1.0 - v * 0.5 * (1.0 - u * u * 0.6); vec3 s = normalize(vec3(f.z, 0.0, -f.x)), up = vec3(0.0, 1.0, 0.0); w = p + (f * (cos(a) * r - 0.42) + s * sin(a) * 1.18 * r) * R + (up * 0.85 - f * 0.25) * v * v * R * 0.62 * (1.0 - u * u * 0.7) + up * u * R * 0.3; flow = vec2(u * R * 0.55, v * 0.5); vEdge = min((1.0 - abs(u)) * 1.8, 1.0) * (1.0 - v); n = normalize(up - f * 0.4);\n#elif SHAPE == 3\n  /* 깔때기: 아래가 좁고 위가 넓다. 가운데 줄기가 흔들린다 */\n  float a = u * 6.2832, h = v * iE.z * grow * (1.0 + 0.09 * v * sin(u * 18.85 - uTime * 5.0)), layer = iF.z, prof = mix(0.22, 1.0, pow(v, 1.25)) * mix(1.0, 0.52, layer) * (1.0 + 0.1 * sin(v * 11.0 - uTime * 7.0 + layer * 2.0)); vec2 sway = vec2(sin(uTime * 2.1 + h * 0.85 + seed * 6.0), cos(uTime * 1.7 + h * 0.7 + seed * 6.0)) * 0.075 * h; n = vec3(sin(a), -0.35, cos(a)); w = p + vec3(sway.x, h, sway.y) + vec3(sin(a), 0.0, cos(a)) * R * prof * grow;\n  flow = vec2(u * 2.0 + v * 1.15, v * 0.9); vRim = abs(dot(normalize(n), normalize(cameraPosition - w))); vEdge = smoothstep(0.0, 0.1, v) * smoothstep(1.03, 0.9, v) * (0.35 + 0.65 * smoothstep(0.0, 0.5, vRim));\n#elif SHAPE == 4\n  /* 기둥: 밑이 퍼지고 허리가 조이고 위에서 벌어진다 */\n  float a = u * 6.2832, layer = iF.z, H = iE.z * grow, prof = (0.5 + 0.75 * pow(1.0 - v, 5.0) + 0.55 * pow(v, 3.0)) * mix(1.0, 0.5, layer); float wob = texture2D(uFlow, vec2(u * 2.0 + seed, v * 0.6 - uTime * 0.9)).r - 0.5; n = vec3(sin(a), 0.1, cos(a)); w = p + vec3(0.0, v * H * mix(1.0, 1.12, layer), 0.0) + vec3(sin(a), 0.0, cos(a)) * R * prof * (1.0 + wob * 0.7) * (0.55 + 0.45 * grow);\n  flow = vec2(u * 2.0, v * iE.z * 0.17); vRim = abs(dot(normalize(n), normalize(cameraPosition - w))); vEdge = smoothstep(-0.02, 0.05, v) * smoothstep(1.0, 0.62, v + (texture2D(uFlow, vec2(u * 3.0 + seed, 0.3)).r - 0.5) * 0.5) * (0.4 + 0.6 * smoothstep(0.0, 0.45, vRim));\n#else\n  vec3 s = vec3(iF.z, sqrt(max(0.0, 1.0 - iF.z * iF.z - iF.w * iF.w)), iF.w); w = p + f * (v - 0.5) * iE.z + s * u * R; flow = vec2(u, v); vEdge = (1.0 - abs(u)) * smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.8, v); n = s;\n#endif\n  vUv = flow; vW = w; vA = vec4((iC.x + 0.5) / float(ROWS), (iC.y + 0.5) / float(ROWS), iF.x, iC.w * clearView(w, R * 0.3)); vB = iD; vD = vec4(iE.y, iE.w, iF.y, seed + iF.z * 0.37);\n  vec2 rk = uRowK[int(iC.x + 0.5)]; vL = mix(vec3(1.0), uAmb + uSunC * (0.25 + 0.4 * max(0.0, dot(normalize(n), uSun))) + spellLight(w, normalize(n), 0.7) * 0.5, rk.x);\n  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);\n}\n";
const bodyF = "/* 성질의 결: 구름과 능선을 섞고(결), 거북등 딱지를 얹고(딱지), 둘째 색을 얼룩으로 나눈다 */\nuniform sampler2D uRamp, uFlow;\nvarying vec2 vUv; varying vec4 vA, vB, vD; varying vec3 vL, vW; varying float vEdge, vRim;\nvoid main() {\n  if (vA.w < 0.01) discard;\n  float sp = uTime * vD.z, sd = vD.w; vec2 q = vUv;\n#if SHAPE == 3\n  vec2 go = vec2(sp * 0.55, sp * 0.1);\n#elif SHAPE == 4\n  vec2 go = vec2(0.02 * sp, -sp * 0.9);\n#else\n  vec2 go = vec2(0.03 * sp, -sp * 0.75);\n#endif\n  vec4 a = texture2D(uFlow, q * vec2(1.0, 0.6) + go + sd), b = texture2D(uFlow, q * vec2(2.3, 0.5) + go * 1.7 + sd * 2.0);\n#if SHAPE == 3\n  b = texture2D(uFlow, vec2(q.x * 0.55, q.y * 2.6) + go * 1.4 + sd * 2.0);\n#endif\n  float f = mix(a.r * 0.65 + b.r * 0.35, max(b.g, a.g * 0.8) * 0.8 + a.r * 0.2, vB.y), hole = vB.x * (1.0 - f);\n  float cov = vEdge - hole - vD.x * (0.55 + 0.6 * a.r);\n#if SHAPE == 3\n  cov -= smoothstep(0.45, 1.0, q.y / 0.9) * (0.1 + 1.5 * (1.0 - a.r) * (0.4 + b.g)) + (1.0 - smoothstep(0.1, 0.42, b.r)) * 0.35; // 위로 갈수록 찢어지고, 몸에는 도는 틈이 난다\n#endif\n  float al = smoothstep(0.0, vB.w + 0.02, cov); if (al < 0.01) discard;\n  float heat = clamp(cov * 1.25, 0.0, 1.0) * 0.55 + f * 0.5; heat = heat * vD.y; heat = mix(heat, floor(heat * 5.0) / 5.0 + 0.1, 0.75);\n  if (vB.z > 0.0) { float cell = texture2D(uFlow, q * vec2(1.4, 1.1) + go * 0.55 + sd).b; heat = mix(heat, mix(0.92, 0.06, smoothstep(0.1, 0.42, cell)), vB.z * (0.55 + 0.45 * smoothstep(0.1, 0.6, vEdge))); }\n#if SHAPE == 0\n  heat += (1.0 - vRim) * 0.12 * (1.0 - vB.z);\n#endif\n  float two = step(1.0 - vA.z, texture2D(uFlow, q * vec2(0.8, 0.9) + go * 1.25 + sd * 5.0).r * 0.7 + b.g * 0.3); vec4 c = texture2D(uRamp, vec2(clamp(heat, 0.01, 0.99), mix(vA.x, vA.y, two)));\n  vec3 lit = mix(vL, vec3(1.0), smoothstep(0.38, 0.6, heat) * step(0.5, vB.z)); al *= vA.w * (1.0 - 0.8 * seeWarn(vW)); gl_FragColor = vec4(min(c.rgb * lit, vec3(1.0)) * al, al * c.a);\n}\n";
const edgeV = "/* 적의 예고를 받쳐 주는 짙은 테두리: 우리 효과가 그 자리를 덮는 동안에만 나온다 */\nattribute vec4 iA; // 한끝 x, 높이, 한끝 z, 쓰는 중이면 지금 시각\nattribute vec4 iB; // 다른 끝 x, z, 반지름, 짙음\nvarying vec2 vP; varying vec3 vK;\nvoid main() {\n  if (iA.w < -1e5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n  vec2 a = iA.xz, d = iB.xy - a; float l = length(d); vec2 f = l > 0.01 ? d / l : vec2(0.0, 1.0), s = vec2(f.y, -f.x); float wide = iB.z + 0.4;\n  vP = vec2(position.x * wide, position.y * (l * 0.5 + wide)); vK = vec3(iB.z, l * 0.5, iB.w); vec2 p = a + d * 0.5 + s * vP.x + f * vP.y;\n  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, iA.y, p.y, 1.0);\n}\n";
const edgeF = "varying vec2 vP; varying vec3 vK;\nvoid main() {\n  /* 둥근 예고는 둘레를 모두, 길게 뻗은 예고는 두 옆줄만 두른다 (게임의 그림은 끝이 네모나다). 둥근 것은 안쪽도 조금 어둡게 받친다 */\n  float r = vK.x, line = step(0.01, vK.y), d = mix(length(vP), abs(vP.x), line), in1 = mix(1.0, smoothstep(vK.y, vK.y - 0.6, abs(vP.y)), line), w = fwidth(d);\n  float rim = smoothstep(r + 0.17 + w, r + 0.11, d) * smoothstep(r * 0.82 - w, r * 0.88, d), a = max(rim * 0.86, step(d, r) * 0.34 * (1.0 - line)) * in1 * vK.z;\n  if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.085, 0.02, 0.03) * a, a);\n}\n";

function makeUniforms(cell        )           {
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
class Layer {
  mesh     ; data              ; buf     ; geo     ; stride        ; cap        ; live        ;
  head = 0; top = 0; quiet = -1; lo = 1e9; hi = -1; now = 0; was = 0; born = 0; owe = 0; owe0 = 1e9; owe1 = -1; // owe: 적었지만 아직 그래픽 칩에 못 보낸 자리. 그리지 않고 여러 걸음을 넘겨도 잃지 않는다
  constructor(shape     , mat     , names          , cap        , live        , order        ) {
    this.stride = names.length * 4; this.cap = cap + live; this.live = live; this.data = new Float32Array(this.cap * this.stride);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = shape.index; for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage); names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0; const m = this.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.buf.onUpload(() => { this.owe = 0; this.owe0 = 1e9; this.owe1 = -1; }); this.reset();
  }
  reset()       { for (let i = 0; i < this.cap; i++) this.data[i * this.stride + 3] = -1e6; this.head = 0; this.top = 0; this.quiet = -1; this.lo = 0; this.hi = this.cap - 1; this.now = this.was = 0; }
  /* 새 입자의 자리. until: 언제 죽는가 */
  spawn(until        )         { const span = this.cap - this.live, i = this.live + this.head; this.head = (this.head + 1) % span; if (i >= this.top) this.top = i + 1; if (until > this.quiet) this.quiet = until; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.born++; return i * this.stride; }
  /* 이번 프레임만 보이는 자리. 없으면 -1 */
  flash()         { return this.now < this.live ? this.now++ * this.stride : -1; }
  flush(time        )       {
    const b = this.buf, S = this.stride; if (this.quiet < time) { this.head = 0; this.top = 0; }
    for (let i = this.now; i < this.was; i++) this.data[i * S + 3] = -1e6;
    this.owe = Math.max(this.owe, this.now, this.was); this.owe0 = Math.min(this.owe0, this.lo); this.owe1 = Math.max(this.owe1, this.hi); b.clearUpdateRanges();
    if (this.owe) b.addUpdateRange(0, this.owe * S); if (this.owe1 >= this.owe0) b.addUpdateRange(this.owe0 * S, (this.owe1 - this.owe0 + 1) * S); if (this.owe || this.owe1 >= this.owe0) b.needsUpdate = true;
    this.was = this.now; this.now = 0; this.lo = 1e9; this.hi = -1; this.geo.instanceCount = Math.max(this.top, this.was); this.mesh.visible = this.geo.instanceCount > 0;
  }
}
const buffer = (list          , index          , extra           )      => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); if (extra) g.setAttribute('normal', new THREE.Float32BufferAttribute(extra, 3)); g.setIndex(index); return g; };
const quad = ()      => buffer([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]);
function sheet(nu        , nv        , u0        )      { const p           = [], x           = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(u0 + (1 - u0) * i / nu, j / nv, 0); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; x.push(a, a + 1, b + 1, a, b + 1, b); } return buffer(p, x); }
const material = (uniforms          , v        , f        , o        , defines         )      => new THREE.ShaderMaterial({ uniforms, vertexShader: HEAD + common + warnG + v, fragmentShader: HEAD + 'uniform float uTime;\n' + warnG + f, defines: defines || {}, ...o });

const SHAPE = { orb: 0, tail: 1, blade: 2, funnel: 3, column: 4, sheet: 5 }         ;
class Layers {
  marks       ; cubes       ; sprites       ; edges       ; bodies         ; all         ; veil     ;
  constructor(u          , sprites        , cubes        , marks        ) {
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
  flush(time        )       { for (const l of this.all) l.flush(time); }
  get drawn()         { let n = 0; for (const l of this.all) if (l.mesh.visible) n++; return n + (this.veil.visible ? 1 : 0); }
}

/* ---- engine/engine.ts ---- */
/* 마법 효과 엔진. 다섯 단계를 부르는 말이 곧 게임의 부르는 자리다:
 *   모으기 gather(매 프레임) → 발사 launch → 날아감 craft(움직이는 동안) → 착탄 impact → 남는 흔적(impact가 함께 남긴다)
 * 움직임과 피해는 부르는 쪽이 정하고, 여기서는 보이는 것만 만든다. 난수는 이 안의 것만 쓴다. */

const spot       = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wait: 0, size: 1, tx: 0, tz: 0 };
const CUBE_LIVE = 2, CROWD = 0.5, BENT = 8;
/* 맞은 바닥에서 튀는 것: 성질과 상관없이 땅이 정한다 */
const DEBRIS                          = {
  grass: [{ at: 'up', art: 'cube', row: 'dirt', n: 11, v: [0.5, 1.2], size: [0.07, 0.2], life: [0.8, 1.4], g: -16, heat: [0.7, 0.4] }, { at: 'up', art: 'leaf', row: 'leaf', n: 6, v: [0.4, 0.9], size: [0.07, 0.13], life: [0.7, 1.2], g: -7, drag: 1.5, heat: [0.6, 0.4] }],
  stone: [{ at: 'up', art: 'cube', row: 'stone', n: 13, v: [0.5, 1.25], size: [0.07, 0.24], life: [0.9, 1.6], g: -17, heat: [0.8, 0.5] }, { at: 'low', art: 'smoke', row: 'dust', n: 4, v: [0.6, 1], size: [0.4, 0.7], grow: 1.7, life: [0.5, 1], drag: 3.5, alpha: 0.4, heat: [0.8, 0.5] }],
};
const CUT_SKIN       = { row: 'cut', row2: 'cut', two: 0, cut: 0.1, streak: 1, crust: 0, soft: 0.3, flow: 0.6, heat: 1.1 };

class SpellFx {
  group     ; u          ; layers        ; rng     ; time = 0; tier      ; tierAt        ;
  opts = { shake: true, flash: true, freeze: true }; // 사람이 끌 수 있는 것
  /* 부르는 쪽이 읽어 쓰는 느낌: hold 멈춤(초), shake 0~1, fov 더할 화각, drain 세상의 색이 빠진 정도 */
  feel = { hold: 0, shake: 0, fov: 0, drain: 0 };
  lamps         = []; crafts          = []; acts        = []; trails          = []; bents         = []; later          = [];
  /* 풀이 눕고 타는 자리 (풀 셰이더가 읽는다): a = 시작 xz·끝 xz, b = 반지름·누움·그을음·젖음 */
  grassA               = new Float32Array(BENT * 4); grassB               = new Float32Array(BENT * 4);
  onCue                                 = null;
  flashes           = []; hits           = []; floor = 0; ms = 0; stats = { impacts: 0, flashes: 0, softened: 0 };
  covers                                                   = []; keepK = [0, 0, 0, 0]; // covers: 방금 터진 자리, keepK: 적의 예고마다 테두리의 짙음
  full = false; gathering                    = null; gatherT = 0; aiming                    = null; drainTo = 0; kick = 0; quake = 0; held = -9; room = 1; // room: 입자 예산이 얼마나 남았나 (1 넉넉, 0에 가까우면 새로 태어나는 것을 줄인다)

  constructor(o          = {}) {
    this.rng = new Rng(o.seed ?? 40417); this.tierAt = o.tier ?? 3; this.tier = TIERS[this.tierAt]        ; this.u = makeUniforms(o.cell ?? 128);
    const top = TIERS[3]        ; this.layers = new Layers(this.u, o.tier !== undefined && o.tier < 2 ? (TIERS[2]        ).sprites : top.sprites, o.tier !== undefined && o.tier < 2 ? (TIERS[2]        ).cubes : top.cubes, top.marks);
    this.group = new THREE.Group(); this.group.add(...this.layers.all.map(l => l.mesh), this.layers.veil);
  }
  setTier(i        )       { this.tierAt = clamp(Math.round(i), 0, 3); this.tier = TIERS[this.tierAt]        ; }
  /* 세상의 빛. 화면 색에 곱하는 값이다 */
  setLight(amb    , sunDir    , sun    )       { this.u.uAmb .value.copy(amb); this.u.uSun .value.copy(sunDir); this.u.uSunC .value.copy(sun); }
  hero(x        , y        , z        , r = 0.55)       { this.u.uHero .value.set(x, y, z, r); }
  /* 적의 예고가 놓인 자리 (많아야 넷, 줄이면 두 끝을 준다). 그 위에 온 바닥 그림과 연기는 비켜 준다. 다음에 다시 부를 때까지 이어진다 */
  warnings(list                                                                   )       { for (let i = 0; i < 4; i++) { const q = list[i]; this.u.uKeepR .value[i] = q ? q.r : 0; if (q) this.u.uKeep .value[i].set(q.x0, q.z0, q.x1 ?? q.x0, q.z1 ?? q.z0); else this.keepK[i] = 0; } this.u.uKeepOn .value.x = list.length ? 1 : 0; }
  reset()       { for (const l of this.layers.all) l.reset(); this.lamps.length = this.crafts.length = this.acts.length = this.trails.length = this.bents.length = this.later.length = this.flashes.length = this.hits.length = this.covers.length = 0; this.keepK.fill(0); this.feel = { hold: 0, shake: 0, fov: 0, drain: 0 }; this.kick = this.quake = this.drainTo = 0; this.held = -9; this.gathering = this.aiming = null; }
          cue(stage       , name        , prop             , form             , c        , p    )       { if (this.onCue) this.onCue({ t: this.time, stage, name, prop, form, c, x: p.x, y: p.y, z: p.z }); }
          cues(stage       , prop      , form      , c        , p    )       { const at = { x: p.x, y: p.y, z: p.z }; for (const q of cuesOf(stage, prop, form)) if (q.at === 0) this.cue(stage, q.name, prop, form, c, at); else if (q.at > 0) this.later.push({ t: q.at, f: () => this.cue(stage, q.name, prop, form, c, at) }); }

  /* ============================================================ 입자 하나를 적는 자리 ============================================================ */
          sprite(at        , x        , y        , z        , wait        , vx        , vy        , vz        , life        , size        , grow        , g        , drag        , art        , row        , swirl        , stretch        , h0        , h1        , roll        , alpha        , mode        , radius        , angle        )       {
    const d = this.layers.sprites.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = grow; d[at + 10] = g; d[at + 11] = drag;
    d[at + 12] = art; d[at + 13] = row; d[at + 14] = swirl; d[at + 15] = stretch; d[at + 16] = h0; d[at + 17] = h1; d[at + 18] = roll; d[at + 19] = alpha; d[at + 20] = mode; d[at + 21] = radius; d[at + 22] = angle; d[at + 23] = this.floor;
  }
          cube(at        , x        , y        , z        , wait        , vx        , vy        , vz        , life        , size        , tall        , g        , drag        , row        , h0        , h1        , mode        , seed        , tx        , tz        )       {
    const d = this.layers.cubes.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = tall; d[at + 10] = g; d[at + 11] = drag; d[at + 12] = row; d[at + 13] = h0; d[at + 14] = h1; d[at + 15] = mode; d[at + 16] = seed; d[at + 17] = tx; d[at + 18] = tz; d[at + 19] = this.floor;
  }
  /* 이번 프레임만 보이는 그림: 나이를 0.1초로 고정해 적는다 */
          live(art     , frame        , row     , x        , y        , z        , size        , heat        , alpha        , roll        , mode = 0, vx = 0, vy = 0, vz = 0, stretch = 0)       {
    const at = this.layers.sprites.flash(); if (at < 0) return; this.sprite(at, x - vx * 0.1, y - vy * 0.1, z - vz * 0.1, -0.1, vx, vy, vz, 0.8, size, 1, 0, 0, ART[art] + 16 * frame, ROW[row], 0, stretch, heat, heat, roll, alpha, mode, 0, 0);
  }
          liveCube(row     , x        , y        , z        , size        , heat        , seed        , tall = 1)       { const at = this.layers.cubes.flash(); if (at >= 0) this.cube(at, x, y, z, 0, 0, 0, 0, 1, size, tall, 0, 0, ROW[row], heat, heat, CUBE_LIVE, seed, 0, 0); }
          body(shape        , x        , y        , z        , r        , dir    , age        , k      , seed        , alpha        , grow        , wipe        , len        , layer        , side = 0)       {
    const l = this.layers.bodies[shape] , at = l.flash(); if (at < 0) return; const d = l.data;
    d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = r; d[at + 4] = dir.x; d[at + 5] = dir.y; d[at + 6] = dir.z; d[at + 7] = age; d[at + 8] = ROW[k.row]; d[at + 9] = ROW[k.row2]; d[at + 10] = seed; d[at + 11] = alpha; d[at + 12] = k.cut; d[at + 13] = k.streak; d[at + 14] = k.crust; d[at + 15] = k.soft;
    d[at + 16] = grow; d[at + 17] = wipe; d[at + 18] = len; d[at + 19] = k.heat; d[at + 20] = k.two; d[at + 21] = k.flow; d[at + 22] = layer; d[at + 23] = side;
  }
          mark(kind        , row     , x        , z        , w        , l        , rot        , life        , alpha = 1, wait = 0)       {
    const m = this.layers.marks, at = m.spawn(this.time + wait + life), d = m.data; d[at] = x; d[at + 1] = this.floor + 0.045 + (m.born % 7) * 0.002; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = w; d[at + 5] = l; d[at + 6] = rot; d[at + 7] = life; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = this.rng.next(); d[at + 11] = alpha;
  }
          liveMark(kind        , row     , x        , z        , r        , rot        , t        , alpha        , seed        )       { const m = this.layers.marks, at = m.flash(); if (at < 0) return; const d = m.data; d[at] = x; d[at + 1] = this.floor + 0.07; d[at + 2] = z; d[at + 3] = this.time - t; d[at + 4] = r; d[at + 5] = r; d[at + 6] = rot; d[at + 7] = 1.0001; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = seed; d[at + 11] = alpha; }
          lamp(p    , dy        , range        , c                          , power        , life        , peak        )       { const l       = { x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.5), t: 0, life, peak, v: 0 }; this.lamps.push(l); return l; }

  /* 성질의 줄 하나를 형태의 자리에 놓는다. 스물여덟 가지가 모두 이 함수 하나에서 나온다 */
          puff(p      , form      , x        , y        , z        , R        , way     , k        , whole = false)       {
    const r = this.rng, F = FORMS[form], smoky = p.art === 'smoke', T = this.tier, many = whole ? p.n : p.n * F.count[p.at] * k * (smoky ? T.smoke : T.count) * this.room, n = Math.floor(many) + (r.next() < many % 1 ? 1 : 0), fat = Math.pow(R / 3, 0.72), cube = p.art === 'cube';
    for (let i = 0; i < n; i++) {
      F.place(p.at, r, R, way, spot); const v = p.v ? r.in(p.v[0], p.v[1]) : 1, size = r.in(p.size[0], p.size[1]) * fat * spot.size, life = r.in(p.life[0], p.life[1]), wait = spot.wait + (p.wait ? r.in(p.wait[0], p.wait[1]) : 0), h = p.heat || [0.8, 0.5], px = x + spot.x, pz = z + spot.z, py = spot.y < -8 ? this.floor + 0.12 : Math.max(this.floor + 0.05, y + spot.y);
      const vx = spot.vx * v, vy = spot.vy * v + (p.lift ? p.lift * r.in(3.2, 6.5) : 0), vz = spot.vz * v;
      if (cube) {
        const at = this.layers.cubes.spawn(this.time + wait + life);
        if (p.tall) this.cube(at, px, this.floor, pz, wait, 0, 0, 0, life, size, p.tall * r.in(0.8, 1.35), 0, 0, ROW[p.row], h[0], h[1], 1, r.next(), spot.tx + r.in(-0.16, 0.16), spot.tz + r.in(-0.16, 0.16));
        else this.cube(at, px, py, pz, wait, vx, vy, vz, life, size, 1, p.g ?? -14, p.drag ?? 0.3, ROW[p.row], h[0], h[1], 0, r.next(), 0, 0);
        continue;
      }
      const art = ART[p.art       ], frame = p.frame ?? Math.floor(r.next() * 4), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, at = this.layers.sprites.spawn(this.time + wait + life), alpha = p.alpha ?? 1;
      if (p.swirl) { const radius = Math.hypot(spot.x, spot.z), sp = Math.hypot(vx, vz) * 0.45; this.sprite(at, x, p.flat ? this.floor : py, z, wait, sp, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art + 16 * frame, ROW[p.row], p.swirl * r.in(0.75, 1.2), p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, radius, Math.atan2(spot.x, spot.z)); }
      else this.sprite(at, px, p.flat ? this.floor : py, pz, wait, vx, p.flat ? 0 : vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art + 16 * frame, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, 0, 0);
    }
  }

  /* ============================================================ 1. 모으기: 부르는 쪽이 매 프레임 알려 주고, 끝나면 null을 준다 ============================================================ */
  gather(g                   )       { if (g && !this.gathering) { this.gatherT = 0; this.full = false; this.cues('gather', g.prop, g.form, g.c, g.tip); } this.gathering = g; }
          drawGather(dt        )       {
    const g = this.gathering; if (!g) return; const E = ELEMENTS[g.prop], G = E.gather, T = this.time, c = g.c, tip = g.tip, t = this.gatherT += dt, n = Math.round(22 * this.tier.orbit * (0.45 + 0.55 * c)), inn = smooth(0, 0.15, t);
    if (c >= 0.999 && !this.full) { this.full = true; this.cue('gather', 'gather.full', g.prop, g.form, c, tip); const at = this.layers.sprites.spawn(T + 0.35); this.sprite(at, tip.x, tip.y, tip.z, 0, 0, 0, 0, 0.35, 0.13, 2.8, 0, 0, ART.ring, ROW[E.skin.row], 0, 0, 0.95, 0.5, 0, 0.7, 0, 0, 0); }
    const sx = g.dir.z, sz = -g.dir.x, spin = g.prop === 'wind' || g.prop === 'storm' ? 7.5 : g.prop === 'earth' || g.prop === 'lava' ? 2.6 : 4.4;
    for (let i = 0; i < n; i++) {
      const f = (T * (0.75 + 0.5 * c) + i * 0.618) % 1, odd = i % 3 === 2, back = g.prop === 'steam' && odd ? -1 : 1, a = i * 2.399 + (T * spin + f * 3) * back, far = (1 - f) * (0.24 + 0.42 * c) + 0.035; let x        , y        , z        ;
      if (g.form === 'blade') { const u = ((i * 0.618) % 1) * 2 - 1, w = 0.16 + 0.5 * c; x = tip.x + sx * u * w + g.dir.x * (0.12 + (1 - u * u) * 0.16 + (1 - f) * 0.2); z = tip.z + sz * u * w + g.dir.z * (0.12 + (1 - u * u) * 0.16 + (1 - f) * 0.2); y = tip.y + Math.sin(a) * 0.05 * (1 - f) + u * 0.08; }
      else if (g.form === 'whirl') { const h = (i * 0.618) % 1, q = (0.07 + 0.26 * h * h) * (0.5 + 0.6 * c) + far * 0.22; x = tip.x + Math.sin(a + h * 5) * q; z = tip.z + Math.cos(a + h * 5) * q; y = tip.y - 0.12 + h * 0.62 * (0.4 + 0.6 * c); }
      else if (g.form === 'erupt') { const h = f; x = mix(g.feet.x + Math.sin(a) * 0.62, tip.x, h * h); z = mix(g.feet.z + Math.cos(a) * 0.62, tip.z, h * h); y = mix(this.floor + 0.1, tip.y, h); }
      else { x = tip.x + (sx * Math.cos(a) - g.dir.x * 0.25 * Math.sin(a * 0.7)) * far; z = tip.z + (sz * Math.cos(a) - g.dir.z * 0.25 * Math.sin(a * 0.7)) * far; y = tip.y + Math.sin(a) * far - (G.rise ? (1 - f) * (1 - f) * 0.3 : 0); }
      const art = odd ? G.art2 : G.art, row = odd ? G.row2 : G.row, s = (0.02 + 0.026 * f + 0.022 * c) * inn * smooth(0, 0.2, f) * (1.1 - 0.5 * smooth(0.85, 1, f));
      if (art === 'cube') this.liveCube(row, x, y, z, s * 2.1, row === 'lava' ? 0.55 + 0.4 * f : 0.7, (i * 0.37) % 1);
      else this.live(art, art === 'ring' ? 2 : i % 4, row, x, y, z, s * (art === 'spark' ? 1.5 : art === 'ring' ? 4.4 : art === 'leaf' ? 2.9 : art === 'flame' ? 3.2 : 2.1), 0.55 + 0.45 * f, 0.92, art === 'flame' ? 0 : a, 0);
    }
    /* 고리에 맺힌 덩이: 형태마다 작은 제 모습을 하고 있다 */
    const s = (0.045 + 0.12 * c) * inn, seed = 0.31, k = { ...E.skin, heat: E.skin.heat * (0.85 + 0.15 * c) };
    if (g.form === 'blade') this.body(SHAPE.blade, tip.x + g.dir.x * 0.1, tip.y, tip.z + g.dir.z * 0.1, 0.12 + 0.42 * c * inn, g.dir, t, { ...k, cut: k.cut * 0.7 }, seed, 0.95, 1, 0, 1, 0);
    else if (g.form === 'whirl') this.body(SHAPE.funnel, tip.x, tip.y - 0.14, tip.z, (0.12 + 0.24 * c) * inn, g.dir, t, { ...k, cut: k.cut * 0.7 }, seed, 0.95, 1, 0, 0.35 + 0.4 * c, 0);
    if (g.prop === 'earth') { this.liveCube('stone', tip.x, tip.y, tip.z, s * 1.25, 0.7, 0.21); for (let i = 0; i < 4; i++) this.liveCube('earth', tip.x + Math.sin(i * 1.7 + T * 1.8) * s * 0.75, tip.y + Math.sin(i * 2.3 + T) * s * 0.7, tip.z + Math.cos(i * 1.7 + T * 1.8) * s * 0.75, s * 0.7, 0.55, i * 0.23 + 0.1); }
    else if (g.form !== 'blade' && g.form !== 'whirl') this.body(SHAPE.orb, tip.x, tip.y, tip.z, s, g.dir, t, { ...k, cut: k.cut * 0.45 }, seed, 1, 1, 0, 1, 0);
    if (E.glow > 0.05) this.live('glow', 0, E.skin.row, tip.x, tip.y, tip.z, (0.22 + 0.5 * c) * (1 + (c >= 0.999 ? 0.08 * Math.sin(T * 9) : 0)), 0.62, E.glow * (0.3 + 0.35 * c) * inn, 0);
    if (E.lightK > 0) this.lampLive(tip, 0, 4.5 + 2 * c, E.light, E.lightK * (0.25 + 0.75 * c) * inn);
    if (g.aim && (g.form === 'erupt' || g.form === 'whirl') && c > 0.05) this.liveMark(MARK.call, E.mark.row, g.aim.x, g.aim.z, (g.r ?? 2.4), 0, 0.001, 0.55 * smooth(0, 0.25, t), 0.5), this.rim(g.prop, g.aim.x, g.aim.z, g.r ?? 2.4, 0.55 * smooth(0, 0.25, t), 0.2);
  }
  /* 둥근 자리의 테두리를 성질의 조각이 돈다. 바닥 무늬만으로는 풀에 묻힌다 */
          rim(prop      , x        , z        , R        , alpha        , rise        )       {
    const G = ELEMENTS[prop].gather, T = this.time, N = Math.round(18 * this.tier.orbit); for (let i = 0; i < N; i++) { const a = i / N * TAU + T * 0.7, odd = i % 3 === 2, art = odd ? G.art2 : G.art, row = odd ? G.row2 : G.row, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, y = this.floor + 0.5 + 0.1 * Math.sin(T * 5 + i * 2.1) + rise * ((i * 0.37) % 1); if (art === 'cube') this.liveCube(row, px, y, pz, (0.1 + 0.07 * alpha) * (0.7 + 0.6 * ((i * 0.61) % 1)), 0.75, (i * 0.31) % 1); else this.live(art, art === 'ring' ? 2 : i % 4, row, px, y, pz, art === 'spark' ? 0.17 : art === 'flame' ? 0.3 : art === 'ring' ? 0.42 : 0.17, 0.85, alpha, art === 'ring' ? a : 0, art === 'flame' ? 4 : 0); }
  }
          liveLamps         = [];
          lampLive(p    , dy        , range        , c                          , power        )       { this.liveLamps.push({ x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.6), t: 0, life: 1, peak: 0, v: 1 }); }

  /* ============================================================ 2. 발사: 손끝에서 떠나는 순간 ============================================================ */
  launch(o                                                         )       {
    const { prop, form, c, tip, dir } = o, E = ELEMENTS[prop], r = this.rng, S = this.layers.sprites; this.cues('cast', prop, form, c, tip); if (this.gathering) this.gathering = null;
    const ring = (size        , wait        , frame        , row     , a        )       => { const at = S.spawn(this.time + wait + 0.26); this.sprite(at, tip.x + dir.x * 0.25, tip.y + dir.y * 0.25, tip.z + dir.z * 0.25, wait, dir.x * 5, dir.y * 5, dir.z * 5, 0.26, size, 3.2, 0, 6, ART.ring + 16 * frame, ROW[row], 0, 0, 0.95, 0.35, r.next() * TAU, a, 3, 0, 0); };
    if (form === 'bolt' || form === 'blade') { const half = E.skin.two > 0.4; ring(0.16 + 0.12 * c, 0, form === 'blade' ? 2 : 1, half ? E.skin.row2 : E.skin.row, 0.9); if (c > 0.6) ring(0.1 + 0.08 * c, 0.05, 0, half ? E.skin.row : E.skin.row2, 0.7); } // 형태마다 다른 고리
    for (const p of E.shed) { const n = p.n * (0.2 + 0.32 * c) * (p.art === 'smoke' ? this.tier.smoke * 0.7 : this.tier.count); for (let i = 0; i < n; i++) this.shed(p, tip.x, tip.y, tip.z, 0.07 + 0.06 * c, 0.42 + 0.2 * c, dir.x * r.in(1, 6) + r.in(-1.3, 1.3), dir.y * r.in(1, 6) + r.in(-0.8, 1.4), dir.z * r.in(1, 6) + r.in(-1.3, 1.3), false); }
    if (E.glow > 0.05) { const at = S.spawn(this.time + 0.2); this.sprite(at, tip.x, tip.y, tip.z, 0, dir.x * 2, dir.y * 2, dir.z * 2, 0.2, 0.55 + 0.45 * c, 1.3, 0, 3, ART.glow, ROW[E.skin.row], 0, 0, 0.7, 0.5, 0, E.glow * 0.6 * (this.opts.flash ? 1 : 0.5), 0, 0, 0); }
    if (E.lightK > 0) this.lamp(tip, 0, 7, E.light, E.lightK * (1 + 1.2 * c), 0.26, 0.03);
  }
  /* 몸에서 떨어져 나오는 것 하나 */
          shed(p      , x        , y        , z        , spread        , fat        , vx        , vy        , vz        , swirl         , cx = 0, cz = 0)       {
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * fat, h = p.heat || [0.8, 0.5], wait = p.wait ? r.in(p.wait[0], p.wait[1]) : 0, a = r.next() * TAU, b = r.in(-1, 1), q = Math.sqrt(1 - b * b) * spread, v = p.v ? r.in(p.v[0], p.v[1]) * 2.2 : 0.3; x += Math.sin(a) * q; y = Math.max(this.floor + 0.06, y + b * spread); z += Math.cos(a) * q; vx += Math.sin(a) * v; vy += b * v; vz += Math.cos(a) * v;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + wait + life), x, y, z, wait, vx, vy, vz, life, size, 1, p.g ?? -10, p.drag ?? 0.4, ROW[p.row], h[0], h[1], 0, r.next(), 0, 0); return; }
    const at = this.layers.sprites.spawn(this.time + wait + life), art = ART[p.art       ] + 16 * (p.frame ?? Math.floor(r.next() * 4)), mode = p.stretch ? 1 : p.upright ? 4 : 0;
    if (swirl && p.swirl) this.sprite(at, cx, y, cz, wait, 0.5, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], p.swirl, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, Math.hypot(x - cx, z - cz), Math.atan2(x - cx, z - cz));
    else this.sprite(at, x, y, z, wait, vx, vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, 0, 0);
  }

  /* ============================================================ 3. 날아감: 자리(pos)는 부르는 쪽이 움직인다. 끝나면 stop() ============================================================ */
  craft(info           )        {
    const E = ELEMENTS[info.prop], p = info.pos, c        = { info, t: 0, seed: this.rng.next(), from: { x: p.x, y: p.y, z: p.z }, last: { x: p.x, y: p.y, z: p.z }, due: E.shed.map(() => this.rng.next()), lamp: null, done: false, stop: () => { if (!c.done) { c.done = true; this.endCraft(c); } } };
    this.crafts.push(c); this.cues('fly', info.prop, info.form, info.c, p); return c;
  }
          endCraft(c       )       { // 칼날이 지나간 줄은 길게 남는다
    const { form, prop, pos, size } = c.info; if (form !== 'blade' || pos.y > this.floor + 2.4) return; const E = ELEMENTS[prop], dx = pos.x - c.from.x, dz = pos.z - c.from.z, l = Math.hypot(dx, dz); if (l < 3) return;
    const cut = Math.min(3, l * 0.2), half = (l - cut) / 2, x = c.from.x + dx / l * (cut + half), z = c.from.z + dz / l * (cut + half), rot = Math.atan2(dx, dz), w = size * 0.36; this.mark(E.mark.kind === MARK.whorl ? MARK.scorch : E.mark.kind, E.mark.row, x, z, w, half, rot, E.mark.life * 0.7, 0.72); this.bend(c.from.x + dx / l * cut, c.from.z + dz / l * cut, pos.x, pos.z, w * 1.25, E.mark.grass, E.mark.life * 0.75);
    for (const p of E.linger) this.trails.push({ p, x, z, w: w * 0.7, l: half, rot, t: 0, due: 0, k: 0.7, r: 1.5, swirlAt: false });
  }
          drawCraft(c       , dt        )       {
    const o = c.info, E = ELEMENTS[o.prop], K = E.skin, p = o.pos, T = this.time, R = o.size, sp = Math.hypot(o.vel.x, o.vel.y, o.vel.z) || 1, d = { x: o.vel.x / sp, y: o.vel.y / sp, z: o.vel.z / sp }, t = c.t += dt, k = 0.55 + 0.45 * o.c, S = this.tier; let rate = 1, spread = R * 0.6, fat = R * 2.1;
    if (o.form === 'bolt') {
      const s = R * 1.3, inn = smooth(0, 0.05, t); fat = 0.42 + R * 1.35;
      this.body(SHAPE.tail, p.x - d.x * s * 0.2, p.y - d.y * s * 0.2, p.z - d.z * s * 0.2, s * 1.05, d, t, { ...K, cut: K.cut + 0.12 }, c.seed, 0.95, smooth(0, 0.09, t), 0, (o.prop === 'earth' ? 1.6 : o.prop === 'lava' ? 2 : 3.1) + R * 3.4, 0);
      if (o.prop === 'earth') { this.liveCube('stone', p.x, p.y, p.z, s * 1.45, 0.72, c.seed); for (let i = 0; i < 5; i++) { const a = i * 1.257 + T * 7, b = i * 2.1; this.liveCube(i % 2 ? 'earth' : 'stone', p.x + Math.sin(a) * s * 0.75, p.y + Math.sin(b + T * 3) * s * 0.6, p.z + Math.cos(a) * s * 0.75, s * (0.5 + 0.12 * (i % 3)), 0.6, i * 0.19 + c.seed); } }
      else { this.body(SHAPE.orb, p.x, p.y, p.z, s * inn, d, t, { ...K, cut: K.cut * 0.55 }, c.seed, 1, 1, 0, 1, 0); if (S.body2) this.body(SHAPE.orb, p.x, p.y, p.z, s * 0.62 * inn, d, t, { ...K, cut: 0.05, heat: K.heat * 1.25 }, c.seed + 0.4, 0.95, 1, 0, 1, 0.5); }
      if (o.prop === 'storm' || o.prop === 'wind') for (let i = 0; i < 3; i++) this.live('ring', 2, 'wind', p.x - d.x * s * i * 0.7, p.y - d.y * s * i * 0.7, p.z - d.z * s * i * 0.7, s * (1.5 - i * 0.22), 0.9, 0.85 - i * 0.2, T * 17 + i * 2.1, 0);
      if (E.glow > 0) this.live('glow', 0, K.row, p.x, p.y, p.z, s * 4.4, 0.6, 0.55 * E.glow, 0);
    } else if (o.form === 'blade') {
      const s = R * smooth(0, 0.08, t) * 1.12; fat = 0.62; rate = 1.5;
      this.body(SHAPE.blade, p.x, p.y, p.z, s, d, t, { ...K, cut: K.cut * 0.72, soft: K.soft * 0.7 }, c.seed, 1, 1, 0, 1, 0); if (S.body2) this.body(SHAPE.blade, p.x + d.x * R * 0.06, p.y + 0.02, p.z + d.z * R * 0.06, s * 0.93, d, t, { ...K, cut: K.cut * 0.4 + 0.25, heat: K.heat * 1.25, two: 0, crust: 0 }, c.seed + 0.5, 0.95, 1, 0, 1, 0.4);
      if (o.prop === 'earth') for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.7, f = (Math.cos(a) - 0.42) * R, q = Math.sin(a) * R * 1.2; this.liveCube(i % 2 ? 'earth' : 'stone', p.x + d.x * f + d.z * q, p.y + 0.22 + a * 0.1 + Math.sin(T * 9 + i * 2) * 0.05, p.z + d.z * f - d.x * q, R * (0.46 - 0.15 * Math.abs(a)), i % 2 ? 0.2 : 0.95, i * 0.13 + c.seed, 1.25); } // 밝은 돌과 짙은 흙이 번갈아 초승달을 이룬다: 밝은 풀에서도 그늘에서도 한쪽은 도드라진다
      if (E.glow > 0) this.live('glow', 0, K.row, p.x, p.y, p.z, R * 1.9, 0.55, 0.32 * E.glow, 0);
    } else if (o.form === 'whirl') {
      const g = o.grow ? o.grow() : 1, H = 4.9; fat = 0.95; rate = 1.7 * g;
      if (S.body2) this.body(SHAPE.funnel, p.x, this.floor, p.z, R * 0.98, d, t, { ...K, cut: Math.min(0.72, K.cut * 0.55 + 0.12), heat: K.heat * 1.2 }, c.seed + 0.3, 0.95 * g, g, 0, H * 0.92, 1); this.body(SHAPE.funnel, p.x, this.floor, p.z, R, d, t, { ...K, cut: Math.min(1, K.cut + 0.16) }, c.seed, 0.92 * g, g, 0, H, 0);
      const N = Math.round(26 * S.orbit); for (let i = 0; i < N; i++) { const f = (i + 0.5) / N, a = -T * (8.5 - 3.4 * f) + i * 2.399, q = R * (0.3 + 0.85 * Math.pow(f, 1.2)) * g, y = this.floor + 0.18 + ((f * H + T * (0.8 + (i % 4) * 0.24)) % H) * g, f2 = (y - this.floor) / H, q2 = q * (0.45 + 0.75 * f2), x = p.x + Math.sin(a) * q2 + Math.sin(T * 2.1 + y * 0.85) * 0.075 * y, z = p.z + Math.cos(a) * q2; this.orbiter(o.prop, i, x, y, z, a, c.seed); }
      this.liveMark(MARK.call, E.mark.row, p.x, p.z, R * 0.95 * g, 0, 0.001, 0.4 * g, c.seed); this.press(p.x, p.z, R * 0.8 * g, 0.7 * g); if (E.glow > 0) this.live('glow', 0, K.row, p.x, this.floor + 1.7, p.z, R * 1.6, 0.5, 0.22 * E.glow * g, 0);
      spread = R * 0.5;
    } else { // 솟음을 기다리는 땅: 금이 자라고 자갈이 뜬다
      const w = o.wait ? clamp(o.wait(), 0, 1) : clamp(t / 0.6, 0, 1); if (w >= 1) return; this.liveMark(MARK.call, E.mark.row, p.x, p.z, R, c.seed * 6, Math.max(0.001, w), 1, c.seed);
      const N = Math.round(12 * S.orbit * (0.4 + w)); for (let i = 0; i < N; i++) { const a = i * 2.399 + c.seed * 6, q = R * 0.85 * Math.sqrt((i + 0.5) / N), h = w * w * (0.5 + 1.2 * ((i * 0.37) % 1)); this.liveCube(o.prop === 'lava' && i % 2 ? 'lava' : i % 3 ? 'stone' : 'dirt', p.x + Math.sin(a) * q, this.floor + 0.05 + h + Math.sin(T * 6 + i) * 0.03, p.z + Math.cos(a) * q, 0.1 + 0.14 * ((i * 0.71) % 1), 0.7, (i * 0.31) % 1); }
      const f = E.shed[0] ; c.due[0]  += dt * f.n * 0.7 * (0.3 + w) * S.count; while (c.due[0]  > 1) { c.due[0]  -= 1; const a = this.rng.next() * TAU, q = Math.sqrt(this.rng.next()) * R * 0.75; this.shed(f, p.x + Math.sin(a) * q, this.floor + 0.12, p.z + Math.cos(a) * q, 0.08, 0.75, 0, 0.8 + 2 * w, 0, false); }
      if (E.lightK > 0) this.lampLive(p, 0.6, 4 + R, E.light, E.lightK * 1.3 * w * w); this.rim(o.prop, p.x, p.z, R * (1.05 - 0.25 * w), 0.6 + 0.4 * w, 0.2 + 1.1 * w * w); this.press(p.x, p.z, R * (0.35 + 0.65 * w), 0.85 * smooth(0, 0.25, w)); c.last.x = p.x; c.last.z = p.z; return;
    }
    if (E.lightK > 0) this.lampLive(p, o.form === 'whirl' ? 1.7 : 0.1, o.form === 'whirl' ? 7.5 : 7, E.light, E.lightK * (o.form === 'whirl' ? 1.1 * (o.grow ? o.grow() : 1) : 1 + 0.9 * o.c));
    E.shed.forEach((q, i) => {
      c.due[i]  += dt * q.n * rate * k * 1.7 * this.room * (q.art === 'smoke' ? S.smoke : S.count); let guard = 14;
      while (c.due[i]  > 1 && guard-- > 0) {
        c.due[i]  -= 1; const f = this.rng.next(); let x = mix(c.last.x, p.x, f), y = mix(c.last.y, p.y, f), z = mix(c.last.z, p.z, f), s = spread;
        if (o.form === 'blade') { const a = this.rng.in(-1.25, 1.25), e = (Math.cos(a) - 0.5) * R, g = Math.sin(a) * R * 1.12; x += d.x * e + d.z * g; z += d.z * e - d.x * g; s = R * 0.08; }
        if (o.form === 'whirl') { const a = this.rng.next() * TAU, h = this.rng.next(), e = R * (0.35 + 0.6 * h); x = p.x + Math.sin(a) * e; z = p.z + Math.cos(a) * e; this.shed(q, x, this.floor + 0.15 + h * 4.2, z, 0.1, fat, Math.cos(a) * 4 + Math.sin(a) * 1.8, 0.8, -Math.sin(a) * 4 + Math.cos(a) * 1.8, true, p.x, p.z); }
        else this.shed(q, x, y, z, s, fat, o.vel.x * 0.05, o.vel.y * 0.05, o.vel.z * 0.05, false);
      }
      if (guard <= 0) c.due[i] = 0;
    }); c.last.x = p.x; c.last.y = p.y; c.last.z = p.z;
  }
          orbiter(prop      , i        , x        , y        , z        , a        , seed        )       { // 회오리를 도는 것: 성질의 모으기 짝을 크게 쓴다
    const G = ELEMENTS[prop].gather, odd = i % 3 === 2, vx = Math.cos(a) * -7, vz = Math.sin(a) * 7;
    if (prop === 'earth') this.liveCube(odd ? 'earth' : 'stone', x, y, z, 0.13 + 0.24 * ((i * 0.37) % 1), 0.7, (i * 0.29 + seed) % 1);
    else if (prop === 'lava') this.liveCube('lava', x, y, z, 0.12 + 0.19 * ((i * 0.37) % 1), 0.2 + 0.75 * ((i * 0.53 + this.time * 0.7) % 1), (i * 0.29 + seed) % 1);
    else if (prop === 'fire') this.live('flame', i % 4, 'fire', x, y, z, 0.32 + 0.24 * ((i * 0.37) % 1), 0.85, 0.95, i, 4);
    else if (prop === 'storm') { if (odd) this.live('ring', 2, 'wind', x, y, z, 0.85, 0.9, 0.8, a * 2, 0); else if (i % 13 === 4) this.live('bolt', i % 4, 'volt', x, y, z, 0.9, 0.9, 0.75 * smooth(0.55, 0.75, Math.sin(this.time * 5 + i * 1.3)), i, 0); else this.live('flame', i % 4, 'storm', x, y, z, 0.3 + 0.22 * ((i * 0.37) % 1), 0.9, 0.95, i, 4); }
    else if (prop === 'steam') this.live(odd ? 'drop' : 'smoke', i % 4, odd ? 'water' : 'steam', x, y, z, odd ? 0.13 : 0.6, 0.85, odd ? 0.9 : 0.5, i + this.time * 0.4, odd ? 1 : 0, vx, 0, vz, 0.8);
    else if (prop === 'water') this.live('drop', i % 4, 'water', x, y, z, 0.2 + 0.1 * (i % 3), 0.85, 0.95, 0, 1, vx, 1, vz, 1.4);
    else this.live(odd ? 'ring' : (G.art       ), odd ? 2 : i % 4, odd ? 'wind' : 'leaf', x, y, z, odd ? 0.95 : 0.19, 0.85, odd ? 0.75 : 1, a * (odd ? 2 : 1) + i, 0);
  }

  /* ============================================================ 4·5. 착탄과 남는 흔적 ============================================================ */
  /* 큰 번쩍임은 어느 1초 안에서도 셋까지. 넘치면 빛이 부드럽게 오르기만 한다 */
          mayFlash()          { const t = this.time; while (this.flashes.length && t - this.flashes[0]  > 1.02) this.flashes.shift(); if (!this.opts.flash || this.flashes.length >= 3) { this.stats.softened++; return false; } this.flashes.push(t); this.stats.flashes++; return true; }
  impact(o            )       {
    const { prop, form, c, at, r: R } = o, E = ELEMENTS[prop], F = FORMS[form], size = o.size ?? 1, surface = o.surface ?? 'grass', whole = size >= 1; const l = o.dir ? Math.hypot(o.dir.x, o.dir.z) || 1 : 1, way = { x: o.dir ? o.dir.x / l : 0, z: o.dir ? o.dir.z / l : 1 }; this.stats.impacts++;
    while (this.hits.length && this.time - this.hits[0]  > CROWD) this.hits.shift(); const crowd = 1 / (1 + 0.28 * this.hits.length); this.hits.push(this.time); // 한꺼번에 많이 터지면 하나하나를 덜 그린다
    const k = (0.42 + 0.58 * c) * size * crowd, ground = at.y < this.floor + 2.2, y = form === 'erupt' || form === 'whirl' ? this.floor + 0.2 : Math.max(this.floor + 0.35, at.y), up = form === 'erupt';
    this.cues('hit', prop, form, c, at); for (const p of E.hit) if (p.at !== 'root' || ground && whole) this.puff(p, form, at.x, y, at.z, R, way, k); if (ground) for (const p of DEBRIS[surface]) this.puff(p, form, at.x, y, at.z, R, way, k * (prop === 'wind' || prop === 'steam' ? 0.5 : 1));
    /* 빛과 번쩍임 */
    const flash = this.mayFlash(), S = this.layers.sprites, peak = flash ? 0.08 : 0.3, dim = flash ? 1 : 0.45, rise = up ? 1.6 : 0.3;
    if (E.lightK > 0) this.lamp({ x: at.x, y, z: at.z }, 0.4 + rise * 0.6, 4.5 + R * 2.1, E.light, E.lightK * (1.3 + 2 * c) * size * dim, form === 'blade' ? 0.36 : up ? 0.95 : 0.66, peak);
    if (E.glow > 0) { const glow = (s        , a        , life        , h        , grow        )       => { const i = S.spawn(this.time + life); this.sprite(i, at.x, y + rise, at.z, 0, 0, 0, 0, life, s, grow, 0, 0, ART.glow, ROW[E.skin.row], 0, 0, h, h * 0.7, 0, a, 0, 0, 0); }; glow(R * 1.05, 0.5 * E.glow * size * dim, 0.5, 0.55, 1.3); if (flash) glow(R * 0.42, 0.62 * E.glow * size, 0.14, 0.8, 1.6); }
    /* 솟는 몸 */
    const bodyUp = (r        , len        , wait        , hold        , fade        , alpha        )       => { this.acts.push({ shape: SHAPE.column, x: at.x, y: this.floor - 0.05, z: at.z, r, dir: { x: 0, y: 1, z: 0 }, skin: E.skin, t: 0, wait, rise: 0.13, hold, fade, len, seed: this.rng.next(), alpha, layers: this.tier.body2 ? 2 : 1, sx: 0, sz: 0 }); };
    if (up && whole) bodyUp(R * 0.44, 2.6 + Math.min(4, R) * 1.2, 0, 0.3 + 0.12 * c, 0.36, prop === 'earth' ? 0.55 : 0.95);
    else if (E.crown > 0 && ground && whole) { if (form === 'blade') for (const u of [-0.75, 0, 0.75]) this.acts.push({ shape: SHAPE.column, x: at.x + way.z * u * R, y: this.floor - 0.05, z: at.z - way.x * u * R, r: R * 0.24, dir: { x: 0, y: 1, z: 0 }, skin: E.skin, t: 0, wait: Math.abs(u) * 0.07, rise: 0.1, hold: 0.04, fade: 0.26, len: R * (1.15 - 0.5 * Math.abs(u)) * E.crown, seed: this.rng.next(), alpha: 0.9, layers: 1, sx: 0, sz: 0 }); else bodyUp(R * 0.34, R * 0.95 * E.crown, 0, 0.06, 0.34, 0.92); }
    if (ground && F.wave && E.lightK + E.crown + (prop === 'wind' ? 1 : 0) > 0) this.mark(MARK.ring, E.skin.row === 'storm' ? 'spark' : E.skin.row, at.x, at.z, R * F.wave, R * F.wave, 0, 0.42, 0.85 * size); else if (ground && prop === 'earth' && F.wave) this.mark(MARK.ring, 'dust', at.x, at.z, R * F.wave, R * F.wave, 0, 0.42, 0.6);
    /* 남는 흔적 */
    if (ground) {
      this.covers.push({ x: at.x, z: at.z, r: R * (form === 'blade' ? 1.5 : 1.1), t: (up ? 1.5 : 1.1) * (whole ? 1 : 0.6) });
      const [w, len] = F.mark(R * (whole ? 1 : 0.55)), rot = Math.atan2(way.x, way.z), M = E.mark; this.mark(M.kind, M.row, at.x, at.z, w, len, form === 'blade' ? rot : this.rng.next() * TAU, M.life * (whole ? 1 : 0.6), 1, up ? 0.06 : 0);
      if (surface === 'grass') this.bend(at.x - way.x * (len - w), at.z - way.z * (len - w), at.x + way.x * (len - w), at.z + way.z * (len - w), w * 1.06, M.grass, M.life);
      if (whole) { for (const p of E.linger) this.trails.push({ p, x: at.x, z: at.z, w: w * 0.7, l: len * 0.8, rot: form === 'blade' ? rot : 0, t: up ? -0.45 : -0.15, due: 0, k: (0.5 + 0.5 * c) * crowd, r: R, swirlAt: form !== 'blade' }); this.cues('trace', prop, form, c, at); }
    }
    if (whole && c >= 0.95) { if (this.opts.freeze && this.time - this.held > 0.5) { this.feel.hold = 0.06; this.held = this.time; } this.quake = Math.max(this.quake, form === 'blade' ? 0.5 : 1); this.kick = 0.4; }
  }
  /* 이번 프레임만 풀을 누른다: 솟기를 기다리는 땅, 회오리의 발밑 */
          pressed             = [];         press(x        , z        , r        , flat        )       { if (this.pressed.length < 4) this.pressed.push([x, z, r, flat]); }
  /* 우리 효과가 적의 예고를 덮는 동안: 그 둘레에 짙은 테두리를 두르고 풀을 눕혀 경계가 읽히게 한다. 덮지 않으면 게임의 예고 그대로다 */
          guard(dt        )       {
    this.u.uKeepOn .value.y = this.floor; for (let i = this.covers.length - 1; i >= 0; i--) if ((this.covers[i] .t -= dt) <= 0) this.covers.splice(i, 1);
    for (let i = 0; i < 4; i++) {
      const r = this.u.uKeepR .value[i]          ; if (r <= 0) continue; const q = this.u.uKeep .value[i], dx = q.z - q.x, dz = q.w - q.y, dd = Math.max(dx * dx + dz * dz, 1e-4), near = (x        , z        , R        )          => { const t = clamp(((x - q.x) * dx + (z - q.y) * dz) / dd, 0, 1); return Math.hypot(x - q.x - dx * t, z - q.y - dz * t) < R + (dd > 0.1 ? 0 : r); }; // 길게 뻗은 예고는 줄 위에 닿을 때만
      const on = this.covers.some(c => near(c.x, c.z, c.r)) || this.crafts.some(c => !c.done && (c.info.form === 'whirl' || c.info.form === 'erupt') && near(c.info.pos.x, c.info.pos.z, c.info.size)), k = this.keepK[i] = mix(this.keepK[i] , on ? 1 : 0, 1 - Math.exp(-dt * (on ? 28 : 5))); if (k < 0.02) continue;
      const at = this.layers.edges.flash(); if (at >= 0) { const d = this.layers.edges.data; d[at] = q.x; d[at + 1] = this.floor + 0.08; d[at + 2] = q.y; d[at + 3] = this.time; d[at + 4] = q.z; d[at + 5] = q.w; d[at + 6] = r; d[at + 7] = k; } if (dd < 0.1) this.press(q.x, q.y, r + 0.25, 0.9 * k); // 길게 뻗은 예고의 풀은 두고 테두리만 두른다: 넓은 띠가 갑자기 드러나지 않게
    }
  }
          bend(x0        , z0        , x1        , z1        , r        , g                                             , life        )       { if (this.bents.length >= BENT) this.bents.shift(); this.bents.push({ x0, z0, x1, z1, r, ...g, t: 0, life }); }

  /* ============================================================ 가르기: 정적 뒤의 한 번 ============================================================
     cleaveAim: 겨누는 동안 매 프레임 (색이 빠지고 선만 빛난다). cleaveCut: 벤 순간. 미끄러지는 물체는 부르는 쪽이 움직인다 */
  cleaveAim(o                   )       { if (o && !this.aiming) this.cue('gather', CLEAVE_CUES.aim, null, null, o.c, o.from); this.aiming = o; this.drainTo = o ? 0.35 + 0.6 * o.c : 0; }
          cutLine(o            )                   { // d: 베는 줄의 방향, f: 앞쪽 (둘 다 벨 면 위에 있다)
    const x = o.at.x - o.from.x, y = o.at.y - o.from.y, z = o.at.z - o.from.z, l = Math.hypot(x, y, z) || 1, k = (x * o.n.x + y * o.n.y + z * o.n.z) / l, f = { x: x / l - o.n.x * k, y: y / l - o.n.y * k, z: z / l - o.n.z * k }, m = Math.hypot(f.x, f.y, f.z) || 1; f.x /= m; f.y /= m; f.z /= m; const d = { x: o.n.y * f.z - o.n.z * f.y, y: o.n.z * f.x - o.n.x * f.z, z: o.n.x * f.y - o.n.y * f.x }; if (d.y < 0) { d.x = -d.x; d.y = -d.y; d.z = -d.z; } return { d, f };
  }
          seam(o            , d    , f    , back        , len        , wide        , alpha        , wipe        , t        )       { this.body(SHAPE.sheet, o.at.x - f.x * back, o.at.y - f.y * back, o.at.z - f.z * back, wide, d, t, CUT_SKIN, 0.2, alpha, 1, wipe, len, f.x, f.z); }
  cleaveCut(o            )       {
    const { d, f } = this.cutLine(o), r = this.rng, S = this.layers.sprites, H = o.half, T = this.tier.count; this.aiming = null; this.cue('cast', CLEAVE_CUES.cut, null, null, o.c, o.at); this.feel.drain = Math.max(this.feel.drain, 0.9); this.drainTo = 1;
    /* 0.07초: 한 줄이 지나간다. 0.30초까지: 아무 일도 일어나지 않는다. 그다음 단면이 빛나고 늦게 미끄러진다 */
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: H * 0.62, dir: d, skin: CUT_SKIN, t: 0, wait: 0, rise: 0.05, hold: 0.06, fade: 0.2, len: H * 2.5, seed: 0.2, alpha: 0.85, layers: 1, sx: f.x, sz: f.z });
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: 0.1, dir: d, skin: { ...CUT_SKIN, heat: 1.4, cut: 0, soft: 0.5 }, t: 0, wait: 0.03, rise: 0.04, hold: 0.46, fade: 0.4, len: H * 2.9, seed: 0.6, alpha: 1, layers: 1, sx: f.z, sz: -f.x });
    for (let i = 0; i < 12 * T; i++) { const u = r.in(-1, 1) * H, life = r.in(0.1, 0.2), at = S.spawn(this.time + life); this.sprite(at, o.at.x + d.x * u, o.at.y + d.y * u, o.at.z + d.z * u, 0, d.x * 14 * Math.sign(u), d.y * 14 * Math.sign(u), d.z * 14 * Math.sign(u), life, 0.05, 1, 0, 3, ART.spark + 16, ROW.cut, 0, 4, 1, 0.6, 0, 1, 1, 0, 0); }
    this.lamp(o.at, 0, 6, [0.72, 0.6, 1], 0.9, 0.55, 0.06);
    this.later.push({ t: 0.08, f: () => this.cue('fly', CLEAVE_CUES.still, null, null, o.c, o.at) });
    this.later.push({ t: 0.3, f: () => {
      this.cue('hit', CLEAVE_CUES.slide, null, null, o.c, o.at); this.drainTo = 0; if (o.c >= 0.95) this.quake = Math.max(this.quake, 0.45);
      const dust = (n        , art              , row     , s0        , s1        , v        , life        , g        , heat        , alpha        )       => { for (let i = 0; i < n * T; i++) { const u = r.in(-1, 1), w = r.in(-0.5, 0.5), x = o.at.x + d.x * u * H * 0.62 + f.x * w, y = Math.max(this.floor + 0.1, o.at.y + d.y * u * H * 0.62 + f.y * w), z = o.at.z + d.z * u * H * 0.62 + f.z * w, side = r.sign() * v * r.in(0.3, 1), wait = r.next() * 0.3, L = life * r.in(0.6, 1.2), vx = o.n.x * side + r.in(-0.4, 0.4), vy = o.n.y * side + r.in(-0.2, 0.7), vz = o.n.z * side + r.in(-0.4, 0.4); if (art === 'cube') this.cube(this.layers.cubes.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), 1, g, 0.5, ROW[row], heat, heat * 0.8, 0, r.next(), 0, 0); else this.sprite(S.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), art === 'smoke' ? 1.9 : 1, g, 1.4, ART[art] + 16 * Math.floor(r.next() * 4), ROW[row], 0, art === 'spark' ? 0.6 : 0, heat, heat * 0.5, r.next() * TAU, alpha, art === 'spark' ? 1 : 0, 0, 0); } };
      dust(9, 'smoke', o.surface === 'grass' ? 'dust' : 'dust', 0.22, 0.42, 1.1, 1.1, -0.5, 0.95, 0.42); dust(16, 'cube', 'stone', 0.04, 0.1, 1.6, 1.1, -11, 0.85, 1); dust(16, 'spark', 'cut', 0.025, 0.05, 0.8, 1.2, 0.35, 0.95, 0.9);
    } });
    this.later.push({ t: 0.75, f: () => this.cue('trace', CLEAVE_CUES.trace, null, null, o.c, o.at) });
    /* 벤 면이 바닥과 만나는 줄 */
    const gx = -o.n.z, gz = o.n.x, gl = Math.hypot(gx, gz), off = gl > 0.25 ? (o.at.y - this.floor) * o.n.y / gl : 9; if (Math.abs(off) < H * 0.9) { const X = o.at.x + o.n.x / gl * off, Z = o.at.z + o.n.z / gl * off, L = Math.sqrt(H * H - off * off); this.mark(MARK.seam, 'cut', X, Z, 0.45, L, Math.atan2(gx, gz), 9, 1, 0.05); this.bend(X - gx / gl * L, Z - gz / gl * L, X + gx / gl * L, Z + gz / gl * L, 0.22, { flat: 0.9, char: 0, wet: 0 }, 7); }
  }

  /* ============================================================ 매 프레임. dt는 느리게 보기까지 곱한 시간, wall은 진짜 시간 ============================================================ */
  update(dt        , wall = dt)       {
    const t0 = performance.now(); this.time += dt; this.u.uTime .value = this.time; this.liveLamps.length = 0; this.pressed.length = 0; const live = this.counts(), most = this.tier.most; this.room = clamp((most * 0.94 - live.sprites - live.cubes) / (most * 0.5), 0, 1);
    for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i] ; if ((q.t -= dt) <= 0) { this.later.splice(i, 1); q.f(); } }
    for (let i = this.crafts.length - 1; i >= 0; i--) { const c = this.crafts[i] ; if (c.done) { this.crafts.splice(i, 1); continue; } this.drawCraft(c, dt); }
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i] ; a.t += dt; const t = a.t - a.wait; if (t < 0) continue; if (t > a.rise + a.hold + a.fade) { this.acts.splice(i, 1); continue; } const g = 1 - Math.pow(1 - clamp(t / a.rise, 0, 1), 2.2), w = clamp((t - a.rise - a.hold) / a.fade, 0, 1), slump = a.shape === SHAPE.column ? 1 - 0.3 * w * w : 1;
      if (a.shape === SHAPE.sheet) this.body(a.shape, a.x, a.y, a.z, a.r * (1 - 0.6 * w), a.dir, t, a.skin, a.seed, a.alpha * (1 - w), 1, w * 0.4, a.len * g, a.sx, a.sz); else { if (a.layers > 1) this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, t, { ...a.skin, cut: a.skin.cut * 0.4, heat: a.skin.heat * 1.25 }, a.seed + 0.4, a.alpha, g * slump, w * 1.25, a.len, 1); this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, t, { ...a.skin, cut: a.skin.cut * 0.85 }, a.seed, a.alpha, g * slump, w, a.len, 0); }
    }
    for (let i = this.trails.length - 1; i >= 0; i--) { // 흔적에서 이따금 피어나는 것
      const q = this.trails[i] ; q.t += dt; if (q.t < 0) continue; if (q.t > q.p.for) { this.trails.splice(i, 1); continue; } q.due += dt * q.p.rate * q.k * this.room * (1 - 0.7 * q.t / q.p.for) * (q.p.art === 'smoke' ? this.tier.smoke : this.tier.count);
      while (q.due > 1) { q.due -= 1; const r = this.rng, a = r.next() * TAU, s = Math.sqrt(r.next()), u = Math.sin(a) * s * q.w, v = q.l > q.w ? r.in(-1, 1) * q.l : Math.cos(a) * s * q.w, x = u * Math.cos(q.rot) + v * Math.sin(q.rot), z = -u * Math.sin(q.rot) + v * Math.cos(q.rot); this.one(q.p, q.x + x, q.z + z, q.r, q.swirlAt ? q : null, x, z); }
    }
    this.drawGather(dt); this.guard(dt);
    if (this.aiming) { const { d, f } = this.cutLine(this.aiming), H = this.aiming.half, c = this.aiming.c; this.seam(this.aiming, d, f, 0, H * 2.7 * (0.35 + 0.65 * c), 0.05 + 0.03 * c, 0.7 + 0.3 * c, 0, this.time); for (let i = 0; i < 8 * this.tier.orbit; i++) { const q = (this.time * 0.9 + i * 0.618) % 1, s = i % 2 ? 1 : -1, u = s * H * 1.3 * (1 - q) * (0.35 + 0.65 * c); this.live('spark', 1, 'cut', this.aiming.at.x + d.x * u, this.aiming.at.y + d.y * u, this.aiming.at.z + d.z * u, 0.05, 0.95, q, 0, 1, d.x * -s * 6, d.y * -s * 6, d.z * -s * 6, 3); } }
    this.stepLamps(dt); this.stepBents(dt); this.stepFeel(wall); this.layers.veil.visible = this.feel.drain > 0; this.layers.veil.material.uniforms.uK.value = this.feel.drain * (this.opts.flash ? 0.52 : 0.3); this.layers.flush(this.time); this.ms = performance.now() - t0;
  }
          one(p      , x        , z        , R        , around                                 , ox        , oz        )       { // 흔적의 입자 하나
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * Math.pow(R / 3, 0.45), h = p.heat || [0.8, 0.5], v = p.v ? r.in(p.v[0], p.v[1]) * 4 : 0, a = r.next() * TAU, vy = p.lift ? p.lift * r.in(1.6, 3.4) : 0.1, y = this.floor + 0.08;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + life), x, y, z, 0, Math.sin(a) * v, vy, Math.cos(a) * v, life, size, 1, p.g ?? -10, 0.4, ROW[p.row], h[0], h[1], 0, r.next(), 0, 0); return; }
    const at = this.layers.sprites.spawn(this.time + life), art = ART[p.art       ] + 16 * (p.frame ?? Math.floor(r.next() * 4)), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, sw = around && p.swirl ? p.swirl : 0;
    this.sprite(at, sw ? around .x : x, y, sw ? around .z : z, 0, sw ? v * 0.3 : Math.sin(a) * v, p.flat ? 0 : vy, sw ? 0 : Math.cos(a) * v, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art, ROW[p.row], sw, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, sw ? Math.hypot(ox, oz) : 0, sw ? Math.atan2(ox, oz) : 0);
  }
          stepLamps(dt        )       { // 가장 센 몇 개만 세상을 비춘다. 0번은 게임의 지팡이 빛 자리라 건드리지 않는다
    for (let i = this.lamps.length - 1; i >= 0; i--) { const l = this.lamps[i] ; l.t += dt; if (l.t >= l.life) { this.lamps.splice(i, 1); continue; } l.v = l.t < l.peak ? smooth(0, l.peak, l.t) : Math.pow(1 - (l.t - l.peak) / (l.life - l.peak), 1.7); }
    const all = this.lamps.concat(this.liveLamps).sort((a, b) => b.power * b.v - a.power * a.v), V = this.u.uL .value, C = this.u.uLc .value; for (let i = 1; i < 4; i++) { const l = i <= this.tier.lights ? all[i - 1] : undefined; if (!l) { C[i].set(0, 0, 0); continue; } V[i].set(l.x, l.y, l.z, l.range); const k = l.power * l.v; C[i].set(l.c[0] * k, l.c[1] * k, l.c[2] * k); }
  }
          stepBents(dt        )       { for (let i = this.bents.length - 1; i >= 0; i--) { const b = this.bents[i] ; b.t += dt; if (b.t > b.life) this.bents.splice(i, 1); } this.grassB.fill(0); this.bents.forEach((b, i) => { const k = smooth(0, 0.14, b.t), back = 1 - smooth(b.life * 0.55, b.life, b.t); this.grassA.set([b.x0, b.z0, b.x1, b.z1], i * 4); this.grassB.set([b.r, b.flat * k * back, b.char * k * back, b.wet * k * back], i * 4); }); this.pressed.forEach((q, j) => { const i = BENT - 1 - j; if (this.bents.length > i) return; this.grassA.set([q[0] , q[1] , q[0] , q[1] ], i * 4); this.grassB.set([q[2] , q[3] , 0, 0], i * 4); }); }
          stepFeel(dt        )       {
    const f = this.feel; f.hold = Math.max(0, f.hold - dt); if (f.hold <= 0) { this.quake = Math.max(0, this.quake - dt / 0.25); this.kick = Math.max(0, this.kick - dt); } f.shake = this.opts.shake ? this.quake * this.quake : 0; f.fov = this.opts.shake ? 4 * Math.pow(this.kick / 0.4, 2) : 0;
    const to = this.drainTo; f.drain += (to - f.drain) * (1 - Math.exp(-dt * (to > f.drain ? 16 : 4.5))); if (f.drain < 0.003) f.drain = 0;
  }
  /* 화면 흔들림: 화면 높이의 몫(가로, 세로). 흔들림을 껐으면 0 */
  shakeAt(t        )                   { const k = this.feel.shake * 0.014; return [k * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1) * 0.4), k * (Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 131) * 0.4)]; }
  /* 지금 화면에 있는 입자의 어림수 */
  counts()                                                                   { const n = (l                                                             )         => { let k = 0; if (l.mesh.visible) for (let i = 0; i < l.geo.instanceCount; i++) { const a = this.time - l.data[i * l.stride + 3] ; if (a >= 0 && a < l.data[i * l.stride + 7] ) k++; } return k; }; return { sprites: n(this.layers.sprites), cubes: n(this.layers.cubes), marks: n(this.layers.marks), calls: this.layers.drawn }; }
}

/* 스스로 줄이기: 진짜 프레임 시간을 받아 단계를 내리고 올린다. 느린 프레임이 1.2초 이어지면 한 단계 내리고, 6초 동안 넉넉하면 올린다 */
class Governor {
  slow = 0; ok = 0; avg = 16; budget        ; low        ; high        ;
  constructor(budget        , low = 0, high = 3) { this.budget = budget; this.low = low; this.high = high; }
  step(ms        , tier        )         { if (ms > 250) return tier; this.avg += (ms - this.avg) * 0.08; const s = ms / 1000; if (this.avg > this.budget * 1.12) { this.slow += s; this.ok = 0; } else if (this.avg < this.budget * 0.8) { this.ok += s; this.slow = 0; } else this.slow = this.ok = 0; if (this.slow > 1.2) { this.slow = 0; return Math.max(this.low, tier - 1); } if (this.ok > 6) { this.ok = 0; return Math.min(this.high, tier + 1); } return tier; }
}

/* ---- engine/index.ts ---- */
/* 밖에서 쓰는 이름들 */

root.SpellVfx = { SpellFx, Governor, ELEMENTS, PROP_KEYS, FORM_KEYS, RAMPS, ROW_KEYS, ROW, ART, MARK, TIERS, CLEAVE_CUES, cuesOf, FORMS, paintAtlas, Rng };
})(typeof globalThis !== 'undefined' ? globalThis : this);
