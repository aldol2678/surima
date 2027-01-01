/* 절대영도 · 빙결 균열의 그림. 규칙(src/arc-glacier-rules.ts)이 정한 시각과 자리에 얼음 결정·다이아 파편·균열·안개를 놓는다.
   찌른 자리에서 서리 균열이 달려 나가고(그림자 없는 땅 위 띠), 빈터에서 비스듬한 빙하 능선이 솟아오른다(육각 기둥 결정).
   능선이 부서지며 튀어 나간 다이아와 풀 위 서리 결정은 하늘이 낮으로 돌아온 뒤에도 반짝인다.
   draw(t)는 시각만 보고 그린다. 앞 프레임을 기억하지 않으므로 어디서 멈추거나 끊어도 남는 것이 없다.
   세계에 미치는 것(빛, 어두워지는 정도, 땅·풀의 서리)은 Air로 돌려준다. 게임이 제 방식으로 섞는다. */
import ArcScore from './arc-score.ts';
import ArcGlacierAct from './arc-glacier-act.ts';
import ArcGlacierKit from './arc-glacier-kit.ts';
import ArcGlacierRules from './arc-glacier-rules.ts';
import { qmul } from './arc-glacier-rules.ts';
import type { Grade, Quat, Shard, Stage, V3 } from './arc-glacier-rules.ts';
import type { ArcGlacierKitBox } from './arc-glacier-kit.ts';
import type { Jolt } from './arc-glacier-act.ts';
import type { Act } from './arc-caster.ts';

const { smooth, out, into, settle, swell, clamp, mix } = ArcScore, { T, tau, frostRadius, fly } = ArcGlacierRules, TAU = Math.PI * 2;
export interface Lamp { x: number; y: number; z: number; range: number; k: number }
/* 땅·풀에 덧쓰는 서리: xy 찌른 자리, r 얼어붙는 테두리의 반지름(m), k 세기 */
export interface FrostSpec { x: number; z: number; r: number; k: number }
/* dim: 하늘과 햇빛이 어두워지는 정도(0~1), veil: 화면을 누르는 어둠(0~1), twilight: 북극 황혼의 정도(0~1),
   frost: 땅·풀에 덧쓰는 서리, act: 시전자의 몸짓, jolt: 화면의 울림 */
export interface Air { lamps: Lamp[]; dim: number; veil: number; twilight: number; frost: FrostSpec | null; act: Act | null; jolt: Jolt | null }

const axisAngle = (ax: V3, a: number): Quat => { const l = Math.hypot(ax.x, ax.y, ax.z) || 1, s = Math.sin(a / 2) / l; return [ax.x * s, ax.y * s, ax.z * s, Math.cos(a / 2)]; };
function rot(q: Quat, v: V3): V3 { // 사원수로 벡터를 돌린다
  const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
}

class Glacier {
  readonly stage: Stage; readonly most: number; private kit: ArcGlacierKitBox; private tip: () => V3; private sun: readonly [number, number, number]; private wind: V3;
  constructor(kit: ArcGlacierKitBox, stage: Stage, o: { tip: () => V3; sun: readonly [number, number, number] }) {
    this.kit = kit; this.stage = stage; this.tip = o.tip; this.sun = o.sun; this.wind = { x: stage.right.x * 1.4, y: 0, z: stage.right.z * 1.4 }; this.most = stage.crystals.length + stage.shards.length + stage.sparks.length;
  }
  /* time: 흐르는 결의 시각(초). calm: 눈 보호 (번쩍임을 줄인다), night: 밤이라 어두운 정도 */
  draw(t: number, time: number, o: { calm?: boolean; night?: number } = {}): Air {
    const S = this.stage, K = this.kit, U = K.u, calm = !!o.calm, m = tau(t), endFade = 1 - smooth(T.end - 0.42, T.end - 0.05, m), night = o.night || 0;
    /* 북극 황혼: 찌르기 전에 하늘이 서늘하게 가라앉고, 능선이 부서진 뒤 1초에 걸쳐 낮으로 돌아온다 */
    const tw = smooth(0.04, 1.10, m) * (1 - smooth(T.day0, T.day1, m));
    K.light(tw, calm, this.sun); U.uT.value = m; U.uTime.value = time; K.begin();
    if (t >= T.end) { K.clear(); return { lamps: [], dim: 0, veil: 0, twilight: 0, frost: null, act: null, jolt: null }; }
    const soft = calm ? 0.55 : 1;

    /* ---- 1. 서리 균열: 찌른 자리에서 달려 나가고, 지나간 자리에는 식어 가는 빛줄기가 남는다 ---- */
    const tips: { x: number; y: number; z: number; r: number; seed: number }[] = [];
    for (const ck of S.cracks) {
      const pts = ck.pts, n = pts.length, base = (ck.branch ? 0.78 : 1.0) * (0.62 + 0.42 * tw) * endFade;
      for (let i = 0; i < n - 1; i++) {
        const p0 = pts[i]!, p1 = pts[i + 1]!; if (m < p0.t) break;
        const u1 = m >= p1.t ? 1 : clamp((m - p0.t) / Math.max(1e-4, p1.t - p0.t), 0.0001, 1), fr0 = i / (n - 1), fr1 = (i + 1) / (n - 1);
        const w0 = mix(ck.w0, ck.w1, fr0), w1 = mix(ck.w0, ck.w1, fr1), age = Math.max(0, m - p1.t), hot = Math.exp(-age * 4.0) * (u1 >= 1 ? 1 : 0.8) * soft;
        const shimmer = 0.88 + 0.12 * Math.sin(time * 5.5 + ck.seed * 30 + fr0 * 9);
        K.crack.put(p0.x, p0.y, p0.z, w0, p1.x, p1.y, p1.z, w1, 0, u1, (base * shimmer + 1.10 * hot), ck.seed, hot, 0, 0, 0);
        if (u1 < 1) { tips.push({ x: mix(p0.x, p1.x, u1), y: mix(p0.y, p1.y, u1), z: mix(p0.z, p1.z, u1), r: (ck.branch ? 0.26 : 0.46) * (w0 / 0.18), seed: ck.seed }); break; }
      }
    }

    /* ---- 2. 얼음 결정: 빙하 능선(비스듬히 기운 육각 기둥)과 풀 위 서리 결정 ---- */
    const crest: { x: number; y: number; z: number; I: number; seed: number }[] = [];
    const glowBurst = swell(m - T.burst, 0.05, 0.08, 0.75);
    for (const c of S.crystals) {
      if (c.kind === 2) {
        const q = (m - c.delay) / c.rise; if (q <= 0) continue;
        const f = settle(clamp(q, 0, 1), 1.6), off = c.len * (f - 1.05), twinkle = 0.5 + 0.5 * Math.max(0, Math.sin(time * (1.5 + c.fold * 2.4) + c.seed * 40));
        K.ice.put(c.base.x + c.dir.x * off, c.base.y + c.dir.y * off, c.base.z + c.dir.z * off, c.seed, c.wide, c.len, c.wide * c.deep * 1.5, 0, c.quat[0], c.quat[1], c.quat[2], c.quat[3], 0.15 + 0.30 * (1 - clamp(q, 0, 1)), 1, 0.50 + 0.50 * twinkle, 2);
        continue;
      }
      const start = T.erupt + c.delay; if (m <= start) continue;
      const q = (m - start) / c.rise, qc = clamp(q, 0, 1), f = smooth(0, 1, qc) * (1 + 0.08 * Math.sin(Math.PI * clamp((q - 0.55) / 0.45, 0, 1)));
      const eb = clamp((m - (T.break0 + c.fold * 0.16 + c.delay * 0.30)) / 0.44, 0, 1), ef = 1 - into(eb, 2.1); if (eb >= 1) continue;
      const fall = f * ef, off = c.len * (fall - 1.05), jit = (1 - clamp(q, 0, 1)) * 0.06 * Math.sin(time * 36 + c.seed * 50);
      const wob = { x: c.base.x + c.dir.x * off + this.stage.right.x * jit, y: c.base.y + c.dir.y * off, z: c.base.z + c.dir.z * off + this.stage.right.z * jit };
      const qq = eb > 0 ? qmul(axisAngle(S.ahead, 0.85 * into(eb, 2) + 0.10 * Math.sin(c.seed * 20)), c.quat) : c.quat;
      const hot = (0.32 * Math.exp(-Math.max(0, m - start - c.rise) * 1.7) + 0.55 * glowBurst + 0.30 * eb) * soft;
      const kind0 = c.kind === 0 ? 1 : 0.86;
      K.ice.put(wob.x, wob.y, wob.z, c.seed, c.wide, c.len, c.wide * c.deep, 0, qq[0], qq[1], qq[2], qq[3], clamp(hot, 0, 1), 1 - eb * eb, kind0, c.kind);
      if (c.kind === 0 && q > 0.55 && eb < 0.25) { // 기둥 끝마다 잠깐씩 반짝이는 서리
        const top = rot(qq, { x: 0, y: c.len * 1.02, z: 0 });
        const gl = (0.55 * Math.exp(-Math.max(0, q - 1) * 2.2) + 0.25) * Math.pow(Math.max(0, Math.sin(time * (1.9 + c.seed * 2.6) + c.seed * 40)), 5) * (1 - eb);
        if (gl > 0.01) crest.push({ x: wob.x + top.x, y: wob.y + top.y, z: wob.z + top.z, I: gl, seed: c.seed });
      }
    }

    /* ---- 3. 다이아 파편: 능선에서 옆으로 쏟아지고, 떨어진 것은 풀 위에서 반짝인다 ---- */
    for (const s of S.shards) {
      const q = m - s.t0; if (q <= 0 || m >= s.die + 0.34) continue;
      const alpha = 1 - smooth(s.die, s.die + 0.34, m), grow = settle(clamp(q / 0.10, 0, 1), 1.6);
      let pos: V3;
      if (s.kind === 1) { const bob = Math.sin(time * (0.9 + s.seed * 0.8) + s.seed * 17) * 0.14; pos = { x: s.p0.x + bob * 0.25, y: s.p0.y + bob, z: s.p0.z }; }
      else if (s.land && m >= s.land.t) pos = { x: s.land.x, y: s.land.y, z: s.land.z };
      else pos = fly(s.p0, s.v, q, 1.15, -4.6, this.wind);
      const ang = q * s.spin + s.seed * 6;
      const qq = s.kind === 1 ? qmul(axisAngle({ x: 0, y: 1, z: 0 }, ang), axisAngle(S.ahead, 0.72 + 0.22 * Math.sin(time * 0.6 + s.seed * 11))) : axisAngle(s.axis, ang);
      const hot = clamp(0.50 * Math.exp(-Math.max(0, q) * 1.5) + 0.55 * swell(m - T.burst, 0.04, 0.06, 0.6) * soft, 0, 1);
      K.shard.put(pos.x, pos.y, pos.z, s.seed, s.hs * grow, s.ht * grow, 0, s.kind === 1 ? 0.9 : 1.0, qq[0], qq[1], qq[2], qq[3], hot, alpha, 1, s.kind);
    }

    /* ---- 4. 찬 안개 ---- */
    for (const p of S.puffs) {
      const q = m - p.t0; if (q <= 0 || q >= p.life) continue;
      const u = q / p.life, sz = mix(p.s0, p.s1, out(u, 1.5)), alpha = p.alpha * smooth(0, 0.14, u) * (1 - smooth(0.36, 1.0, u)) * (p.kind === 1 ? 0.9 : 1), adv = q * (1 - 0.30 * u);
      K.mist.put(p.at.x + p.v.x * adv, p.at.y + p.v.y * adv + 0.15 * u, p.at.z + p.v.z * adv, sz, p.seed, alpha, p.kind, p.heat * (0.5 + 0.5 * u), p.sx, p.sy, p.rot + q * 0.08 * (p.seed - 0.5), 0);
    }

    /* ---- 5. 불티와 반짝임 ---- */
    for (const s of S.sparks) {
      const q = m - s.t0; if (q <= 0 || q >= s.life) continue;
      const u = q / s.life; let pos: V3, alpha: number, sh = 0;
      if (s.kind === 4 && s.to) { const e = into(u, 2.2); pos = { x: mix(s.p.x, s.to.x, e), y: mix(s.p.y, s.to.y, e) + Math.sin(u * Math.PI) * 0.35, z: mix(s.p.z, s.to.z, e) }; alpha = smooth(0, 0.15, u) * (1 - smooth(0.8, 1, u)); }
      else if (s.kind === 0 || s.kind === 1) { pos = s.p; alpha = smooth(0, Math.min(0.4, s.life * 0.3), q) * (1 - smooth(Math.max(0, s.life - 0.55), s.life, q)); sh = s.kind === 1 ? 1 : 0; }
      else if (s.kind === 3) { pos = fly(s.p, s.v, q, s.drag, s.g, this.wind); alpha = smooth(0, 0.06, u) * (1 - smooth(0.6, 1, u)); sh = 3; }
      else { pos = { x: s.p.x + s.v.x * q + Math.sin(time * 1.7 + s.seed * 30) * 0.25 * u, y: s.p.y + s.v.y * q, z: s.p.z + s.v.z * q + Math.cos(time * 1.4 + s.seed * 40) * 0.2 * u }; alpha = smooth(0, 0.12, u) * (1 - smooth(0.55, 1, u)); sh = 2; }
      K.spark.put(pos.x, pos.y, pos.z, s.size, s.seed, alpha * (s.kind === 0 || s.kind === 1 ? endFade : 1), s.heat, sh, s.tw, 0, 0, 0);
    }

    /* ---- 6. 빛의 눈: 지팡이 끝, 찌르는 섬광, 균열 머리, 능선 끝, 터지는 순간의 별 ---- */
    const tip = this.tip(), riseK = swell(m - 0.02, 0.18, 0.20, 0.22) * (1 - smooth(T.hit - 0.03, T.hit + 0.02, m));
    if (riseK > 0.02 && m < T.hit) K.glow.put(tip.x, tip.y + 0.1, tip.z, 0.55 * settle(clamp((m - 0.02) / 0.35, 0, 1), 1.6) * (1 + 0.1 * Math.sin(time * 26)), 0, riseK * (0.8 + 0.35 * Math.sin(time * 30)) * soft, 0.5, 0.3);
    const qh = t - T.hit; if (qh > 0 && qh < 0.42) { const e = Math.exp(-qh * 8.5) * soft; K.glow.put(S.impact.x, S.impact.y + 0.45, S.impact.z, 2.4 * settle(clamp(qh / 0.08, 0, 1), 2.2), 1, e * 1.4, 0.85, 0.3); K.glow.put(S.impact.x, S.impact.y + 0.3, S.impact.z, 5.5 * settle(clamp(qh / 0.12, 0, 1), 1.8), 0, e * 0.85, 0.5, 0.6); }
    for (const tp of tips) K.glow.put(tp.x, tp.y + 0.06, tp.z, tp.r * (1.1 + 0.2 * Math.sin(time * 30 + tp.seed * 30)), 0, 1.1 * soft, 0.9, tp.seed);
    for (const cr of crest) K.glow.put(cr.x, cr.y, cr.z, 0.62, 0, cr.I * 1.15 * soft, 0.75, cr.seed);
    const qb = m - T.burst; if (qb > 0 && qb < 0.95) { const e = Math.exp(-qb * 5.2) * soft, cx = S.eruption.x + S.tiltU.x * 2.6, cy = S.eruption.y + S.tiltU.y * 2.6, cz = S.eruption.z + S.tiltU.z * 2.6; K.glow.put(cx, cy, cz, 3.4 * settle(clamp(qb / 0.10, 0, 1), 2.2), 1, e * 1.15, 0.9, 0.7); K.glow.put(cx, cy, cz, 7.4 * settle(clamp(qb / 0.16, 0, 1), 1.6), 0, e * 0.75, 0.55, 0.2); }
    K.end();

    /* ---- 7. 세계에 주는 것: 빛, 어둠, 땅·풀의 서리, 몸짓, 울림 ---- */
    const lamps: Lamp[] = [], hitK = qh > 0 ? Math.exp(-qh * 5.5) : 0, rise = smooth(T.erupt, T.peak, m), life = 1 - smooth(T.break1 - 0.15, T.day1, m), gl = glowBurst;
    lamps.push({ x: S.impact.x, y: S.impact.y + 0.7, z: S.impact.z, range: 18, k: (hitK * 3.6 + 1.3 * tw * smooth(T.hit, T.spread, m)) * (1 - smooth(T.day0, T.day1, m)) * soft });
    lamps.push({ x: S.eruption.x + S.right.x * 1.1, y: S.eruption.y + 2.4, z: S.eruption.z + S.right.z * 1.1, range: 36, k: (0.7 + 3.2 * rise + 2.4 * gl) * life * soft });
    lamps.push({ x: S.from.x + S.ahead.x * 1.2, y: S.from.y + 1.6, z: S.from.z + S.ahead.z * 1.2, range: 16, k: (1.6 * riseK + hitK * 1.8) * (1 - smooth(T.day0, T.day1, m)) * soft });
    const fr = frostRadius(m);
    return {
      lamps, dim: 0.82 * tw * (1 - 0.10 * gl), veil: 0.64 * tw, twilight: tw,
      frost: m > T.hit ? { x: S.impact.x, z: S.impact.z, r: fr, k: smooth(0, 0.05, m - T.hit) * (1 - 0.10 * smooth(T.last, T.end + 0.3, m)) } : null,
      act: ArcGlacierAct.act(S, t), jolt: ArcGlacierAct.jolt(S, t),
    };
  }
}

const ArcGlacier = { detail: ArcGlacierRules.detail, make: (kit: ArcGlacierKitBox, stage: Stage, o: { tip: () => V3; sun: readonly [number, number, number] }): Glacier => new Glacier(kit, stage, o), HUE: ArcGlacierKit.GLACIER };
export type ArcGlacierShow = Glacier;
export default ArcGlacier;
