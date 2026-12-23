/* 그림 입자. 태어날 때 한 번만 적고, 움직임은 모두 여기서 셈한다 (프로세서는 매 프레임 할 일이 없다) */
attribute vec4 iA; // 태어난 자리, 태어난 때
attribute vec4 iB; // 빠르기, 목숨
attribute vec4 iC; // 처음 크기, 커지는 배수, 중력, 저항
attribute vec4 iD; // 그림(0~7, 8은 빛) + 장 × 16, 색띠, 도는 빠르기, 늘어남
attribute vec4 iE; // 처음 뜨거움, 끝 뜨거움, 기울기, 짙음
attribute vec4 iF; // 놓는 법(0 카메라 쪽 1 가는 쪽으로 늘임 2 바닥에 눕힘 3 가는 쪽을 보고 섬 4 곧게 섬), 도는 반지름, 도는 각, 바닥 높이
varying vec2 vP; varying vec4 vT; varying vec4 vK; varying vec3 vL, vW;
void main() {
  float age = uTime - iA.w, life = iB.w;
  if (age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = age / life, k = max(iC.w, 0.02), e = (1.0 - exp(-k * age)) / k, g = iC.z, art = mod(iD.x, 16.0), mode = iF.x;
  vec3 v = iB.xyz, p = iA.xyz + v * e; p.y += g / k * (age - e); vec3 now = v * exp(-k * age); now.y += g * e;
  if (iD.z != 0.0) { float a = iF.z + iD.z * e * 1.4, r = iF.y + length(v.xz) * e; vec2 d = vec2(sin(a), cos(a)); p.xz = iA.xz + d * r; now = vec3(d.y * iD.z * r, now.y, -d.x * iD.z * r); }
  float size = iC.x * mix(1.0, iC.y, 1.0 - (1.0 - t) * (1.0 - t)) * smoothstep(0.0, 0.08, t + 0.02);
  if (art < 7.5 && mode < 1.5 || mode > 3.5) p.y = max(p.y, iF.w + size * (mode > 3.5 ? 0.62 : art > 2.5 && art < 5.5 ? 0.3 : 0.55)); // 바닥에 반쯤 묻히지 않게
  if (mode > 1.5 && mode < 2.5) p.y = iF.w + 0.07 + iE.z * 0.01;
  vec2 q = position.xy; float s = sin(iE.z), c = cos(iE.z); vec3 w; vec3 toEye = normalize(cameraPosition - p);
  if (mode < 0.5) { float a = iE.z + (art > 3.5 && art < 5.5 ? age * (3.0 + 5.0 * fract(iE.z * 3.7)) * sign(iE.z - 3.14) : art > 0.5 && art < 1.5 ? age * 0.35 * sign(iE.z - 3.14) : 0.0); s = sin(a); c = cos(a); vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), y = cross(toEye, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }
  else if (mode < 1.5) { vec3 f = now / (length(now) + 0.001), x = cross(f, toEye); x /= length(x) + 0.02; float l = size * (1.0 + iD.w * min(length(now) * 0.12, 3.0)); w = p + x * q.x * size + f * q.y * l; }
  else if (mode < 2.5) w = p + vec3(q.x * c - q.y * s, 0.0, q.x * s + q.y * c) * size;
  else if (mode < 3.5) { vec3 f = v / (length(v) + 0.001), x = normalize(cross(vec3(0.0, 1.0, 0.0), f)), y = cross(f, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }
  else { vec3 x = normalize(vec3(toEye.z, 0.0, -toEye.x)); float lean = sin(iE.z * 5.0 + uTime * 7.0) * 0.12 + clamp(dot(v.xz, x.xz) * 0.09, -0.42, 0.42); w = p + x * (q.x * sign(iE.z - 3.14) + (q.y + 1.0) * lean) * size + vec3(0.0, 1.0, 0.0) * q.y * size * 1.15; }
  int row = int(iD.y + 0.5); vec2 rk = uRowK[row];
  vL = mix(vec3(1.0), uAmb * 0.95 + uSunC * 0.4 + spellLight(p, vec3(0.0, 1.0, 0.0), 0.8) * 0.55, rk.x);
  float turn = art < 0.5 ? floor(age * 11.0 + iE.z) : art > 5.5 && art < 6.5 ? floor(age * 26.0 + iE.z) : 0.0; // 불길과 번개는 장을 넘긴다
  vP = q; vW = w; if (art > 5.5 && art < 6.5 && mode > 0.5) { q.y = -q.y; turn = 0.0; } // 뻗어 나가는 번개는 뿌리가 안쪽이고, 장을 넘기지 않는다 (깜빡이지 않게)
  vT = vec4((q.x * 0.459 + 0.5 + art) / 8.0, (q.y * 0.459 + 0.5 + mod(floor(iD.x / 16.0) + turn, 4.0)) / 4.0, (iD.y + 0.5) / float(ROWS), art);
  vK = vec4(mix(iE.x, iE.y, t), iE.w * clearView(p, size) * (1.0 - (mode > 1.5 && mode < 2.5 || art > 0.5 && art < 1.5 || art > 7.5 ? 0.78 : 0.4) * onWarn(p.xz)), smoothstep(art > 1.5 && art < 5.5 ? 0.75 : 0.22, 1.0, t), rk.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
