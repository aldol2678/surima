/* 서리 균열: 땅 위를 달리는 빛나는 틈. 사각 띠 하나가 균열 한 토막이다.
   a0: 시작 자리·반너비 / a1: 끝 자리·반너비 / a2: 그은 시작(0~1)·끝(0~1)·세기·씨앗 / a3: 단단함(흰 심의 정도)·(안 씀) */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3;
out vec2 vX, vGo; flat out vec4 vK; // vGo: 세계의 xz
void main() {
  if (a2.z <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 a = a0.xyz, b = a1.xyz;
  float s = mix(a2.x, a2.y, position.x);
  vec3 d = b - a; float L = length(d); vec3 dir = d / max(L, 1e-4);
  vec3 perp = normalize(cross(dir, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  float w = mix(a0.w, a1.w, position.x);
  vec3 wpos = mix(a, b, position.x) + perp * (position.y * w);
  vGo = wpos.xz; vX = vec2(position.x, position.y); vK = vec4(a2.z, a2.w, a3.x, a0.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(wpos, 1.0);
}
#else
in vec2 vX, vGo; flat in vec4 vK; out vec4 color;
void main() {
  float I = vK.x, seed = vK.y, hot = vK.z;
  float a = abs(vX.y);
  /* 흰 심은 가늘게, 푸른 번짐은 넓게 */
  float c = smoothstep(0.22, 0.03, a);
  float g = exp(-a * 3.0) * (1.0 - smoothstep(0.84, 1.0, a));
  vec3 col = vec3(0.92, 1.0, 1.0) * c * (0.86 + 0.26 * hot) + vec3(0.28, 0.80, 1.0) * g * 0.58;
  float al = clamp(c * 0.94 + g * 0.42, 0.0, 1.0);
  color = vec4(col * I, al * min(1.0, I * 1.15)) * (1.0 - 0.7 * onWarn(vGo));
}
#endif
