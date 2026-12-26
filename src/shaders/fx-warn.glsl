/* 적의 예고 비켜 주기.
   onWarn: 예고 위에 선 만큼(0~1). seeWarn: 화면에서 예고를 가리는 만큼(0~1). 카메라에서 이 점을 지나 땅에 닿는 곳을 본다: 예고 앞에 솟은 기둥도 알아챈다.
   우리 그림이 그만큼 옅어진다. 테두리는 많이, 안쪽은 조금 */
uniform vec4 uKeep[KEEP]; uniform float uKeepR[KEEP]; // 적의 예고가 놓인 자리: 줄의 두 끝(xz)과 반지름. 반지름 0은 없음
uniform vec2 uKeepOn; // 예고의 수, 바닥 높이
float farWarn(int i, vec2 p) { vec2 a = p - uKeep[i].xy, d = uKeep[i].zw - uKeep[i].xy; return length(a - d * clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0)); }
float onWarn(vec2 p) { float k = 0.0; if (uKeepOn.x < 0.5) return k; for (int i = 0; i < KEEP; i++) { if (float(i) >= uKeepOn.x) break; float r = uKeepR[i]; k = max(k, smoothstep(r + 0.5, r - 0.1, farWarn(i, p))); } return k; }
float seeWarn(vec3 w) {
  float up = cameraPosition.y - w.y, k = 0.0; if (uKeepOn.x < 0.5 || up < 0.05) return k;
  vec2 g = cameraPosition.xz + (w.xz - cameraPosition.xz) * (cameraPosition.y - uKeepOn.y) / up;
  for (int i = 0; i < KEEP; i++) { if (float(i) >= uKeepOn.x) break; float r = uKeepR[i], d = farWarn(i, g); k = max(k, max(smoothstep(0.42, 0.16, abs(d - r + 0.04)), 0.5 * step(d, r))); }
  return k;
}
