/* 구멍. 카메라를 보는 판 하나에 검은 공과, 그 둘레에 휘어진 빛의 고리를 네모 칸으로 그린다. 무거운 것 곁에서 빛이 휘는 셈을 그대로 풀어, 고리의 뒤쪽이 구멍 위아래로 말려 올라와 보인다
   빛이 휘는 길: u(ψ) = sin ψ / b + M / b² · (1 - cos ψ)² (b 빗겨 간 거리, ψ 구멍에서 본 각, u 거리의 역수). 이 길이 고리의 판을 지나는 두 곳에서 고리의 빛을 읽는다. 한 걸음씩 따라가지 않으므로 싸다
   구멍은 닫히면(uHole.w = 0) 사라지고, 그다음은 터지는 빛이다. uTilt: 고리의 판이 바라보는 쪽 */
#ifdef VERT
in vec2 position; out vec2 vP; out vec3 vW; flat out vec4 vE; flat out vec3 vC, vX, vY; // vE: 판의 반지름(m), 구멍의 반지름(m), 칸(m), 카메라까지의 거리
void main() {
  vec3 c = cameraPosition - uHole.xyz; float l = length(c), late = step(uNight.y, uT), S = mix(max(7.5 * uHole.w, 3.4 * uNight.x / 14.0), 1.25 * uNight.x, late); c /= l; vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), c)), Y = cross(c, X); S = min(S, 0.9 * l);
  /* 터지는 빛은 솟는 흙덩이보다 앞에 둔다. 보이는 크기는 같다. 흰빛 앞을 돌이 지나가면 돌마다 한 번씩 번쩍인다. 돌은 빛이 사그라들며 그 속에서 드러난다 */
  vP = position * S; vE = vec4(S, uHole.w, max(mix(0.085 * max(uHole.w, 0.5), 0.30 * uNight.x / 14.0, late), l * 0.0036), l); vC = c; vX = X; vY = Y; vW = uHole.xyz + X * vP.x + Y * vP.y; vec4 v = viewMatrix * vec4(vW, 1.0); v.xyz *= 1.0 - min((0.8 + 5.0 * late) / l, mix(0.2, 0.5, late)); gl_Position = projectionMatrix * v;
}
#else
in vec2 vP; in vec3 vW; flat in vec4 vE; flat in vec3 vC, vX, vY; uniform vec3 uTilt; out vec4 color;
/* 고리의 빛. h: 구멍에서 본 자리(구멍의 반지름이 1) */
vec4 ring(vec3 h, float r) {
  float in0 = 1.16, rad = (r - in0) / (uPress.z - in0); if (rad < 0.0 || rad > 1.0) return vec4(0.0); vec3 D = normalize(cross(uTilt, vec3(0.31, 0.0, 0.95))), F = cross(uTilt, D); float a = atan(dot(h, F), dot(h, D)) / TAU, turn = uTime * 1.1 + uNight.w * 0.35;
  float lap = floor(rad * 9.0), n = 14.0 + 5.0 * lap, cell = floor((a + 0.5) * n + turn * n * 0.34 / pow(max(r, 1.0), 1.5) + hash1(lap) * n), q = hash2(vec2(mod(cell, n), lap)), arm = 0.5 + 0.5 * cos((a * TAU + SPIN * 3.4 * log(r) + turn * 1.6) * 2.0); // 고리도 땅과 같은 쪽으로 감긴다
  float push = dot(normalize(cross(uTilt, h)), vC), beam = 1.0 + 0.55 * push / sqrt(max(r, 1.0)), e = pow(1.0 - rad, 0.8) * (0.42 + 0.34 * q + 0.42 * arm) * beam * beam * uPress.y; // 다가오는 쪽이 밝다
  float body = smoothstep(0.0, 0.05, rad) * smoothstep(1.0, 0.55, rad) * step(rad * 0.75, 0.35 + q); return vec4(heat(clamp(0.10 + e * 0.95, 0.0, 1.0)), clamp(body * (0.35 + e), 0.0, 1.0));
}
void main() {
  vec4 o = vec4(0.0); vec2 p = (floor(vP / vE.z) + 0.5) * vE.z; float m = length(vP), edge = smoothstep(vE.x, vE.x * 0.75, m);
  if (uT < uNight.y) {
    if (vE.y < 0.01) discard; vec2 g = p / vE.y; float b = max(length(g), 0.02), M = 0.19245; vec3 e = normalize(vX * g.x + vY * g.y); float nc = dot(uTilt, vC), ne = dot(uTilt, e), psi = atan(-nc, ne); if (psi < 0.0) psi += 3.14159265;
    float cp = cos(psi), sp = sin(psi), u1 = sp / b + M / (b * b) * (1.0 - cp) * (1.0 - cp), u2 = -sp / b + M / (b * b) * (1.0 + cp) * (1.0 + cp), dark = smoothstep(1.03, 0.97, b), far = max(b - 1.0, 0.0);
    o = over(o, vec3(0.0), 0.72 * exp(-far * 0.75) * edge); o = over(o, mix(uPal[0] * 1.1, uPal[1], exp(-far * 0.8)), exp(-far * 0.62) * 0.50 * uGlow * min(1.0, uPress.y) * edge); o = over(o, vec3(0.0), dark);
    if (u2 > 0.02 && b > 0.95) { float r = 1.0 / u2; vec4 q = ring((-cp * vC - sp * e) * r, r); o = over(o, q.rgb, q.a * 0.9); } // 뒤로 한 바퀴 더 휘어 온 빛
    float thin = smoothstep(0.13, 0.03, abs(b - 1.07)); o = over(o, heat(clamp(0.62 + 0.30 * uPress.y, 0.0, 1.0)), thin * min(1.0, 0.45 + 0.6 * uPress.y)); // 구멍을 스치는 빛
    if (u1 > 0.02 && (b > 0.97 || psi < 1.65)) { float r = 1.0 / u1; vec4 q = ring((cp * vC + sp * e) * r, r); o = over(o, q.rgb, q.a); }
    if (uNight.z > 0.0) { float bar = exp(-abs(g.y) * 13.0) * exp(-abs(g.x) * mix(0.9, 0.26, uNight.z)); o = over(o, mix(uPal[2], uPal[3], bar), step(0.06, bar) * min(1.0, bar * 2.6) * uNight.z * min(1.0, 1.1 * uPress.y) * edge); } // 압축: 고리의 빛이 옆으로 가늘게 샌다
  } else if (uPress.w > 0.0) { // 터지는 빛: 네모 칸의 빛살이 한 번에 뻗었다가 가운데부터 꺼진다. 눕지 않고 구멍이 있던 자리에 뜬다
    float k = uPress.w, u = length(p) / vE.x, a = atan(p.y, p.x) / TAU, h = hash2(floor(vP / vE.z)), x = (a + 0.5) * 64.0, ray = 0.30 + 0.70 * pow(hash1(floor(x) + 3.0), 2.0), grow = 1.0 - 0.72 * k * k, v = u / grow, on = step(v + 0.07 * h, ray) * step(h, 0.30 + 1.2 * k) * step(abs(fract(x) - 0.5), 0.52 - 0.34 * smoothstep(0.2, 1.0, v / ray)); // 끝으로 갈수록 가늘다
    o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.7), exp(-u * 3.4) * 0.95 * k * uGlow * edge); o = over(o, heat(clamp(1.05 - 0.85 * v / ray - 0.10 * h, 0.0, 1.0)), on * smoothstep(0.03, 0.35, k)); o = over(o, uPal[3], step(u + 0.03 * h, 0.17 * k + 0.05) * min(1.0, k * 1.8));
  }
  color = o * (1.0 - 0.75 * seeWarn(vW)); if (color.a < 0.003) discard;
}
#endif
