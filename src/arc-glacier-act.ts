/* 절대영도 · 빙결 균열의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다.
   지팡이를 머리 위로 들어 올려 → 발밑에 내리찍는다 → 팔을 뻗어 앞을 가리키며 빙하가 솟는 것을 올려다본다.
   찌르는 순간과 능선이 터질 때, 한 박자 늦게 닿은 냉기가 시전자를 밀고 망토를 뒤집는다. */
import ArcScore from './arc-score.ts';
import ArcGlacierRules from './arc-glacier-rules.ts';
import type { Stage } from './arc-glacier-rules.ts';
import type { Jolt } from './arc-air.ts';
import type { Act, Arm } from './arc-caster.ts';

const { smooth, settle, swell, clamp, mix } = ArcScore, { tau } = ArcGlacierRules, TAU = Math.PI * 2;
const toward = (a: Arm, b: Arm, k: number): Arm => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

function act(S: Stage, t: number): Act {
  const m = tau(t), T = S.T;
  const raise = smooth(T.raise0, T.raise1, m) * (1 - smooth(T.slam0, T.hit - 0.02, m)); // 들어 올린 동안 1
  const slam = smooth(T.slam0, T.hit - 0.015, m); // 내리찍은 뒤 1
  const point = smooth(T.erupt - 0.05, T.erupt + 0.25, m) * (1 - smooth(T.break0 - 0.1, T.break0 + 0.4, m)); // 앞을 가리킴
  const rest = smooth(T.break0 + 0.3, T.break1, m);
  const top = Math.sin(m * 44) * 0.012 * raise; // 머리 위에서 미세하게 떨림
  let hand: Arm = [-0.36, 1.34, 0.24], staff: Arm = [-0.10, 1, 0.18];
  hand = toward(hand, [-0.42, 2.00 + top, 0.06], raise); staff = toward(staff, [0.02, 1, 0.02], raise); // 들어 올린다
  hand = toward(hand, [-0.47, 0.96, 0.36], slam); staff = toward(staff, [0.05, 1, 0.10], slam); // 내리찍는다
  hand = toward(hand, [-0.42, 1.28, 0.30], point); staff = toward(staff, [0.0, 1, 0.12], point); // 앞을 가리킨다
  hand = toward(hand, [-0.36, 1.34, 0.24], rest); staff = toward(staff, [-0.10, 1, 0.18], rest);
  const blow1 = t - T.hit - 0.02, blast1 = swell(blow1, 0.04, 0.28, 0.75), push1 = blow1 > 0 ? -0.20 * smooth(0, 0.06, blow1) * Math.exp(-2.8 * blow1) * Math.cos(4.8 * blow1) : 0;
  const blow2 = m - T.erupt - 0.06, blast2 = swell(blow2, 0.05, 0.55, 1.35), push2 = blow2 > 0 ? -0.14 * smooth(0, 0.08, blow2) * Math.exp(-2.4 * blow2) * Math.cos(4.4 * blow2) : 0;
  const flap1 = blast1 * (0.56 + 0.44 * Math.cos(blow1 * 10 - 0.9)), flap2 = blast2 * (0.56 + 0.44 * Math.cos(blow2 * 9.2 - 0.9));
  return {
    hold: smooth(0.03, 0.14, t) * (1 - smooth(T.break1 + 0.1, T.day1, t)), hand, staff,
    quick: m > T.slam0 - 0.04 && m < T.hit + 0.1 ? 72 : 22,
    brace: smooth(0.02, 0.12, t) * (1 - smooth(T.day1 - 0.1, T.day1 + 0.5, t)), charge: clamp(0.30 + 0.55 * raise + 0.35 * point * (1 - rest), 0, 1), face: Math.atan2(S.ahead.x, S.ahead.z),
    up: mix(mix(0.24, 0.06, slam), 0.20, point) + (m > T.hit ? 0.10 * Math.exp(-(m - T.hit) * 6) : 0),
    lean: 0.06 * raise + 0.14 * slam * (1 - smooth(T.hit - 0.01, T.hit + 0.10, m)) + push1 + push2 + 0.04 * point,
    gust: 3.0 * raise * Math.sin(t * 21) + 15 * flap1 + 14 * flap2 + 2.4 * point * Math.sin(t * 19),
    sway: blast1 * (9.5 * Math.sin(blow1 * 9.2 + 0.5) + 3.5 * Math.sin(blow1 * 17)) + blast2 * (9.0 * Math.sin(blow2 * 8.6 + 0.4) + 3.2 * Math.sin(blow2 * 16)) + 1.6 * raise * Math.sin(t * 23),
  };
}
/* 울림. 찌르면 한 번 세게 밀렸다가 잦아들고, 능선이 솟을 때 한 번 더 크게 흔들린다. 겨누는 쪽은 바꾸지 않는다 */
function jolt(S: Stage, t: number): Jolt {
  const o: Jolt = { pitch: 0, yaw: 0, roll: 0, back: 0 }, T = S.T, near = clamp(1.25 - 0.022 * S.dE, 0.6, 1.1) * S.size; // 멀리서 솟으면 덜 흔들린다
  const k = clamp(0.75 + 0.35 * near, 0.7, 1.25);
  const q1 = t - T.hit; if (q1 > 0 && q1 < 0.9) { const e = smooth(0, 0.02, q1) * Math.exp(-7.0 * q1) * k; o.pitch += e * (0.0165 * Math.cos(TAU * 8.5 * q1) + 0.006 * Math.sin(TAU * 14.6 * q1)); o.yaw += e * 0.0070 * Math.sin(TAU * 7.4 * q1 + 0.6); o.roll += e * 0.0085 * Math.sin(TAU * 5.6 * q1 + 0.3); o.back += 0.26 * k * swell(q1, 0.045, 0.03, 0.62); }
  const q2 = t - T.erupt - 0.02; if (q2 > 0 && q2 < 1.6) { const e = smooth(0, 0.03, q2) * Math.exp(-4.0 * q2) * k; o.pitch += e * (0.0140 * Math.cos(TAU * 6.2 * q2) + 0.005 * Math.sin(TAU * 11.5 * q2)); o.yaw += e * 0.0065 * Math.sin(TAU * 5.8 * q2 + 0.7); o.roll += e * 0.0090 * Math.sin(TAU * 5.0 * q2 + 0.25); o.back += 0.32 * k * swell(q2, 0.05, 0.05, 0.95); }
  const q3 = t - T.burst; if (q3 > 0 && q3 < 0.8) { const e = smooth(0, 0.02, q3) * Math.exp(-6.0 * q3) * k; o.pitch += e * 0.008 * Math.cos(TAU * 7.5 * q3); o.roll += e * 0.006 * Math.sin(TAU * 6.5 * q3 + 0.5); o.back += 0.20 * k * swell(q3, 0.04, 0.02, 0.55); }
  const q4 = t - T.break0 - 0.1; if (q4 > 0 && q4 < 1.1) { const e = smooth(0, 0.2, q4) * Math.exp(-2.4 * q4) * k; o.pitch += e * 0.0045 * Math.sin(TAU * 4.8 * q4); o.roll += e * 0.0040 * Math.sin(TAU * 4.0 * q4 + 0.4); o.back += 0.10 * k * swell(q4, 0.15, 0.1, 0.8); }
  return o;
}
const ArcGlacierAct = { act, jolt };
export default ArcGlacierAct;
