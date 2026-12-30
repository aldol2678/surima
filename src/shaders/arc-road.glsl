/* 얼어붙은 얼음 길: 마법사 앞에서 들판을 가로질러 뻗는 타일 얼음 길. 땅의 높이를 따라 미리 재어 둔 자리(aPos) 위에 그린다.
   uFunnel.x: 길의 최대 길이(m) / uRoadK: 얼어붙은 정면 거리(m), 짙기(1→0), 반짝임 세기, 0
   칸마다 엇갈린 네모 타일, 밝은 이음매, 균열과 뿌연 결, 쓸고 가는 빛, 칸마다 반짝이는 별. 가장자리는 서리 테 */
#ifdef VERT
in vec2 position; in vec3 aPos; uniform vec4 uFunnel, uRoadK;
out float vS, vV; out vec3 vW;
void main() {
  vec3 w = aPos + vec3(0.0, 0.06, 0.0); w += normalize(cameraPosition - w) * 0.10;
  vW = w; vS = position.x * uFunnel.x; vV = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in float vS, vV; in vec3 vW; uniform vec4 uFunnel, uRoadK; out vec4 color;
void main() {
  float fade = uRoadK.y; if (fade <= 0.002) discard;
  float L = uFunnel.x, u = clamp(vS / L, 0.0, 1.0);
  float hw = mix(1.10, 3.35, pow(u, 0.72));
  float xw = vV * hw;
  float frontS = uRoadK.x;
  float j1 = texture(uNoise, vec2(xw * 0.21 + 0.13, vS * 0.11)).r;
  float j2 = texture(uNoise, vec2(xw * 0.55, vS * 0.33 + 0.7)).g;
  float edgeN = texture(uNoise, vec2(vS * 0.17, xw * 0.5 + 2.1)).b;
  float hwJ = hw * (0.86 + 0.16 * edgeN) + (j2 - 0.5) * 0.45;
  float side = abs(xw) - hwJ;
  float inside = 1.0 - smoothstep(-0.14, 0.05, side);
  float rev = smoothstep(frontS + 0.15, frontS - 0.95, vS + (j1 - 0.5) * 2.0);
  if (inside < 0.01 || rev < 0.01) discard;
  vec2 t = vec2(vS, xw) / 1.02; float row = floor(t.y); t.x += mod(row, 2.0) * 0.5;
  ivec2 id = ivec2(floor(t)); vec2 f = fract(t); float h = hash2(vec2(id));
  vec2 ff = abs(f - 0.5); float eg = 0.5 - max(ff.x, ff.y); float px = fwidth(t.x) * 1.3;
  float seam = 1.0 - smoothstep(0.0, 0.045 + px, eg);
  float bevel = 1.0 - smoothstep(0.04, 0.15, eg);
  float cr = texture(uNoise, vec2(vS * 0.16, xw * 0.16) + h * 0.37).r;
  float crack = 1.0 - smoothstep(0.0, 0.045, abs(cr - 0.5));
  float cloud = texture(uNoise, vec2(vS * 0.36, xw * 0.44) + 0.2).g;
  float sweep = pow(max(0.0, sin(vS * 0.42 + xw * 0.8 - uTime * 1.1 + h * 2.0)), 8.0) * uRoadK.z;
  float spark = step(0.86, h) * pow(max(0.0, sin(uTime * (3.0 + 5.0 * h) + h * 47.0)), 10.0) * uRoadK.z * (1.0 - smoothstep(0.04, 0.15, max(ff.x, ff.y)));
  float base = 0.12 + 0.24 * h + 0.26 * cloud;
  vec3 c = mix(uPal[0] * 1.15, uPal[1], clamp(base, 0.0, 1.0));
  c = mix(c, mix(uPal[1], uPal[2], 0.50), clamp(bevel * 0.30 + crack * 0.26 + sweep * 0.45 + spark * 0.75, 0.0, 1.0));
  c = mix(c, uPal[3], clamp(spark * 0.60 + sweep * 0.20 + crack * 0.08, 0.0, 1.0));
  float lip = smoothstep(-0.34, -0.04, side) * inside;
  c = mix(c, mix(uPal[2], uPal[3], 0.35), lip * 0.72);
  float dead = step(h, (1.0 - fade) * 1.6 - 0.55);
  float a = (0.66 + 0.14 * seam + 0.26 * lip) * inside * rev * (1.0 - dead) * (0.45 + 0.55 * fade);
  a *= smoothstep(0.0, 0.10, rev);
  vec3 col = c * (0.82 + 0.20 * seam + 0.30 * lip + sweep * 0.40 + 0.12 * rev);
  color = vec4(col * a, a);
}
#endif
