/* 빛줄기: 길을 따라 늘어난 띠. 시작할 때 한 번만 올려 보내고, 머리와 꼬리의 자리는 시각에서 셈한다
   갈래: 0 땅에서 구멍으로 감겨 든다(적이 끌려가는 길과 같다) 1 구멍 둘레를 돈다(압축) 2 터질 때 구멍에서 뻗어 나와 떨어진다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2; // 떠나는 자리·때 / 갈래·걸리는 시간·반 너비·씨앗 / 0: 땅에서 뜬 높이, 1: 도는 반지름(구멍의 배)·기울기·앞선 각, 2: 속도, w: 꼬리의 길이(초, 1은 라디안)
out vec2 vX; out vec3 vW; flat out vec2 vA;
vec3 path(float t) {
  if (a1.x < 0.5) return sink(a0.xyz, a2.x, clamp(t / a1.y, 0.0, 1.0));
  if (a1.x < 1.5) { float w = a2.z + t, c = cos(a1.w * TAU), s = sin(a1.w * TAU), r = a2.x * max(uHole.w, 0.3) * uPress.x; vec3 q = vec3(sin(w), 0.0, cos(w)) * r; q.y = (q.x * c + q.z * s) * a2.y; return uHole.xyz + q; }
  float D = 1.7, q = max(t, 0.0); vec3 p = uHole.xyz + a2.xyz * (1.0 - exp(-D * q)) / D - vec3(0.0, 6.0 * q * q, 0.0); p.y = max(p.y, groundAt(p.xz) + 0.1); return p;
}
void main() {
  float t = uT - a0.w, s = position.x, life = a1.y, on = 1.0, q; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (t <= 0.0 || t >= life + (a1.x < 0.5 ? a2.w : 0.0)) return;
  if (a1.x < 0.5) { q = max(t - a2.w * (1.0 - s), 0.0); if (q > life) q = life; on = smoothstep(0.0, 0.18, t); }
  else if (a1.x < 1.5) { q = uNight.w * (1.0 + 0.5 * a1.w) - a2.w * (1.0 - s); on = smoothstep(0.0, 0.6, t) * smoothstep(life, life - 0.05, t); }
  else { q = max(t - a2.w * (1.0 - s), 0.0); on = pow(1.0 - t / life, 1.3); }
  vec3 p = path(q), e = path(q + 0.012) - path(q - 0.012), v = cameraPosition - p, side = cross(e, v); float far = length(v), l = length(side); if (l < 1e-6) return; float w = max(a1.z * mix(0.25, 1.0, s) * (a1.x < 0.5 ? mix(1.0, 0.45, q / life) : 1.0), far * 0.0011 / projectionMatrix[1][1] * 2.0);
  vW = p + side / l * w * (position.y * 2.0 - 1.0); vX = vec2(s, position.y * 2.0 - 1.0); vA = vec2(on * smoothstep(1.5, 5.0, far) * (a1.x < 1.5 ? mix(0.35, 1.0, smoothstep(0.60, 0.80, length(cameraPosition.xz - uHole.xz) / uNight.x)) : 1.0), a1.w); // 한가운데까지 들어선 렌즈는 빛줄기가 쉴 새 없이 스친다
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
#else
in vec2 vX; in vec3 vW; flat in vec2 vA; out vec4 color;
void main() {
  float s = vX.x, soft = 1.0 - abs(vX.y), cell = floor(s * 26.0), h = hash2(vec2(cell, vA.y * 91.0)), core = smoothstep(0.35, 0.62, soft), e = pow(s, 1.5), a = vA.x * (0.10 + 0.90 * e) * step(0.12, h + s); vec4 o = vec4(0.0); // 꼬리는 네모 토막으로 끊어져 흩어진다
  o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.4 + 0.5 * e), soft * soft * 0.5 * uGlow); o = over(o, heat(clamp(0.22 + 0.80 * e, 0.0, 1.0)), core); color = o * a * (1.0 - 0.85 * seeWarn(vW));
}
#endif
