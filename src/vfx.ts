/* 마법 그림의 엔진. 다섯 단계를 부르는 말이 곧 게임의 부르는 자리다:
     모으기 gather(매 프레임) → 발사 launch → 날아감 craft(움직이는 동안) → 착탄 impact → 남는 흔적(impact가 함께 남긴다)
   그 밖에 상태 효과 status, 번개 줄 arc, 장판 zone, 빛살 beam, 아무 데나 놓는 puffs가 같은 부품을 쓴다.
   움직임과 피해는 부르는 쪽이 정하고, 여기서는 보이는 것만 만든다. 난수는 이 안의 것만 쓴다 (Math.random을 부르지 않는다).
   무엇을 그리는가는 vfx-rules.ts의 표가, 어떻게 그리는가는 vfx-parts.ts와 shaders/fx-*.glsl이 맡는다. 약속은 docs/SPELL_VFX.md */
import WorkshopRules from '../workshop-rules.js';
import R, { type Art, type Bit, type Element, type Flat, type Flashes, type Linger, type Mote, type Puff, type Rng, type Skin, type Spot, type Tier } from './vfx-rules.ts';
import P, { type Layers, type Uniforms, type Atlas } from './vfx-parts.ts';

const { ART, FORMS, MARK, MOMENTS, NEXT, ROW, STATUS, TAU, TIERS, WAYS, clamp, mix, smooth, recipe } = R, { SHAPE, KEEP, BENT } = P;
const STAIN = (kind: number): boolean => kind !== MARK.ring && kind !== MARK.call && kind !== MARK.pool && kind !== MARK.seam && kind !== MARK.rays; // 바닥에 배는 얼룩인가 (빛과 선은 아니다)
R.learn((WorkshopRules as any).PROPS); // 짙은 것·겹친 것·새로 생긴 속성의 줄을 채운다

export type V3 = { x: number; y: number; z: number };
type RGB = [number, number, number];
/* k: 크기의 배수 (1인칭의 손끝은 작다), aim·r: 겨눈 자리와 반지름 */
export type GatherInfo = { prop: string; form: string; c: number; tip: V3; feet?: V3; dir: V3; aim?: V3 | null; r?: number; k?: number };
export type CraftInfo = { prop: string; form: string; c: number; pos: V3; vel: V3; size: number; grow?: () => number; wait?: () => number; high?: number; half?: number; thick?: number; side?: V3; quiet?: boolean };
export type ImpactInfo = { prop: string; form: string; c: number; at: V3; r: number; dir?: V3; grass?: boolean; size?: number; share?: number };
export type CleaveInfo = { at: V3; n: V3; from: V3; half: number; c: number };
export type Craft = { info: CraftInfo; t: number; seed: number; from: V3; due: number[]; last: V3; stop(): void; done: boolean };
export type Warn = { y?: number; x0: number; z0: number; x1?: number; z1?: number; r: number };
/* 엔진이 놓이는 곳: 땅의 높이, 세상의 빛, 1인칭인가, 파인 땅의 지도를 읽는가 */
export type World = { ground: (x: number, z: number) => number; light: { amb: V3; dir: V3; sun: V3 }; first?: boolean; dug?: boolean; dark?: number };
type Lamp = { x: number; y: number; z: number; range: number; c: RGB; power: number; t: number; life: number; peak: number; v: number };
type Act = { shape: number; x: number; y: number; z: number; r: number; dir: V3; skin: Skin; t: number; wait: number; rise: number; hold: number; fade: number; len: number; seed: number; alpha: number; layers: number; sx: number; sz: number };
type Trail = { p: Linger; x: number; z: number; w: number; l: number; rot: number; t: number; due: number; k: number; r: number; swirlAt: boolean; end: number };
type Bent = { x0: number; z0: number; x1: number; z1: number; r: number; flat: number; char: number; wet: number; t: number; life: number };
type Arc = { a: V3; b: V3; w: number; t: number; life: number; row: string; seed: number; forks: number; jag: number };

const spot: Spot = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wait: 0, size: 1, tx: 0, tz: 0 }, mote: Mote = { x: 0, y: 0, z: 0, size: 1, heat: 1, alpha: 1, roll: 0, stand: false, odd: false };
const LIVE = 2, STUCK = 3, SHARP = 4, HELD = 8, CROWD = 0.5; // 덩이를 놓는 법 (fx-cube.vert.glsl), HELD: 손에 든 것
/* 맞은 바닥에서 튀는 것: 속성과 상관없이 땅이 정한다 */
const DEBRIS: { grass: Puff[]; stone: Puff[] } = {
  grass: [{ at: 'up', art: 'cube', row: 'dirt', n: 11, v: [0.5, 1.2], size: [0.07, 0.2], life: [0.8, 1.4], g: -16, heat: [0.7, 0.4] }, { at: 'up', art: 'leaf', row: 'leaf', n: 6, v: [0.4, 0.9], size: [0.07, 0.13], life: [0.7, 1.2], g: -7, drag: 1.5, heat: [0.6, 0.4] }],
  stone: [{ at: 'up', art: 'cube', row: 'stone', n: 13, v: [0.5, 1.25], size: [0.07, 0.24], life: [0.9, 1.6], g: -17, heat: [0.8, 0.5] }, { at: 'low', art: 'smoke', row: 'dust', n: 4, v: [0.6, 1], size: [0.4, 0.7], grow: 1.7, life: [0.5, 1], drag: 3.5, alpha: 0.4, heat: [0.8, 0.5] }],
};
/* 날씨가 보태는 것: 비에는 뜨거운 것에서 김이, 추위에는 물에서 서리가, 가뭄에는 먼지가 더 인다 */
const AIR: { hiss: Puff; rime: Puff; dust: Puff } = {
  hiss: { at: 'low', art: 'smoke', row: 'steam', n: 10, v: [0.4, 0.9], size: [0.5, 0.9], grow: 1.8, life: [0.6, 1.4], g: 1.1, drag: 3, alpha: 0.42, heat: [0.8, 0.5], wait: [0.08, 0.3] },
  rime: { at: 'mote', art: 'snow', row: 'frost', n: 12, v: [0.2, 0.6], size: [0.08, 0.15], life: [0.8, 1.6], g: -0.6, drag: 1.4, heat: [1, 0.7], lift: 0.5 },
  dust: { at: 'low', art: 'smoke', row: 'dust', n: 8, v: [0.7, 1.2], size: [0.5, 0.9], grow: 1.9, life: [0.6, 1.3], drag: 3.6, alpha: 0.42, heat: [0.85, 0.5] },
};
const CUT_SKIN: Skin = { row: 'cut', row2: 'cut', two: 0, cut: 0.1, streak: 1, crust: 0, soft: 0.3, flow: 0.6, heat: 1.1 };
const frac = (x: number): number => x - Math.floor(x);
const page = (art: string, u: number): number => Math.floor(u * (art === 'bubble' ? 3 : 4)); // 그림의 장. 거품의 넷째 장은 터진 조각이라 끝에만 쓴다
const flat = (v: V3): [number, number] => (v.y < 0 ? [-v.x, -v.z] : [v.x, v.z]); // 넓은 면의 옆 방향: 셰이더가 y를 양수로 되살린다

export class SpellFx {
  group: any; u: Uniforms; layers: Layers; atlas: Atlas; rng: Rng; time = 0; tier: Tier; tierAt = 3; want = 3; cap = 3; gov: any = new R.Governor(33.3); // want: 사람이 고른 단계, cap: 느려서 스스로 내린 단계
 
  opts = { shake: true, flash: true, freeze: true }; // 사람이 끌 수 있는 것
  /* 부르는 쪽이 읽어 쓰는 느낌: hold 멈춤(초), shake 0~1, fov 더할 화각, drain 세상의 색이 빠진 정도 */
  feel = { hold: 0, shake: 0, fov: 0, drain: 0 };
  /* 날씨와 낮밤. wind m/s, wet·cold·dry·dark 0~1 (모드가 매 프레임 적는다) */
  air = { wind: [0, 0] as [number, number], wet: 0, cold: 0, dry: 0, dark: 0 };
  /* 땅의 높이. 자리마다 묻는다. dug: 파인 땅의 지도를 셰이더가 읽는 중이라 자국은 지도에서 높이를 얻는다 */
  ground: (x: number, z: number) => number = () => 0; dug = false; first = false; // first: 1인칭
  lamps: Lamp[] = []; liveLamps: Lamp[] = []; crafts: Craft[] = []; acts: Act[] = []; trails: Trail[] = []; bents: Bent[] = []; arcs: Arc[] = []; later: { t: number; f: () => void }[] = [];
  /* 풀이 눕고 타는 자리 (풀 셰이더가 읽는다): a = 시작 xz·끝 xz, b = 반지름·누움·그을음·젖음 */
  flashes: Flashes = new R.Flashes(); hits: number[] = []; floor = 0; ms = 0; stats = { impacts: 0, flashes: 0, softened: 0, over: 0 };
  covers: { x: number; z: number; r: number; t: number }[] = []; keepK: number[] = new Array(KEEP).fill(0); // covers: 방금 터진 자리, keepK: 적의 예고마다 테두리의 짙음
  flashed = false; // 마지막 착탄이 번쩍여도 됐는가. 게임이 진짜 빛을 켤 때 읽는다
  full = false; gathering: GatherInfo | null = null; gatherT = 0; aiming: CleaveInfo | null = null; drainTo = 0; kick = 0; quake = 0; held = -9; room = 1; // room: 입자 예산이 얼마나 남았나 (1 넉넉, 0에 가까우면 새로 태어나는 것을 줄인다)
  private rough = false; private pressed: number[][] = []; private due: Record<string, number> = {}; private hand = 0;

  constructor(o: { seed?: number; tier?: number; cell?: number; atlas?: Atlas } = {}) {
    this.rng = new R.Rng(o.seed ?? 40417); const at = o.tier ?? 3, top = TIERS[Math.max(2, at)]; this.tier = TIERS[at]; this.tierAt = this.want = at;
    this.atlas = o.atlas || new P.Atlas(o.cell ?? 128); this.u = P.makeUniforms(this.atlas); this.layers = new P.Layers(this.u, { sprites: top.sprites, cubes: top.cubes, marks: top.marks, fine: at < 3 ? 6 : 10 });
    this.group = new THREE.Group(); this.group.add(...this.layers.all.map(l => l.mesh), this.layers.veil); this.group.matrixAutoUpdate = false;
  }
  setTier(i: number): void { i = clamp(Math.round(i), 0, 3); if (i !== this.want) { this.want = i; this.cap = 3; this.gov = new R.Governor(33.3); } this.tierAt = Math.min(this.want, this.cap); this.tier = TIERS[this.tierAt]; }
  /* 화면을 그릴 때마다 앞 화면과의 사이(ms)를 알린다. 마법이 떠 있는 동안 느리면 사람이 고른 단계(want) 밑으로 스스로 내린다 */
  pace(ms: number): void { if (!this.busy) return; const was = this.cap; this.gov.high = this.want; this.cap = this.gov.step(ms, Math.min(was, this.want)); if (this.cap !== was) this.setTier(this.want); }
  /* 세상의 빛. 화면 색에 곱하는 값이다 */
  setLight(amb: V3, sunDir: V3, sun: V3): void { this.u.uAmb.value.copy(amb); this.u.uSun.value.copy(sunDir).normalize(); this.u.uSunC.value.copy(sun); }
  /* 모드가 바뀔 때 한 번: 땅과 빛을 그 모드의 것으로 */
  world(w: World): void { this.ground = w.ground; this.dug = !!w.dug; this.u.uDugAt.value.z = 0; this.setLight(w.light.amb, w.light.dir, w.light.sun); this.hero(0, -99, 0, w.first ? 0 : 0.55); Object.assign(this.air, { wet: 0, cold: 0, dry: 0, dark: w.dark || 0 }); this.air.wind = [0, 0]; for (const c of this.u.uLc.value) c.set(0, 0, 0); /* 앞 자리의 지팡이 빛이 따라오지 않게 */ }
  /* 가리지 않을 주인공. r이 0이면 1인칭이다 */
  hero(x: number, y: number, z: number, r = 0.55): void { this.u.uHero.value.set(x, y, z, r); this.first = r < 0.01; }
  /* 적의 예고가 놓인 자리 (줄이면 두 끝을 준다. 많으면 부르는 쪽이 가까운 것부터 준다). 그 위에 온 바닥 그림과 연기는 비켜 준다. 다음에 다시 부를 때까지 이어진다 */
  warnings(list: Warn[]): void {
    const { uKeep, uKeepR, uKeepHeight, uKeepOn } = this.u;
    for (let i = 0; i < KEEP; i++) {
      const q = list[i];
      uKeepR.value[i] = q ? q.r : 0;
      uKeepHeight.value[i] = q ? q.y ?? (this.dug ? 0 : this.ground(q.x0, q.z0)) : 0;
      if (q) uKeep.value[i].set(q.x0, q.z0, q.x1 ?? q.x0, q.z1 ?? q.z0);
      else this.keepK[i] = 0;
    }
    uKeepOn.value.set(Math.min(KEEP, list.length), uKeepHeight.value[0]);
  }
  reset(): void { for (const l of this.layers.all) l.reset(); for (const l of [this.lamps, this.crafts, this.acts, this.trails, this.bents, this.arcs, this.later, this.hits, this.covers, this.pressed, this.liveLamps]) l.length = 0; this.layers.veil.visible = false; this.u.uBentOn.value = 0; this.flashes.at.length = 0; (globalThis as any).SurimaSheets?.reset(); this.keepK.fill(0); this.feel = { hold: 0, shake: 0, fov: 0, drain: 0 }; this.kick = this.quake = this.drainTo = 0; this.held = -9; this.gathering = this.aiming = null; this.due = {}; this.warnings([]); }
  get busy(): boolean { return this.crafts.length + this.acts.length + this.trails.length + this.later.length + this.lamps.length + this.arcs.length > 0 || !!this.gathering || !!this.aiming || this.feel.drain > 0 || this.layers.all.some(l => l.quiet > this.time || l.was > 0 || l.now > 0); }

  /* ============================================================ 입자 하나를 적는 자리 ============================================================ */
  private sprite(at: number, x: number, y: number, z: number, wait: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, g: number, drag: number, art: number, row: number, swirl: number, stretch: number, h0: number, h1: number, roll: number, alpha: number, mode: number, radius: number, angle: number, floor: number): void {
    const d = this.layers.sprites.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = grow; d[at + 10] = g; d[at + 11] = drag;
    d[at + 12] = art; d[at + 13] = row; d[at + 14] = swirl; d[at + 15] = stretch; d[at + 16] = h0; d[at + 17] = h1; d[at + 18] = roll; d[at + 19] = alpha; d[at + 20] = mode + this.hand; d[at + 21] = radius; d[at + 22] = angle; d[at + 23] = floor;
  }
  private cube(at: number, x: number, y: number, z: number, wait: number, vx: number, vy: number, vz: number, life: number, size: number, tall: number, g: number, drag: number, row: number, h0: number, h1: number, mode: number, seed: number, tx: number, tz: number, floor: number): void {
    const d = this.layers.cubes.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = tall; d[at + 10] = g; d[at + 11] = drag; d[at + 12] = row; d[at + 13] = h0; d[at + 14] = h1; d[at + 15] = mode + this.hand; d[at + 16] = seed; d[at + 17] = tx; d[at + 18] = tz; d[at + 19] = floor;
  }
  /* 이번 프레임만 보이는 그림: 나이를 고정해 적는다 (0.1초. 자라는 덩굴과 쇳가루는 다 자란 0.6초) */
  private live(art: Art, frame: number, row: string, x: number, y: number, z: number, size: number, heat: number, alpha: number, roll: number, mode = 0, vx = 0, vy = 0, vz = 0, stretch = 0): number {
    if (alpha < 0.01 || size < 0.002) return -1; const at = this.layers.sprites.flash(); if (at < 0) return -1; const old = art === 'vine' || art === 'filing' ? 0.6 : 0.1; if (art === 'wave') heat *= 0.68; this.sprite(at, x - vx * old, y - vy * old, z - vz * old, -old, vx, vy, vz, old * 8, size, 1, 0, 0, ART[art] + NEXT * frame, ROW[row], 0, stretch, heat, heat, roll, alpha, mode, 0, 0, art === 'vine' || mode === 2 ? y : this.floor); return at;
  }
  private liveCube(row: string, x: number, y: number, z: number, size: number, heat: number, seed: number, tall = 1, mode = LIVE, tx = 0, tz = 0): void { const at = this.layers.cubes.flash(); if (at >= 0) this.cube(at, x, y, z, 0, 0, 0, 0, 1, size, tall, 0, 0, ROW[row], heat, heat, mode, seed, tx, tz, this.floor); }
  private body(shape: number, x: number, y: number, z: number, r: number, dir: V3, k: Skin, seed: number, alpha: number, grow: number, wipe: number, len: number, layer: number, side = 0): void {
    const l = this.layers.bodies[shape], at = l.flash(); if (at < 0) return; const d = l.data;
    d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = r; d[at + 4] = dir.x; d[at + 5] = dir.y; d[at + 6] = dir.z; d[at + 7] = shape === SHAPE.panel && this.dug && y === 0 ? 1 : 0; d[at + 8] = ROW[k.row]; d[at + 9] = ROW[k.row2]; d[at + 10] = seed; d[at + 11] = this.hand ? -alpha : alpha; d[at + 12] = k.cut; d[at + 13] = k.streak; d[at + 14] = k.crust; d[at + 15] = k.soft;
    d[at + 16] = grow; d[at + 17] = wipe; d[at + 18] = len; d[at + 19] = k.heat; d[at + 20] = k.two; d[at + 21] = k.flow; d[at + 22] = layer; d[at + 23] = side;
  }
  /* 자국의 높이: 파인 땅의 지도를 셰이더가 더해 주면 바닥(0)을, 아니면 그 자리의 높이를 적는다 */
  private lie(x: number, z: number): number { return this.dug ? 0 : this.ground(x, z); }
  private mark(kind: number, row: string, x: number, z: number, w: number, l: number, rot: number, life: number, alpha = 1, wait = 0): number {
    const m = this.layers.marks, d = m.data; if (STAIN(kind)) alpha *= this.stained(kind, x, z, l); const at = m.spawn(this.time + wait + life); d[at] = x; d[at + 1] = this.lie(x, z) + 0.045 + (m.born % 7) * 0.002; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = w; d[at + 5] = l; d[at + 6] = rot; d[at + 7] = life; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = this.rng.next(); d[at + 11] = alpha; return at;
  }
  /* 같은 얼룩이 이미 있는 자리에 또 놓으면 옅게 놓는다. 여러 발을 맞은 바닥이 새까매지지 않는다 */
  private stained(kind: number, x: number, z: number, l: number): number {
    const m = this.layers.marks, d = m.data, S = m.stride; let k = 1; for (let i = m.live; i < m.top; i++) {
      const o = i * S; if (d[o + 8] !== kind || d[o + 3] + d[o + 7] < this.time + 0.5) continue; const dx = x - d[o], dz = z - d[o + 2], w = d[o + 4], sn = Math.sin(d[o + 6]), cs = Math.cos(d[o + 6]), far = Math.hypot(dx * cs - dz * sn, Math.max(0, Math.abs(dx * sn + dz * cs) - Math.max(0, d[o + 5] - w))) / Math.max(w, l * 0.6); if (far < 1) k *= 0.42 + 0.58 * far;
    } return Math.max(0.16, k);
  }
  private liveMark(kind: number, row: string, x: number, z: number, r: number, l: number, rot: number, t: number, alpha: number, seed: number): void { const m = this.layers.marks, at = m.flash(); if (at < 0) return; const d = m.data; d[at] = x; d[at + 1] = this.lie(x, z) + 0.07; d[at + 2] = z; d[at + 3] = this.time - t; d[at + 4] = r; d[at + 5] = l; d[at + 6] = rot; d[at + 7] = 1.0001; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = seed; d[at + 11] = alpha; }
  lamp(p: V3, dy: number, range: number, c: RGB, power: number, life: number, peak: number): void { if (power > 0) this.lamps.push({ x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.5), t: 0, life, peak, v: 0 }); }
  private lampLive(p: V3, dy: number, range: number, c: RGB, power: number): void { if (power > 0) this.liveLamps.push({ x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.6), t: 0, life: 1, peak: 0, v: 1 }); }
  /* 여기서부터 놓을 것들의 바닥 높이를 정한다. 둘레가 울퉁불퉁하면 입자마다 떨어질 자리의 높이를 따로 묻는다 */
  private stand(x: number, z: number, r: number): number { const g = this.ground, f = this.floor = g(x, z); this.rough = [[r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => Math.abs(g(x + a, z + b) - f) > 0.05); return f; }

  /* 속성의 줄 하나를 형태의 자리에 놓는다. 속성 × 형태가 모두 이 함수 하나에서 나온다 */
  private puff(p: Puff, form: string, x: number, y: number, z: number, big: number, way: Flat, k: number, whole = false): void {
    const r = this.rng, F = FORMS[form] || FORMS.bolt, T = this.tier, many = whole || p.sure ? p.n : p.n * F.count[p.at] * k * (p.art === 'smoke' ? T.smoke : T.count) * this.room, n = Math.floor(many) + (r.next() < many % 1 ? 1 : 0), fat = Math.pow((form === 'wall' ? Math.min(big, 3) : big) / 3, 0.72), cube = p.art === 'cube';
    for (let i = 0; i < n; i++) {
      F.place(p.at, r, big, way, spot); if (p.sure && !cube) { spot.x = spot.z = 0; spot.wait = 0; }
      const v = p.v ? r.in(p.v[0], p.v[1]) : 1, size = Math.min(r.in(p.size[0], p.size[1]) * fat * spot.size, p.sure && p.art === 'ring' ? big * 1.12 : 99) /* 크게 하나 서는 고리는 판정의 폭을 넘지 않는다 */, life = r.in(p.life[0], p.life[1]), wait = spot.wait + (p.wait ? r.in(p.wait[0], p.wait[1]) : 0), h = p.heat || [0.8, 0.5]; let vx = spot.vx * v, vz = spot.vz * v, vy = spot.vy * v + (p.lift ? p.lift * r.in(3.2, 6.5) : 0), px = x + spot.x, pz = z + spot.z;
      if (p.pull) { const l = Math.hypot(spot.vx, spot.vz) || 1, far = big * r.in(0.75, 1.15), line = form === 'blade' || form === 'wall' ? 1 : 0; /* 칼날과 벽은 한 점이 아니라 제 폭의 줄로 모인다 */ px = x + spot.x * line + spot.vx / l * far; pz = z + spot.z * line + spot.vz / l * far; vx = -spot.vx / l * far / life * 0.96; vz = -spot.vz / l * far / life * 0.96; vy = Math.abs(vy) * 0.2; }
      const floor = this.rough ? this.ground(px + vx * Math.min(0.35, life * 0.5), pz + vz * Math.min(0.35, life * 0.5)) : this.floor, py = spot.y < -8 ? floor + 0.12 : Math.max(floor + 0.05, y + spot.y);
      if (cube) {
        const at = this.layers.cubes.spawn(this.time + wait + life), sharp = p.pointed ? SHARP : 0;
        if (p.tall) this.cube(at, px, floor, pz, wait, 0, 0, 0, life, size, p.tall * r.in(0.8, 1.35), 0, 0, ROW[p.row], h[0], h[1], 1 + sharp, r.next(), spot.tx + r.in(-0.16, 0.16), spot.tz + r.in(-0.16, 0.16), this.rough ? this.ground(px, pz) : floor);
        else this.cube(at, px, py, pz, wait, vx, vy, vz, life, size, p.pointed ? 1.8 : 1, p.g ?? -14, p.drag ?? 0.3, ROW[p.row], h[0], h[1], sharp, r.next(), 0, 0, floor);
        continue;
      }
      const art = ART[p.art as Art] + NEXT * (p.frame ?? page(p.art, r.next())), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, at = this.layers.sprites.spawn(this.time + wait + life), alpha = p.alpha ?? 1, fy = p.flat ? floor : p.upright && p.at === 'root' ? floor + 0.02 : py;
      if (p.swirl && !p.pull) this.sprite(at, x, fy, z, wait, Math.hypot(vx, vz) * 0.45, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art, ROW[p.row], p.swirl * r.in(0.75, 1.2), p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, Math.hypot(spot.x, spot.z), Math.atan2(spot.x, spot.z), floor);
      else this.sprite(at, px, fy, pz, wait, vx, p.flat ? 0 : vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, 0, 0, floor);
    }
  }
  /* 아무 데나 놓는 부품: 전용 마법과 날씨가 쓴다. k는 개수의 몫 */
  puffs(list: Puff[], at: V3, r: number, k = 1, form = 'bolt', dir?: V3): void { const l = dir ? Math.hypot(dir.x, dir.z) || 1 : 1; this.stand(at.x, at.z, r); for (const p of list) this.puff(p, form, at.x, Math.max(this.floor + 0.1, at.y), at.z, r, { x: dir ? dir.x / l : 0, z: dir ? dir.z / l : 1 }, k); }
  /* 순간 하나 (MOMENTS). r: 반지름 (줄이면 길이의 반), dir: 바라보는 쪽 (줄이면 그 옆), k: 개수의 몫 */
  play(name: string, at: V3, r: number, o: { dir?: V3; k?: number } = {}): void {
    (globalThis as any).SurimaSheets?.play(this, name, at, r);
    const M = MOMENTS[name]; if (!M) return; const form = M.form || 'bolt', line = form === 'wall', k = o.k ?? 1, l = o.dir ? Math.hypot(o.dir.x, o.dir.z) || 1 : 1, dx = o.dir ? o.dir.x / l : 0, dz = o.dir ? o.dir.z / l : 1; this.puffs(M.puffs || [], at, r, k, form, o.dir);
    if (at.y > this.floor + 1.6) return; const w = line ? 0.8 : r * 1.05; this.covers.push({ x: at.x, z: at.z, r: r * 1.1, t: 0.9 });
    if (M.ring) this.mark(MARK.ring, M.ring[0], at.x, at.z, r * M.ring[1], r * M.ring[1], 0, M.ring[2], 0.85); if (M.stain) this.mark(MARK[M.stain[0]], M.stain[1], at.x, at.z, r * M.stain[2], r * M.stain[3], line ? Math.atan2(dx, dz) + Math.PI / 2 : this.rng.next() * TAU, M.stain[4]);
    if (M.grass) { const e = line ? Math.max(0, r - w) : 0; this.bend(at.x - dz * e, at.z + dx * e, at.x + dz * e, at.z - dx * e, w, M.grass, 5); }
  }
  /* 이어지는 순간: 매 프레임 부른다. key: 같은 이름을 여러 자리에서 부를 때의 이름표, k: 세기 */
  emit(name: string, key: string | number, at: { x: number; z: number }, r: number, dt: number, k = 1): void {
    const M = MOMENTS[name], q = this.rng; if (!M || !M.on || k <= 0) return; this.floor = this.ground(at.x, at.z); this.rough = true;
    M.on.forEach((p, i) => {
      const id = '~' + name + key + ':' + i; let due = Math.min(6, (this.due[id] ?? q.next()) + dt * p.rate * k * this.room * (p.art === 'smoke' ? this.tier.smoke : this.tier.count));
      while (due > 1) { due -= 1; const a = q.next() * TAU, s = Math.sqrt(q.next()) * r; this.one(p, at.x + Math.sin(a) * s, at.z + Math.cos(a) * s, 3, null, 0, 0); } this.due[id] = due;
    });
  }
  /* 적의 몸에 맞은 표시: 속성의 대표 조각만 조금 튄다 */
  react(prop: string, at: V3, r: number, k = 1): void { const E = recipe(prop); this.puffs(E.sign.map(i => E.hit[i]), at, r, 0.34 * k); }
  /* 자국 하나: 종류와 색띠의 이름으로 부른다 */
  stamp(kind: keyof typeof MARK, row: string, x: number, z: number, w: number, l = w, rot = 0, life = 6, alpha = 1): void { this.mark(MARK[kind], row, x, z, w, l, rot, life, alpha); }

  /* ============================================================ 1. 모으기: 부르는 쪽이 매 프레임 알려 주고, 끝나면 null을 준다 ============================================================
     속성은 조각이 움직이는 길(WAYS)을, 형태는 그 길을 펴는 자리(줄·나선·발밑)를 정한다 */
  gather(g: GatherInfo | null): void { if (g && !this.gathering) { this.gatherT = 0; this.full = false; } this.gathering = g; }
  private drawGather(dt: number): void {
    const g = this.gathering; if (!g) return; const E = recipe(g.prop), G = E.gather, T = this.time, c = g.c, tip = g.tip, t = this.gatherT += dt, k = g.k ?? 1, F = FORMS[g.form] || FORMS.bolt, [line, tall, wide] = F.gather, two = E.dense ? 1.35 : 1, n = Math.round((G.way === 'shine' || G.way === 'pulse' ? 16 : 24) * Math.max(0.6, this.tier.orbit) * two * (0.5 + 0.5 * c)), inn = smooth(0, 0.15, t); this.floor = this.first ? -99 : this.ground(tip.x, tip.z);
    if (this.first) this.hand = HELD;
    if (c >= 0.999 && !this.full) { this.full = true; const at = this.layers.sprites.spawn(T + 0.35); this.sprite(at, tip.x, tip.y, tip.z, 0, 0, 0, 0, 0.35, 0.13 * k, 2.8, 0, 0, ART.ring, ROW[E.skin.row], 0, 0, 0.95, 0.5, 0, 0.7, 0, 0, 0, this.floor); }
    const dl = Math.hypot(g.dir.x, g.dir.z) || 1, fx = g.dir.x / dl, fz = g.dir.z / dl, sx = fz, sz = -fx, way = WAYS[G.way], mirror = g.form === 'whirl';
    for (let i = 0; i < n; i++) {
      mote.stand = false; way(i, n, T, c, mote); const odd = E.over ? i % 2 === 1 : i % 3 === 2, art = odd ? G.art2 : G.art, row = odd ? G.row2 : G.row, u = frac(i * 0.618), v = u * 2 - 1; if (mote.alpha <= 0) continue;
      let ax = mote.x * wide, ay = mote.y * wide, az = mote.z * wide; // 형태마다 길을 편다: 탄은 뭉치고, 칼날과 벽은 줄로 늘어서고, 회오리는 위로 감기고, 솟음은 발밑에서 오른다
      if (line) { const L = (0.16 + 0.5 * c) * line; ax += v * L; az += g.form === 'blade' ? (1 - v * v) * 0.16 + 0.1 : 0; ay += g.form === 'blade' ? v * 0.08 : (g.form === 'wall' ? -0.05 + 0.3 * c * frac(i * 0.37) : 0); }
      if (mirror) { const h = u * 0.62 * (0.4 + 0.6 * c), q = 0.6 + 1.1 * u; ax *= q; az *= q; ay = ay * 0.4 + h - 0.12; }
      let x = tip.x + (sx * ax + fx * az) * k, y = tip.y + ay * k, z = tip.z + (sz * ax + fz * az) * k;
      if (g.form === 'erupt' && g.feet && !this.first) { const f = frac(T * 0.8 + u), a = i * 2.399 + T * 2; if (i % 2) { x = mix(g.feet.x + Math.sin(a) * 0.62, tip.x, f * f); z = mix(g.feet.z + Math.cos(a) * 0.62, tip.z, f * f); y = mix(this.floor + 0.1, tip.y, f); } } else if (tall > 1.2) y += 0.04 * k;
      const s = (0.026 + 0.026 * c) * inn * mote.size * k * (art === 'cube' ? 2 : art === 'spark' ? 1.5 : art === 'ring' ? 4 : art === 'leaf' || art === 'petal' ? 2.6 : art === 'flame' ? 3.4 : art === 'smoke' ? 3 : art === 'vine' ? 3.4 : art === 'wave' ? 2.2 : art === 'bolt' ? 4.4 : art === 'star' ? 2.8 : art === 'crystal' ? 3.2 : 2.4);
      if (art === 'cube') this.liveCube(row, x, y, z, s, row === E.skin.row && E.skin.crust ? mote.heat : 0.7, frac(i * 0.37), 1, LIVE);
      else this.live(art, art === 'ring' ? 2 : art === 'wave' ? 3 : art === 'star' ? 0 : art === 'bubble' ? i % 3 : i % 4, row, x, y, z, s, mote.heat, 0.94 * mote.alpha * (art === 'smoke' ? 0.72 : 1), mote.roll, mote.stand && art === 'flame' ? 4 : 0);
    }
    /* 고리에 맺힌 덩이: 형태마다 작은 제 모습을 하고 있다. 짙은 것은 심이 하나 더 있다 */
    const s = (0.045 + 0.12 * c) * inn * k, seed = 0.31, K = { ...E.skin, heat: E.skin.heat * (0.85 + 0.15 * c) }, solid = E.fly.solid;
    if (g.form === 'blade') this.body(SHAPE.blade, tip.x + fx * 0.1 * k, tip.y, tip.z + fz * 0.1 * k, (0.12 + 0.42 * c * inn) * k, { x: fx, y: 0, z: fz }, { ...K, cut: K.cut * 0.7 }, seed, 0.95, 1, 0, 1, 0);
    else if (g.form === 'whirl') this.body(SHAPE.funnel, tip.x, tip.y - 0.14 * k, tip.z, (0.12 + 0.24 * c) * inn * k, g.dir, { ...K, cut: K.cut * 0.7 }, seed, 0.95, 1, 0, (0.35 + 0.4 * c) * k, 0);
    else if (g.form === 'wall') this.body(SHAPE.panel, tip.x + fx * 0.06 * k, tip.y - 0.12 * k, tip.z + fz * 0.06 * k, (0.12 + 0.46 * c) * inn * k, { x: fx, y: 0, z: fz }, { ...K, cut: K.cut * 0.6 }, seed, 0.9, 1, 0, (0.14 + 0.24 * c) * k, sx, sz);
    if (solid) { const mode = LIVE + (E.fly.pointed ? SHARP : 0); this.liveCube(solid[0], tip.x, tip.y, tip.z, s * 1.25, 0.72, 0.21, E.fly.pointed ? 1.6 : 1, mode); for (let i = 0; i < 4; i++) this.liveCube(solid[1], tip.x + Math.sin(i * 1.7 + T * 1.8) * s * 0.75, tip.y + Math.sin(i * 2.3 + T) * s * 0.7, tip.z + Math.cos(i * 1.7 + T * 1.8) * s * 0.75, s * 0.7, 0.55, i * 0.23 + 0.1, 1, mode); }
    else if (g.form === 'bolt' || g.form === 'erupt') { this.body(SHAPE.orb, tip.x, tip.y, tip.z, s, g.dir, { ...K, cut: K.cut * 0.45 }, seed, 1, 1, 0, 1, 0); if (E.dense) this.body(SHAPE.orb, tip.x, tip.y, tip.z, s * 0.6, g.dir, { ...K, cut: 0, heat: K.heat * 1.4 }, seed + 0.3, 1, 1, 0, 1, 1); }
    if (E.glow > 0.05) this.live('glow', 0, E.skin.row, tip.x, tip.y, tip.z, (0.22 + 0.5 * c) * k * (1 + (c >= 0.999 ? 0.08 * Math.sin(T * 9) : 0)), 0.62, E.glow * (0.3 + 0.35 * c) * inn, 0);
    this.hand = 0; if (E.lightK > 0) this.lampLive(tip, 0, 4.5 + 2 * c, E.light, E.lightK * (0.25 + 0.75 * c) * inn);
    if (g.aim && F.up && c > 0.05) { const rr = g.r ?? 2.4, a = 0.55 * smooth(0, 0.25, t); this.floor = this.ground(g.aim.x, g.aim.z); if (g.form !== 'wall') { this.liveMark(MARK.call, E.mark.row, g.aim.x, g.aim.z, rr, rr, 0, 0.001, a, 0.5); this.rim(E, g.aim.x, g.aim.z, rr, a, 0.2); } }
  }
  /* 둥근 자리의 테두리를 속성의 조각이 돈다. 바닥 무늬만으로는 풀에 묻힌다 */
  private rim(E: Element, x: number, z: number, big: number, alpha: number, rise: number): void {
    const T = this.time, N = Math.round(18 * this.tier.orbit), O = E.orbit; for (let i = 0; i < N; i++) { const a = i / N * TAU + T * 0.7, b = O[i % O.length], px = x + Math.sin(a) * big, pz = z + Math.cos(a) * big, y = this.floor + 0.42 + 0.1 * Math.sin(T * 5 + i * 2.1) + rise * frac(i * 0.37); this.bit(b, i, px, y, pz, a, 0.31, b.art === 'smoke' ? 0.45 : 0.7, alpha); }
  }
  /* 도는 조각 하나 (회오리, 부르는 원의 테두리) */
  private bit(b: Bit, i: number, x: number, y: number, z: number, a: number, seed: number, k = 1, alpha = 1): void {
    const s = mix(b.size[0], b.size[1], frac(i * 0.37)) * k, vx = Math.cos(a) * -7, vz = Math.sin(a) * 7;
    if (b.art === 'cube') this.liveCube(b.row, x, y, z, s, b.glowing ? 0.2 + 0.75 * frac(i * 0.53 + this.time * 0.7) : 0.7, frac(i * 0.29 + seed), 1, LIVE + (b.pointed ? SHARP : 0));
    else if (b.art === 'bolt') { if (frac(Math.floor(this.time * 8 + i * 0.37) * 0.382 + i * 0.71) < 0.45) this.live('bolt', i % 4, b.row, x, y, z, s, 0.95, b.alpha * alpha, i * 1.3, 0); }
    else if (b.fast) this.live(b.art, b.frame ?? (b.art === 'bubble' ? i % 3 : i % 4), b.row, x, y, z, s, 0.85, b.alpha * alpha, 0, 1, vx, 1, vz, b.fast);
    else this.live(b.art, b.frame ?? (b.art === 'bubble' ? i % 3 : i % 4), b.row, x, y, z, s, 0.88, b.alpha * alpha, b.stand ? i : (b.roll ? a * b.roll : this.time * 0.4) + i, b.stand ? 4 : 0);
  }

  /* ============================================================ 2. 발사: 손끝에서 떠나는 순간 ============================================================ */
  launch(o: { prop: string; form: string; c: number; tip: V3; dir: V3; k?: number }): void {
    (globalThis as any).SurimaSheets?.launch(this, o);
    const { form, c, tip, dir } = o, E = recipe(o.prop), r = this.rng, S = this.layers.sprites, k = o.k ?? 1; this.gathering = null; this.floor = this.first ? -99 : this.ground(tip.x, tip.z); this.rough = false; if (this.first) this.hand = HELD;
    const ring = (size: number, wait: number, frame: number, row: string, a: number, art: Art = 'ring'): void => { const at = S.spawn(this.time + wait + 0.26); this.sprite(at, tip.x + dir.x * 0.25 * k, tip.y + dir.y * 0.25 * k, tip.z + dir.z * 0.25 * k, wait, dir.x * 5, dir.y * 5, dir.z * 5, 0.26, size * k, 3.2, 0, 6, ART[art] + NEXT * frame, ROW[row], 0, 0, 0.95, 0.35, r.next() * TAU, a, 3, 0, 0, this.floor); };
    const F = FORMS[form] || FORMS.bolt, beats = E.fly.beats; if (!F.up) { const half = E.skin.two > 0.4; ring(0.16 + 0.12 * c, 0, form === 'blade' ? 2 : 1, half ? E.skin.row2 : E.skin.row, 0.9); if (c > 0.6) ring(0.1 + 0.08 * c, 0.05, 0, half ? E.skin.row : E.skin.row2, 0.7); } if (beats) for (let i = 0; i < 3; i++) ring(0.14 + 0.06 * c, i * 0.07, 3, beats, 0.8, 'wave'); // 형태마다 다른 고리
    for (const p of E.shed) { const n = p.n * (0.2 + 0.32 * c) * (p.art === 'smoke' ? this.tier.smoke * 0.7 : this.tier.count); for (let i = 0; i < n; i++) this.shed(p, tip.x, tip.y, tip.z, (0.07 + 0.06 * c) * k, (0.42 + 0.2 * c) * k, dir.x * r.in(1, 6) + r.in(-1.3, 1.3), dir.y * r.in(1, 6) + r.in(-0.8, 1.4), dir.z * r.in(1, 6) + r.in(-1.3, 1.3), false); }
    if (E.glow > 0.05) { const at = S.spawn(this.time + 0.2); this.sprite(at, tip.x, tip.y, tip.z, 0, dir.x * 2, dir.y * 2, dir.z * 2, 0.2, (0.55 + 0.45 * c) * k, 1.3, 0, 3, ART.glow, ROW[E.skin.row], 0, 0, 0.7, 0.5, 0, E.glow * 0.6 * (this.opts.flash ? 1 : 0.5), 0, 0, 0, this.floor); }
    this.hand = 0; this.lamp(tip, 0, 7, E.light, E.lightK * (1 + 1.2 * c), 0.26, 0.03);
  }
  /* 몸에서 떨어져 나오는 것 하나 */
  private shed(p: Puff, x: number, y: number, z: number, spread: number, fat: number, vx: number, vy: number, vz: number, swirl: boolean, cx = 0, cz = 0): void {
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * fat, h = p.heat || [0.8, 0.5], wait = p.wait ? r.in(p.wait[0], p.wait[1]) : 0, a = r.next() * TAU, b = r.in(-1, 1), q = Math.sqrt(1 - b * b) * spread, v = p.v ? r.in(p.v[0], p.v[1]) * 2.2 : 0.3, floor = this.floor; x += Math.sin(a) * q; y = Math.max(floor + 0.06, y + b * spread); z += Math.cos(a) * q; vx += Math.sin(a) * v; vy += b * v; vz += Math.cos(a) * v;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + wait + life), x, y, z, wait, vx, vy, vz, life, size, 1, p.g ?? -10, p.drag ?? 0.4, ROW[p.row], h[0], h[1], p.pointed ? SHARP : 0, r.next(), 0, 0, floor); return; }
    const at = this.layers.sprites.spawn(this.time + wait + life), art = ART[p.art as Art] + NEXT * (p.frame ?? page(p.art, r.next())), mode = p.stretch ? 1 : p.upright ? 4 : 0;
    if (swirl && p.swirl) this.sprite(at, cx, y, cz, wait, 0.5, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], p.swirl, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, Math.hypot(x - cx, z - cz), Math.atan2(x - cx, z - cz), floor);
    else this.sprite(at, x, y, z, wait, vx, vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, 0, 0, floor);
  }

  /* ============================================================ 3. 날아감: 자리(pos)는 부르는 쪽이 움직인다. 끝나면 stop() ============================================================ */
  craft(info: CraftInfo): Craft {
    const E = recipe(info.prop), p = info.pos, c: Craft = { info, t: 0, seed: this.rng.next(), from: { x: p.x, y: p.y, z: p.z }, last: { x: p.x, y: p.y, z: p.z }, due: E.shed.map(() => this.rng.next()), done: false, stop: () => { if (!c.done) { c.done = true; this.endCraft(c); } } };
    this.crafts.push(c); return c;
  }
  private endCraft(c: Craft): void { // 칼날이 지나간 줄은 길게 남는다
    const { form, prop, pos, size, quiet } = c.info; if (quiet || form !== 'blade' || pos.y > this.ground(pos.x, pos.z) + 2.4) return; const E = recipe(prop), dx = pos.x - c.from.x, dz = pos.z - c.from.z, l = Math.hypot(dx, dz); if (l < 3) return;
    const cut = Math.min(3, l * 0.2), half = (l - cut) / 2, x = c.from.x + dx / l * (cut + half), z = c.from.z + dz / l * (cut + half), rot = Math.atan2(dx, dz), w = size * 0.36, kind = E.mark.kind, long = kind === MARK.whorl || kind > MARK.whorl && kind !== MARK.mist && kind !== MARK.foam ? kind === MARK.whorl ? MARK.scorch : MARK.swept : kind; this.mark(long, E.mark.row, x, z, w, half, rot, E.mark.life * 0.7, 0.72); this.bend(c.from.x + dx / l * cut, c.from.z + dz / l * cut, pos.x, pos.z, w * 1.25, E.mark.grass, E.mark.life * 0.75);
    for (const p of E.linger) if (!p.sure) this.trails.push({ p, x, z, w: w * 0.7, l: half, rot, t: 0, due: 0, k: 0.7, r: 1.5, swirlAt: false, end: p.for });
  }
  private drawCraft(c: Craft, dt: number): void {
    const o = c.info, E = recipe(o.prop), K = E.skin, f = E.fly, p = o.pos, T = this.time, big = o.size, sp = Math.hypot(o.vel.x, o.vel.y, o.vel.z) || 1, d = { x: o.vel.x / sp, y: o.vel.y / sp, z: o.vel.z / sp }, t = c.t += dt, k = 0.55 + 0.45 * o.c, S = this.tier; let rate = 1, spread = big * 0.6, fat = big * 2.1; this.floor = this.ground(p.x, p.z); this.rough = false;
    if (o.form === 'bolt') {
      const s = big * 1.3, inn = smooth(0, 0.05, t); fat = 0.42 + big * 1.35;
      this.body(SHAPE.tail, p.x - d.x * s * 0.2, p.y - d.y * s * 0.2, p.z - d.z * s * 0.2, s * 1.05, d, { ...K, cut: Math.min(0.95, K.cut + 0.12) }, c.seed, 0.95, smooth(0, 0.09, t), 0, f.tail + big * 3.4, 0);
      if (f.solid) { const mode = LIVE + (f.pointed ? SHARP : 0); this.liveCube(f.solid[0], p.x, p.y, p.z, s * (f.pointed ? 1.05 : 1.45), 0.72, c.seed, f.pointed ? 1.9 : 1, mode); for (let i = 0; i < 5; i++) { const a = i * 1.257 + T * 7, b = i * 2.1; this.liveCube(f.solid[i % 2], p.x + Math.sin(a) * s * 0.75, p.y + Math.sin(b + T * 3) * s * 0.6, p.z + Math.cos(a) * s * 0.75, s * (0.5 + 0.12 * (i % 3)), 0.6, i * 0.19 + c.seed, 1, mode); } }
      else { this.body(SHAPE.orb, p.x, p.y, p.z, s * inn, d, { ...K, cut: K.cut * 0.55 }, c.seed, 1, 1, 0, 1, 0); if (S.body2 || E.dense) this.body(SHAPE.orb, p.x, p.y, p.z, s * 0.62 * inn, d, { ...K, cut: 0.05, heat: K.heat * (E.dense ? 1.5 : 1.25) }, c.seed + 0.4, 0.95, 1, 0, 1, 0.5); }
      if (f.rings) for (let i = 0; i < 3; i++) this.live('ring', 2, f.rings, p.x - d.x * s * i * 0.7, p.y - d.y * s * i * 0.7, p.z - d.z * s * i * 0.7, s * (1.5 - i * 0.22), 0.9, 0.85 - i * 0.2, T * 17 + i * 2.1, 0);
      if (f.beats) for (let i = 0; i < 4; i++) { const q = frac(T * 3.2 + i / 4) + i * 0; this.live('wave', 3, f.beats, p.x - d.x * (0.2 + q * 2.6), p.y - d.y * (0.2 + q * 2.6), p.z - d.z * (0.2 + q * 2.6), s * (0.9 + 1.5 * q), 0.95 - 0.5 * q, 0.9 * (1 - q), 0, 3, d.x * 0.01, d.y * 0.01, d.z * 0.01); }
      if (f.arcs) for (let i = 0; i < 2; i++) { const b = Math.floor(T * 14 + i * 0.5), a = frac(Math.sin(b * 12.98 + i * 7.7) * 4375.85) * TAU; this.live('bolt', b % 4, f.arcs, p.x - d.x * s * 0.8 * i, p.y - d.y * s * 0.8 * i, p.z - d.z * s * 0.8 * i, s * 2.1, 1, 0.9, a, 0); }
      if (E.glow > 0) this.live('glow', 0, K.row, p.x, p.y, p.z, s * 4.4, 0.6, 0.55 * E.glow, 0);
    } else if (o.form === 'blade') {
      const s = big * smooth(0, 0.08, t) * 1.12; fat = 0.62; rate = 1.5;
      this.body(SHAPE.blade, p.x, p.y, p.z, s, d, { ...K, cut: K.cut * 0.72, soft: K.soft * 0.7 }, c.seed, 1, 1, 0, 1, 0); if (S.body2 || E.dense) this.body(SHAPE.blade, p.x + d.x * big * 0.06, p.y + 0.02, p.z + d.z * big * 0.06, s * 0.93, d, { ...K, cut: K.cut * 0.4 + (E.dense ? 0.08 : 0.25), heat: K.heat * 1.25, two: 0, crust: 0 }, c.seed + 0.5, 0.95, 1, 0, 1, 0.4);
      if (f.solid) for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.7, e = (Math.cos(a) - 0.42) * big, q = Math.sin(a) * big * 1.2; this.liveCube(f.solid[i % 2], p.x + d.x * e + d.z * q, p.y + 0.22 + a * 0.1 + Math.sin(T * 9 + i * 2) * 0.05, p.z + d.z * e - d.x * q, big * (0.46 - 0.15 * Math.abs(a)) * (f.pointed ? 0.7 : 1), i % 2 ? 0.2 : f.solid[0] === 'stone' ? 0.95 : 0.7, i * 0.13 + c.seed, f.pointed ? 2.2 : 1.25, f.pointed ? STUCK + SHARP : LIVE, f.pointed ? d.z * 0.5 : 0, f.pointed ? -d.x * 0.5 : 0); } // 밝은 덩이와 짙은 덩이가 번갈아 초승달을 이룬다: 밝은 풀에서도 그늘에서도 한쪽은 도드라진다
      if (f.arcs) for (let i = 0; i < 3; i++) { const b = Math.floor(T * 12 + i * 0.4), u = frac(Math.sin(b * 9.17 + i * 5.3) * 4375.85) * 2 - 1; this.live('bolt', b % 4, f.arcs, p.x + d.x * big * (0.45 - u * u * 0.6) + d.z * u * big, p.y + 0.1, p.z + d.z * big * (0.45 - u * u * 0.6) - d.x * u * big, big * 0.62, 1, 0.9, 1.57 + u, 0); }
      if (f.beats) for (let i = 1; i < 4; i++) this.body(SHAPE.blade, p.x - d.x * big * 0.42 * i, p.y, p.z - d.z * big * 0.42 * i, s * (1 - 0.1 * i), d, { ...K, cut: K.cut * 0.5, soft: 0.1 }, c.seed + i * 0.2, 0.75 - 0.17 * i, 1, 0, 1, 0.2);
      if (E.glow > 0) this.live('glow', 0, K.row, p.x, p.y, p.z, big * 1.9, 0.55, 0.32 * E.glow, 0);
    } else if (o.form === 'whirl') {
      const g = o.grow ? o.grow() : 1, H = o.high ?? 4.9, base = this.floor; fat = 0.95; rate = 1.7 * g;
      if (S.body2 || E.dense) this.body(SHAPE.funnel, p.x, base, p.z, big * 0.98, d, { ...K, cut: Math.min(0.72, K.cut * 0.55 + 0.12), heat: K.heat * 1.2 }, c.seed + 0.3, 0.95 * g, g, 0, H * 0.92, 1); this.body(SHAPE.funnel, p.x, base, p.z, big, d, { ...K, cut: Math.min(1, K.cut + (E.dense ? 0.08 : 0.16)) }, c.seed, 0.92 * g, g, 0, H, 0);
      const O = E.orbit, N = Math.round(26 * S.orbit * (E.dense ? 1.25 : 1)); for (let i = 0; i < N; i++) { const q = (i + 0.5) / N, a = -T * (8.5 - 3.4 * q) + i * 2.399, w = big * (0.3 + 0.85 * Math.pow(q, 1.2)) * g, h = ((q * H + T * (0.8 + (i % 4) * 0.24)) % H) * g, e = w * (0.45 + 0.75 * h / H); this.bit(O[i % O.length], i, p.x + Math.sin(a) * e + Math.sin(T * 2.1 + h * 0.85) * 0.075 * h, base + 0.18 + h, p.z + Math.cos(a) * e, a, c.seed); }
      if (f.beats) for (let i = 0; i < 4; i++) { const q = frac(T * 0.7 + i / 4); this.live('wave', 3, f.beats, p.x, base + 0.2 + q * H * g, p.z, big * (0.35 + 0.75 * q) * g, 0.9, 0.8 * (1 - q), 0, 3, 0, 0.01, 0.001); }
      this.liveMark(MARK.call, E.mark.row, p.x, p.z, big * 0.95 * g, big * 0.95 * g, 0, 0.001, 0.4 * g, c.seed); this.press(p.x, p.z, big * 0.8 * g, 0.7 * g); if (E.glow > 0) this.live('glow', 0, K.row, p.x, base + 1.7, p.z, big * 1.6, 0.5, 0.22 * E.glow * g, 0);
      spread = big * 0.5;
    } else if (o.form === 'wall') { this.drawWall(c, E, o.grow ? o.grow() : 1); rate = 1.1 * (o.grow ? o.grow() : 1); fat = 0.8; }
    else { // 솟음을 기다리는 땅: 금이 자라고 자갈이 뜬다
      const w = o.wait ? clamp(o.wait(), 0, 1) : clamp(t / 0.6, 0, 1); if (w >= 1) return; this.liveMark(MARK.call, E.mark.row, p.x, p.z, big, big, c.seed * 6, Math.max(0.001, w), 1, c.seed);
      const N = Math.round(12 * S.orbit * (0.4 + w)), hot = K.crust > 0.6 ? K.row : ''; for (let i = 0; i < N; i++) { const a = i * 2.399 + c.seed * 6, q = big * 0.85 * Math.sqrt((i + 0.5) / N), h = w * w * (0.5 + 1.2 * frac(i * 0.37)); this.liveCube(hot && i % 2 ? hot : i % 3 ? 'stone' : 'dirt', p.x + Math.sin(a) * q, this.floor + 0.05 + h + Math.sin(T * 6 + i) * 0.03, p.z + Math.cos(a) * q, 0.1 + 0.14 * frac(i * 0.71), 0.7, frac(i * 0.31)); }
      const q = E.shed[0]; c.due[0] += dt * q.n * 0.7 * (0.3 + w) * S.count; while (c.due[0] > 1) { c.due[0] -= 1; const a = this.rng.next() * TAU, e = Math.sqrt(this.rng.next()) * big * 0.75; this.shed(q, p.x + Math.sin(a) * e, this.floor + 0.12, p.z + Math.cos(a) * e, 0.08, 0.75, 0, 0.8 + 2 * w, 0, false); }
      this.lampLive(p, 0.6, 4 + big, E.light, E.lightK * 1.3 * w * w); this.rim(E, p.x, p.z, big * (1.05 - 0.25 * w), 0.6 + 0.4 * w, 0.2 + 1.1 * w * w); this.press(p.x, p.z, big * (0.35 + 0.65 * w), 0.85 * smooth(0, 0.25, w)); c.last.x = p.x; c.last.z = p.z; return;
    }
    const tallish = o.form === 'whirl' || o.form === 'wall'; this.lampLive(p, tallish ? 1.7 : 0.1, tallish ? 7.5 : 7, E.light, E.lightK * (tallish ? 1.1 * (o.grow ? o.grow() : 1) : 1 + 0.9 * o.c) * (o.form === 'wall' ? 0.6 : 1));
    E.shed.forEach((q, i) => {
      c.due[i] += dt * q.n * rate * k * 1.7 * this.room * (q.art === 'smoke' ? S.smoke : S.count); let guard = 14;
      while (c.due[i] > 1 && guard-- > 0) {
        c.due[i] -= 1; const r = this.rng, m = r.next(); let x = mix(c.last.x, p.x, m), y = mix(c.last.y, p.y, m), z = mix(c.last.z, p.z, m), s = spread;
        if (o.form === 'wall') { const u = r.in(-1, 1) * (o.half ?? big), e = o.side || { x: d.z, y: 0, z: -d.x }, h = (o.high ?? 2.5) * (o.grow ? o.grow() : 1); this.shed(q, p.x + e.x * u, this.floor + 0.1 + r.next() * h, p.z + e.z * u, 0.12, fat, 0, 0.5, 0, false); continue; }
        if (o.form === 'blade') { const a = r.in(-1.25, 1.25), e = (Math.cos(a) - 0.5) * big, g = Math.sin(a) * big * 1.12; x += d.x * e + d.z * g; z += d.z * e - d.x * g; s = big * 0.08; }
        if (o.form === 'whirl') { const a = r.next() * TAU, h = r.next(), e = big * (0.35 + 0.6 * h); x = p.x + Math.sin(a) * e; z = p.z + Math.cos(a) * e; this.shed(q, x, this.floor + 0.15 + h * (o.high ?? 4.9) * 0.86, z, 0.1, fat, Math.cos(a) * 4 + Math.sin(a) * 1.8, 0.8, -Math.sin(a) * 4 + Math.cos(a) * 1.8, true, p.x, p.z); }
        else this.shed(q, x, y, z, s, fat, o.vel.x * 0.05, o.vel.y * 0.05, o.vel.z * 0.05, false);
      }
      if (guard <= 0) c.due[i] = 0;
    }); c.last.x = p.x; c.last.y = p.y; c.last.z = p.z;
  }
  /* 벽: 비치는 것(불·물·바람)은 장막 두 겹, 막아서는 것(흙·용암·얼음)은 덩이를 쌓는다. 폭·높이·두께는 게임의 벽 그대로 */
  private drawWall(c: Craft, E: Element, g: number): void {
    const o = c.info, W = E.wall, K = E.skin, half = o.half ?? o.size, H = o.high ?? 2.5, thick = o.thick ?? 0.55, l = Math.hypot(o.vel.x, o.vel.z) || 1, n = { x: o.vel.x / l, y: 0, z: o.vel.z / l }, s = o.side || { x: n.z, y: 0, z: -n.x }, p = o.pos, T = this.time, t = c.t, at = (u: number, f = 0): [number, number, number] => { const x = p.x + s.x * u * half + n.x * f, z = p.z + s.z * u * half + n.z * f; return [x, this.dug ? 0 : this.ground(x, z), z]; };
    if (W.body === 'sheet') {
      const [x, y, z] = at(0, thick * 0.3), [x2, , z2] = at(0, -thick * 0.3); this.body(SHAPE.panel, x2, y, z2, half, n, { ...K, cut: Math.min(0.9, K.cut * 0.8 + 0.1) }, c.seed, 0.85 * g, g, 0, H, s.x, s.z); if (this.tier.body2 || E.dense) this.body(SHAPE.panel, x, y, z, half * 0.985, n, { ...K, cut: Math.min(0.9, K.cut * 0.9 + 0.12), heat: K.heat * 1.18 }, c.seed + 0.4, 0.8 * g, g, 0, H * 0.86, s.x, s.z);
      const N = Math.round((5 + half * 4) * this.tier.orbit); for (let i = 0; i < N; i++) { const b = E.orbit[i % E.orbit.length], u = frac(i * 0.618 + c.seed) * 2 - 1, h = frac(i * 0.37 + T * (0.25 + 0.2 * frac(i * 0.71))), [x3, y3, z3] = at(u, (i % 2 ? 1 : -1) * thick * 0.4); this.bit(b, i, x3, y3 + 0.15 + h * H * g, z3, Math.atan2(s.x, s.z) + 1.57, c.seed, b.art === 'smoke' ? 1 : 0.9, smooth(0, 0.15, h) * smooth(1, 0.75, h) * g); }
    } else {
      const sharp = W.art === 'crystal', N = Math.max(3, Math.round(half * 2 / 0.62)), high = sharp ? 2 : 3; // 얼음은 앞뒤 두 줄로 어긋나게 서고, 나머지는 세 층으로 쌓인다
      for (let i = 0; i < N; i++) for (let j = 0; j < high; j++) { const u = (i + 0.5 + (j % 2 ? (sharp ? 0.5 : 0.28) : 0)) / N * 2 - 1; if (Math.abs(u) > 1) continue; const q = frac(i * 0.37 + j * 0.61 + c.seed), w = half * 2 / N, up = Math.min(1, g * 1.25 - 0.25 * q); if (up <= 0) continue; const [x, y, z] = at(u, sharp ? (j - 0.5) * thick * 0.5 : (q - 0.5) * thick * 0.35);
        if (sharp) { const tall = H * (0.78 + 0.22 * frac(q * 7.3)) * (j ? 0.86 : 1), size = Math.min(w * 1.5, thick * 1.9); this.liveCube(W.row, x, y + tall * (up - 0.5), z, size, 0.42 + 0.3 * q, q, tall / size, STUCK + SHARP, (q - 0.5) * 0.12, (frac(q * 3.1) - 0.5) * 0.2); if (!j) this.liveCube(W.row, x, y + H * 0.2 * up - (1 - up) * 0.4, z, w * 1.05, 0.34 + 0.2 * q, q + 0.3, H * 0.4 / w, STUCK, 0, (q - 0.5) * 0.1); }
        else { const size = w * 1.06, tall = H / high / size * 1.06; this.liveCube(j === 2 && E.skin.crust > 0.6 ? W.row : (i + j) % 3 === 0 ? E.mark.row : W.row, x, y + (j + 0.5) * H / high * up - (1 - up) * 0.4, z, size, E.skin.crust > 0.6 ? 0.18 + 0.5 * (0.5 + 0.5 * Math.sin(T * 1.7 + i * 1.9 + j)) : 0.42 + 0.4 * q, q, tall, STUCK, 0, (q - 0.5) * 0.1); } }
      if (!sharp && W.art !== 'cube') { const M = Math.round(half * 3.4 * this.tier.orbit); for (let i = 0; i < M; i++) { const [x, y, z] = at(((i + 0.5) / M) * 2 - 1, (i % 2 ? 0.55 : -0.55) * thick); this.live(W.art, W.art === 'filing' ? 0 : i % 4, W.art === 'vine' ? 'vine' : W.row, x, y + (0.2 + 0.72 * frac(i * 0.37)) * H * 0.55 * g, z, H * 0.3 * g, 0.75, 1, i * 2.1, 4); } }
    }
    this.liveMark(MARK.call, E.mark.row, p.x, p.z, thick * 0.9, half * 1.02, Math.atan2(s.x, s.z), 0.001, 0.32 * g, c.seed); if (E.glow > 0.3) for (const u of half > 2 ? [-0.55, 0.55] : [0]) { const [x, y, z] = at(u); this.live('glow', 0, K.row, x, y + H * 0.4, z, Math.min(half, 2.2), 0.5, 0.2 * E.glow * g, 0); }
  }

  /* ============================================================ 4·5. 착탄과 남는 흔적 ============================================================ */
  /* 큰 번쩍임은 어느 1초 안에서도 셋까지. 넘치면 빛이 부드럽게 오르기만 한다 */
  mayFlash(): boolean { if (!this.opts.flash || !this.flashes.ask(this.time)) { this.stats.softened++; return false; } this.stats.flashes++; return true; }
  impact(o: ImpactInfo): void {
    (globalThis as any).SurimaSheets?.impact(this, o);
    const { form, c, at, r: big } = o, E = recipe(o.prop), F = FORMS[form] || FORMS.bolt, size = o.size ?? 1, whole = size >= 1, l = o.dir ? Math.hypot(o.dir.x, o.dir.z) || 1 : 1, way = { x: o.dir ? o.dir.x / l : 0, z: o.dir ? o.dir.z / l : 1 }; this.stats.impacts++; const floor = this.stand(at.x, at.z, big);
    while (this.hits.length && this.time - this.hits[0] > CROWD) this.hits.shift(); const crowd = 1 / (1 + 0.28 * this.hits.length); this.hits.push(this.time); // 한꺼번에 많이 터지면 하나하나를 덜 그린다
    const k = (0.42 + 0.58 * c) * size * crowd * (o.share ?? 1), ground = at.y < floor + 2.2, up = form === 'erupt', y = F.up ? floor + 0.2 : Math.max(floor + 0.35, at.y), A = this.air, hot = E.mark.grass.char > 0.5;
    for (const p of E.hit) if (p.at !== 'root' || ground && whole) this.puff(p, form, at.x, y, at.z, big, way, k); if (ground) for (const p of DEBRIS[o.grass ? 'grass' : 'stone']) this.puff(p, form, at.x, y, at.z, big, way, k * (E.soil ?? 1) * (1 + 0.4 * A.dry));
    if (ground && A.wet > 0.2 && hot) this.puff(AIR.hiss, form, at.x, y, at.z, big, way, k * A.wet); if (ground && A.cold > 0.2 && E.mark.grass.wet > 0.4) this.puff(AIR.rime, form, at.x, y, at.z, big, way, k * A.cold); if (ground && A.dry > 0.2) this.puff(AIR.dust, form, at.x, y, at.z, big, way, k * A.dry);
    /* 빛과 번쩍임. 가득 모은 것만 한복판이 희게 번쩍인다 */
    const flash = this.flashed = whole && this.mayFlash(), S = this.layers.sprites, peak = flash ? 0.08 : 0.3, dim = flash ? 1 : 0.45, rise = up ? 1.6 : 0.3;
    this.lamp({ x: at.x, y, z: at.z }, 0.4 + rise * 0.6, 4.5 + Math.min(big, 4) * 2.1, E.light, E.lightK * (1.3 + 2 * c) * size * dim, form === 'blade' ? 0.36 : up ? 0.95 : 0.66, peak);
    if (E.glow > 0) { const glow = (s: number, a: number, life: number, h: number, grow: number): void => { const i = S.spawn(this.time + life); this.sprite(i, at.x, y + rise, at.z, 0, 0, 0, 0, life, s, grow, 0, 0, ART.glow, ROW[E.skin.row], 0, 0, h, h * 0.7, 0, a, 0, 0, 0, floor); }, w = Math.min(big, 3.4); glow(w * 1.05, 0.5 * E.glow * size * dim, 0.5, 0.55, 1.3); if (flash) glow(w * 0.42, 0.62 * E.glow * size, 0.14, 0.8, 1.6); }
    /* 솟는 몸 */
    const column = (x: number, z: number, r: number, len: number, wait: number, rise2: number, hold: number, fade: number, alpha: number, layers: number): void => { this.acts.push({ shape: SHAPE.column, x, y: this.ground(x, z) - 0.05, z, r, dir: { x: 0, y: 1, z: 0 }, skin: E.skin, t: 0, wait, rise: rise2, hold, fade, len, seed: this.rng.next(), alpha, layers, sx: 0, sz: 0 }); }, twice = this.tier.body2 || E.dense ? 2 : 1;
    if (up && whole && E.fly.arcs) { // 번개는 덩어리로 솟지 않는다: 땅에서 하늘로 거꾸로 갈라지는 줄기 셋
      const H = 2.6 + Math.min(4, big) * 1.1; for (let i = 0; i < 3; i++) { const a = i * 2.094 + this.rng.next(), d = big * (0.12 + 0.5 * this.rng.next()); this.later.push({ t: i * 0.09, f: () => this.arc({ x: at.x + Math.sin(a) * big * 0.12, y: floor + 0.05, z: at.z + Math.cos(a) * big * 0.12 }, { x: at.x + Math.sin(a) * d, y: floor + H * (1 - 0.16 * i), z: at.z + Math.cos(a) * d }, { w: 0.62 * Math.min(1.6, 0.5 + big * 0.22), life: 0.3 + 0.1 * c, row: i === 1 ? 'volt' : E.skin.row, forks: 2, jag: 0.8 }) }); }
    } else if (up && whole) column(at.x, at.z, big * 0.44, 2.6 + Math.min(4, big) * 1.2, 0, 0.13, 0.3 + 0.12 * c, 0.36, E.fly.solid ? 0.55 : 0.95, twice);
    else if (E.crown > 0 && ground && whole && form !== 'wall') { if (form === 'blade') for (const u of [-0.68, 0, 0.68]) column(at.x + way.z * u * big, at.z - way.x * u * big, big * 0.24, big * (1.15 - 0.5 * Math.abs(u)) * E.crown, Math.abs(u) * 0.07, 0.1, 0.04, 0.26, 0.9, 1); else column(at.x, at.z, big * 0.34, big * 0.95 * E.crown, 0, 0.13, 0.06, 0.34, 0.92, twice); }
    const wave = E.wave === undefined ? E.skin.row : E.wave; if (ground && F.wave && wave) this.mark(MARK.ring, wave, at.x, at.z, big * F.wave, big * F.wave, 0, 0.42, 0.85 * size * (E.lightK > 0 ? 1 : 0.7));
    if (ground && E.dense && F.wave) this.mark(MARK.ring, E.skin.row, at.x, at.z, big * F.wave * 0.72, big * F.wave * 0.72, 0, 0.5, 0.95 * size, 0.07); // 짙은 것은 고리가 두 겹이다
    /* 남는 흔적 */
    if (ground) {
      this.covers.push({ x: at.x, z: at.z, r: big * (form === 'blade' ? 1.5 : 1.1), t: (up ? 1.5 : 1.1) * (whole ? 1 : 0.6) });
      const [w, len] = F.mark(big * (whole ? 1 : 0.55)), face = Math.atan2(way.x, way.z), rot = F.turn < 0 ? this.rng.next() * TAU : face + F.turn * Math.PI / 2, M = E.mark, life = M.life * (whole ? 0.75 + 0.25 * c : 0.6) * (hot ? 1 - 0.35 * A.wet : 1), ux = Math.sin(rot), uz = Math.cos(rot);
      this.mark(M.kind, M.row, at.x, at.z, w, len, rot, life, 1, up ? 0.06 : 0); if (E.mark2 && whole) this.mark(E.mark2.kind, E.mark2.row, at.x, at.z, w * 0.72, len * 0.72, rot, life * 0.8, 0.8, 0.05);
      if (o.grass) { const e = Math.max(0, len - w); this.bend(at.x - ux * e, at.z - uz * e, at.x + ux * e, at.z + uz * e, w * 1.06, M.grass, life); }
      if (whole && form !== 'wall') for (const p of E.linger) this.trails.push({ p, x: at.x, z: at.z, w: w * 0.7, l: len * 0.8, rot: F.turn < 0 ? 0 : rot, t: up ? -0.45 : -0.15, due: 0, k: (0.35 + 0.65 * c) * crowd * (o.share ?? 1) * (hot ? 1 - 0.5 * A.wet : 1), r: big, swirlAt: F.turn < 0, end: p.for * (0.6 + 0.4 * c) });
    }
    if (whole && c >= 0.95) { if (this.opts.freeze && this.time - this.held > 0.5) { this.feel.hold = 0.06; this.held = this.time; } this.quake = Math.max(this.quake, form === 'blade' ? 0.5 : 1); this.kick = 0.4; }
  }
  /* 장판: 마법이 남긴 자리(자취·서리·덩굴·안개)가 살아 있는 동안 속성의 자국과 잔여물이 이어진다. 크기와 시간은 게임의 것. 게임이 자리를 먼저 치우면 stop()을 부른다: 0.3초에 스러진다 */
  zone(prop: string, at: V3, r: number, life: number): { stop(): void } {
    const E = recipe(prop), m = this.layers.marks, d = m.data; this.stand(at.x, at.z, r); const i = this.mark(E.mark.kind, E.mark.row, at.x, at.z, r, r, this.rng.next() * TAU, life, 0.9), born = d[i + 3]; d[i + 11] = Math.max(d[i + 11], 0.6); /* 겹쳐도 자리는 보여야 한다 */
    const mine = E.linger.map((p): Trail => ({ p, x: at.x, z: at.z, w: r * 0.85, l: r * 0.85, rot: 0, t: 0, due: 0, k: 0.8, r: Math.max(1.6, r), swirlAt: true, end: Math.max(0.2, life - 0.4) })); this.trails.push(...mine);
    return { stop: () => { for (const q of mine) q.end = 0; const age = this.time - born; if (d[i + 3] !== born || age > life - 0.3) return; d[i + 7] = age + 0.3; m.touch(i / m.stride); } };
  }

  /* ============================================================ 상태 효과: 매 프레임 부른다. r·h는 적의 반지름과 키, id는 적마다 다른 이름 ============================================================ */
  status(name: string, id: number, x: number, y: number, z: number, r: number, h: number, dt: number, k = 1): void {
    (globalThis as any).SurimaSheets?.status(this, name, id, x, y, z, r, h);
    const S = STATUS[name]; if (!S) return; const T = this.time, q = this.rng; this.floor = this.ground(x, z); this.rough = false;
    (S.on || []).forEach((p, i) => { const key = name + id + ':' + i; let due = (this.due[key] ?? q.next()) + dt * p.rate * Math.max(0.6, Math.min(h, 3)) * k * this.room * (p.art === 'smoke' ? this.tier.smoke : this.tier.count); if (due > 4) due = 1; while (due > 1) { due -= 1; const a = q.next() * TAU, e = r * (p.band[1] > 1 ? 0.5 : 0.85); this.one(p, x + Math.sin(a) * e, z + Math.cos(a) * e, 3, null, 0, 0, p.flat ? this.floor : y + h * q.in(p.band[0], p.band[1]) + 0.05); } this.due[key] = due; });
    if (S.ring) { const g = S.ring, s = g.size * (0.75 + 0.25 * Math.min(2, h)); for (let i = 0; i < g.n; i++) { const a = T * g.spin + i * TAU / g.n + id; this.live(g.art, g.frame ?? i % 3, g.row, x + Math.sin(a) * (g.n > 1 ? r + 0.18 : 0), g.y < 0.2 ? y + 0.08 : y + h * g.y + Math.sin(a * 2) * 0.07, z + Math.cos(a) * (g.n > 1 ? r + 0.18 : 0), g.n > 1 ? s : g.size * r * 1.8, 0.9, g.alpha * k, g.art === 'star' ? T * 2 + i : 0, g.y < 0.2 ? 2 : 0); } }
    if (S.cling) { const g = S.cling; for (let i = 0; i < g.n; i++) { const a = i / g.n * TAU + id * 1.7, u = frac(i * 0.618), e = r * 0.92, px = x + Math.sin(a) * e, pz = z + Math.cos(a) * e, py = y + h * mix(g.band[0], g.band[1], u), s = g.size * (0.7 + 0.6 * frac(i * 0.37)) * Math.min(1.6, 0.6 + h * 0.4); if (g.art === 'cube') this.liveCube(g.row, px, py + s * 0.6, pz, s, 0.75 + 0.2 * u, u, 2.2, g.pointed ? STUCK + SHARP : LIVE, Math.cos(a) * 0.5, -Math.sin(a) * 0.5); else this.live(g.art, i % 4, g.row, px, g.art === 'vine' ? py : py + s * 0.95, pz, s, 0.8, 1, i * 1.1, 4); } }
    if (S.glow) this.live('glow', 0, S.glow.row, x, y + h * 0.5, z, S.glow.size * (0.4 + h * 0.6), 0.55, S.glow.alpha * k, 0);
  }

  /* ============================================================ 번개 줄과 빛살: 두 점을 잇는다 ============================================================ */
  /* 꺾인 줄. 카메라를 보는 번개 그림을 이어 붙인다. forks: 옆으로 갈라지는 가지의 수 */
  arc(a: V3, b: V3, o: { w?: number; life?: number; row?: string; forks?: number; jag?: number } = {}): void { this.arcs.push({ a: { ...a }, b: { ...b }, w: o.w ?? 0.5, t: 0, life: o.life ?? 0.22, row: o.row ?? 'zap', seed: this.rng.next() * 97, forks: o.forks ?? 1, jag: o.jag ?? 0.55 }); if (this.arcs.length > 24) this.arcs.shift(); }
  private drawArcs(dt: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) { const q = this.arcs[i]; q.t += dt; if (q.t >= q.life) { this.arcs.splice(i, 1); continue; }
      const dx = q.b.x - q.a.x, dy = q.b.y - q.a.y, dz = q.b.z - q.a.z, L = Math.hypot(dx, dy, dz) || 1, n = clamp(Math.round(L / 1.1), 1, 14), fade = 1 - Math.pow(q.t / q.life, 2), h = (k: number): number => frac(Math.sin(k * 12.9898 + q.seed) * 43758.5) - 0.5; let px = q.a.x, py = q.a.y, pz = q.a.z;
      for (let j = 1; j <= n; j++) { const u = j / n, e = j < n ? Math.min(q.jag, L * 0.09) : 0, x = q.a.x + dx * u + h(j) * e * 2, y = q.a.y + dy * u + h(j + 40) * e * 1.6, z = q.a.z + dz * u + h(j + 80) * e * 2, vx = x - px, vy = y - py, vz = z - pz, l = Math.hypot(vx, vy, vz) || 1, w = q.w * (1 - 0.3 * u); const at = this.live('spark', 2, q.row, (px + x) / 2, (py + y) / 2, (pz + z) / 2, w * 0.7, 1, fade, 0, 1, vx / l * 0.01, vy / l * 0.01, vz / l * 0.01, 0); if (at >= 0) { this.layers.sprites.data[at + 15] = Math.max(0, l * 0.72 / (w * 0.7) - 1) / 0.0012; } if (j <= q.forks * 3 && j % 2) this.live('bolt', j % 4, q.row, x, y, z, w * 1.5, 0.95, fade * 0.85, h(j + 7) * 6, 0); px = x; py = y; pz = z; }
    }
  }
  beam(a: V3, b: V3, prop: string, w: number, life = 0.18): void { const E = recipe(prop), x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; if (E.fly.arcs) { this.arc(a, b, { w: w * 3, life, row: E.fly.arcs, forks: 2 }); return; } this.acts.push({ shape: SHAPE.tail, x: b.x, y: b.y, z: b.z, r: w, dir: { x: x / l, y: y / l, z: z / l }, skin: { ...E.skin, cut: E.skin.cut * 0.4, streak: 1 }, t: 0, wait: 0, rise: 0.02, hold: life * 0.4, fade: life * 0.6, len: l, seed: this.rng.next(), alpha: 0.95, layers: 1, sx: 0, sz: 0 }); }

  /* ============================================================ 적의 예고를 덮지 않기 ============================================================ */
  /* 이번 프레임만 풀을 누른다: 솟기를 기다리는 땅, 회오리의 발밑, 둥근 예고 */
  press(x: number, z: number, r: number, flat: number): void { if (this.pressed.length < 6) this.pressed.push([x, z, r, flat]); }
  /* 우리 그림이 적의 예고를 덮는 동안: 그 둘레에 짙은 테두리를 두르고 풀을 눕혀 경계가 읽히게 한다. 덮지 않으면 게임의 예고 그대로다 */
  private guard(dt: number): void {
    const { uKeep, uKeepR, uKeepOn } = this.u; for (let i = this.covers.length - 1; i >= 0; i--) if ((this.covers[i].t -= dt) <= 0) this.covers.splice(i, 1); if (!uKeepOn.value.x) return;
    for (let i = 0; i < KEEP; i++) {
      const r = uKeepR.value[i] as number; if (r <= 0) continue; const q = uKeep.value[i], dx = q.z - q.x, dz = q.w - q.y, dd = Math.max(dx * dx + dz * dz, 1e-4), near = (x: number, z: number, far: number): boolean => { const t = clamp(((x - q.x) * dx + (z - q.y) * dz) / dd, 0, 1); return Math.hypot(x - q.x - dx * t, z - q.y - dz * t) < far + (dd > 0.1 ? 0 : r); }; // 길게 뻗은 예고는 줄 위에 닿을 때만
      const on = this.covers.some(c => near(c.x, c.z, c.r)) || this.crafts.some(c => !c.done && FORMS[c.info.form] && FORMS[c.info.form].up && near(c.info.pos.x, c.info.pos.z, c.info.half ?? c.info.size)), k = this.keepK[i] = mix(this.keepK[i], on ? 1 : 0, 1 - Math.exp(-dt * (on ? 28 : 5))); if (dd < 0.1) this.press(q.x, q.y, r + 0.25, Math.max(0.75, 0.95 * k)); if (k < 0.02) continue;
      const at = this.layers.edges.flash(); if (at >= 0) { const d = this.layers.edges.data; d[at] = q.x; d[at + 1] = this.lie(q.x, q.y) + 0.08; d[at + 2] = q.y; d[at + 3] = this.time; d[at + 4] = q.z; d[at + 5] = q.w; d[at + 6] = r; d[at + 7] = dd < 0.1 ? k : k * 0.7; }
    }
  }
  private bend(x0: number, z0: number, x1: number, z1: number, r: number, g: { flat: number; char: number; wet: number }, life: number): void { if (this.bents.length >= BENT) this.bents.shift(); this.bents.push({ x0, z0, x1, z1, r, ...g, t: 0, life }); }

  /* ============================================================ 가르기: 정적 뒤의 한 번 ============================================================
     cleaveAim: 겨누는 동안 매 프레임 (색이 빠지고 선만 빛난다). cleaveCut: 벤 순간. 미끄러지는 물체는 부르는 쪽이 움직인다 */
  cleaveAim(o: CleaveInfo | null): void { this.aiming = o; this.drainTo = o ? 0.35 + 0.6 * o.c : 0; }
  private cutLine(o: CleaveInfo): { d: V3; f: V3 } { // d: 베는 줄의 방향, f: 앞쪽 (둘 다 벨 면 위에 있다)
    const x = o.at.x - o.from.x, y = o.at.y - o.from.y, z = o.at.z - o.from.z, l = Math.hypot(x, y, z) || 1, k = (x * o.n.x + y * o.n.y + z * o.n.z) / l, f = { x: x / l - o.n.x * k, y: y / l - o.n.y * k, z: z / l - o.n.z * k }, m = Math.hypot(f.x, f.y, f.z) || 1; f.x /= m; f.y /= m; f.z /= m; const d = { x: o.n.y * f.z - o.n.z * f.y, y: o.n.z * f.x - o.n.x * f.z, z: o.n.x * f.y - o.n.y * f.x }; if (d.y < 0) { d.x = -d.x; d.y = -d.y; d.z = -d.z; } return { d, f };
  }
  private seam(o: CleaveInfo, d: V3, f: V3, back: number, len: number, wide: number, alpha: number, wipe: number, t: number): void { this.body(SHAPE.sheet, o.at.x - f.x * back, o.at.y - f.y * back, o.at.z - f.z * back, wide, d, CUT_SKIN, 0.2, alpha, 1, wipe, len, ...flat(f)); }
  cleaveCut(o: CleaveInfo): void {
    const { d, f } = this.cutLine(o), r = this.rng, S = this.layers.sprites, H = o.half, T = this.tier.count; this.aiming = null; this.floor = this.ground(o.at.x, o.at.z); this.rough = false; this.feel.drain = Math.max(this.feel.drain, 0.9); this.drainTo = 1;
    /* 0.07초: 한 줄이 지나간다. 0.30초까지: 아무 일도 일어나지 않는다. 그다음 단면이 빛나고 늦게 미끄러진다 */
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: H * 0.62, dir: d, skin: CUT_SKIN, t: 0, wait: 0, rise: 0.05, hold: 0.06, fade: 0.2, len: H * 2.5, seed: 0.2, alpha: 0.85, layers: 1, sx: flat(f)[0], sz: flat(f)[1] });
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: 0.1, dir: d, skin: { ...CUT_SKIN, heat: 1.4, cut: 0, soft: 0.5 }, t: 0, wait: 0.03, rise: 0.04, hold: 0.46, fade: 0.4, len: H * 2.9, seed: 0.6, alpha: 1, layers: 1, sx: flat(o.n)[0], sz: flat(o.n)[1] });
    for (let i = 0; i < 12 * T; i++) { const u = r.in(-1, 1) * H, life = r.in(0.1, 0.2), at = S.spawn(this.time + life); this.sprite(at, o.at.x + d.x * u, o.at.y + d.y * u, o.at.z + d.z * u, 0, d.x * 14 * Math.sign(u), d.y * 14 * Math.sign(u), d.z * 14 * Math.sign(u), life, 0.05, 1, 0, 3, ART.spark + NEXT, ROW.cut, 0, 4, 1, 0.6, 0, 1, 1, 0, 0, this.floor); }
    this.lamp(o.at, 0, 6, [0.72, 0.6, 1], 0.9, 0.55, 0.06);
    this.later.push({ t: 0.3, f: () => {
      this.floor = this.ground(o.at.x, o.at.z); this.drainTo = 0; if (o.c >= 0.95) this.quake = Math.max(this.quake, 0.45);
      const dust = (n: number, art: Art | 'cube', row: string, s0: number, s1: number, v: number, life: number, g: number, heat: number, alpha: number): void => { for (let i = 0; i < n * T; i++) { const u = r.in(-1, 1), w = r.in(-0.5, 0.5), x = o.at.x + d.x * u * H * 0.62 + f.x * w, y = Math.max(this.floor + 0.1, o.at.y + d.y * u * H * 0.62 + f.y * w), z = o.at.z + d.z * u * H * 0.62 + f.z * w, side = r.sign() * v * r.in(0.3, 1), wait = r.next() * 0.3, L = life * r.in(0.6, 1.2), vx = o.n.x * side + r.in(-0.4, 0.4), vy = o.n.y * side + r.in(-0.2, 0.7), vz = o.n.z * side + r.in(-0.4, 0.4); if (art === 'cube') this.cube(this.layers.cubes.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), 1, g, 0.5, ROW[row], heat, heat * 0.8, 0, r.next(), 0, 0, this.floor); else this.sprite(S.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), art === 'smoke' ? 1.9 : 1, g, 1.4, ART[art] + NEXT * Math.floor(r.next() * 4), ROW[row], 0, art === 'spark' ? 0.6 : 0, heat, heat * 0.5, r.next() * TAU, alpha, art === 'spark' ? 1 : 0, 0, 0, this.floor); } };
      dust(9, 'smoke', 'dust', 0.22, 0.42, 1.1, 1.1, -0.5, 0.95, 0.42); dust(16, 'cube', 'stone', 0.04, 0.1, 1.6, 1.1, -11, 0.85, 1); dust(16, 'spark', 'cut', 0.025, 0.05, 0.8, 1.2, 0.35, 0.95, 0.9);
    } });
    /* 벤 면이 바닥과 만나는 줄 */
    const gx = -o.n.z, gz = o.n.x, gl = Math.hypot(gx, gz), off = gl > 0.25 ? (o.at.y - this.floor) * o.n.y / gl : 9; if (Math.abs(off) < H * 0.9) { const X = o.at.x + o.n.x / gl * off, Z = o.at.z + o.n.z / gl * off, L = Math.sqrt(H * H - off * off); this.mark(MARK.seam, 'cut', X, Z, 0.45, L, Math.atan2(gx, gz), 9, 1, 0.05); this.bend(X - gx / gl * L, Z - gz / gl * L, X + gx / gl * L, Z + gz / gl * L, 0.22, { flat: 0.9, char: 0, wet: 0 }, 7); }
  }
  private drawAim(o: CleaveInfo): void { const { d, f } = this.cutLine(o), H = o.half, c = o.c; this.seam(o, d, f, 0, H * 2.7 * (0.35 + 0.65 * c), 0.05 + 0.03 * c, 0.7 + 0.3 * c, 0, this.time); for (let i = 0; i < 8 * this.tier.orbit; i++) { const q = (this.time * 0.9 + i * 0.618) % 1, s = i % 2 ? 1 : -1, u = s * H * 1.3 * (1 - q) * (0.35 + 0.65 * c); this.live('spark', 1, 'cut', o.at.x + d.x * u, o.at.y + d.y * u, o.at.z + d.z * u, 0.05, 0.95, q, 0, 1, d.x * -s * 6, d.y * -s * 6, d.z * -s * 6, 3); } }

  /* ============================================================ 매 프레임. dt는 느리게 보기까지 곱한 시간, wall은 진짜 시간 ============================================================ */
  update(dt: number, wall = dt): void {
    const t0 = performance.now(), U = this.u, A = this.air; if (this.time > 1800 && !this.busy && !this.bents.length && !U.uKeepOn.value.x) { this.reset(); this.time = 0; } /* 오래 켜 두면 흐르는 결의 자릿수가 모자라므로, 쉴 때 시계를 되돌린다 */ this.time += dt; U.uTime.value = this.time; this.liveLamps.length = 0; this.pressed.length = 0; U.uBlow.value.set(A.wind[0], A.wind[1]); U.uGain.value.set(1 - 0.16 * A.dark, 0.16 + 0.3 * A.dark); // 밤: 스스로 빛나는 색은 누르고, 흙처럼 빛을 받는 색은 이만큼은 보이게
    const live = this.count(), most = this.tier.most; this.room = clamp((most * 0.94 - live) / (most * 0.5), 0, 1); this.stats.over = Math.max(this.stats.over, live);
    for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]; if ((q.t -= dt) <= 0) { this.later.splice(i, 1); q.f(); } }
    for (let i = this.crafts.length - 1; i >= 0; i--) { const c = this.crafts[i]; if (c.done) { this.crafts.splice(i, 1); continue; } this.drawCraft(c, dt); }
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i]; a.t += dt; const t = a.t - a.wait; if (t < 0) continue; if (t > a.rise + a.hold + a.fade) { this.acts.splice(i, 1); continue; } const g = 1 - Math.pow(1 - clamp(t / a.rise, 0, 1), 2.2), w = clamp((t - a.rise - a.hold) / a.fade, 0, 1), slump = a.shape === SHAPE.column ? 1 - 0.3 * w * w : 1;
      if (a.shape === SHAPE.sheet) this.body(a.shape, a.x, a.y, a.z, a.r * (1 - 0.6 * w), a.dir, a.skin, a.seed, a.alpha * (1 - w), 1, w * 0.4, a.len * g, a.sx, a.sz); else { if (a.layers > 1) this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, { ...a.skin, cut: a.skin.cut * 0.4, heat: a.skin.heat * 1.25 }, a.seed + 0.4, a.alpha, g * slump, w * 1.25, a.len, 1); this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, { ...a.skin, cut: a.skin.cut * 0.85 }, a.seed, a.alpha, g * slump, w, a.len, 0); }
    }
    for (let i = this.trails.length - 1; i >= 0; i--) { // 흔적에서 이따금 피어나는 것
      const q = this.trails[i]; q.t += dt; if (q.t < 0) continue; if (q.t > q.end) { this.trails.splice(i, 1); continue; } q.due += dt * q.p.rate * q.k * this.room * (1 - 0.7 * q.t / q.end) * (q.p.art === 'smoke' ? this.tier.smoke : this.tier.count); if (q.due > 1) this.stand(q.x, q.z, q.w);
      while (q.due > 1) { q.due -= 1; const r = this.rng, a = r.next() * TAU, s = Math.sqrt(r.next()), u = Math.sin(a) * s * q.w, v = q.l > q.w ? r.in(-1, 1) * q.l : Math.cos(a) * s * q.w, x = u * Math.cos(q.rot) + v * Math.sin(q.rot), z = -u * Math.sin(q.rot) + v * Math.cos(q.rot); this.one(q.p, q.x + x, q.z + z, q.r, q.swirlAt ? q : null, x, z); }
    }
    this.drawArcs(dt); this.drawGather(dt); this.guard(dt); if (this.aiming) this.drawAim(this.aiming);
    (globalThis as any).SurimaSheets?.frame(this, dt);
    this.stepLamps(dt); this.stepBents(dt); this.stepFeel(wall); this.layers.veil.visible = this.feel.drain > 0; this.layers.veil.material.uniforms.uK.value = this.feel.drain * (this.opts.flash ? 0.52 : 0.3); this.layers.flush(this.time); if (!this.atlas.done && this.layers.sprites.mesh.visible) this.atlas.finish(); this.ms = performance.now() - t0;
  }
  private one(p: Puff, x: number, z: number, big: number, around: { x: number; z: number } | null, ox: number, oz: number, high?: number): void { // 흔적의 입자 하나
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * Math.pow(big / 3, 0.45), h = p.heat || [0.8, 0.5], v = p.v ? r.in(p.v[0], p.v[1]) * 4 : 0, a = r.next() * TAU, vy = p.lift ? p.lift * r.in(1.6, 3.4) : 0.1, floor = this.rough ? this.ground(x, z) : this.floor, y = high ?? floor + 0.08;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + life), x, y, z, 0, Math.sin(a) * v, vy, Math.cos(a) * v, life, size, 1, p.g ?? -10, 0.4, ROW[p.row], h[0], h[1], p.pointed ? SHARP : 0, r.next(), 0, 0, floor); return; }
    const at = this.layers.sprites.spawn(this.time + life), art = ART[p.art as Art] + NEXT * (p.frame ?? page(p.art, r.next())), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, sw = around && p.swirl ? p.swirl : 0;
    this.sprite(at, sw ? around!.x : x, y, sw ? around!.z : z, 0, sw ? v * 0.3 : Math.sin(a) * v, p.flat ? 0 : vy, sw ? 0 : Math.cos(a) * v, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art, ROW[p.row], sw, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, sw ? Math.hypot(ox, oz) : 0, sw ? Math.atan2(ox, oz) : 0, floor);
  }
  /* 마법의 빛. 가장 센 몇 개만 세상을 비춘다. 0번 칸은 게임의 지팡이 빛 자리다. 게임이 제 빛과 함께 고르려면 lit을 읽는다 */
  lit: Lamp[] = [];
  private stepLamps(dt: number): void {
    for (let i = this.lamps.length - 1; i >= 0; i--) { const l = this.lamps[i]; l.t += dt; if (l.t >= l.life) { this.lamps.splice(i, 1); continue; } l.v = l.t < l.peak ? smooth(0, l.peak, l.t) : Math.pow(1 - (l.t - l.peak) / (l.life - l.peak), 1.7); }
    const all = this.lit = this.lamps.concat(this.liveLamps).sort((a, b) => b.power * b.v - a.power * a.v).slice(0, this.tier.lights), V = this.u.uL.value, C = this.u.uLc.value; for (let i = 1; i < 4; i++) { const l = all[i - 1]; if (!l) { C[i].set(0, 0, 0); continue; } V[i].set(l.x, l.y, l.z, l.range); const k = l.power * l.v; C[i].set(l.c[0] * k, l.c[1] * k, l.c[2] * k); }
  }
  private stepBents(dt: number): void { for (let i = this.bents.length - 1; i >= 0; i--) { const b = this.bents[i]; b.t += dt; if (b.t > b.life) this.bents.splice(i, 1); } const { uBentA, uBentB, uBentOn } = this.u; if (!this.bents.length && !this.pressed.length) { uBentOn.value = 0; return; } uBentOn.value = 1; // 풀 셰이더가 읽는다 (bent-grass.glsl)
    for (let i = 0; i < BENT; i++) {
      const b = this.bents[i], q = this.pressed[BENT - 1 - i]; if (b) { const k = smooth(0, 0.14, b.t) * (1 - smooth(b.life * 0.55, b.life, b.t)); uBentA.value[i].set(b.x0, b.z0, b.x1, b.z1); uBentB.value[i].set(b.r, b.flat * k, b.char * k, b.wet * k); }
      else if (q) { uBentA.value[i].set(q[0], q[1], q[0], q[1]); uBentB.value[i].set(q[2], q[3], 0, 0); } else uBentB.value[i].set(0, 0, 0, 0);
    }
  }
  private stepFeel(dt: number): void {
    const f = this.feel; f.hold = Math.max(0, f.hold - dt); if (f.hold <= 0) { this.quake = Math.max(0, this.quake - dt / 0.25); this.kick = Math.max(0, this.kick - dt); } f.shake = this.opts.shake ? this.quake * this.quake : 0; f.fov = this.opts.shake ? 4 * Math.pow(this.kick / 0.4, 2) : 0;
    const to = this.drainTo; f.drain += (to - f.drain) * (1 - Math.exp(-dt * (to > f.drain ? 16 : 4.5))); if (f.drain < 0.003) f.drain = 0;
  }
  /* 화면 흔들림: 화면 높이의 몫(가로, 세로). 흔들림을 껐으면 0 */
  shakeAt(t: number): [number, number] { const k = this.feel.shake * 0.014; return [k * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1) * 0.4), k * (Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 131) * 0.4)]; }
  /* 지금 화면에 있는 입자의 어림수 */
  private alive(l: any): number { let k = 0; if (l.mesh.visible) for (let i = 0; i < l.geo.instanceCount; i++) { const a = this.time - l.data[i * l.stride + 3]; if (a >= 0 && a < l.data[i * l.stride + 7]) k++; } return k; }
  private count(): number { return this.alive(this.layers.sprites) + this.alive(this.layers.cubes); }
  counts(): { sprites: number; cubes: number; marks: number; bodies: number; calls: number } { return { bodies: this.layers.bodies.reduce((n, l) => n + l.was, 0), sprites: this.alive(this.layers.sprites), cubes: this.alive(this.layers.cubes), marks: this.alive(this.layers.marks), calls: this.layers.drawn }; }
}

/* ============================================================ 게임이 함께 쓰는 하나 ============================================================
   엔진은 한 벌만 만든다. 모드가 fx.group을 제 장면에 붙이고 world()로 땅과 빛을 알려 준다. 물체를 만드는 동안 three.js가 Math.random으로 이름표를 만들므로 그 사이만 다른 난수로 바꿔 둔다 (판의 난수가 밀리지 않게) */
function quiet<T>(make: () => T): T { const real = Math.random, r = new R.Rng(90210); Math.random = () => r.next(); try { return make(); } finally { Math.random = real; } }
let fx: SpellFx | null = null, atlas: Atlas | null = null;
const Vfx = {
  /* 설정의 '파티클 양'과 기기로 고르는 단계 (TIERS), 입자 그림 한 칸의 크기 */
  tier: (particles: number, touch: boolean): number => (particles < 0.5 ? 0 : particles < 0.99 ? 1 : 2) + (touch ? 0 : 1), cell: (touch: boolean): number => (touch ? 64 : 128),
  R, P, SpellFx, quiet, get fx(): SpellFx | null { return fx; },
  /* 그림 한 장을 미리 그린다. 불러오는 동안 조금씩 부른다. 다 그렸으면 true */
  paint(cell: number): boolean { if (!atlas) atlas = quiet(() => new P.Atlas(cell)); return atlas.step(); },
  /* 하나뿐인 엔진을 만들거나 돌려준다 */
  make(o: { tier: number; cell: number }): SpellFx { if (!fx) fx = quiet(() => new SpellFx({ tier: o.tier, atlas: atlas ??= new P.Atlas(o.cell) })); return fx; },
};
export default Vfx;
