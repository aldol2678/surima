/* 마법에 눌리고 그을리고 젖은 풀, 적의 예고 안에서 눕는 풀 (field-land.ts의 풀·들꽃, tall-grass.ts). 값은 src/vfx.ts가 준다 */
uniform vec4 uBentA[8], uBentB[8]; uniform float uBentOn; // A: 줄의 두 끝(xz), B: 반지름, 누운 만큼, 그을린 만큼, 젖은 만큼
uniform vec4 uKeep[6]; uniform float uKeepR[6]; uniform vec2 uKeepOn; // 예고의 자리와 수 (fx-warn.glsl과 같은 것)
float bentFar(vec4 l, vec2 p) { vec2 a = p - l.xy, d = l.zw - l.xy; return length(a - d * clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0)); }
float warned(vec2 p) { float k = 0.0; for (int i = 0; i < 6; i++) { if (float(i) >= uKeepOn.x) break; float r = uKeepR[i]; k = max(k, 1.0 - smoothstep(r - 0.05, r + 0.4, bentFar(uKeep[i], p))); } return k; }
/* x: 누운 만큼, y: 그을린 만큼, z: 젖은 만큼 */
vec3 bentAt(vec2 p) {
  vec3 o = vec3(0.0); if (uBentOn > 0.5) for (int i = 0; i < 8; i++) { float r = uBentB[i].x; if (r > 0.0) o = max(o, uBentB[i].yzw * smoothstep(r, r * 0.55, bentFar(uBentA[i], p))); }
  return o;
}
