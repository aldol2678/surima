// 적의 예고 비켜 주기. 바닥 표시는 수직으로, 솟은 효과는 시선을 연장해 예고와 겹치는지 본다.
uniform vec4 uKeep[KEEP];
uniform float uKeepR[KEEP], uKeepHeight[KEEP];
uniform vec2 uKeepOn;
float farWarn(int i, vec2 p) {
  vec2 a = p - uKeep[i].xy, d = uKeep[i].zw - uKeep[i].xy;
  return length(a - d * clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0));
}
float onWarn(vec2 p) {
  float k = 0.0;
  for (int i = 0; i < KEEP; i++) {
    if (float(i) >= uKeepOn.x) break;
    k = max(k, 1.0 - smoothstep(-0.1, 0.5, farWarn(i, p) - uKeepR[i]));
  }
  return k;
}
float seeWarn(vec3 w) {
  float up = cameraPosition.y - w.y, k = 0.0;
  if (uKeepOn.x < 0.5 || up < 0.05) return k;
  vec2 ray = (w.xz - cameraPosition.xz) / up;
  for (int i = 0; i < KEEP; i++) {
    if (float(i) >= uKeepOn.x) break;
    vec2 g = cameraPosition.xz + ray * (cameraPosition.y - uKeepHeight[i]);
    float d = farWarn(i, g) - uKeepR[i];
    k = max(k, max(1.0 - smoothstep(0.16, 0.42, abs(d + 0.04)), 0.62 * step(d, 0.0)));
  }
  return k;
}
