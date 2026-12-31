/* 빙하 결정. 땅에서 비스듬히 솟는 육각 기둥 돌기둥(각진 복셀 얼음). 반투명하게 비치되 깊이를 써서 서로를 바르게 가린다.
   a0: 밑 자리·씨앗 / a1: 반너비·길이·깊이 비율·(안 씀) / a2: 회전 사원수 / a3: 달아오름·짙기·빛·갈래(0 능선, 1 곁가지, 2 풀 위 서리 결정) */
#ifdef VERT
in vec3 position, normal; in vec4 a0, a1, a2, a3;
out vec3 vW, vN, vL; flat out vec4 vK;
void main() {
  if (a3.y <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 lp = position * vec3(a1.x, a1.y, a1.z);
  mat3 Q = quat(a2);
  vec3 w = a0.xyz + Q * lp;
  vW = w; vN = Q * normalize(normal); vL = position; vK = vec4(a0.w, a3.x, a3.y, a3.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec3 vW, vN, vL; flat in vec4 vK; out vec4 color;
void main() {
  // 이 결정은 깊이도 쓴다. 예고 자리에 투명한 깊이만 남아 뒤에 그릴 경계선을 가리지 않도록 버린다.
  float warning = seeWarn(vW);
  if (warning >= 0.60) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float seed = vK.x, hot = vK.y, alpha = vK.z, glowK = vK.w;
  float h = clamp(vL.y, 0.0, 1.0), rad = length(vL.xz);
  float ndv = clamp(dot(n, v), 0.0, 1.0), fres = pow(1.0 - ndv, 2.3);
  float key = max(dot(n, uKeyDir), 0.0) * 0.82 + 0.18 * max(n.y, 0.0);
  /* 결: 밑은 짙은 물빛, 끝과 모서리는 서리빛. 육각 면의 모서리와 꼭짓점은 흰 서리로 굳는다 */
  vec3 c = mix(uPal[0], uPal[1], smoothstep(0.02, 0.42, h));
  c = mix(c, uPal[2], smoothstep(0.32, 0.92, h) * 0.80);
  if (glowK > 1.5) c = mix(c, uPal[2], 0.45);
  float band = floor(h * (5.0 + 2.0 * fract(seed * 7.3)) + seed * 5.0);
  float bh = hash1(band * 13.7 + seed * 97.0);
  float fac = hash1(dot(n, vec3(3.1, 5.7, 7.3)) * 1.7 + seed * 31.0);
  c *= (0.82 + 0.30 * bh) * (0.82 + 0.28 * fac);
  /* 안쪽 서리 심 */
  float core = exp(-rad * rad * 3.6) * (0.35 + 0.45 * smoothstep(0.0, 0.5, h)) * (1.0 - smoothstep(0.50, 0.95, h));
  /* 면의 모서리까지의 거리(0 모서리 ~ 1 면 가운데) */
  float ang = atan(vL.z, vL.x);
  float ta = abs(mod(ang + 1.0472, 1.0472) - 0.5236) / 0.5236;
  float vein = smoothstep(0.90, 1.0, hash1(band * 3.3 + floor(ang * 2.3 + 6.0) * 7.1 + seed * 53.0));
  vec3 lit = c * (uAmb + uLit * key);
  lit += uPal[2] * fres * (0.30 + 0.16 * uTwilight);
  lit += uPal[3] * (core * (0.30 + 0.40 * min(glowK, 1.0) + 0.42 * hot) + vein * 0.24 * (min(glowK, 1.0) + hot));
  lit = min(lit, vec3(0.94, 1.0, 1.0));
  lit = mix(lit, vec3(0.90, 0.98, 1.0), 0.55 * (1.0 - smoothstep(0.05, 0.22, ta)) * (0.65 + 0.35 * min(glowK, 1.0)));
  /* 서리 알갱이 */
  float sp = step(0.985, hash1(floor(h * 26.0 + seed * 11.0) * 7.1 + floor(ang * 4.0) * 3.7)) * (0.5 + 0.5 * sin(uTime * 5.0 + seed * 90.0));
  lit += uPal[3] * sp * (0.30 + 0.40 * min(glowK, 1.0)) * (1.0 - 0.6 * uCalm);
  float a = alpha * clamp(mix(0.72, 0.94, fres) + core * 0.10 + (1.0 - smoothstep(0.05, 0.22, ta)) * 0.10, 0.0, 1.0) * (1.0 - min(1.0, 1.6 * warning));
  color = vec4(lit * a, a);
}
#endif
