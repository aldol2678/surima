/* 빙결 3 · 블리자드 소용돌이의 그림. 규칙(src/arc-blizzard-rules.ts)이 정한 시각과 자리에 회오리·눈보라·얼음 길·서리 가시를 그린다.
   지팡이 끝에서 가로 회오리가 터져 들판을 가로질러 길게 뻗는다(voxel snowflakes · 나선 띠 · 얼음 조각 · 눈보라 안개).
   회오리가 지나간 자리는 풀이 꺾이고 땅이 얼어붙어 타일 얼음 길이 되며, 길 가장자리에 낮은 반투명 서리 가시가 돋는다.
   바람이 잦아들면 하늘은 1초에 걸쳐 낮으로 돌아오고, 얼음 길과 가시·반짝임은 잠시 더 남았다가 사라진다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않는다. 세계에 주는 것(빛, 어두움, 눕는 풀)은 Air로 돌려준다. */
import ArcScore from './arc-score.ts';
import ArcBlizzardAct from './arc-blizzard-act.ts';
import ArcBlizzardRules from './arc-blizzard-rules.ts';
import ArcKit from './arc-kit.ts';
import type { Grade, Stage, V3 } from './arc-blizzard-rules.ts';
import type { ArcKitBox, Detail } from './arc-kit.ts';
import type { Air, Lamp, Press } from './arc-air.ts';

const { GRADES, SPIKE_SPAN, progress, reached, gale, storm: stormAt, linger, reachOf, halfWidth, BENDS } = ArcBlizzardRules;
const { smooth, clamp, swell } = ArcScore, TAU = Math.PI * 2, ROAD_EDGE = 1.0; // arc-road.glsl의 ROAD_EDGE

function detail(grade: Grade): Detail {
  const D = GRADES[grade];
  return { bricks: 1, groups: 1, beams: 1, flares: D.flares, motes: D.moteCap, sheet: 4, ice: D.ice };
}

class Blizzard {
  readonly stage: Stage; private kit: ArcKitBox; private tip: () => V3; private ground: (x: number, z: number) => number; private grass: (x: number, z: number) => number; private key: V3;
  /* 살아 있는 입자의 가장 많은 수 (상한 검사와 표시에 쓴다) */
  readonly most: number; private laid: number;

  constructor(kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }) {
    this.kit = kit; this.stage = stage; this.tip = o.tip; this.ground = o.ground; this.grass = o.grass ?? ((): number => 0.5);
    const S = stage, L = S.L, u = (v: V3): V3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
    this.key = u({ x: S.axY.x * 0.72 + S.axX.x * 0.30 + S.axD.x * 0.30 + o.sun.x * 0.35, y: S.axY.y * 0.72 + S.axX.y * 0.30 + S.axD.y * 0.30 + o.sun.y * 0.35, z: S.axY.z * 0.72 + S.axX.z * 0.30 + S.axD.z * 0.30 + o.sun.z * 0.35 });
    kit.u.uKey.value.set(this.key.x, this.key.y, this.key.z);
    kit.u.uFunnel.value.set(L.funnel, L.r0, L.r1, L.lift); kit.u.uRoad.value.set(L.road, L.near, L.far, S.seed % 97);
    kit.u.uAxisD.value.set(S.axD.x, S.axD.y, S.axD.z); kit.u.uAxisX.value.set(S.axX.x, S.axX.y, S.axX.z); kit.u.uAxisY.value.set(S.axY.x, S.axY.y, S.axY.z);
    kit.u.uIceK.value.set(S.T.spikeOut, SPIKE_SPAN, 0.22, 0);
    this.buildRoad(); this.buildIce(); this.most = this.sow(); this.laid = 0;
  }

  /* 얼음 길: 땅의 높이를 따라 자리를 미리 재어 둔다. 깨진 테두리가 들어갈 만큼 넓게 잰다 */
  private buildRoad(): void {
    const S = this.stage, L = S.L.road, g = this.ground;
    this.kit.setRoad((u: number, v: number, out: Float32Array, at: number): void => { const s = u * (L + ROAD_EDGE), lat = v * (halfWidth(S, s / L) + ROAD_EDGE), x = S.from.x + S.ahead.x * s + S.right.x * lat, z = S.from.z + S.ahead.z * s + S.right.z * lat; out[at] = x; out[at + 1] = g(x, z); out[at + 2] = z; });
  }

  /* 길 가장자리의 낮은 서리 가시. 시각과 자리가 정해져 있어 한 번만 올려 보낸다 */
  private buildIce(): void {
    const S = this.stage, D = GRADES[S.grade], R = ArcScore.rng(S.seed, 11), L = this.kit.ice!, Lr = S.L.road, thin = 96 / D.ice * Lr / 15;
    L.begin(); L.from = 0; L.to = S.T.end;
    const put = (s: number, side: number, lat0: number, hMin: number, hMax: number): void => {
      const u = s / Lr, hw = halfWidth(S, u), lat = side * hw * lat0, x = S.from.x + S.ahead.x * s + S.right.x * lat, z = S.from.z + S.ahead.z * s + S.right.z * lat, y = this.ground(x, z) - 0.025;
      const big = R() < 0.14 ? 1 : 0, h = (hMin + (hMax - hMin) * Math.pow(R(), 1.25) + big * 0.22) * (1 - 0.30 * u), w = (0.068 + 0.072 * R() + big * 0.042) * (0.85 + 0.55 * h);
      L.put(x, y, z, w, h, R() * TAU, (R() - 0.5) * 0.38, (R() - 0.5) * 0.38, reached(u) + 0.01 + 0.04 * R(), R(), 0, 0, R(), 0.62 + 0.38 * R(), 0, 0);
    };
    for (let s = 0.85; s < Lr - 0.45; s += (0.40 + 0.32 * R()) * thin) {
      for (const side of [-1, 1] as const) {
        if (R() < 0.08) continue;
        put(s + (R() - 0.5) * 0.2, side, 0.80 + 0.19 * R(), 0.18, 0.56);
        if (R() < 0.42) put(s + (R() - 0.5) * 0.45, side, 0.62 + 0.24 * R(), 0.10, 0.25); // 길 안쪽 가장자리의 잔가시
        if (R() < 0.20) put(s + (R() - 0.5) * 0.3, side, 0.95 + 0.05 * R(), 0.08, 0.20); // 가장자리의 풀 사이에 돋은 것
      }
    }
    /* 길이 끝나는 데에도 돋는다. 여기까지 언다는 표시다 */
    for (let v = -0.92; v < 0.94; v += (0.13 + 0.12 * R()) * Math.max(1, 96 / D.ice * 0.8)) put(Lr - 0.12 - 0.55 * R(), v < 0 ? -1 : 1, Math.abs(v), 0.14, 0.50);
    L.end();
  }

  /* 입자를 심는다: 눈송이(갈래 7) · 얼음 조각(1) · 눈보라 안개(2) · 지팡이 불티(0) · 길 위 반짝임(8) */
  private sow(): number {
    const S = this.stage, T = S.T, L = S.L, D = GRADES[S.grade], R = ArcScore.rng(S.seed, 12), M = this.kit.motes, Lr = L.road, Lf = L.funnel, a = (lo: number, hi: number): number => lo + (hi - lo) * R();
    const tip = S.tip, ax = (s: number, lat: number, up: number): V3 => { const w = clamp(s / Lf, 0, 1); return { x: tip.x + S.axD.x * s + S.axX.x * lat + S.axY.x * (L.lift * w * w + up), y: tip.y + S.axD.y * s + S.axX.y * lat + S.axY.y * (L.lift * w * w + up), z: tip.z + S.axD.z * s + S.axX.z * lat + S.axY.z * (L.lift * w * w + up) }; };
    M.begin(); M.from = 0; M.to = T.end + 0.01;
    /* 눈송이: 가는 동안 내내 지팡이 끝에서 태어나 축을 감으며 앞으로 쏟아진다 */
    for (let i = 0; i < D.flakes; i++) {
      const b = T.gust + 0.02 + (T.holdEnd + 0.25 - T.gust - 0.02) * Math.pow(R(), 0.86), life = Math.max(0.35, Math.min(a(0.75, 2.1), T.spent + 0.06 - b));
      M.put(0, 0, 0, b, 0, 0, 0, life, a(0.030, 0.068), 7, 0, R(), 0.6, 0, 0.6, 1);
    }
    /* 얼음 조각: 회오리 속에서 부딪혀 튀어 나가는 잔 결정 */
    for (let i = 0; i < D.shards; i++) {
      const b = a(T.gust + 0.03, T.holdEnd + 0.15), s0 = a(0.4, Math.max(0.8, progress(b) * Lf * 0.85)), w = clamp(s0 / Lf, 0, 1), rr = a(0.05, 0.9) * (L.r0 + (L.r1 - L.r0) * Math.pow(w, 0.8)), ang = R() * TAU;
      const p = ax(s0, Math.cos(ang) * rr, Math.sin(ang) * rr), fw = a(8, 17), out2 = a(0.6, 3.4), life = Math.max(0.22, Math.min(a(0.35, 0.85), T.spent + 0.04 - b));
      M.put(p.x, p.y, p.z, b, S.axD.x * fw + S.axX.x * Math.cos(ang) * out2, S.axD.y * fw + S.axX.y * Math.cos(ang) * out2 + a(0.4, 2.2), S.axD.z * fw + S.axX.z * Math.cos(ang) * out2 + Math.sin(ang) * out2 * 0.3, life, a(0.028, 0.075), 1, -4.5, R(), 0.9, a(1.5, 3.5) * (R() < 0.5 ? 1 : -1), 0.7, 0.85);
    }
    /* 눈보라 안개: 회오리 둘레에서 부풀어 앞으로 흐르는 눈 뭉게구름. 먼 쪽으로는 길 끝을 넘어 흩어진다 */
    for (let i = 0; i < D.puffs; i++) {
      const far = i % 4 === 3, b = a(T.gust + 0.02, far ? T.surge1 - 0.2 : T.holdEnd - 0.15), w = clamp(progress(b) * (far ? 1.0 : a(0.25, 0.95)), 0.05, 1), s0 = w * Lf, rr = a(0.2, 1.0) * (L.r0 + (L.r1 - L.r0) * Math.pow(w, 0.8)) * 0.8, ang = R() * TAU, p = ax(s0, Math.cos(ang) * rr, Math.sin(ang) * rr + 0.25);
      const fw = far ? a(8, 13) : a(3.5, 7.5), life = Math.max(0.5, Math.min(far ? a(1.2, 1.9) : a(0.9, 1.7), T.spent + (far ? 0.55 : 0.1) - b));
      M.put(p.x, p.y, p.z, b, S.axD.x * fw + S.axX.x * a(-1.8, 1.8), S.axD.y * fw + a(0.2, 1.4), S.axD.z * fw + S.axX.z * a(-1.8, 1.8), life, far ? a(1.3, 2.6) : a(0.6, 1.5), 2, 0, R(), a(0.85, 1.3), 0, a(0.3, 0.55), a(0.3, 0.55));
    }
    /* 지팡이 끝의 불티: 터지는 순간과 바람이 부는 동안 잔 결정 가루가 튄다 */
    for (let i = 0; i < 36; i++) {
      const b = a(T.gust, T.spent - 0.3), p = ax(a(0, 0.5), a(-0.12, 0.12), a(-0.12, 0.12)), fw = a(5, 15), life = Math.max(0.18, Math.min(a(0.2, 0.5), T.spent + 0.1 - b));
      M.put(p.x, p.y, p.z, b, S.axD.x * fw + S.axX.x * a(-2.4, 2.4), S.axD.y * fw + a(-1.2, 2.0), S.axD.z * fw + S.axX.z * a(-2.4, 2.4), life, a(0.045, 0.095), 0, 0, R(), 1.3, 0, 0.85, 1);
    }
    /* 길 위 반짝임: 언 면에 빛이 걸리는 순간에만 번쩍인다. 셋에 둘은 점, 나머지는 갈래가 있고 크기도 저마다 다르다. 띄엄띄엄 무리 지어 있다 */
    let cs = 0, cv = 0;
    for (let i = 0; i < D.sparkles; i++) {
      if (i % 3 === 0) { cs = a(0.7, Lr - 0.6); cv = a(-0.85, 0.85); } const s = clamp(cs + a(-0.9, 0.9) * (i % 3 ? 1 : 0), 0.6, Lr - 0.5), lat = clamp(cv + a(-0.22, 0.22) * (i % 3 ? 1 : 0), -0.92, 0.92) * halfWidth(S, s / Lr), x = S.from.x + S.ahead.x * s + S.right.x * lat, z = S.from.z + S.ahead.z * s + S.right.z * lat, b = reached(s / Lr) + a(0.12, 0.5);
      const end = Math.min(T.end - 0.03, T.roadOut0 + 0.3 + R() * (T.roadOut1 - T.roadOut0 - 0.15)), life = Math.max(0.3, end - b);
      M.put(x, this.ground(x, z) + 0.075, z, b, 0, 0, 0, life, 0.07 + 0.25 * Math.pow(R(), 2.4), 8, 0, R(), 0, 0, a(0.45, 0.7), a(0.7, 1));
    }
    M.end(); return M.n;
  }

  /* time: 흐르는 결의 시각(초). calm: 눈 보호, night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, T = S.T, L = S.L, k = clamp(L.k, 0.5, 1.5), U = K.u, calm = o.calm ? 1 : 0, soft = calm ? 0.55 : 1, night = o.night || 0, tt = time;
    U.uT.value = t; U.uTime.value = tt; U.uGlow.value = (1 - 0.35 * night) * (calm ? 0.72 : 1); K.begin(); K.play(t);
    if (t >= T.end) { K.clear(); return { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }; }
    const g = gale(S, t), p = progress(t), { head, tail } = reachOf(S, t), storm = stormAt(S, t), lg = linger(S, t), tip = this.tip(), Lr = L.road, Lf = L.funnel;
    U.uAxisO.value.set(tip.x, tip.y, tip.z);
    /* ---- 가로 회오리: 지팡이 끝에서 앞으로 뻗는 나팔 ---- */
    const span = head - tail, swirl = smooth(T.gust - 0.02, T.gust + 0.10, t) * smooth(0.0, 1.1, span) * (0.55 + 0.45 * g);
    if (span > 0.04 && swirl > 0.004) {
      K.swirl.visible = true; U.uFront.value.set(head, tail, 0, 0); U.uSwirlK.value.set(swirl, 2.5, 1.15, 1.0);
    }
    /* ---- 얼어붙은 얼음 길 ---- */
    const frontRoad = p * Lr;
    if (t >= T.surge0 && lg > 0.002) { K.road.visible = true; U.uRoadK.value.set(frontRoad, lg, 0.82 + 0.18 * Math.sin(tt * 1.9), 0); }
    /* ---- 빛의 눈: 지팡이 끝의 섬광, 회오리 머리의 빛, 먼 쪽 눈보라 안개 ---- */
    const at = (s: number, lat: number, up: number): V3 => { const w = clamp(s / Lf, 0, 1); return { x: tip.x + S.axD.x * s + S.axX.x * lat + S.axY.x * (L.lift * w * w + up), y: tip.y + S.axD.y * s + S.axX.y * lat + S.axY.y * (L.lift * w * w + up), z: tip.z + S.axD.z * s + S.axX.z * lat + S.axY.z * (L.lift * w * w + up) }; };
    const fl = K.flares, gl = swell(t - T.gust, 0.05, 0.10, 0.45); if (gl > 0.01) fl.put(tip.x, tip.y, tip.z, 0.72 + 0.5 * gl, 0, gl * soft, 0, 0.2, gl, 0, 1, 0.25);
    const w01 = clamp(head / Lf, 0, 1), hd = at(head, 0.16 * Math.sin(w01 * 2.8 - tt * 1.6) * w01, 0);
    if (g > 0.01) {
      fl.put(hd.x, hd.y, hd.z, (1.5 + 2.7 * clamp(head / Lf, 0, 1)) * k, 0, 0.62 * g * soft, 0, 0.33, g * soft, 0.05, 1, 0.42);
      fl.put(hd.x, hd.y, hd.z, (2.0 + 1.7 * clamp(head / Lf, 0, 1)) * k, 2, 0.34 * g * soft, 0, 0.51, 1 - 0.2 * g, 0.0, 0.6, 0.0);
      for (let i = 0; i < 3; i++) { const q = at(Lf * clamp(head / Lf, 0, 1) * (0.42 + 0.24 * i) + 0.6 * (tt - T.gust) * (0.3 + 0.2 * i), Math.sin(tt * 0.9 + i * 2.1) * (0.8 + 0.5 * i), 0.5 + 0.3 * i); fl.put(q.x, q.y, q.z, (3.2 + 1.9 * i) * k, 4, (0.14 + 0.05 * i) * g * soft, 0, 0.4 + 0.2 * i, 1, 0, 0.6, 1.6); }
    }
    /* ---- 세계에 주는 것: 얼음빛 조명, 폭풍의 하늘, 눕는 풀, 시전자의 몸짓 ---- */
    const lamps: Lamp[] = [];
    if (g > 0.01) lamps.push({ x: hd.x, y: hd.y, z: hd.z, range: 24, k: 1.7 * g + 0.3 });
    if (t > T.gust - 0.05) lamps.push({ x: tip.x, y: tip.y, z: tip.z, range: 11, k: 0.9 * swirl });
    { const m = at(Lr * 0.45, 0, 0.8); lamps.push({ x: m.x, y: m.y, z: m.z, range: 18, k: 0.75 * lg * (0.45 + 0.55 * g) }); }
    /* 얼음판을 뚫고 나오지 않게 길 가운데의 풀은 납작해진다. 게임의 눕는 풀은 키만 줄어 옆에 쓰면 풀이 없는 것처럼 보이므로 길 안에서만 쓰고, 길과 그 옆의 풀은 서리(frost.way.lay)가 바람 쪽으로 눕힌다 */
    const press: Press[] = []; this.laid = 0;
    for (let i = 0; i < BENDS; i++) {
      const s0 = Lr * i / BENDS + (i ? 0 : 0.3), s1 = Math.min(frontRoad, Lr * (i + 1) / BENDS); if (s1 <= s0) break;
      const r = halfWidth(S, (s0 + s1) / 2 / Lr) * 1.12, flat = 0.97 * smooth(0, 1.6, frontRoad - s0) * lg; if (flat > 0.015) { press.push([S.from.x + S.ahead.x * s0, S.from.z + S.ahead.z * s0, r, flat, 0, S.from.x + S.ahead.x * s1, S.from.z + S.ahead.z * s1]); this.laid++; }
    }
    const melt = 1 - lg, frost = t >= T.surge0 && lg > 0.002 ? { x: S.from.x, z: S.from.z, r: L.far * (1 - 0.5 * melt), k: smooth(0, 0.35, lg), rough: 1 + 1.5 * melt, way: { dx: S.ahead.x, dz: S.ahead.z, length: Lr, r0: L.near * (1 - 0.5 * melt), front: frontRoad, lay: 0.92 * smooth(0, 0.7, Math.max(g, lg)) } } : null;
    const dim = 0.60 * storm * (1 - 0.15 * swell(t - T.gust, 0.05, 0.10, 0.4));
    return { lamps, dim, veil: 0.36 * storm, press, act: ArcBlizzardAct.act(S, t), jolt: ArcBlizzardAct.jolt(S, t), cool: storm, frost };
  }
}
const ArcBlizzard = { detail, make: (kit: ArcKitBox, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }): Blizzard => new Blizzard(kit, stage, o), HUE: ArcKit.ICE };
export type ArcBlizzardShow = Blizzard;
export default ArcBlizzard;
