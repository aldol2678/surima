/* 표적 둘레의 땅 한 장: 지면 표식, 마지막 일격이 낸 금, 밖으로 밀려 나가는 파동. 겹치는 반투명 판을 줄이려고 한 번에 칠한다
   uMark: 반지름, 그려진 정도, 밝기, 도는 각 / uCrack: 반지름, 터진 뒤의 시간, 세기 / uWave: 파동의 반지름, 세기, 높이 */
#ifdef VERT
in vec2 position; uniform vec4 uMark, uCrack, uWave; uniform vec3 uAt; uniform float uSpan; out vec2 vM; out float vLift;
void main() {
  float a = position.x * TAU, r = position.y * position.y * 0.35 + position.y * 0.65; r *= uSpan; vec2 m = vec2(sin(a), cos(a)) * r, p = uAt.xz + m; float d = r - uWave.x, crest = uWave.y * uWave.z * exp(-d * d * (d > 0.0 ? 3.0 : 0.55)); vM = m; vLift = crest;
  vec3 w = vec3(p.x, groundAt(p) + 0.07 + crest, p.y); w += normalize(cameraPosition - w) * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec2 vM; in float vLift; uniform vec4 uMark, uCrack, uWave; uniform float uSpan; uniform sampler2D uSeal, uRunes; out vec4 color;
vec2 rot(vec2 p, float a) { return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
vec4 disc(vec4 o, vec2 p, float tile, float reveal, float gain) {
  float r = length(p); if (r > 1.02) return o; vec3 t = texture(uSeal, (clamp(p / 2.06 + 0.5, 0.002, 0.998) + vec2(mod(tile, 2.0), 1.0 - floor(tile * 0.5))) * 0.5).rgb; float w = clamp(length(fwidth(p)) * 14.0, 0.03, 0.5), lead = reveal * 1.1 - t.b, on = smoothstep(0.0, 0.04, lead), l = smoothstep(-w, w, t.r - 0.5 + w * 0.9) * on;
  o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.7), t.g * on * 0.75 * uGlow * min(1.0, gain)); return over(o, heat(clamp(0.32 + 0.26 * gain + step(0.7, t.b) * 0.2 + smoothstep(0.12, 0.0, lead) * 0.5 * step(reveal, 0.98), 0.0, 1.0)), l * min(1.0, gain * 1.5));
}
void main() {
  float r = length(vM), n = texture(uNoise, vM * 0.11).r; vec4 o = vec4(0.0);
  if (uMark.z > 0.0 && r < uMark.x * 1.05) { vec2 p = vM / uMark.x; o = over(o, uPal[0] * 0.3, 0.34 * uMark.z * smoothstep(1.0, 0.85, length(p)) * uMark.y); o = disc(o, rot(p, uMark.w), 0.0, uMark.y, uMark.z); o = disc(o, rot(p, -uMark.w * 1.4) / 0.72, 1.0, uMark.y * 1.2 - 0.2, uMark.z * 0.85); }
  if (uCrack.z > 0.0) {
    float t = uCrack.y, hot = exp(-t * 2.3), k = r / uCrack.x; o = over(o, vec3(0.05, 0.032, 0.022), smoothstep(0.85, 0.12, k + (n - 0.5) * 0.6) * 0.72 * uCrack.z);
    vec2 q = vM / uCrack.x; vec3 c = max(abs(q.x), abs(q.y)) < 1.0 ? texture(uRunes, vec2((2.0 + q.x * 0.485 + 0.5) * 0.25, 0.25 + q.y * 0.243)).rgb : vec3(0.0); vec2 q2 = rot(q, 2.1) * 1.7; vec3 c2 = max(abs(q2.x), abs(q2.y)) < 1.0 ? texture(uRunes, vec2((1.0 + q2.x * 0.485 + 0.5) * 0.25, 0.25 + q2.y * 0.243)).rgb : vec3(0.0); float open = smoothstep(0.0, 0.12, t * 7.5 - max(c.b, c2.b * 0.5)), line = max(smoothstep(0.4, 0.58, c.r), smoothstep(0.42, 0.62, c2.r)), beat = 0.85 + 0.3 * texture(uNoise, vM * 0.2 - uTime * 0.2).g;
    o = over(o, mix(uPal[0] * 1.5, uPal[1], hot), max(c.g, c2.g * 0.8) * open * min(1.0, hot * 1.6) * uGlow * uCrack.z); o = over(o, heat(clamp(hot * 1.25 * beat - 0.12, 0.0, 1.0)), line * open * uCrack.z); float g = exp(-k * 3.0) * exp(-t * 3.6); o = over(o, uPal[2], g * uCrack.z);
  }
  if (uWave.y > 0.0) { // 앞은 가파르고 뒤로 길게 끌리는 파동. 머리에 흰 줄, 뒤에 먼지와 금빛 결
    /* 앞면은 빛의 벽이다. 위로 갈수록 결을 따라 찢어져 불꽃의 혀처럼 끝난다 */
    float d = r - uWave.x, a = atan(vM.x, vM.y) / TAU, s = texture(uNoise, vec2(a * 6.0, r * 0.04 - uTime * 0.25)).r * 0.6 + texture(uNoise, vec2(a * 17.0, r * 0.1 - uTime * 0.6)).g * 0.4, h = vLift / max(uWave.z, 0.01), front = smoothstep(0.7, 0.0, d), tail = exp(min(0.0, d) * (0.42 + 0.5 * s)), tear = smoothstep(h * 1.15 - 0.42, h * 1.15 + 0.06, s), body = front * tail * uWave.y;
    o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.35 + 0.7 * s), body * (0.30 + 0.55 * s) * tear); o = over(o, uPal[2], smoothstep(0.9, 0.0, abs(d + 0.35 + (s - 0.5) * 0.8)) * uWave.y * (0.35 + 0.5 * s) * tear); o.rgb += (uPal[1] * 0.5 + uPal[2] * 0.4) * exp(-abs(d + 0.2) * 1.7) * uWave.y * uGlow * (0.4 + 0.6 * tear) * 0.6; // 둘레로 번지는 빛은 더하기만 한다
  }
  color = o * smoothstep(uSpan, uSpan * 0.86, r); if (color.a < 0.003) discard;
}
#endif
