/* 큰 마법의 셰이더가 함께 쓰는 것. 값은 src/arc-kit.ts가 넣는다. 색은 화면 색 그대로다 (톤매핑을 거치지 않는다).
   비치는 층이 내보내는 색은 알파를 미리 곱한 것이라, 덮기와 더하기를 한 번에 섞는다: 빛나는 심은 덮고 둘레는 뒤를 물들인다 → 밝은 하늘에서도 금색이 읽힌다
     uT: 연주의 시각(초), uTime: 흐르는 결의 시각, uGlow: 번지는 빛의 세기 (밤과 눈 보호에서 줄인다)
     uPal: 빛의 네 단계 — 짙은 테, 몸, 밝은 살, 심. uStone: 벽돌의 돌빛, uRim: 돌의 모서리에 걸리는 하늘빛. 원소가 바뀌면 이것만 바꾼다
     uTame: 번쩍임을 누르는 것 — 카메라 앞을 비우는 반지름(m, 0이면 아무것도 하지 않는다), 솟는 땅의 어두운 면이 불빛에 물든 정도, 달아오른 돌이 섬광과 함께 희게 타는 정도, 폭발에 가까이 선 정도 (모두 0~1)
     uField: 땅의 높이 지도 (r). uFieldAt: 가운데 x·z, 한 변의 절반(m), 기준 높이 */
precision highp float; precision highp int; precision highp sampler2D;
uniform float uT, uTime, uGlow; uniform vec3 uPal[4], uStone, uRim; uniform sampler2D uNoise, uField, uInlay; uniform vec4 uFieldAt, uTame; uniform vec3 cameraPosition; uniform mat4 viewMatrix, projectionMatrix;
#define TAU 6.2831853
vec3 heat(float e) { return e < 0.35 ? mix(uPal[0], uPal[1], smoothstep(0.0, 0.35, e)) : e < 0.7 ? mix(uPal[1], uPal[2], smoothstep(0.35, 0.7, e)) : mix(uPal[2], uPal[3], smoothstep(0.7, 1.0, e)); }
vec4 over(vec4 under, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(under.rgb * (1.0 - a) + c * a, under.a + (1.0 - under.a) * a); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/* 네모난 나선: 각을 돌리면 원이 아니라 네모를 따라 돈다 */
vec2 square(float a) { vec2 d = vec2(cos(a), sin(a)); return d / max(abs(d.x), abs(d.y)); }
/* 카메라 자리에서 본 점을 세계의 자리로. 카메라를 보는 판이 제 뒤의 땅을 물을 때 쓴다 (fx-warn.glsl의 seeWarn) */
vec3 worldOf(vec3 v) { return cameraPosition + v * mat3(viewMatrix); }
/* 높이 지도에서 두 줄 보간으로 읽는다 (실수 텍스처는 스스로 보간하지 못하는 기기가 있다) */
float groundAt(vec2 p) { vec2 n = vec2(textureSize(uField, 0)) - 1.0, u = clamp((p - uFieldAt.xy) / uFieldAt.z * 0.5 + 0.5, 0.0, 1.0) * n, f = fract(u); ivec2 i = ivec2(min(floor(u), n - 1.0)); float a = texelFetch(uField, i, 0).r, b = texelFetch(uField, i + ivec2(1, 0), 0).r, c = texelFetch(uField, i + ivec2(0, 1), 0).r, d = texelFetch(uField, i + ivec2(1, 1), 0).r; return uFieldAt.w + mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
#ifdef NIGHT
/* 바닥 없는 밤. uHole: 구멍의 자리·반지름 / uNight: 판정 반지름, 터지는 때, 압축의 정도, 구멍 둘레를 돈 각 / uPress: 둘레를 조인 정도, 고리의 밝기, 고리의 바깥 반지름(구멍의 배), 터진 뒤의 빛 */
uniform vec4 uHole, uNight, uPress;
/* 땅의 자리 o에서 구멍까지 k(0~1)만큼 끌려간 자리. src/arc-night-rules.ts의 flow와 같은 셈이고, 게임이 적을 끄는 길과 같은 나선이다. 가까워지면 떠올라 구멍으로 든다. lift: 땅에서 뜬 높이 */
vec3 sink(vec3 o, float lift, float k) { vec2 q = o.xz - uHole.xz; float d0 = max(length(q), 0.01), d = d0 * sqrt(max(1.0 - k, 0.0)), w = atan(q.x, q.y) + SPIN * log(d0 / max(d, 0.35)); vec2 p = uHole.xz + vec2(sin(w), cos(w)) * d; return vec3(p.x, mix(groundAt(p) + lift, uHole.y, pow(k, 2.6)), p.y); }
#endif
