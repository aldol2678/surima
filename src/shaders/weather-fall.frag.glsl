/* 빗줄기는 푸른 회색, 눈은 둥글고 희고, 모래바람은 누렇다 */
varying vec4 vK;

void main() {
  float a = vK.z > 0.5 && vK.z < 1.5 ? smoothstep(1.0, 0.45, length(vK.xy)) : (1.0 - abs(vK.x)) * (1.0 - vK.y * vK.y);
  a *= vK.w;
  if (a < 0.02) discard;
  gl_FragColor = vK.z < 0.5 ? vec4(0.60, 0.70, 0.82, a * 0.55) : vK.z < 1.5 ? vec4(0.95, 0.98, 1.05, a * 0.9) : vec4(1.0, 0.86, 0.58, a * 0.55);
  //OUT
}
