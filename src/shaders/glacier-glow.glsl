/* 빛의 눈: 지팡이 끝의 번짐, 찌르는 순간의 별 섬광, 결정 끝의 세로 번짐. 카메라를 향한 판.
   a0: 자리·반지름 / a1: 갈래(0 둥근 번짐, 1 별 섬광, 2 세로 번짐)·세기·달아오름·씨앗 / a2: (안 씀) */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2;
out vec2 vP; out vec3 vW; flat out vec4 vK;
void main() {
  if (a1.y <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = viewMatrix * vec4(a0.xyz, 1.0);
  mv.xy += position * a0.w; vec2 q = position * a0.w; vW = a0.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * q.y; // 판 위의 이 점이 세계의 어디인지
  vP = position; vK = a1;
  gl_Position = projectionMatrix * mv;
}
#else
in vec2 vP; in vec3 vW; flat in vec4 vK; out vec4 color;
void main() {
  float kind = vK.x, I = vK.y, hot = vK.z, seed = vK.w;
  float r = length(vP), g = 0.0; vec2 q = abs(vP);
  if (kind < 0.5) { g = exp(-r * r * 4.2) * 0.62 + exp(-r * r * 15.0) * 0.55 + exp(-r * r * 55.0) * 0.38; }
  else if (kind < 1.5) {
    float armx = exp(-q.x * 15.0) * exp(-q.y * 4.8), army = exp(-q.y * 22.0) * exp(-q.x * 3.4) * 0.55;
    vec2 d = abs(vec2(vP.x + vP.y, vP.x - vP.y)) * 0.7071;
    float arms2 = max(exp(-d.x * 24.0) * exp(-d.y * 9.0), exp(-d.y * 24.0) * exp(-d.x * 9.0)) * 0.35;
    g = exp(-r * r * 26.0) * 1.05 + max(armx, army) * 0.80 + arms2 + exp(-r * r * 5.5) * 0.36;
  }
  else { g = exp(-vP.x * vP.x * 42.0) * exp(-q.y * 3.1) * 0.80 + exp(-r * r * 13.0) * 0.32; }
  g *= smoothstep(1.0, 0.78, r) * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  if (g < 0.003) discard;
  vec3 c = mix(mix(uPal[1], uPal[2], 0.65), uPal[3], clamp(0.35 + 0.65 * hot, 0.0, 1.0));
  float a = clamp(g * I * 0.92, 0.0, 1.0);
  color = vec4(c * g * I * 1.25, a);
}
#endif
