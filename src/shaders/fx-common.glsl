/* 모든 마법 그림이 함께 쓰는 것: 세상의 빛, 마법의 빛, 바람, 파인 땅의 높이, 주인공을 가리지 않기 */
uniform float uTime;
uniform vec3 uAmb, uSun, uSunC;   // 하늘빛, 해 쪽, 햇빛 (화면 색의 배수)
uniform vec2 uGain;               // x: 스스로 빛나는 색에 곱하는 값 (밤에 낮춘다), y: 빛을 받는 색이 이보다 어두워지지 않는다
uniform vec2 uBlow;               // 바람이 가벼운 것을 미는 빠르기 (m/s)
uniform vec4 uL[4]; uniform vec3 uLc[4]; // 마법의 빛 (게임과 같은 묶음)
uniform vec4 uHero;               // 주인공 가슴, w: 가리지 않을 반지름 (1인칭이면 0)
uniform vec2 uRowK[ROWS];         // 색띠마다: 빛을 받는 정도, 스스로 빛나기 시작하는 뜨거움
uniform sampler2D uDug; uniform vec3 uDugAt; // 파이고 쌓인 땅의 지도 (field-land.ts의 풀과 같은 것), z: 쓰는가
/* z: 지도 한 장의 폭(m). 0이면 쓰지 않는다. g칸이 높이, 1.6 m보다 깊은 나머지는 a칸 (dig-view.ts의 nearMap). 지도 밖은 0 */
float dugAt(vec2 p) { if (uDugAt.z < 0.5) return 0.0; vec2 q = (p - uDugAt.xy) / uDugAt.z; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0; vec4 d = texture2D(uDug, q); return (d.g * 255.0 - 128.0) / 80.0 - (1.0 - d.a) * 255.0 / 24.0; }
vec3 spellLight(vec3 p, vec3 n, float wrap) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 d = uL[i].xyz - p; float l = length(d) + 0.01, k = max(0.0, 1.0 - l / uL[i].w); c += uLc[i] * k * k * (wrap + (1.0 - wrap) * max(0.0, dot(n, d / l))); }
  return c;
}
/* 색띠의 빛: lit이 0이면 스스로 빛나고, 1이면 세상의 빛을 받는다 */
vec3 shade(vec3 light, float lit) { return mix(vec3(uGain.x), max(light, vec3(uGain.y)), lit); }
/* 카메라와 주인공 사이에 온 그림은 비쳐 보인다. 코앞에 온 것도 옅어진다. held: 손끝의 것은 늘 보인다 */
float clearView(vec3 p, float size, float held) {
  if (held > 0.5) return 1.0;
  vec3 h = uHero.xyz - cameraPosition, v = p - cameraPosition; float far = length(v), near = smoothstep(0.5, 2.4 + size, far); if (uHero.w < 0.01) return near;
  float l = length(h) + 0.001, t = dot(v, h) / l, q = length(v - h / l * t) / (uHero.w * clamp(t / l, 0.25, 1.0) + size * 0.55);
  return mix(1.0, mix(0.1, 1.0, smoothstep(0.45, 1.25, q)), smoothstep(l + 0.9, l - 0.3, t) * step(0.0, t)) * near;
}
