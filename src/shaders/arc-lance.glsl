/* 빛의 창. 날아가 꽂히고, 꽂힌 채 식으며 삭는다. 입자처럼 시각에서 바로 셈하므로 시작할 때 한 번만 올려 보낸다
   머리는 잎 모양의 촉이고 뒤로 가는 꼬리가 끌린다. uSurge: 꽂힌 창들이 함께 달아오르는 정도 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 떠나는 자리·때 / 닿는 자리·나는 시간 / 굵기·꽂혀 있는 시간·씨앗·꽂힌 길이 / 꼬리의 길이·짙기·열·남는가
out vec2 vX; out float vLen; flat out vec4 vA; flat out vec2 vB;
void main() {
  float t = uT - a0.w, fly = a1.w, after = t - fly; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (t < 0.0 || after > max(a2.y, 0.09)) return;
  vec3 d = a1.xyz - a0.xyz; float L = length(d); d /= max(L, 0.001); float land = clamp(after / 0.09, 0.0, 1.0), head = min(L * t / fly, L + 0.12), tail = after < 0.0 ? max(0.0, head - a3.x) : mix(max(0.0, L - a3.x), L - a2.w * a3.w, land * (2.0 - land)); // 닿으면 꼬리가 따라붙는다
  float r = max(a2.x * (after > 0.0 ? 1.0 - 0.35 * smoothstep(0.0, 1.0, after / a2.y) : 1.0), length(mix(a0.xyz, a1.xyz, clamp(head / max(L, 0.01), 0.0, 1.0)) - cameraPosition) * 0.0022), e = r * 3.8, l = mix(head + e * 0.5, tail - r, position.y); vec3 c = a0.xyz + d * l, v = c - cameraPosition, s = cross(d, v); float q = length(s); s = q > 0.001 ? s / q : vec3(1.0, 0.0, 0.0);
  if (after > 0.0) c += s * sin(after * 95.0 + a2.z * 9.0) * exp(-after * 16.0) * 0.12 * position.y; // 꽂히며 떤다
  vX = vec2(position.x * 3.8, (head - l) / r); vLen = max(0.01, (head - tail) / r); vA = vec4(after > 0.0 ? after / a2.y : 0.0, step(0.0, after), a2.z, a3.z); vB = vec2(a3.y * (a3.w > 0.5 ? 1.0 : 1.0 - land), land); gl_Position = projectionMatrix * viewMatrix * vec4(c + s * position.x * e, 1.0);
}
#else
in vec2 vX; in float vLen; flat in vec4 vA; flat in vec2 vB; uniform float uSurge; out vec4 color;
void main() {
  float l = vX.y, x = abs(vX.x), k = vA.x, u = clamp(l / vLen, 0.0, 1.0), tip = clamp(l / 4.6, 0.0, 1.0), w = 0.001 + tip * mix(1.0, 0.36, smoothstep(4.0, 10.0, l)) * pow(max(0.0, 1.0 - u), 0.45); if (l > vLen) discard;
  float n = texture(uNoise, vec2(vA.z * 7.0 + vX.x * 0.06, l * 0.035 - uTime * 1.3)).r, live = vA.y > 0.5 ? smoothstep(k * 1.25 - 0.22, k * 1.25 - 0.02, 1.0 - u * 0.62 + (n - 0.5) * 0.5) : 1.0, hot = mix(1.0, exp(-0.9 * k) + 0.5 * uSurge, vA.y); // 꽂힌 창은 끝에서부터 삭는다
  float halo = exp(-max(0.0, x - w * 0.4) * 1.05) * smoothstep(3.8, 1.9, length(vec2(x, min(0.0, l) * 2.0))) * smoothstep(-2.5, 1.0, l) * (1.0 - u * 0.75), in1 = step(0.02, tip), body = smoothstep(w * 1.05, w * 0.6, x) * in1, core = smoothstep(w * 0.66, w * 0.16, x) * in1;
  vec4 o = vec4(0.0); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.55 + 0.35 * hot), halo * halo * (0.40 + 0.5 * hot) * uGlow); o = over(o, mix(uPal[0] * 1.5, uPal[1], 0.45 + 0.55 * hot), body * (0.8 + 0.2 * n)); o = over(o, heat(clamp(0.42 + 0.46 * hot + 0.14 * n + vA.w - 0.25 * u, 0.0, 1.0)), core);
  color = o * live * vB.x;
}
#endif
