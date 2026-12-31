/* 얼음 서리 가시: 길 가장자리에 낮게 솟는 다섯 사면 얼음 결정. 비치는 층(반투명)이라 유리처럼 뒤가 비친다.
   a0: 밑(세계)·반너비 / a1: 높이·방위·기울기 x·기울기 z / a2: 솟는 때·씨앗·(안 씀)·(안 씀) / a3: 녹는 때 어긋남·반짝임·(안 씀)·(안 씀)
   uIceK: 녹기 시작(초), 어긋남 폭(초), 솟는 동안(초), 0 */
#ifdef VERT
in vec3 position, normal; in vec4 a0, a1, a2, a3; uniform vec4 uIceK;
out vec3 vN, vW, vL; flat out vec4 vK; flat out float vS;
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
void main() {
  float t = uT - a2.x;
  float grow = 0.0;
  if (t > 0.0) { float g = clamp(t / uIceK.z, 0.0, 1.0); grow = 1.0 - pow(1.0 - g, 2.6) + 0.20 * sin(3.14159 * g) * (1.0 - g); }
  float out0 = uIceK.x + a3.x * uIceK.y; float die = (1.0 - smoothstep(out0, out0 + 0.34, uT)) * (1.0 - onWarn(a0.xz)); // 예고 위의 가시는 줄여서 비킨다
  if (grow <= 0.001 || die <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  mat3 M = rotY(a1.y) * rotX(a1.z) * rotZ(a1.w);
  float sxz = (0.55 + 0.45 * grow) * (0.35 + 0.65 * die), sy = grow * die;
  vec3 w = a0.xyz + M * (position * vec3(a0.w * sxz, a1.x * sy, a0.w * sxz));
  vN = M * normal; vW = w; vL = position; vK = vec4(a2.y, a3.y, die, grow); vS = a0.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec3 vN, vW, vL; flat in vec4 vK; flat in float vS; uniform vec3 uKey; out vec4 color;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float ndv = abs(dot(N, V)), fres = pow(1.0 - ndv, 2.0), key = max(dot(N, uKey), 0.0);
  float glint = pow(max(dot(reflect(-V, N), uKey), 0.0), 14.0);
  float tall = clamp(vL.y, 0.0, 1.0), tip = smoothstep(0.45, 1.0, tall);
  float tw = 0.84 + 0.16 * sin(uTime * (2.4 + 3.6 * fract(vK.x * 5.7)) + vK.x * 41.0);
  /* 사면마다 빛 받는 각이 달라 면이 또렷하다. 밑은 짙고 끝은 연하다 */
  vec3 body = mix(uPal[0] * 1.1, uPal[1], clamp(0.12 + 0.42 * tall + 0.50 * key, 0.0, 1.0));
  body = mix(body, uPal[2], clamp(fres * 0.80 + glint * 1.15 + 0.16 * key, 0.0, 1.0));
  body = mix(body, uPal[3], clamp(tip * 0.62 * vK.y + glint * 0.9, 0.0, 1.0));
  float a = clamp((0.42 + 0.46 * fres + 0.32 * tip * vK.y) * vK.w * tw * (0.5 + 0.5 * vK.z), 0.0, 0.95);
  a *= 1.0 - min(1.0, 1.6 * seeWarn(vW));
  color = vec4(body * (0.72 + 0.62 * key + 0.30 * fres) * a, a);
}
#endif
