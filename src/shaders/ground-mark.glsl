/* 땅에 눕는 표시 가운데 비와 무너짐의 것. land.makeQuads의 조각 셰이더 안에서 부른다
   p: 폭 -1~1, 길이 0~1 (둥근 것은 -1~1로 바꿔 쓴다), m: 같은 자리를 m로 잰 것, size: 길이와 반폭(m), k: 차오른 정도 0~1, c: 색과 짙기
   3 넘어질 자리, 4 땅의 틈, 5 겨눈 자리, 6 등 떠밀기의 바람 길. 카메라가 낮아 누운 표시는 납작해 보이므로 둘은 세운다 (p.x가 높이):
   7 넘어질 자리를 따라 선 낮은 빛 벽, 8 세울 기둥의 윤곽 */
vec4 groundMark(float kind, vec2 p, vec2 m, vec2 size, float k, vec4 c) {
  if (kind < 3.5) { // 넘어질 자리: 기둥 길이만큼의 띠. 시간이 찰수록 끝으로 차오르고, 끝에 화살촉이 있다
    float x = abs(p.x), tip = size.x - 1.1, head = step(tip, m.y) * step(x, clamp((size.x - m.y) / 1.1, 0.0, 1.0)), body = step(m.y, tip) * step(x, 0.72);
    float inside = max(head, body); if (inside < 0.5) discard;
    float w = fwidth(p.x) * 1.5, edge = max(body * smoothstep(0.62 - w, 0.62, x), head * smoothstep(0.30, 0.18, clamp((size.x - m.y) / 1.1, 0.0, 1.0) - x)), fill = step(m.y, k * size.x), wave = step(0.6, fract((m.y - x * size.y * 0.8) * 0.9 - uTime * 1.7));
    return vec4(mix(c.rgb, vec3(1.0, 0.92, 0.74), edge * 0.45), c.a * (0.12 + edge * 0.62 + fill * 0.30 + wave * 0.16));
  }
  if (kind < 4.5) { // 땅의 틈: 들쭉날쭉한 두 입술과 그 안의 어둠. k: 벌어진 정도
    float u = p.y, ends = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.84, u);
    vec4 a = texture2D(uNoise, vec2(m.y * 0.11 + c.r * 7.0, c.r)), b = texture2D(uNoise, vec2(m.y * 0.43, c.r + 0.4));
    float mid = (a.r - 0.5) * 0.7, wide = (0.22 + 0.42 * a.g + 0.22 * (b.r - 0.5)) * ends * k, d = abs(p.x - mid) - wide;
    if (d > 0.34) discard;
    float deep = smoothstep(0.0, -0.16, d), lip = smoothstep(0.34, 0.0, d) * (1.0 - deep), lit = step(mid, p.x);
    vec3 wall = mix(vec3(0.16, 0.095, 0.05), vec3(0.012, 0.008, 0.012), smoothstep(-0.02, -0.26, d + (b.g - 0.5) * 0.1));
    vec3 col = mix(mix(vec3(0.10, 0.065, 0.04), vec3(0.34, 0.23, 0.13), lit * b.b), wall, deep) + vec3(0.42, 0.24, 0.85) * smoothstep(0.05, 0.0, abs(d)) * c.g; // 막 갈라졌을 때의 보랏빛
    return vec4(col, max(deep, lip * 0.8 * smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.93, u)) * c.a);
  }
  if (kind < 5.5) { // 겨눈 자리: 성긴 고리
    vec2 q = vec2(p.x, p.y * 2.0 - 1.0); float r = length(q), w = fwidth(r) * 1.5; if (r > 1.0) discard;
    float rim = smoothstep(1.0, 1.0 - w, r) * smoothstep(0.93 - w, 0.95, r), dash = step(0.34, fract(atan(q.x, q.y) * 3.8197 + uTime * 0.25)), drop = step(0.72, fract(r * 3.0 - uTime * 0.6)) * smoothstep(1.0, 0.2, r);
    return vec4(c.rgb, c.a * (0.10 + rim * dash * 0.85 + drop * 0.10));
  }
  if (kind > 7.5) { // 세울 기둥: 테두리와 네 마디
    float y = p.x * 0.5 + 0.5, x = abs(p.y * 2.0 - 1.0), side = smoothstep(0.80, 0.88, x), joint = smoothstep(0.06, 0.02, abs(fract(y * 6.0 + 0.5) - 0.5)), top = smoothstep(0.965, 0.985, y);
    return vec4(c.rgb, c.a * (0.16 + max(max(side, top) * 0.75, joint * 0.35) + 0.14 * smoothstep(0.12, 0.0, abs(fract(y - uTime * 0.6) - 0.5))) * smoothstep(0.0, 0.08, y));
  }
  if (kind > 6.5) { // 빛 벽: 넘어질 쪽으로 흐르는 화살 무늬. 위로 갈수록 옅다
    float y = p.x * 0.5 + 0.5, up = 1.0 - y, wave = step(0.5, fract((m.y + abs(y - 0.4) * 0.7) * 0.8 - uTime * 1.7)), base = smoothstep(0.12, 0.05, y);
    return vec4(mix(c.rgb, vec3(1.0, 0.92, 0.74), base * 0.5), c.a * up * (0.14 + base * 0.7 + wave * 0.34 + step(p.y, k) * 0.24) * smoothstep(1.0, 0.86, p.y));
  }
  // 바람 길: 앞으로 퍼지는 물결
  float x = abs(p.x) / (0.28 + 0.72 * p.y); if (x > 1.0) discard;
  float wave = smoothstep(0.55, 0.95, fract(p.y * 4.0 - x * x * 0.35 - uTime * 1.5));
  return vec4(c.rgb, c.a * (0.08 + smoothstep(0.88, 0.98, x) * 0.5 + wave * 0.34) * smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.8, p.y));
}
