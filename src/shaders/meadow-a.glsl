// 해 지는 들녘. 재질 위에 찍는 무늬는 화면 대신 지형·가지 좌표를 따라간다.
// uMeadow는 보는 사람의 위치, 아래 마스크는 재질의 위치를 제한한다.
uniform float uMeadow;
float meadowMask(vec2 p) {
  return uMeadow * smoothstep(54.0, 72.0, p.y) * (1.0 - smoothstep(146.0, 175.0, p.y));
}
float meadowFair() {
  return 1.0 - 0.92 * max(veil(), max(uGloom, max(uLand.w, uLand.y)));
}
// 기존 128² 노이즈 지도의 텍셀 중심을 읽는다. 먼 곳은 작은 무늬부터 지워 흔들림을 줄인다.
vec3 dab(vec2 id) {
  return textureLod(uNoise, (mod(id * vec2(37.0, 53.0), 128.0) + 0.5) / 128.0, 0.0).rgb;
}
vec3 bands(vec3 c, float count) {
  vec3 ink = floor(sqrt(max(c, vec3(0.0))) * count + 0.5) / count;
  return ink * ink;
}
vec3 fieldPaint(vec3 c, vec3 p, float path, float slope, float dist) {
  if (uMeadow <= 0.0) return c;
  float mask = meadowMask(p.xz);
  vec2 tile = p.xz + vec2(0.0, p.y * slope);
  vec2 id = floor(tile * 11.0);
  vec3 big = dab(floor(id / 4.0)), small = dab(id);
  float detail = 1.0 - smoothstep(9.0, 29.0, dist);
  float clusters = (big.r - 0.5) * (1.0 - smoothstep(28.0, 85.0, dist));
  float grain = clusters * 0.60 + (small.g - 0.5) * 0.48 * detail;
  vec3 moss = mix(vec3(0.46, 0.82, 0.98), vec3(0.96, 1.08, 0.66), smoothstep(0.12, 0.65, big.b));
  vec3 tint = mix(moss, vec3(1.08, 0.87, 0.91), path);
  tint = mix(tint, vec3(0.81, 0.76, 0.99), slope);
  vec3 painted = c * (1.0 + grain) * mix(vec3(1.0), tint, meadowFair());
  // 묶음마다 드물게 놓인 두 칸짜리 들꽃과 돌의 양지쪽 모서리
  vec2 cell = mod(id, 4.0);
  float glint = step(0.84, big.g) * (1.0 - step(2.0, cell.x)) * (1.0 - step(1.0, cell.y));
  painted += mix(vec3(0.40, 0.28, 0.085), vec3(0.13, 0.105, 0.11), max(path, slope)) * glint * detail * meadowFair();
  return mix(c, mix(painted, bands(painted, 12.0), 0.62), mask);
}
vec3 grovePaint(vec3 c, vec3 p, vec3 rest, vec3 normalDir, float leaf, float dist) {
  if (uMeadow <= 0.0) return c;
  vec2 uv = rest.xz + vec2(0.0, rest.y);
  vec2 id = floor(uv * 4.0);
  float k = dab(id).g - 0.5;
  float group = dab(floor(id / 3.0)).r - 0.5;
  float pattern = 0.72 * group + 0.76 * k * (1.0 - smoothstep(42.0, 80.0, dist));
  float lit = dot(normalDir, S);
  float sun = smoothstep(-0.18, 0.62, lit + pattern * 0.76);
  vec3 crown = mix(vec3(0.28, 0.65, 1.03), vec3(0.95, 1.08, 0.63), sun);
  vec3 stone = mix(vec3(0.64, 0.71, 1.04), vec3(1.0, 0.93, 0.94), sun);
  vec3 dyed = c * mix(vec3(1.0), mix(stone, crown, step(0.08, leaf)), meadowFair());
  dyed *= 0.93 + pattern * 0.85;
  dyed += vec3(0.36, 0.23, 0.035) * step(0.31, k) * sun * leaf * meadowFair();
  return mix(c, mix(dyed, bands(dyed, 10.0), 0.72), meadowMask(p.xz));
}
vec3 bladePaint(vec3 c, vec3 p, float tip) {
  if (uMeadow <= 0.0) return c;
  vec3 tint = mix(vec3(0.39, 0.68, 0.87), vec3(0.92, 0.98, 0.69), smoothstep(0.22, 0.76, tip));
  vec3 dyed = c * mix(vec3(1.0), tint, meadowFair());
  return mix(c, mix(dyed, bands(dyed, 9.0), 0.68), meadowMask(p.xz));
}
vec3 brookPaint(vec3 c, vec3 p, float dist) {
  if (uMeadow <= 0.0) return c;
  vec2 id = floor(p.xz * vec2(3.0, 11.0));
  vec3 shine = dab(id);
  float wave = sin(uTime * 2.1 + dot(id, vec2(0.18, 0.51))) * 0.12;
  vec3 blue = c * vec3(0.28, 0.78, 1.38) + vec3(0.005, 0.045, 0.17);
  float spark = step(0.79, shine.r + wave) * (1.0 - smoothstep(24.0, 60.0, dist));
  blue += mix(vec3(0.21,0.48,0.67), vec3(1.7,0.77,0.28), step(0.72, shine.g)) * spark;
  return mix(c, mix(blue, bands(blue, 14.0), 0.52), meadowMask(p.xz) * meadowFair());
}
vec3 sunsetPaint(vec3 c, vec3 dir) {
  if (uMeadow <= 0.0) return c;
  // 하늘 돔에 고정된 가로로 긴 구름. 움직이는 건 무늬 안의 바람뿐이다.
  vec3 d = floor(dir * 205.0) / 205.0;
  float h = max(d.y, 0.0), glow = max(0.0, dot(dir, S));
  vec3 sky = mix(vec3(1.34,0.33,0.105), vec3(0.17,0.103,0.38), smoothstep(0.025,0.46,h));
  sky = mix(sky, vec3(0.065,0.122,0.33), smoothstep(0.39,0.85,h));
  vec2 uv = vec2(d.x + 0.44 * d.z, h * 2.25 - 0.18 * d.z) + uTime * 0.0011;
  vec3 f = textureLod(uNoise, uv, 0.0).rgb;
  float edge = f.g * 0.85 + f.b * 0.23;
  vec3 cloud = mix(vec3(0.69,0.206,0.26), vec3(1.87,0.60,0.18), step(edge,0.665));
  sky = mix(sky, cloud, step(0.58,edge) * smoothstep(0.02,0.085,h) * 0.76);
  sky += vec3(1.0,0.44,0.105) * (0.78 * pow(glow,24.0) + 1.2 * pow(glow,160.0));
  sky += vec3(7.0,4.6,2.3) * step(0.99938, glow);
  return mix(c, sky, uMeadow * meadowFair());
}
