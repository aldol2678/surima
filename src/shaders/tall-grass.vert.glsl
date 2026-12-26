/* 숨는 풀숲. 앞에 field-land의 공통 부분(COMMON, GRASS_TONE)이 붙는다
   position: 풀 한 포기의 모양 (높이 0~1), aU: 뿌리 0 → 끝 1, aHead: 이삭이면 1
   iG: 자리 x, z, 높이(m), 0~1 난수 */
attribute float aU, aHead;
attribute vec4 iG;
uniform vec3 uEye, uFoot;
uniform vec4 uSee;
varying vec3 vC, vW;
varying vec2 vK;

void main() {
  float a = iG.w * 6.283, c = cos(a), s = sin(a), h = iG.z;
  vec2 p = iG.xy;
  // 카메라와 주인공 사이, 카메라 코앞의 풀은 낮춰 앞을 가리지 않는다. 허리까지는 남겨 숨은 줄 알게 한다
  vec2 line = uSee.xz - uEye.xz, q0 = p - uEye.xz;
  float far = length(q0), along = clamp(dot(q0, line) / max(dot(line, line), 0.01), 0.0, 1.0), aside = length(q0 - line * along);
  h *= mix(0.42, 1.0, max(smoothstep(0.5, 1.5, aside), smoothstep(0.93, 1.0, along))) * smoothstep(0.4, 1.8, far) * (1.0 - smoothstep(66.0, 80.0, far)); // 멀리서는 땅에서 자라나듯 나타난다

  vec3 bent = bentAt(p);
  h *= (1.0 - 0.6 * bent.x) * (1.0 - 0.66 * warned(p)); // 마법에 눕고, 적의 예고를 가리지 않게 낮아진다

  float wide = 1.0 + 1.5 * smoothstep(10.0, 55.0, far);
  vec3 q = vec3((position.x * c + position.z * s) * wide, position.y * h, (-position.x * s + position.z * c) * wide);
  // 바람과 발밑: 몸이 지나가면 옆으로 눕는다
  float g = texture2D(uNoise, p * 0.013 - uTime * vec2(0.032, 0.021)).r, t = uTime * 1.9 + p.x * 0.6 + p.y * 0.5;
  vec2 w = uBlow * (g * 1.1 - 0.25) * 0.42 + vec2(sin(t), cos(t * 0.83)) * 0.05, away = p - uFoot.xz;
  float l = length(away) + uFoot.y;
  w += away / (l + 0.01) * smoothstep(1.0, 0.1, l) * 0.8;
  q += vec3(w.x, -dot(w, w) * 0.3, w.y) * h * aU * aU * uWind;

  // 둘레의 금빛 풀밭과 갈리게 잎은 짙은 초록, 이삭은 흰빛이다. 멀리서도 숨을 곳으로 읽혀야 한다
  vec3 leaf = vec3(0.10, 0.27, 0.13);
  vC = mix(leaf * 0.35, mix(leaf, leaf * 1.7 + vec3(0.09, 0.085, 0.02), iG.w), aU);
  vC = mix(vC, vec3(0.82, 0.76, 0.64), aHead) * (0.82 + 0.36 * fract(iG.w * 7.0));
  vC = season(vC, 0.55 * aU) * (1.0 - 0.8 * bent.y) * (1.0 - 0.35 * bent.z);
  vec4 m = texture2D(uMap, mapUv(p));
  vK = vec2(aU, m.g * cloudShade(p));
  vW = vec3(p.x, -0.04, p.y) + q;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
