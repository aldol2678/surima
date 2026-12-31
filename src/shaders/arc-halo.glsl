/* 달무리: 달 뒤의 하늘에 계단처럼 번지는 네모 칸의 빛. 둘레의 하늘을 남빛으로 가라앉혀 달이 떠 보이게 한다
   uHalo: 가운데·반지름, uHaloK: 짙기, 빛, 번져 나가는 테(0~1), 달의 반지름(몫) */
#ifdef VERT
in vec2 position; uniform vec4 uHalo; out vec2 vP; out vec3 vW;
void main() { vec4 v = viewMatrix * vec4(uHalo.xyz, 1.0); vP = position; v.xyz += normalize(v.xyz) * uHalo.w * 0.42; v.xy += position * uHalo.w; vW = worldOf(v.xyz); gl_Position = projectionMatrix * v; }
#else
in vec2 vP; in vec3 vW; uniform vec4 uHaloK; out vec4 color;
void main() {
  vec2 c = floor(vP * 30.0) + 0.5; float r = length(c) / 30.0, h = hash2(c), s = r + (h - 0.5) * 0.035; if (s > 1.0) discard; float in0 = uHaloK.w, band = floor((s - in0) / (1.0 - in0) * 7.0) / 7.0, fall = clamp(1.0 - band, 0.0, 1.0); vec4 o = vec4(0.0); // 일곱 계단
  o = over(o, uStone * 0.75, (0.62 * fall * fall + 0.1 * fall) * uHaloK.x); float g = pow(fall, 3.0), ring = step(abs(s - 0.60), 0.018) * 0.35 + step(abs(s - uHaloK.z), 0.03) * step(0.001, uHaloK.z) * (1.0 - uHaloK.z) * 1.4;
  o = over(o, mix(uPal[0] * 1.2, uPal[1], g), g * 0.62 * uHaloK.y * uGlow); o = over(o, mix(uPal[1], uPal[2], 0.4), ring * uHaloK.y * 0.75 * (0.6 + 0.4 * h)); color = o * (1.0 - 0.8 * seeWarn(vW));
}
#endif
