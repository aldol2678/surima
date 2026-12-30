/* 룬을 새긴 후프. 두께 없는 띠를 두 번 읽어 안팎의 면을 만든다
   줄이 2면 후프가 아니라 땅에서 솟는 빛의 장막이다: 땅의 높이를 따라 서고, 위로 갈수록 옅어진다 (띠의 반폭 = 장막의 높이) */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 자리·반지름 / 기울기 / 띠의 반폭·도는 각(0~1)·줄·그려진 정도 / 밝기·짙기·열·흩어진 정도
out vec2 vU; out vec3 vN, vV; flat out vec4 vA, vB; out float vR;
void main() {
  float a = position.x * TAU; vec3 d = vec3(sin(a), cos(a), 0.0), w = a0.xyz + turn(a1, d * a0.w + vec3(0.0, 0.0, position.y * a2.x));
  if (a2.z > 1.5) { w = a0.xyz + vec3(d.x, 0.0, d.y) * a0.w; w.y = groundAt(w.xz) - 0.1 + (position.y * 0.5 + 0.5) * a2.x; d = vec3(d.x, 0.0, d.y); }
  vU = position; vA = a2; vB = a3; vN = a2.z > 1.5 ? d : turn(a1, d); vV = w - cameraPosition; vR = a0.w / max(a2.x, 0.01);
  gl_Position = a3.y > 0.002 && a0.w > 0.001 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vU; in vec3 vN, vV; flat in vec4 vA, vB; in float vR; uniform sampler2D uRunes; out vec4 color;
void main() {
  if (vA.z > 1.5) { // 결이 위로 흐르는 장막. 밑단이 가장 밝다. 옆에서 볼수록 짙어 둥근 벽으로 읽힌다
    float h = vU.y * 0.5 + 0.5, n = texture(uNoise, vec2(vU.x * 9.0 + vA.y, h * 0.35 - uTime * 0.7)).r * 0.6 + texture(uNoise, vec2(vU.x * 31.0, h * 0.5 - uTime * 1.1)).g * 0.4, lick = smoothstep(h * 1.05 - 0.1, h * 1.05 + 0.34, n), side = 1.0 - abs(dot(normalize(vV.xz), vN.xz)), foot = exp(-h * 16.0), k = pow(1.0 - h, 2.2) * lick * (0.35 + 0.65 * side);
    vec3 c = mix(uPal[1], uPal[2], foot) * (0.65 + 0.6 * n); color = vec4(c * k + uPal[3] * foot * 0.75, k * 0.35 + foot * 0.5) * vB.y * min(1.2, vB.x) * mix(1.0, uGlow, 0.5); return;
  }
  /* 띠 그림은 가로 8 : 세로 1. 둘레에 맞게 되풀이하되 이음매가 맞도록 정수로 */
  float rep = max(1.0, floor(vR * TAU / 16.0 + 0.5)); vec2 u = vec2(vU.x * rep + vA.y * rep, 1.0 - (vA.z + 0.5 - vU.y * 0.488) * 0.25); vec3 t = texture(uRunes, u).rgb;
  float w = clamp(fwidth(vU.y) * 7.0, 0.02, 0.5), line = smoothstep(-w, w, t.r - 0.5 + w * 0.45), rune = step(0.7, t.b), start = fract(vA.y * 0.37), at = fract(vU.x + start), lead = vA.w * 1.03 - at, on = smoothstep(0.0, 0.012, lead), tip = on * smoothstep(0.07, 0.0, lead) * step(vA.w, 0.985);
  vec3 v = normalize(vV), n = normalize(vN); float inner = step(0.0, dot(v, n)), rim = 1.0 - abs(dot(v, n)), noise = texture(uNoise, vec2(vU.x * 3.0 + vA.z, vU.y * 0.2)).g, live = vB.w > 0.0 ? smoothstep(vB.w * 1.2 - 0.15, vB.w * 1.2 - 0.05, noise) : 1.0;
  float gain = vB.x * (0.86 + 0.28 * texture(uNoise, vec2(vU.x * 2.0 - uTime * 0.07, 0.3)).b); on *= live;
  /* 안쪽 면은 룬의 빛을 받아 밝고, 바깥 면은 짙은 금이다 */
  vec4 o = vec4(0.0); o = over(o, mix(uPal[0] * 0.34, uPal[1] * 0.42, inner * 0.55 + rim * 0.3), on * (0.5 + 0.22 * rim) * step(abs(vU.y), 0.97));
  o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.7) * min(1.25, 0.7 + 0.4 * gain), t.g * on * uGlow * (0.45 + 0.25 * gain)); o = over(o, heat(clamp(0.36 + 0.26 * gain + rune * 0.28 - (1.0 - inner) * 0.08 + vB.z, 0.0, 1.0)), line * on);
  o.rgb += uPal[3] * tip * (0.4 + 0.6 * line); color = o * vB.y;
}
#endif
