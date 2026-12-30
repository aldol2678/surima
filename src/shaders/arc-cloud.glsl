/* 문양 뒤로 모여드는 구름. 소용돌이로 감기고, 가운데의 금빛이 아랫면을 물들인다. 밝은 하늘에서 금색이 떠 보이게 하는 어두운 바탕이기도 하다 */
#ifdef VERT
in vec2 position; uniform vec4 uAt, uTurn; out vec2 vP;
void main() { vP = position; vec3 w = uAt.xyz + turn(uTurn, vec3(position * uAt.w, 0.0)); w += turn(uTurn, vec3(0.0, 0.0, 1.0)) * dot(position, position) * uAt.w * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }
#else
in vec2 vP; uniform vec4 uCloud; uniform vec3 uShade; out vec4 color; // uCloud: 모인 정도, 금빛, 도는 각, 트인 구멍의 반지름
/* 뭉게구름은 천천히 감기는 평면에서, 빨려 드는 띠는 (각, 로그 반지름)에서 읽어 섞는다. 각은 정수 번 되풀이해 이음매가 없다 */
float puff(vec2 p, float t) {
  float r = length(p), a = atan(p.x, p.y) / TAU, l = log(r + 0.06), w = 0.55 / (r + 0.55) - uCloud.z * 0.5; vec2 q = vec2(p.x * cos(w) - p.y * sin(w), p.x * sin(w) + p.y * cos(w));
  float n = texture(uNoise, q * 0.52 + 0.13).r * 0.46 + texture(uNoise, vec2(a * 3.0 - l * 0.9 + t * 0.10, l * 0.9 + t * 0.15)).g * 0.24;
  #if LAYERS > 1
  return n + texture(uNoise, q * 1.55 - 0.31).b * 0.2 + texture(uNoise, q * 3.9 + t * 0.02).a * 0.1; }
  #else
  return n + texture(uNoise, q * 1.9 - 0.31).b * 0.3; }
  #endif
void main() {
  float r = length(vP); if (r > 1.0) discard; float t = uTime * 0.35; vec2 to = vP / max(r, 0.02); float n = puff(vP, t), n2 = puff(vP - to * 0.045, t), rise = clamp((n - n2) * 4.2 + 0.45, 0.0, 1.0); // 가운데를 보는 쪽이 빛을 받는다
  float cover = uCloud.x, edge = smoothstep(1.0, 0.3, r + (n - 0.5) * 0.8), d = smoothstep(0.60 - cover * 0.32, 0.86 - cover * 0.32, n) * edge * smoothstep(uCloud.w * 0.5, uCloud.w * 1.7 + 0.02, r + (n - 0.5) * 0.16);
  float glow = uCloud.y * exp(-r * r * 4.6), thick = smoothstep(0.25, 0.75, n); vec3 c = uShade * (0.66 + 0.8 * rise * (1.0 - 0.35 * thick)); c = mix(c, uPal[1] * (0.55 + 0.6 * rise), min(0.85, glow * (0.25 + 0.75 * rise))); c += uPal[2] * pow(rise, 5.0) * glow * 0.4;
  float al = d * cover * (0.70 + 0.28 * thick); color = vec4(c * al, al); color.rgb += uPal[1] * glow * 0.16 * (1.0 - d) * edge * uGlow;
}
#endif
