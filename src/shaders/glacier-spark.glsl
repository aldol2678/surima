/* 서리 불티·반짝임. 카메라를 향한 작은 판. 갈래: 0 둥근 점 1 네 갈래 별 반짝임 2 눈송이 3 작은 불씨 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2;
out vec2 vP; flat out vec4 vK; flat out float vW;
void main() {
  if (a1.y <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = viewMatrix * vec4(a0.xyz, 1.0);
  float c = cos(a2.z), s = sin(a2.z);
  vec2 q = position * a0.w * vec2(1.0, a2.y);
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  mv.xy += q;
  vP = position; vK = a1; vK.y *= 1.0 - min(1.0, 1.6 * seeWarn(a0.xyz)); vW = a2.x;
  gl_Position = projectionMatrix * mv;
}
#else
in vec2 vP; flat in vec4 vK; flat in float vW; out vec4 color;
void main() {
  float seed = vK.x, alpha = vK.y, hot = vK.z, kind = vK.w;
  float r = length(vP), g = 0.0; vec2 q = abs(vP);
  if (kind < 0.5) { g = exp(-r * r * 5.5) * 0.9 + exp(-r * r * 26.0) * 0.6; }
  else if (kind < 1.5) {
    float arms = max(exp(-q.x * 26.0) * exp(-q.y * 2.8), exp(-q.y * 26.0) * exp(-q.x * 2.8));
    g = exp(-r * r * 16.0) * 1.2 + arms * 0.95;
  }
  else if (kind < 2.5) { g = exp(-r * r * 3.0) * 0.85 + exp(-r * r * 12.0) * 0.4; }
  else { g = exp(-r * r * 9.0) + 0.35 * exp(-r * r * 30.0); }
  g *= smoothstep(1.0, 0.72, r);
  if (g < 0.003) discard;
  float tw = mix(1.0, 0.45 + 0.55 * sin(uTime * (4.0 + 6.0 * seed) + seed * 57.0), vW);
  tw = max(tw, 0.0);
  vec3 c = kind > 1.5 && kind < 2.5 ? mix(uPal[2], uPal[3], 0.6) : mix(uPal[1], uPal[3], clamp(0.35 + 0.65 * hot, 0.0, 1.0));
  float a = clamp(g * tw * alpha, 0.0, 1.0);
  color = vec4(c * g * tw * alpha * (1.15 + 0.35 * hot), a);
}
#endif
