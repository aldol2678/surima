/* 모든 효과가 함께 쓰는 것: 세상의 빛, 마법의 빛, 주인공을 가리지 않기 */
uniform float uTime;
uniform vec3 uAmb, uSun, uSunC;   // 하늘빛, 해 쪽, 햇빛 (화면 색의 배수)
uniform vec4 uL[4]; uniform vec3 uLc[4]; // 마법의 빛 (게임과 같은 묶음)
uniform vec4 uHero;               // 주인공 가슴, w: 가리지 않을 반지름
uniform vec2 uRowK[ROWS];         // 색띠마다: 빛을 받는 정도, 스스로 빛나기 시작하는 뜨거움

vec3 spellLight(vec3 p, vec3 n, float wrap) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.01, k = max(0.0, 1.0 - l / uL[i].w); c += uLc[i] * k * k * (wrap + (1.0 - wrap) * max(0.0, dot(n, d / l))); }
  return c;
}
/* 카메라와 주인공 사이에 온 효과는 비쳐 보인다. 코앞에 온 것도 옅어진다 */
float clearView(vec3 p, float size) {
  vec3 h = uHero.xyz - cameraPosition, v = p - cameraPosition; float l = length(h) + 0.001, t = dot(v, h) / l, far = length(v);
  float q = length(v - h / l * t) / (uHero.w * clamp(t / l, 0.25, 1.0) + size * 0.55);
  float front = smoothstep(l + 0.9, l - 0.3, t) * step(0.0, t);
  return mix(1.0, mix(0.1, 1.0, smoothstep(0.45, 1.25, q)), front) * smoothstep(0.5, 2.4 + size, far);
}
