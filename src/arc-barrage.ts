/* 황금 마법진 집중 포격의 그림. 규칙(src/arc-barrage-rules.ts)이 정한 시각과 자리를 층(src/arc-kit.ts)에 놓는다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않으므로 어디서 멈추거나 끊어도 남는 것이 없다.
   세계에 미치는 것(빛, 어두워지는 정도, 눕는 풀)은 직접 바꾸지 않고 Air로 돌려준다. 게임이 제 방식으로 섞는다. */
import ArcScore from './arc-score.ts';
import ArcBarrageRules from './arc-barrage-rules.ts';
import ArcKit from './arc-kit.ts';
import type { Gate, Grade, Shot, Stage, V3 } from './arc-barrage-rules.ts';
import type { ArcKitBox, Detail } from './arc-kit.ts';

const { smooth, out, into, settle, swell, windDown, clamp, mix } = ArcScore, { GRADES, T, leaves, lands, muzzle } = ArcBarrageRules, TAU = Math.PI * 2;
export interface Lamp { x: number; y: number; z: number; range: number; k: number }
/* dim: 하늘과 햇빛이 어두워지는 정도(0~1), veil: 화면을 누르는 어둠(0~1), press: 눕는 풀 [x, z, 반지름, 눕는 정도, 그을음] */
export interface Air { lamps: Lamp[]; dim: number; veil: number; press: [number, number, number, number, number][] }

function detail(grade: Grade): Detail { const G = GRADES[grade]; return { depth: G.depth, cloud: G.cloud, seals: G.gates * 3 + 8, hoops: G.hoops + 8, beams: G.beams + 3, ribbons: 8 + G.ribbon * 26, flares: G.beams * 2 + 16, decals: G.beams * 2 + 2, motes: G.motes * 4, lances: G.lances, rings: Math.ceil(G.lances * (G.rings + 1.3)) + 90, sheet: G.sheet }; }

const add = (a: V3, b: V3, k: number): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
type Quat = [number, number, number, number];
/* 세 축에서 사원수로 */
function basis(X: V3, Y: V3, Z: V3): Quat {
  const t = X.x + Y.y + Z.z; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(Y.z - Z.y) / s, (Z.x - X.z) / s, (X.y - Y.x) / s, s / 4]; }
  if (X.x > Y.y && X.x > Z.z) { const s = Math.sqrt(1 + X.x - Y.y - Z.z) * 2; return [s / 4, (Y.x + X.y) / s, (Z.x + X.z) / s, (Y.z - Z.y) / s]; }
  if (Y.y > Z.z) { const s = Math.sqrt(1 + Y.y - X.x - Z.z) * 2; return [(Y.x + X.y) / s, s / 4, (Z.y + Y.z) / s, (Z.x - X.z) / s]; }
  const s = Math.sqrt(1 + Z.z - X.x - Y.y) * 2; return [(Z.x + X.z) / s, (Z.y + Y.z) / s, s / 4, (X.y - Y.x) / s];
}
const facing = (n: V3, side: V3): Quat => { const X = unit(cross(cross(n, side), n)); return basis(X, cross(n, X), n); };
/* n을 두 축으로 기울인다 */
const lean = (n: V3, X: V3, Y: V3, a: number, b: number): V3 => unit(add(add(n, X, Math.tan(a)), Y, Math.tan(b)));

class Barrage {
  readonly stage: Stage; private kit: ArcKitBox; private tip: () => V3; private fired: Shot[][]; private rung: number;
  /* 살아 있는 입자의 가장 많은 수 (상한 검사와 표시에 쓴다) */
  readonly most: number;
  constructor(kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number }) {
    this.kit = kit; this.stage = stage; this.tip = o.tip; this.fired = stage.gates.map(g => stage.shots.filter(s => s.gate === g.i)); this.rung = GRADES[stage.grade].ribbon;
    kit.survey(stage.target.x, stage.target.z, 21 * stage.k, o.ground); this.most = this.sow(); this.pour();
  }
  /* 돌아가는 바퀴: 멈칫하며 정렬했다가, 포격 때마다 한 칸씩 넘어간다 */
  private wheel(t: number, notch: number): number { let a = windDown(t - T.mark, T.seal - 0.06 - T.mark, 2.6, 0.12); for (const v of T.volleys) if (t > v - 0.1) a += notch * settle((t - v + 0.1) / 0.42, 1.8); return a + (t > T.close ? 2.2 * into((t - T.close) / 0.9, 2) : 0) + (t > T.fire ? 3.2 * out((t - T.fire) / 1.1, 2) : 0); }
  /* 포격과 마지막 일격의 세기. 빛과 문양의 맥박이 함께 쓴다. 한 차례에 봉우리 하나라 1초에 세 번을 넘지 않는다 */
  private beat(t: number): number { let b = 0; for (const v of T.volleys) b = Math.max(b, swell(t - v - 0.1, 0.12, 0.22, 0.42)); return b; }

  /* time: 흐르는 결의 시각(초). calm: 눈 보호 (번쩍임과 번짐을 줄인다), night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, U = K.u, k = S.k, calm = o.calm ? 1 : 0, soft = calm ? 0.55 : 1, up: V3 = { x: 0, y: 1, z: 0 }, beat = this.beat(t), fin = t - T.fire;
    U.uT.value = t; U.uTime.value = time; U.uSurge.value = smooth(T.close - 0.1, T.fire, t); U.uGlow.value = (1 - 0.35 * (o.night || 0)) * (calm ? 0.72 : 1); K.begin(); K.play(t);
    if (t >= T.end) { K.clear(); return { lamps: [], dim: 0, veil: 0, press: [] }; }
    const R = S.seal.r, H = S.seal.high, born = smooth(T.mark, T.seal, t), gone = clamp((t - 5.04) / 0.72, 0, 1), form = smooth(3.92, 4.46, t), lock = swell(t - (T.seal - 0.06), 0.05, 0.03, 0.4), kick = fin > 0 ? Math.exp(-fin * 5) : 0;

    /* ---- 하늘에 뜬 큰 문양. 마지막에는 눕고 벌어져 표적을 겨누는 포신이 된다 ---- */
    const th = mix(S.seal.tilt, Math.PI / 2, form), n: V3 = { x: -S.ahead.x * Math.cos(th), y: -Math.sin(th), z: -S.ahead.z * Math.cos(th) }, X = S.right, Y = cross(n, X), c = add(S.seal.at, up, (0.5 * Math.sin(time * 0.9) * 0.12 + 0.55 * kick) * k), at = (d: number): V3 => add(c, n, d), swellR = 1 + 0.2 * out(fin / 0.5, 2) * (fin > 0 ? 1 : 0), gain = 0.8 + 0.5 * beat + 0.75 * lock + 0.45 * form + 1.1 * kick * soft;
    if (t > T.mark) {
      const face = facing(n, X), wind = this.wheel(t, TAU / 6), wind2 = -this.wheel(t, TAU / 8) * 0.8, disc = (tile: number, r: number, d: number, spin: number, from: number, to: number, g: number, a: number, hot: number, plate: number, thick: number): void => { const p = at(d), grow = settle((t - from) / 0.5, 0.9); K.seals.put(p.x, p.y, p.z, r * R * grow * swellR, ...face, spin, tile, smooth(from, to, t), gone, g, a, hot, plate, lock > 0 && lock < 1 && t > T.seal - 0.02 ? (t - T.seal + 0.06) * 2.6 : fin > 0 && fin < 0.4 ? fin * 3 : 0, tile * 0.23 + d, thick, 0); };
      K.seals.put(c.x - n.x * 0.12 * R, c.y - n.y * 0.12 * R, c.z - n.z * 0.12 * R, 1.62 * R * settle((t - T.mark) / 0.5, 0.9) * swellR, ...face, 0, -1, smooth(0.6, T.seal, t), gone, (0.5 + 0.3 * gain) * (1 - 0.6 * form), 0.8, 0.3, 0, 0, 0.2, 0, 0); // 둘레의 빛무리
      // 갈래가 뒤에서 앞으로: 메아리 고리, 테두리, 별, 달
      disc(0, 1.36, -0.09 * R, -wind * 0.5, 0.62, 1.2, gain * 0.5, 0.5, -0.12, 0, 0.012); disc(0, 1, 0, wind, T.mark, 1.04, gain, 1, 0, 0.62, 0.026); disc(1, mix(0.745, 0.6, form), mix(0.07 * R, 0.30 * H, form), wind2, 0.58, 1.12, gain * 0.95, 1, 0, 0.25, 0.026); disc(2, mix(0.415, 0.4, form), mix(0.15 * R, 0.56 * H, form), wind * 1.3, 0.72, T.seal, gain * 1.05, 1, 0.05 + 0.1 * form, 0.25, 0.03);
      /* 후프: 문양을 감싸는 천구의. 포신이 되면 한 축에 꿰인다 */
      const hoops = GRADES[S.grade].hoops, loose = 1 - form; for (let i = 0; i < hoops; i++) { const s = i % 2 ? -1 : 1, a = s * (0.34 + 0.1 * i) * loose, spin = time * 0.5 * s + i, from = 0.7 + i * 0.09, open = settle((t - from) / 0.5, 1.2); if (t < from) continue;
        const m = lean(n, X, Y, a * Math.cos(t * 0.8 * s + i * 1.7), a * Math.sin(t * 0.8 * s + i * 1.7)), r = R * mix([1.13, 0.9, 1.26, 0.56][i]!, [0.86, 0.5, 0.34, 0.25][i]!, form) * open * swellR * (1 + 0.5 * gone), p = at(mix(0.05 * R, H * [0.14, 0.42, 0.66, 0.8][i]!, form)); K.hoops.put(p.x, p.y, p.z, r, ...facing(m, X), R * mix(0.062, 0.05, form) * (i === 3 ? 0.8 : 1), spin * 0.12 + (t > T.close ? s * 0.5 * into((t - T.close) / 0.7, 2) : 0), i % 2, smooth(from, from + 0.42, t), gain * 0.95, 1, 0, gone); }
      if (lock > 0.01) { const p = at(0.2 * R); K.flares.put(p.x, p.y, p.z, R * (0.9 + 1.2 * out((t - T.seal + 0.06) / 0.45)), 2, lock * soft, 0, 0.3, lock * 0.8, 0, 1, 0); }
      /* 구름: 문양 뒤로 감겨 들고, 마지막 일격이 구멍을 낸다 */
      const cover = smooth(0.35, 1.5, t) * (1 - smooth(5.1, 5.78, t)), cq = facing(unit({ x: -S.ahead.x * 0.42, y: -0.9, z: -S.ahead.z * 0.42 }), X), cp = add(add(S.seal.at, up, R * 0.62), S.ahead, R * 0.55), cu = K.cloud.material.uniforms; K.cloud.visible = cover > 0.01; cu.uAt.value.set(cp.x, cp.y, cp.z, R * 3.3); cu.uTurn.value.set(...cq); cu.uCloud.value.set(cover, (0.35 + 0.35 * beat + 0.4 * form + 1.2 * kick * soft) * born * (1 - gone), -t * 0.42 - 1.1 * into(form, 2), 0.05 + 0.32 * out(fin / 0.35) * (fin > 0 ? 1 : 0));
    }

    /* ---- 지팡이에서 풀려 나가는 금실과 몸을 감는 호 ---- */
    const tip = this.tip(), pull = swell(t, 0.3, 0.75, 0.55); if (pull > 0.01) { K.flares.put(tip.x, tip.y, tip.z, 0.85 * (0.6 + 0.5 * pull), 0, 0.95 * pull, time * 0.7, 0.1, pull, 0, 1, 0.25); }
    for (let i = 0; i < (this.rung ? 4 : 2); i++) { const s = 0.06 + i * 0.09, h = out((t - s) / 0.62, 1.8), q = into((t - s - 0.24) / 0.62, 1.5); if (t < s || q >= 1) continue; const e = add(add(S.seal.at, S.right, Math.cos(i * 1.7) * R * 0.55), Y, Math.sin(i * 1.7) * R * 0.55); K.ribbons.put(tip.x, tip.y, tip.z, 0.05, e.x, e.y, e.z, 0.12 * k, 2.2 + i * 0.4, i * 1.9, 0.10, i * 0.31, h, q, 0.95, 0.1, S.right.x * (i % 2 ? 1 : -1) * 2.4, 3.4, S.right.z * (i % 2 ? 1 : -1) * 2.4, 0.42); }
    for (let i = 0; i < 3; i++) for (const s of [0.02 + i * 0.13, T.close - 0.12 + i * 0.1]) { const u = (t - s) / 0.75; if (u <= 0 || u >= 1) continue; K.ribbons.put(S.from.x, S.target.y * 0 + S.from.y - 1.45, S.from.z, 1.25, S.from.x, S.from.y + 1.5, S.from.z, 0.35, 1.35, i * 2.1 + s * 3, 0.085, i * 0.4, out(u * 1.5, 2), into(u * 1.15 - 0.15, 1.6), 0.85, 0, 0, 0, 0, 0.15); }

    /* ---- 부채로 펼친 포문 ---- */
    const throat = add(S.target, up, H * 0.36);
    for (const g of S.gates) this.gate(g, t, time, soft, throat);
    /* ---- 광선, 나선 잔광, 착탄 ---- */
    for (const s of S.shots) this.shot(s, t, k, soft);

    /* ---- 응축: 숨을 들이마시듯 모였다가, 쏘기 직전 한 점으로 줄어든다 ---- */
    const core = smooth(T.close - 0.12, T.fire - 0.1, t) * (1 - smooth(T.fire, T.fire + 0.06, t)); if (core > 0.01) { const hush = 1 - 0.62 * smooth(T.fire - 0.11, T.fire, t); K.flares.put(throat.x, throat.y, throat.z, 2.5 * k * core * hush, 1, 1, 0, 0.4, 1, 0.02, 1, 0.6); K.flares.put(throat.x, throat.y, throat.z, 4.6 * k * core * hush, 0, 0.7 * core, time * 0.5, 0.2, 0.8, 0, 1, 0.5); }
    /* ---- 마지막 일격: 가장 밝은 흰색은 여기에만 쓴다 ---- */
    if (fin > 0 && fin < 1) {
      const w = (1.75 * settle(fin / 0.09, 3) + 0.07 * Math.sin(time * 61)) * k * (1 - 0.86 * smooth(0.36, 0.66, fin)), head = out(fin / 0.055, 1.4), a = add(c, up, 24 * k), loose = smooth(0.36, 0.95, fin); K.beams.put(a.x, a.y, a.z, Math.max(0.04, w), S.target.x, S.target.y - 0.1, S.target.z, 0.61, head, 0, 1.25, 1, 4.6 - 1.2 * calm, 1 - smooth(0.6, 0.98, fin), 0.06, loose); // 풀어지며 실낱만 남는다
      { const top = add(c, up, 9 * k); for (let i = 0; i < 3 + this.rung; i++) { const s = i * 0.03, h = out((fin - s) / 0.24, 1.4), q = into((fin - 0.2 - s) / 0.55, 1.4); if (fin < s || q >= 1) continue; K.ribbons.put(top.x, top.y, top.z, (1.5 + 0.35 * (i % 2)) * k, S.target.x, S.target.y + 0.2, S.target.z, (1.9 + 0.4 * (i % 3)) * k, (2.5 + 0.45 * (i % 3)) * (i % 2 ? -1 : 1), i * TAU / 3 + fin * 7, (0.34 - 0.05 * i) * k, i * 0.17, h, q, 1 - smooth(0.34, 0.66, fin), 0.22, 0, 0, 0, 0.5 * out(fin / 0.9) * k); } } // 기둥을 감는 두 방향의 나선
      for (let i = 0; i < 3; i++) { const u = clamp((fin - i * 0.05) / 0.26, 0, 1), f = clamp((fin - 0.24 - i * 0.05) / 0.45, 0, 1); if (u <= 0 || f >= 1) continue; const y = mix(H * 0.8, 0.35 + i * 0.55, out(u, 1.6)), p = add(S.target, up, y); K.hoops.put(p.x, p.y, p.z, (2.1 + i * 0.75) * k * (1 + 1.5 * out(f, 2)), ...facing({ x: 0, y: -1, z: 0 }, X), 0.2 * k, time * 0.3 + i * 0.3, i % 2, 1, 1.5 - f, 1 - f * f, 0.15, f * 0.9); } // 광선을 타고 내려와 땅에서 벌어지는 고리
      const g = Math.exp(-fin * 6.5); K.flares.put(S.target.x, S.target.y + 1.1 * k, S.target.z, 9 * k * (0.72 + 0.4 * out(fin / 0.2)), 3, g * soft, 0.26, 0.5, 1 - smooth(0.2, 0.5, fin), 0.04, 0.72, 1.4); K.flares.put(c.x, c.y - 0.4, c.z, 4.6 * k, 0, g * soft, time, 0.7, 1 - smooth(0.25, 0.6, fin), 0, 1, 0.8);
    }

    /* ---- 땅 한 장: 표식, 금, 파동 ---- */
    { const seen = smooth(0, T.mark, t), burn = fin > 0 ? Math.max(0, 1 - fin * 7) : 1, m = (0.72 + 0.25 * beat + 0.55 * form + 0.6 * swell(t - T.mark + 0.06, 0.06, 0.04, 0.3)) * burn, wave = fin > 0.02 ? 17.5 * k * out((fin - 0.02) / 1.15, 2.6) : 0, span = 19 * k; U.uAt.value.set(S.target.x, S.target.y, S.target.z); U.uSpan.value = span; U.uMark.value.set(4.7 * k * (1 + 0.06 * Math.sin(form * Math.PI)), seen, m, 0.25 * t + 1.4 * form); U.uCrack.value.set(7.2 * k, Math.max(0, fin - 0.03), fin > 0.03 ? 1 - smooth(0.85, 1.22, fin) : 0, 0); U.uWave.value.set(wave, fin > 0.02 ? Math.pow(clamp(1 - (fin - 0.02) / 1.12, 0, 1), 1.1) : 0, 0.5 * k, 0); K.sheet.visible = seen > 0;
      if (fin > 0.02) for (let i = 0; i < (this.rung ? 2 : 1); i++) { const f = fin - i * 0.09, u = clamp((f - 0.02) / 1.05, 0, 1), r = i ? 9.5 * k * out(u, 2.4) : wave; if (f > 0.03 && u < 1) K.hoops.put(S.target.x, S.target.y, S.target.z, r, 0, 0, 0, 1, (i ? 1.7 : 2.7) * k * (0.35 + 0.65 * out(f / 0.25)) * (1 - 0.55 * u), i * 0.37, 2, 1, 1.1, Math.pow(1 - u, 1.25) * (calm ? 0.65 : 1), 0, 0); } // 빛의 장막
      if (this.rung && fin > 0 && fin < 0.75) K.hoops.put(S.target.x, S.target.y, S.target.z, (3.4 + 1.6 * out(fin / 0.6)) * k, 0, 0, 0, 1, 11 * k * out(fin / 0.12), 0.61, 2, 1, 1.15, Math.pow(1 - fin / 0.75, 1.3) * (calm ? 0.6 : 1), 0, 0); // 기둥 둘레로 치솟는 빛의 휘장
      for (const s of S.shots) { const h = t - lands(s); if (this.rung && s.volley === 2 && s.i % 6 === 0 && h > 0 && h < 0.5 && !s.wall) K.hoops.put(s.hit.x, s.hit.y, s.hit.z, 3.2 * k * out(h / 0.5, 2.4), 0, 0, 0, 1, 0.8 * k * (1 - h), s.seed, 2, 1, 1, Math.pow(1 - h / 0.5, 1.4), 0, 0); } }
    K.end();

    /* ---- 세계에 주는 것 ---- */
    const lamps: Lamp[] = [], hue = born * (1 - gone), dark = 0.8 * smooth(0.25, 1.4, t) + 0.2 * smooth(T.close, T.fire, t), back = 1 - smooth(4.9, 5.72, t), push = 1 - 0.2 * kick;
    lamps.push({ x: S.target.x - S.ahead.x * R * 0.5, y: S.target.y + H * 0.62, z: S.target.z - S.ahead.z * R * 0.5, range: 40 * k, k: (2.2 + 1.8 * beat + 2.6 * form) * hue }); lamps.push({ x: S.target.x, y: S.target.y + 2.4 * k, z: S.target.z, range: (18 + 24 * swell(fin, 0.05, 0.3, 0.7)) * k, k: (1.6 * smooth(0, T.mark, t) * (1 - gone) + 5 * beat * soft + 2 * form * (1 - gone) + 10 * swell(fin, 0.05, 0.16, 0.85) * soft) });
    { const m = add(S.from, S.ahead, S.dist * 0.42); lamps.push({ x: m.x, y: S.target.y + 4.5 * k, z: m.z, range: 20 * k, k: (1.6 + 1.6 * beat) * smooth(T.seal, T.fan, t) * (1 - smooth(T.close, T.fire, t)) + 2 * pull * (t < T.seal ? 1 : 0) }); }
    const ease = 1 - smooth(5.2, 5.78, t); return { lamps, dim: dark * back * push, veil: dark * back * (1 - 0.3 * swell(fin, 0.05, 0.12, 0.5) * soft), press: [[S.target.x, S.target.z, (4.9 + 3.4 * out(fin / 0.4) * (fin > 0 ? 1 : 0)) * k, 0.94 * smooth(0.05, T.mark, t) * ease, 0.75 * smooth(0, 0.12, fin) * ease]] };
  }

  private gate(g: Gate, t: number, time: number, soft: number, throat: V3): void {
    const K = this.kit, S = this.stage, late = T.close + 0.012 * (g.i % (S.gates.length / 2)) * (S.gates.length > 20 ? 0.6 : 1), u = (t - g.open) / 0.36, end = clamp((t - late) / 0.3, 0, 1); if (u <= 0 || end >= 1) return;
    let charge = 0, jolt = 0, turn = 0, look = 0; for (const s of this.fired[g.i]!) { const q = t - s.t; look = Math.max(look, smooth(-0.3, T.charge * 0.8, q)); if (q > -0.02 && q < T.charge) charge = Math.max(charge, into(q / T.charge, 1.6)); if (q >= T.charge) { jolt = Math.max(jolt, Math.exp(-(q - T.charge) * 8)); turn += TAU / 12 * settle((q - T.charge) / 0.3, 2.2); } }
    const grow = g.r * settle(u, 2.1) * (1 - into(end, 2.4) * 0.85), open = smooth(0, 0.85, u), n = unit({ x: mix(g.rest.x, g.n.x, look), y: mix(g.rest.y, g.n.y, look), z: mix(g.rest.z, g.n.z, look) }), q = facing(n, S.right), p = add(add(g.at, n, -0.34 * S.k * jolt), throat, 0), pop = 1 - smooth(0, 1, u); p.x = mix(g.at.x - n.x * 0.34 * S.k * jolt, throat.x, into(end, 3) * 0.35); p.y = mix(g.at.y - n.y * 0.34 * S.k * jolt + 0.05 * Math.sin(time * 1.3 + g.seed * 9), throat.y, into(end, 3) * 0.35); p.z = mix(g.at.z - n.z * 0.34 * S.k * jolt, throat.z, into(end, 3) * 0.35);
    const spin = g.spin * (t - g.open) + g.side * turn + 1.6 * pop * g.side, gain = 0.72 + 0.8 * charge + 0.85 * jolt * soft + 0.6 * pop, hot = 0.22 * charge + 0.3 * jolt * soft, depth = GRADES[S.grade].depth, dis = end * 0.8;
    if (depth > 0) { const b = add(p, n, -0.24 * g.r * settle(u, 1.2)); K.seals.put(b.x, b.y, b.z, grow * 1.3, ...q, -spin * 0.7, 0, open, dis, gain * 0.6, 0.72, -0.08, 0, 0, g.seed + 0.4, 0.02, 0); }
    K.seals.put(p.x, p.y, p.z, grow, ...q, spin, 3, open, dis, gain, 1, hot, 0.36, jolt > 0.02 ? 0.25 + (1 - jolt) * 1.1 : 0, g.seed, 0.05, 0);
    if (depth > 2) { const f = add(p, n, (0.34 + 0.16 * charge - 0.12 * jolt) * g.r * settle(u, 2.4)); K.seals.put(f.x, f.y, f.z, grow * (0.46 - 0.08 * charge + 0.1 * jolt), ...q, -spin * 1.5, 3, open, dis, gain * 1.1, 0.9, hot, 0, 0, g.seed + 0.7, 0.03, 0); }
    if (charge > 0.03 || jolt > 0.05) { const f = add(p, n, 0.3 * g.r); if (charge > 0.03) K.flares.put(f.x, f.y, f.z, g.r * (1.15 - 0.55 * charge), 0, 0.9 * charge, time * 2 + g.seed * 6, g.seed, charge, 0, 1, 0.1); if (jolt > 0.05) K.flares.put(f.x, f.y, f.z, g.r * (1.25 + 0.55 * (1 - jolt)), 3, jolt, g.seed * 6, g.seed, Math.min(1, jolt * 1.3) * soft, 0, 1, 0.15); }
    if (end > 0 && this.rung) K.ribbons.put(p.x, p.y, p.z, 0.2, throat.x, throat.y, throat.z, 0.1, 1.2 * g.side, g.seed * 6, 0.09, g.seed, out(end * 1.2, 1.4), into(end, 1.6), 0.9, 0.12, 0, 1.6, 0, 0.6);
  }
  private shot(s: Shot, t: number, k: number, soft: number): void {
    const K = this.kit, S = this.stage, q = t - leaves(s); if (q <= 0 || q > 1.15) return; const g = S.gates[s.gate]!, a = muzzle(g), r = (0.13 * k + 0.08 * g.r) * (s.volley === 2 ? 1.12 : 1);
    if (q < T.beam) K.beams.put(a.x, a.y, a.z, r * settle(q / 0.07, 2.4) * (1 - 0.8 * into(q / T.beam, 2.5)), s.hit.x, s.hit.y, s.hit.z, s.seed, out(q / 0.085, 1.15), into((q - 0.07) / (T.beam - 0.07), 1.6) * 0.96, 1.1, 0, 6.5, 1, 0, smooth(T.beam * 0.55, T.beam, q));
    if (this.rung) for (let i = 0; i < this.rung; i++) { const h = out(q / 0.1, 1.3), z = into((q - 0.1) / 0.52, 1.5); if (z < 1) K.ribbons.put(a.x, a.y, a.z, 0.16 * k, s.hit.x, s.hit.y + 0.1, s.hit.z, 0.1 * k, 2.6 * g.side, s.seed * 20 + i * Math.PI + q * 5, 0.075 * k, s.seed + i * 0.5, h, z, 0.92, 0.02, 0, 0, 0, (0.22 + 0.55 * q) * k); }
    const h = t - lands(s); if (h <= 0) return; const e = Math.exp(-h * 9); if (e > 0.04) K.flares.put(s.hit.x, s.hit.y + 0.5 * k, s.hit.z, 2.7 * k * (0.7 + 0.5 * out(h / 0.14)), 3, e, s.seed * 6, s.seed, Math.min(1, e * 1.5) * soft, 0, 0.8, 0.5);
    if (!s.wall) K.decals.put(s.hit.x, s.hit.y, s.hit.z, 1.75 * k * (0.85 + 0.3 * s.seed), h, 1.05, s.seed, 1);
  }

  /* 창과 고리를 올려 보낸다. 고리는 금빛 사이에서 은백으로 갈라진다: 창이 지나간 자리에 꿰이고, 꽂힌 자리에서 땅으로 번진다 */
  private pour(): void {
    const S = this.stage, G = GRADES[S.grade], k = S.k, R = ArcScore.rng(S.seed, 5), L = this.kit.lances, Q = this.kit.rings, up: V3 = { x: 0, y: 1, z: 0 }; L.begin(); Q.begin(); L.from = T.fan; L.to = T.fire + 0.35; Q.from = T.seal - 0.1; Q.to = T.end;
    const ring = (p: V3, z: V3, t: number, life: number, r0: number, r1: number, wide: number, alpha: number, drift = 0, gold = 0): void => { Q.put(p.x, p.y, p.z, t, z.x, z.y, z.z, life, r0 * k, r1 * k, wide * k, R(), alpha, 0, drift * k, gold); }, ripple = (p: V3, t: number, life: number, r0: number, r1: number, wide: number, alpha: number, gold = 0): void => { Q.put(p.x, p.y, p.z, t, 0, 1, 0, life, r0 * k, r1 * k, wide * k, R(), alpha, 1, 0, gold); };
    const along = (a: V3, b: V3, u: number): V3 => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) }), dir = (a: V3, b: V3): V3 => unit(add(b, a, -1));
    for (const q of S.lances) {
      const big = 0.75 + 0.6 * R(); L.put(q.from.x, q.from.y, q.from.z, q.t, q.hit.x, q.hit.y, q.hit.z, q.fly, 0.15 * k * big, q.wall ? 0.1 : q.stay, q.seed, (1.6 + 2.4 * R()) * k, (8 + 7 * R()) * k, 1, 0.04, q.wall ? 0 : 1);
      if (q.gate === -2) ring(add(q.from, dir(q.from, q.hit), 0.6 * k), dir(q.from, q.hit), q.t - 0.07, 0.5 + 0.2 * R(), 0.35, 1.1 + 1.0 * R(), 0.17, 0.95, -0.4); // 하늘을 뚫고 나온 자리
      let n = G.rings + R(); for (let u = 0.14 + 0.2 * R(); n >= 1; n--, u += 0.22 + 0.25 * R()) if (u < 0.92) ring(along(q.from, q.hit, u), dir(q.from, q.hit), q.t + q.fly * u, 0.42 + 0.32 * R(), 0.15, 0.6 + 1.1 * R() * R(), 0.12, 0.8, -0.5); if (!q.wall && R() < 0.34) ripple(q.hit, q.t + q.fly, 0.5 + 0.2 * R(), 0.2, 1.1 + 1.1 * R(), 0.09, 0.7);
    }
    for (const s of S.shots) { const a = muzzle(S.gates[s.gate]!), n = this.rung ? 3 : 1; for (let i = 0; i < n; i++) { const u = 0.1 + 0.25 * i + 0.1 * R(); ring(along(a, s.hit, u), dir(a, s.hit), leaves(s) + 0.1 * u, 0.6 + 0.2 * R(), 0.3, 1.9 - 0.4 * i, 0.13, 0.95, -0.6); } }
    /* 마지막 일격: 기둥에 꿰인 큰 고리들이 위에서 아래로 차례로 벌어지고, 땅에서는 흰 물결 둘이 달려 나간다 */
    const H = S.seal.high; for (let i = 0; i < (this.rung ? 6 : 3); i++) { const u = 1 - (i + 0.4) / (this.rung ? 6 : 3); ring(add(S.target, up, H * (0.12 + 0.8 * u)), unit({ x: (R() - 0.5) * 0.5, y: 1, z: (R() - 0.5) * 0.5 }), T.fire + 0.02 + 0.035 * i, 0.8 + 0.25 * R(), 1.2, 2.6 + 1.9 * (1 - u) + 0.8 * R(), 0.15, 1, -0.8); }
    ripple(S.target, T.fire + 0.05, 1.05, 1.5, 15.5, 0.55, 1); ripple(S.target, T.fire + 0.16, 0.95, 1.2, 10.5, 0.2, 0.8); ring(S.seal.at, unit({ x: -S.ahead.x * Math.cos(S.seal.tilt), y: -Math.sin(S.seal.tilt), z: -S.ahead.z * Math.cos(S.seal.tilt) }), T.seal - 0.04, 0.8, S.seal.r / k, 1.75 * S.seal.r / k, 0.1, 0.9);
    L.end(); Q.end();
  }

  /* 입자를 심는다. 시각과 자리가 모두 정해져 있어 한 번만 올려 보낸다. 상한을 넘으면 고르게 솎는다 */
  private sow(): number {
    const S = this.stage, G = GRADES[S.grade], k = S.k, R = ArcScore.rng(S.seed, 3), room = G.motes / 1200, all: number[][] = [], a = (lo: number, hi: number): number => lo + (hi - lo) * R(), many = (n: number): number => Math.max(1, Math.round(n * room)), t0 = this.tip();
    const mote = (kind: number, t: number, p: V3, v: V3, life: number, size: number, g: number, drag: number, sway: number, hot: number, alpha: number): void => { all.push([p.x, p.y, p.z, t, v.x, v.y, v.z, Math.min(life, T.end - 0.02 - t), size, kind, g, R(), drag, sway, hot, alpha]); };
    const burst = (at: V3, t: number, n: number, out1: number, lift: number, far: number, kind: number, life: [number, number], size: [number, number], g: number, drag: number, hot: number, alpha: number, sway = 0, late = 0.05): void => { for (let i = 0; i < n; i++) { const w = R() * TAU, d = Math.sqrt(R()), s = 0.12 + 1.05 * Math.pow(R(), 1.7), h = 0.1 + 1.0 * Math.pow(R(), 1.5); mote(kind, t + a(0, 1) * a(0, late), { x: at.x + Math.cos(w) * d * far, y: at.y + a(0.05, 0.3), z: at.z + Math.sin(w) * d * far }, { x: Math.cos(w) * out1 * s, y: lift * h, z: Math.sin(w) * out1 * s }, a(...life), a(...size) * k, g, drag, sway, hot, alpha); } };
    const suck = (to: V3, t: number, span: number, n: number, near: number, far: number, flat: number, life: [number, number], size: number): void => { for (let i = 0; i < n; i++) { const w = R() * TAU, d = a(near, far), h = a(-1, 1) * flat; mote(4, t + R() * span, { x: to.x + Math.cos(w) * d, y: Math.max(to.y + h, S.target.y + 0.15), z: to.z + Math.sin(w) * d }, to, a(...life), size * a(0.7, 1.3), 0, 0, a(1.6, 3.4) * (R() < 0.85 ? 1 : -1), 0.7, 0.95); } };
    suck(t0, 0, 0.75, many(90), 0.5, 2.4, 1.1, [0.28, 0.5], 0.032); for (let i = 0; i < many(70); i++) { const w = R() * TAU; mote(0, a(0.05, 1.6), { x: S.target.x + Math.cos(w) * 4.6 * k, y: S.target.y + 0.1, z: S.target.z + Math.sin(w) * 4.6 * k }, { x: 0, y: a(0.8, 2.4), z: 0 }, a(0.7, 1.4), 0.04 * k, 0.3, 0.8, 0.8, 0.65, 0.9); } // 표식에서 피어오르는 불티
    suck(S.seal.at, 0.5, 0.75, many(170), S.seal.r * 0.9, S.seal.r * 1.9, S.seal.r * 0.7, [0.45, 0.8], 0.085 * k);
    for (const g of S.gates) burst({ x: g.at.x, y: g.at.y - 0.2, z: g.at.z }, g.open + 0.04, many(12), 1.3, 0.9, g.r * 0.9, 0, [0.3, 0.6], [0.02, 0.035], -1, 1.5, 0.6, 0.9);
    for (const s of S.shots) { const g = S.gates[s.gate]!, h = lands(s); suck(add(g.at, g.n, 0.3 * g.r), s.t - 0.05, 0.08, many(9), 0.5 * k, 1.5 * k, 0.9 * k, [0.12, 0.2], 0.03 * k); burst(s.hit, h, many(17), 8 * k, 11 * k, 0.4, 0, [0.25, 0.75], [0.03, 0.075], -17, 1.3, 0.95, 1, 0, 0.12); burst(s.hit, h, many(6), 3 * k, 6.2 * k, 0.3, 1, [0.6, 1.05], [0.05, 0.1], -10, 0.9, 0.5, 1); burst(s.hit, h, many(5), 2 * k, 1.7 * k, 0.5, 2, [0.6, 1.1], [0.5, 0.95], -0.5, 1.9, 0.8, 0.5); }
    const heart = add(S.target, { x: 0, y: 1, z: 0 }, S.seal.high * 0.36); suck(heart, T.close - 0.34, 0.5, many(420), 3.4 * k, 10.5 * k, 4.2 * k, [0.26, 0.5], 0.06 * k);
    const f = T.fire + 0.05; burst(S.target, f, many(300), 21 * k, 19 * k, 1.9 * k, 0, [0.35, 1.15], [0.03, 0.1], -19, 1.5, 1, 1, 0, 0.42); burst(S.target, f, many(190), 11 * k, 17 * k, 1.9 * k, 1, [0.8, 1.2], [0.05, 0.17], -11, 1.1, 0.6, 1, 1, 0.3); for (let i = 0; i < many(130); i++) { const w = R() * TAU, d = a(1.6, 3.4) * k, s = a(5, 17) * k; mote(2, f + a(0.02, 0.2), { x: S.target.x + Math.cos(w) * d, y: S.target.y + a(0.1, 0.5), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * s, y: a(0.3, 2.6) * k, z: Math.sin(w) * s }, a(0.75, 1.18), a(0.9, 2.5) * k, -0.4, 2, 0, 0.95, 0.5); } // 먼지는 파동을 뒤따라 밖으로 눕는다
    for (let i = 0; i < many(70); i++) { const w = R() * TAU, d = S.seal.r * a(0.3, 1.1); mote(3, a(4.75, 5.12), { x: S.target.x + Math.cos(w) * d, y: S.target.y + S.seal.high * a(0.55, 1.02), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * 1.4, y: a(-0.6, 0.9), z: Math.sin(w) * 1.4 }, a(0.45, 0.68), a(0.16, 0.3) * k, 0.5, 0.8, 0.6, 0.6, 1); } // 문양에서 떨어져 나오는 룬
    for (let i = 0; i < many(150); i++) { const w = R() * TAU, d = S.seal.r * a(0.35, 1.45), t = a(4.95, 5.3); mote(1, t, { x: S.target.x + Math.cos(w) * d, y: S.target.y + S.seal.high * a(0.35, 1.05), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * a(0.5, 2.6), y: a(-1.6, 0.5), z: Math.sin(w) * a(0.5, 2.6) }, a(0.55, 0.85), a(0.11, 0.27) * k, -2.2, 0.7, 1.2, 0.8, 1); } // 삭은 문양이 금박으로 흩날린다. 여운이 끝까지 빈 하늘이 되지 않게
    for (let i = 0; i < many(110); i++) { const w = R() * TAU, d = a(0.4, 3.2) * k; mote(0, a(4.75, 5.25), { x: S.target.x + Math.cos(w) * d, y: S.target.y + 0.1, z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * 0.6, y: a(1.6, 5.4), z: Math.sin(w) * 0.6 }, a(0.4, 0.55), a(0.03, 0.055) * k, 0.8, 0.9, 1.1, 0.8, 0.95); } // 금에서 올라오는 불티
    /* 상한: 겹치는 수를 세어 넘는 만큼 고르게 덜어 낸다 */
    let live = all.filter(m => m[7]! > 0.06); const peak = (list: number[][]): number => { const e = list.flatMap(m => [[m[3]!, 1], [m[3]! + m[7]!, -1]]).sort((x, y) => x[0]! - y[0]! || x[1]! - y[1]!); let n = 0, top = 0; for (const [, d] of e) { n += d!; top = Math.max(top, n); } return top; };
    let top = peak(live); for (let turn = 0; top > G.motes && turn < 8; turn++) { const keep = G.motes / top * 0.985; live = live.filter((_, i) => (i * 0.618034) % 1 < keep); top = peak(live); }
    live.sort((x, y) => (y[9] === 2 ? 1 : 0) - (x[9] === 2 ? 1 : 0)); const M = this.kit.motes; M.begin(); for (const m of live) M.put(...m); M.end(); return top;
  }
}
const ArcBarrage = { detail, make: (kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number }): Barrage => new Barrage(kit, stage, o), GOLD: ArcKit.GOLD };
export type ArcBarrageShow = Barrage;
export default ArcBarrage;
