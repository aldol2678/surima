/* 마법 구슬: 솥에서 떠오르는 완성된 마법. 겉이 살아 있는 것처럼 울렁이고, 모루 위에서 달궈지면(uHeat) 더 크게 떤다 */
uniform float uTime, uHeat, uWobble;
varying vec3 vN, vV, vL;

void main() {
  vec3 n = normalize(normal), p = position;
  float w = sin(p.x * 9.0 + uTime * 3.1) * sin(p.y * 8.0 - uTime * 2.3) * sin(p.z * 7.0 + uTime * 2.7);
  p += n * w * (0.035 * uWobble + 0.05 * uHeat);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz); vL = position;
  gl_Position = projectionMatrix * mv;
}
