/* 얼어붙은 땅 한 장: 표적을 가운데 둔 지면의 서리 원. 땅을 파지 않고 겉만 얼린다(구덩이 없음).
   육각 테두리 두 겹, 여섯 갈래 눈꽃 갈래와 마디, 고운 서리 가루와 반짝임, 부서진 뒤 퍼지는 서리 파동의 테.
   uFrost: 반지름, 그려진 정도, 밝기, 반짝임 / uWave: 파동 반지름, 세기, 육각 정렬(phi0), 안 씀 / uAt: 가운데, uSpan: 판의 반지름 */
#define PI 3.14159265
#ifdef VERT
in vec2 position; uniform vec3 uAt; uniform float uSpan; out vec2 vM, vGo; // vGo: 세계의 xz
void main() { float a = position.x * TAU, r = (position.y * position.y * 0.35 + position.y * 0.65) * uSpan; vec2 m = vec2(sin(a), cos(a)) * r, p = uAt.xz + m; vM = m; vGo = p; vec3 w = vec3(p.x, groundAt(p) + 0.07, p.y); w += normalize(cameraPosition - w) * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }
#else
in vec2 vM, vGo; uniform vec4 uFrost, uWave; uniform float uSpan; out vec4 color;
void main() {
  float R = uFrost.x, draw = uFrost.y, glow = uFrost.z, glint = uFrost.w, phi0 = uWave.z;
  float r = length(vM); if (r > uSpan) discard;
  float ang = atan(vM.y, vM.x), rn = r / max(R, 0.001);
  float nLo = texture(uNoise, vM * 0.14 + 0.3).r, nMid = texture(uNoise, vM * 0.38).g, nHi = texture(uNoise, vM * 1.05 + 0.7).b;
  float edgeR = 1.0 + 0.05 * (nMid - 0.5) + 0.035 * (nHi - 0.5), inside = 1.0 - smoothstep(edgeR - 0.05, edgeR + 0.015, rn);
  float grow = draw * 1.18 - rn * 0.92 - (nMid - 0.5) * 0.16, on = smoothstep(0.0, 0.09, grow);
  if (on <= 0.001 || inside <= 0.001) discard;
  float front = (1.0 - smoothstep(0.0, 0.11, abs(grow - 0.045))) * step(draw, 0.999) * step(0.001, draw);
  /* 얼어붙은 땅: 고운 결정 가루. 가운데일수록 짙고 푸르다 */ float core = smoothstep(1.0, 0.05, rn);
  vec3 frost = mix(uPal[0], uPal[1], clamp(0.46 + 0.24 * nMid + 0.20 * (1.0 - rn) + 0.10 * nHi, 0.0, 1.0)); frost = mix(frost, uPal[2], clamp(0.10 * nHi + 0.06 * core, 0.0, 1.0));
  float a = clamp(inside * on * (0.50 + 0.26 * nMid + 0.28 * core) * glow, 0.0, 1.0);
  vec4 o = over(vec4(0.0), frost, a);
  /* 육각 테두리와 두 번째 테, 눈꽃 여섯 갈래 */ float th = (fract((ang - phi0 - PI / 6.0) / (PI / 3.0) + 0.5) - 0.5) * (PI / 3.0), hd = r / (R * cos(PI / 6.0) / max(cos(th), 0.2));
  float rim1 = exp(-abs(hd - 1.0) * 16.0), rim2 = exp(-abs(hd - 0.865) * 30.0) * 0.55;
  float dv = (fract((ang - phi0) / (PI / 3.0) + 0.5) - 0.5) * (PI / 3.0), perp = abs(r * sin(dv));
  float arm = exp(-perp / max(0.032 * R, 0.001)) * smoothstep(0.10, 0.22, rn) * smoothstep(0.90, 0.80, rn);
  float node = arm * (exp(-pow((rn - 0.34) / 0.025, 2.0)) + exp(-pow((rn - 0.52) / 0.022, 2.0)) + exp(-pow((rn - 0.68) / 0.020, 2.0)));
  float bw = max(0.026 * R, 0.001), bm = smoothstep(0.40, 0.48, rn) * smoothstep(0.84, 0.74, rn);
  float branch = (exp(-abs(r * sin(dv - 0.42)) / bw) + exp(-abs(r * sin(dv + 0.42)) / bw)) * bm * 0.45;
  float rim = clamp(rim1 + rim2 + arm * 0.55 + node * 1.1 + branch, 0.0, 1.0) * inside * on;
  o = over(o, mix(uPal[1], uPal[2], 0.70), clamp(rim * glow * 0.95, 0.0, 1.0));
  o = over(o, uPal[3], clamp(rim1 * 0.55 + node * 0.5 + front * 0.6, 0.0, 1.0) * inside * on * clamp(glow, 0.0, 1.0));
  /* 반짝임: 살아 있는 서리 가루가 잔잔히 트인다 */ vec2 gc = floor(vM * 3.6); float cell = hash2(gc + 17.0), fr = hash2(gc + floor(uTime * 2.6)); float sp = step(0.945, fr) * step(0.35, cell) * inside * on;
  o = over(o, uPal[3], sp * glint * 0.80);
  /* 부서진 뒤 퍼지는 서리 파동의 테 */ float d = r - uWave.x, band = exp(-abs(d) * 0.55 / max(0.12 * R, 0.05)) * uWave.y;
  o.rgb += mix(uPal[1], uPal[2], 0.6) * band * 0.55 * uGlow; o.a = max(o.a, band * 0.35);
  color = o * smoothstep(uSpan, uSpan * 0.88, r) * (1.0 - 0.82 * onWarn(vGo));
}
#endif
