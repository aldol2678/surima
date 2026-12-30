/* 빛의 눈: 지팡이 끝, 포문의 섬광, 착탄, 응축된 구슬 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2; // 자리·크기 / 갈래·세기·도는 각·씨앗 / 짙기·열·납작함·앞으로 당기는 거리
out vec2 vP; flat out vec4 vA; flat out vec2 vB;
void main() {
  vec4 v = viewMatrix * vec4(a0.xyz, 1.0); v.xyz -= normalize(v.xyz) * min(a2.w, -v.z * 0.5); vP = position; vA = a1; vB = a2.xy; v.xy += position * a0.w * vec2(1.0, a2.z);
  gl_Position = a2.x > 0.002 && v.z < -0.2 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vP; flat in vec4 vA; flat in vec2 vB; out vec4 color;
void main() {
  float r = length(vP); if (r > 1.0) discard; float a = atan(vP.x, vP.y) + vA.z, e = vA.y; vec4 o = vec4(0.0); float edge = smoothstep(1.0, 0.7, r);
  if (vA.x < 0.5) { // 빛점: 가는 살 여섯과 둥근 번짐
    float ray = pow(abs(cos(a * 3.0)), 60.0) * smoothstep(0.95, 0.0, r) + pow(abs(cos(a * 3.0 + 1.5708)), 90.0) * smoothstep(0.55, 0.0, r) * 0.6, c = exp(-r * r * 90.0), h = exp(-r * 4.2) * edge;
    o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.75), h * 0.75 * uGlow * e); o = over(o, uPal[2], ray * 0.8 * e); o = over(o, heat(0.86 + vB.y), c * min(1.0, e * 1.6));
  } else if (vA.x < 1.5) { // 구슬: 끓는 겉과 흰 심. 둘레가 짙어 밝은 하늘에서도 둥글다
    float n = texture(uNoise, vec2(a * 0.159 * 2.0 + vA.w, r * 0.5 - uTime * 0.55)).r * 0.6 + texture(uNoise, vP * 0.7 + uTime * 0.13).g * 0.4, q = r + (n - 0.5) * 0.2, lick = smoothstep(0.86, 0.34, q + 0.12 * n);
    o = over(o, mix(uPal[0] * 1.3, uPal[1], 0.5), exp(-r * 2.6) * edge * 0.85 * uGlow); o = over(o, mix(uPal[0] * 1.4, uPal[1], n), lick * 0.9); o = over(o, uPal[2], smoothstep(0.46, 0.3, q)); o = over(o, heat(0.92 + vB.y), smoothstep(0.34, 0.2, q));
  } else if (vA.x < 2.5) { // 번지는 고리
    float n = texture(uNoise, vec2(a * 0.159 * 3.0, vA.w)).r, q = 0.86 - 0.1 * n, w = 0.035 + 0.05 * (1.0 - e), l = smoothstep(w, 0.0, abs(r - q)); o = over(o, uPal[1], smoothstep(0.3, 0.0, abs(r - q)) * 0.4 * uGlow * edge); o = over(o, heat(0.5 + 0.35 * e + vB.y), l);
  } else { // 포문의 섬광: 꽃잎처럼 갈라진 빛
    float p = 0.5 + 0.5 * cos(a * 6.0), q = 0.5 + 0.5 * cos(a * 12.0 + vA.w * 6.0), len = 0.34 + 0.6 * pow(p, 3.0) + 0.14 * q, l = smoothstep(len, len * 0.25, r); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.7), exp(-r * 3.0) * edge * 0.85 * uGlow * e); o = over(o, uPal[1], l * 0.9 * e); o = over(o, uPal[2], smoothstep(len * 0.7, len * 0.12, r) * e); o = over(o, heat(0.88 + vB.y), smoothstep(0.24, 0.1, r) * min(1.0, e * 1.5));
  }
  color = o * vB.x;
}
#endif
