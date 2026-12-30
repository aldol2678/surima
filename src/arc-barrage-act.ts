/* 황금 마법진 집중 포격의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다. 화면을 모른다.
   받쳐 들고 → 차례마다 그쪽을 가리키고 → 보름이 되면 끌어안듯 웅크리고 → 달이 갈라지는 순간 하늘로 치켜든다. 폭풍은 한 박자 늦게 시전자에게 닿아 몸을 밀고 망토를 뒤집는다. */
import ArcScore from './arc-score.ts';
import ArcBarrageRules from './arc-barrage-rules.ts';
import type { Stage } from './arc-barrage-rules.ts';
import type { Act, Arm } from './arc-caster.ts';

const { smooth, settle, swell, clamp, mix } = ArcScore, { T, lands } = ArcBarrageRules, TAU = Math.PI * 2, SIDE = [1, -1, 0];
/* 화면의 울림. pitch·yaw·roll 라디안, back 뒤로 밀리는 거리(m) */
export interface Jolt { pitch: number; yaw: number; roll: number; back: number }
const toward = (a: Arm, b: Arm, k: number): Arm => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/* 폭풍이 시전자에게 닿는 때 */
const REACH = 0.07;
function act(S: Stage, t: number): Act {
  const fin = t - T.fire, coil = smooth(T.close - 0.12, T.fire - 0.10, t), rise = settle((fin + 0.05) / 0.15, 1.5), blow = fin - REACH, blast = swell(blow, 0.05, 0.45, 1.35);
  let hand: Arm = [-0.36, 1.34, 0.24], staff: Arm = [-0.10, 1, 0.18], volley = 0;
  T.volleys.forEach((v, i) => { const b = swell(t - v + 0.02, 0.10, 0.12, 0.42), s = SIDE[i]!; volley = Math.max(volley, swell(t - v - 0.16, 0.07, 0.10, 0.42)); hand = toward(hand, [-0.33 + 0.08 * s, 1.36, 0.42], b); staff = toward(staff, [-0.05 + 0.42 * s, 1, 0.95], b); });
  hand = toward(toward(hand, [-0.27, 1.10, 0.20], coil), [-0.43, 1.74, 0.16], fin > -0.05 ? rise : 0); staff = toward(toward(staff, [0.10, 1, -0.16], coil), [-0.16, 1, 0.05], fin > -0.05 ? rise : 0);
  const push = blow > 0 ? -0.24 * smooth(0, 0.07, blow) * Math.exp(-2.7 * blow) * Math.cos(4.6 * blow) : 0, flap = blast * (0.56 + 0.44 * Math.cos(blow * 10 - 0.9)), rest = smooth(5.35, 6.25, t);
  return {
    hold: smooth(0.36, 0.72, t) * (1 - rest), hand, staff, quick: fin > -0.06 && fin < 0.4 ? 60 : 20,
    brace: smooth(0.30, 0.42, t) * (1 - smooth(5.8, 6.2, t)), charge: clamp(0.35 + 0.25 * volley + 0.65 * coil - 0.7 * smooth(0, 0.1, fin), 0, 1), face: Math.atan2(S.ahead.x, S.ahead.z),
    up: mix(0.30, 0.16, coil) + 0.34 * (fin > 0 ? smooth(0, 0.10, fin) * (1 - smooth(0.7, 1.7, fin)) : 0) - 0.16 * smooth(0.9, 1.9, fin),
    lean: 0.10 * coil * (1 - smooth(-0.02, 0.05, fin)) - 0.045 * volley + push,
    gust: 3.6 * volley - 4 * coil * (fin < 0 ? 1 : 0) + 14 * flap, sway: blast * (9 * Math.sin(blow * 9.2 + 0.5) + 3.5 * Math.sin(blow * 17)) + 2.2 * volley * Math.sin(t * 21), // 망토의 용수철은 1초에 한두 번 흔들린다. 그 박자로 밀었다 놓아야 펄럭인다
  };
}
/* 울림. 닿을 때마다 아주 작게 떨고, 가르기 직전에는 숨을 죽이고, 갈라지면 한 번 크게 밀렸다가 잦아든다. 겨누는 쪽은 바꾸지 않는다 */
function jolt(S: Stage, t: number): Jolt {
  const o = { pitch: 0, yaw: 0, roll: 0, back: 0 }, k = clamp(S.k * 24 / Math.max(S.dist, 12), 0.6, 1.2);
  for (const s of S.shots) { const h = t - lands(s); if (h <= 0 || h > 0.4) continue; const e = 0.0011 * Math.exp(-11 * h) * k; o.pitch += e * Math.cos(TAU * 10 * h + s.seed); o.yaw += e * 0.7 * Math.sin(TAU * 12 * h + s.seed * TAU); }
  const q = t - T.fire - 0.02; if (q <= 0 || q > 1.2) return o; const e = smooth(0, 0.025, q) * Math.exp(-4.6 * q) * k;
  o.pitch += e * (0.0125 * Math.cos(TAU * 6.5 * q) + 0.0045 * Math.sin(TAU * 12.7 * q)); o.yaw += e * 0.0065 * Math.sin(TAU * 8.3 * q + 0.7); o.roll += e * 0.0070 * Math.sin(TAU * 5.2 * q + 0.3); o.back = 0.30 * k * swell(q, 0.05, 0.03, 0.75); return o;
}
const ArcBarrageAct = { REACH, act, jolt };
export default ArcBarrageAct;
