/* 마탑의 돌: 쌓은 돌의 줄눈을 그림 파일 없이 그린다. 고리와 창은 uLit(서클)만큼 아래부터 켜진다 */
uniform float uLit, uWin; uniform vec3 uGlow; // uWin: 가까운 모양을 그리는 거리. 창은 그 앞에서 벽에 묻힌다
varying vec3 vW, vN, vC; varying vec2 vK; varying float vZ;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 n = normalize(vN), v = vW - cameraPosition; float far = length(v); v /= far;
  vec3 an = abs(n); float u = an.x > an.z ? vW.z : vW.x, id = floor(vK.x + 0.5), ao = vK.y;
  // 돌 쌓기: 1.6 m 줄, 3.4 m 돌. 한 줄 걸러 반 칸씩 어긋난다. 멀어서 줄눈이 한 점보다 가늘면 지운다
  float row = floor(vW.y / 1.6), col = floor(u / 3.4 + 0.5 * mod(row, 2.0)), fy = fract(vW.y / 1.6), fx = fract(u / 3.4 + 0.5 * mod(row, 2.0));
  float wy = fwidth(vW.y) / 1.6, wx = fwidth(u) / 3.4, wall = step(an.y, 0.6);
  float joint = max((1.0 - smoothstep(0.0, 0.05 + wy, min(fy, 1.0 - fy))) * clamp(1.2 - wy * 6.0, 0.0, 1.0), (1.0 - smoothstep(0.0, 0.025 + wx, min(fx, 1.0 - fx))) * clamp(1.2 - wx * 12.0, 0.0, 1.0)) * wall;
  float tone = mix(1.0, 0.82 + 0.36 * hash2(vec2(row, col)), wall * clamp(1.5 - wy * 8.0, 0.0, 1.0)), grain = texture2D(uNoise, (an.y > 0.6 ? vW.xz : vec2(u, vW.y)) * 0.045).b;
  vec3 c = vC * tone * (0.8 + 0.4 * grain) * (1.0 - 0.42 * joint);
  float d = dot(n, S), sun = max(0.0, d) * mix(0.45 + 0.55 * ao, 1.0, 0.25) * (1.0 - 0.44 * uGloom); // 비 가까이 서서 하늘이 흐리면 탑의 햇빛도 준다
  vec3 amb = mix(vec3(0.25, 0.20, 0.16), vec3(0.34, 0.42, 0.62), n.y * 0.5 + 0.5) * (0.25 + 0.75 * ao);
  float rim = pow(1.0 - max(0.0, -dot(n, v)), 3.0) * max(0.0, dot(v, S) * 0.6 + 0.4);
  vec3 o = c * (amb + SUNC * sun) + vec3(1.0, 0.62, 0.28) * rim * 0.12;
  if (id > 19.5) o = uGlow * (2.3 + 0.35 * sin(uTime * 1.3)) * (0.75 + 0.5 * max(0.0, -dot(n, v)));           // 수정: 스스로 빛난다
  else if (id > 10.5) { float on = step(id - 10.0, uLit + 0.5), near = 1.0 - smoothstep(uWin * 0.6, uWin * 0.92, far);   // 창: 멀어지면 벽에 묻힌다
    o = mix(o, mix(o * 0.12 + vec3(0.02, 0.02, 0.035), vec3(2.1, 1.25, 0.5), on), max(near, on)); }
  else if (id > 0.5) { float on = step(id, uLit + 0.5); o = mix(o * 0.5, uGlow * (1.75 + 0.25 * sin(uTime * 0.9 + id)), on); } // 고리
  gl_FragColor = vec4(towerAir(o, vW, towerCap(vW.y)), 1.0);
  gl_FragDepth = towerNdc(vZ) * 0.5 + 0.5;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
