/* 파인 땅의 겉면. field-land의 땅 셰이더에 DUG를 켠 것(파인 8 m 묶음)에서만 쓴다. uNoise는 COMMON에 있다
   vSoil: 흙, 돌, 진흙, 식은 용암의 몫 / vMark: 그을음, 사라지거나 누운 풀 (모두 0~1) */
#ifdef DUG
varying vec4 vSoil;
varying vec2 vMark;
varying float vLow; // 파여서 낮아진 만큼(m). 솟았으면 양수

// 갈라진 금: 칸마다 하나씩 놓은 점들 사이의 경계
float cracks(vec2 p) {
  vec2 id = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), h = textureLod(uNoise, (id + g + 0.5) * 0.1372, 0.0).rg;
    float d = length(g + 0.15 + h * 0.7 - f);
    if (d < a) { b = a; a = d; } else b = min(b, d);
  }
  return b - a;
}
// path: 본디 풀이 없는 길의 몫. 길에는 누울 풀이 없다
vec3 dugSoil(vec3 c, vec2 p, float path) {
  p += max(vLow, 0.0) * vec2(1.5, 1.2); // 쌓은 흙의 가파른 옆면에서 무늬가 세로로 늘어지지 않게 한다
  vec4 a = texture2D(uNoise, p * 0.23), b = texture2D(uNoise, p * 0.9);
  float ragged = (a.r - 0.5) * 0.5 + (b.b - 0.5) * 0.3, damp = smoothstep(0.1, -1.0, vLow);
  // 누운 풀: 속이 드러나 옅은 빛으로 결이 진다
  c = mix(c, vec3(0.235, 0.205, 0.075) * (0.7 + 0.6 * texture2D(uNoise, vec2(p.x + p.y, (p.x - p.y) * 0.16) * 0.8).b), smoothstep(0.1, 0.95, vMark.y + ragged * 0.7) * 0.6 * (1.0 - path));
  vec3 dirt = mix(vec3(0.27, 0.165, 0.085), vec3(0.155, 0.088, 0.047), damp) * (0.72 + 0.56 * b.b);
  dirt *= mix(vec3(1.0), vec3(0.86, 0.66, 0.42), smoothstep(0.08, 0.5, vLow)); // 갓 쌓은 흙은 붉고 짙다. 그늘의 푸른 빛에 돌처럼 보이지 않는다
  dirt = mix(dirt, vec3(0.33, 0.29, 0.24), smoothstep(0.80, 0.86, b.a) * 0.5 * (1.0 - 0.7 * smoothstep(0.08, 0.5, vLow))); // 흙에 박힌 잔돌
  float slab = cracks(p * 1.35);
  vec3 stone = mix(vec3(0.20, 0.19, 0.185), vec3(0.37, 0.335, 0.29), a.b) * (0.7 + 0.5 * b.r) * mix(0.42, 1.0, smoothstep(0.02, 0.12, slab));
  float bare = smoothstep(0.28, 0.55, dot(vSoil, vec4(1.0)) + ragged * 0.55);
  c = mix(c, dirt, bare);
  c = mix(c, stone, smoothstep(0.35, 0.65, vSoil.y + ragged * 0.7));
  // 그을음: 가장자리가 들쭉날쭉하고, 가운데로 갈수록 검다
  float soot = smoothstep(0.14, 0.62, vMark.x + ragged * 0.6);
  c = mix(c, vec3(0.021, 0.018, 0.017) * (0.7 + 0.7 * b.r), soot * mix(0.90, 0.88, bare));
  // 식은 용암: 검은 돌이 거북등처럼 갈라지고, 금 속은 아직 검붉다
  float rock = smoothstep(0.32, 0.6, vSoil.w + ragged * 0.5);
  if (rock > 0.0) {
    float crust = cracks(p * 1.05 + a.rg * 0.35);
    c = mix(c, mix(vec3(0.115, 0.018, 0.008), mix(vec3(0.030, 0.028, 0.034), vec3(0.075, 0.068, 0.074), b.r), smoothstep(0.015, 0.10, crust)), rock);
  }
  return c;
}
float dugFacet() { return 0.25; } // 0.25 m 칸은 면을 살리면 얼룩져 보인다
float dugWet() { return vSoil.z * 0.95; }
float dugBase(float y) { return y - vLow; }
#else
vec3 dugSoil(vec3 c, vec2 p, float path) { return c; }
float dugFacet() { return 0.75; }
float dugWet() { return 0.0; }
float dugBase(float y) { return y; }
#endif
