/* 얼어붙은 얼음 길: 마법사 앞에서 들판을 가로질러 뻗는 얼음판의 길. 땅의 높이를 따라 미리 재어 둔 자리(aPos) 위에 그린다.
   uRoad: 길의 길이(m), 시작과 끝의 반너비(m), 씨앗 / uRoadK: 얼어붙은 정면 거리(m), 짙기(1→0), 반짝임 세기, 0
   테두리는 얼음판마다 제각기 깨져 들쭉날쭉하다. 깨진 자리의 평균이 반너비(roadHalf)에 오므로 판정과 어긋나지 않는다. 자리는 그보다 ROAD_EDGE만큼 넓게 재어 둔다 (arc-blizzard.ts) */
#define ROAD_EDGE 1.0
uniform vec4 uRoad, uRoadK;
float roadHalf(float s) { return mix(uRoad.y, uRoad.z, pow(clamp(s / uRoad.x, 0.0, 1.0), 0.72)); }
#ifdef VERT
in vec2 position; in vec3 aPos;
out vec2 vAt, vGo; // vGo: 세계의 xz. vAt: 앞으로 간 거리, 옆으로 벗어난 거리(m)
void main() {
  vec3 w = aPos + vec3(0.0, 0.06, 0.0); w += normalize(cameraPosition - w) * 0.10;
  vGo = aPos.xz; float s = position.x * (uRoad.x + ROAD_EDGE); vAt = vec2(s, position.y * (roadHalf(s) + ROAD_EDGE));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec2 vAt, vGo; out vec4 color;
void main() {
  float fade = uRoadK.y; if (fade <= 0.002) discard;
  float s = vAt.x, lat = vAt.y, melt = 1.0 - fade;
  vec4 warp = texture(uNoise, vec2(s, lat) * 0.085 + uRoad.w * 0.137), fine = texture(uNoise, vec2(s, lat) * 0.41 + 0.3);
  /* 얼음판. 이음매가 자로 그은 줄이 되지 않게 결을 조금 휜다 */
  vec2 t = vec2(s, lat) / 1.16 + (warp.rg - 0.5) * 0.95; float row = floor(t.y); t.x += mod(row, 2.0) * 0.5 + hash2(vec2(row, uRoad.w)) * 0.4;
  vec2 id = floor(t), f = fract(t); float h = hash2(id + uRoad.w), h2 = hash2(id * 1.7 + 11.3), h3 = hash2(id * 2.3 + 29.1);
  /* 테두리: 판마다 깨진 데가 다르고 비스듬하다 */
  float chip = clamp((h2 - 0.5) * 1.15 + (f.x - 0.5) * (h3 - 0.5) * 1.6 + (fine.b - 0.5) * 0.40, -0.9, 0.9), hw = roadHalf(s) * (1.0 - 0.35 * melt);
  float side = max(abs(lat) - hw - chip * min(1.0, hw * 0.55), max(s - uRoad.x - chip, 0.35 + chip * 0.5 - s));
  float px = fwidth(s) + fwidth(lat), inside = 1.0 - smoothstep(-0.02 - px, 0.02, side), rev = smoothstep(uRoadK.x + 0.15, uRoadK.x - 0.95, s + (warp.b - 0.5) * 2.0);
  if (inside < 0.01 || rev < 0.01) discard;
  vec2 ff = abs(f - 0.5); float eg = 0.5 - max(ff.x, ff.y), tpx = fwidth(vAt.x) / 1.16 * 1.3;
  float seam = (1.0 - smoothstep(0.0, 0.035 + tpx, eg)) * (0.35 + 0.65 * fine.r), bevel = 1.0 - smoothstep(0.03, 0.15, eg);
  float cr = texture(uNoise, vec2(s, lat) * 0.16 + h * 0.37).r, crack = 1.0 - smoothstep(0.0, 0.045, abs(cr - 0.5));
  float cloud = texture(uNoise, vec2(s * 0.36, lat * 0.44) + 0.2).g;
  float sweep = pow(max(0.0, sin(s * 0.42 + lat * 0.8 - uTime * 1.1 + h * 2.0)), 8.0) * uRoadK.z;
  float lip = smoothstep(-0.30, -0.03, side);
  vec3 c = mix(uPal[0] * 1.15, uPal[1], clamp(0.10 + 0.26 * h + 0.30 * cloud, 0.0, 1.0));
  c = mix(c, mix(uPal[1], uPal[2], 0.50), clamp(bevel * 0.24 + crack * 0.30 + sweep * 0.45, 0.0, 1.0));
  c = mix(c, uPal[3], clamp(sweep * 0.20 + crack * 0.10, 0.0, 1.0));
  c = mix(c, mix(uPal[2], uPal[3], 0.35), lip * (0.30 + 0.45 * fine.g));
  float gone = step(h, melt * 1.6 - 0.55), a = (0.66 + 0.12 * seam + 0.20 * lip) * inside * rev * (1.0 - gone) * (0.45 + 0.55 * fade) * smoothstep(0.0, 0.10, rev) * (1.0 - 0.82 * onWarn(vGo));
  color = vec4(c * (0.80 + 0.16 * seam + 0.24 * lip + sweep * 0.40 + 0.12 * rev) * a, a);
}
#endif
