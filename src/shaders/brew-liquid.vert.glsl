/* 가마솥의 물: 납작한 원판. 끓을수록 겉이 울렁인다 */
uniform float uTime, uBoil, uKick;
varying vec2 vP;

void main() {
  vP = position.xz;                       // 원판의 가운데가 0, 가장자리가 1
  float r = length(vP), wave = sin(r * 9.0 - uTime * 7.0) * uKick * (1.0 - r) + sin(vP.x * 6.0 + uTime * 2.3) * sin(vP.y * 5.0 - uTime * 1.9) * 0.35 * uBoil;
  vec3 p = position; p.y += wave * 0.09 * (1.0 - r * r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
