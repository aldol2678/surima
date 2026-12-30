/* 나선 띠. 휘어진 길을 감으며 나아가는 빛의 꼬리. 머리는 또렷하고 꼬리는 결을 따라 풀어진다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3, a4; // 시작·처음 반지름 / 끝·마지막 반지름 / 감는 수·첫 각·너비·씨앗 / 머리·꼬리·짙기·열 / 가운데가 휘는 만큼(m)·배부름
out vec2 vU; flat out vec4 vA; flat out float vS; out float vF;
vec3 path(float u) {
  vec3 A = a0.xyz, B = a1.xyz, M = (A + B) * 0.5 + a4.xyz, c = mix(mix(A, M, u), mix(M, B, u), u), d = normalize(mix(M - A, B - M, u) + 0.0001), e = normalize(abs(d.y) > 0.92 ? cross(d, vec3(1.0, 0.0, 0.0)) : cross(d, vec3(0.0, 1.0, 0.0))), f = cross(d, e);
  float a = a2.y + a2.x * TAU * u, r = mix(a0.w, a1.w, u) + a4.w * sin(3.1416 * u); return c + (e * cos(a) + f * sin(a)) * r;
}
void main() {
  float s = position.y, u = mix(a3.y, a3.x, s); vec3 p = path(u), q = path(u + 0.004) - path(u - 0.004), v = p - cameraPosition, side = normalize(cross(q, v) + 0.00001); float w = a2.z * pow(s, 0.55) * (1.0 - pow(s, 14.0)) * (1.0 + 0.02 * length(v));
  vU = vec2(position.x, s); vA = a3; vS = a2.w; vF = u; gl_Position = a3.z > 0.002 && a3.x > a3.y ? projectionMatrix * viewMatrix * vec4(p + side * position.x * w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vU; flat in vec4 vA; flat in float vS; in float vF; out vec4 color;
void main() {
  float x = abs(vU.x), s = vU.y, n = texture(uNoise, vec2(vF * 1.7 + vS, vU.x * 0.16 + vS * 3.0)).r * 0.65 + texture(uNoise, vec2(vF * 5.0 - uTime * 0.4, vU.x * 0.3 + vS)).g * 0.35, fray = smoothstep(0.62 - s * 0.95, 0.86 - s * 0.95, n);
  float core = smoothstep(0.34, 0.08, x) * smoothstep(0.1, 0.7, s), body = smoothstep(0.8, 0.2, x), halo = (1.0 - x) * (1.0 - x);
  vec4 o = vec4(0.0); o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.4 + 0.5 * s), halo * 0.55 * uGlow * s); o = over(o, heat(0.25 + 0.4 * s + vA.w), body * fray * (0.25 + 0.6 * s)); o = over(o, heat(clamp(0.6 + 0.35 * s + vA.w, 0.0, 1.0)), core * fray);
  color = o * vA.z * smoothstep(0.0, 0.12, s);
}
#endif
