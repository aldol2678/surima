/* 바닥 없는 밤의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다. 화면을 모른다.
   지팡이로 허공의 한 점을 짚어 열고 → 옷자락이 앞으로 빨려 드는 것을 뒤로 버티고 → 압축에서 지팡이를 가슴으로 끌어당겨 웅크리고 → 놓는 순간 활짝 벌린다. 유성은 내려치지만 이것은 쥐었다가 놓는다. */
import ArcNightRules from './arc-night-rules.ts';
import ArcScore from './arc-score.ts';
import type { Jolt } from './arc-barrage-act.ts';
import type { Act, Arm } from './arc-caster.ts';
import type { Stage } from './arc-night-rules.ts';

const { smooth, settle, swell, clamp, mix } = ArcScore, { T } = ArcNightRules, TAU = Math.PI * 2;
const toward = (a: Arm, b: Arm, k: number): Arm => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const REACH = 0.08; // 폭풍이 시전자에게 닿기까지
function act(S: Stage, t: number): Act {
  const fin = t - T.burst, open = settle(clamp((t - 0.05) / 0.35, 0, 1), 1.6), draw = smooth(T.pull - 0.1, T.pull + 0.9, t) * (1 - smooth(T.shut - 0.05, T.shut + 0.12, t)), grip = smooth(T.shut - 0.1, T.close, t), loose = settle(clamp((fin + 0.03) / 0.16, 0, 1), 1.5), blow = fin - REACH, blast = swell(blow, 0.05, 0.6, 1.5);
  let hand: Arm = toward([-0.34, 1.30, 0.20], [-0.27, 1.46, 0.52], open), staff: Arm = toward([-0.1, 1, 0.1], [0.02, 0.62, 0.92], open); // 앞의 허공을 짚는다
  hand = toward(hand, [-0.36, 1.40, 0.30], draw * 0.7); staff = toward(staff, [-0.04, 0.95, 0.42], draw * 0.7); hand = toward(hand, [-0.20, 1.12, 0.20], grip); staff = toward(staff, [0.16, 1, -0.10], grip);
  if (fin > -0.03) { hand = toward(hand, [-0.62, 1.52, 0.24], loose); staff = toward(staff, [-0.72, 0.80, 0.18], loose); }
  const push = blow > 0 ? -0.26 * smooth(0, 0.08, blow) * Math.exp(-2.1 * blow) * Math.cos(3.9 * blow) : 0, flap = blast * (0.6 + 0.4 * Math.cos(blow * 9 - 0.9)), rest = smooth(6.0, 7.0, t), near = clamp(24 / Math.max(S.dist, 10), 0.7, 1.4) * Math.min(1, 0.5 + 0.5 * S.k);
  return {
    hold: smooth(0, 0.18, t) * (1 - rest), hand, staff, quick: t > T.burst - 0.04 && t < T.burst + 0.3 ? 60 : 22,
    brace: smooth(0, 0.2, t) * (1 - smooth(6.6, 7.1, t)), charge: clamp(0.30 + 0.25 * draw + 0.65 * grip - 0.8 * (fin > -0.03 ? loose : 0), 0, 1), face: Math.atan2(S.ahead.x, S.ahead.z),
    up: 0.10 * open - 0.10 * grip * (1 - smooth(T.burst - 0.02, T.burst + 0.1, t)) + 0.16 * swell(fin - 0.3, 0.4, 0.8, 1.2),
    lean: -0.11 * draw * near + 0.15 * grip * (1 - smooth(T.burst - 0.02, T.burst + 0.05, t)) + push * near, // 끌릴 때는 뒤로 버티고, 쥘 때는 웅크린다
    gust: -9 * draw * (0.8 + 0.2 * Math.sin(t * 6.3)) * near + 19 * flap * near, sway: (3.2 * draw * Math.sin(t * 8.7) + blast * (9 * Math.sin(blow * 8.6 + 0.5) + 4 * Math.sin(blow * 16))) * near,
  };
}
/* 울림. 열릴 때 한 번 낮게, 삼키는 동안 땅이 갈리듯 점점 떨다가, 압축에서 뚝 멎는다. 터지면 앞으로 한 번 끌렸다가 뒤로 밀린다. 반지름 안에 서 있으면 덜 흔든다. 그때는 흰빛과 검은 하늘의 경계가 화면을 크게 가로질러, 흔들릴 때마다 번쩍인다. 겨누는 쪽은 바꾸지 않는다 */
function jolt(S: Stage, t: number): Jolt {
  const o = { pitch: 0, yaw: 0, roll: 0, back: 0 }, k = clamp(24 / Math.max(S.dist, 10), 0.6, 1.5) * (0.35 + 0.65 * S.k), sway = (e: number, h: number): void => { o.pitch += e * Math.cos(TAU * 8 * h); o.yaw += e * 0.7 * Math.sin(TAU * 10 * h + 1.1); o.roll += e * 0.6 * Math.sin(TAU * 6 * h); };
  if (t > 0.1 && t < 0.6) sway(0.0022 * Math.exp(-8 * (t - 0.1)) * k, t); const grind = smooth(T.pull, T.shut - 0.1, t) * (1 - smooth(T.shut - 0.06, T.shut + 0.06, t)); if (grind > 0) { sway(0.0030 * grind * grind * k, t); o.back = -0.10 * grind * k; } // 카메라도 조금 끌려간다
  const q = t - T.burst - 0.01; if (q <= 0 || q > 2.2) return o; const e = smooth(0, 0.025, q) * k * mix(0.5, 1, smooth(11, 17, S.dist)), a = Math.exp(-3.3 * q), b = 0.15 * Math.exp(-1.1 * q) * smooth(2.2, 1.5, q);
  o.pitch += e * (0.021 * a * Math.cos(TAU * 5.0 * q) + 0.009 * (a + b) * Math.sin(TAU * 10.7 * q)); o.yaw += e * 0.012 * (a + b) * Math.sin(TAU * 6.7 * q + 0.7); o.roll += e * 0.017 * a * Math.sin(TAU * 4.1 * q + 0.3); o.back = 0.60 * k * swell(q, 0.05, 0.05, 1.1); return o;
}
const ArcNightAct = { REACH, act, jolt };
export default ArcNightAct;
