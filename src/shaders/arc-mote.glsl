/* 입자. 모두 네모 조각이다. 태어난 때와 처음 속도만 알고, 자리는 시각에서 바로 셈한다. 그래서 매 프레임 올려 보내는 것이 없고 멈추거나 되감아도 같다
   갈래: 0 불티 1 도는 금 조각 2 흙먼지 3 밤하늘의 네모별 4 네모 길로 빨려 드는 빛 5 풀 위에 내려앉은 빛 조각 6 끝난 자리에서 늦게 피어오르는 불티 7 블리자드 눈송이(축을 감으며 앞으로) 8 언 바닥에 걸리는 반짝임 */
#ifndef HAZE_NEAR
#define HAZE_NEAR 3.0 // 흙먼지와 안개는 눈에서 이만큼 안으로 들면 작아진다. 화면을 여러 겹 덮지 않게
#endif
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 처음 자리·태어난 때 / 속도(4는 모이는 자리, 5는 날아온 쪽)·사는 시간 / 크기·갈래·중력·씨앗 / 저항·맴돎·열·짙기
uniform vec3 uAxisO, uAxisD, uAxisX, uAxisY; uniform vec4 uFunnel; out vec2 vP; out vec3 vW; out vec4 vC; flat out vec2 vK; // vC: 나이(0~1), 열, 짙기, 반짝임
void main() {
  float t = uT - a0.w, k = t / a1.w, s = a2.w; vP = position; vK = vec2(a2.y, s); vC = vec4(k, a3.z, a3.w, 0.0); if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p, v; float drag = max(a3.x, 0.01), q = (1.0 - exp(-drag * t)) / drag; float w01 = 0.0;
  if (a2.y > 7.5) { p = a0.xyz; v = vec3(0.0); }
  else if (a2.y > 6.5) { // 눈송이: 지팡이 끝의 축을 감으며 소용돌이 상승해 앞으로 날아간다
    float sp = mix(7.0, 18.0, fract(s * 7.3)), dr = mix(0.50, 0.95, fract(s * 3.1)), sd = sp * (1.0 - exp(-dr * t)) / dr; w01 = clamp(sd / max(uFunnel.x, 0.01), 0.0, 1.5);
    float rad = mix(0.05, 0.30, fract(s * 5.7)) + (uFunnel.z * 0.40 + 0.4) * pow(min(w01, 1.0), 0.9) + (fract(s * 11.3) - 0.5) * 0.7 * w01;
    float ang = s * 53.0 + t * (2.4 + 3.6 * fract(s * 13.7)) * (fract(s *17.1) < 0.5 ? 1.0 : -0.6);
    vec3 c = uAxisO + uAxisD * sd + uAxisY * (uFunnel.w * w01 * w01) + uAxisX * (0.16 * sin(w01 * 2.8 - uTime * 1.6) * w01);
    p = c + (uAxisX * cos(ang) + uAxisY * sin(ang)) * rad; v = vec3(0.0);
  }
  else if (a2.y > 5.5) { p = a0.xyz + a1.xyz * t; p.xz += vec2(sin(s * 40.0 + t * 2.3), cos(s * 71.0 + t * 1.9)) * 0.3 * a3.y * min(t, 1.0); p.y = max(p.y, groundAt(p.xz) + 0.12); v = vec3(0.0); }
  else if (a2.y > 4.5) { float f = min(t / 0.55, 1.0), e = (1.0 - f) * (1.0 - f), sway = sin(uTime * (1.3 + s) + s * 50.0 + dot(a0.xz, vec2(0.35, 0.21))) * 0.05 * f; p = a0.xyz + a1.xyz * vec3(e, 4.0 * f * (1.0 - f) * 0.5, e); p.xz += vec2(sway, sway * 0.6); v = vec3(0.0); } // 떠올랐다가 풀 끝에 앉아 풀과 함께 흔들린다
  else if (a2.y > 3.5) { float e = 1.0 - k * k * (1.6 - 0.6 * k); vec3 d = a0.xyz - a1.xyz; float l = length(d.xz); vec2 r = square(atan(d.z, d.x) + a3.y * (1.0 - e)) * l; p = a1.xyz + vec3(r.x, d.y, r.y) * e; v = vec3(0.0); }
  else { p = a0.xyz + a1.xyz * q + vec3(0.0, 0.5 * a2.z * t * t, 0.0); v = a1.xyz * exp(-drag * t) + vec3(0.0, a2.z * t, 0.0); if (a3.y != 0.0 && a2.y < 2.5) p.xz += vec2(sin(s * 40.0 + a3.y * t * 3.1), cos(s * 71.0 + a3.y * t * 2.6)) * 0.35 * a3.y * min(t, 1.0); if (a2.y < 2.5) { float low = groundAt(p.xz) + (a2.y > 1.5 ? a2.x * 0.35 : a2.x); p.y = max(p.y, low); } }
  vec3 view = p - cameraPosition; float far = length(view), size = a2.x * (a2.y > 2.5 && a2.y < 3.5 ? 1.0 : smoothstep(0.8, a2.y > 1.5 && a2.y < 2.5 ? HAZE_NEAR : 3.0, far)), a = 0.0; vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (a2.y > 7.5) { float beat = sin(uTime * (0.9 + 2.3 * fract(s * 7.7)) + s * 61.0); vC.w = pow(max(0.0, beat), 7.0); size = clamp(size, far * 0.009 / projectionMatrix[1][1], far * 0.034 / projectionMatrix[1][1]) * (0.45 + 0.75 * vC.w); vC.z *= 0.16 + 0.84 * vC.w; } // 빛이 걸리는 잠깐만 커지고 밝다
  else if (a2.y > 6.5) { size *= (0.50 + 0.60 * min(w01, 1.0)) * (1.0 - 0.5 * k * k); size = max(size, far * 0.0038 / projectionMatrix[1][1]); vC.w = 0.5 + 0.5 * sin(uTime * (5.0 + 5.0 * s) + s * 61.0); }
  else if (a2.y > 5.5) { a = s * TAU + t * (s < 0.5 ? 1.1 : -1.1); size = max(size, far * 0.036 / projectionMatrix[1][1]) * smoothstep(0.0, 0.15, k) * (1.0 - 0.35 * k); vC.w = 0.5 + 0.5 * sin(uTime * (6.0 + 5.0 * s) + s * 40.0); }
  else if (a2.y > 4.5) { float rest = clamp((t - 0.55) / max(a1.w - 0.55, 0.01), 0.0, 1.0), last = smoothstep(0.80, 0.90, k) * (1.0 - smoothstep(0.90, 1.0, k)); a = (1.0 - min(t / 0.55, 1.0)) * 6.0; size = max(size, far * 0.024 / projectionMatrix[1][1]); /* 멀거나 화각이 넓어도 점으로 뭉개지지 않는다 */ size *= (1.0 - 0.35 * rest) * (1.0 + 0.7 * last) * (1.0 - smoothstep(0.94, 1.0, k)); vC.y = a3.z * (1.0 - 0.45 * rest) + 0.5 * last; vC.w = 0.5 + 0.5 * sin(uTime * (3.0 + 3.0 * s) + s * 40.0); }
  else if (a2.y < 0.5 || a2.y > 3.5) { a = s * TAU + t * (s - 0.5) * 7.0; size *= 1.0 - 0.75 * k * k; vC.w = step(0.5, fract(uTime * (3.0 + 4.0 * s) + s * 9.0)); }
  else if (a2.y < 1.5) { a = s * TAU + t * (3.0 + 6.0 * s) * (s < 0.5 ? 1.0 : -1.0); size *= 1.0 - k * k * k; vC.w = 0.5 + 0.5 * sin(t * 11.0 + s * 40.0); }
  else if (a2.y < 2.5) { a = s * TAU + t * (s - 0.5); size *= 0.55 + 1.5 * (1.0 - exp(-3.0 * k)); }
  else vC.w = 0.5 + 0.5 * sin(uTime * (1.4 + 2.6 * s) + s * 60.0);
  if (a2.y < 1.5 || a2.y > 2.5) vC.z *= 1.0 - min(1.0, 1.6 * seeWarn(p)); // 적의 예고를 가리는 자리에서는 옅다. 작은 조각은 가운데 한 점만 묻고, 큰 먼지는 칸마다 묻는다
  vec3 X = (R * cos(a) + U * sin(a)) * size, Y = (-R * sin(a) + U * cos(a)) * size; vW = p + X * position.x + Y * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
#else
in vec2 vP; in vec3 vW; in vec4 vC; flat in vec2 vK; uniform vec3 uDust; out vec4 color;
void main() {
  float r = length(vP), k = vC.x, in1 = smoothstep(0.0, 0.08, k), fade = in1 * (1.0 - smoothstep(0.6, 1.0, k)); vec4 o = vec4(0.0); vec2 q = abs(vP); float m = max(q.x, q.y);
  if (vK.x > 7.5) { fade = in1 * (1.0 - smoothstep(0.85, 1.0, k)); // 셋에 하나만 갈래가 있고, 갈래의 길이도 다르다
    vec2 g = abs(floor(vP * 4.5 + 0.5)); float star = step(0.66, fract(vK.y * 9.1)), arm = star * step(min(g.x, g.y), 0.5) * step(max(g.x, g.y), 1.0 + floor(3.4 * vC.w * (0.4 + 0.6 * fract(vK.y * 23.0))));
    o = over(o, mix(uPal[1], uPal[2], 0.4), pow(max(0.0, 1.0 - r), 2.2) * 0.50 * uGlow); o = over(o, mix(uPal[2], uPal[3], 0.5), max(arm, step(g.x + g.y, 0.5)));
  }
  else if (vK.x > 6.5) { fade = in1 * (1.0 - smoothstep(0.80, 1.0, k)); // 눈송이: 흰 점과 작은 여섯 갈래. 큰 것만 갈래가 보인다
    vec2 g = abs(floor(vP * 2.6 + 0.5)); float mx = max(g.x, g.y), mn = min(g.x, g.y), big = step(0.60, vC.w), tw = 0.56 + 0.44 * vC.w;
    float core = step(mx, 1.5), arm = big * step(mn, 0.5) * step(mx, 2.5), tipd = big * step(2.5, mn) * step(mx, 2.5);
    o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.55), pow(max(0.0, 1.0 - r), 2.0) * 0.55 * uGlow * tw); o = over(o, mix(uPal[2], uPal[3], 0.28), core * 0.90 * tw); o = over(o, uPal[3], max(arm * 0.72, tipd * 0.80) * tw);
  }
  else if (vK.x > 5.5) { fade = in1 * (1.0 - smoothstep(0.80, 1.0, k)); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.65), pow(max(0.0, 1.0 - r), 1.7) * (0.6 + 0.25 * vC.w) * uGlow); o = over(o, heat(clamp(vC.y + 0.1 * vC.w - 0.42 * k, 0.0, 1.0)), step(m, 0.36)); } // 식으며 희다가 금빛, 호박빛이 된다
  else if (vK.x > 4.5) { fade = in1; vec2 g = abs(floor(vP * 4.5 + 0.5)); float s = g.x + g.y, arm = step(min(g.x, g.y), 0.5) * step(max(g.x, g.y), 1.0 + floor(2.99 * vC.w)); o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.6), pow(max(0.0, 1.0 - r), 1.5) * (0.62 + 0.28 * vC.w) * uGlow); o = over(o, mix(uPal[1], uPal[2], 0.6), arm * (1.0 - 0.12 * s)); o = over(o, heat(clamp(0.45 + vC.y, 0.0, 1.0)), step(s, 1.5)); } // 달의 별과 같은 네모별. 밝은 풀 위에서도 빛으로 읽히게 심은 희고 둘레는 호박빛이다
  else if (vK.x < 0.5 || vK.x > 3.5) { o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.7), max(0.0, 1.0 - r) * 0.55 * uGlow); o = over(o, heat(clamp(vC.y + 0.18 * vC.w - 0.5 * k, 0.0, 1.0)), step(m, 0.42)); }
  else if (vK.x < 1.5) { if (m > 0.8) discard; float side = step(vP.x + vP.y, 0.0); o = vec4(mix(mix(uPal[1], uPal[2], 0.3 + 0.6 * vC.w), uPal[0] * 1.35, side * 0.75), 1.0); o.rgb = mix(o.rgb, uPal[3], vC.y * exp(-5.0 * k) * 0.8); }
  else if (vK.x < 2.5) { vec2 g = (floor(vP * 5.0) + 0.5) / 5.0; float n = texture(uNoise, vP * 0.23 + vK.y).r * 0.6 + texture(uNoise, vP * 0.6 - vK.y).g * 0.4, d = smoothstep(1.0, 0.2, mix(r, length(g), 0.45) + (n - 0.5) * 0.8); fade = in1 * pow(1.0 - k, 1.4); float lit = clamp(0.62 + 0.5 * (n - 0.5) - vP.y * 0.16, 0.0, 1.2); o = vec4(mix(uDust * lit, mix(uPal[1], uPal[2], 0.35), vC.y * (0.25 + 0.65 * exp(-3.5 * k))), 0.8) * d * 0.7 * (1.0 - min(1.0, 1.7 * seeWarn(vW))); }
  else { float lit = 0.35 + 0.65 * vC.w; vec2 g = floor(vP * 3.5 + 0.5); float s = abs(g.x) + abs(g.y); if (s > 3.0 || min(abs(g.x), abs(g.y)) > 0.5) discard; o = vec4(mix(uPal[2], uPal[3], 0.5), 1.0) * (s < 0.5 ? 1.0 : 0.62 * step(s, 1.0 + floor(2.0 * vC.w + vK.y))) * lit; }
  color = o * fade * vC.z;
}
#endif
