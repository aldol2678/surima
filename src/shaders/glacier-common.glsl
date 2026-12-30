/* 빙결 균열(절대영도) 셰이더가 함께 쓰는 것. 값은 src/arc-glacier-kit.ts가 넣는다.
     uT: 연출 시각(초), uTime: 흐르는 결의 시각, uGlow: 번짐의 세기(눈 보호에서 줄인다), uCalm: 번쩍임 줄이기(0~1), uTwilight: 북극 황혼의 정도(0 낮 ~ 1 황혼)
     uPal: 빛의 네 단계 — 짙은 물빛, 몸, 연한 서리, 흰 심. uAmb: 환경광 색, uLit: 해/달의 직사광 색, uKeyDir: 빛이 오는 쪽(단위 벡터) */
precision highp float; precision highp int; precision highp sampler2D;
uniform float uT, uTime, uGlow, uCalm, uTwilight;
uniform vec3 uPal[4], uAmb, uLit, uKeyDir;
uniform sampler2D uNoise;
uniform vec3 cameraPosition; uniform mat4 viewMatrix, projectionMatrix;
#define TAU 6.2831853
vec3 heat(float e) { return e < 0.35 ? mix(uPal[0], uPal[1], smoothstep(0.0, 0.35, e)) : e < 0.7 ? mix(uPal[1], uPal[2], smoothstep(0.35, 0.7, e)) : mix(uPal[2], uPal[3], smoothstep(0.7, 1.0, e)); }
vec4 over(vec4 under, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(under.rgb * (1.0 - a) + c * a, under.a + (1.0 - under.a) * a); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
mat3 quat(vec4 q) { vec3 a = q.xyz * 2.0, x = a * q.x, y = a * q.y, z = a * q.z, w = a * q.w; return mat3(1.0 - y.y - z.z, x.y + w.z, x.z - w.y, x.y - w.z, 1.0 - x.x - z.z, y.z + w.x, x.z + w.y, y.z - w.x, 1.0 - x.x - y.y); }
