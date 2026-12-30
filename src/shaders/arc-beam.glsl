/* 광선. 두 점을 잇는 원기둥을 카메라를 보는 판 하나로 그린다. 둥근 면의 각을 되짚어 결을 감으므로 가까이서도 납작해 보이지 않는다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 시작·반지름 / 끝·씨앗 / 머리·꼬리(0~1)·세기·갈래(0 가는 것, 1 굵은 것) / 번짐(반지름의 배)·짙기·열·풀어진 정도
out vec2 vX; out float vLen; flat out vec4 vA, vB; flat out float vS;
void main() {
  vec3 d = a1.xyz - a0.xyz; float L = length(d); d /= max(L, 0.001); float l0 = a2.y * L, l1 = a2.x * L, e = a0.w * a3.x, l = mix(l0 - e, l1 + e, position.y); vec3 c = a0.xyz + d * l, v = c - cameraPosition; vec3 s = cross(d, v); float q = length(s); s = q > 0.001 ? s / q : vec3(1.0, 0.0, 0.0);
  vX = vec2(position.x * a3.x, (l - l0) / a0.w); vLen = (l1 - l0) / a0.w; vA = a2; vB = a3; vS = a1.w;
  gl_Position = a3.y > 0.002 && l1 > l0 ? projectionMatrix * viewMatrix * vec4(c + s * position.x * e, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vX; in float vLen; flat in vec4 vA, vB; flat in float vS; out vec4 color;
void main() {
  float end = max(max(-vX.y, vX.y - vLen), 0.0), big = vA.w, l = vX.y, x = vX.x / (mix(1.0, clamp((vLen - l) / 9.0, 0.12, 1.0), step(vA.x, 0.999) * (1.0 - big)) * mix(1.0, clamp(l / 16.0, 0.1, 1.0), step(0.004, vA.y) * (1.0 - big))); // 뻗어 가는 머리는 창끝처럼, 떠나온 꼬리는 바늘처럼 뾰족하다
  float side = asin(clamp(x * 0.92, -1.0, 1.0)) / 3.1416, run = uTime * mix(5.5, 3.4, big), k = mix(0.045, 0.085, big); // 둥근 면의 각
  vec4 a = texture(uNoise, vec2(side * 0.5 + vS + l * k * 0.35, l * k - run * 0.32)), b = texture(uNoise, vec2(side * 1.3 - vS - l * k * 0.6, l * k * 2.3 - run * 0.7));
  float n = a.r * 0.6 + b.g * 0.4, r = length(vec2(x, end * 0.8)) + (n - 0.5) * mix(0.34, 0.16, big) * (1.0 + vB.w * 2.4), fray = 1.0 - smoothstep(0.0, 0.32, vB.w * 1.25 - n * 0.9);
  float body = smoothstep(1.04, mix(0.74, 0.30, big), r) * fray, core = smoothstep(mix(0.56, 0.72, big), mix(0.2, 0.10, big), r + (b.r - 0.5) * mix(0.14, 0.3, big)) * fray, halo = exp(-max(0.0, r - 0.55) * mix(1.25, 0.95, big)) * smoothstep(vB.x, vB.x * 0.45, length(vec2(x, end)));
  float streak = big * smoothstep(0.52, 0.8, texture(uNoise, vec2(side * 3.0 + vS, l * 0.018 - run * 0.10)).r) * smoothstep(1.0, 0.3, r); float coil = big * smoothstep(0.72, 0.98, sin(side * TAU + l * 1.35 - run * 2.6 + vS * 9.0) * 0.5 + 0.5) * smoothstep(0.25, 0.7, abs(x)); // 굵은 광선에는 감아 내려가는 줄이 보인다
  float e = vA.z; vec4 o = vec4(0.0); o = over(o, mix(uPal[0] * 1.35, uPal[1], 0.5 + 0.3 * halo) * (0.75 + 0.4 * e), halo * halo * (0.55 + 0.2 * e) * uGlow * (0.35 + 0.65 * fray));
  o = over(o, mix(uPal[0] * 1.25, uPal[1], smoothstep(1.0, 0.55, r) * (0.65 + 0.5 * n)), body * min(1.0, e * 1.2)); o = over(o, mix(uPal[1], uPal[2], 0.35 + 0.65 * n), smoothstep(0.86, 0.45, r) * fray * min(1.0, e)); o = over(o, uPal[2], coil * body * 0.7); o = over(o, heat(clamp(0.78 + 0.2 * n + vB.z, 0.0, 1.0)), core * min(1.0, e * 1.3));
  o.rgb += uPal[2] * streak * 0.22 * e * fray; color = o * vB.y;
}
#endif
