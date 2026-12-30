/* 밀려난 공기의 고리. 창이 지나간 자리에 꿰인 듯 남아 퍼지며 흩어진다. 금빛과 겨루는 둘째 색(uMist)이다
   어디서 봐도 굵기가 같은 관처럼 그린다. 갈래: 0 허공(축을 따라 선다) 1 땅(높이를 따라 눕는다). 시작할 때 한 번만 올려 보낸다 */
#ifdef VERT
in vec2 position; in vec4 a0, a1, a2, a3; // 가운데·태어난 때 / 축·사는 시간 / 처음과 마지막 반지름·굵기·씨앗 / 짙기·갈래·축을 따라 흐르는 거리·금빛
out vec2 vU; flat out vec4 vA;
void main() {
  float t = uT - a0.w, k = t / a1.w; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (t < 0.0 || k >= 1.0) return;
  vec3 z = normalize(a1.xyz), x = normalize(cross(z, abs(z.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), y = cross(z, x); float a = position.x * TAU, q = 1.0 - k, R = mix(a2.x, a2.y, 1.0 - q * q * q), wob = 1.0 + 0.05 * k * sin(a * 3.0 + a2.w * 40.0) + 0.035 * k * sin(a * 5.0 - a2.w * 70.0);
  vec3 o = x * cos(a) + y * sin(a), g = -x * sin(a) + y * cos(a), p = a0.xyz + z * a3.z * k + o * R * wob, s; if (a3.y > 0.5) { p = a0.xyz + vec3(cos(a), 0.0, sin(a)) * R; p.y = groundAt(p.xz) + 0.10; s = vec3(cos(a), 0.0, sin(a)); vec3 b = p + s * position.y * a2.z; p.y = max(p.y, groundAt(b.xz) + 0.10); p += normalize(cameraPosition - p) * 0.12; } else s = normalize(cross(g, p - cameraPosition) + 0.00001);
  float far = length(p - cameraPosition); p += s * position.y * max(a2.z * (0.6 + 0.9 * k), far * 0.0016); vU = position; vA = vec4(k, a2.w, a3.x, a3.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
#else
in vec2 vU; flat in vec4 vA; uniform vec3 uMist; out vec4 color;
void main() {
  float k = vA.x, y = abs(vU.y), n = texture(uNoise, vec2(vU.x * 2.0 + vA.y, vU.y * 0.07 + vA.y * 5.0)).r * 0.6 + texture(uNoise, vec2(vU.x * 9.0 - vA.y, vU.y * 0.22 + k * 0.4)).g * 0.4, wisp = smoothstep(k * 1.05 - 0.18, k * 1.05 + 0.2, n), tube = pow(1.0 - y, 1.4), core = smoothstep(0.62, 0.1, y + (n - 0.5) * 0.5), a = vA.z * smoothstep(0.0, 0.1, k) * wisp;
  vec3 c = mix(uMist * 0.72, mix(uMist, vec3(1.0), 0.45), core * (1.0 - 0.6 * k)); c = mix(c, mix(uPal[1], uPal[2], core), vA.w); float d = (tube * 0.55 + core * 0.6) * a; color = vec4(c * d, d * 0.92);
}
#endif
