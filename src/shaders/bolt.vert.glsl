/* 번개 줄: 두 점을 잇는 들쭉날쭉한 띠. 앞에 COMMON이 붙는다
   position: x는 줄을 따라 0~1, y는 띠의 옆 -1~1
   iA: 시작과 씨앗 (씨앗이 음수면 미리 보기: 덜 꺾이고 떨지 않는다), iB: 끝과 반폭(m), iC: 색과 짙기 */
attribute vec4 iA, iB, iC;
varying vec4 vC;
varying vec2 vP;
varying float vCalm;

float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  float t = position.x, side = position.y, calm = step(iA.w, 0.0), seed = abs(iA.w) * 91.7 + (1.0 - calm) * floor(uTime * 22.0) * 13.3; // 한 줄기는 1/22초마다 모양이 바뀐다
  vec3 a = iA.xyz, d = iB.xyz - a; float len = length(d) + 1e-4; vec3 u = d / len;
  vec3 p1 = normalize(cross(u, abs(u.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), p2 = cross(u, p1);
  float k = floor(t * 12.0 + 0.5), amp = min(0.75, len * 0.085) * sin(t * 3.14159) * mix(1.0, 0.22, calm); // 두 끝은 제자리에 붙어 있다
  vec3 p = a + d * t + (p1 * (h1(seed + k) - 0.5) + p2 * (h1(seed + k + 40.0) - 0.5)) * 2.0 * amp;
  vec3 s = normalize(cross(u, normalize(cameraPosition - p)) + 1e-5);
  float far = length(cameraPosition - p), w = iB.w * clamp(far * 0.05, 0.7, 2.6); // 멀어도 실처럼 가늘어지지 않는다
  p += s * side * w;
  vC = iC; vP = vec2(side, t); vCalm = calm;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
