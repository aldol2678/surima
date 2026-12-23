/* 적의 예고 비켜 주기: 예고 위에 온 만큼(0~1)을 돌려준다. 우리 그림이 그만큼 옅어진다 */
uniform vec4 uKeep[4]; uniform float uKeepR[4]; // 적의 예고가 놓인 자리: 줄의 두 끝(xz)과 반지름. 반지름 0은 없음
float onWarn(vec2 p) { float k = 0.0; for (int i = 0; i < 4; i++) { float r = uKeepR[i]; if (r <= 0.0) continue; vec2 a = p - uKeep[i].xy, d = uKeep[i].zw - uKeep[i].xy; k = max(k, smoothstep(r + 0.5, r - 0.1, length(a - d * clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0)))); } return k; }
