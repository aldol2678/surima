/* 종류: 0 퍼지는 고리 1 그을음 2 젖은 땅 3 누운 풀 4 파인 땅 5 용암 6 솟음을 부르는 원 7 빛 웅덩이 8 베인 금 9 소용돌이 그을음 */
uniform sampler2D uRamp, uFlow; uniform float uPixel;
varying vec2 vP, vW; varying vec4 vK; varying vec4 vR; varying vec3 vL;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
vec3 ramp(float x) { return texture2D(uRamp, vec2(clamp(x, 0.01, 0.99), vR.z)).rgb; }
/* 가운데에서 뻗는 금: n갈래 */
float crack(vec2 p, float n, float wide) { float a = atan(p.y, p.x) / 6.2832 * n, d = length(p), c = floor(a), u = d * 2.4, w = mix(h(vec2(floor(u), c)), h(vec2(floor(u) + 1.0, c)), fract(u)) - 0.5; return smoothstep(wide, wide * 0.35, abs(fract(a) - 0.5 + w * 0.7) * d * 6.2832 / n) * step(d / vR.x, 0.5 + 0.5 * h(vec2(c, 9.0))); }
void main() {
  float kind = vK.x + 0.5, age = vK.y, life = vK.z, t = age / life; vec2 q = (floor(vP * uPixel) + 0.5) / uPixel; // 땅의 무늬도 네모 눈금에 맞춘다
  float rx = vR.x, over = max(abs(q.y) - (vR.y - rx), 0.0) * sign(q.y); vec2 c = vec2(q.x, over); float d = length(c) / rx; // 길게 그은 자국은 알약 모양의 거리로 잰다
  vec4 n = texture2D(uFlow, q * 0.19 + vK.w * 7.0), m = texture2D(uFlow, q * 0.47 + vK.w * 3.0); float rough = (n.r - 0.5) * 0.5 + (m.r - 0.5) * 0.28, end = smoothstep(1.0, 0.72, t);
  vec3 col = vec3(0.0); float a = 0.0; // col은 이미 짙음을 곱한 색
  if (kind < 1.0) { float p = 1.0 - pow(1.0 - t, 2.4), w = mix(0.2, 0.05, t), r = smoothstep(w, w * 0.3, abs(length(vP) / rx - p * 0.93 + (n.r - 0.5) * 0.06)); a = r * (1.0 - t) * 0.75; col = ramp(0.55 + 0.4 * (1.0 - t)) * a; }
  else if (kind < 2.0 || kind > 9.0) {
    float e = smoothstep(1.0, 0.5, d + rough); vec2 s = q; if (kind > 9.0) { float l = length(q), g = 2.6 * log(l + 0.35) + vK.w * 6.0; s = mat2(cos(g), sin(g), -sin(g), cos(g)) * q; e *= 0.45 + 0.55 * smoothstep(0.15, 0.6, 0.5 + 0.5 * sin(atan(s.y, s.x) * 3.0) + rough); }
    float cool = exp(-age * 0.85), vein = kind > 9.0 ? smoothstep(0.75, 0.98, 0.5 + 0.5 * sin(atan(s.y, s.x) * 3.0 + 1.6)) * smoothstep(1.0, 0.2, d) : max(crack(q, 9.0, 0.11), smoothstep(0.55, 0.9, m.g) * 0.7), ember = vein * e * cool * (0.75 + 0.25 * sin(uTime * 5.0 + h(q) * 30.0)) + e * e * exp(-age * 3.2) * 0.8;
    a = e * 0.74 * end; col = vec3(0.075, 0.052, 0.045) * vL * a * (0.7 + 0.6 * m.a); col += ramp(0.32 + 0.6 * ember) * min(ember * 1.4, 1.0) * end; a = max(a, min(ember, 1.0) * 0.8 * end);
  }
  else if (kind < 3.0) { // 젖은 땅: 짙어지고, 물결이 돌고, 하늘이 비친다
    float spread = 1.0 - exp(-age * 7.0), e = smoothstep(1.0, 0.86, d / max(spread, 0.05) + rough * 0.7), wave = sin(length(q) * 9.0 - age * 11.0) * exp(-age * 1.1), shine = smoothstep(0.72, 0.9, m.r + wave * 0.12 + 0.06 * sin(uTime * 1.6 + q.x * 3.0)) * smoothstep(1.0, 0.7, d);
    a = e * 0.62 * end; col = mix(vec3(0.075, 0.085, 0.1), ramp(0.12) * 0.55, 0.45) * vL * a; float rim = smoothstep(0.06, 0.0, abs(d / max(spread, 0.05) + rough * 0.7 - 0.93)) * exp(-age * 1.6);
    col += ramp(0.8) * vL * (shine * 0.42 + rim * 0.6 + max(0.0, wave) * 0.28 * e) * end * e; a = max(a, (shine * 0.4 + rim * 0.6) * end * e);
  }
  else if (kind < 4.0) { // 누운 풀: 한쪽으로 쓸린 결
    float e = smoothstep(1.0, 0.7, d + rough * 0.5), l = texture2D(uFlow, vec2(q.x * 0.9, q.y * 0.075) + vK.w).g, line = smoothstep(0.25, 0.75, l); a = e * 0.4 * end; col = mix(vec3(0.16, 0.2, 0.07), vec3(0.52, 0.55, 0.24), line) * vL * a; float glow = exp(-age * 4.5) * line * e; col += ramp(0.75) * glow * 0.6; a = max(a, glow * 0.5);
  }
  else if (kind < 5.0) { // 파인 땅: 어두운 바닥, 밝은 둔덕, 뻗은 금
    float e = d + rough * 0.45, pit = smoothstep(0.72, 0.5, e), lip = smoothstep(0.62, 0.76, e) * smoothstep(1.0, 0.84, e), sun = 0.5 + 0.5 * dot(normalize(c + 0.0001), normalize(vec2(0.6, -0.74))), cr = crack(q, 11.0, 0.1) * smoothstep(1.05, 0.85, d);
    a = max(max(pit * 0.86, lip * 0.8), cr * 0.85) * end; col = (ramp(0.05 + 0.18 * m.a + 0.18 * (1.0 - sun) * smoothstep(0.2, 0.65, e)) * pit * 0.86 * (1.0 - lip) + ramp(0.35 + 0.4 * sun + 0.12 * m.a) * lip * 0.8) * vL; col = mix(col, vec3(0.05, 0.035, 0.03) * a, cr * 0.9 * (1.0 - lip * 0.4)) * end;
  }
  else if (kind < 6.0) { // 용암: 겉부터 검게 굳고 금 사이가 오래 빨갛다
    float e = smoothstep(1.0, 0.9, d + rough * 0.6), cell = texture2D(uFlow, q * 0.24 + vK.w + vec2(0.012, 0.007) * age).b, cool = smoothstep(0.5, 6.5, age + d * 2.2), heat = (1.0 - cool) * (0.62 + 0.4 * m.r) + smoothstep(0.34, 0.04, cell) * (1.0 - smoothstep(3.0, 8.0, age + d * 2.0)) * 0.75;
    a = e * end; col = ramp(heat) * mix(vL, vec3(1.0), smoothstep(0.3, 0.55, heat)) * a; float rim = smoothstep(1.35, 0.85, d) * (1.0 - e) * (1.0 - cool); col += vec3(1.0, 0.3, 0.05) * rim * 0.35;
  }
  else if (kind < 7.0) { // 솟음을 부르는 원: 금이 안에서 밖으로 자란다. t = 0→1
    float edge = smoothstep(0.075, 0.03, abs(d - 0.95) * rx) * step(0.16, fract(atan(q.y, q.x) * 1.9099 + uTime * 0.5)), cr = crack(q, 12.0, 0.13) * step(d, 0.12 + t * 0.9), core = smoothstep(0.75 * t + 0.1, 0.0, d) * t; a = (edge * 0.85 + cr * (0.55 + 0.45 * t) + core * 0.55) * step(d, 1.02);
    col = ramp(0.45 + 0.35 * t + 0.2 * core) * min(a, 1.0) + ramp(0.35) * step(d, 0.98) * 0.1 * t; a = min(a * 0.8 + step(d, 0.97) * 0.22 * t, 1.0);
  }
  else if (kind < 8.0) { float r = max(0.0, 1.0 - length(vP) / rx); col = ramp(0.62) * r * r * (1.0 - t) * 0.8; }
  else { // 베인 금: 곧고 얇다. 처음에는 빛나고 곧 검은 금만 남는다
    float side = abs(vP.x), taper = smoothstep(vR.y, vR.y * 0.55, abs(vP.y)), w = 0.055 * taper, line = smoothstep(w, w * 0.4, side), hot = exp(-age * 2.4), glow = exp(-side * 7.0) * taper * hot; a = line * 0.85 * end; col = mix(vec3(0.05, 0.045, 0.06), ramp(0.85), hot) * a + ramp(0.5) * glow * 0.55; a = max(a, glow * 0.3);
  }
  float keep = vR.w * (1.0 - 0.82 * onWarn(vW)); a *= keep; col *= keep; if (a + col.r + col.g + col.b < 0.012) discard; gl_FragColor = vec4(min(col, vec3(1.0)), min(a, 1.0));
}
