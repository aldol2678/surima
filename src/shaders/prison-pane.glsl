/* 빙결 결정면: 얇은 반투명 얼음 판. 밑변 a0→a1, 윗변 t0→t1 사각형(지붕은 윗변이 꼭대기로 모이는 세모)을 매 프레임 놓는다.
   아래에서 위로 자라나고(reveal), 대각선에서 두 조각처럼 접혀 빛나며, 씨앗에서 뻗는 거미줄 균열이 차오른 만큼 번진다
   a0: A0.xyz·씨앗 / a1: A1.xyz·접힘 / a2: T0.xyz·자람 / a3: T1.xyz·균열 / a4: 짙기·모양(0 네모, 1 세모)·숨결·안 씀 */
#define PI 3.14159265
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3, a4;
out vec2 vUv; out vec3 vW, vN; flat out vec4 vA, vB; // vA: 씨앗, 접힘, 자람, 균열 / vB: 짙기, 모양, 숨결
void main() {
  vec2 uv = position;
  vec3 lo = mix(a0.xyz, a1.xyz, uv.x), hi = mix(a2.xyz, a3.xyz, uv.x), w = mix(lo, hi, uv.y);
  vec3 dU = a1.xyz - a0.xyz, dV = (a2.xyz + a3.xyz) * 0.5 - (a0.xyz + a1.xyz) * 0.5;
  vN = normalize(cross(dU, dV)); vUv = uv; vW = w; vA = vec4(a0.w, a1.w, a2.w, a3.w); vB = a4;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec2 vUv; in vec3 vW, vN; flat in vec4 vA, vB; uniform vec3 uKey; uniform vec4 uDay; out vec4 color;
void main() {
  vec2 uv = vUv; float seed = vA.x, reveal = vA.z, crack = vA.w, strength = vB.x, shape = vB.y, pulse = vB.z;
  /* 아래에서 위로 자란다. 자라는 끝은 밝다 */ float vis = 1.0 - smoothstep(reveal - 0.045, reveal + 0.015, uv.y); if (vis < 0.012) discard;
  float lip = (1.0 - smoothstep(0.0, 0.085, abs(uv.y - reveal))) * step(reveal, 0.999);
  float px = max(fwidth(uv.x), fwidth(uv.y));
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N;
  float ndv = abs(dot(N, V)), fres = pow(1.0 - ndv, 2.4), key = max(dot(N, uKey), 0.0);
  /* 가장자리와 대각선 접힘 */ float edge;
  if (shape > 0.5) { float e0 = uv.y, e1 = (2.0 * uv.x - uv.y) * 0.5, e2 = (2.0 * (1.0 - uv.x) - uv.y) * 0.5; edge = min(e0, min(e1, e2)); }
  else { edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)); }
  float rimL = 1.0 - smoothstep(0.0, 0.018 + px * 0.4, edge);
  float dg = (uv.x + uv.y - 1.0) * (shape > 0.5 ? 0.0 : 1.0), side = smoothstep(-0.02, 0.02, dg), foldL = (1.0 - smoothstep(0.0, 0.020 + px * 0.5, abs(dg))) * (shape > 0.5 ? 0.0 : 1.0);
  /* 거미줄 균열: 씨앗에서 뻗는 다섯 갈래 핏줄과 그것을 가로지르는 잔금. 균열이 차오른 만큼 바깥으로 번진다 */
  vec2 org = vec2(fract(seed * 7.3) * 0.44 + 0.28, fract(seed * 3.7) * 0.40 + 0.16);
  float n1 = texture(uNoise, uv * vec2(1.5, 1.9) + seed).r, n2 = texture(uNoise, uv * vec2(3.7, 4.2) - seed).g;
  vec2 q = uv - org; float rr = length(q), ang = atan(q.y, q.x);
  float wig = (n1 - 0.5) * 0.75 + (n2 - 0.5) * 0.22;
  float sec = fract((ang + wig * 0.5) * 5.0 / TAU + seed * 2.0), dV = abs(sec - 0.5) * (TAU / 5.0) * rr;
  float vein = 1.0 - smoothstep(0.0, 0.015 + px * 1.2, dV);
  float ringD = abs(fract(rr * 2.3 - wig * 0.8 + seed * 4.0) - 0.5) / 2.3, ring = 1.0 - smoothstep(0.0, 0.012 + px * 1.2, ringD);
  float web = clamp(vein * (0.55 + 0.60 * ring) + ring * 0.22, 0.0, 1.0);
  /* 얼음 속의 뿌연 결 */ float frostN = smoothstep(0.42, 0.72, n1 * 0.7 + n2 * 0.3);
  float grow = clamp(rr * 1.42 + 0.26 * n1 - 0.05, 0.0, 1.4), ck = smoothstep(crack * 1.42 + 0.03, crack * 1.42 - 0.08, grow) * step(0.03, crack);
  float crackK = clamp(web * ck * 1.2, 0.0, 1.0);
  /* 색 */ vec3 ice1 = mix(uPal[0], uPal[1], clamp(0.42 + 0.45 * key + 0.35 * fres, 0.0, 1.0));
  ice1 = mix(ice1, uPal[1], side * 0.30); ice1 = mix(ice1, uPal[2], clamp(fres * 0.50 + rimL * 0.72 + foldL * 0.35, 0.0, 1.0));
  vec3 frost = mix(uPal[2], uPal[3], 0.72 + 0.28 * pulse);
  ice1 = mix(ice1, frost, clamp(crackK * 0.95 + lip * 0.70, 0.0, 1.0));
  float a = min(0.96, 0.13 + 0.12 * (1.0 - uv.y) + 0.30 * fres + 0.62 * rimL + 0.24 * foldL + 0.13 * side + 0.14 * frostN + 0.75 * crackK + 0.50 * lip) * strength * vis * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  if (a < 0.004) discard;
  vec3 c = ice1 * (0.78 + 0.40 * key + 0.55 * crackK + 0.55 * lip + 0.35 * pulse) * uGlow;
  color = vec4(c * a, a);
}
#endif
