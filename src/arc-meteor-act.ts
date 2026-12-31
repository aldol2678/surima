/* 마지막 유성의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다. 화면을 모른다.
   하늘로 지팡이를 쳐들어 별을 부르고 → 고리가 잠길 때마다 어깨로 받치고 → 정적에서 지팡이를 뒤로 당겨 웅크리고 → 유성과 함께 땅으로 내려친다. 폭풍은 한 박자 늦게 닿아 몸을 민다. */
import ArcScore from './arc-score.ts';
import ArcMeteorRules from './arc-meteor-rules.ts';
import type { Stage } from './arc-meteor-rules.ts';
import type { Act, Arm } from './arc-caster.ts';
import type { Jolt } from './arc-barrage-act.ts';

const { smooth, settle, swell, clamp, mix } = ArcScore, { T } = ArcMeteorRules, TAU = Math.PI * 2;
const toward = (a: Arm, b: Arm, k: number): Arm => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const REACH = 0.09; // 폭풍이 시전자에게 닿기까지
function act(S: Stage, t: number): Act {
  const fin = t - T.fall, coil = smooth(T.hush, T.wake - 0.08, t) * (1 - smooth(3.72, 3.9, t)), slam = settle(clamp((t - 3.78) / 0.2, 0, 1), 1.4), blow = fin - REACH, blast = swell(blow, 0.05, 0.7, 1.7); let lock = 0; for (const v of T.locks) lock = Math.max(lock, swell(t - v + 0.03, 0.06, 0.05, 0.3));
  let hand: Arm = toward([-0.36, 1.40, 0.22], [-0.42, 1.76, 0.12], smooth(0.3, 0.8, t)), staff: Arm = [-0.12, 1, 0.10]; hand = toward(hand, [-0.40, 1.60, 0.16], lock); hand = toward(hand, [-0.46, 1.30, -0.22], coil); staff = toward(staff, [0.05, 0.9, -0.62], coil);
  if (t > 3.78) { hand = toward(hand, [-0.24, 0.98, 0.56], slam); staff = toward(staff, [-0.02, 0.52, 0.95], slam); }
  const push = blow > 0 ? -0.34 * smooth(0, 0.08, blow) * Math.exp(-2.0 * blow) * Math.cos(3.8 * blow) : 0, flap = blast * (0.62 + 0.38 * Math.cos(blow * 9 - 0.9)), rest = smooth(5.6, 6.6, t), near = clamp(24 / Math.max(S.dist, 10), 0.7, 1.4) * Math.min(1, 0.5 + 0.5 * S.k), draw = smooth(0.3, 1.1, t) * (1 - smooth(T.hush - 0.05, T.hush + 0.05, t));
  return {
    hold: smooth(0.10, 0.45, t) * (1 - rest), hand, staff, quick: t > 3.76 && t < 4.3 ? 60 : 20,
    brace: smooth(0.10, 0.25, t) * (1 - smooth(6.2, 6.7, t)), charge: clamp(0.35 + 0.35 * lock + 0.6 * coil - 0.5 * slam, 0, 1), face: Math.atan2(S.ahead.x, S.ahead.z),
    up: mix(0.44 * smooth(0.1, 0.7, t), 0.16, coil) * (1 - smooth(3.4, 3.95, t)) + 0.20 * swell(fin - 0.4, 0.4, 0.8, 1.2),
    lean: 0.12 * coil + 0.10 * slam * (1 - smooth(4.0, 4.1, t)) - 0.05 * lock + push * near,
    gust: -3.2 * draw + 4 * lock + 20 * flap * near + 5 * smooth(3.3, 3.95, t) * (fin < 0 ? 1 : 0), sway: (blast * (10 * Math.sin(blow * 8.6 + 0.5) + 4 * Math.sin(blow * 16)) + 3 * smooth(3.2, 3.9, t) * (fin < 0 ? 1 : 0) * Math.sin(t * 23)) * near,
  };
}
/* 울림. 고리가 잠길 때 작게, 떨어지는 동안 점점 크게 떨고, 떨어지면 달의 두 배쯤 크게 밀렸다가 천천히 잦아든다. 정적에는 아무 울림도 없다. 겨누는 쪽은 바꾸지 않는다 */
function jolt(S: Stage, t: number): Jolt {
  const o = { pitch: 0, yaw: 0, roll: 0, back: 0 }, k = clamp(24 / Math.max(S.dist, 10), 0.6, 1.5) * (0.35 + 0.65 * S.k), sway = (e: number, h: number): void => { o.pitch += e * Math.cos(TAU * 9 * h); o.yaw += e * 0.7 * Math.sin(TAU * 11 * h + 1.1); o.roll += e * 0.5 * Math.sin(TAU * 7 * h); };
  for (const v of T.locks) { const h = t - v; if (h > 0 && h < 0.5) sway(0.0022 * Math.exp(-9 * h) * k, h); } const near = smooth(T.wake + 0.25, T.fall, t); if (near > 0 && t <= T.fall) sway(0.0042 * near * near * Math.min(k, 0.8), t); // 가깝다고 더 떨지 않는다. 검은 땅의 밝은 무늬가 떨림을 따라 깜빡인다
  const q = t - T.fall - 0.02; if (q <= 0 || q > 2.4) return o; const e = smooth(0, 0.025, q) * k, a = Math.exp(-3.1 * q), b = 0.16 * Math.exp(-1.1 * q) * smooth(2.4, 1.6, q);
  o.pitch += e * (0.024 * a * Math.cos(TAU * 5.4 * q) + 0.010 * (a + b) * Math.sin(TAU * 11.3 * q)); o.yaw += e * 0.013 * (a + b) * Math.sin(TAU * 7.1 * q + 0.7); o.roll += e * 0.015 * a * Math.sin(TAU * 4.3 * q + 0.3); o.back = 0.55 * k * swell(q, 0.05, 0.05, 1.1); return o;
}
const ArcMeteorAct = { REACH, act, jolt };
export default ArcMeteorAct;
