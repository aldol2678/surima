/* 빗줄기. 아래가 밝고 위로 스러진다 */
varying vec3 vK;

void main() {
  float a = vK.z * (1.0 - vK.x) * (1.0 - vK.y * vK.y);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.62, 0.72, 0.84), a * 0.62);
  //OUT
}
