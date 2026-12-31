/* 마지막 유성의 그림. 규칙(src/arc-meteor-rules.ts)이 정한 시각과 자리에 벽돌(src/arc-mason.ts)과 빛(src/arc-kit.ts)을 놓는다.
   앞은 차가운 별빛, 가운데는 어둠, 뒤는 불이다. 색을 통째로 갈아입으므로 금빛 하나로 가는 달과 한눈에 갈린다. 가장 밝은 흰색은 땅에 닿는 순간에만 쓴다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않으므로 어디서 멈추거나 끊어도 남는 것이 없다.
   그림자, 둘레의 돌, 땅의 칸이 솟는 물결은 모두 실제 판정 반지름(stage.r)에서 끝난다. 덜 충전하면 그만큼 작다. */
import ArcScore from './arc-score.ts';
import ArcHoop from './arc-hoop.ts';
import ArcInlay from './arc-inlay.ts';
import ArcMeteorAct from './arc-meteor-act.ts';
import ArcMeteorRules from './arc-meteor-rules.ts';
import ArcSow from './arc-sow.ts';
import ArcTurn from './arc-turn.ts';
import { Mason, ball } from './arc-mason.ts';
import type { Air, Lamp } from './arc-barrage.ts';
import type { ArcKitBox, Detail, Palette, Rgb } from './arc-kit.ts';
import type { V3 } from './arc-mason.ts';
import type { Grade, Stage } from './arc-meteor-rules.ts';

const { smooth, out, into, settle, swell, windDown, clamp, mix } = ArcScore, { GRADES, T, where, crest, reached, through } = ArcMeteorRules, { TILE, MARKS } = ArcInlay, { UP, add, unit, mul, spin, facing } = ArcTurn, TAU = Math.PI * 2;
/* 무리의 번호: 고리 셋, 유성 */
const G = { hoop: 0, rock: 3 } as const, GROUPS = 4, COLUMNS: Record<Grade, number> = { low: 4, mid: 6, high: 8 }, RAIN: Record<Grade, number> = { low: 8, mid: 16, high: 28 };
const cells = (n: number): number => { let k = 0; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) <= n + 0.3) k++; return k; };
function detail(grade: Grade): Detail { const D = GRADES[grade]; return { bricks: ball(D.body).length + D.runes * 2 + 12 + D.belt * 2 + D.crown * 3 + cells(D.wave) + D.clods + RAIN[grade] + 40, groups: GROUPS, beams: D.crown + COLUMNS[grade] + 8, flares: D.crown + 16, motes: D.motes * 4, sheet: D.sheet }; }

/* 별빛, 불, 그리고 땅에 닿는 순간의 흰 불 */
const STAR: Palette = { deep: [0.06, 0.12, 0.40], body: [0.30, 0.54, 0.98], pale: [0.62, 0.80, 1], core: [0.80, 0.90, 1], stone: [0.105, 0.135, 0.335], rim: [0.42, 0.56, 1], soil: [0.26, 0.22, 0.20], dust: [0.40, 0.44, 0.58], light: [0.50, 0.70, 1] };
const FIRE: Palette = { deep: [0.44, 0.055, 0.012], body: [1, 0.33, 0.05], pale: [1, 0.66, 0.22], core: [1, 0.86, 0.52], stone: [0.090, 0.085, 0.135], rim: [1, 0.46, 0.20], soil: [0.25, 0.18, 0.14], dust: [0.44, 0.35, 0.30], light: [1, 0.55, 0.22] };
const PEAK: Palette = { ...FIRE, pale: [1, 0.84, 0.50], core: [1, 0.99, 0.95], light: [1, 0.72, 0.40] };
/* 떨어진 뒤 곧 식은 불. 불기둥이 희게 남아 있으면 그 앞을 지나는 돌마다 어두워졌다 밝아져 1초에 세 번 넘게 번쩍인다 */
const COOL: Palette = { ...FIRE, pale: [1, 0.56, 0.17], core: [1, 0.70, 0.36] };
const blend = (a: Palette, b: Palette, k: number): Palette => k <= 0 ? a : k >= 1 ? b : Object.fromEntries((Object.keys(a) as (keyof Palette)[]).map(n => [n, a[n].map((v, i) => mix(v, b[n][i]!, k))])) as unknown as Palette;
/* 색은 정적 속에서 갈아입는다. 그때는 무늬의 빛까지 낮추므로 바뀌는 것이 보이지 않는다 */
const dim = (p: Palette, k: number): Palette => k >= 1 ? p : Object.fromEntries((Object.keys(p) as (keyof Palette)[]).map(n => [n, p[n].map(v => v * k)])) as unknown as Palette;
const hue = (t: number, near: number): Palette => dim(t < (T.hush + T.wake) / 2 ? STAR : blend(blend(FIRE, PEAK, swell(t - T.fall + 0.01, 0.01, 0.10, 0.5)), COOL, smooth(T.fall + 0.12 - 0.05 * near, T.fall + 0.42 - 0.17 * near, t)), 1 - 0.72 * smooth(T.hush - 0.02, T.hush + 0.07, t) * (1 - smooth(T.wake - 0.02, T.wake + 0.10, t)));

/* 번쩍임을 누르는 정도. NEAR: 카메라에서 이만큼(m) 안의 돌은 작아진다. SOAK: 떨어진 뒤 돌이 불빛에 물드는 정도 */
const NEAR = 7, SOAK = 0.35;

export interface Seat { tip: () => V3; ground: (x: number, z: number) => number; sun: V3 }
class Meteor {
  readonly stage: Stage; readonly most: number; private kit: ArcKitBox; private o: Seat; private face; private key: V3; private rich: number;
  constructor(kit: ArcKitBox, stage: Stage, o: Seat) {
    this.kit = kit; this.stage = stage; this.o = o; this.rich = stage.grade === 'low' ? 0 : stage.grade === 'mid' ? 1 : 2; const S = stage, n = S.path.n; this.face = facing({ x: -n.x, y: -n.y, z: -n.z }, S.right);
    this.key = unit(add(add({ x: 0, y: 0.62, z: 0 }, S.ahead, -0.55), S.right, S.right.x * o.sun.x + S.right.z * o.sun.z < 0 ? -0.5 : 0.5)); kit.survey(S.target.x, S.target.z, 1.45 * S.r, o.ground); this.most = this.sow(); this.build();
  }
  /* 땅이 파였다. 물결의 칸과 덩이가 떨어질 바닥을 다시 잰다 */
  settle(): void { const S = this.stage, y = this.kit.u.uFieldAt.value.w; this.kit.survey(S.target.x, S.target.z, 1.45 * S.r, this.o.ground); this.base = y; }
  private base: number | null = null; // 파이기 전의 땅 높이

  /* time: 흐르는 결의 시각(초). calm: 눈 보호 (번쩍임과 번짐을 줄인다), night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, U = K.u, k = S.k, r = S.r, calm = o.calm ? 1 : 0, soft = calm ? 0.5 : 1, night = o.night || 0, fin = t - T.fall, none: Air = { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }, off = Math.hypot(camera.position.x - S.target.x, camera.position.z - S.target.z), near = Math.max(1 - smooth(1.15 * r, 1.65 * r, off), 0.5 * calm), P = hue(t, near); // off: 카메라와 떨어질 곳의 거리, near: 폭발에 가까이 선 정도
    U.uT.value = t; U.uTime.value = time; U.uGlow.value = (1 - 0.35 * night) * (calm ? 0.66 : 1); K.paint(P); K.begin(); K.play(t); U.uTame.value.set(0, 0, 0, 0); if (t >= T.end) { K.clear(); return none; } if (t >= T.rest) { K.end(); return none; } if (fin > 0) U.uTame.value.set(NEAR * (1 + 0.4 * near) * smooth(0, 0.08, fin), (SOAK + 0.35 * near) * smooth(0.02, 0.16, fin), (1 - smooth(0.05, 0.20, fin)) * mix(1, calm ? 0.25 : 0.55, near), near);
    /* lit: 별빛이 켜진 정도. hush에서 한 번에 꺼진다. black: 정적. heat: 유성이 다가온 정도 */
    const lit = 1 - smooth(T.hush - 0.04, T.hush + 0.05, t), dusk = smooth(0.05, 0.95, t), black = smooth(T.hush - 0.02, T.hush + 0.08, t) * (1 - smooth(T.wake, T.wake + 0.5, t)), q = clamp((t - T.wake) / (T.fall - T.wake), 0, 1), heat = Math.pow(q, 2.2), back = 1 - smooth(5.0, T.day, t), up = fin > 0 ? Math.exp(-fin * 2.4) : 0;
    let pulse = 0; T.locks.forEach((v, i) => { if (i < S.hoops.length) pulse = Math.max(pulse, swell(t - v, 0.05, 0.04, 0.32)); }); const grow = smooth(0.35, T.gather, t), star = lit * grow;
    U.uDay.value.set((1 - 0.5 * night) * (1 - 0.40 * dusk * back) * (1 - 0.72 * black) + 0.55 * heat * (fin < 0 ? 1 : up), 0.08 + 0.10 * pulse * lit, 0, 0); U.uSize.value = Math.max(0.6, k); U.uRight.value.set(S.right.x, 0, S.right.z); { const n = S.path.n; U.uFace.value.set(-n.x, -n.y, -n.z); const y = mix(0, 1, smooth(T.wake, T.wake + 0.4, t) * (1 - smooth(T.fall, T.fall + 0.6, t))), d = unit(add({ x: this.key.x * (1 - y), y: this.key.y * (1 - y), z: this.key.z * (1 - y) }, n, y)); U.uKey.value.set(d.x, d.y, d.z); } // 떨어지는 동안에는 유성이 해가 된다

    /* ---- 별이 모인 자리: 네모별이 자라고, 고리가 잠길 때마다 맥박이 뛰다가, 한 점으로 오그라들며 꺼진다 ---- */
    const at = S.seat.at, shut = 1 - into((t - T.hush + 0.10) / 0.14, 2); if (t < T.hush + 0.05 && grow > 0) {
      const size = S.seat.r * (0.30 + 0.62 * grow + 0.10 * pulse) * (t > T.hush - 0.10 ? Math.max(0.02, shut) : 1), e = grow * lit, pull = 0.25 * S.seat.far; // 앞으로 당겨 우듬지에 걸리지 않게 한다
      K.flares.put(at.x, at.y, at.z, size * 0.75, 0, 0.55 + 0.45 * e, 0, 0.1, e, 0.10 * pulse * soft, 1, pull); K.flares.put(at.x, at.y, at.z, size * 0.39, 1, e * (0.65 + 0.35 * pulse), 0, 0.4, e * 0.9, 0, 1, pull + 0.4);
    }
    { const seen = dusk * lit; K.halo.visible = seen > 0.01 && t > 0.2; U.uHalo.value.set(at.x, at.y, at.z, 2.3 * S.seat.r); U.uHaloK.value.set(seen, (0.30 + 0.5 * pulse * soft) * star, pulse > 0 && pulse < 1 ? mix(1, 0.35, pulse) : 0, 0.10); }

    /* ---- 고리: 저마다 다른 쪽으로 돌다가 하나씩 잠긴다. 정적에서 깨져 멈춘 듯 떠 있다가, 유성이 꿰뚫고 지나갈 때 날아간다 ---- */
    S.hoops.forEach((h, i) => {
      const way = i % 2 ? -1 : 1, turn = windDown(Math.min(t, T.hush), h.lock, 3.6 + 0.5 * i, 0.22) * way, on = swell(t - h.lock + 0.03, 0.04, 0.05, 0.4), loose = 1 - settle(clamp((t - h.lock + 0.4) / 0.4, 0, 1), 1.2), lean = mul(mul(this.face, spin(i % 2 ? 0 : 1, 0.9 * loose * way)), spin(2, turn));
      K.pose(G.hoop + i, h.at, 1 + 0.05 * on, lean, null, ((0.34 + 0.30 * smooth(h.lock, h.lock + 0.2, t)) + 0.66 * on * soft) * lit, 0.02 * smooth(T.hush, T.hush + 0.1, t), 0); K.cut(G.hoop + i, T.hush + 0.03 * i, through(S, i) + 0.75, { hold: through(S, i) - T.hush - 0.03 * i, heat: smooth(T.wake + 0.3, T.wake + 0.5, t), force: 3.4, sweep: 0 });
    });

    /* ---- 별빛 조각: 별에서 둘레로 하나씩 떨어져 돌을 세운다. 아직 아무것도 다치게 하지 않는다 ---- */
    for (const c of S.crown) {
      const h = t - c.t; if (h > -0.24 && h < 0.12) K.beams.put(at.x, at.y, at.z, 0.16 * Math.max(0.6, k), c.at.x, c.at.y + 0.3, c.at.z, c.seed, out((h + 0.24) / 0.22, 1.2), into((h + 0.10) / 0.22, 1.4) * 0.98 + clamp((h + 0.24) / 0.22, 0, 1) * 0.72 * (h < -0.10 ? 1 : 0), 1, 0, 6, lit, c.seed * 3, 0.1);
      if (h > 0 && h < 0.45 && this.rich) { const e = Math.exp(-h * 8) * lit; K.flares.put(c.at.x, c.at.y + 0.9 * k, c.at.z, 1.7 * Math.max(0.6, k), 0, e, 0, c.seed, e, 0, 1, 0.4); }
    }
    /* ---- 겨눈 자리에 서는 네모 빛기둥. 떨어질 곳을 알린다 ---- */
    { const e = smooth(0.15, 0.7, t) * lit; if (e > 0.01) K.beams.put(S.target.x, S.target.y + 46, S.target.z, (0.55 + 0.35 * pulse) * Math.max(0.6, k), S.target.x, S.target.y - 0.3, S.target.z, 0.37, 1, 0, 0.62 + 0.3 * pulse, 0, 5, 0.70 * e, time * 0.5, 0.18); }

    /* ---- 유성 ---- */
    const M = where(S, t), body = S.body; if (t > T.wake - 0.04) {
      const wake = smooth(T.wake - 0.04, T.wake + 0.12, t), flick = 0.95 + 0.05 * Math.sin(time * 11), a = t * 1.1; K.pose(G.rock, M, wake, mul(mul(mul(this.face, spin(0, -a)), spin(2, 0.4 * a)), spin(1, 0.7)), null, (0.72 + 0.28 * heat) * flick * (fin > 0 ? Math.exp(-fin * 1.1) : 1), 0, 0); K.cut(G.rock, T.fall + 0.015, T.fall + 1.7, { heat: 1.35, force: 2.7 * Math.max(0.6, k), sweep: 0 });
      if (fin < 0.10) { // 불꼬리 두 겹과 머리의 빛
        const e = wake * (1 - smooth(0.02, 0.10, fin)), L = body * mix(9, 6.2, heat), tail = add(M, S.path.n, L), tail2 = add(M, S.path.n, L * 0.62); K.beams.put(M.x, M.y, M.z, body * 1.62, tail.x, tail.y, tail.z, 0.23, 1, 0, 1, 2, 2.1, e * 0.94, 0, 0); K.beams.put(M.x, M.y, M.z, body * 1.12, tail2.x, tail2.y, tail2.z, 0.71, 1, 0, 1, 2, 1.7, e * 0.95, 0, 0);
        for (let i = this.rich + 1; i >= 0; i--) { const p = add(M, S.path.n, body * 2.3 * i * (0.4 + 0.6 * smooth(0, 0.3, q))), w = 1 - 0.13 * i; K.flares.put(p.x, p.y, p.z, body * 2.55 * w, 6, 1 - 0.10 * i, 0, 0.13 + 0.29 * i, e * (1 - 0.12 * i), 0, 1, 0); } // 카메라를 보는 불길을 길을 따라 겹친다
        K.flares.put(M.x, M.y, M.z, body * (3.4 + 0.6 * heat), 4, e * (0.45 + 0.35 * heat) * soft, 0, 0.3, e * soft, 0, 1, 0);
      }
    } else { K.pose(G.rock, M, 0, this.face, null, 0, 0, 0); K.cut(G.rock, T.fall, T.end, {}); }

    /* ---- 떨어지는 순간: 네모난 빛기둥 하나가 하늘까지 서고, 물결을 따라 작은 기둥이 둘러 솟는다 ---- */
    if (fin > 0 && fin < 1.35) {
      const wide = 0.42 * r * settle(fin / 0.10, 2.2) * (1 - 0.80 * smooth(0.30, 1.0, fin)); K.beams.put(S.target.x, S.target.y + 110 * Math.max(0.6, k), S.target.z, Math.max(0.05, wide), S.target.x, S.target.y - 0.4 * r, S.target.z, 0.61, 1, 0, 1.3, 1.25, 3.4 - calm, (1 - smooth(mix(0.35, 0.10, near), mix(1.12, 0.72, near), fin)) * mix(1, 0.8, calm), 0.35 + fin * 1.1, smooth(0.72, 1.12, fin) * (1 - near)); // 먼저 고르게 옅어지고, 어두워진 뒤에 칸으로 흩어진다. 밝은 채로 흩어지면 칸마다 깜빡인다
      const n = COLUMNS[S.grade], w0 = S.seed % 7; for (let i = 0; i < n; i++) { const d = r * (i % 2 ? 0.74 : 0.52), a = (i / n) * TAU + w0, h = t - reached(d, r); if (h <= 0 || h > 0.75) continue; const x = S.target.x + Math.cos(a) * d, z = S.target.z + Math.sin(a) * d; if (Math.hypot(x - camera.position.x, z - camera.position.z) < NEAR * (1 + near)) continue; const tall = (i % 2 ? 11 : 17) * k * out(h / 0.12, 2); K.beams.put(x, S.target.y - 3 * k, z, 0.055 * r * (1 - 0.7 * smooth(0.2, 0.7, h)), x, S.target.y + tall, z, i * 0.13, 1, 0, 1, 1, 4, (1 - smooth(0.35, 0.72, h)) * (1 - (0.4 + 0.25 * calm) * near), h * 2 + i, smooth(0.15, 0.7, h)); }
      const g = Math.exp(-fin * 3.6), q = Math.min(1, off / (1.35 * r)); // 코앞에 떨어뜨려도 화면이 온통 하얘지지 않게, 가까우면 보이는 크기를 묶는다
        const pull = 0.55 * r * q, front = Math.max(pull, Math.min(0.95 * r, off - 6.5)); K.flares.put(S.target.x, S.target.y + 0.30 * r, S.target.z, 1.9 * r * q * (off - front) / Math.max(off - pull, 1), 7, g * soft, 0, 0.5, (1 - smooth(mix(0.45, 0.14, near), mix(0.85, 0.46, near), fin)) * mix(1, 0.7, calm), 0, 1, front); // 터져 나오는 조각보다 앞에 둔다. 조각은 섬광이 사그라들며 그 속에서 드러난다
    }
    /* ---- 여운: 구덩이 위로 올라오는 잉걸빛 ---- */
    { const warm = smooth(4.35, 4.9, t) * (1 - smooth(6.6, T.rest, t)); if (warm > 0.01) K.flares.put(S.target.x, S.target.y + 0.02 * r, S.target.z, 1.5 * r, 4, warm * (0.8 + 0.06 * Math.sin(time * 5)), 0, 0.6, warm, 0, 0.42, 1.5); }

    /* ---- 땅 한 장: 별의 표식, 다가오는 그림자, 물결의 빛, 식어 가는 구덩이 ---- */
    { const seen = smooth(0.1, T.gather, t), ember = smooth(T.wake + 0.15, T.fall, t), m = t < T.wake ? (0.46 + 0.45 * pulse) * lit + 0.03 * black : 0.10 + 0.75 * ember * (fin < 0 ? 1 : 1 - smooth(0.05, 0.5, fin)), base = this.base ?? S.target.y;
      U.uAt.value.set(S.target.x, S.target.y, S.target.z); U.uSpan.value = 1.42 * r; U.uMarkAt.value.set(MARKS.star[0], MARKS.star[1]); U.uMark.value.set(r / 0.955, seen, m, fin > 0 ? smooth(0, 0.35, fin) : 0); U.uRound.value = 1; U.uReach.value = 1.02 * r; U.uWave.value.set(fin > 0.01 ? crest(t, r) : 0, fin > 0.01 ? Math.pow(clamp(1 - fin / 1.1, 0, 1), 1.2) * 1.15 : 0, this.tile(), 0);
      U.uPit.value.set(0.99 * (0.40 * smooth(T.fall + 0.05, T.fall + 0.3, t) + 0.60 * smooth(T.fall + 0.75, T.fall + 1.9, t)) * (1 - smooth(5.8, 8.0, t)), base, 0.55 * this.tile()); U.uUnder.value.set(r * mix(0.30, 1.0, Math.pow(q, 0.8)), 0.80 * smooth(T.wake - 0.05, T.wake + 0.35, t) * (1 - smooth(0, 0.18, fin))); K.sheet.visible = seen > 0; }
    K.end();

    /* ---- 세계에 주는 것 ---- */
    const lamps: Lamp[] = [], add1 = (p: V3, y: number, range: number, v: number): void => { if (v > 0.01) lamps.push({ x: p.x, y: p.y + y, z: p.z, range, k: v }); }; add1(S.target, 9 * k, 34 * Math.max(0.7, k), (0.7 + 1.1 * pulse * soft) * star); add1({ x: S.from.x, y: S.target.y, z: S.from.z }, 6, 16, (0.4 + 0.7 * pulse * soft) * star);
    if (fin < 0) { add1({ x: mix(S.target.x, M.x, 0.35), y: mix(S.target.y, M.y, 0.35), z: mix(S.target.z, M.z, 0.35) }, 4, mix(30, 62, heat), 7.5 * heat * smooth(T.wake, T.wake + 0.2, t)); add1(S.target, 3, 26, 3.2 * heat); }
    else { add1(S.target, 7 * Math.max(0.7, k), 64 * Math.max(0.6, k), 9.5 * swell(fin + 0.01, 0.01, 0.10, 1.1) * soft); add1(S.target, 1.5, 26 * Math.max(0.7, k), 3.6 * smooth(4.3, 4.8, t) * (1 - smooth(6.6, T.rest, t))); }
    const gloom = Math.max(0.86 * dusk, black), ease = 1 - smooth(5.6, 7.2, t), flash = swell(fin + 0.01, 0.01, 0.08, 0.6) * soft; return {
      lamps, light: P.light, dim: gloom * back * (1 - 0.35 * heat) * (1 - 0.4 * flash), veil: (0.96 * dusk + 0.30 * black) * back * (1 - 0.35 * heat * (fin < 0 ? 1 : up)) * (1 - 0.55 * flash),
      press: [[S.target.x, S.target.z, r * mix(0.45, 1.18, fin < 0 ? Math.max(0.5 * dusk, heat) : 1), 0.95 * Math.max(0.55 * smooth(0.2, 1.2, t), heat, fin > 0 ? 1 : 0) * ease, 0.8 * smooth(0, 0.12, fin) * ease]], act: ArcMeteorAct.act(S, t), jolt: ArcMeteorAct.jolt(S, t),
    };
  }
  private tile(): number { return this.stage.r / (GRADES[this.stage.grade].wave + 0.5); }

  /* 벽돌을 모두 놓는다 */
  private build(): void {
    const S = this.stage, D = GRADES[S.grade], k = Math.max(0.6, S.k), r = ArcScore.rng(S.seed, 5), L = this.kit.bricks, M = new Mason(L), a = (lo: number, hi: number): number => lo + (hi - lo) * r(), v = (x: number, y: number, z: number): V3 => ({ x, y, z }), cube = (h: number): V3 => ({ x: h, y: h, z: h }); L.begin(); L.from = 0; L.to = T.rest;
    /* 유성: 울퉁불퉁한 바위. 녹은 덩이와 검은 덩이가 섞여 있다 */
    const e = S.body / (D.body + 0.5); for (const [x, y, z] of ball(D.body)) { const q = 1 + a(-0.05, 0.13); M.stack({ group: G.rock, home: v(x * e * q, y * e * q, z * e * q), half: v(e * a(0.48, 0.66), e * a(0.48, 0.66), e * a(0.48, 0.66)), tile: TILE.ember, t: 0.3, span: 0.2, seed: r(), from: S.path.end, turns: 0 }); }
    /* 룬 고리: 하늘의 별 사이에서 날아와 제자리에 박힌다 */
    S.hoops.forEach((h, i) => { const parts = i === 0 ? ArcHoop.runes(h.r, D.runes, S.seed % 7) : i === 1 ? ArcHoop.belt(h.r, D.belt, TILE.nest) : [...ArcHoop.runes(h.r, D.runes + 8, S.seed % 5 + 3), ...ArcHoop.belt(h.r * 1.17, D.belt, TILE.key)]; for (const p of parts) { const span = a(0.36, 0.55), land = h.lock - 0.30 + 0.26 * p.u, w = r() * TAU, d = S.seat.r * a(1.4, 3.2); M.stack({ group: G.hoop + i, home: v(p.x, p.y, 0), half: p.half, tile: p.tile, t: land - span, span, seed: r(), from: add(add(S.seat.at, S.right, Math.cos(w) * d), UP, Math.abs(Math.sin(w)) * d), turns: a(0.2, 0.7) * (i % 2 ? 1 : -1), lie: p.lie }); } });
    /* 판정 반지름에 서는 돌. 물결이 닿으면 무너진다 */
    const end = reached(S.r, S.r); S.crown.forEach((c, i) => { const w = 0.40 * k, big = i % 4 === 0; M.pillar({ ...c.at, y: c.at.y - 0.5 }, v(w * (big ? 1.35 : 1), (big ? 1.9 : 1.15) * k * 0.5 + 0.3, w * (big ? 1.35 : 1)), big ? TILE.nest : TILE.rune + Math.floor(c.seed * 21.99), c.t, 0.16, end - 0.02, 1, 0, r()); });
    /* 땅의 칸이 솟는 물결. 판정 반지름을 넘지 않는다. 땅은 한꺼번에 꺼지므로, 물마루가 올 때까지 칸이 제자리를 덮고 있다 */
    { const e = this.tile(), n = D.wave; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { if (Math.hypot(i, j) > n + 0.3) continue; const d = Math.hypot(i, j) * e, x = S.target.x + S.right.x * i * e + S.ahead.x * j * e, z = S.target.z + S.right.z * i * e + S.ahead.z * j * e, high = mix(6.0, 1.7, Math.pow(d / S.r, 0.8)) * k * a(0.55, 1.25); M.swell({ x, y: this.o.ground(x, z), z }, v(e * 0.485, high * 0.5 + 0.5, e * 0.485), reached(d, S.r), high, r(), 0, T.fall); } }
    /* 정적에 떠오르는 돌과 흙. 땅이 먼저 숨을 멈춘다. 떨어지면 바깥으로 날아간다 */
    for (let i = 0; i < D.clods; i++) { const w = r() * TAU, d = S.r * Math.sqrt(a(0.02, 0.98)), x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, h = k * (i % 6 ? a(0.10, 0.27) : a(0.28, 0.46)), out1 = a(7, 20) * k; M.clod({ x, y: this.o.ground(x, z) - 0.1, z }, v(h * a(0.7, 1.2), h * a(0.6, 1), h * a(0.7, 1.2)), i % 3 ? TILE.ember : TILE.turf, a(2.25, 3.0), reached(d, S.r), a(0.7, 3.8) * k, v(Math.cos(w) * out1, a(9, 21) * Math.sqrt(k), Math.sin(w) * out1), a(0.3, 1.2), r()); }
    /* 하늘 높이 튀었다가 늦게 떨어지는 불붙은 조각 */
    for (let i = 0; i < RAIN[S.grade]; i++) { const w = r() * TAU, s = a(3, 9.5) * k, h = k * a(0.28, 0.62); M.clod({ x: S.target.x + Math.cos(w) * 2 * k, y: S.target.y + 0.5, z: S.target.z + Math.sin(w) * 2 * k }, v(h, h * a(0.7, 1), h), TILE.ember, T.fall + 0.02, T.fall + 0.03 + 0.2 * r(), 0, v(Math.cos(w) * s, a(22, 34) * Math.sqrt(k), Math.sin(w) * s), a(2.2, 4), r()); }
    L.end();
  }

  /* 입자를 심는다. 별빛의 것은 정적 전에 모두 꺼진다 */
  private sow(): number {
    const S = this.stage, D = GRADES[S.grade], k = Math.max(0.6, S.k), r = S.r, R = ArcScore.rng(S.seed, 3), sow = ArcSow.make(R, D.motes / 1200, T.rest), a = (lo: number, hi: number): number => sow.a(lo, hi), many = (n: number, least = 1): number => sow.many(n, least), at = S.seat.at, Z: V3 = { x: 0, y: 0, z: 0 }, tip = this.o.tip(), up = (y: number): V3 => ({ x: 0, y, z: 0 });
    /* 하늘 가득 돋았다가 한 점으로 끌려가는 별. 수는 품질마다 정해 두고 더 줄이지 않는다 */
    const base = Math.atan2(S.ahead.x, S.ahead.z); for (let i = 0; i < D.stars; i++) { const w = base + a(-1.25, 1.25), h = 0.10 + 1.0 * Math.pow(R(), 0.85), d = 118, t = a(0.0, 0.55), end = a(0.95, 1.55), leave = clamp((end - a(0.34, 0.52) - t) / (end - t), 0.05, 0.9); sow.mote(7, t, { x: S.from.x + Math.sin(w) * Math.cos(h) * d, y: S.from.y + Math.sin(h) * d, z: S.from.z + Math.cos(w) * Math.cos(h) * d }, at, end - t, a(0.55, 1.5) * (i % 9 ? 1 : 1.7), 0, leave, 0, 0, a(0.7, 1)); }
    /* 별 둘레와 지팡이 끝으로 감겨 드는 빛 */
    for (const v of [0.75, ...T.locks]) sow.suck(at, v - 0.35, 0.4, many(90, 4), { near: 0.5 * S.seat.r, far: 1.7 * S.seat.r, flat: S.seat.r, life: [0.3, 0.5], size: 0.022 * S.seat.r, floor: S.target.y + 1 }); sow.suck(tip, 0, 0.7, many(50, 4), { near: 0.5, far: 2.2, flat: 1, life: [0.28, 0.5], size: 0.045, floor: S.target.y + 0.15 });
    for (const c of S.crown) sow.burst(c.at, c.t, many(12, 2), k, { out: 3.5 * k, lift: 5 * k, far: 0.3, kind: 0, life: [0.14, Math.max(0.16, Math.min(0.42, T.hush - c.t))], size: [0.06, 0.12], g: -12, drag: 1.4, hot: 0.7, alpha: 1 });
    /* 유성이 지나온 길에 떨구는 불티와 연기 */
    for (let i = 0; i < many(420); i++) { const t = mix(T.wake + 0.05, T.fall - 0.02, Math.pow(R(), 0.7)), p = where(S, t), b = S.body, o = { x: a(-1, 1), y: a(-1, 1), z: a(-1, 1) }, n = S.path.n, s = a(4, 20), q = i % 5 === 0; sow.mote(q ? 2 : i % 3 ? 0 : 1, t, add(p, o, 0.75 * b), { x: n.x * s + o.x * 6, y: n.y * s + o.y * 6, z: n.z * s + o.z * 6 }, q ? a(0.7, 1.3) : a(0.3, 0.8), q ? b * a(0.35, 0.7) : b * a(0.02, 0.055), q ? 0.5 : -6, 1.2, 0, q ? 0.7 : 1, q ? 0.5 : 1); }
    /* 떨어지는 순간: 불티, 금 조각, 물결을 뒤따라 눕는 먼지 */
    const f = T.fall + 0.02; sow.burst(S.target, f, many(330, 14), k, { out: 27 * k, lift: 30 * k, far: 0.3 * r, kind: 0, life: [0.5, 1.6], size: [0.09, 0.24], g: -17, drag: 0.9, hot: 1, alpha: 1, late: 0.35 }); sow.burst(S.target, f, many(230, 8), k, { out: 25 * k, lift: 26 * k, far: 0.3 * r, kind: 1, life: [0.5, 1.5], size: [0.09, 0.26], g: -20, drag: 0.9, hot: 1, alpha: 1, late: 0.35 });
    for (let i = 0; i < many(190, 10); i++) { const w = R() * TAU, d = r * a(0.25, 1.0), s = a(4, 17) * k, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d; sow.mote(2, reached(d, r) + a(0.02, 0.14), { x, y: S.target.y + a(0.2, 1.4), z }, { x: Math.cos(w) * s, y: a(0.8, 5) * k, z: Math.sin(w) * s }, a(1.0, 2.0), a(1.1, 2.7) * k, -0.5, 1.9, 0, 0.75, 0.6); }
    /* 연기 기둥: 11 m 아래의 바닥은 시전 자리에서 보이지 않으므로, 연기와 불티가 테두리 위로 올라온다 */
    for (let i = 0; i < many(170, 12); i++) { const w = R() * TAU, d = r * 0.55 * Math.sqrt(R()), t = a(4.25, 6.3); sow.mote(2, t, { x: S.target.x + Math.cos(w) * d, y: S.target.y - 1.5 * k, z: S.target.z + Math.sin(w) * d }, { x: Math.cos(w) * a(0, 1.2), y: a(3.2, 7.5) * k, z: Math.sin(w) * a(0, 1.2) }, a(1.3, 2.1), a(1.4, 3.4) * k, 0.1, 0.5, 0.6, t < 5 ? 0.65 : 0.25, 0.5); }
    for (let i = 0; i < many(260, 14); i++) { const w = R() * TAU, d = r * 0.8 * Math.sqrt(R()), t = a(4.5, 7.0); sow.mote(0, t, { x: S.target.x + Math.cos(w) * d, y: S.target.y - 1.0 * k, z: S.target.z + Math.sin(w) * d }, up(a(2.5, 7) * k), a(0.9, 1.9), a(0.06, 0.13) * k, 0.4, 0.4, 0.9, 0.85, 1); }
    /* 다 끝난 구덩이 위로 늦게 피어오르는 불티. 수를 품질로 줄이지 않는다 */
    const late = ArcSow.make(ArcScore.rng(S.seed, 12), 1, T.end); for (let i = 0; i < 7; i++) late.mote(6, 6.9 + i * 0.24, { x: S.target.x + late.a(-0.6, 0.6) * r, y: S.target.y - 0.8, z: S.target.z + late.a(-0.6, 0.6) * r }, up(late.a(1.8, 2.8)), late.a(1.2, 1.7), 0.2 * k, 0, 0, late.a(0.8, 1.3), 0.95, 1);
    const { list, top } = sow.settle(D.motes, m => m[9] === 7); ArcSow.to(this.kit.motes, [...list, ...late.all]); return top + 7;
  }
}
const ArcMeteor = { STAR, FIRE, detail, make: (kit: ArcKitBox, stage: Stage, o: Seat): Meteor => new Meteor(kit, stage, o) };
export type ArcMeteorShow = Meteor;
export default ArcMeteor;
