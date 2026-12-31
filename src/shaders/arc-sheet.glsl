/* 표적 둘레의 땅 한 장: 네모 칸으로 새긴 표식, 떠 있는 달의 그림자, 파동이 지나며 비추는 빛. 겹치는 반투명 판을 줄이려고 한 번에 칠한다
   uMark: 반지름, 그려진 정도, 밝기, 타들어 간 정도 / uWave: 파동의 네모 반지름, 세기, 칸의 크기 / uUnder: 그림자의 반지름, 짙기 / uPit: 파인 자리의 남은 열, 본디 땅의 높이, 칸의 크기
   uRound: 파동이 네모로(0) 또는 둥글게(1) 번진다, uReach: 구덩이의 열이 미치는 반지름, uMarkAt: 표식이 놓인 무늬의 자리 */
#ifdef VERT
in vec2 position; uniform vec3 uAt, uPit; uniform float uSpan; out vec2 vM; out vec3 vW; out float vLow; // vLow: 본디 땅에서 꺼진 깊이(m)
void main() { float a = position.x * TAU, r = (position.y * position.y * 0.35 + position.y * 0.65) * uSpan; vec2 m = vec2(sin(a), cos(a)) * r, p = uAt.xz + m; vM = m; vec3 w = vec3(p.x, groundAt(p) + 0.07, p.y); vLow = uPit.y - w.y; vW = w; w += normalize(cameraPosition - w) * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }
#else
in vec2 vM; in vec3 vW; in float vLow; uniform vec4 uMark, uWave; uniform vec2 uUnder; uniform vec3 uRight, uPit; uniform float uSpan, uRound, uReach; uniform vec2 uMarkAt; out vec4 color;
void main() {
  float r = length(vM); vec2 p = vec2(dot(vM, uRight.xz), dot(vM, vec2(uRight.z, -uRight.x))); vec4 o = vec4(0.0); // p: 시전자가 본 오른쪽과 앞
  o = over(o, uStone * 0.35, uUnder.y * smoothstep(uUnder.x * 1.25, uUnder.x * 0.45, r));
  if (uMark.z > 0.0) {
    vec2 q = (p / uMark.x * 0.5 + 0.5) * 49.0; ivec2 c = ivec2(floor(q)); vec2 f = fract(q); float w = max(fwidth(q.x), fwidth(q.y)), far = smoothstep(0.5, 2.4, w);
    if (all(greaterThanEqual(c, ivec2(0))) && all(lessThan(c, ivec2(49)))) { vec3 m = texelFetch(uInlay, ivec2(uMarkAt) + ivec2(c.x, 48 - c.y), 0).rgb; float h = hash2(vec2(c)), lead = uMark.y * 1.25 - m.g * 0.9 - h * 0.12, on = smoothstep(0.0, 0.05, lead), gap = mix(step(max(abs(f.x - 0.5), abs(f.y - 0.5)), 0.42), 0.7, far), burnt = step(h * 0.9 + 0.1, uMark.w * 1.05);
      o = over(o, uStone * 0.5, 0.42 * uMark.y * step(length(vec2(c) - 24.0), 24.4) * (1.0 - burnt)); o = over(o, heat(clamp(0.30 + 0.34 * uMark.z - 0.12 * m.b + 0.12 * h + 0.5 * smoothstep(0.16, 0.0, lead), 0.0, 1.0)), m.r * on * gap * min(1.0, uMark.z * 1.4) * (1.0 - 0.3 * m.b) * (1.0 - burnt)); }
    o = over(o, mix(uPal[0] * 1.4, uPal[1], 0.6), exp(-abs(r / uMark.x - 0.95) * 9.0) * 0.30 * uGlow * uMark.y * uMark.z * (1.0 - uMark.w));
  }
  if (uWave.y > 0.0) { float d = mix(max(abs(p.x), abs(p.y)), r, uRound) - uWave.x, glow = exp(-abs(d) * (d > 0.0 ? 1.5 : 0.55)); o.rgb += mix(uPal[1], uPal[2], glow) * glow * uWave.y * 0.28 * uGlow; vec2 c = floor(p / uWave.z + 0.5), f = abs(fract(p / uWave.z + 0.5) - 0.5); float edge = smoothstep(0.40, 0.47, max(f.x, f.y)); o = over(o, heat(0.42 * uWave.y), edge * smoothstep(-5.0, 0.0, d) * step(d, 0.0) * uWave.y * 0.8); } // 물마루 뒤로 땅의 칸이 드러났다 식는다
  if (uPit.x > 0.0 && vLow > 0.2 && r < uReach) { // 구덩이의 벽: 칸 사이로 녹은 금이 비치고, 칸마다 다른 때에 식는다
    vec2 q = p / uPit.z + 0.5, c = floor(q), f = abs(fract(q) - 0.5); float w = max(fwidth(q.x), fwidth(q.y)), far = smoothstep(0.35, 1.3, w), h = hash2(c + 7.3), left = clamp(uPit.x * 1.6 - h * 0.6, 0.0, 1.0), seam = mix(smoothstep(0.34, 0.44, max(f.x, f.y)), 0.45, far), cell = step(0.80, hash2(c + 3.1)) * 0.9;
    if (uTame.x > 0.0) o = over(o, heat(0.17), 0.7 * left * smoothstep(0.2, 1.5, vLow)); // 칸 속까지 옅게 달아 있다. 테두리만 밝으면 화면이 흔들릴 때마다 깜빡인다
    o = over(o, heat(0.16 + 0.46 * left * mix(0.75, 1.0, h)), max(seam, cell) * left * smoothstep(0.2, 1.5, vLow)); }
  if (uTame.x > 0.0) o *= smoothstep(0.2, 1.0, length(vW - cameraPosition) / uTame.x); // 구덩이 벽을 스치는 카메라 코앞에서 화면을 덮지 않는다
  color = o * smoothstep(uSpan, uSpan * 0.86, r) * (1.0 - 0.82 * max(onWarn(vW.xz), seeWarn(vW))); // 구덩이 속의 빛은 그 위에 떠 있는 예고에게도 비킨다
  if (color.a < 0.003 && max(color.r, color.g) < 0.004) discard;
}
#endif
