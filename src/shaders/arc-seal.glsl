/* 문양 원판. 한 장이 문양 한 겹이다. 겹마다 자리, 기울기, 도는 각, 그려진 정도가 다르다
   uSeal: R 획까지의 거리, G 번지는 빛, B 그려지는 차례 (lab/golden-barrage/tools/seal-art.mts) */
#ifdef VERT
in vec3 position; in vec4 a0, a1, a2, a3, a4; // 자리·크기 / 기울기(사원수) / 도는 각·칸·그려진 정도·흩어진 정도 / 밝기·짙기·열·바탕막 / 물결·씨앗·두께·파문
out vec2 vP; out vec3 vV, vL; flat out vec4 vA, vB, vC; uniform vec3 uSun;
void main() {
  vP = position.xy * 1.03; vA = a2; vB = a3; vC = a4; float s = sin(a2.x), c = cos(a2.x); vec2 q = vec2(vP.x * c - vP.y * s, vP.x * s + vP.y * c);
  vec3 w = a0.xyz + turn(a1, vec3(q * a0.w, 0.0)); vec4 back = vec4(-a1.xyz, a1.w); vec3 v = turn(back, w - cameraPosition), l = turn(back, uSun);
  vV = vec3(v.x * c + v.y * s, -v.x * s + v.y * c, v.z) / a0.w; vL = vec3(l.x * c + l.y * s, -l.x * s + l.y * c, l.z);
  gl_Position = a3.y > 0.002 && a0.w > 0.001 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
#else
in vec2 vP; in vec3 vV, vL; flat in vec4 vA, vB, vC; uniform sampler2D uSeal; out vec4 color;
vec3 seal(vec2 p) { return texture(uSeal, (clamp(p / 2.06 + 0.5, 0.002, 0.998) + vec2(mod(vA.y, 2.0), 1.0 - floor(vA.y * 0.5))) * 0.5).rgb; }
void main() {
  float r = length(vP); if (r > 1.03) discard;
  /* 칸이 -1이면 문양이 아니라 그 둘레의 번짐이다. 후처리 없이 넓은 빛무리를 만든다 */
  if (vA.y < -0.5) { float n = texture(uNoise, vP * 0.5 + vC.y + uTime * 0.03).r, ring = exp(-pow((r - 0.60) / 0.17, 2.0)), h = (ring * 0.8 + exp(-r * r * 3.2) * vB.z) * smoothstep(1.0, 0.72, r) * (0.75 + 0.5 * n) * vA.z * (1.0 - vA.w) * uGlow; color = vec4(mix(uPal[0] * 1.6, uPal[1], 0.6 + 0.25 * vB.x) * h * vB.x, h * 0.30) * vB.y; return; }
  float w = clamp(length(fwidth(vP)) * 14.0, 0.02, 0.5), face = vV.z < 0.0 ? -1.0 : 1.0; vec3 t = seal(vP), v = normalize(vV);
  float plate = vB.w * smoothstep(1.0, 0.9, r) * (0.55 + 0.45 * smoothstep(0.2, 1.0, r)) * smoothstep(0.15, 0.9, vA.z); // 바탕막: 문양 뒤를 살짝 눌러 하늘에서 떼어 낸다
  if (t.g < 0.012 && plate < 0.004) discard; // 획도 번짐도 없는 빈 곳은 여기서 끝낸다
  /* 빛으로 그려 나간다: 앞서가는 끝이 가장 밝다 */
  float lead = vA.z * 1.1 - t.b, on = smoothstep(0.0, 0.03, lead), tip = on * smoothstep(0.11, 0.0, lead) * step(vA.z, 0.985);
  /* 흩어질 때는 결을 따라 삭고, 삭는 가장자리가 달아오른다 */
  float live = 1.0, rot = 0.0; if (vA.w > 0.0) { float n = texture(uNoise, vP * 0.55 + vC.y).g * 0.75 + texture(uNoise, vP * 1.9 - vC.y).r * 0.25, gone = vA.w * 1.25 - 0.12; live = smoothstep(gone - 0.03, gone + 0.05, n); rot = live * smoothstep(gone + 0.2, gone, n); }
  float rune = step(0.7, t.b), wave = vC.w > 0.0 ? smoothstep(0.16, 0.0, abs(r - vC.w)) : 0.0; // 파문: 가운데에서 밖으로 지나가는 밝은 띠
  float flow = texture(uNoise, vec2(atan(vP.x, vP.y) * 0.955 + vC.y, r * 0.4 - uTime * 0.12)).b, pulse = 0.86 + 0.3 * flow + rune * 0.16 * sin(uTime * 2.6 + t.b * 57.0);
  float line = smoothstep(-w, w, t.r - 0.5 + w * 0.45) * on * live, gain = vB.x * pulse + wave * 0.7 + tip * 1.4 + rot * 0.9;
  vec4 o = vec4(uPal[0] * 0.22, 1.0) * plate * live;
  float h = t.g * smoothstep(-0.02, 0.10, lead) * live * uGlow; o = over(o, mix(uPal[0] * 1.6, uPal[1], 0.6 + 0.4 * h) * min(1.35, 0.85 + 0.4 * gain), min(0.88, h * (0.52 + 0.34 * gain)));
  #if DEPTH > 0
  /* (화면에서 작게 보이는 문양은 건너뛴다. w가 한 점의 크기다)
     글자의 두께: 보는 쪽으로 밀어 가며 여러 번 읽어, 금판을 오려 낸 옆면을 만든다 */
  if (t.g > 0.05 && w < 0.3) { vec2 slide = v.xy / max(abs(v.z), 0.28) * vC.z; float side = 0.0; for (int i = DEPTH; i > 0; i--) { float k = float(i) / float(DEPTH); vec3 b = seal(vP + slide * k); side = max(side, smoothstep(-w, w, b.r - 0.5 + w * 0.3) * (1.0 - 0.62 * k) * smoothstep(0.0, 0.03, vA.z * 1.1 - b.b)); } o = over(o, mix(uPal[0] * 0.75, uPal[1] * 0.8, side * 0.55 * min(gain, 1.4)), side * live * 0.94); }
  #endif
  float e = clamp(0.36 + 0.26 * gain + rune * 0.22 + smoothstep(0.55, 0.78, t.r) * 0.2 + vB.z, 0.0, 1.0); vec3 c = heat(e);
  #if DEPTH > 1
  /* 도드라진 금의 결: 빛을 받는 모서리는 희고 그늘은 짙다. 문양이 돌면 반짝임이 미끄러진다 */
  if (line > 0.0 && w < 0.3) { vec2 g = vec2(seal(vP + vec2(0.0035, 0.0)).r - t.r, seal(vP + vec2(0.0, 0.0035)).r - t.r) * 11.0; vec3 m = normalize(vec3(-g, 0.72)); float lit = dot(m, normalize(vec3(vL.xy, abs(vL.z) + 0.25))), glint = pow(max(0.0, dot(reflect(normalize(vec3(v.xy, -abs(v.z))), m), normalize(vec3(vL.xy, abs(vL.z))))), 18.0); c = c * (0.86 + 0.26 * lit) + uPal[3] * glint * 0.6; }
  #endif
  o = over(o, c, line); o.rgb += uPal[3] * (tip * (line * 0.9 + h * 0.5) + rot * line * 0.5) + uPal[2] * wave * h * 0.28;
  color = o * vB.y;
}
#endif
