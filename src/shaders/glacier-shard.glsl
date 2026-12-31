/* 다이아 얼음 파편. 마름모 여덟 면의 결정. 비스듬히 튀어 나가 돌며, 날이 서슬 푸르게 빛난다.
   a0: 자리·씨앗 / a1: 반너비·반높이·(안 씀)·반짝임의 세기 / a2: 회전 사원수 / a3: 달아오름·짙기·빛·갈래 */
#ifdef VERT
in vec3 position, normal; in vec4 a0, a1, a2, a3;
out vec3 vW, vN, vL; flat out vec4 vK;
void main() {
  if (a3.y <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 lp = position * vec3(a1.x, a1.y, a1.x);
  mat3 Q = quat(a2);
  vec3 w = a0.xyz + Q * lp;
  vW = w; vN = Q * normalize(normal); vL = position; vK = vec4(a0.w, a3.x, a3.y, a3.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec3 vW, vN, vL; flat in vec4 vK; out vec4 color;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float seed = vK.x, hot = vK.y, alpha = vK.z, glowK = vK.w;
  float h = clamp(vL.y * 0.5 + 0.5, 0.0, 1.0), rad = length(vL.xz);
  float ndv = clamp(dot(n, v), 0.0, 1.0), fres = pow(1.0 - ndv, 2.0);
  float key = max(dot(n, uKeyDir), 0.0) * 0.85 + 0.15;
  vec3 c = mix(uPal[0], uPal[1], 0.35 + 0.65 * smoothstep(0.0, 0.55, h));
  c = mix(c, uPal[2], smoothstep(0.45, 0.95, h) * 0.55);
  float fac = hash1(dot(n, vec3(4.3, 2.9, 6.1)) * 1.3 + seed * 71.0);
  c *= 0.86 + 0.30 * fac;
  float inner = exp(-rad * rad * 1.4);
  vec3 lit = c * (uAmb * 0.80 + uLit * (0.40 + 0.55 * key));
  lit += uPal[2] * fres * (0.22 + 0.20 * uTwilight);
  lit += uPal[3] * (fres * fres * 0.30 + exp(-rad * rad * 5.0) * (0.06 + 0.16 * glowK + 0.14 * hot));
  /* 반짝임: 돌 때마다 날이 해를 받아 번쩍인다 */
  float tw = pow(max(0.0, sin(uTime * (2.6 + 5.0 * seed) + seed * 47.0)), 12.0) * 1.35 + pow(max(0.0, dot(reflect(-v, n), uKeyDir)), 18.0) * 1.6;
  lit += uPal[3] * tw * (0.55 + 0.75 * glowK) * (1.0 - 0.55 * uCalm);
  float a = alpha * clamp(0.62 + 0.30 * fres + 0.20 * inner, 0.0, 1.0) * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  color = vec4(lit * a, a);
}
#endif
