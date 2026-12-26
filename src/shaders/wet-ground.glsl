/* 젖은 땅. 마른 색 c를 받아 진흙의 색으로 바꾼다. 0.35부터 무르기 시작해 0.8이면 다 무르다 (rain-rules.ts의 soft)
   돌려주는 것: rgb 색, a 하늘을 비추는 정도 */
vec4 wetGround(vec3 c, vec2 p, float eye, float wet) {
  vec4 a = texture2D(uNoise, p * 0.19 + 0.37), b = texture2D(uNoise, p * 0.71);
  float soft = smoothstep(0.35, 0.8, wet), damp = smoothstep(0.02, 0.4, wet);
  c *= 1.0 - 0.46 * damp;
  vec3 mud = mix(vec3(0.070, 0.046, 0.030), vec3(0.135, 0.092, 0.058), b.r * 0.7 + a.g * 0.3);
  // 무른 땅: 흙이 풀을 덮고, 낮은 곳에 물이 고인다. 색을 못 가려도 반짝임과 얼룩으로 읽힌다
  float bare = soft * smoothstep(0.30, 0.52, a.r + b.g * 0.18), pool = soft * smoothstep(0.54, 0.62, a.b + (b.b - 0.5) * 0.16);
  c = mix(c, mud, bare * 0.86);
  c = mix(c, vec3(0.030, 0.034, 0.040), pool * 0.8);
  // 언 땅: 푸르고 흰 판. 갈라진 금이 비친다. 진흙과 헷갈리지 않게 밝다
  float ice = uLand.w * smoothstep(0.21, 0.35, wet), crack = smoothstep(0.035, 0.0, abs(a.g - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(b.b - 0.5));
  c = mix(c, mix(vec3(0.20, 0.40, 0.52), vec3(0.42, 0.62, 0.72), b.r) + crack * 0.22, ice * 0.92);
  return vec4(c, mix(damp * 0.10 + bare * 0.16 + pool * 0.62, 0.5, ice));
}
// 빗방울이 그리는 동그라미. 가까운 땅에만 그린다
float ripples(vec2 p, float eye) {
  float k = max(uRain.w * step(distance(p, uRain.xy), uRain.z), uSky.x) * (1.0 - uLand.w) * smoothstep(20.0, 8.0, eye);
  if (k <= 0.0) return 0.0;
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 u = p * (1.7 + float(i) * 0.9) + float(i) * 7.3, id = floor(u);
    vec4 h = textureLod(uNoise, (id + 0.5) * 0.1372, 0.0); // 칸마다 뛰는 자리라 밉맵을 쓰지 않는다
    float t = fract(uTime * 1.9 + h.r * 9.0), r = length(fract(u) - 0.5 - (h.gb - 0.5) * 0.4);
    sum += smoothstep(0.055, 0.0, abs(r - t * 0.36)) * (1.0 - t);
  }
  return sum * k;
}
