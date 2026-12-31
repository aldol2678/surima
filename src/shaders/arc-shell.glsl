/* 방출의 충격파: 땅의 가운데에서 부푸는 반구. 판정 반지름에서 멎어 흩어진다. 가장자리만 밝고 안은 비치며, 네모 칸이 돋았다 꺼진다. uShell: 반지름, 세기, 흩어진 정도 */
#ifdef VERT
in vec2 position; uniform vec3 uAt; uniform vec4 uShell; out vec3 vN, vW; out vec2 vG;
void main() { float a = position.x * TAU, h = (position.y * 1.12 - 0.12) * 1.5707963; vN = vec3(sin(a) * cos(h), sin(h), cos(a) * cos(h)); vG = vec2(position.x * 56.0, position.y * 15.0); vW = uAt + vN * uShell.x; gl_Position = uShell.y > 0.002 ? projectionMatrix * viewMatrix * vec4(vW, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }
#else
in vec3 vN, vW; in vec2 vG; uniform vec3 uAt; uniform vec4 uShell; out vec4 color;
void main() {
  vec3 v = cameraPosition - vW; float l = length(v), rim = pow(1.0 - abs(dot(normalize(vN), v / l)), 2.6), out_ = smoothstep(0.75, 1.15, length(cameraPosition - uAt) / max(uShell.x, 0.1)); vec2 c = floor(vG), f = abs(fract(vG) - 0.5); float h = hash2(c), cell = step(max(f.x, f.y), 0.43) * step(uShell.z * 1.2, h + 0.1); // 카메라가 안에 들면 옅어진다
  float e = uShell.y * mix(0.12, 1.0, out_), a = (rim * (0.45 + 0.55 * cell) + 0.10 * cell * step(0.62, h)) * e; color = vec4(heat(clamp(0.35 + rim * 0.65, 0.0, 1.0)) * a, a * 0.35) * (1.0 - 0.8 * seeWarn(vW));
}
#endif
