/* 땅에 눕는 자국. 땅의 높이를 따라 굽는다. 갈래: 0 착탄(고리, 금, 그을음) */
#ifdef VERT
in vec2 position; in vec4 a0, a1; // 가운데·반지름 / 나이(초)·사는 시간·씨앗·세기
out vec2 vP; flat out vec4 vA;
void main() { vP = position; vA = a1; vec2 p = a0.xz + position * a0.w; float y = max(groundAt(p), a0.y - a0.w * 0.8) + 0.06; vec3 w = vec3(p.x, y, p.y); w += normalize(cameraPosition - w) * 0.14; gl_Position = a1.x >= 0.0 && a1.x < a1.y ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }
#else
in vec2 vP; flat in vec4 vA; uniform sampler2D uRunes; out vec4 color;
void main() {
  float r = length(vP); if (r > 1.0) discard; float t = vA.x, k = t / vA.y, a = vA.z * TAU, n = texture(uNoise, vP * 0.4 + vA.z).r; vec2 q = vec2(vP.x * cos(a) - vP.y * sin(a), vP.x * sin(a) + vP.y * cos(a)) * 1.15; vec4 o = vec4(0.0);
  o = over(o, vec3(0.05, 0.03, 0.02), smoothstep(0.62, 0.1, r + (n - 0.5) * 0.5) * 0.62 * (1.0 - smoothstep(0.6, 1.0, k))); // 그을음
  vec3 c = max(abs(q.x), abs(q.y)) < 1.0 ? texture(uRunes, vec2((floor(vA.z * 3.99) + q.x * 0.485 + 0.5) * 0.25, 0.25 + q.y * 0.243)).rgb : vec3(0.0); float open = smoothstep(0.0, 0.1, t * 9.0 - c.b), hot = exp(-3.2 * k);
  o = over(o, mix(uPal[0] * 1.4, uPal[1], hot), c.g * open * hot * 0.8 * uGlow); o = over(o, heat(clamp(hot * 1.05 - 0.1, 0.0, 1.0)), smoothstep(0.42, 0.6, c.r) * open * (1.0 - smoothstep(0.55, 1.0, k)));
  float R = 1.0 - exp(-t * 7.5), w = 0.16 * (1.0 - R) + 0.03, ring = smoothstep(w, 0.0, abs(r - R * 0.93)) * (1.0 - smoothstep(0.2, 0.55, k)); o = over(o, mix(uPal[1], uPal[2], 1.0 - R), ring * (0.6 + 0.5 * n));
  float g = exp(-r * 3.4) * exp(-t * 7.0); o = over(o, uPal[1], g * uGlow); color = o * vA.w;
}
#endif
