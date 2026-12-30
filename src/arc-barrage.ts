/* 황금 마법진 집중 포격의 그림. 규칙(src/arc-barrage-rules.ts)이 정한 시각과 자리에 벽돌(src/arc-mason.ts)과 빛(src/arc-kit.ts)을 놓는다.
   쌓고 → 채우고 → 가른다. 땅의 조각이 네모 길로 날아올라 벽돌 달과 그 틀이 되고, 쏠 때마다 달이 차오르고, 보름이 되면 한 줄로 갈라져 속의 빛이 쏟아진다. 부서진 달은 땅으로 돌아간다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않으므로 어디서 멈추거나 끊어도 남는 것이 없다.
   세계에 미치는 것(빛, 어두워지는 정도, 눕는 풀)은 직접 바꾸지 않고 Air로 돌려준다. 게임이 제 방식으로 섞는다. */
import ArcScore from './arc-score.ts';
import ArcBarrageAct from './arc-barrage-act.ts';
import ArcBarrageRules from './arc-barrage-rules.ts';
import ArcInlay from './arc-inlay.ts';
import ArcKit from './arc-kit.ts';
import { Mason, ball } from './arc-mason.ts';
import type { Gate, Grade, Shot, Stage, V3 } from './arc-barrage-rules.ts';
import type { ArcKitBox, Detail, Quat } from './arc-kit.ts';
import type { Jolt } from './arc-barrage-act.ts';
import type { Act } from './arc-caster.ts';

const { smooth, out, into, settle, swell, windDown, clamp, mix } = ArcScore, { GRADES, T, leaves, lands, crest, reached, sunk } = ArcBarrageRules, { TILE } = ArcInlay, TAU = Math.PI * 2, PI = Math.PI;
export interface Lamp { x: number; y: number; z: number; range: number; k: number }
/* dim: 하늘과 햇빛이 어두워지는 정도(0~1), veil: 화면을 누르는 어둠(0~1), press: 눕는 풀 [x, z, 반지름, 눕는 정도, 그을음], act: 시전자의 몸짓, jolt: 화면의 울림 */
export interface Air { lamps: Lamp[]; dim: number; veil: number; press: [number, number, number, number, number][]; act: Act | null; jolt: Jolt | null }

/* 줄기가 꽂히는 순간 튀는 초승달 파편의 수. 60fps에서 두 프레임, 30fps에서 한 프레임만 온전히 밝고 0.09초 안에 사라진다 */
const SHARDS: Record<Grade, number> = { low: 4, mid: 6, high: 8 }, FLASH = 0.026, GLINT = 0.09;
/* 무리의 번호: 큰 달, 룬 고리, 맞물려 도는 두 네모 틀, 달을 비스듬히 두르는 성벽 띠. 그 뒤로 작은 달들 */
const G = { moon: 0, runes: 1, left: 2, right: 3, belt: 4, orb: 5 } as const;
const HOOPS = [G.runes, G.belt, G.left, G.right]; // 품질이 낮으면 앞에서부터만 쌓는다
function detail(grade: Grade): Detail { const D = GRADES[grade]; return { bricks: ball(D.moon).length + 210 + D.gates * ball(D.orb).length + D.beams * 3 * (D.shards * 2 + 5) + (D.wave * 2 + 1) ** 2 + D.stairs + 60, groups: G.orb + D.gates, beams: D.beams + 3, flares: D.beams * 2 + 14 + SHARDS[grade], motes: D.motes * 4, sheet: D.sheet }; }

const add = (a: V3, b: V3, k: number): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), unit = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }, UP: V3 = { x: 0, y: 1, z: 0 };
/* 세 축에서 사원수로 */
function basis(X: V3, Y: V3, Z: V3): Quat {
  const t = X.x + Y.y + Z.z; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(Y.z - Z.y) / s, (Z.x - X.z) / s, (X.y - Y.x) / s, s / 4]; }
  if (X.x > Y.y && X.x > Z.z) { const s = Math.sqrt(1 + X.x - Y.y - Z.z) * 2; return [s / 4, (Y.x + X.y) / s, (Z.x + X.z) / s, (Y.z - Z.y) / s]; }
  if (Y.y > Z.z) { const s = Math.sqrt(1 + Y.y - X.x - Z.z) * 2; return [(Y.x + X.y) / s, s / 4, (Z.y + Y.z) / s, (Z.x - X.z) / s]; }
  const s = Math.sqrt(1 + Z.z - X.x - Y.y) * 2; return [(Z.x + X.z) / s, (Z.y + Y.z) / s, s / 4, (X.y - Y.x) / s];
}
const mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const spin = (axis: 0 | 1 | 2, a: number): Quat => { const s = Math.sin(a / 2); return [axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(a / 2)]; };
/* 앞면(z)이 n을 보고 옆(x)이 수평인 자세 */
const facing = (n: V3, side: V3): Quat => { const X = unit(cross(cross(n, side), n)); return basis(X, cross(n, X), n); };

class Barrage {
  readonly stage: Stage; private kit: ArcKitBox; private tip: () => V3; private fired: Shot[][]; private rich: number; private face: Quat; private orbs: Quat[]; private key: V3; private ground: (x: number, z: number) => number; private grass: (x: number, z: number) => number;
  private floor: number; private perch: { i: number; base: number; lift: number }[] = []; // 표적의 바닥, 풀 위에 앉는 빛 조각의 자리
  /* 살아 있는 입자의 가장 많은 수 (상한 검사와 표시에 쓴다) */
  readonly most: number;
  constructor(kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }) {
    this.kit = kit; this.stage = stage; this.floor = stage.target.y; this.tip = o.tip; this.ground = o.ground; this.grass = o.grass ?? ((): number => 0.5); this.fired = stage.gates.map(g => stage.shots.filter(s => s.gate === g.i)); this.rich = stage.grade === 'low' ? 0 : stage.grade === 'mid' ? 1 : 2;
    const S = stage, lit = S.right.x * o.sun.x + S.right.z * o.sun.z < 0 ? -1 : 1; this.key = unit(add(add(add({ x: 0, y: 0.62, z: 0 }, S.ahead, -0.55), S.right, 0.5 * lit), o.sun, 0.25)); // 앞에서 비스듬히 받는 빛. 해가 있는 쪽으로 기운다
    this.face = facing(unit(add(S.seal.n, S.right, 0.16)), S.right); this.orbs = S.gates.map(g => facing(g.n, S.right)); kit.survey(S.target.x, S.target.z, 21 * S.k, o.ground); this.most = this.sow(); this.build(o.ground);
  }
  /* 땅이 파였다. 표식이 깔릴 높이와 바닥을 다시 재고, 빛 조각은 꺼진 땅에 내려앉힌다 (거기에는 풀이 없다) */
  settle(): void {
    const S = this.stage, M = this.kit.motes, d = M.data; this.kit.survey(S.target.x, S.target.z, 21 * S.k, this.ground); this.floor = this.ground(S.target.x, S.target.z);
    for (const p of this.perch) { const o = p.i * M.stride, y = this.ground(d[o]!, d[o + 2]!); d[o + 1] = y + (Math.abs(y - p.base) > 0.02 ? 0.16 : p.lift); } M.end();
  }
  /* 돌아가는 바퀴: 멈칫하며 정렬했다가, 포격 때마다 한 칸씩 넘어가고, 가르기 직전에 멎는다 */
  private wheel(t: number, notch: number): number { let a = windDown(Math.min(t, T.fire - 0.12) - T.mark, T.seal - 0.06 - T.mark, 2.4, 0.16); for (const v of T.volleys) if (t > v - 0.1) a += notch * settle((t - v + 0.1) / 0.42, 1.8); return a; }
  /* 포격의 세기. 빛과 문양의 맥박이 함께 쓴다. 한 차례에 봉우리 하나라 1초에 세 번을 넘지 않는다 */
  private beat(t: number): number { let b = 0; for (const v of T.volleys) b = Math.max(b, swell(t - v - 0.1, 0.12, 0.22, 0.42)); return b; }
  /* 달이 차오른 각. 새달(π)에서 초승달로 켜지고, 쏠 때마다 차서, 응축이 끝나면 보름(0)이다 */
  private moon(t: number): number { let a = mix(PI, 0.80 * PI, smooth(T.seal - 0.30, T.seal, t)); const to = [0.56, 0.34, 0.17]; T.volleys.forEach((v, i) => { a = mix(a, to[i]! * PI, smooth(v, v + 0.52, t)); }); return mix(a, 0, smooth(T.close - 0.05, T.fire - 0.14, t)); }

  /* time: 흐르는 결의 시각(초). calm: 눈 보호 (번쩍임과 번짐을 줄인다), night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, U = K.u, k = S.k, calm = o.calm ? 1 : 0, soft = calm ? 0.55 : 1, night = o.night || 0, beat = this.beat(t), fin = t - T.fire;
    U.uT.value = t; U.uTime.value = time; U.uGlow.value = (1 - 0.35 * night) * (calm ? 0.72 : 1); K.begin(); K.play(t);
    if (t >= T.end) { K.clear(); return { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }; }
    if (t >= T.rest) { K.end(); return { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }; } // 다 끝난 구덩이 위로 불티 몇 개만 더 피어오른다. 세계에 주는 것은 없다
    const R = S.seal.r, born = smooth(T.mark, T.seal, t), gone = clamp((t - 5.04) / 0.72, 0, 1), form = smooth(3.96, 4.42, t), lock = swell(t - (T.seal - 0.06), 0.05, 0.03, 0.4), kick = fin > 0 ? Math.exp(-fin * 5) : 0, hush = smooth(T.close, T.fire - 0.1, t), breath = fin > 0 ? 0 : smooth(T.fire - 0.22, T.fire - 0.12, t), dark = 0.8 * smooth(0.25, 1.4, t) + 0.2 * smooth(T.close, T.fire, t), back = 1 - smooth(5.1, T.day, t);
    U.uDay.value.set((1 - 0.5 * night) * (1 - 0.22 * dark * back) * (1 - 0.5 * breath) /* 긋기 직전에 숨을 멈추듯 가라앉아, 흰 줄이 또렷하다 */, 0.10 + 0.10 * beat, 0, 0); U.uRight.value.set(S.right.x, 0, S.right.z); U.uFace.value.set(S.seal.n.x, S.seal.n.y, S.seal.n.z); U.uKey.value.set(this.key.x, this.key.y, this.key.z); U.uCut.value.set(T.fire, 2.6 * k, 0, k);

    /* ---- 벽돌 달과 틀. 틀은 저마다 다른 축으로 돌다가, 보름이 되면 한 면에 맞물려 문양을 이룬다 ---- */
    const c = add(S.seal.at, UP, (0.10 * Math.sin(time * 0.9) * (1 - hush) + 0.22 * beat) * k), wind = this.wheel(t, TAU / 8), loose = 1 - form, gain = 0.22 + 0.42 * beat + 0.55 * lock + 0.5 * form;
    let quarter = 0.22 * Math.min(t, T.close); for (const v of T.volleys) quarter += PI / 2 * settle((t - v + 0.05) / 0.5, 1.1) * (t > v - 0.05 ? 1 : 0);
    K.pose(G.moon, c, 1, mul(mul(this.face, spin(0, 0.36)), spin(1, quarter)), this.moon(t), (0.04 + 0.16 * beat + 0.24 * form) * (1 - breath) + 0.3 * kick, 0.03 * beat + 0.10 * hush - 0.03 * swell(t - T.close + 0.1, 0.1, 0.05, 0.2), 0);
    K.pose(G.runes, c, 1, mul(this.face, spin(2, wind)), null, gain, 0, 0); K.pose(G.left, c, 1, mul(mul(this.face, spin(1, 0.10 * loose)), spin(2, -wind * 0.75)), null, gain * 0.8, 0, 0); K.pose(G.right, c, 1, mul(mul(this.face, spin(1, -0.10 * loose)), spin(2, wind * 0.6 + PI / 4)), null, gain * 0.8, 0, 0);
    const lean = 0.35 + 0.3 * Math.min(t, T.close); K.pose(G.belt, c, 1, mul(mul(mul(this.face, spin(2, 0.42 + 0.12 * Math.sin(lean * 1.4))), spin(0, 1.10 * loose)), spin(2, wind * 0.9 + lean)), null, gain * 0.9, 0, 0);
    if (t > T.mark) {
      const seen = smooth(0.5, 1.5, t) * (1 - smooth(4.62, 5.3, t)), pulse = T.volleys.reduce((p, v) => t > v + 0.1 && t < v + 0.8 ? (t - v - 0.1) / 0.7 : p, lock > 0 && t > T.seal - 0.06 ? clamp((t - T.seal + 0.06) / 0.5, 0, 1) : 0); K.halo.visible = seen > 0.01; U.uHalo.value.set(c.x, c.y, c.z, 2.15 * R); U.uHaloK.value.set(seen, (0.42 + 0.35 * beat + 0.45 * form + 0.5 * kick * soft) * born, mix(0.26, 1, pulse) * (pulse > 0 && pulse < 1 ? 1 : 0), 0.24);
      const fire = Math.max(0.30 * beat * soft, hush) * (fin > 0 ? 0 : 1); if (fire > 0.02) K.flares.put(c.x, c.y, c.z, R * (0.72 + 0.12 * hush), 1, fire, 0, 0.3, Math.min(1, fire * 1.4), 0, 1, 0); // 돌 틈으로 새는 속불
    }

    /* ---- 지팡이 끝에 뜨는 네모 초승달 ---- */
    const tip = this.tip(), pull = swell(t, 0.22, 0.6, 0.45); if (pull > 0.01) K.flares.put(tip.x, tip.y + 0.22, tip.z, 0.42 * settle(t / 0.3, 1.6), 3, pull, 1, 0.1, pull, 0.1, 1, 0.25);
    { const p2 = swell(t - T.close + 0.05, 0.2, 0.2, 0.4); if (p2 > 0.01) K.flares.put(tip.x, tip.y + 0.12, tip.z, 0.42, 0, p2, 0, 0.1, p2, 0, 1, 0.25); const p3 = swell(fin + 0.04, 0.05, 0.10, 0.75); if (p3 > 0.01) K.flares.put(tip.x, tip.y + 0.06, tip.z, 0.95, 0, p3 * soft, 0, 0.35, p3 * soft, 0, 1, 0.3); } // 치켜든 지팡이가 달과 함께 터진다

    /* ---- 하늘에 늘어선 한 달 ---- */
    for (const g of S.gates) this.orb(g, t, time, soft, c);
    for (const s of S.shots) this.shot(s, t, k, soft);

    /* ---- 가르기: 숨이 멎고, 가는 줄 하나가 달을 지나 땅까지 그어진 뒤, 그 줄이 벌어져 네모난 빛기둥이 된다. 가장 밝은 흰색은 여기에만 쓴다 ---- */
    const top = add(c, UP, 26 * k), line = clamp((t - (T.fire - 0.17)) / 0.08, 0, 1); if (line > 0 && fin <= 0) { const f = add(top, S.seal.n, 0.68 * R), g = add(S.target, S.ahead, -0.68 * R); K.beams.put(f.x, f.y, f.z, 0.07 * k, g.x, g.y, g.z, 0.3, line, 0, 1.5, 1, 6, 1, 0.2, 0); } // 달의 앞면에 긋는다
    if (fin > 0 && fin < 1) {
      const wide = 1.75 * settle(fin / 0.09, 2.4) * k * (1 - 0.72 * smooth(0.40, 0.74, fin)); K.beams.put(top.x, top.y, top.z, Math.max(0.04, wide), S.target.x, this.floor - 0.2, S.target.z, 0.61, 1, 0, 1.3, 1, 3.6 - calm, 1 - smooth(0.8, 0.98, fin), 0.35 + fin * 1.6, smooth(0.34, 0.92, fin));
      const g = Math.exp(-fin * 5.5); K.flares.put(S.target.x, S.target.y + 0.9 * k, S.target.z, 8.4 * k, 2, g * soft, 0, 0.5, 1 - smooth(0.25, 0.55, fin), 0.04, 0.8, 1.4); K.flares.put(c.x, c.y, c.z, 5.4 * k, 2, g * soft, 0, 0.7, 1 - smooth(0.2, 0.5, fin), 0, 1, 1.2);
    }
    /* ---- 꽂히는 순간: 초승달 파편이 한 번 번쩍 튄다. 등은 바깥을 본다. 달과 빛기둥이 밝은 가운데 위는 비우고 어두운 양옆으로 벌려, 하나하나가 초승달로 읽힌다 ---- */
    if (fin > 0 && fin < GLINT) {
      const r = ArcScore.rng(S.seed, 11), n = SHARDS[S.grade], q = clamp((fin - FLASH) / (GLINT - FLASH), 0, 1), glow = Math.pow(1 - q, 3) * (calm ? 0.5 : 1), far = 0.80 + 0.20 * out(fin / 0.07), half = n / 2; for (let i = 0; i < n; i++) {
        const s = r(), j = i >> 1, big = (j + i) % 2, a = mix(0.10, 1.02, (j + 0.25 + 0.5 * r()) / half), d = (big ? 9.0 : 6.3 + 0.5 * j) * k * far, x = Math.cos(a) * d * (i % 2 ? 1 : -1), y = 0.4 * k + Math.sin(a) * d, z = -(0.6 + 1.2 * s) * k;
        K.flares.put(S.target.x + S.right.x * x + S.ahead.x * z, S.target.y + y, S.target.z + S.right.z * x + S.ahead.z * z, (big ? 1.9 : 1.0) * (0.9 + 0.2 * s) * k * (1 - 0.35 * q), 5, 1 - q, s, s, glow, 0.34 * (1 - q), 1, 1.0);
      }
    }
    /* ---- 다 쏟고 남은 그믐달. 잠깐 떠 있다 꺼진다 ---- */
    { const warm = smooth(4.85, 5.25, t) * (1 - smooth(5.5, 6.35, t)); if (warm > 0.01) K.flares.put(S.target.x, S.target.y + 0.9 * k, S.target.z, 9.5 * k, 4, warm, 0, 0.6, warm, 0, 0.30, 1.6); } // 하늘이 밝아지는 동안에도 폭심은 아직 뜨겁다
    { const left = smooth(5.12, 5.3, t) * (1 - smooth(5.75, 6.15, t)); if (left > 0) K.flares.put(c.x, c.y - 0.3 * k, c.z, 1.9 * k, 3, left, 0, 0.4, left, 0.06, 1, 0); }

    /* ---- 땅 한 장: 네모 칸의 표식, 달의 그림자, 파동의 빛 ---- */
    { const seen = smooth(0, T.mark, t), burn = 0.86 * clamp(fin / 0.55, 0, 1), m = (0.72 + 0.25 * beat + 0.5 * form + 0.6 * swell(t - T.mark + 0.06, 0.06, 0.04, 0.3) + 0.6 * kick) * (1 - 0.45 * smooth(5.1, 5.6, t)) * (1 - smooth(5.7, 6.75, t)); /* 다 타지 않은 칸이 잉걸처럼 남아 늦게 꺼진다 */ U.uAt.value.set(S.target.x, S.target.y, S.target.z); U.uSpan.value = 19 * k; U.uMark.value.set(5.6 * k, seen, m, burn); U.uWave.value.set(fin > 0.02 ? crest(t, k) : 0, fin > 0.02 ? Math.pow(clamp(1 - (fin - 0.02) / 1.0, 0, 1), 1.2) : 0, this.tile(), 0); U.uPit.value.set(0.98 * smooth(T.fire + 0.1, T.fire + 0.35, t) * (1 - smooth(5.35, 6.85, t)), S.target.y, 0.5 * this.tile()); U.uUnder.value.set(R * 0.95, 0.42 * born * (1 - smooth(T.fire, T.fire + 0.5, t))); K.sheet.visible = seen > 0; }
    K.end();

    /* ---- 세계에 주는 것 ---- */
    const lamps: Lamp[] = [], hue = born * (1 - gone), push = 1 - 0.2 * kick, H = S.seal.high;
    lamps.push({ x: S.target.x - S.ahead.x * R * 0.5, y: S.target.y + H * 0.62, z: S.target.z - S.ahead.z * R * 0.5, range: 40 * k, k: (1.6 + 1.7 * beat + 2.6 * form) * hue }); lamps.push({ x: S.target.x, y: S.target.y + 2.4 * k, z: S.target.z, range: (18 + 24 * swell(fin, 0.05, 0.3, 0.7)) * k, k: (1.6 * smooth(0, T.mark, t) * (1 - gone) + 3.4 * beat * soft + 2 * form * (1 - gone) + 5 * swell(fin, 0.05, 0.16, 0.85) * soft + 3 * smooth(5.0, 5.4, t) * (1 - smooth(5.7, 6.7, t))) });
    { const m = add(S.from, S.ahead, S.dist * 0.42); lamps.push({ x: m.x, y: S.target.y + 4.5 * k, z: m.z, range: 20 * k, k: (1.4 + 1.5 * beat) * smooth(T.seal, T.fan, t) * (1 - smooth(T.close, T.fire, t)) + 1.6 * pull }); }
    const ease = 1 - smooth(5.4, 6.7, t); return { lamps, dim: dark * back * push, veil: dark * back * (1 - 0.3 * swell(fin, 0.05, 0.12, 0.5) * soft), press: [[S.target.x, S.target.z, (5.4 + 3.4 * out(fin / 0.4) * (fin > 0 ? 1 : 0)) * k, 0.94 * smooth(0.05, T.mark, t) * ease, 0.75 * smooth(0, 0.12, fin) * ease]], act: ArcBarrageAct.act(S, t), jolt: ArcBarrageAct.jolt(S, t) };
  }
  private tile(): number { return 14 * this.stage.k / GRADES[this.stage.grade].wave; }

  /* 작은 달. 제 모습(초승, 상현 …)으로 떠 있다가, 쏠 때 보름으로 차오르며 물러나고, 끝나면 큰 달로 빨려 든다 */
  private orb(g: Gate, t: number, time: number, soft: number, c: V3): void {
    const K = this.kit, S = this.stage, half = S.gates.length / 2, late = T.close - 0.02 + 0.10 * (1 - (g.i % half) / half), end = clamp((t - late) / 0.26, 0, 1), rest = PI * (1 - 2 * g.turn); let full = 0, jolt = 0, notch = 0;
    for (const s of this.fired[g.i]!) { const q = t - s.t; full = Math.max(full, smooth(-0.10, T.charge, q) * (1 - smooth(0.34, 0.75, q))); if (q >= T.charge) { jolt = Math.max(jolt, Math.exp(-(q - T.charge) * 8)); notch += PI / 2 * settle((q - T.charge) / 0.34, 1.6); } }
    const e = into(end, 2.6), p = add({ x: mix(g.at.x, c.x, e), y: mix(g.at.y + 0.06 * Math.sin(time * 1.3 + g.seed * 9), c.y, e), z: mix(g.at.z, c.z, e) }, g.n, 0.34 * S.k * jolt); full = Math.max(full, smooth(0, 0.5, end));
    K.pose(G.orb + g.i, p, end >= 1 ? 0 : 1 - 0.55 * e, mul(mul(this.orbs[g.i]!, spin(0, 0.36)), spin(1, 0.35 * g.side * (t - g.open) + notch * g.side)), rest * (1 - full), 0.06 + 0.30 * full + 0.45 * jolt * soft, 0.10 * jolt, 0);
    if (jolt > 0.05) { const f = add(p, g.n, g.r * 0.9); K.flares.put(f.x, f.y, f.z, g.r * 2.1, 0, jolt * soft, 0, g.seed, Math.min(1, jolt * 1.3) * soft, 0.05, 1, 0.3); }
  }
  /* 달빛 한 줄기. 네모난 빛살이 꽂히고, 지나간 자리에는 조각이 감아 돌며 흩어진다 */
  private shot(s: Shot, t: number, k: number, soft: number): void {
    const K = this.kit, S = this.stage, q = t - leaves(s); if (q <= 0 || q > 0.8) return; const g = S.gates[s.gate]!, a = add(g.at, unit(add(s.hit, g.at, -1)), g.r * 0.8), r = (0.10 * k + 0.10 * g.r) * (s.volley === 2 ? 1.1 : 1);
    if (q < T.beam) K.beams.put(a.x, a.y, a.z, r * settle(q / 0.07, 2), s.hit.x, s.hit.y, s.hit.z, s.seed, out(q / 0.08, 1.1), into((q - 0.08) / (T.beam - 0.08), 1.5) * 0.97, 1.1, 0, 6, 1, s.seed * 3 + q * 3, smooth(T.beam * 0.45, T.beam, q) * 0.9);
    const h = t - lands(s); if (h <= 0) return; const e = Math.exp(-h * 8); if (e > 0.05) K.flares.put(s.hit.x, s.hit.y + 0.5 * k, s.hit.z, 2.5 * k, 2, e, 0, s.seed, Math.min(1, e * 1.5) * soft, 0, 0.85, 0.6);
  }

  /* 벽돌을 모두 놓는다. 떠난 자리는 땅이다: 표적 둘레의 땅에서 떨어져 나와 네모 길을 감아 오른다 */
  private build(ground: (x: number, z: number) => number): void {
    const S = this.stage, D = GRADES[S.grade], k = S.k, r = ArcScore.rng(S.seed, 5), L = this.kit.bricks, M = new Mason(L), R = S.seal.r, a = (lo: number, hi: number): number => lo + (hi - lo) * r(), v = (x: number, y: number, z: number): V3 => ({ x, y, z }), cube = (h: number): V3 => ({ x: h, y: h, z: h }); L.begin(); L.from = 0; L.to = T.rest;
    const spot = (x: number, z: number, y = 0): V3 => { const px = S.target.x + S.right.x * x + S.ahead.x * z, pz = S.target.z + S.right.z * x + S.ahead.z * z; return { x: px, y: ground(px, pz) + y, z: pz }; }, soil = (near: number, far: number): V3 => { const w = r() * TAU, d = a(near, far) * k; return spot(Math.cos(w) * d, Math.sin(w) * d, -0.3); };
    /* 큰 달: 아래에서 위로 쌓인다 */
    const mr = 0.55 * R, cell = mr / (D.moon + 0.5); for (const [x, y, z] of ball(D.moon)) { const u = (y / D.moon + 1) / 2, span = a(0.36, 0.5), land = mix(0.72, T.seal - 0.05, u) - 0.05 * r(); M.stack({ group: G.moon, home: v(x * cell, y * cell, z * cell), half: cube(cell * 0.5), tile: TILE.rock, t: Math.max(0.2, land - span), span, seed: r(), from: soil(2.2, 6.5), turns: a(0.5, 1.1) }); }
    /* 틀: 룬 고리, 성벽처럼 이가 난 띠, 맞물린 두 네모, 가는 띠 */
    const lay = (group: number, x: number, y: number, z: number, half: V3, tile: number, u: number, lie: 0 | 1 | 2 = 0): void => { const span = a(0.34, 0.46), land = mix(0.82, T.seal - 0.03, u); M.stack({ group, home: v(x, y, z), half, tile, t: land - span, span, seed: r(), from: soil(2.8, 7.5), turns: a(0.6, 1.2) * (group % 2 ? 1 : -1), lie }); };
    for (const g of HOOPS.slice(0, D.hoops)) {
      if (g === G.runes) { const n = D.moon > 5 ? 24 : 18, rr = 0.715 * R, w = PI * rr / n; for (let i = 0; i < n; i++) { const h = i / n * TAU; lay(g, Math.sin(h) * rr, Math.cos(h) * rr, 0, v(w * 0.93, w * 0.93, w * 0.55), TILE.rune + (i * 7 + S.seed % 5) % 22, i / n, 1); } }
      else if (g === G.belt) { const n = D.moon > 5 ? 44 : 32, rr = 1.06 * R, w = PI * rr / n; for (let i = 0; i < n; i++) { const h = i / n * TAU, big = i % 2, medal = i % (n / 4) === 0; if (medal) lay(g, Math.sin(h) * rr, Math.cos(h) * rr, 0, v(w * 1.5, w * 1.5, w * 0.7), TILE.phase + i / (n / 4) * 2 + 1, i / n, 1); else if (i % (n / 4) !== 1 && i % (n / 4) !== n / 4 - 1) lay(g, Math.sin(h) * (rr + (big ? 0.35 * w : 0)), Math.cos(h) * (rr + (big ? 0.35 * w : 0)), 0, v(w * 0.95, w * (big ? 0.85 : 0.5), w * (big ? 0.6 : 0.45)), big ? TILE.key : TILE.plain, i / n, 1); } }
      else if (g === G.left || g === G.right) { const n = 7, side = 0.735 * R, w = side / (n + 1); for (let e = 0; e < 4; e++) for (let i = 0; i <= n; i++) { const p = -side + (i * 2 + 0) * w + (i ? 0 : 0), q = side, [x, y] = e === 0 ? [p, q] : e === 1 ? [q, -p] : e === 2 ? [-p, -q] : [-q, p], corner = i === 0; lay(g, x!, y!, (g === G.left ? -0.05 : -0.10) * R, corner ? v(w * 1.25, w * 1.25, w * 0.9) : e % 2 ? v(w * 0.42, w * 0.94, w * 0.42) : v(w * 0.94, w * 0.42, w * 0.42), corner ? (g === G.left ? TILE.nest : TILE.rune + 20) : TILE.plain, (e * n + i) / (4 * n + 4), corner ? 0 : 0); } }
    }
    /* 작은 달: 저마다 제 아래의 땅에서 올라온다 */
    for (const g of S.gates) { const e = g.r / (D.orb + 0.5), low = ground(g.at.x, g.at.z); for (const [x, y, z] of ball(D.orb)) { const span = a(0.3, 0.42); M.stack({ group: G.orb + g.i, home: v(x * e, y * e, z * e), half: cube(e * 0.5), tile: TILE.rock, t: g.open + 0.12 * (y / D.orb) - 0.22 + 0.08 * r(), span, seed: r(), from: v(g.at.x + a(-1.6, 1.6) * k, low - 0.2, g.at.z + a(-1.6, 1.6) * k), turns: a(0.4, 0.8) * g.side }); } }
    /* 포격: 자취, 그리고 맞은 자리에서 솟는 기둥. 세 차례가 끝나면 표적을 둘러싼 성벽이 된다 */
    for (const s of S.shots) {
      const g = S.gates[s.gate]!, from = add(g.at, unit(add(s.hit, g.at, -1)), g.r * 0.8), w = 0.13 * k; M.trail(from, s.hit, leaves(s), D.shards, v(w, w, w * 1.5), 0, r, s.seed * TAU); M.trail(from, s.hit, leaves(s) + 0.01, D.shards, cube(w * 0.62), 0.42 * k, r, s.seed * TAU); if (s.wall) continue;
      const sink = reached(Math.hypot(s.hit.x - S.target.x, s.hit.z - S.target.z), k) - 0.03, dx = s.hit.x - S.target.x, dz = s.hit.z - S.target.z, X = dx * S.right.x + dz * S.right.z, Z = dx * S.ahead.x + dz * S.ahead.z, unitW = (s.volley < 2 ? 0.56 : 0.44) * k, gx = Math.round(X / unitW) * unitW, gz = Math.round(Z / unitW) * unitW; // 칸에 맞춰 선다
      M.pillar(spot(gx, gz, -0.6), v(unitW * 0.5, s.high * 0.5 + 0.28, unitW * 0.5), TILE.rune + Math.floor(s.seed * 21.99), lands(s), 0.16, sink, 1, 0, r()); const nears: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]; for (let i = 0; i < (this.rich ? 4 : 2); i++) { const [nx, nz] = nears[(i + Math.floor(s.seed * 4)) % 4]!; M.pillar(spot(gx + nx * unitW, gz + nz * unitW, -0.6), v(unitW * 0.5, s.high * a(0.16, 0.36) + 0.28, unitW * 0.5), r() < 0.3 ? TILE.nest : TILE.plain, lands(s) + 0.02 + 0.03 * i, 0.18, sink + 0.02 * r(), 0.8, 0, r()); }
    }
    /* 파동을 타는 땅의 칸 */
    { const e = this.tile(), n = D.wave; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.max(Math.abs(i), Math.abs(j)) * e; if (d < 1.5 * k) continue; const at = spot(i * e, j * e); M.swell(at, v(e * 0.47, 1.6 * k, e * 0.47), reached(d, k), mix(3.0, 0.7, Math.pow(d / (14 * k), 0.7)) * k * (0.5 + 0.8 * r()), r(), sunk(S.scars, at.x, at.z)); } }
    /* 빛기둥을 감는 계단: 탑의 나선 계단처럼 위에서 아래로 놓인다 */
    for (let i = 0; i < D.stairs; i++) { const u = i / (D.stairs - 1); M.stair(v(S.target.x, mix(S.seal.at.y + 0.5 * R, S.target.y + 0.35 * k, u), S.target.z), v(0.85 * k, 0.17 * k, 0.34 * k), i * (this.rich ? 0.36 : 0.7), 2.75 * k, T.fire + 0.03 + 0.17 * u, T.fire + 0.44 + 0.22 * (1 - u), r()); }
    L.end();
  }

  /* 입자를 심는다. 시각과 자리가 모두 정해져 있어 한 번만 올려 보낸다. 상한을 넘으면 고르게 솎는다 */
  private sow(): number {
    const S = this.stage, D = GRADES[S.grade], k = S.k, R = ArcScore.rng(S.seed, 3), room = D.motes / 1200, all: number[][] = [], a = (lo: number, hi: number): number => lo + (hi - lo) * R(), many = (n: number): number => Math.max(1, Math.round(n * room)), t0 = this.tip();
    const mote = (kind: number, t: number, p: V3, v: V3, life: number, size: number, g: number, drag: number, sway: number, hot: number, alpha: number): void => { all.push([p.x, p.y, p.z, t, v.x, v.y, v.z, Math.min(life, T.rest - 0.02 - t), size, kind, g, R(), drag, sway, hot, alpha]); };
    const burst = (at: V3, t: number, n: number, out1: number, lift: number, far: number, kind: number, life: [number, number], size: [number, number], g: number, drag: number, hot: number, alpha: number, sway = 0, late = 0.05): void => { for (let i = 0; i < n; i++) { const w = R() * TAU, d = Math.sqrt(R()), s = 0.12 + 1.05 * Math.pow(R(), 1.7), h = 0.1 + 1.0 * Math.pow(R(), 1.5); mote(kind, t + a(0, 1) * a(0, late), { x: at.x + Math.cos(w) * d * far, y: at.y + a(0.05, 0.3), z: at.z + Math.sin(w) * d * far }, { x: Math.cos(w) * out1 * s, y: lift * h, z: Math.sin(w) * out1 * s }, a(...life), a(...size) * k, g, drag, sway, hot, alpha); } };
    const suck = (to: V3, t: number, span: number, n: number, near: number, far: number, flat: number, life: [number, number], size: number): void => { for (let i = 0; i < n; i++) { const w = R() * TAU, d = a(near, far), h = a(-1, 1) * flat; mote(4, t + R() * span, { x: to.x + Math.cos(w) * d, y: Math.max(to.y + h, S.target.y + 0.15), z: to.z + Math.sin(w) * d }, to, a(...life), size * a(0.7, 1.3), 0, 0, a(1.6, 3.4) * (R() < 0.85 ? 1 : -1), 0.7, 0.95); } };
    /* 네모별: 어스름이 깔린 하늘에 돋는다 */
    { const base = Math.atan2(S.ahead.x, S.ahead.z); for (let i = 0; i < many(150); i++) { const w = base + a(-1.15, 1.15), h = 0.16 + 0.85 * Math.pow(R(), 0.8), d = 120, t = a(0.5, 1.7); mote(3, t, { x: S.from.x + Math.sin(w) * Math.cos(h) * d, y: S.from.y + Math.sin(h) * d, z: S.from.z + Math.cos(w) * Math.cos(h) * d }, { x: 0, y: 0, z: 0 }, 5.95 - t + a(0, 0.25), a(0.35, 0.95), 0, 0, 0, 0, a(0.45, 1)); } }
    suck(t0, 0, 0.6, many(60), 0.5, 2.0, 0.9, [0.28, 0.5], 0.045); for (let i = 0; i < many(80); i++) { const w = R() * TAU; mote(0, a(0.05, 1.5), { x: S.target.x + Math.cos(w) * 5.3 * k, y: S.target.y + 0.1, z: S.target.z + Math.sin(w) * 5.3 * k }, { x: 0, y: a(0.8, 2.6), z: 0 }, a(0.7, 1.4), 0.07 * k, 0.3, 0.8, 0, 0.6, 0.9); } // 표식에서 피어오르는 네모 불티
    burst(S.target, 0.18, many(60), 3.5 * k, 2.2 * k, 5.5 * k, 2, [0.6, 1.0], [0.5, 1.0], -0.4, 1.9, 0, 0.6, 0, 0.7); // 벽돌이 뽑혀 나간 땅의 먼지
    for (const g of S.gates) burst({ x: g.at.x, y: g.at.y - 0.2, z: g.at.z }, g.open + 0.10, many(10), 1.6, 0.9, g.r * 0.9, 1, [0.3, 0.6], [0.04, 0.07], -6, 1.5, 0.6, 0.9);
    for (const s of S.shots) { const h = lands(s); burst(s.hit, h, many(18), 7 * k, 10 * k, 0.4, 1, [0.3, 0.8], [0.05, 0.13], -19, 1.1, 0.95, 1, 0, 0.12); burst(s.hit, h, many(12), 9 * k, 11 * k, 0.4, 0, [0.25, 0.6], [0.06, 0.12], -17, 1.3, 0.95, 1, 0, 0.1); burst(s.hit, h, many(5), 2 * k, 1.7 * k, 0.5, 2, [0.6, 1.1], [0.5, 1.0], -0.5, 1.9, 0.7, 0.55); }
    suck(S.seal.at, T.close - 0.34, 0.5, many(420), 4.2 * k, 11 * k, 5.5 * k, [0.26, 0.5], 0.10 * k);
    const f = T.fire + 0.05; burst(S.target, f, many(260), 19 * k, 19 * k, 1.9 * k, 1, [0.4, 1.15], [0.06, 0.20], -21, 1.2, 1, 1, 0, 0.42); burst(S.target, f, many(200), 21 * k, 17 * k, 1.9 * k, 0, [0.35, 1.0], [0.07, 0.16], -17, 1.5, 1, 1, 0, 0.3); for (let i = 0; i < many(140); i++) { const w = R() * TAU, d = a(1.6, 3.4) * k, s = a(5, 17) * k; mote(2, f + a(0.02, 0.2), { x: S.target.x + Math.cos(w) * d, y: S.target.y + a(0.1, 0.5), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * s, y: a(0.3, 2.6) * k, z: Math.sin(w) * s }, a(0.75, 1.18), a(0.9, 2.5) * k, -0.4, 2, 0, 0.7, 0.55); } // 먼지는 파동을 뒤따라 밖으로 눕는다
    for (let i = 0; i < many(240); i++) { const w = R() * TAU, d = S.seal.r * a(0.1, 1.2), t = a(4.75, 5.25); mote(i % 3 ? 1 : 0, t, { x: S.target.x + Math.cos(w) * d, y: S.target.y + S.seal.high * a(0.35, 1.15), z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * a(0.5, 2.6), y: a(-2.4, 0.2), z: Math.sin(w) * a(0.5, 2.6) }, a(0.55, 0.9), a(0.07, 0.17) * k, -3, 0.7, 0.8, 0.7, 1); } // 부서진 달의 가루
    /* 파동이 지나간 풀 위에 내려앉는 빛 조각. 물마루가 닿을 때 떨어져 나와, 다른 것이 모두 사라진 뒤에도 풀과 함께 흔들리다가 하나씩 꺼진다. 셋 중 둘은 시전자 쪽에 앉고, 몇은 폭풍에 실려 그 앞까지 날아온다 */
    const back = Math.atan2(-S.ahead.z, -S.ahead.x), few = Math.round(56 * Math.sqrt(room)), reach = Math.max(17, 0.84 * S.dist / k); for (let i = 0; i < few; i++) { const w = i % 3 ? back + (i % 2 ? 1 : -1) * 1.9 * Math.pow(R(), 1.5) : R() * TAU, d = (i % 3 ? mix(4, reach, Math.pow((i + 0.6) / few, 0.62)) : 15 * Math.sqrt((i + 0.6) / few)) * k, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = reached(Math.min(d, 15 * k), k) + Math.max(0, d - 15 * k) / 45 + a(0, 0.10), top = this.grass(x, z), off = 5.95 + 0.93 * Math.pow(R(), 0.8); mote(5, t, { x, y: this.ground(x, z) + top * a(0.86, 1.12) + 0.10, z }, { x: a(-0.8, 0.8), y: a(1.0, 2.6), z: a(-0.8, 0.8) }, off - t, a(0.17, 0.32) * Math.max(0.8, k), 0, 0, 0, a(0.45, 0.75), 1); }
    /* 다 끝난 구덩이 위로 늦게 피어오르는 것: 금빛 불티 셋과 옅은 먼지 두 가닥. 수를 품질로 줄이지 않는다. 자리의 흐름(R)을 건드리지 않게 제 난수를 쓴다 */
    { const r = ArcScore.rng(S.seed, 12), b = (lo: number, hi: number): number => lo + (hi - lo) * r(), turn = r() < 0.5 ? -1 : 1, rise = (kind: number, t: number, x: number, up: number, life: number, size: number, sway: number, hot: number, alpha: number): void => { const z = b(-1.6, 1.0) * k; all.push([S.target.x + S.right.x * x + S.ahead.x * z, S.target.y - 1.3, S.target.z + S.right.z * x + S.ahead.z * z, t, 0, up, 0, Math.min(life, T.end - 0.02 - t), size, kind, 0, r(), 0.12, sway, hot, alpha]); };
      [6.12, 6.46, 6.80].forEach((t, i) => rise(6, t, turn * ([-2.4, 2.9, 0.3][i]! + b(-0.5, 0.5)) * k, b(2.3, 2.9), b(1.8, 2.0), 0.2 * k, b(0.8, 1.3), 0.95, 1)); [6.05, 6.45].forEach((t, i) => rise(2, t, turn * (i ? 1.7 : -1.2) * k, b(1.1, 1.4), 1.95, b(1.9, 2.3) * k, 0.3, 0, 0.85)); }
    /* 상한: 겹치는 수를 세어 넘는 만큼 고르게 덜어 낸다. 풀 위의 조각과 늦은 불티는 덜지 않는다 */
    let live = all.filter(m => m[7]! > 0.06); const peak = (list: number[][]): number => { const e = list.flatMap(m => [[m[3]!, 1], [m[3]! + m[7]!, -1]]).sort((x, y) => x[0]! - y[0]! || x[1]! - y[1]!); let n = 0, top = 0; for (const [, d] of e) { n += d!; top = Math.max(top, n); } return top; };
    let top = peak(live); for (let turn = 0; top > D.motes && turn < 8; turn++) { const keep = D.motes / top * 0.985; live = live.filter((m, i) => m[9]! >= 5 || m[3]! > 5.9 || (i * 0.618034) % 1 < keep); top = peak(live); }
    live.sort((x, y) => (y[9] === 2 ? 1 : 0) - (x[9] === 2 ? 1 : 0)); const M = this.kit.motes; M.begin(); for (const m of live) { if (m[9] === 5) { const base = this.ground(m[0]!, m[2]!); this.perch.push({ i: M.n, base, lift: m[1]! - base }); } M.put(...m); } M.end(); return top;
  }
}
const ArcBarrage = { detail, make: (kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }): Barrage => new Barrage(kit, stage, o), HUE: ArcKit.MOON };
export type ArcBarrageShow = Barrage;
export default ArcBarrage;
