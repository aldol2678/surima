/* 기둥 위의 화살: 넘어질 쪽을 가리킨다. 앞에 COMMON이 붙는다
   position: +z가 가리키는 쪽인 화살(m). aN: 면의 방향, aHull: 1이면 어두운 테두리
   iA: 기둥 꼭대기의 자리와 크기, iB: 가리키는 쪽(x, z)·깜박임·기둥의 반폭, iC: 색 */
attribute vec3 aN, iC;
attribute float aHull;
attribute vec4 iA, iB;
varying vec4 vC;

void main() {
  mat4 vp = projectionMatrix * viewMatrix;
  vec2 d = iB.xy; float near = dot(d, normalize(cameraPosition.xz - iA.xz + 1e-4)); // 1이면 내 쪽으로, -1이면 먼 쪽으로 넘어진다
  float up = projectionMatrix[1][1] > projectionMatrix[0][0] ? max(0.0, -near) : 0.0, most = 0.46 - 0.40 * up; // 화면에서 가장 높은 자리(-1~1). 넓은 화면은 위쪽에 판이 있어, 위로 뻗을 화살은 더 낮게 둔다
  // 꼭대기가 화면 위로 벗어나면 화면에 들어올 때까지 기둥을 따라 내려온다. 높이마다 자를 수 있게 한 줄로 푼다: (a.y + h·u.y) = most·(a.w + h·u.w)
  vec4 a = vp * vec4(iA.x, 0.0, iA.z, 1.0), u = vp * vec4(0.0, 1.0, 0.0, 0.0);
  float top = iA.y + 0.75, k = u.y - most * u.w, fit = (most * a.w - a.y) / (abs(k) < 1e-4 ? 1e-4 : k), y = a.w > 0.0 && k > 0.0 ? clamp(fit, min(2.0 - 1.1 * up, top), top) : top;
  float far = length(vec3(iA.x, y, iA.z) - cameraPosition), size = iA.w * clamp(far * 0.075, 0.62, 2.2) * (1.0 + 0.16 * iB.z * sin(uTime * 14.0)); // 멀어도 알아볼 만큼
  // 보는 줄과 나란히 넘어지면 촉이나 꽁무니만 보인다. 그만큼 세워서 내 쪽이면 아래로, 먼 쪽이면 위로 뻗은 화살로 보이게 한다
  float tilt = 0.25 + near * abs(near) * (near > 0.0 ? 0.95 : 1.15), c = cos(tilt), s = sin(tilt);
  vec3 p = position * size, n = aN; p.z += iB.w * 0.7 + size * 0.14 * sin(uTime * 7.0); // 앞뒤로 까딱인다
  p = vec3(p.x, p.y * c - p.z * s, p.z * c + p.y * s); n = vec3(n.x, n.y * c - n.z * s, n.z * c + n.y * s);
  vec3 w = vec3(iA.x + d.x * p.z + d.y * p.x, y + p.y, iA.z + d.y * p.z - d.x * p.x), wn = vec3(d.x * n.z + d.y * n.x, n.y, d.y * n.z - d.x * n.x);
  float lit = 0.62 + 0.30 * max(0.0, wn.y) + 0.26 * abs(dot(wn, normalize(cameraPosition - w)));
  vC = vec4(mix(mix(iC * lit, vec3(1.0, 0.95, 0.80), 0.35 * iB.z * (0.5 + 0.5 * sin(uTime * 14.0))), vec3(0.055, 0.02, 0.015), aHull), 1.0);
  gl_Position = vp * vec4(w, 1.0);
  gl_Position.z = gl_Position.z * 0.02 - gl_Position.w * 0.97; // 앞뒤 차례는 지키면서 맨 앞에 그린다: 비와 옆 기둥에 가리지 않는다
}
