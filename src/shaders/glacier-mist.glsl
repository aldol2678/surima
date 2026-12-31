/* 찬 안개. 카메라를 향한 판 하나에 잡음으로 지운 둥근 깃발. 빙하 능선 밑에서 피어올라 옆으로 흐른다.
   a0: 자리·크기 / a1: 씨앗·짙기·갈래·빛 / a2: 가로 비율·세로 비율·돌린 각·(안 씀) */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2;
out vec2 vP; out vec3 vW; flat out vec4 vK;
void main() {
  if (a1.y <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = viewMatrix * vec4(a0.xyz, 1.0);
  float c = cos(a2.z), s = sin(a2.z);
  vec2 q = position * vec2(a2.x, a2.y);
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * a0.w;
  mv.xy += q; vW = a0.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * q.y; // 판 위의 이 점이 세계의 어디인지
  vP = position; vK = a1;
  gl_Position = projectionMatrix * mv;
}
#else
in vec2 vP; in vec3 vW; flat in vec4 vK; out vec4 color;
void main() {
  float seed = vK.x, alpha = vK.y, hot = vK.w;
  float r = length(vP);
  vec2 uv = vP * 0.5 + 0.5;
  float n = texture(uNoise, uv * 0.52 + vec2(seed * 7.3 + uTime * 0.035, seed * 3.1 - uTime * 0.055)).r * 0.62
          + texture(uNoise, uv * 1.18 + vec2(seed * 2.7 - uTime * 0.06, seed * 5.1 + uTime * 0.04)).g * 0.38;
  float den = smoothstep(1.0, 0.12, r + (n - 0.5) * 0.92);
  float a = den * alpha * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  if (a < 0.004) discard;
  float top = clamp(0.42 + (0.5 - vP.y) * 0.42 + (n - 0.5) * 0.55, 0.0, 1.0);
  vec3 c = mix(uPal[1] * 0.92, mix(uPal[2], uPal[3], 0.45), 0.22 + 0.62 * top);
  c = mix(c, uPal[3], top * top * (0.45 + 0.30 * uTwilight + 0.22 * hot));
  c *= 0.86 + 0.26 * uTwilight;
  c += uPal[3] * hot * den * 0.22;
  color = vec4(c * a, a);
}
#endif
