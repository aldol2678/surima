/* 빙옥(氷獄) · 봉인 사슬의 그림. 규칙(src/arc-prison-rules.ts)이 정한 시각과 자리에 얼음 결정·결정면·땅의 서리 원·입자·빛의 눈을 놓는다.
   여섯 자루의 창이 하늘에서 대각선으로 꽂혀 땅을 얼리고, 창 사이로 서리 사슬이 팽팽하게 당겨지고, 얇은 결정면이 각진 감옥을 이룬다.
   면에 거미줄 균열이 번지고 숨이 멎은 뒤, 창·사슬·결정면이 다이아 파편과 찬 안개로 바깥을 향해 부서진다. 땅은 파지 않는다. 남은 서리 원과 파편은 끝나기 전에 가장자리부터 녹는다.
   draw(t)는 시각만 보고 그리는 순수한 그림이라 어디서 멈추거나 되감아도 남는 것이 없다.
   세계에 미치는 것(빛, 어두워지는 정도, 눕는 풀, 몸짓, 울림)은 Air로 돌려준다. */
import ArcScore from './arc-score.ts';
import ArcPrisonAct from './arc-prison-act.ts';
import ArcPrisonRules from './arc-prison-rules.ts';
import { axisQ, basis, cross, mul, rotv, unit } from './arc-prison-rules.ts';
import type { Air, Lamp } from './arc-air.ts';
import type { Chain, Grade, Quat, Shard, Spear, Stage, V3 } from './arc-prison-rules.ts';
import type { PrisonKit } from './arc-prison-kit.ts';

const { smooth, out, into, settle, swell, clamp, mix } = ArcScore, { DRAG, GRAV, thaw } = ArcPrisonRules, TAU = Math.PI * 2, PI = Math.PI;
const add = (a: V3, b: V3, k: number): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }), UP: V3 = { x: 0, y: 1, z: 0 };
const hash = (n: number): number => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const spinY = (a: number): Quat => axisQ({ x: 0, y: 1, z: 0 }, a);

class Prison {
  readonly stage: Stage; private kit: PrisonKit; private tip: () => V3; private ground: (x: number, z: number) => number; private grass: (x: number, z: number) => number; private rich: number; private key: V3;
  /* 살아 있는 입자의 가장 많은 수 (상한 검사와 표시에 쓴다) */
  readonly most: number;
  constructor(kit: PrisonKit, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }) {
    this.kit = kit; this.stage = stage; this.tip = o.tip; this.ground = o.ground; this.grass = o.grass ?? ((): number => 0.5); this.rich = stage.grade === 'low' ? 0 : stage.grade === 'mid' ? 1 : 2;
    const S = stage, lit = S.right.x * o.sun.x + S.right.z * o.sun.z < 0 ? -1 : 1; this.key = unit(add(add(add({ x: 0, y: 0.62, z: 0 }, S.ahead, -0.55), S.right, 0.5 * lit), o.sun, 0.25));
    kit.survey(S.target.x, S.target.z, 22 * S.k, o.ground); this.most = this.sow();
  }

  /* time: 흐르는 결의 시각(초). calm: 눈 보호 (번쩍임과 번짐을 줄인다), night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const K = this.kit, S = this.stage, T = S.T, U = K.u, k = S.k, calm = o.calm ? 1 : 0, soft = calm ? 0.55 : 1, night = o.night || 0, fin = t - T.shatter, sh = t - T.shatter;
    U.uT.value = t; U.uTime.value = time; U.uGlow.value = (1 - 0.30 * night) * (calm ? 0.72 : 1) * 0.90; K.begin(); K.play(t);
    if (t >= T.end) { K.clear(); return { lamps: [], dim: 0, veil: 0, press: [], act: null, jolt: null }; }
    const R = S.R, born = smooth(T.mark, T.command + 0.25, t), gone = smooth(T.day0, T.day1, t);
    let volley = 0; for (const v of T.hits) volley = Math.max(volley, swell(t - v, 0.05, 0.08, 0.30));
    const crack = smooth(T.crack0, T.crack1, t), tension = smooth(T.hush, T.shatter, t) * (fin <= 0.02 ? 1 : 0), shFlash = fin > 0 ? Math.exp(-fin * 4.2) : 0, beat = Math.max(volley, crack * 0.35, tension * 0.7);
    const dark = 0.46 * smooth(0.22, 1.25, t) + 0.05 * smooth(1.4,2.2,t), back = 1 - smooth(T.day0, T.day1, t), dim = dark * back;
    U.uDay.value.set((1 - 0.5 * night) * (1 - 0.24 * dark * back) * (1 - 0.40 * (fin <= 0 ? tension : Math.exp(-fin * 9))), 0.10 + 0.08 * beat, 0, 0);
    U.uKey.value.set(this.key.x, this.key.y, this.key.z);

    this.spearsDraw(t, time, tension, shFlash);
    this.linksDraw(t, time, tension, shFlash);
    this.panesDraw(t, time, tension, shFlash);
    this.shardsDraw(t, time, fin, shFlash);
    this.flaresDraw(t, time, soft, shFlash);
    this.sheetDraw(t, time, beat, crack, tension, shFlash);
    K.end();

    /* ---- 세계에 주는 것 ---- */
    const lamps: Lamp[] = [], hull = born * (1 - 0.35 * gone);
    lamps.push({ x: S.target.x - S.ahead.x * R * 0.4, y: S.target.y + S.wallH * 0.55, z: S.target.z - S.ahead.z * R * 0.4, range: 38 * k, k: (1.1 + 1.2 * volley + 1.6 * crack + 2.2 * tension + 4.4 * shFlash) * hull });
    lamps.push({ x: S.target.x, y: S.target.y + 2.2 * k, z: S.target.z, range: (18 + 26 * swell(fin, 0.05, 0.30, 0.75)) * k, k: (1.2 * smooth(0, T.mark, t) * (1 - 0.4 * gone) + 2.8 * volley * soft + 1.8 * crack * (1 - gone) + 5.5 * swell(fin, 0.05, 0.16, 0.9) * soft + 1.8 * smooth(T.shatter + 0.22, T.shatter + 0.72, t) * (1 - smooth(T.shatter + 1.42, T.shatter + 2.22, t))) });
    { const mid = add(S.from, S.ahead, S.dist * 0.42), pull = swell(t, 0.20, 0.45, 0.45); lamps.push({ x: mid.x, y: S.target.y + 3.6 * k, z: mid.z, range: 20 * k, k: (1.0 + 1.2 * volley) * smooth(T.command, T.command + 0.4, t) * (1 - gone) + 1.4 * pull }); }
    const wave = sh > 0 ? out(sh / 0.45, 2.2) : 0, push = 1 - 0.2 * shFlash;
    const press: [number, number, number, number, number][] = [[S.target.x, S.target.z, (R * 1.22 + 3.2 * wave) * 1.0, 0.94 * smooth(0.05, 0.5, t) * (1 - 0.18 * gone) * (1 - thaw(S, t)), 0]];
    if (sh > 0) press.push([S.target.x, S.target.z, R * 1.22 + 4.8 * out(sh / 0.5, 2.2), 0.55 * swell(sh, 0.05, 0.20, 0.9), 0]);
    return { lamps, dim: dim * push, veil: dim * (1 - 0.28 * shFlash * soft), press, act: ArcPrisonAct.act(S, t), jolt: ArcPrisonAct.jolt(S, t) };
  }

  /* ---- 창: 여섯 자루의 벽돌 상자. 하늘에서 제 축을 따라 대각선으로 내려 꽂히고, 부서지면 벽돌이 하나씩 튀어 땅에 남는다 ---- */
  private spearsDraw(t: number, time: number, tension: number, shFlash: number): void {
    const S = this.stage, T = S.T, C = this.kit.spears, R = S.R, sh = t - T.shatter, EMB = 0.12 * R;
    for (const s of S.spears) {
      const q = (t - (s.hit - s.flight)) / s.flight; if (q <= 0) continue;
      const flying = q < 1, rem = flying ? s.len * 1.75 * (1 - Math.pow(q, 2.2)) : 0, h = Math.max(0, t - s.hit), shift = EMB * (1 - Math.exp(-22 * h));
      const perp: V3 = { x: -s.dir.z, y: 0, z: s.dir.x };
      let slide = rem + (EMB - shift), shiver = 0, hot: number, core: number;
      if (flying) { hot = 0.10 + 0.18 * q; core = 0.16; }
      else { shiver = 0.012 * R * Math.exp(-16 * h) * Math.sin(h * 70) + 0.005 * R * tension * Math.sin(time * 84 + s.seed * 17); hot = clamp(0.04 + 0.36 * Math.exp(-h * 4.0) + 0.14 * tension + 2.0 * shFlash, 0, 1); core = clamp(0.14 + 0.24 * Math.exp(-h * 3.2) + 0.13 * tension, 0, 1); }
      for (const b of s.blocks) {
        const lw = rotv(s.q, { x: b.lx, y: b.ly, z: b.lz }), p0x = s.at.x + lw.x - s.dir.x * EMB, p0y = s.at.y + lw.y - s.dir.y * EMB, p0z = s.at.z + lw.z - s.dir.z * EMB;
        const u = clamp((b.ly + 0.05 * s.len) / (s.len * 1.02), 0, 1);
        let px: number, py: number, pz: number, bq: Quat, bHot = clamp(hot + 0.12 * u, 0, 1), bCore = clamp(core + 0.16 * u, 0, 1), bA = 1, left = 1;
        if (sh <= 0 || !b.frag) {
          px = p0x + s.dir.x * slide + perp.x * shiver; py = p0y + s.dir.y * slide; pz = p0z + s.dir.z * slide + perp.z * shiver; bq = mul(s.q, b.q);
        } else {
          const f = b.frag;
          if (sh < f.land) { const qf = (1 - Math.exp(-DRAG * sh)) / DRAG; px = p0x + f.v0.x * qf; py = p0y + f.v0.y * sh - 0.5 * GRAV * sh * sh; pz = p0z + f.v0.z * qf; } else { px = f.rest.x; py = f.rest.y; pz = f.rest.z; }
          const ang = f.spin * Math.min(sh, f.land); bq = mul(axisQ(f.axis, ang), mul(s.q, b.q));
          bHot = clamp(0.18 + 0.55 * Math.exp(-sh * 2.8), 0, 1); bCore = clamp(0.26 + 0.30 * Math.exp(-sh * 3.0), 0, 1); const g = thaw(S, t, b.seed); if (g >= 1) continue; bA = 1 - g * g; left = 1 - 0.55 * g; py -= b.hy * 0.5 * g; // 녹아 줄어들며 땅에 스민다
        }
        C.put(px, py, pz, b.hx * left, bq[0], bq[1], bq[2], bq[3], b.hy * left, b.hz * left, clamp(bHot, 0, 1), b.seed, bA, clamp(bCore, 0, 1), 0, 0);
      }
    }
  }

  /* ---- 서리 사슬: 창 사이로 한쪽 끝부터 고리가 이어지며 팽팽하게 당겨지고, 당겨진 뒤엔 현처럼 떨린다. 부서지면 바깥으로 흩어지며 녹는다 ---- */
  private linksDraw(t: number, time: number, tension: number, shFlash: number): void {
    const S = this.stage, T = S.T, C = this.kit.links, k = S.k, sh = t - T.shatter, ts = Math.min(t, T.shatter), crk = smooth(T.crack0, T.crack1, t);
    for (const c of S.chains) {
      const q = (ts - c.t0) / T.chainSnap; if (q <= 0) continue;
      const taut = clamp(q, 0, 1), snapped = ts - c.t0 - T.chainSnap, sag = 0.10 * c.len * Math.pow(1 - taut, 1.8);
      const Ax = c.pa.x, Ay = c.pa.y, Az = c.pa.z, Bx = c.pb.x, By = c.pb.y, Bz = c.pb.z, Mx = (Ax + Bx) / 2, My = (Ay + By) / 2 - sag, Mz = (Az + Bz) / 2, spacing = c.len / c.n;
      for (let j = 0; j < c.n; j++) {
        const u = (j + 0.5) / c.n, ap = clamp((q - (j / c.n) * 0.78) / 0.22, 0, 1); if (ap <= 0) continue;
        const iu = 1 - u, w0 = iu * iu, w1 = 2 * iu * u, w2 = u * u;
        let px = w0 * Ax + w1 * Mx + w2 * Bx, py = w0 * Ay + w1 * My + w2 * By, pz = w0 * Az + w1 * Mz + w2 * Bz;
        const tx = 2 * iu * (Mx - Ax) + 2 * u * (Bx - Mx), ty = 2 * iu * (My - Ay) + 2 * u * (By - My), tz = 2 * iu * (Mz - Az) + 2 * u * (Bz - Mz), tl = Math.hypot(tx, ty, tz) || 1;
        const Y: V3 = { x: tx / tl, y: ty / tl, z: tz / tl };
        if (snapped > 0) py += 0.030 * c.len * Math.exp(-snapped * 9) * Math.sin(PI * u) * Math.sin(snapped * 54 + c.seed * 6 + u * 3);
        if (tension > 0) py += 0.0035 * c.len * tension * Math.sin(PI * u) * Math.sin(time * 78 + u * 11 + c.seed * 9);
        const Z0 = cross(Y, UP), zl = Math.hypot(Z0.x, Z0.y, Z0.z), Z = zl > 0.01 ? { x: Z0.x / zl, y: Z0.y / zl, z: Z0.z / zl } : { x: 0, y: 0, z: 1 }, X = cross(Y, Z);
        let ql: Quat = mul(basis(X, Y, Z), spinY(j % 2 ? PI / 2 : 0)), alpha = 1, grow = settle(ap, 1.8);
        if (sh > 0) {
          const ox = px - S.target.x, oz = pz - S.target.z, ol = Math.hypot(ox, oz) || 1, sp = (1.2 + 2.4 * hash(c.seed * 3 + j * 1.7)) * k * (1 - Math.exp(-3.6 * sh));
          px += ox / ol * sp; pz += oz / ol * sp; py += 1.0 * k * (1 - Math.exp(-3.6 * sh)) - 3.4 * sh * sh;
          ql = mul(axisQ(unit({ x: hash(j + c.seed) - 0.5, y: hash(j * 3.1 + c.seed) - 0.5, z: hash(j * 7.7 + c.seed) - 0.5 }), sh * (4 + 6 * hash(j * 1.3 + c.seed))), ql);
          alpha = 1 - smooth(0, 0.30, sh); if (alpha <= 0.01) continue;
        }
        const glint = swell(t - (c.t0 + u * 0.78 * T.chainSnap), 0.03, 0.05, 0.20);
        const hot = clamp(0.16 + 0.22 * crk + 0.18 * tension + 0.62 * glint + 0.35 * shFlash, 0, 1), core = clamp(0.22 + 0.46 * glint + 0.22 * tension - 0.3 * sh, 0, 1);
        C.put(px, py, pz, spacing * 0.74 * grow, ql[0], ql[1], ql[2], ql[3], spacing * 0.60 * grow, spacing * 0.80 * grow, hot, c.seed + j, alpha, core, 0, 0);
      }
    }
  }

  /* ---- 결정면: 땅의 육각 테두리에서 안쪽으로 오므라드는 벽 여섯과 지붕 세모 여섯. 아래에서 위로 자라고, 균열이 번지고, 부서지면 사라진다 ---- */
  private panesDraw(t: number, time: number, tension: number, shFlash: number): void {
    const S = this.stage, T = S.T, K = this.kit, sh = t - T.shatter;
    for (const p of S.panes) {
      if (t < p.open) continue;
      const reveal = clamp((t - p.open) / p.rise, 0, 1), sf = sh > 0 ? 1 - smooth(0, 0.14 + 0.10 * p.seed, sh) : 1; if (sf <= 0.01) continue;
      const crk = smooth(T.crack0 + 0.05 * p.wall + (p.roof ? 0.18 : 0), T.crack1 - 0.04 + 0.05 * p.seed, t);
      const pulse = 0.25 + 0.25 * Math.sin(time * 2.4 + p.seed * 9) + 0.35 * crk + 0.55 * tension + 0.55 * shFlash;
      const strength = sf * (p.roof ? 0.72 : 0.95 + 0.15 * crk + 0.25 * tension + 0.55 * shFlash);
      if (p.roof) K.roof.put(p.a0.x, p.a0.y, p.a0.z, p.seed, p.a1.x, p.a1.y, p.a1.z, p.fold, S.apex.x, S.apex.y, S.apex.z, reveal, S.apex.x, S.apex.y, S.apex.z, crk, strength, 1, pulse, 0);
      else K.panes.put(p.a0.x, p.a0.y, p.a0.z, p.seed, p.a1.x, p.a1.y, p.a1.z, p.fold, p.t0.x, p.t0.y, p.t0.z, reveal, p.t1.x, p.t1.y, p.t1.z, crk, strength, 0, pulse, 0);
    }
  }

  /* ---- 다이아 파편: 부서지는 순간 결정면과 감옥에서 바깥으로 튀어나와 땅에 내려앉아 반짝인다 ---- */
  private shardsDraw(t: number, time: number, _fin: number, _shFlash: number): void {
    const S = this.stage, C = this.kit.shards, sh = t - S.T.shatter; if (sh <= 0) return;
    for (const s of S.shards) {
      const g = thaw(S, t, s.seed), left = 1 - 0.55 * g; if (g >= 1) continue;
      let px: number, py: number, pz: number, ang: number;
      if (sh < s.land) { const qf = (1 - Math.exp(-DRAG * sh)) / DRAG; px = s.p0.x + s.v0.x * qf; py = s.p0.y + s.v0.y * sh - 0.5 * GRAV * sh * sh; pz = s.p0.z + s.v0.z * qf; ang = s.spin * sh; }
      else { px = s.rest.x; py = s.rest.y; pz = s.rest.z; ang = s.spin * s.land; }
      const q = mul(axisQ(s.axis, ang), s.q0), hot = clamp(0.88 * Math.exp(-sh * 3.4) + 0.20, 0, 1), core = clamp(0.58 + 0.30 * Math.exp(-sh * 2.2), 0, 1);
      C.put(px, py - s.size.y * 0.4 * g, pz, s.size.x * left, q[0], q[1], q[2], q[3], s.size.y * left, s.size.z * left, hot, s.seed, 1 - g * g, core, 0, 0);
    }
  }

  /* ---- 빛의 눈: 착탄의 불꽃, 사슬이 당겨질 때의 반짝임, 균열의 반짝임, 부서짐의 섬광, 땅에 남은 파편의 반짝임 ---- */
  private flaresDraw(t: number, time: number, soft: number, shFlash: number): void {
    const K = this.kit, S = this.stage, T = S.T, k = S.k, R = S.R, sh = t - T.shatter, tip = this.tip();
    { const pull = swell(t, 0.20, 0.45, 0.45); if (pull > 0.01) K.flares.put(tip.x, tip.y + 0.20, tip.z, 0.42 * settle(t / 0.3, 1.6), 0, pull * soft, 0, 0.1, pull, 0.12, 1, 0.25); }
    for (const s of S.spears) { const h = t - s.hit; if (h <= 0 || h > 0.5) continue; const e = Math.exp(-h * 9); K.flares.put(s.at.x, s.at.y + 0.4 * k, s.at.z, R * 0.42 * (1 + 0.7 * out(h / 0.16)), 2, e * soft, 0, s.seed, Math.min(1, e * 1.5) * soft, 0.05, 0.9, 0.7); }
    for (const c of S.chains) { const f = swell(t - (c.t0 + T.chainSnap * 0.85), 0.03, 0.05, 0.24); if (f > 0.02) K.flares.put((c.pa.x + c.pb.x) / 2, (c.pa.y + c.pb.y) / 2, (c.pa.z + c.pb.z) / 2, 0.6 * k + 0.55, 0, f * soft, 0, c.seed, f * soft, 0.1, 1, 0.3); }
    for (let w = 0; w < 6; w++) { const f = swell(t - (T.crack0 + 0.10 + w * 0.13), 0.06, 0.12, 0.30); if (f > 0.02) { const p = S.panes[w]!; K.flares.put((p.a0.x + p.a1.x + p.t0.x + p.t1.x) / 4, (p.a0.y + p.a1.y + p.t0.y + p.t1.y) / 4 + 0.5 * k, (p.a0.z + p.a1.z + p.t0.z + p.t1.z) / 4, 0.9 * k + 0.5, 0, f * soft * 0.9, 0, p.seed * 7, f * soft, 0.15, 1, 0.3); } }
    if (sh > 0 && sh < 1.6) {
      const e = Math.exp(-sh * 7.2); K.flares.put(S.target.x, S.target.y + S.wallH * 0.55, S.target.z, R * (0.82 + 0.42 * out(sh / 0.22)), 2, e * soft * 0.55, 0, 0.37, Math.min(1, e * 1.2) * soft, 0.02, 0.8, 1.1);
      if (sh < 0.5) K.flares.put(S.apex.x, S.apex.y, S.apex.z, R * 0.5 * (1 + 0.5 * out(sh / 0.2)), 0, Math.exp(-sh * 8) * soft, 0, 0.7, Math.min(1, Math.exp(-sh * 8) * 1.5) * soft, 0.15, 1, 0.3);
      const warm = smooth(T.shatter + 0.02, T.shatter + 0.37, t) * (1 - smooth(T.day0 - 0.1, T.day1 - 0.05, t)); if (warm > 0.01) K.flares.put(S.target.x, S.target.y + 0.35 * k, S.target.z, 1.8 * R, 4, warm * 0.68, 0, 0.6, warm * 0.68, 0, 0.42, 1.5);
    }
    for (let i = 0; i < S.shards.length; i += 5) { const s = S.shards[i]!, h1 = hash(s.seed * 5.3 + i * 1.7), h2 = hash(s.seed * 9.1 + i * 3.3), f = swell(sh - (0.67 + 0.9 * h1), 0.05, 0.10, 0.36); if (f < 0.02) continue; K.flares.put(s.rest.x, s.rest.y + 0.12 * k, s.rest.z, (0.34 + 0.26 * h2) * k, 0, f * soft * 0.9, 0, s.seed * 11 + i, f * soft, 0.2, 1, 0.3); }
  }

  /* ---- 얼어붙은 땅 한 장: 서리 원(육각 테두리·눈꽃 갈래·가루·반짝임)과 부서진 뒤의 파동. 밤이 낮으로 돌아가도 얼음은 남는다 ---- */
  private sheetDraw(t: number, time: number, beat: number, crack: number, tension: number, shFlash: number): void {
    const K = this.kit, S = this.stage, T = S.T, U = K.u, k = S.k, R = S.R, sh = t - T.shatter, left = 1 - thaw(S, t, 0.5); if (t < T.mark || left <= 0) return;
    const draw = smooth(T.mark, 0.86, t) * left, /* 자란 길을 되짚어 가장자리부터 녹는다 */ glow = (0.80 + 0.20 * beat + 0.28 * crack + 0.22 * tension + 0.65 * shFlash + 0.20 * (sh > 0 ? smooth(0.1, 0.7, sh) : 0)) * (1 - 0.16 * smooth(T.day0, T.day1, t));
    const glint = (0.30 + 0.55 * smooth(1.6, T.shatter - 0.18, t) + 0.30 * smooth(T.shatter + 0.02, T.shatter + 0.82, t)) * left;
    U.uAt.value.set(S.target.x, S.target.y, S.target.z); U.uSpan.value = R * 1.32;
    U.uFrost.value.set(R, draw, glow, glint); U.uWave.value.set(sh > 0 ? ArcPrisonRules.waveAt(sh, k) : 0, sh > 0 ? ArcPrisonRules.waveK(sh) : 0, S.phi0, 0);
    K.sheet.visible = true;
  }

  /* ---- 입자를 심는다. 시각과 자리가 모두 정해져 있어 한 번만 올려 보낸다. 상한을 넘으면 고르게 솎는다 ---- */
  private sow(): number {
    const S = this.stage, T = S.T, D = ArcPrisonRules.GRADES[S.grade], by = Math.max(0, S.by), long = Math.min(2, 1 + by / 2.4), /* 갇혀 있는 동안이 길면 피어오르는 것도 그만큼 더 심는다. 그릇이 정해져 있어 두 배까지다 */ k = S.k, R = S.R, Rg = ArcScore.rng(S.seed, 3), room = D.motes / 1200, all: number[][] = [], a = (lo: number, hi: number): number => lo + (hi - lo) * Rg(), many = (n: number): number => Math.max(1, Math.round(n * room)), t0 = this.tip();
    const mote = (kind: number, t: number, p: V3, v: V3, life: number, size: number, g: number, drag: number, sway: number, hot: number, alpha: number): void => { all.push([p.x, p.y, p.z, t, v.x, v.y, v.z, Math.min(life, T.end - 0.02 - t), size, kind, g, Rg(), drag, sway, hot, alpha]); };
    const burst = (at: V3, t: number, n: number, out1: number, lift: number, far: number, kind: number, life: [number, number], size: [number, number], g: number, drag: number, hot: number, alpha: number, sway = 0, late = 0.05): void => { for (let i = 0; i < n; i++) { const w = Rg() * TAU, d = Math.sqrt(Rg()), s = 0.12 + 1.05 * Math.pow(Rg(), 1.7), h = 0.1 + 1.0 * Math.pow(Rg(), 1.5); mote(kind, t + a(0, 1) * a(0, late), { x: at.x + Math.cos(w) * d * far, y: at.y + a(0.05, 0.3), z: at.z + Math.sin(w) * d * far }, { x: Math.cos(w) * out1 * s, y: lift * h, z: Math.sin(w) * out1 * s }, a(...life), a(...size) * k, g, drag, sway, hot, alpha); } };
    /* 어스름이 깔린 하늘에 돋는 네모별. 낮이 돌아오면 사라진다 */
    { const base = Math.atan2(S.ahead.x, S.ahead.z); for (let i = 0; i < many(150); i++) { const w = base + a(-1.15, 1.15), h = 0.16 + 0.85 * Math.pow(Rg(), 0.8), d = 120, t = a(0.5, 1.5); mote(3, t, { x: S.from.x + Math.sin(w) * Math.cos(h) * d, y: S.from.y + Math.sin(h) * d, z: S.from.z + Math.cos(w) * Math.cos(h) * d }, { x: 0, y: 0, z: 0 }, T.day1 - 0.18 + a(0, 0.18) - t, a(0.35, 0.9), 0, 0, 0, 0, a(0.45, 0.9)); } }
    /* 서리 원에서 피어오르는 찬 불티 */
    { for (let i = 0; i < many(90 * long); i++) { const w = Rg() * TAU, d = a(0.55, 1.05) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = a(0.15, 2.6 + by); mote(0, t, { x, y: this.ground(x, z) + 0.12, z }, { x: 0, y: a(0.8, 2.2), z: 0 }, a(0.7, 1.4), a(0.05, 0.09) * k, 0.3, 0.8, 0, 0.55, 0.9); } }
    /* 착탄: 서리 안개와 부스러기 */
    for (const s of S.spears) { burst(s.at, s.hit, many(12), 3.6 * k, 2.6 * k, 0.45, 2, [0.45, 0.9], [0.45, 0.85], 0.5, 2.0, 0.35, 0.55, 0.3, 0.08); burst(s.at, s.hit, many(8), 7 * k, 8 * k, 0.4, 1, [0.3, 0.65], [0.05, 0.11], -18, 1.0, 0.9, 1, 0, 0.10); }
    /* 감옥 둘레를 낮게 구르는 찬 안개 */
    { for (let i = 0; i < many(70 * long); i++) { const w = Rg() * TAU, d = a(0.35, 1.15) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = a(1.1, 3.0 + by); mote(2, t, { x, y: this.ground(x, z) + 0.15, z }, { x: Math.cos(w) * a(0.3, 1.0) * k, y: a(0.15, 0.6), z: Math.sin(w) * a(0.3, 1.0) * k }, a(0.9, 1.6), a(0.55, 0.95) * k, 0.12, 1.7, (Rg() < 0.5 ? -1 : 1) * a(1.4, 2.6), 0.35, 0.45); } }
    /* 서리 원의 가장자리(0.9~1.5R)를 낮게 감도는 찬 안개 자락 */
    { for (let i = 0; i < many(80 * long); i++) { const w = Rg() * TAU, d = a(0.9, 1.5) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = a(0.6, 3.6 + by); mote(2, t, { x, y: this.ground(x, z) + a(0.06, 0.20), z }, { x: Math.cos(w) * a(0.15, 0.55) * k, y: a(0.02, 0.12), z: Math.sin(w) * a(0.15, 0.55) * k }, a(1.4, 2.4), a(0.75, 1.15) * k, 0.04, 1.5, (Rg() < 0.5 ? -1 : 1) * a(1.0, 2.2), 0.30, 0.15); } }
    /* 부서짐: 소용돌이치는 찬 안개와 얼음 부스러기 */
    { for (let i = 0; i < many(190); i++) { const w = Rg() * TAU, d = a(0.30, 0.95) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = T.shatter + a(0, 0.12), sp = a(4, 10) * k, lift = a(1.5, 5) * k; mote(2, t, { x, y: this.ground(x, z) + a(0.15, S.wallH * 0.9), z }, { x: Math.cos(w) * sp, y: lift, z: Math.sin(w) * sp }, a(0.7, 1.4), a(0.55, 1.15) * k, 0.15, 2.1, (Rg() < 0.5 ? -1 : 1) * a(1.8, 3.4), 0.40, 0.45); } }
    { for (let i = 0; i < many(64); i++) { const w = Rg() * TAU, d = a(0.35, 0.95) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, t = T.shatter + a(0, 0.08), sp = a(8, 18) * k; mote(1, t, { x, y: this.ground(x, z) + a(0.4, S.wallH), z }, { x: Math.cos(w) * sp, y: a(4, 12) * k, z: Math.sin(w) * sp }, a(0.5, 1.0), a(0.06, 0.14) * k, -16, 1.1, 0, 0.9, 1); } }
    /* 부서진 뒤 땅과 풀 끝에 내려앉는 서리 다이아 반짝임. 끝나기 전에 하나씩 꺼진다 */
    { for (let i = 0; i < many(78); i++) { const w = Rg() * TAU, d = (i % 4 === 0 ? a(1.05, 1.5) : a(0.35, 1.08)) * R, x = S.target.x + Math.cos(w) * d, z = S.target.z + Math.sin(w) * d, top = this.grass(x, z), t = T.shatter + 0.15 + a(0, 0.55), off = T.end - 0.75 + 0.68 * Rg(); mote(5, t, { x, y: this.ground(x, z) + top * a(0.86, 1.12) + 0.10, z }, { x: a(-0.8, 0.8), y: a(1.0, 2.6), z: a(-0.8, 0.8) }, off - t, a(0.16, 0.30) * Math.max(0.8, k), 0, 0, 0, a(0.45, 0.75), 1); } }
    /* 상한: 겹치는 수를 세어 넘는 만큼 고르게 덜어 낸다 */
    let live = all.filter(m => m[7]! > 0.06); const peak = (list: number[][]): number => { const e = list.flatMap(m => [[m[3]!, 1], [m[3]! + m[7]!, -1]]).sort((x, y) => x[0]! - y[0]! || x[1]! - y[1]!); let n = 0, top = 0; for (const [, d] of e) { n += d!; top = Math.max(top, n); } return top; };
    let top = peak(live); for (let turn = 0; top > D.motes && turn < 8; turn++) { const keep = D.motes / top * 0.985; live = live.filter((m, i) => m[9] === 5 || (i * 0.618034) % 1 < keep); top = peak(live); }
    live = live.slice(0, D.motes);
    const M = this.kit.motes; M.begin(); M.from = 0; M.to = T.end; for (const m of live) M.put(...m); M.end(); return top;
  }
}
const ArcPrison = { make: (kit: PrisonKit, stage: Stage, o: { tip: () => V3; ground: (x: number, z: number) => number; grass?: (x: number, z: number) => number; sun: V3 }): Prison => new Prison(kit, stage, o) };
export type ArcPrisonShow = Prison;
export default ArcPrison;
