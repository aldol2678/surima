/* 빙옥 · 봉인 사슬의 손맛: 시전자의 몸짓과 화면의 울림. 시각만 보고 정한다. 화면을 모른다.
   지팡이를 쥔 오른손은 몸 곁에 세우고, 왼팔을 앞으로 뻗어 봉인을 지휘한다. 창이 꽂힐 때마다 팔을 한 번 더 밀고,
   굳는 동안 어깨를 조이다가, 감옥이 부서지는 순간 팔을 밀어내고 한 박자 늦은 찬 폭풍에 몸과 망토가 밀린다. */
import ArcScore from './arc-score.ts';
import ArcPrisonRules from './arc-prison-rules.ts';
import type { Stage } from './arc-prison-rules.ts';
import type { Act, Arm } from './arc-caster.ts';

const { smooth, swell, clamp, mix } = ArcScore, { T } = ArcPrisonRules, TAU = Math.PI * 2;
/* 화면의 울림. pitch·yaw·roll 라디안, back 뒤로 밀리는 거리(m) */
export interface Jolt { pitch: number; yaw: number; roll: number; back: number }
const toward = (a: Arm, b: Arm, k: number): Arm => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/* 찬 폭풍이 시전자에게 닿는 때 */
const REACH = 0.07;

function act(S: Stage, t: number): Act {
  const fin = t - T.shatter, blow = fin - REACH;
  const cmd = smooth(0.24, 0.60, t), rest = smooth(5.55, 6.22, t), crack = smooth(T.crack0, T.hush, t);
  let volley = 0; for (const v of T.hits) volley = Math.max(volley, swell(t - v + 0.06, 0.08, 0.12, 0.36));
  let hits = 0; for (const v of T.hits) hits = Math.max(hits, swell(t - v - REACH, 0.03, 0.05, 0.24));
  const tense = swell(t - T.hush, 0.04, 0.20, 0.05) * (fin <= 0.02 ? 1 : 0);
  const push = blow > 0 ? -0.27 * smooth(0, 0.07, blow) * Math.exp(-2.6 * blow) * Math.cos(4.6 * blow) : 0;
  const blast = swell(blow, 0.05, 0.45, 1.35), flap = blast * (0.58 + 0.42 * Math.cos(blow * 10 - 0.9));

  /* 오른손은 지팡이를 세워 쥐고(hand·staff), 왼팔은 brace·charge로 앞으로 뻗는다 */
  let hand: Arm = [-0.40, 0.98, 0.20], staff: Arm = [-0.06, 1, 0.04];
  hand = toward(hand, [-0.39, 1.06, 0.19], cmd); staff = toward(staff, [-0.08, 1, 0.05], cmd);
  const fling = fin > -0.03 ? swell(fin + 0.03, 0.05, 0.10, 0.56) : 0;
  hand = toward(hand, [-0.43, 1.12, 0.15], fling); staff = toward(staff, [-0.14, 1, -0.05], fling);

  const charge = clamp(0.42 + 0.40 * volley + 0.26 * crack + 0.20 * tense + 0.42 * fling, 0, 1);
  return {
    hold: cmd * (1 - rest), hand, staff, quick: fin > -0.06 && fin < 0.4 ? 60 : 22,
    brace: cmd * (1 - smooth(5.72, 6.18, t)), charge, face: Math.atan2(S.ahead.x, S.ahead.z),
    up: 0.07 + 0.10 * (fin > 0 ? smooth(0, 0.10, fin) * (1 - smooth(0.7, 1.7, fin)) : 0) - 0.03 * crack,
    lean: 0.045 * cmd + 0.035 * volley + 0.04 * tense + push,
    gust: 2.2 * hits - 3.5 * crack * (fin < 0 ? 1 : 0) + 14 * flap,
    sway: blast * (9 * Math.sin(blow * 9.2 + 0.5) + 3.5 * Math.sin(blow * 17)) + 1.8 * hits * Math.sin(t * 21) + 1.1 * crack * Math.sin(t * 26),
  };
}

/* 울림: 창이 박힐 때마다 짧고 또렷하게 받치고, 굳는 동안 가늘게 떨며, 부서지면 한 번 크게 밀렸다가 잦아든다. 겨누는 쪽은 바꾸지 않는다 */
function jolt(S: Stage, t: number): Jolt {
  const o = { pitch: 0, yaw: 0, roll: 0, back: 0 }, k = clamp(S.k * 24 / Math.max(S.dist, 12), 0.6, 1.2);
  for (const s of S.spears) {
    const h = t - s.hit; if (h <= 0 || h > 0.26) continue;
    const e = 0.0018 * Math.exp(-15 * h) * k;
    o.pitch += e * Math.cos(TAU * 11 * h + s.seed * 6); o.yaw += e * 0.7 * Math.sin(TAU * 13 * h + s.seed * TAU); o.back += 0.05 * k * Math.exp(-14 * h) * smooth(0, 0.02, h);
  }
  const pre = smooth(T.hush, T.shatter, t) * (1 - smooth(T.shatter, T.shatter + 0.05, t));
  if (pre > 0) { o.pitch += 0.0008 * pre * Math.sin(t * 63); o.yaw += 0.0006 * pre * Math.sin(t * 49 + 1); }
  const q = t - T.shatter - 0.015; if (q <= 0 || q > 1.3) return o;
  const e = smooth(0, 0.03, q) * Math.exp(-4.4 * q) * k;
  o.pitch += e * (0.0155 * Math.cos(TAU * 6.5 * q) + 0.0055 * Math.sin(TAU * 12.7 * q)); o.yaw += e * 0.0080 * Math.sin(TAU * 8.3 * q + 0.7); o.roll += e * 0.0086 * Math.sin(TAU * 5.2 * q + 0.3); o.back += 0.36 * k * swell(q, 0.05, 0.03, 0.78);
  return o;
}
const ArcPrisonAct = { REACH, act, jolt };
export default ArcPrisonAct;
