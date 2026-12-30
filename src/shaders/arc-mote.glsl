/* 입자. 태어난 때와 처음 속도만 알고, 자리는 시각에서 바로 셈한다. 그래서 매 프레임 올려 보내는 것이 없고 멈추거나 되감아도 같다
   갈래: 0 불티(가는 쪽으로 늘어난다) 1 금박(뒤집히며 반짝인다) 2 흙먼지 3 떨어져 나온 룬 4 빨려 드는 빛 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 처음 자리·태어난 때 / 속도(4는 모이는 자리)·사는 시간 / 크기·갈래·중력·씨앗 / 저항·맴돎·열·짙기
out vec2 vP; out vec4 vC; flat out vec2 vK; // vC: 나이(0~1), 열, 짙기, 반짝임
uniform float uRoom;
void main() {
  float t = uT - a0.w, k = t / a1.w, s = a2.w; vP = position; vK = vec2(a2.y, s); vC = vec4(k, a3.z, a3.w, 0.0); if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p, v; float drag = max(a3.x, 0.01), q = (1.0 - exp(-drag * t)) / drag;
  if (a2.y > 3.5) { // 표적으로 감겨 든다
    float e = k * k * (1.6 - 0.6 * k), e2 = min(1.0, (k + 0.03) * (k + 0.03) * (1.6 - 0.6 * (k + 0.03))); vec3 d = a0.xyz - a1.xyz; float a = a3.y * e, b = a3.y * e2; vec3 d1 = vec3(d.x * cos(a) - d.z * sin(a), d.y, d.x * sin(a) + d.z * cos(a)) * (1.0 - e), d2 = vec3(d.x * cos(b) - d.z * sin(b), d.y, d.x * sin(b) + d.z * cos(b)) * (1.0 - e2); p = a1.xyz + d1; v = (d2 - d1) / (0.03 * a1.w);
  } else {
    p = a0.xyz + a1.xyz * q + vec3(0.0, 0.5 * a2.z * t * t, 0.0); v = a1.xyz * exp(-drag * t) + vec3(0.0, a2.z * t, 0.0);
    float w = a3.y * t; if (a3.y != 0.0) { vec2 o = vec2(sin(s * 40.0 + w * 3.1), cos(s * 71.0 + w * 2.6)) * 0.35 * a3.y * min(t, 1.0); p.xz += o; }
    float floorY = groundAt(p.xz) + (a2.y > 1.5 && a2.y < 2.5 ? a2.x * 0.35 : 0.04); if (p.y < floorY) { p.y = floorY; v *= 0.1; }
  }
  vec3 view = p - cameraPosition; float far = length(view), size = a2.x * smoothstep(0.8, 3.0, far); vec2 c = position; vec3 X, Y;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (a2.y < 0.5 || a2.y > 3.5) { vec3 d = v; float l = length(d); d = l > 0.01 ? d / l : U; X = normalize(cross(d, view) + 0.0001); Y = d; size *= 1.0 - 0.6 * k; X *= size; Y *= size * (1.0 + min(9.0, l * 0.55)); vC.w = 0.65 + 0.35 * sin(uTime * 23.0 + s * 90.0); }
  else if (a2.y < 1.5) { float a = s * 31.0 + t * (5.0 + 9.0 * s), b = s * 77.0 + t * (4.0 + 6.0 * fract(s * 7.0)); vec3 n = vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b)); X = normalize(cross(n, vec3(0.31, 0.9, 0.17))) * size; Y = cross(n, X) * 0.62; vC.w = pow(abs(dot(n, normalize(view + vec3(0.0, 0.4, 0.0) * far))), 7.0); }
  else if (a2.y < 2.5) { float a = s * TAU + t * (s - 0.5); size *= 0.55 + 1.5 * (1.0 - exp(-3.0 * k)); X = (R * cos(a) + U * sin(a)) * size; Y = (-R * sin(a) + U * cos(a)) * size; }
  else { float a = (s - 0.5) * 0.9 + sin(t * 1.7 + s * 50.0) * 0.3; X = (R * cos(a) + U * sin(a)) * size; Y = (-R * sin(a) + U * cos(a)) * size; vC.w = 0.5 + 0.5 * sin(t * 9.0 + s * 60.0); }
  gl_Position = projectionMatrix * viewMatrix * vec4(p + X * c.x + Y * c.y, 1.0);
}
#else
in vec2 vP; in vec4 vC; flat in vec2 vK; uniform sampler2D uRunes; uniform vec3 uDust; out vec4 color;
void main() {
  float r = length(vP), k = vC.x, in1 = smoothstep(0.0, 0.08, k), fade = in1 * (1.0 - smoothstep(0.55, 1.0, k)); vec4 o = vec4(0.0);
  if (vK.x < 0.5 || vK.x > 3.5) { float d = max(0.0, 1.0 - r), c = smoothstep(0.55, 0.12, abs(vP.x) + max(0.0, abs(vP.y) - 0.35)); if (d <= 0.0) discard; o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.7), d * d * 0.7 * uGlow); o = over(o, heat(clamp(vC.y + 0.25 * vC.w - 0.45 * k, 0.0, 1.0)), c); }
  else if (vK.x < 1.5) { vec2 q = abs(vP); if (q.x + q.y * 0.72 > 1.0) discard; float cut = step(0.0, vP.x * 0.6 + vP.y); o = vec4(mix(uPal[0] * 1.25, uPal[1], 0.35 + 0.4 * cut), 1.0); o.rgb = mix(o.rgb, uPal[3], vC.w * 0.95); o.rgb = mix(o.rgb, uPal[2], vC.y * (1.0 - k) * 0.6); }
  else if (vK.x < 2.5) { float n = texture(uNoise, vP * 0.23 + vK.y).r * 0.6 + texture(uNoise, vP * 0.6 - vK.y).g * 0.4, d = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9); fade = in1 * pow(1.0 - k, 1.4); float lit = clamp(0.62 + 0.5 * (n - 0.5) - vP.y * 0.16, 0.0, 1.2); o = vec4(mix(uDust * lit, mix(uPal[1], uPal[2], 0.35), vC.y * (0.25 + 0.65 * exp(-3.5 * k))), 0.8) * d * 0.7; }
  else { float cell = floor(vK.y * 15.99); vec2 u = vec2((cell + 0.5 + vP.x * 0.42) / 16.0, 1.0 - (0.5 - vP.y * 0.34) * 0.25); vec3 t = texture(uRunes, u).rgb; float l = smoothstep(0.42, 0.58, t.r) * step(max(abs(vP.x), abs(vP.y)), 0.98); o = over(o, uPal[1], t.g * 0.6 * uGlow * (1.0 - r * 0.7) * step(r, 1.0)); o = over(o, heat(clamp(0.62 + 0.3 * vC.w - 0.3 * k, 0.0, 1.0)), l); }
  color = o * fade * vC.z;
}
#endif
