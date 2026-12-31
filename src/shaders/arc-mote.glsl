/* 입자. 모두 네모 조각이다. 태어난 때와 처음 속도만 알고, 자리는 시각에서 바로 셈한다. 그래서 매 프레임 올려 보내는 것이 없고 멈추거나 되감아도 같다
   갈래: 0 불티 1 도는 금 조각 2 흙먼지 3 밤하늘의 네모별 4 네모 길로 빨려 드는 빛 5 풀 위에 내려앉은 빛 조각 6 끝난 자리에서 늦게 피어오르는 불티 7 하늘에 돋아 있다가 한 점으로 끌려가며 줄기로 늘어나는 별
   8 나선으로 끌려 구멍으로 드는 풀잎과 흙과 빛(바닥 없는 밤, NIGHT). a1.x: 뜬 높이, 열이 0.3보다 작으면 빛나지 않는 풀과 흙이다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 처음 자리·태어난 때 / 속도(4와 7은 모이는 자리, 5는 날아온 쪽)·사는 시간 / 크기·갈래·중력·씨앗 / 저항(7은 떠나는 때, 사는 시간의 몫)·맴돎·열·짙기
out vec2 vP; out vec3 vW; out vec4 vC; flat out vec2 vK; // vC: 나이(0~1), 열, 짙기, 반짝임
void main() {
  float t = uT - a0.w, k = t / a1.w, s = a2.w; vP = position; vK = vec2(a2.y, s); vC = vec4(k, a3.z, a3.w, 0.0); if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p, v; float drag = max(a3.x, 0.01), q = (1.0 - exp(-drag * t)) / drag;
  float pull = a2.y > 6.5 ? clamp((k - a3.x) / (1.0 - a3.x), 0.0, 1.0) : 0.0;
#ifdef NIGHT
  if (a2.y > 7.5) { pull = 0.0; float w = sin(s * 40.0 + t * 5.0) * 0.10 * (1.0 - k); float up = a1.x * smoothstep(0.0, 0.3, k); p = sink(a0.xyz, up, k) + vec3(w, abs(w), -w); v = sink(a0.xyz, up, min(k + 0.02, 1.0)) - sink(a0.xyz, up, max(k - 0.02, 0.0)); } else
#endif
  if (a2.y > 6.5) { p = mix(a0.xyz, a1.xyz, pull * pull * pull); v = vec3(0.0); }
  else if (a2.y > 5.5) { p = a0.xyz + a1.xyz * t; p.xz += vec2(sin(s * 40.0 + t * 2.3), cos(s * 71.0 + t * 1.9)) * 0.3 * a3.y * min(t, 1.0); p.y = max(p.y, groundAt(p.xz) + 0.12); v = vec3(0.0); }
  else if (a2.y > 4.5) { float f = min(t / 0.55, 1.0), e = (1.0 - f) * (1.0 - f), sway = sin(uTime * (1.3 + s) + s * 50.0 + dot(a0.xz, vec2(0.35, 0.21))) * 0.05 * f; p = a0.xyz + a1.xyz * vec3(e, 4.0 * f * (1.0 - f) * 0.5, e); p.xz += vec2(sway, sway * 0.6); v = vec3(0.0); } // 떠올랐다가 풀 끝에 앉아 풀과 함께 흔들린다
  else if (a2.y > 3.5) { float e = 1.0 - k * k * (1.6 - 0.6 * k); vec3 d = a0.xyz - a1.xyz; float l = length(d.xz); vec2 r = square(atan(d.z, d.x) + a3.y * (1.0 - e)) * l; p = a1.xyz + vec3(r.x, d.y, r.y) * e; v = vec3(0.0); }
  else { p = a0.xyz + a1.xyz * q + vec3(0.0, 0.5 * a2.z * t * t, 0.0); v = a1.xyz * exp(-drag * t) + vec3(0.0, a2.z * t, 0.0); if (a3.y != 0.0 && a2.y < 2.5) p.xz += vec2(sin(s * 40.0 + a3.y * t * 3.1), cos(s * 71.0 + a3.y * t * 2.6)) * 0.35 * a3.y * min(t, 1.0); if (a2.y < 2.5) { float low = groundAt(p.xz) + (a2.y > 1.5 ? a2.x * 0.35 : a2.x); p.y = max(p.y, low); } }
  vec3 view = p - cameraPosition; float far = length(view), size = a2.x * (a2.y > 2.5 && a2.y < 3.5 ? 1.0 : smoothstep(0.8, 3.0, far)), a = 0.0; vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
#ifdef NIGHT
  if (a2.y < 1.5) size *= mix(0.4, 1.0, smoothstep(0.60, 0.80, length(cameraPosition.xz - uHole.xz) / uNight.x)); // 한가운데까지 들어선 렌즈에는 불티가 쏟아진다
  if (a2.y > 7.5) { a = s * TAU + t * (4.0 + 5.0 * s); size *= smoothstep(0.0, 0.10, k) * (1.0 - 0.7 * k * k); vC.w = 0.5 + 0.5 * sin(t * 13.0 + s * 40.0); } else
#endif
  if (a2.y > 6.5) { size = max(size, far * 0.0055 / projectionMatrix[1][1]); vC.w = 0.5 + 0.5 * sin(uTime * (1.4 + 2.6 * s) + s * 60.0); }
  else if (a2.y > 5.5) { a = s * TAU + t * (s < 0.5 ? 1.1 : -1.1); size = max(size, far * 0.036 / projectionMatrix[1][1]) * smoothstep(0.0, 0.15, k) * (1.0 - 0.35 * k); vC.w = 0.5 + 0.5 * sin(uTime * (6.0 + 5.0 * s) + s * 40.0); }
  else if (a2.y > 4.5) { float rest = clamp((t - 0.55) / max(a1.w - 0.55, 0.01), 0.0, 1.0), last = smoothstep(0.80, 0.90, k) * (1.0 - smoothstep(0.90, 1.0, k)); a = (1.0 - min(t / 0.55, 1.0)) * 6.0; size = max(size, far * 0.024 / projectionMatrix[1][1]); /* 멀거나 화각이 넓어도 점으로 뭉개지지 않는다 */ size *= (1.0 - 0.35 * rest) * (1.0 + 0.7 * last) * (1.0 - smoothstep(0.94, 1.0, k)); vC.y = a3.z * (1.0 - 0.45 * rest) + 0.5 * last; vC.w = 0.5 + 0.5 * sin(uTime * (3.0 + 3.0 * s) + s * 40.0); }
  else if (a2.y < 0.5 || a2.y > 3.5) { a = s * TAU + t * (s - 0.5) * 7.0; size *= 1.0 - 0.75 * k * k; vC.w = step(0.5, fract(uTime * (3.0 + 4.0 * s) + s * 9.0)); }
  else if (a2.y < 1.5) { a = s * TAU + t * (3.0 + 6.0 * s) * (s < 0.5 ? 1.0 : -1.0); size *= 1.0 - k * k * k; vC.w = 0.5 + 0.5 * sin(t * 11.0 + s * 40.0); }
  else if (a2.y < 2.5) { a = s * TAU + t * (s - 0.5); size *= 0.55 + 1.5 * (1.0 - exp(-3.0 * k)); }
  else vC.w = 0.5 + 0.5 * sin(uTime * (1.4 + 2.6 * s) + s * 60.0);
  if (uTame.x > 0.0) vC.z *= smoothstep(0.0, 1.0, (far - size) / uTame.x); // 코앞의 먼지 한 덩이가 화면을 덮었다 걷히지 않는다
  if (a2.y < 1.5 || a2.y > 2.5) vC.z *= 1.0 - 0.75 * seeWarn(p); // 적의 예고를 가리는 자리에서는 옅다. 작은 조각은 가운데 한 점만 묻고, 큰 먼지는 칸마다 묻는다
  vec3 X = (R * cos(a) + U * sin(a)) * size, Y = (-R * sin(a) + U * cos(a)) * size; if (pull > 0.0) { vec3 o = a1.xyz - cameraPosition; vec2 d = vec2(dot(o, R), dot(o, U)) / max(length(o), 0.1) - vec2(dot(view, R), dot(view, U)) / max(far, 0.1); float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0); float long_ = 1.0 + 26.0 * pull * pull * (1.0 - pull * pull * pull) * min(1.0, l * 5.0); X = (R * d.x + U * d.y) * size * long_; Y = (-R * d.y + U * d.x) * size * mix(1.0, 0.55, pull); vC.y = pull; } // 끌려가는 쪽으로 늘어난다
#ifdef NIGHT
  if (a2.y > 7.5) { vec2 d = vec2(dot(v, R), dot(v, U)); float l = length(d); if (l > 1e-4) { d /= l; float long_ = 1.0 + min(l * 1.4, 3.5) * smoothstep(0.2, 0.9, k); X = (R * d.x + U * d.y) * size * long_; Y = (-R * d.y + U * d.x) * size / sqrt(long_); if (k < 0.5) { X = mix((R * cos(a) + U * sin(a)) * size, X, k * 2.0); Y = mix((-R * sin(a) + U * cos(a)) * size, Y, k * 2.0); } } } // 구멍에 가까울수록 가는 줄로 늘어난다
#endif
  vW = p + X * position.x + Y * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}
#else
in vec2 vP; in vec3 vW; in vec4 vC; flat in vec2 vK; uniform vec3 uDust, uSoil; out vec4 color;
void main() {
  float r = length(vP), k = vC.x, in1 = smoothstep(0.0, 0.08, k), fade = in1 * (1.0 - smoothstep(0.6, 1.0, k)); vec4 o = vec4(0.0); vec2 q = abs(vP); float m = max(q.x, q.y);
#ifdef NIGHT
  if (vK.x > 7.5) { fade = in1 * (1.0 - smoothstep(0.92, 1.0, k)); if (m > 0.62) discard; if (vC.y < 0.3) o = vec4(mix(mix(vec3(0.10, 0.20, 0.08), uSoil, step(0.45, vK.y)) * (0.55 + 0.6 * vC.w), uPal[1], 0.75 * k * k), 1.0); else { o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.7), max(0.0, 1.0 - r) * 0.5 * uGlow); o = over(o, heat(clamp(0.25 + 0.7 * k + 0.1 * vC.w, 0.0, 1.0)), step(m, 0.40)); } } else
#endif
  if (vK.x > 6.5) { fade = in1 * (1.0 - smoothstep(0.94, 1.0, k)); float lit = 0.45 + 0.55 * vC.w; if (vC.y > 0.0) { float u = vP.x * 0.5 + 0.5, cell = floor(u * 14.0) / 14.0; o = over(o, uPal[1], (1.0 - q.y) * u * 0.55 * uGlow); o = over(o, mix(uPal[1], uPal[2], cell), step(q.y, 0.42) * cell * cell); o = over(o, uPal[3], step(q.y, 0.42) * step(0.86, u)); } else { vec2 g = floor(vP * 3.5 + 0.5); float s = abs(g.x) + abs(g.y); if (s > 3.0 || min(abs(g.x), abs(g.y)) > 0.5) discard; o = vec4(mix(uPal[2], uPal[3], 0.5), 1.0) * (s < 0.5 ? 1.0 : 0.62 * step(s, 1.0 + floor(2.0 * vC.w + vK.y))) * lit; } }
  else if (vK.x > 5.5) { fade = in1 * (1.0 - smoothstep(0.80, 1.0, k)); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.65), pow(max(0.0, 1.0 - r), 1.7) * (0.6 + 0.25 * vC.w) * uGlow); o = over(o, heat(clamp(vC.y + 0.1 * vC.w - 0.42 * k, 0.0, 1.0)), step(m, 0.36)); } // 식으며 희다가 금빛, 호박빛이 된다
  else if (vK.x > 4.5) { fade = in1; vec2 g = abs(floor(vP * 4.5 + 0.5)); float s = g.x + g.y, arm = step(min(g.x, g.y), 0.5) * step(max(g.x, g.y), 1.0 + floor(2.99 * vC.w)); o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.6), pow(max(0.0, 1.0 - r), 1.5) * (0.62 + 0.28 * vC.w) * uGlow); o = over(o, mix(uPal[1], uPal[2], 0.6), arm * (1.0 - 0.12 * s)); o = over(o, heat(clamp(0.45 + vC.y, 0.0, 1.0)), step(s, 1.5)); } // 달의 별과 같은 네모별. 밝은 풀 위에서도 빛으로 읽히게 심은 희고 둘레는 호박빛이다
  else if (vK.x < 0.5 || vK.x > 3.5) { o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.7), max(0.0, 1.0 - r) * 0.55 * uGlow); o = over(o, heat(clamp(vC.y + 0.18 * vC.w - 0.5 * k, 0.0, 1.0)), step(m, 0.42)); }
  else if (vK.x < 1.5) { if (m > 0.8) discard; float side = step(vP.x + vP.y, 0.0); o = vec4(mix(mix(uPal[1], uPal[2], 0.3 + 0.6 * vC.w), uPal[0] * 1.35, side * 0.75), 1.0); o.rgb = mix(o.rgb, uPal[3], vC.y * exp(-5.0 * k) * 0.8); }
  else if (vK.x < 2.5) { vec2 g = (floor(vP * 5.0) + 0.5) / 5.0; float n = texture(uNoise, vP * 0.23 + vK.y).r * 0.6 + texture(uNoise, vP * 0.6 - vK.y).g * 0.4, d = smoothstep(1.0, 0.2, mix(r, length(g), 0.45) + (n - 0.5) * 0.8); fade = in1 * pow(1.0 - k, 1.4); float lit = clamp(0.62 + 0.5 * (n - 0.5) - vP.y * 0.16, 0.0, 1.2); o = vec4(mix(uDust * lit, mix(uPal[1], uPal[2], 0.35), vC.y * (0.25 + 0.65 * exp(-3.5 * k))), 0.8) * d * 0.7 * (1.0 - 0.85 * min(1.0, 1.7 * seeWarn(vW))); }
  else { float lit = 0.35 + 0.65 * vC.w; vec2 g = floor(vP * 3.5 + 0.5); float s = abs(g.x) + abs(g.y); if (s > 3.0 || min(abs(g.x), abs(g.y)) > 0.5) discard; o = vec4(mix(uPal[2], uPal[3], 0.5), 1.0) * (s < 0.5 ? 1.0 : 0.62 * step(s, 1.0 + floor(2.0 * vC.w + vK.y))) * lit; }
  color = o * fade * vC.z;
}
#endif
