/* 빙정 조각: 반투명 얼음 결정. 창의 벽돌 상자, 사슬 고리, 다이아 파편이 모두 이 셰이더를 쓴다.
   a0: 자리·가로 반지름 / a1: 회전(사원수) / a2: 세로 반지름·깊이 반지름·달아오름·씨앗 / a3: 짙기·심의 밝기·안 씀·안 씀
   바깥은 프레넬로 밝아지고, 면마다 각지게 빛나며, 속의 심과 달아오름이 안에서 새어 나온다. 알파를 미리 곱해 내보낸다 */
#ifdef VERT
in vec3 position, normal; in vec4 a0, a1, a2, a3;
out vec3 vN, vW; flat out vec4 vK; // vK: 달아오름, 짙기, 심, 씨앗
mat3 quat(vec4 q) { vec3 a = q.xyz * 2.0, x = a * q.x, y = a * q.y, z = a * q.z, w = a * q.w; return mat3(1.0 - y.y - z.z, x.y + w.z, x.z - w.y, x.y - w.z, 1.0 - x.x - z.z, y.z + w.x, x.z + w.y, y.z - w.x, 1.0 - x.x - y.y); }
void main() {
  mat3 Q = quat(a1);
  vec3 w = a0.xyz + Q * (position * vec3(a0.w, a2.x, a2.y));
  vN = Q * normal; vW = w; vK = vec4(a2.z, a3.x, a3.y, a2.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec3 vN, vW; flat in vec4 vK; uniform vec3 uKey; uniform vec4 uDay; out vec4 color;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N;
  float ndv = abs(dot(N, V)), fres = pow(1.0 - ndv, 2.2), key = max(dot(N, uKey), 0.0), glint = pow(max(dot(reflect(-V, N), uKey), 0.0), 14.0);
  float tw = 0.86 + 0.14 * sin(uTime * (2.2 + 3.2 * fract(vK.w * 7.3)) + vK.w * 40.0);
  float hot = clamp(vK.x, 0.0, 1.0), core = clamp(vK.z, 0.0, 1.0), alpha = vK.y;
  vec3 body = mix(uPal[0], uPal[1], clamp(0.28 + 0.40 * key + 0.22 * uDay.x, 0.0, 1.0));
  body = mix(body, uPal[2], clamp(fres * 0.85 + glint * 1.15 + 0.10 * key, 0.0, 1.0));
  body = mix(body, uPal[3], clamp(core * (0.32 + 0.48 * key) + hot * 0.55 + glint * 0.55, 0.0, 1.0));
  float a = clamp(alpha * (0.34 + 0.44 * fres + 0.30 * core + 0.26 * hot) * tw, 0.0, 1.0) * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  vec3 c = body * (0.72 + 0.42 * key + 0.30 * core + 0.50 * hot) * uGlow;
  color = vec4(c * a, a);
}
#endif
