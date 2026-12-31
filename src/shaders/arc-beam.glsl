/* 빛의 기둥과 불꼬리. 단면이 네모난 빛이다. 카메라를 보는 판 하나에, 비틀린 네모기둥의 두 면과 세 모서리를 셈해 그린다. 면에는 네모 조각이 흘러내린다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 시작·반 너비 / 끝·씨앗 / 머리·꼬리(0~1)·세기·갈래(0 가는 것, 1 굵은 것, 1.25 굵되 천천히 흐르는 것(크게 보여 깜빡이지 않아야 한다), 2 불꼬리: 시작이 불덩이의 가운데, 끝이 꼬리의 끝) / 번짐(너비의 배)·짙기·비튼 각·풀어진 정도
out vec2 vX; out vec3 vW; out float vLen; flat out vec4 vA, vB; flat out float vS;
void main() {
  vec3 d = a1.xyz - a0.xyz; float L = length(d); d /= max(L, 0.001); float l0 = a2.y * L, l1 = a2.x * L, e = a0.w * a3.x, l = mix(l0 - e * 0.5, l1 + e * 0.5, position.y); vec3 c = a0.xyz + d * l, v = c - cameraPosition, s = cross(d, v); float q = length(s); s = q > 0.001 ? s / q : vec3(1.0, 0.0, 0.0);
  vX = vec2(position.x * a3.x, (l - l0) / a0.w); vLen = (l1 - l0) / a0.w; vA = a2; vB = a3; vS = a1.w; if (a2.w > 1.5) vB.y *= smoothstep(0.35, 0.75, q / max(length(v), 0.01)); vW = c + s * position.x * e; gl_Position = vB.y > 0.002 && l1 > l0 ? projectionMatrix * viewMatrix * vec4(vW, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vX; in vec3 vW; in float vLen; flat in vec4 vA, vB; flat in float vS; out vec4 color;
void main() {
  if (vA.w > 1.5) { // 불꼬리: 네모 칸의 불길이 머리를 감싸고 뒤로 흘러 찢어진다. 너비 1이 불덩이의 반지름이다
    vec2 g = vec2(vX.x, vX.y), c = (floor(g * 5.0) + 0.5) / 5.0; float u = clamp(c.y / max(vLen, 0.1), 0.0, 1.0), wide = mix(1.18, 0.30, pow(u, 0.8)), n = texture(uNoise, vec2(c.x * 0.11 + vS, c.y * 0.05 - uTime * 0.95)).r * 0.62 + texture(uNoise, vec2(c.x * 0.31 - vS, c.y * 0.13 - uTime * 1.9)).g * 0.38;
    float side = c.y < 0.0 ? length(c) / 1.18 : abs(c.x) / wide, e = (1.12 - 0.95 * u) - 0.62 * side * side + (n - 0.5) * (0.7 + 1.5 * u), on = smoothstep(0.10, 0.24, e) * step(side, 1.3); vec4 o = vec4(0.0); float soft = c.y < 0.0 ? length(g) : length(vec2(g.x, 0.0)) / mix(1.0, 0.7, u);
    o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.6), exp(-soft * 1.25) * (1.0 - u) * 0.75 * uGlow * smoothstep(vB.x, vB.x * 0.5, max(abs(g.x), -g.y))); o = over(o, heat(clamp(e * 0.92, 0.0, 0.92)), on * min(1.0, vA.z)); color = o * (vB.y * (1.0 - 0.8 * seeWarn(vW))); return;
  }
  float big = min(vA.w, 1.0), slow = step(1.1, vA.w), th = mod(vB.z + 0.7854, 1.5708) - 0.7854, x0 = sin(th), x1 = cos(th), x = vX.x, l = vX.y, right = step(x0, x), wide = right > 0.5 ? x1 - x0 : x0 + x1, f = right > 0.5 ? (x - x0) / max(wide, 0.001) : (x + x1) / max(wide, 0.001), px = fwidth(x) * 1.2; // 앞 모서리 x0, 바깥 모서리 ±x1
  float n = mix(2.0, 5.0, big), cell = mix(1.1, 0.44, big), col = floor(clamp(f, 0.0, 0.999) * n) + right * 17.0, run = uTime * mix(mix(9.0, 15.0, big), 3.0, slow), h0 = hash1(col * 3.1 + vS * 50.0), row = floor(l / cell + run * (0.7 + 0.6 * h0)), h = hash2(vec2(col + vS * 37.0, row));
  float ends = step(0.0, l - h0 * mix(2.4, 0.0, big) * step(0.004, vA.y)) * step(l, vLen - h0 * mix(2.2, 3.0, big) * step(vA.x, 0.999)), inside = (1.0 - smoothstep(x1 - px, x1 + px * 0.2, abs(x))) * ends * step(vB.w * 1.12 - 0.06, hash2(vec2(col * 1.7 + vS, floor(l / cell)))); // 머리와 꼬리는 칸마다 길이가 달라 계단처럼 끝난다
  float tone = 0.62 + 0.38 * (right > 0.5 ? cos(th + 0.7854) : cos(th - 0.7854)), rim = max(smoothstep(0.10 + px, 0.03, x1 - abs(x)), smoothstep(0.07 + px, 0.015, abs(x - x0))), over_ = max(0.0, abs(x) - x1), past = max(max(-l, l - vLen), 0.0), glow = exp(-(over_ + past) * mix(2.3, 1.5, big)) * smoothstep(vB.x, vB.x * 0.35, abs(x) + past);
  float e = vA.z; vec4 o = vec4(0.0); o = over(o, mix(uPal[0] * 1.35, uPal[1], 0.35 + 0.5 * glow), glow * glow * 0.62 * uGlow * min(1.0, e) * (1.0 - 0.7 * vB.w));
  vec3 body = heat(clamp(mix(0.50, 0.80, big) * tone + (h - 0.35) * mix(mix(0.42, 0.26, big), 0.14, slow) + 0.12, 0.0, 1.0)); body = mix(body, uPal[3], rim * 0.75); body = mix(body, uPal[3], big * smoothstep(0.75, 0.0, abs(x)) * 0.55 * (1.0 - vB.w)); o = over(o, body, inside * min(1.0, e * 1.3) * mix(0.96, 0.98, big));
  color = o * (vB.y * (1.0 - 0.7 * seeWarn(vW)));
}
#endif
