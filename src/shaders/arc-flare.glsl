/* 빛의 눈: 네모 칸으로 그린 반짝임. 지팡이 끝의 초승달, 달의 속불, 착탄, 마지막에 남는 그믐달, 폭심에 고이는 잉걸빛, 줄기가 꽂히는 순간 튀는 초승달 파편, 떨어지는 유성을 감싼 불길, 유성이 터지는 섬광 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2; // 자리·크기 / 갈래·세기·도는 각·씨앗 / 짙기·열·납작함·앞으로 당기는 거리
uniform vec3 uAt, uFace; out vec2 vP; out vec3 vW; flat out vec4 vA; flat out vec2 vB; flat out float vN;
void main() {
  vec4 v = viewMatrix * vec4(a0.xyz, 1.0); v.xyz -= normalize(v.xyz) * min(a2.w, -v.z * 0.5); vP = position; vA = a1; vB = a2.xy; vec2 p = position;
  if (a1.x > 5.5 && a1.x < 6.5) { vec4 o = viewMatrix * vec4(a0.xyz - uFace * a0.w, 1.0); vec2 d = o.xy / max(-o.z, 0.1) - v.xy / max(-v.z, 0.1); float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0, 1.0); p = d * p.x + vec2(-d.y, d.x) * p.y; vA.z = clamp(l * -v.z / a0.w * 1.6, 0.25, 1.0); } // 불길은 떨어져 온 쪽으로 눕는다. vA.z: 그 길이 화면에서 얼마나 길게 보이는지
  else if (a1.x > 4.5 && a1.x < 5.5) { vec4 o = viewMatrix * vec4(uAt, 1.0); vec2 d = normalize(v.xy / max(-v.z, 0.1) - o.xy / max(-o.z, 0.1) + 1e-5); p = d * p.x + vec2(-d.y, d.x) * p.y; } // 파편은 어느 시점에서 봐도 표적에서 바깥으로 등을 돌린다
  v.xy += p * a0.w * vec2(1.0, a2.z); vW = worldOf(v.xyz);
  vN = a1.x > 5.5 ? 2.0 * floor(clamp(a0.w * 1.7, 13.0, 30.0)) + 1.0 : a1.x > 1.5 && a1.x < 2.5 ? 2.0 * floor(clamp(a0.w * 2.6, 11.0, 24.0)) + 1.0 : 23.0; // 착탄은 커져도 칸이 굵어지지 않게 잘게 나눈다
  gl_Position = a2.x > 0.002 && v.z < -0.2 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vP; in vec3 vW; flat in vec4 vA; flat in vec2 vB; flat in float vN; out vec4 color;
void main() {
  float N = vN, e = vA.y, soft = length(vP); vec2 c = floor(vP * N * 0.5 + 0.5), q = abs(c); float r = length(c), m = max(q.x, q.y), s = q.x + q.y; vec4 o = vec4(0.0); // 가운데 칸이 (0,0)인 네모 칸
  float bloom = exp(-soft * 3.6) * smoothstep(1.0, 0.65, soft);
  if (vA.x < 0.5) { // 네모별: 십자로 뻗고 가운데가 두텁다
    float arm = min(q.x, q.y) < 0.5 ? step(m, floor(9.0 * e) + 1.0) : 0.0, mid = step(s, floor(1.0 + 2.4 * e)); o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.7), bloom * 0.8 * uGlow * e); o = over(o, uPal[2], arm * (1.0 - m / 13.0)); o = over(o, heat(0.86 + vB.y), mid);
  } else if (vA.x < 1.5) { // 속불: 벌어진 돌 틈으로 새어 나오는 빛
    float f = hash2(c + floor(uTime * 14.0) * 0.37); o = over(o, mix(uPal[0] * 1.3, uPal[1], 0.6), bloom * 0.9 * uGlow * e); o = over(o, heat(0.6 + 0.35 * f), step(r, 5.6 + 1.8 * f) * e); o = over(o, uPal[3], step(r, 3.6 + f) * e);
  } else if (vA.x < 2.5) { // 착탄: 마름모로 터지고 네 귀로 조각이 튄다
    float R = (2.0 + 8.5 * (1.0 - e)) * N / 23.0, h = hash2(c + vA.w * 91.0), star = step(s, R * (0.55 + 0.6 * h)) + step(min(q.x, q.y), N * 0.026) * step(m, R * 1.25), chip = step(0.80, h) * step(abs(s - R * 1.15), 2.0); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.7), bloom * 0.95 * uGlow * e); o = over(o, uPal[1], chip * min(1.0, e * 1.6)); o = over(o, uPal[2], min(star, 1.0) * min(1.0, e * 1.8)); o = over(o, heat(0.9 + vB.y), step(s, R * 0.5) * min(1.0, e * 2.0));
  } else if (vA.x > 6.5) { // 유성이 터지는 섬광: 들쭉날쭉한 빛줄기가 네모 칸으로 뻗는다. e: 1에서 0으로
    float R = N * 0.5, a = atan(c.y, c.x) / 6.28318, k = floor(a * 34.0), ray = 0.42 + 0.58 * pow(hash1(k + vA.w * 13.0 + 40.0), 1.6), grow = 1.0 - 0.62 * e * e, u = r / (R * grow), h = hash2(c + vA.w * 91.0), on = step(u + 0.10 * h, ray) * step(u, 1.0), core = step(u + 0.05 * h, 0.40 * e + 0.12);
    o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.75), exp(-soft * 2.4) * smoothstep(1.0, 0.55, soft) * 0.95 * uGlow * e); o = over(o, heat(clamp(0.98 - 0.75 * u / ray + 0.25 * e - 0.15 * h, 0.0, 1.0)), on * smoothstep(0.02, 0.35, e) * step(h, 0.25 + 1.1 * e)); o = over(o, uPal[3], core * min(1.0, e * 1.6));
  } else if (vA.x > 5.5) { // 불길: 머리를 감싸고 온 쪽으로 흘러 찢어지는 네모 칸의 불. 반지름 0.42가 불덩이의 가장자리다
    vec2 u = c / (N * 0.5); float back = max(u.x, 0.0) * vA.z, d = length(vec2(u.x < 0.0 ? u.x : u.x * mix(1.0, 0.46, vA.z), u.y)), ang = atan(u.y, abs(u.x) + 0.05), n = texture(uNoise, vec2(ang * 0.34 + vA.w, d * 0.40 - uTime * 0.9)).r * 0.6 + texture(uNoise, vec2(ang * 0.9 - vA.w, d * 0.8 - uTime * 1.7)).g * 0.4;
    float q = 1.0 - (d - 0.34) / 0.30 + (n - 0.5) * (2.6 + 2.0 * back), lick = smoothstep(0.16, 0.30, q) * step(max(abs(u.x), abs(u.y)), 0.99); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.55), exp(-max(0.0, soft - 0.30) * 3.4) * smoothstep(1.0, 0.6, soft) * 0.80 * uGlow * e); o = over(o, heat(clamp(0.10 + 0.52 * q - 0.35 * back, 0.0, 0.90)), lick * e);
  } else if (vA.x > 4.5) { // 초승달 파편: 바깥(+x)으로 등이 볼록한 칸들. 끝이 깨져 있고, 지나온 쪽으로 짧은 결이 끌린다
    float h = hash2(c + vA.w * 53.0), moon = step(r, 9.6) * step(8.4, length(c + vec2(3.6, 0.0))) * step(h, 1.36 - 0.07 * q.y), tail = step(c.x, 4.0) * step(q.y, 0.45 * (c.x + 11.0)) * step(0.72, hash2(vec2(c.y, vA.w * 17.0))) * (c.x + 11.0) / 15.0;
    o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.8), bloom * 0.45 * uGlow * e); o = over(o, uPal[2], tail * 0.8 * e); o = over(o, heat(clamp(0.62 + vB.y - 0.03 * max(0.0, 6.0 - c.x) * (1.0 - e), 0.0, 1.0)), moon);
  } else if (vA.x > 3.5) { // 잉걸빛: 땅에 낮게 깔려 천천히 식는 빛. 달무리처럼 네모 계단으로 옅어진다
    vec2 u = floor(vP * 26.0) + 0.5; float h = hash2(u + vA.w * 37.0), g = floor(clamp(1.0 - length(u) / 26.0 + (h - 0.5) * 0.10, 0.0, 1.0) * 7.0) / 7.0; o = over(o, mix(uPal[0] * 1.5, uPal[1], g), g * g * 0.85 * e * uGlow);
  } else { // 초승달 (vA.z: 0이면 왼쪽이 찬 것, 1이면 오른쪽)
    float g = vA.z > 0.5 ? -1.0 : 1.0; vec2 u = vec2(c.x * g, c.y); float in1 = step(length(u), 6.6) * step(5.6, length(u - vec2(3.0, 1.0))); o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.6), bloom * 0.75 * uGlow * e); o = over(o, heat(0.66 + vB.y + 0.16 * hash2(c)), in1);
  }
  color = o * (vB.x * (1.0 - 0.8 * seeWarn(vW)));
}
#endif
