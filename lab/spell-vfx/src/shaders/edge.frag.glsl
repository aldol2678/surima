varying vec2 vP; varying vec3 vK;
void main() {
  /* 둥근 예고는 둘레를 모두, 길게 뻗은 예고는 두 옆줄만 두른다 (게임의 그림은 끝이 네모나다). 둥근 것은 안쪽도 조금 어둡게 받친다 */
  float r = vK.x, line = step(0.01, vK.y), d = mix(length(vP), abs(vP.x), line), in1 = mix(1.0, smoothstep(vK.y, vK.y - 0.6, abs(vP.y)), line), w = fwidth(d);
  float rim = smoothstep(r + 0.17 + w, r + 0.11, d) * smoothstep(r * 0.82 - w, r * 0.88, d), a = max(rim * 0.86, step(d, r) * 0.34 * (1.0 - line)) * in1 * vK.z;
  if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.085, 0.02, 0.03) * a, a);
}
