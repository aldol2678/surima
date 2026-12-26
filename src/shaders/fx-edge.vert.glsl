/* 적의 예고를 받쳐 주는 짙은 테두리: 우리 효과가 그 자리를 덮는 동안에만 나온다 */
attribute vec4 iA; // 한끝 x, 높이, 한끝 z, 쓰는 중이면 지금 시각
attribute vec4 iB; // 다른 끝 x, z, 반지름, 짙음
varying vec2 vP; varying vec3 vK;
void main() {
  if (iA.w < -1e5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 a = iA.xz, d = iB.xy - a; float l = length(d); vec2 f = l > 0.01 ? d / l : vec2(0.0, 1.0), s = vec2(f.y, -f.x); float wide = iB.z + 0.4;
  vP = vec2(position.x * wide, position.y * (l * 0.5 + wide)); vK = vec3(iB.z, l * 0.5, iB.w); vec2 p = a + d * 0.5 + s * vP.x + f * vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, iA.y + dugAt(p), p.y, 1.0);
}
