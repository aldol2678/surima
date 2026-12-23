/* 마법 효과 엔진. 다섯 단계를 부르는 말이 곧 게임의 부르는 자리다:
 *   모으기 gather(매 프레임) → 발사 launch → 날아감 craft(움직이는 동안) → 착탄 impact → 남는 흔적(impact가 함께 남긴다)
 * 움직임과 피해는 부르는 쪽이 정하고, 여기서는 보이는 것만 만든다. 난수는 이 안의 것만 쓴다. */
import { Rng, TAU, clamp, mix, smooth } from './rng.ts';
import { ART, CLEAVE_CUES, ELEMENTS, MARK, ROW, TIERS, cuesOf } from './data.ts';
import type { Art, Form, Prop, Puff, Row, Skin, Stage, Surface, Tier } from './data.ts';
import { FORMS } from './form.ts';
import type { Spot, Way } from './form.ts';
import { Layers, SHAPE, makeUniforms } from './layers.ts';
import type { Uniforms } from './layers.ts';

export interface V3 { x: number; y: number; z: number }
export interface GatherInfo { prop: Prop; form: Form; c: number; tip: V3; feet: V3; dir: V3; aim?: V3 | null; r?: number }
export interface CraftInfo { prop: Prop; form: Form; c: number; pos: V3; vel: V3; size: number; grow?: () => number; wait?: () => number }
export interface ImpactInfo { prop: Prop; form: Form; c: number; at: V3; r: number; dir?: V3; surface?: Surface; size?: number }
export interface CleaveInfo { at: V3; n: V3; from: V3; half: number; c: number; surface?: Surface }
export interface CueEvent { t: number; stage: Stage; name: string; prop: Prop | null; form: Form | null; c: number; x: number; y: number; z: number }
export interface Craft { info: CraftInfo; t: number; seed: number; from: V3; due: number[]; lamp: Lamp | null; last: V3; stop(): void; done: boolean }
interface Lamp { x: number; y: number; z: number; range: number; c: [number, number, number]; power: number; t: number; life: number; peak: number; v: number }
interface Act { shape: number; x: number; y: number; z: number; r: number; dir: V3; skin: Skin; t: number; wait: number; rise: number; hold: number; fade: number; len: number; seed: number; alpha: number; layers: number; sx: number; sz: number }
interface Trail { p: Puff & { rate: number; for: number }; x: number; z: number; w: number; l: number; rot: number; t: number; due: number; k: number; r: number; swirlAt: boolean }
interface Bent { x0: number; z0: number; x1: number; z1: number; r: number; flat: number; char: number; wet: number; t: number; life: number }
interface Later { t: number; f: () => void }
export interface Options { seed?: number; tier?: number; cell?: number }

const spot: Spot = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wait: 0, size: 1, tx: 0, tz: 0 };
const CUBE_LIVE = 2, CROWD = 0.5, BENT = 8;
/* 맞은 바닥에서 튀는 것: 성질과 상관없이 땅이 정한다 */
const DEBRIS: Record<Surface, Puff[]> = {
  grass: [{ at: 'up', art: 'cube', row: 'dirt', n: 11, v: [0.5, 1.2], size: [0.07, 0.2], life: [0.8, 1.4], g: -16, heat: [0.7, 0.4] }, { at: 'up', art: 'leaf', row: 'leaf', n: 6, v: [0.4, 0.9], size: [0.07, 0.13], life: [0.7, 1.2], g: -7, drag: 1.5, heat: [0.6, 0.4] }],
  stone: [{ at: 'up', art: 'cube', row: 'stone', n: 13, v: [0.5, 1.25], size: [0.07, 0.24], life: [0.9, 1.6], g: -17, heat: [0.8, 0.5] }, { at: 'low', art: 'smoke', row: 'dust', n: 4, v: [0.6, 1], size: [0.4, 0.7], grow: 1.7, life: [0.5, 1], drag: 3.5, alpha: 0.4, heat: [0.8, 0.5] }],
};
const CUT_SKIN: Skin = { row: 'cut', row2: 'cut', two: 0, cut: 0.1, streak: 1, crust: 0, soft: 0.3, flow: 0.6, heat: 1.1 };

export class SpellFx {
  group: any; u: Uniforms; layers: Layers; rng: Rng; time = 0; tier: Tier; tierAt: number;
  opts = { shake: true, flash: true, freeze: true }; // 사람이 끌 수 있는 것
  /* 부르는 쪽이 읽어 쓰는 느낌: hold 멈춤(초), shake 0~1, fov 더할 화각, drain 세상의 색이 빠진 정도 */
  feel = { hold: 0, shake: 0, fov: 0, drain: 0 };
  lamps: Lamp[] = []; crafts: Craft[] = []; acts: Act[] = []; trails: Trail[] = []; bents: Bent[] = []; later: Later[] = [];
  /* 풀이 눕고 타는 자리 (풀 셰이더가 읽는다): a = 시작 xz·끝 xz, b = 반지름·누움·그을음·젖음 */
  grassA: Float32Array = new Float32Array(BENT * 4); grassB: Float32Array = new Float32Array(BENT * 4);
  onCue: ((e: CueEvent) => void) | null = null;
  flashes: number[] = []; hits: number[] = []; floor = 0; ms = 0; stats = { impacts: 0, flashes: 0, softened: 0 };
  covers: { x: number; z: number; r: number; t: number }[] = []; keepK = [0, 0, 0, 0]; // covers: 방금 터진 자리, keepK: 적의 예고마다 테두리의 짙음
  full = false; gathering: GatherInfo | null = null; gatherT = 0; aiming: CleaveInfo | null = null; drainTo = 0; kick = 0; quake = 0; held = -9; room = 1; // room: 입자 예산이 얼마나 남았나 (1 넉넉, 0에 가까우면 새로 태어나는 것을 줄인다)

  constructor(o: Options = {}) {
    this.rng = new Rng(o.seed ?? 40417); this.tierAt = o.tier ?? 3; this.tier = TIERS[this.tierAt] as Tier; this.u = makeUniforms(o.cell ?? 128);
    const top = TIERS[3] as Tier; this.layers = new Layers(this.u, o.tier !== undefined && o.tier < 2 ? (TIERS[2] as Tier).sprites : top.sprites, o.tier !== undefined && o.tier < 2 ? (TIERS[2] as Tier).cubes : top.cubes, top.marks);
    this.group = new THREE.Group(); this.group.add(...this.layers.all.map(l => l.mesh), this.layers.veil);
  }
  setTier(i: number): void { this.tierAt = clamp(Math.round(i), 0, 3); this.tier = TIERS[this.tierAt] as Tier; }
  /* 세상의 빛. 화면 색에 곱하는 값이다 */
  setLight(amb: V3, sunDir: V3, sun: V3): void { this.u.uAmb!.value.copy(amb); this.u.uSun!.value.copy(sunDir); this.u.uSunC!.value.copy(sun); }
  hero(x: number, y: number, z: number, r = 0.55): void { this.u.uHero!.value.set(x, y, z, r); }
  /* 적의 예고가 놓인 자리 (많아야 넷, 줄이면 두 끝을 준다). 그 위에 온 바닥 그림과 연기는 비켜 준다. 다음에 다시 부를 때까지 이어진다 */
  warnings(list: { x0: number; z0: number; x1?: number; z1?: number; r: number }[]): void { for (let i = 0; i < 4; i++) { const q = list[i]; this.u.uKeepR!.value[i] = q ? q.r : 0; if (q) this.u.uKeep!.value[i].set(q.x0, q.z0, q.x1 ?? q.x0, q.z1 ?? q.z0); else this.keepK[i] = 0; } this.u.uKeepOn!.value.x = list.length ? 1 : 0; }
  reset(): void { for (const l of this.layers.all) l.reset(); this.lamps.length = this.crafts.length = this.acts.length = this.trails.length = this.bents.length = this.later.length = this.flashes.length = this.hits.length = this.covers.length = 0; this.keepK.fill(0); this.feel = { hold: 0, shake: 0, fov: 0, drain: 0 }; this.kick = this.quake = this.drainTo = 0; this.held = -9; this.gathering = this.aiming = null; }
  private cue(stage: Stage, name: string, prop: Prop | null, form: Form | null, c: number, p: V3): void { if (this.onCue) this.onCue({ t: this.time, stage, name, prop, form, c, x: p.x, y: p.y, z: p.z }); }
  private cues(stage: Stage, prop: Prop, form: Form, c: number, p: V3): void { const at = { x: p.x, y: p.y, z: p.z }; for (const q of cuesOf(stage, prop, form)) if (q.at === 0) this.cue(stage, q.name, prop, form, c, at); else if (q.at > 0) this.later.push({ t: q.at, f: () => this.cue(stage, q.name, prop, form, c, at) }); }

  /* ============================================================ 입자 하나를 적는 자리 ============================================================ */
  private sprite(at: number, x: number, y: number, z: number, wait: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, g: number, drag: number, art: number, row: number, swirl: number, stretch: number, h0: number, h1: number, roll: number, alpha: number, mode: number, radius: number, angle: number): void {
    const d = this.layers.sprites.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = grow; d[at + 10] = g; d[at + 11] = drag;
    d[at + 12] = art; d[at + 13] = row; d[at + 14] = swirl; d[at + 15] = stretch; d[at + 16] = h0; d[at + 17] = h1; d[at + 18] = roll; d[at + 19] = alpha; d[at + 20] = mode; d[at + 21] = radius; d[at + 22] = angle; d[at + 23] = this.floor;
  }
  private cube(at: number, x: number, y: number, z: number, wait: number, vx: number, vy: number, vz: number, life: number, size: number, tall: number, g: number, drag: number, row: number, h0: number, h1: number, mode: number, seed: number, tx: number, tz: number): void {
    const d = this.layers.cubes.data; d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = vx; d[at + 5] = vy; d[at + 6] = vz; d[at + 7] = life; d[at + 8] = size; d[at + 9] = tall; d[at + 10] = g; d[at + 11] = drag; d[at + 12] = row; d[at + 13] = h0; d[at + 14] = h1; d[at + 15] = mode; d[at + 16] = seed; d[at + 17] = tx; d[at + 18] = tz; d[at + 19] = this.floor;
  }
  /* 이번 프레임만 보이는 그림: 나이를 0.1초로 고정해 적는다 */
  private live(art: Art, frame: number, row: Row, x: number, y: number, z: number, size: number, heat: number, alpha: number, roll: number, mode = 0, vx = 0, vy = 0, vz = 0, stretch = 0): void {
    const at = this.layers.sprites.flash(); if (at < 0) return; this.sprite(at, x - vx * 0.1, y - vy * 0.1, z - vz * 0.1, -0.1, vx, vy, vz, 0.8, size, 1, 0, 0, ART[art] + 16 * frame, ROW[row], 0, stretch, heat, heat, roll, alpha, mode, 0, 0);
  }
  private liveCube(row: Row, x: number, y: number, z: number, size: number, heat: number, seed: number, tall = 1): void { const at = this.layers.cubes.flash(); if (at >= 0) this.cube(at, x, y, z, 0, 0, 0, 0, 1, size, tall, 0, 0, ROW[row], heat, heat, CUBE_LIVE, seed, 0, 0); }
  private body(shape: number, x: number, y: number, z: number, r: number, dir: V3, age: number, k: Skin, seed: number, alpha: number, grow: number, wipe: number, len: number, layer: number, side = 0): void {
    const l = this.layers.bodies[shape]!, at = l.flash(); if (at < 0) return; const d = l.data;
    d[at] = x; d[at + 1] = y; d[at + 2] = z; d[at + 3] = r; d[at + 4] = dir.x; d[at + 5] = dir.y; d[at + 6] = dir.z; d[at + 7] = age; d[at + 8] = ROW[k.row]; d[at + 9] = ROW[k.row2]; d[at + 10] = seed; d[at + 11] = alpha; d[at + 12] = k.cut; d[at + 13] = k.streak; d[at + 14] = k.crust; d[at + 15] = k.soft;
    d[at + 16] = grow; d[at + 17] = wipe; d[at + 18] = len; d[at + 19] = k.heat; d[at + 20] = k.two; d[at + 21] = k.flow; d[at + 22] = layer; d[at + 23] = side;
  }
  private mark(kind: number, row: Row, x: number, z: number, w: number, l: number, rot: number, life: number, alpha = 1, wait = 0): void {
    const m = this.layers.marks, at = m.spawn(this.time + wait + life), d = m.data; d[at] = x; d[at + 1] = this.floor + 0.045 + (m.born % 7) * 0.002; d[at + 2] = z; d[at + 3] = this.time + wait; d[at + 4] = w; d[at + 5] = l; d[at + 6] = rot; d[at + 7] = life; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = this.rng.next(); d[at + 11] = alpha;
  }
  private liveMark(kind: number, row: Row, x: number, z: number, r: number, rot: number, t: number, alpha: number, seed: number): void { const m = this.layers.marks, at = m.flash(); if (at < 0) return; const d = m.data; d[at] = x; d[at + 1] = this.floor + 0.07; d[at + 2] = z; d[at + 3] = this.time - t; d[at + 4] = r; d[at + 5] = r; d[at + 6] = rot; d[at + 7] = 1.0001; d[at + 8] = kind; d[at + 9] = ROW[row]; d[at + 10] = seed; d[at + 11] = alpha; }
  private lamp(p: V3, dy: number, range: number, c: [number, number, number], power: number, life: number, peak: number): Lamp { const l: Lamp = { x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.5), t: 0, life, peak, v: 0 }; this.lamps.push(l); return l; }

  /* 성질의 줄 하나를 형태의 자리에 놓는다. 스물여덟 가지가 모두 이 함수 하나에서 나온다 */
  private puff(p: Puff, form: Form, x: number, y: number, z: number, R: number, way: Way, k: number, whole = false): void {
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
      const art = ART[p.art as Art], frame = p.frame ?? Math.floor(r.next() * 4), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, at = this.layers.sprites.spawn(this.time + wait + life), alpha = p.alpha ?? 1;
      if (p.swirl) { const radius = Math.hypot(spot.x, spot.z), sp = Math.hypot(vx, vz) * 0.45; this.sprite(at, x, p.flat ? this.floor : py, z, wait, sp, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art + 16 * frame, ROW[p.row], p.swirl * r.in(0.75, 1.2), p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, radius, Math.atan2(spot.x, spot.z)); }
      else this.sprite(at, px, p.flat ? this.floor : py, pz, wait, vx, p.flat ? 0 : vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art + 16 * frame, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, alpha, mode, 0, 0);
    }
  }

  /* ============================================================ 1. 모으기: 부르는 쪽이 매 프레임 알려 주고, 끝나면 null을 준다 ============================================================ */
  gather(g: GatherInfo | null): void { if (g && !this.gathering) { this.gatherT = 0; this.full = false; this.cues('gather', g.prop, g.form, g.c, g.tip); } this.gathering = g; }
  private drawGather(dt: number): void {
    const g = this.gathering; if (!g) return; const E = ELEMENTS[g.prop], G = E.gather, T = this.time, c = g.c, tip = g.tip, t = this.gatherT += dt, n = Math.round(22 * this.tier.orbit * (0.45 + 0.55 * c)), inn = smooth(0, 0.15, t);
    if (c >= 0.999 && !this.full) { this.full = true; this.cue('gather', 'gather.full', g.prop, g.form, c, tip); const at = this.layers.sprites.spawn(T + 0.35); this.sprite(at, tip.x, tip.y, tip.z, 0, 0, 0, 0, 0.35, 0.13, 2.8, 0, 0, ART.ring, ROW[E.skin.row], 0, 0, 0.95, 0.5, 0, 0.7, 0, 0, 0); }
    const sx = g.dir.z, sz = -g.dir.x, spin = g.prop === 'wind' || g.prop === 'storm' ? 7.5 : g.prop === 'earth' || g.prop === 'lava' ? 2.6 : 4.4;
    for (let i = 0; i < n; i++) {
      const f = (T * (0.75 + 0.5 * c) + i * 0.618) % 1, odd = i % 3 === 2, back = g.prop === 'steam' && odd ? -1 : 1, a = i * 2.399 + (T * spin + f * 3) * back, far = (1 - f) * (0.24 + 0.42 * c) + 0.035; let x: number, y: number, z: number;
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
  private rim(prop: Prop, x: number, z: number, R: number, alpha: number, rise: number): void {
    const G = ELEMENTS[prop].gather, T = this.time, N = Math.round(18 * this.tier.orbit); for (let i = 0; i < N; i++) { const a = i / N * TAU + T * 0.7, odd = i % 3 === 2, art = odd ? G.art2 : G.art, row = odd ? G.row2 : G.row, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, y = this.floor + 0.5 + 0.1 * Math.sin(T * 5 + i * 2.1) + rise * ((i * 0.37) % 1); if (art === 'cube') this.liveCube(row, px, y, pz, (0.1 + 0.07 * alpha) * (0.7 + 0.6 * ((i * 0.61) % 1)), 0.75, (i * 0.31) % 1); else this.live(art, art === 'ring' ? 2 : i % 4, row, px, y, pz, art === 'spark' ? 0.17 : art === 'flame' ? 0.3 : art === 'ring' ? 0.42 : 0.17, 0.85, alpha, art === 'ring' ? a : 0, art === 'flame' ? 4 : 0); }
  }
  private liveLamps: Lamp[] = [];
  private lampLive(p: V3, dy: number, range: number, c: [number, number, number], power: number): void { this.liveLamps.push({ x: p.x, y: p.y + dy, z: p.z, range, c, power: power * (this.opts.flash ? 1 : 0.6), t: 0, life: 1, peak: 0, v: 1 }); }

  /* ============================================================ 2. 발사: 손끝에서 떠나는 순간 ============================================================ */
  launch(o: { prop: Prop; form: Form; c: number; tip: V3; dir: V3 }): void {
    const { prop, form, c, tip, dir } = o, E = ELEMENTS[prop], r = this.rng, S = this.layers.sprites; this.cues('cast', prop, form, c, tip); if (this.gathering) this.gathering = null;
    const ring = (size: number, wait: number, frame: number, row: Row, a: number): void => { const at = S.spawn(this.time + wait + 0.26); this.sprite(at, tip.x + dir.x * 0.25, tip.y + dir.y * 0.25, tip.z + dir.z * 0.25, wait, dir.x * 5, dir.y * 5, dir.z * 5, 0.26, size, 3.2, 0, 6, ART.ring + 16 * frame, ROW[row], 0, 0, 0.95, 0.35, r.next() * TAU, a, 3, 0, 0); };
    if (form === 'bolt' || form === 'blade') { const half = E.skin.two > 0.4; ring(0.16 + 0.12 * c, 0, form === 'blade' ? 2 : 1, half ? E.skin.row2 : E.skin.row, 0.9); if (c > 0.6) ring(0.1 + 0.08 * c, 0.05, 0, half ? E.skin.row : E.skin.row2, 0.7); } // 형태마다 다른 고리
    for (const p of E.shed) { const n = p.n * (0.2 + 0.32 * c) * (p.art === 'smoke' ? this.tier.smoke * 0.7 : this.tier.count); for (let i = 0; i < n; i++) this.shed(p, tip.x, tip.y, tip.z, 0.07 + 0.06 * c, 0.42 + 0.2 * c, dir.x * r.in(1, 6) + r.in(-1.3, 1.3), dir.y * r.in(1, 6) + r.in(-0.8, 1.4), dir.z * r.in(1, 6) + r.in(-1.3, 1.3), false); }
    if (E.glow > 0.05) { const at = S.spawn(this.time + 0.2); this.sprite(at, tip.x, tip.y, tip.z, 0, dir.x * 2, dir.y * 2, dir.z * 2, 0.2, 0.55 + 0.45 * c, 1.3, 0, 3, ART.glow, ROW[E.skin.row], 0, 0, 0.7, 0.5, 0, E.glow * 0.6 * (this.opts.flash ? 1 : 0.5), 0, 0, 0); }
    if (E.lightK > 0) this.lamp(tip, 0, 7, E.light, E.lightK * (1 + 1.2 * c), 0.26, 0.03);
  }
  /* 몸에서 떨어져 나오는 것 하나 */
  private shed(p: Puff, x: number, y: number, z: number, spread: number, fat: number, vx: number, vy: number, vz: number, swirl: boolean, cx = 0, cz = 0): void {
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * fat, h = p.heat || [0.8, 0.5], wait = p.wait ? r.in(p.wait[0], p.wait[1]) : 0, a = r.next() * TAU, b = r.in(-1, 1), q = Math.sqrt(1 - b * b) * spread, v = p.v ? r.in(p.v[0], p.v[1]) * 2.2 : 0.3; x += Math.sin(a) * q; y = Math.max(this.floor + 0.06, y + b * spread); z += Math.cos(a) * q; vx += Math.sin(a) * v; vy += b * v; vz += Math.cos(a) * v;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + wait + life), x, y, z, wait, vx, vy, vz, life, size, 1, p.g ?? -10, p.drag ?? 0.4, ROW[p.row], h[0], h[1], 0, r.next(), 0, 0); return; }
    const at = this.layers.sprites.spawn(this.time + wait + life), art = ART[p.art as Art] + 16 * (p.frame ?? Math.floor(r.next() * 4)), mode = p.stretch ? 1 : p.upright ? 4 : 0;
    if (swirl && p.swirl) this.sprite(at, cx, y, cz, wait, 0.5, vy, 0, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], p.swirl, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, Math.hypot(x - cx, z - cz), Math.atan2(x - cx, z - cz));
    else this.sprite(at, x, y, z, wait, vx, vy, vz, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.5, art, ROW[p.row], 0, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, 0, 0);
  }

  /* ============================================================ 3. 날아감: 자리(pos)는 부르는 쪽이 움직인다. 끝나면 stop() ============================================================ */
  craft(info: CraftInfo): Craft {
    const E = ELEMENTS[info.prop], p = info.pos, c: Craft = { info, t: 0, seed: this.rng.next(), from: { x: p.x, y: p.y, z: p.z }, last: { x: p.x, y: p.y, z: p.z }, due: E.shed.map(() => this.rng.next()), lamp: null, done: false, stop: () => { if (!c.done) { c.done = true; this.endCraft(c); } } };
    this.crafts.push(c); this.cues('fly', info.prop, info.form, info.c, p); return c;
  }
  private endCraft(c: Craft): void { // 칼날이 지나간 줄은 길게 남는다
    const { form, prop, pos, size } = c.info; if (form !== 'blade' || pos.y > this.floor + 2.4) return; const E = ELEMENTS[prop], dx = pos.x - c.from.x, dz = pos.z - c.from.z, l = Math.hypot(dx, dz); if (l < 3) return;
    const cut = Math.min(3, l * 0.2), half = (l - cut) / 2, x = c.from.x + dx / l * (cut + half), z = c.from.z + dz / l * (cut + half), rot = Math.atan2(dx, dz), w = size * 0.36; this.mark(E.mark.kind === MARK.whorl ? MARK.scorch : E.mark.kind, E.mark.row, x, z, w, half, rot, E.mark.life * 0.7, 0.72); this.bend(c.from.x + dx / l * cut, c.from.z + dz / l * cut, pos.x, pos.z, w * 1.25, E.mark.grass, E.mark.life * 0.75);
    for (const p of E.linger) this.trails.push({ p, x, z, w: w * 0.7, l: half, rot, t: 0, due: 0, k: 0.7, r: 1.5, swirlAt: false });
  }
  private drawCraft(c: Craft, dt: number): void {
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
      const f = E.shed[0]!; c.due[0]! += dt * f.n * 0.7 * (0.3 + w) * S.count; while (c.due[0]! > 1) { c.due[0]! -= 1; const a = this.rng.next() * TAU, q = Math.sqrt(this.rng.next()) * R * 0.75; this.shed(f, p.x + Math.sin(a) * q, this.floor + 0.12, p.z + Math.cos(a) * q, 0.08, 0.75, 0, 0.8 + 2 * w, 0, false); }
      if (E.lightK > 0) this.lampLive(p, 0.6, 4 + R, E.light, E.lightK * 1.3 * w * w); this.rim(o.prop, p.x, p.z, R * (1.05 - 0.25 * w), 0.6 + 0.4 * w, 0.2 + 1.1 * w * w); this.press(p.x, p.z, R * (0.35 + 0.65 * w), 0.85 * smooth(0, 0.25, w)); c.last.x = p.x; c.last.z = p.z; return;
    }
    if (E.lightK > 0) this.lampLive(p, o.form === 'whirl' ? 1.7 : 0.1, o.form === 'whirl' ? 7.5 : 7, E.light, E.lightK * (o.form === 'whirl' ? 1.1 * (o.grow ? o.grow() : 1) : 1 + 0.9 * o.c));
    E.shed.forEach((q, i) => {
      c.due[i]! += dt * q.n * rate * k * 1.7 * this.room * (q.art === 'smoke' ? S.smoke : S.count); let guard = 14;
      while (c.due[i]! > 1 && guard-- > 0) {
        c.due[i]! -= 1; const f = this.rng.next(); let x = mix(c.last.x, p.x, f), y = mix(c.last.y, p.y, f), z = mix(c.last.z, p.z, f), s = spread;
        if (o.form === 'blade') { const a = this.rng.in(-1.25, 1.25), e = (Math.cos(a) - 0.5) * R, g = Math.sin(a) * R * 1.12; x += d.x * e + d.z * g; z += d.z * e - d.x * g; s = R * 0.08; }
        if (o.form === 'whirl') { const a = this.rng.next() * TAU, h = this.rng.next(), e = R * (0.35 + 0.6 * h); x = p.x + Math.sin(a) * e; z = p.z + Math.cos(a) * e; this.shed(q, x, this.floor + 0.15 + h * 4.2, z, 0.1, fat, Math.cos(a) * 4 + Math.sin(a) * 1.8, 0.8, -Math.sin(a) * 4 + Math.cos(a) * 1.8, true, p.x, p.z); }
        else this.shed(q, x, y, z, s, fat, o.vel.x * 0.05, o.vel.y * 0.05, o.vel.z * 0.05, false);
      }
      if (guard <= 0) c.due[i] = 0;
    }); c.last.x = p.x; c.last.y = p.y; c.last.z = p.z;
  }
  private orbiter(prop: Prop, i: number, x: number, y: number, z: number, a: number, seed: number): void { // 회오리를 도는 것: 성질의 모으기 짝을 크게 쓴다
    const G = ELEMENTS[prop].gather, odd = i % 3 === 2, vx = Math.cos(a) * -7, vz = Math.sin(a) * 7;
    if (prop === 'earth') this.liveCube(odd ? 'earth' : 'stone', x, y, z, 0.13 + 0.24 * ((i * 0.37) % 1), 0.7, (i * 0.29 + seed) % 1);
    else if (prop === 'lava') this.liveCube('lava', x, y, z, 0.12 + 0.19 * ((i * 0.37) % 1), 0.2 + 0.75 * ((i * 0.53 + this.time * 0.7) % 1), (i * 0.29 + seed) % 1);
    else if (prop === 'fire') this.live('flame', i % 4, 'fire', x, y, z, 0.32 + 0.24 * ((i * 0.37) % 1), 0.85, 0.95, i, 4);
    else if (prop === 'storm') { if (odd) this.live('ring', 2, 'wind', x, y, z, 0.85, 0.9, 0.8, a * 2, 0); else if (i % 13 === 4) this.live('bolt', i % 4, 'volt', x, y, z, 0.9, 0.9, 0.75 * smooth(0.55, 0.75, Math.sin(this.time * 5 + i * 1.3)), i, 0); else this.live('flame', i % 4, 'storm', x, y, z, 0.3 + 0.22 * ((i * 0.37) % 1), 0.9, 0.95, i, 4); }
    else if (prop === 'steam') this.live(odd ? 'drop' : 'smoke', i % 4, odd ? 'water' : 'steam', x, y, z, odd ? 0.13 : 0.6, 0.85, odd ? 0.9 : 0.5, i + this.time * 0.4, odd ? 1 : 0, vx, 0, vz, 0.8);
    else if (prop === 'water') this.live('drop', i % 4, 'water', x, y, z, 0.2 + 0.1 * (i % 3), 0.85, 0.95, 0, 1, vx, 1, vz, 1.4);
    else this.live(odd ? 'ring' : (G.art as Art), odd ? 2 : i % 4, odd ? 'wind' : 'leaf', x, y, z, odd ? 0.95 : 0.19, 0.85, odd ? 0.75 : 1, a * (odd ? 2 : 1) + i, 0);
  }

  /* ============================================================ 4·5. 착탄과 남는 흔적 ============================================================ */
  /* 큰 번쩍임은 어느 1초 안에서도 셋까지. 넘치면 빛이 부드럽게 오르기만 한다 */
  private mayFlash(): boolean { const t = this.time; while (this.flashes.length && t - this.flashes[0]! > 1.02) this.flashes.shift(); if (!this.opts.flash || this.flashes.length >= 3) { this.stats.softened++; return false; } this.flashes.push(t); this.stats.flashes++; return true; }
  impact(o: ImpactInfo): void {
    const { prop, form, c, at, r: R } = o, E = ELEMENTS[prop], F = FORMS[form], size = o.size ?? 1, surface = o.surface ?? 'grass', whole = size >= 1; const l = o.dir ? Math.hypot(o.dir.x, o.dir.z) || 1 : 1, way = { x: o.dir ? o.dir.x / l : 0, z: o.dir ? o.dir.z / l : 1 }; this.stats.impacts++;
    while (this.hits.length && this.time - this.hits[0]! > CROWD) this.hits.shift(); const crowd = 1 / (1 + 0.28 * this.hits.length); this.hits.push(this.time); // 한꺼번에 많이 터지면 하나하나를 덜 그린다
    const k = (0.42 + 0.58 * c) * size * crowd, ground = at.y < this.floor + 2.2, y = form === 'erupt' || form === 'whirl' ? this.floor + 0.2 : Math.max(this.floor + 0.35, at.y), up = form === 'erupt';
    this.cues('hit', prop, form, c, at); for (const p of E.hit) if (p.at !== 'root' || ground && whole) this.puff(p, form, at.x, y, at.z, R, way, k); if (ground) for (const p of DEBRIS[surface]) this.puff(p, form, at.x, y, at.z, R, way, k * (prop === 'wind' || prop === 'steam' ? 0.5 : 1));
    /* 빛과 번쩍임 */
    const flash = this.mayFlash(), S = this.layers.sprites, peak = flash ? 0.08 : 0.3, dim = flash ? 1 : 0.45, rise = up ? 1.6 : 0.3;
    if (E.lightK > 0) this.lamp({ x: at.x, y, z: at.z }, 0.4 + rise * 0.6, 4.5 + R * 2.1, E.light, E.lightK * (1.3 + 2 * c) * size * dim, form === 'blade' ? 0.36 : up ? 0.95 : 0.66, peak);
    if (E.glow > 0) { const glow = (s: number, a: number, life: number, h: number, grow: number): void => { const i = S.spawn(this.time + life); this.sprite(i, at.x, y + rise, at.z, 0, 0, 0, 0, life, s, grow, 0, 0, ART.glow, ROW[E.skin.row], 0, 0, h, h * 0.7, 0, a, 0, 0, 0); }; glow(R * 1.05, 0.5 * E.glow * size * dim, 0.5, 0.55, 1.3); if (flash) glow(R * 0.42, 0.62 * E.glow * size, 0.14, 0.8, 1.6); }
    /* 솟는 몸 */
    const bodyUp = (r: number, len: number, wait: number, hold: number, fade: number, alpha: number): void => { this.acts.push({ shape: SHAPE.column, x: at.x, y: this.floor - 0.05, z: at.z, r, dir: { x: 0, y: 1, z: 0 }, skin: E.skin, t: 0, wait, rise: 0.13, hold, fade, len, seed: this.rng.next(), alpha, layers: this.tier.body2 ? 2 : 1, sx: 0, sz: 0 }); };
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
  private pressed: number[][] = []; private press(x: number, z: number, r: number, flat: number): void { if (this.pressed.length < 4) this.pressed.push([x, z, r, flat]); }
  /* 우리 효과가 적의 예고를 덮는 동안: 그 둘레에 짙은 테두리를 두르고 풀을 눕혀 경계가 읽히게 한다. 덮지 않으면 게임의 예고 그대로다 */
  private guard(dt: number): void {
    this.u.uKeepOn!.value.y = this.floor; for (let i = this.covers.length - 1; i >= 0; i--) if ((this.covers[i]!.t -= dt) <= 0) this.covers.splice(i, 1);
    for (let i = 0; i < 4; i++) {
      const r = this.u.uKeepR!.value[i] as number; if (r <= 0) continue; const q = this.u.uKeep!.value[i], dx = q.z - q.x, dz = q.w - q.y, dd = Math.max(dx * dx + dz * dz, 1e-4), near = (x: number, z: number, R: number): boolean => { const t = clamp(((x - q.x) * dx + (z - q.y) * dz) / dd, 0, 1); return Math.hypot(x - q.x - dx * t, z - q.y - dz * t) < R + (dd > 0.1 ? 0 : r); }; // 길게 뻗은 예고는 줄 위에 닿을 때만
      const on = this.covers.some(c => near(c.x, c.z, c.r)) || this.crafts.some(c => !c.done && (c.info.form === 'whirl' || c.info.form === 'erupt') && near(c.info.pos.x, c.info.pos.z, c.info.size)), k = this.keepK[i] = mix(this.keepK[i]!, on ? 1 : 0, 1 - Math.exp(-dt * (on ? 28 : 5))); if (k < 0.02) continue;
      const at = this.layers.edges.flash(); if (at >= 0) { const d = this.layers.edges.data; d[at] = q.x; d[at + 1] = this.floor + 0.08; d[at + 2] = q.y; d[at + 3] = this.time; d[at + 4] = q.z; d[at + 5] = q.w; d[at + 6] = r; d[at + 7] = k; } if (dd < 0.1) this.press(q.x, q.y, r + 0.25, 0.9 * k); // 길게 뻗은 예고의 풀은 두고 테두리만 두른다: 넓은 띠가 갑자기 드러나지 않게
    }
  }
  private bend(x0: number, z0: number, x1: number, z1: number, r: number, g: { flat: number; char: number; wet: number }, life: number): void { if (this.bents.length >= BENT) this.bents.shift(); this.bents.push({ x0, z0, x1, z1, r, ...g, t: 0, life }); }

  /* ============================================================ 가르기: 정적 뒤의 한 번 ============================================================
     cleaveAim: 겨누는 동안 매 프레임 (색이 빠지고 선만 빛난다). cleaveCut: 벤 순간. 미끄러지는 물체는 부르는 쪽이 움직인다 */
  cleaveAim(o: CleaveInfo | null): void { if (o && !this.aiming) this.cue('gather', CLEAVE_CUES.aim, null, null, o.c, o.from); this.aiming = o; this.drainTo = o ? 0.35 + 0.6 * o.c : 0; }
  private cutLine(o: CleaveInfo): { d: V3; f: V3 } { // d: 베는 줄의 방향, f: 앞쪽 (둘 다 벨 면 위에 있다)
    const x = o.at.x - o.from.x, y = o.at.y - o.from.y, z = o.at.z - o.from.z, l = Math.hypot(x, y, z) || 1, k = (x * o.n.x + y * o.n.y + z * o.n.z) / l, f = { x: x / l - o.n.x * k, y: y / l - o.n.y * k, z: z / l - o.n.z * k }, m = Math.hypot(f.x, f.y, f.z) || 1; f.x /= m; f.y /= m; f.z /= m; const d = { x: o.n.y * f.z - o.n.z * f.y, y: o.n.z * f.x - o.n.x * f.z, z: o.n.x * f.y - o.n.y * f.x }; if (d.y < 0) { d.x = -d.x; d.y = -d.y; d.z = -d.z; } return { d, f };
  }
  private seam(o: CleaveInfo, d: V3, f: V3, back: number, len: number, wide: number, alpha: number, wipe: number, t: number): void { this.body(SHAPE.sheet, o.at.x - f.x * back, o.at.y - f.y * back, o.at.z - f.z * back, wide, d, t, CUT_SKIN, 0.2, alpha, 1, wipe, len, f.x, f.z); }
  cleaveCut(o: CleaveInfo): void {
    const { d, f } = this.cutLine(o), r = this.rng, S = this.layers.sprites, H = o.half, T = this.tier.count; this.aiming = null; this.cue('cast', CLEAVE_CUES.cut, null, null, o.c, o.at); this.feel.drain = Math.max(this.feel.drain, 0.9); this.drainTo = 1;
    /* 0.07초: 한 줄이 지나간다. 0.30초까지: 아무 일도 일어나지 않는다. 그다음 단면이 빛나고 늦게 미끄러진다 */
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: H * 0.62, dir: d, skin: CUT_SKIN, t: 0, wait: 0, rise: 0.05, hold: 0.06, fade: 0.2, len: H * 2.5, seed: 0.2, alpha: 0.85, layers: 1, sx: f.x, sz: f.z });
    this.acts.push({ shape: SHAPE.sheet, x: o.at.x, y: o.at.y, z: o.at.z, r: 0.1, dir: d, skin: { ...CUT_SKIN, heat: 1.4, cut: 0, soft: 0.5 }, t: 0, wait: 0.03, rise: 0.04, hold: 0.46, fade: 0.4, len: H * 2.9, seed: 0.6, alpha: 1, layers: 1, sx: f.z, sz: -f.x });
    for (let i = 0; i < 12 * T; i++) { const u = r.in(-1, 1) * H, life = r.in(0.1, 0.2), at = S.spawn(this.time + life); this.sprite(at, o.at.x + d.x * u, o.at.y + d.y * u, o.at.z + d.z * u, 0, d.x * 14 * Math.sign(u), d.y * 14 * Math.sign(u), d.z * 14 * Math.sign(u), life, 0.05, 1, 0, 3, ART.spark + 16, ROW.cut, 0, 4, 1, 0.6, 0, 1, 1, 0, 0); }
    this.lamp(o.at, 0, 6, [0.72, 0.6, 1], 0.9, 0.55, 0.06);
    this.later.push({ t: 0.08, f: () => this.cue('fly', CLEAVE_CUES.still, null, null, o.c, o.at) });
    this.later.push({ t: 0.3, f: () => {
      this.cue('hit', CLEAVE_CUES.slide, null, null, o.c, o.at); this.drainTo = 0; if (o.c >= 0.95) this.quake = Math.max(this.quake, 0.45);
      const dust = (n: number, art: Art | 'cube', row: Row, s0: number, s1: number, v: number, life: number, g: number, heat: number, alpha: number): void => { for (let i = 0; i < n * T; i++) { const u = r.in(-1, 1), w = r.in(-0.5, 0.5), x = o.at.x + d.x * u * H * 0.62 + f.x * w, y = Math.max(this.floor + 0.1, o.at.y + d.y * u * H * 0.62 + f.y * w), z = o.at.z + d.z * u * H * 0.62 + f.z * w, side = r.sign() * v * r.in(0.3, 1), wait = r.next() * 0.3, L = life * r.in(0.6, 1.2), vx = o.n.x * side + r.in(-0.4, 0.4), vy = o.n.y * side + r.in(-0.2, 0.7), vz = o.n.z * side + r.in(-0.4, 0.4); if (art === 'cube') this.cube(this.layers.cubes.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), 1, g, 0.5, ROW[row], heat, heat * 0.8, 0, r.next(), 0, 0); else this.sprite(S.spawn(this.time + wait + L), x, y, z, wait, vx, vy, vz, L, r.in(s0, s1), art === 'smoke' ? 1.9 : 1, g, 1.4, ART[art] + 16 * Math.floor(r.next() * 4), ROW[row], 0, art === 'spark' ? 0.6 : 0, heat, heat * 0.5, r.next() * TAU, alpha, art === 'spark' ? 1 : 0, 0, 0); } };
      dust(9, 'smoke', o.surface === 'grass' ? 'dust' : 'dust', 0.22, 0.42, 1.1, 1.1, -0.5, 0.95, 0.42); dust(16, 'cube', 'stone', 0.04, 0.1, 1.6, 1.1, -11, 0.85, 1); dust(16, 'spark', 'cut', 0.025, 0.05, 0.8, 1.2, 0.35, 0.95, 0.9);
    } });
    this.later.push({ t: 0.75, f: () => this.cue('trace', CLEAVE_CUES.trace, null, null, o.c, o.at) });
    /* 벤 면이 바닥과 만나는 줄 */
    const gx = -o.n.z, gz = o.n.x, gl = Math.hypot(gx, gz), off = gl > 0.25 ? (o.at.y - this.floor) * o.n.y / gl : 9; if (Math.abs(off) < H * 0.9) { const X = o.at.x + o.n.x / gl * off, Z = o.at.z + o.n.z / gl * off, L = Math.sqrt(H * H - off * off); this.mark(MARK.seam, 'cut', X, Z, 0.45, L, Math.atan2(gx, gz), 9, 1, 0.05); this.bend(X - gx / gl * L, Z - gz / gl * L, X + gx / gl * L, Z + gz / gl * L, 0.22, { flat: 0.9, char: 0, wet: 0 }, 7); }
  }

  /* ============================================================ 매 프레임. dt는 느리게 보기까지 곱한 시간, wall은 진짜 시간 ============================================================ */
  update(dt: number, wall = dt): void {
    const t0 = performance.now(); this.time += dt; this.u.uTime!.value = this.time; this.liveLamps.length = 0; this.pressed.length = 0; const live = this.counts(), most = this.tier.most; this.room = clamp((most * 0.94 - live.sprites - live.cubes) / (most * 0.5), 0, 1);
    for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]!; if ((q.t -= dt) <= 0) { this.later.splice(i, 1); q.f(); } }
    for (let i = this.crafts.length - 1; i >= 0; i--) { const c = this.crafts[i]!; if (c.done) { this.crafts.splice(i, 1); continue; } this.drawCraft(c, dt); }
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i]!; a.t += dt; const t = a.t - a.wait; if (t < 0) continue; if (t > a.rise + a.hold + a.fade) { this.acts.splice(i, 1); continue; } const g = 1 - Math.pow(1 - clamp(t / a.rise, 0, 1), 2.2), w = clamp((t - a.rise - a.hold) / a.fade, 0, 1), slump = a.shape === SHAPE.column ? 1 - 0.3 * w * w : 1;
      if (a.shape === SHAPE.sheet) this.body(a.shape, a.x, a.y, a.z, a.r * (1 - 0.6 * w), a.dir, t, a.skin, a.seed, a.alpha * (1 - w), 1, w * 0.4, a.len * g, a.sx, a.sz); else { if (a.layers > 1) this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, t, { ...a.skin, cut: a.skin.cut * 0.4, heat: a.skin.heat * 1.25 }, a.seed + 0.4, a.alpha, g * slump, w * 1.25, a.len, 1); this.body(a.shape, a.x, a.y, a.z, a.r, a.dir, t, { ...a.skin, cut: a.skin.cut * 0.85 }, a.seed, a.alpha, g * slump, w, a.len, 0); }
    }
    for (let i = this.trails.length - 1; i >= 0; i--) { // 흔적에서 이따금 피어나는 것
      const q = this.trails[i]!; q.t += dt; if (q.t < 0) continue; if (q.t > q.p.for) { this.trails.splice(i, 1); continue; } q.due += dt * q.p.rate * q.k * this.room * (1 - 0.7 * q.t / q.p.for) * (q.p.art === 'smoke' ? this.tier.smoke : this.tier.count);
      while (q.due > 1) { q.due -= 1; const r = this.rng, a = r.next() * TAU, s = Math.sqrt(r.next()), u = Math.sin(a) * s * q.w, v = q.l > q.w ? r.in(-1, 1) * q.l : Math.cos(a) * s * q.w, x = u * Math.cos(q.rot) + v * Math.sin(q.rot), z = -u * Math.sin(q.rot) + v * Math.cos(q.rot); this.one(q.p, q.x + x, q.z + z, q.r, q.swirlAt ? q : null, x, z); }
    }
    this.drawGather(dt); this.guard(dt);
    if (this.aiming) { const { d, f } = this.cutLine(this.aiming), H = this.aiming.half, c = this.aiming.c; this.seam(this.aiming, d, f, 0, H * 2.7 * (0.35 + 0.65 * c), 0.05 + 0.03 * c, 0.7 + 0.3 * c, 0, this.time); for (let i = 0; i < 8 * this.tier.orbit; i++) { const q = (this.time * 0.9 + i * 0.618) % 1, s = i % 2 ? 1 : -1, u = s * H * 1.3 * (1 - q) * (0.35 + 0.65 * c); this.live('spark', 1, 'cut', this.aiming.at.x + d.x * u, this.aiming.at.y + d.y * u, this.aiming.at.z + d.z * u, 0.05, 0.95, q, 0, 1, d.x * -s * 6, d.y * -s * 6, d.z * -s * 6, 3); } }
    this.stepLamps(dt); this.stepBents(dt); this.stepFeel(wall); this.layers.veil.visible = this.feel.drain > 0; this.layers.veil.material.uniforms.uK.value = this.feel.drain * (this.opts.flash ? 0.52 : 0.3); this.layers.flush(this.time); this.ms = performance.now() - t0;
  }
  private one(p: Puff, x: number, z: number, R: number, around: { x: number; z: number } | null, ox: number, oz: number): void { // 흔적의 입자 하나
    const r = this.rng, life = r.in(p.life[0], p.life[1]), size = r.in(p.size[0], p.size[1]) * Math.pow(R / 3, 0.45), h = p.heat || [0.8, 0.5], v = p.v ? r.in(p.v[0], p.v[1]) * 4 : 0, a = r.next() * TAU, vy = p.lift ? p.lift * r.in(1.6, 3.4) : 0.1, y = this.floor + 0.08;
    if (p.art === 'cube') { this.cube(this.layers.cubes.spawn(this.time + life), x, y, z, 0, Math.sin(a) * v, vy, Math.cos(a) * v, life, size, 1, p.g ?? -10, 0.4, ROW[p.row], h[0], h[1], 0, r.next(), 0, 0); return; }
    const at = this.layers.sprites.spawn(this.time + life), art = ART[p.art as Art] + 16 * (p.frame ?? Math.floor(r.next() * 4)), mode = p.flat ? 2 : p.upright ? 4 : p.stretch ? 1 : 0, sw = around && p.swirl ? p.swirl : 0;
    this.sprite(at, sw ? around!.x : x, y, sw ? around!.z : z, 0, sw ? v * 0.3 : Math.sin(a) * v, p.flat ? 0 : vy, sw ? 0 : Math.cos(a) * v, life, size, p.grow ?? 1, p.g ?? 0, p.drag ?? 0.4, art, ROW[p.row], sw, p.stretch ?? 0, h[0], h[1], r.next() * TAU, p.alpha ?? 1, mode, sw ? Math.hypot(ox, oz) : 0, sw ? Math.atan2(ox, oz) : 0);
  }
  private stepLamps(dt: number): void { // 가장 센 몇 개만 세상을 비춘다. 0번은 게임의 지팡이 빛 자리라 건드리지 않는다
    for (let i = this.lamps.length - 1; i >= 0; i--) { const l = this.lamps[i]!; l.t += dt; if (l.t >= l.life) { this.lamps.splice(i, 1); continue; } l.v = l.t < l.peak ? smooth(0, l.peak, l.t) : Math.pow(1 - (l.t - l.peak) / (l.life - l.peak), 1.7); }
    const all = this.lamps.concat(this.liveLamps).sort((a, b) => b.power * b.v - a.power * a.v), V = this.u.uL!.value, C = this.u.uLc!.value; for (let i = 1; i < 4; i++) { const l = i <= this.tier.lights ? all[i - 1] : undefined; if (!l) { C[i].set(0, 0, 0); continue; } V[i].set(l.x, l.y, l.z, l.range); const k = l.power * l.v; C[i].set(l.c[0] * k, l.c[1] * k, l.c[2] * k); }
  }
  private stepBents(dt: number): void { for (let i = this.bents.length - 1; i >= 0; i--) { const b = this.bents[i]!; b.t += dt; if (b.t > b.life) this.bents.splice(i, 1); } this.grassB.fill(0); this.bents.forEach((b, i) => { const k = smooth(0, 0.14, b.t), back = 1 - smooth(b.life * 0.55, b.life, b.t); this.grassA.set([b.x0, b.z0, b.x1, b.z1], i * 4); this.grassB.set([b.r, b.flat * k * back, b.char * k * back, b.wet * k * back], i * 4); }); this.pressed.forEach((q, j) => { const i = BENT - 1 - j; if (this.bents.length > i) return; this.grassA.set([q[0]!, q[1]!, q[0]!, q[1]!], i * 4); this.grassB.set([q[2]!, q[3]!, 0, 0], i * 4); }); }
  private stepFeel(dt: number): void {
    const f = this.feel; f.hold = Math.max(0, f.hold - dt); if (f.hold <= 0) { this.quake = Math.max(0, this.quake - dt / 0.25); this.kick = Math.max(0, this.kick - dt); } f.shake = this.opts.shake ? this.quake * this.quake : 0; f.fov = this.opts.shake ? 4 * Math.pow(this.kick / 0.4, 2) : 0;
    const to = this.drainTo; f.drain += (to - f.drain) * (1 - Math.exp(-dt * (to > f.drain ? 16 : 4.5))); if (f.drain < 0.003) f.drain = 0;
  }
  /* 화면 흔들림: 화면 높이의 몫(가로, 세로). 흔들림을 껐으면 0 */
  shakeAt(t: number): [number, number] { const k = this.feel.shake * 0.014; return [k * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1) * 0.4), k * (Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 131) * 0.4)]; }
  /* 지금 화면에 있는 입자의 어림수 */
  counts(): { sprites: number; cubes: number; marks: number; calls: number } { const n = (l: { data: Float32Array; stride: number; mesh: any; geo: any }): number => { let k = 0; if (l.mesh.visible) for (let i = 0; i < l.geo.instanceCount; i++) { const a = this.time - l.data[i * l.stride + 3]!; if (a >= 0 && a < l.data[i * l.stride + 7]!) k++; } return k; }; return { sprites: n(this.layers.sprites), cubes: n(this.layers.cubes), marks: n(this.layers.marks), calls: this.layers.drawn }; }
}

/* 스스로 줄이기: 진짜 프레임 시간을 받아 단계를 내리고 올린다. 느린 프레임이 1.2초 이어지면 한 단계 내리고, 6초 동안 넉넉하면 올린다 */
export class Governor {
  slow = 0; ok = 0; avg = 16; budget: number; low: number; high: number;
  constructor(budget: number, low = 0, high = 3) { this.budget = budget; this.low = low; this.high = high; }
  step(ms: number, tier: number): number { if (ms > 250) return tier; this.avg += (ms - this.avg) * 0.08; const s = ms / 1000; if (this.avg > this.budget * 1.12) { this.slow += s; this.ok = 0; } else if (this.avg < this.budget * 0.8) { this.ok += s; this.slow = 0; } else this.slow = this.ok = 0; if (this.slow > 1.2) { this.slow = 0; return Math.max(this.low, tier - 1); } if (this.ok > 6) { this.ok = 0; return Math.min(this.high, tier + 1); } return tier; }
}
