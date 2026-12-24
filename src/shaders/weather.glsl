/* 날씨. field-land의 공통 부분(COMMON)에 붙어 땅·풀·물건·하늘이 함께 쓴다. 값은 src/rain-view.ts가 넣는다
   uWet: 주인공 둘레 96 m의 젖음(2 m가 한 점, 0~1), uWetAt: 그 지도의 모서리(m)
   uRain: 비가 내리는 원 x, z, 반지름과 세기(0~1), uGloom: 비 가까이 섰을 때 하늘이 흐린 정도 */
uniform sampler2D uWet;
uniform vec2 uWetAt;
uniform vec4 uRain;
uniform float uGloom;

float wetAt(vec2 p) { return texture2D(uWet, (p - uWetAt) / 96.0).r; }
// 구름이 가린 만큼. 비의 원보다 조금 넓다
float overcast(vec2 p) { return uRain.w * smoothstep(uRain.z * 2.1, uRain.z * 0.8, distance(p, uRain.xy)); }
vec3 dull(vec3 c) { return mix(c, dot(c, vec3(0.3, 0.55, 0.15)) * vec3(0.52, 0.62, 0.74), uGloom * 0.82); }
