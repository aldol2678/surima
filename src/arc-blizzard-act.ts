/* 빙결 3 · 블리자드 소용돌이의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다. 화면을 모른다.
   기나긴 모으기 없이 곧장 몸을 앞으로 기울여 지팡이를 곧추 앞으로 내지른다. 회오리가 터지는 순간 한 번 밀렸다가,
   바람이 부는 동안 망토와 모자 끝이 뒤로 세차게 펄럭이고, 바람이 잦아들면 다시 자세를 푼다. */
import ArcScore from './arc-score.ts';
import ArcBlizzardRules from './arc-blizzard-rules.ts';
import type { Stage } from './arc-blizzard-rules.ts';
import type { Act, Arm } from './arc-caster.ts';

const { smooth, clamp, mix } = ArcScore, { T, gale } = ArcBlizzardRules, TAU = Math.PI * 2;
/* 화면의 울림. pitch·yaw·roll 라디안, back 뒤로 밀리는 거리(m) */
export interface Jolt { pitch: number; yaw: number; roll: number; back: number }

const HAND0: Arm = [-0.14, 1.29, 0.50], STAFF0: Arm = [0.015, 0.11, 1];

export function act(S: Stage, t: number): Act {
  const g = gale(t), up = smooth(T.gust - 0.12, T.gust + 0.06, t), rest = smooth(T.spent - 0.08, T.spent + 0.62, t), stance = up * (1 - rest);
  const wind = g * (1 - 0.25 * rest);
  const kick = t > T.gust ? Math.exp(-(t - T.gust) * 7.5) : 0, tremble = wind * (0.5 + 0.5 * Math.sin(t * 26.0));
  const thrust = smooth(T.gust - 0.06, T.gust + 0.12, t) * (1 - smooth(T.holdEnd - 0.1, T.spent, t));
  const hand: Arm = [HAND0[0] + 0.02 * Math.sin(t * 21.0) * wind, HAND0[1] + 0.015 * Math.sin(t * 17.3 + 0.4) * wind + 0.02 * tremble, HAND0[2] + 0.035 * thrust - 0.05 * kick];
  const staff: Arm = [STAFF0[0] + 0.012 * Math.sin(t * 19.0) * wind, STAFF0[1] + 0.02 * Math.sin(t * 15.0 + 0.8) * wind + 0.05 * kick, STAFF0[2]];
  /* 바람: 양의 gust는 망토와 모자 끝을 위로 들며 뒤로 젖힌다. sway는 옷자락을 옆으로 채는 빠르기 */
  const flap = 0.72 + 0.22 * Math.sin(t * 14.3) + 0.10 * Math.sin(t * 23.1 + 0.9);
  return {
    hold: stance, hand, staff, quick: 28,
    brace: stance, charge: clamp(0.16 + 0.10 * tremble, 0, 1), face: Math.atan2(S.ahead.x, S.ahead.z),
    up: mix(0.16, 0.05, thrust) - 0.03 * kick,
    lean: 0.215 * stance + 0.035 * thrust * wind - 0.10 * kick + 0.012 * Math.sin(t * 18.0) * wind,
    gust: (11.5 * flap + 1.8 * Math.sin(t * 9.7)) * wind,
    sway: (9.2 * Math.sin(t * 12.6 + 0.4) + 4.0 * Math.sin(t * 21.7 + 1.1)) * wind,
  };
}

export function jolt(S: Stage, t: number): Jolt {
  const o: Jolt = { pitch: 0, yaw: 0, roll: 0, back: 0 }, g = gale(t), q = t - T.gust;
  if (q > 0) { const e = smooth(0, 0.03, q) * Math.exp(-3.4 * q); o.back = 0.15 * e; o.pitch += 0.0065 * e * Math.cos(TAU * 7.0 * q); }
  if (g > 0.001) { const r = 0.0017 * g; o.pitch += r * Math.sin(TAU * 5.7 * t); o.yaw += r * 0.55 * Math.sin(TAU * 8.3 * t + 0.7); o.roll += r * 0.45 * Math.sin(TAU * 3.1 * t + 0.2); }
  void S;
  return o;
}

const ArcBlizzardAct = { act, jolt, HAND0, STAFF0 };
export default ArcBlizzardAct;
