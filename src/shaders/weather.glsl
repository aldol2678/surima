/* 날씨. field-land의 공통 부분(COMMON)에 붙어 땅·풀·물건·하늘이 함께 쓴다
   마법으로 내린 비: 값은 src/rain-view.ts가 넣는다
     uWet: 주인공 둘레 96 m의 젖음(2 m가 한 점, 0~1), uWetAt: 그 지도의 모서리(m)
     uRain: 비가 내리는 원 x, z, 반지름과 세기(0~1), uGloom: 비 가까이 섰을 때 하늘이 흐린 정도
   오늘의 날씨: 값은 src/weather-view.ts가 넣는다
     uSky: 하늘에 든 비, 가뭄, 강풍, 한파 (0~1), uLand: 땅의 젖음, 마름, 바람, 서리 (0~1). 하늘이 먼저 바뀌고 땅이 뒤따른다
     uBlow: 풀이 눕는 쪽과 세기, uSun: 햇빛의 색 */
uniform sampler2D uWet;
uniform vec2 uWetAt, uBlow;
uniform vec4 uRain, uSky, uLand;
uniform vec3 uSun;
uniform float uGloom;
#define SUNC uSun

float wetAt(vec2 p) { return max(texture2D(uWet, (p - uWetAt) / 96.0).r, uLand.x); }
// 언 땅 0~1: 서리가 내린 날의 젖은 곳
float iceAt(vec2 p) { return uLand.w * smoothstep(0.21, 0.35, wetAt(p)); }
// 구름이 가린 만큼. 비의 원보다 조금 넓다
float overcast(vec2 p) { return uRain.w * smoothstep(uRain.z * 2.1, uRain.z * 0.8, distance(p, uRain.xy)); }
// 해를 가린 정도
float veil() { return clamp(uSky.x + uSky.z * 0.55 + uSky.w * 0.7, 0.0, 1.0); }
vec3 dull(vec3 c) {
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, l * vec3(1.22, 0.98, 0.62) + vec3(0.05, 0.03, 0.0), uSky.y * 0.55);
  c = mix(c, l * vec3(1.00, 0.80, 0.54) + vec3(0.05, 0.035, 0.015), uSky.z * 0.8);
  c = mix(c, l * vec3(0.74, 0.90, 1.12) + vec3(0.10, 0.13, 0.17), uSky.w * 0.86);
  return mix(c, l * vec3(0.52, 0.62, 0.74), max(uGloom * 0.82, uSky.x * 0.86));
}
// 철이 바뀐 듯한 땅과 잎의 색. k: 눈이 쌓이는 정도 (위를 보는 면이 1)
vec3 season(vec3 c, float k) {
  float l = dot(c, vec3(0.35, 0.5, 0.15));
  c = mix(c, vec3(1.75, 1.20, 0.42) * l + vec3(0.03, 0.018, 0.0), uLand.y * 0.78);
  return mix(c, vec3(0.50, 0.60, 0.72) + l * 0.5, uLand.w * k);
}
