/* 숨는 풀숲. 앞에 field-land의 공통 부분(COMMON, SPELL)이, 끝에는 색 맞춤(OUT)이 붙는다 */
varying vec3 vC, vW;
varying vec2 vK;

void main() {
  vec3 v = normalize(vW - cameraPosition);
  float through = pow(max(0.0, dot(v, S)), 3.0); // 해를 등진 이삭이 비친다
  vec3 light = vec3(0.22, 0.30, 0.46) * (0.30 + 0.70 * vK.x) + SUNC * vK.y * (0.16 + 0.40 * vK.x + through * vK.x * 0.9) + spell(vW, vec3(0.0, 1.0, 0.0)) * 1.3;
  gl_FragColor = vec4(air(bladePaint(vC * light, vW, vK.x), vW), 1.0);
  //OUT
}
