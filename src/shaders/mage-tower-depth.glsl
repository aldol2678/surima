/* 마탑이 함께 쓰는 것: 그리는 거리 밖에서도 잘리지 않는 깊이와, 멈추는 흐림. 식은 src/mage-tower-rules.ts의 depth, hazeCap과 같다
   uFar: 카메라의 near, far, 깊이를 눌러 담기 시작하는 거리 */
uniform vec3 uFar;
uniform vec3 uHazeCap; // 밑의 상한, 꼭대기의 상한, 탑의 높이
float towerNdc(float d) {
  float a = (uFar.y + uFar.x) / (uFar.y - uFar.x), b = 2.0 * uFar.y * uFar.x / (uFar.y - uFar.x), z0 = a - b / uFar.z;
  return d <= uFar.z ? a - b / max(d, uFar.x) : z0 + (0.999995 - z0) * (1.0 - uFar.z / d);
}
// 다른 것과 같은 흐림이되 cap에서 멈춘다
vec3 towerAir(vec3 c, vec3 w, float cap) {
  vec3 v = w - cameraPosition; float l = length(v) + 0.001; vec3 d = v / l; float f = 1.0 - exp(-pow(l * uHaze, 1.4));
  return mix(c, skyAt(normalize(vec3(d.x, max(d.y, 0.0) * 0.5 + 0.03, d.z))) * 0.94, min(f, cap));
}
float towerCap(float y) { return mix(uHazeCap.x, uHazeCap.y, clamp(y / uHazeCap.z, 0.0, 1.0)); }
