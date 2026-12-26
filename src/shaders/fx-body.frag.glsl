/* 성질의 결: 구름과 능선을 섞고(결), 거북등 딱지를 얹고(딱지), 둘째 색을 얼룩으로 나눈다 */
uniform vec2 uGain; uniform int uShape; uniform sampler2D uRamp, uFlow;
varying vec2 vUv; varying vec4 vA, vB, vD; varying vec3 vL, vW; varying float vEdge, vRim;
void main() {
  if (vA.w < 0.01) discard;
  float sp = uTime * vD.z, sd = vD.w; vec2 q = vUv;
  vec2 go = uShape == 3 ? vec2(sp * 0.55, sp * 0.1) : uShape == 4 || uShape == 6 ? vec2(0.02 * sp, -sp * 0.9) : vec2(0.03 * sp, -sp * 0.75);
  vec4 a = texture2D(uFlow, q * vec2(1.0, 0.6) + go + sd), b;
  if (uShape == 3) {
  b = texture2D(uFlow, vec2(q.x * 0.5, q.y * 2.6) + go * 1.4 + sd * 2.0); // 한 바퀴가 q.x 2이므로 배수는 0.5의 곱이라야 이어진다
  } else {
  b = texture2D(uFlow, q * vec2(2.5, 0.5) + go * 1.7 + sd * 2.0);
  }
  float f = mix(a.r * 0.65 + b.r * 0.35, max(b.g, a.g * 0.8) * 0.8 + a.r * 0.2, vB.y), hole = vB.x * (1.0 - f);
  float cov = vEdge - hole - vD.x * (0.55 + 0.6 * a.r);
  if (uShape == 3) {
  cov -= smoothstep(0.45, 1.0, q.y / 0.9) * (0.1 + 1.5 * (1.0 - a.r) * (0.4 + b.g)) + (1.0 - smoothstep(0.1, 0.42, b.r)) * 0.35; // 위로 갈수록 찢어지고, 몸에는 도는 틈이 난다
  }
  float al = smoothstep(0.0, vB.w + 0.02, cov);
  float heat = clamp(cov * 1.25, 0.0, 1.0) * 0.55 + f * 0.5; heat = heat * vD.y; heat = mix(heat, floor(heat * 5.0) / 5.0 + 0.1, 0.75);
  if (vB.z > 0.0) { float cell = texture2D(uFlow, q * vec2(1.5, 1.1) + go * 0.55 + sd).b; heat = mix(heat, mix(0.92, 0.06, smoothstep(0.1, 0.42, cell)), vB.z * (0.55 + 0.45 * smoothstep(0.1, 0.6, vEdge))); }
  if (uShape == 0) {
  heat += (1.0 - vRim) * 0.12 * (1.0 - vB.z);
  }
  float two = vA.z > 0.0 ? step(1.0 - vA.z, texture2D(uFlow, q * vec2(1.0, 0.9) + go * 1.25 + sd * 5.0).r * 0.7 + b.g * 0.3) : 0.0; vec4 c = texture2D(uRamp, vec2(clamp(heat, 0.01, 0.99), mix(vA.x, vA.y, two)));
  if (al < 0.01) discard; // 그림을 다 읽은 뒤에 버린다 (구멍 가장자리에서 흐린 그림이 튀지 않게)
  vec3 lit = mix(vL, vec3(uGain.x), smoothstep(0.38, 0.6, heat) * step(0.5, vB.z)); al *= vA.w * (1.0 - 0.8 * seeWarn(vW)); gl_FragColor = vec4(min(c.rgb * lit, vec3(1.0)) * al, al * c.a);
}
