/* 큰 마법의 셰이더가 함께 쓰는 것. 값은 src/arc-kit.ts가 넣는다. 색은 화면 색 그대로다 (톤매핑을 거치지 않는다).
   내보내는 색은 알파를 미리 곱한 것이라, 덮기와 더하기를 한 번에 섞는다: 빛나는 심은 덮고 둘레는 뒤를 어둡게 하며 물들인다 → 밝은 하늘에서도 금색이 읽힌다
     uT: 연주의 시각(초), uTime: 흐르는 결의 시각, uGlow: 번지는 빛의 세기 (밤과 눈 보호에서 줄인다)
     uPal: 색의 네 단계 — 짙은 테, 몸, 밝은 살, 심. 원소가 바뀌면 이것만 바꾼다
     uField: 땅의 높이 지도 (r). uFieldAt: 가운데 x·z, 한 변의 절반(m), 기준 높이 */
precision highp float; precision highp sampler2D;
uniform float uT, uTime, uGlow; uniform vec3 uPal[4]; uniform sampler2D uNoise, uField; uniform vec4 uFieldAt; uniform vec3 cameraPosition; uniform mat4 viewMatrix, projectionMatrix;
#define TAU 6.2831853
vec3 heat(float e) { return e < 0.35 ? mix(uPal[0], uPal[1], smoothstep(0.0, 0.35, e)) : e < 0.7 ? mix(uPal[1], uPal[2], smoothstep(0.35, 0.7, e)) : mix(uPal[2], uPal[3], smoothstep(0.7, 1.0, e)); }
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 over(vec4 under, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(under.rgb * (1.0 - a) + c * a, under.a + (1.0 - under.a) * a); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
/* 높이 지도에서 두 줄 보간으로 읽는다 (실수 텍스처는 스스로 보간하지 못하는 기기가 있다) */
float groundAt(vec2 p) { vec2 n = vec2(textureSize(uField, 0)) - 1.0, u = clamp((p - uFieldAt.xy) / uFieldAt.z * 0.5 + 0.5, 0.0, 1.0) * n, f = fract(u); ivec2 i = ivec2(min(floor(u), n - 1.0)); float a = texelFetch(uField, i, 0).r, b = texelFetch(uField, i + ivec2(1, 0), 0).r, c = texelFetch(uField, i + ivec2(0, 1), 0).r, d = texelFetch(uField, i + ivec2(1, 1), 0).r; return uFieldAt.w + mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
