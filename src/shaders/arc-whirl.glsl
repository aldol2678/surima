/* 나선의 땅 한 장: 판정 반지름의 둘레, 구멍으로 감겨 드는 줄, 갈라지는 금, 방출의 물결, 그릇의 비탈을 따라 흘러내리는 빛
   땅의 자리마다 두 값을 센다. arm = 각 + SPIN·ln(거리)는 끌려가는 길을 따라 변하지 않고, tide = (거리/r)² + 시각·RATE는 끌려가는 것과 함께 움직인다. 그래서 줄을 따라 흐르는 빛은 게임이 적을 끄는 바로 그 빠르기다
     uGround: 땅이 어두워진 정도, 나선의 밝기, 금이 벌어진 정도, 둘레의 밝기 / uShock: 물결의 반지름, 세기, 비탈에 남은 빛, 본디 땅의 높이 / uArms: 나선의 갈래 수 */
#ifdef VERT
in vec2 position; uniform vec3 uAt; uniform vec4 uShock; uniform float uSpan; out vec2 vM; out vec3 vW; out float vLow;
void main() { float a = position.x * TAU, r = (position.y * position.y * 0.35 + position.y * 0.65) * uSpan; vec2 m = vec2(sin(a), cos(a)) * r, p = uAt.xz + m; vM = m; vec3 w = vec3(p.x, groundAt(p) + 0.07, p.y); vLow = uShock.w - w.y; vW = w; w += normalize(cameraPosition - w) * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }
#else
in vec2 vM; in vec3 vW; in float vLow; uniform vec4 uGround, uShock; uniform float uSpan, uArms; out vec4 color;
/* 줄 하나: 폭 w(m)의 띠를 네모 토막으로 끊는다 */
float band(float x, float w, float px) { return smoothstep(w + px, w - px, abs(x)); }
void main() {
  float R = uNight.x, d = length(vM), px = 0.75 * max(length(dFdx(vM)), length(dFdy(vM))), inside = smoothstep(R + px, R - px, d), u = d / R, wa = atan(vM.x, vM.y), arm = (wa + SPIN * log(max(d, 0.05))) / TAU, tide = u * u + uT * RATE; vec4 o = vec4(0.0);
  /* 밤이 땅에 고인다. 가운데로 갈수록 짙고, 판정 반지름 밖으로는 번지지 않는다 */
  o = over(o, uPal[0] * 0.05, uGround.x * inside * mix(0.92, 0.46, smoothstep(0.0, 1.0, u)));
  if (uGround.z > 0.0) { // 금: 나선을 따라 비틀린 땅의 갈라짐. 가운데에서 둘레로 번진다. 각이 한 바퀴를 넘는 곳에 이음매가 없도록 무늬는 한 바퀴에 정수 번 되풀이하고, 밉맵을 고르지 않는다
    vec2 q = vec2(arm * 16.0, log(max(d, 0.4)) * 2.3); float n = textureLod(uNoise, q * vec2(0.125, 0.16) + 0.13, 0.0).r, n2 = textureLod(uNoise, q * vec2(0.25, 0.41) + 0.57, 0.0).g, rift = abs(n - 0.5) + 0.35 * abs(n2 - 0.5), w = 0.034 * uGround.z, reach = smoothstep(uGround.z * 1.15, uGround.z * 1.15 - 0.25, u), soft = fwidth(rift);
    float core = smoothstep(w + soft, w - soft * 0.5, rift) * reach, glow = exp(-rift * 26.0) * reach; o = over(o, uPal[0] * 1.2, glow * 0.75 * uGround.z * inside); o = over(o, heat(0.30 + 0.30 * uGround.z), core * inside); }
  if (uGround.y > 0.0) { // 감겨 드는 줄: 굵은 줄 하나에 가는 줄 둘. 바깥에서 안으로 갈수록 가늘고 밝다
    float x = fract(arm * uArms) - 0.5, id = mod(floor(arm * uArms), uArms), gap = d * TAU / uArms / sqrt(1.0 + SPIN * SPIN), wide = 0.26 * R / 14.0 * (0.45 + 0.75 * u), one = band(x * gap, wide, px), two = band((abs(x) - 0.27) * gap, wide * 0.32, px);
    float run = fract(tide * 2.2 + hash1(id) * 7.0), cut = step(0.16, fract(tide * 17.0 + hash1(id + 3.0))), join = max(smoothstep(0.02, 0.10, px / R * 14.0), smoothstep(0.16, 0.30, R / (34.0 * max(u, 0.04) * length(vW - cameraPosition)))), beat = pow(run, 2.2), fade = smoothstep(0.02, 0.12, u) * inside, e = uGround.y * (0.30 + 0.70 * beat); vec3 c = heat(clamp(0.18 + 0.62 * e + 0.20 * (1.0 - u), 0.0, 1.0)); // 빛의 머리가 앞서고 꼬리가 따른다. 토막은 가운데로 갈수록 길어진다. 한 토막이 눈앞을 크게 가리는 자리에서는 이어 붙인다(1초에 여덟 번쯤 지나가 번쩍임이 된다)
    o = over(o, mix(uPal[0] * 1.3, uPal[1], 0.4), exp(-abs(x) * gap * 1.7) * 0.34 * uGlow * e * fade); o = over(o, c, one * mix(cut, 0.8, join) * min(1.0, 0.25 + e) * fade * min(1.0, uGround.y * 1.5)); o = over(o, heat(0.34 + 0.3 * e), two * (0.30 + 0.55 * e) * fade * min(1.0, uGround.y * 1.5)); }
  if (uGround.w > 0.0) { // 둘레: 바깥 끝이 정확히 판정 반지름이다. 끌림과 같은 쪽으로 도는 이가 안쪽에 선다. 한 자리를 1초에 세 번 넘게 지나지 않는 빠르기다
    float w = 0.17 * max(R / 14.0, 0.45), a = wa / TAU, n = floor(R * 5.0), tooth = step(0.42, fract(a * n - uT * 0.5 * n / R)), big = step(0.86, fract(a * floor(uArms) + uT * 0.05)), rim = band(d - (R - w), w, px), teeth = band(d - (R - 3.9 * w), w * 0.95, px) * tooth, hook = band(d - (R - 6.4 * w), w * 1.6, px) * big, e = uGround.w;
    o = over(o, mix(uPal[0] * 1.3, uPal[1], 0.5), exp(-abs(d - R + w) * 1.9) * 0.40 * uGlow * e * smoothstep(R + 1.2, R, d)); o = over(o, heat(clamp(0.45 + 0.35 * e, 0.0, 1.0)), max(max(rim, teeth * 0.85), hook) * min(1.0, e * 1.35)); }
  if (uShock.y > 0.0) { float x = d - uShock.x, back = exp(-max(-x, 0.0) * 0.42) * step(x, 0.0), lip = band(x + 0.35, 0.35 + 0.3 * uShock.y, px); o = over(o, mix(uPal[1], uPal[2], back), back * back * 0.75 * uShock.y * inside); o = over(o, uPal[3], lip * min(1.0, uShock.y * 1.4) * inside); } // 물결은 둘레에서 멎는다
  if (uShock.z > 0.0 && vLow > -1.9) { // 비탈에 남은 나선: 삼킨 자리가 식으며, 흙과 함께 빛이 아래로 흘러내린다
    float x = fract(arm * uArms * 2.0) - 0.5, id = mod(floor(arm * uArms * 2.0), uArms * 2.0), gap = d * TAU / (uArms * 2.0) / sqrt(1.0 + SPIN * SPIN), run = fract(u * u * 1.6 + uT * 0.22 + hash1(id) * 5.0), left = clamp(uShock.z * 1.5 - 0.5 * hash1(id + 9.0), 0.0, 1.0), on = band(x * gap, 0.10 * R / 14.0, px) * step(0.5, run + 0.25 * hash1(floor(u * 40.0) + id)) * smoothstep(1.0, 0.86, u);
    o = over(o, mix(uPal[0] * 1.2, uPal[1], 0.3), exp(-u * 3.2) * 0.50 * uShock.z * uGlow); o = over(o, heat(0.16 + 0.44 * left * run), on * left * 0.85); }
  if (uShock.x > 0.0) o *= smoothstep(2.0, 9.0, length(vW - cameraPosition)); // 반지름 안에 선 시전자는 꺼지는 땅과 함께 내려가고, 둘레와 물결이 렌즈를 스친다. 화면을 통째로 덮었다 열면 그것이 번쩍임이 된다
  color = o * smoothstep(uSpan, uSpan * 0.93, d) * (1.0 - 0.82 * max(onWarn(vW.xz), seeWarn(vW))); if (color.a < 0.003 && max(color.r, color.b) < 0.004) discard;
}
#endif
