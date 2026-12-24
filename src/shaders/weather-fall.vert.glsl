/* 온 하늘에서 내리는 것: 빗줄기, 눈송이, 모래바람. 조각 하나가 얇은 판 하나다. 앞에 COMMON이 붙는다
   카메라 둘레의 네모난 상자를 돌려 쓴다: 상자 밖으로 나간 조각은 반대쪽에서 다시 들어온다
   position: x -1~1, y 0~1. iA: 자리 셋과 씨앗 (0~1)
   uKind: 0 비, 1 눈, 2 모래바람. uMany: 짙기 0~1 */
attribute vec4 iA;
uniform float uKind, uMany;
varying vec4 vK;

void main() {
  vec3 box = uKind > 1.5 ? vec3(34.0, 9.0, 34.0) : vec3(28.0, 16.0, 28.0), move;
  float len, thick;
  if (uKind < 0.5) { move = vec3(uBlow.x * 1.6, -(20.0 + iA.w * 7.0), uBlow.y * 1.6); len = 0.9 + iA.w * 0.8; thick = 0.010; }
  else if (uKind < 1.5) { move = vec3(uBlow.x * 1.1, -(1.0 + iA.w * 0.9), uBlow.y * 1.1); len = 0.08 + iA.w * 0.09; thick = len * 0.5; }
  else { move = vec3(uBlow.x * (7.0 + iA.w * 4.0), -0.5, uBlow.y * (7.0 + iA.w * 4.0)); len = 0.8 + iA.w * 1.8; thick = 0.022; }
  vec3 low = vec3(cameraPosition.x - box.x * 0.5, uKind > 1.5 ? 0.0 : cameraPosition.y - box.y * 0.4, cameraPosition.z - box.z * 0.5), p = low + mod(iA.xyz * box + move * uTime - low, box);
  if (uKind > 0.5 && uKind < 1.5) p += vec3(sin(uTime * 0.9 + iA.w * 40.0), 0.0, cos(uTime * 0.7 + iA.x * 40.0)) * 0.35;
  if (uKind > 1.5) p.y += sin(p.x * 0.35 + p.z * 0.3 + uTime * 1.5) * 0.4;
  vec3 v = p - cameraPosition, d = normalize(move);
  if (uKind > 0.5 && uKind < 1.5) d = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float l = length(v), edge = max(abs(v.x) / box.x, abs(v.z) / box.z) * 2.0;
  vec3 side = normalize(cross(d, v) + 1e-5), w = p + d * (position.y - 0.5) * len + side * position.x * max(thick, l * (uKind < 1.5 && uKind > 0.5 ? 0.0024 : uKind > 1.5 ? 0.0016 : 0.0008));
  float on = step(iA.w, uMany) * smoothstep(0.7, 2.4, l) * smoothstep(1.0, 0.8, edge) * step(-0.05, p.y);
  vK = vec4(position.x, position.y * 2.0 - 1.0, uKind, on * (0.55 + 0.45 * iA.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
