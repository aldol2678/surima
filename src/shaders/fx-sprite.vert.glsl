/* 그림 입자. 태어날 때 한 번만 적고, 움직임은 모두 여기서 셈한다 (프로세서는 매 프레임 할 일이 없다) */
attribute vec4 iA; // 태어난 자리, 태어난 때
attribute vec4 iB; // 빠르기, 목숨
attribute vec4 iC; // 처음 크기, 커지는 배수, 중력, 저항
attribute vec4 iD; // 그림(0~15, 16은 빛) + 장 × 32, 색띠, 도는 빠르기, 늘어남
attribute vec4 iE; // 처음 뜨거움, 끝 뜨거움, 기울기, 짙음
attribute vec4 iF; // 놓는 법(0 카메라 쪽 1 가는 쪽으로 늘임 2 바닥에 눕힘 3 가는 쪽을 보고 섬 4 곧게 섬) + 8 손에 든 것, 도는 반지름, 도는 각, 바닥 높이
varying vec2 vP; varying vec4 vT; varying vec4 vK; varying vec3 vL, vW; varying vec2 vG; // vG: 자라는 높이, 연기가 땅에서 떨어진 만큼
void main() {
  float age = uTime - iA.w, life = iB.w;
  if (age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = age / life, k = max(iC.w, 0.02), e = (1.0 - exp(-k * age)) / k, g = iC.z, art = mod(iD.x, 32.0), held = step(7.5, iF.x), mode = iF.x - 8.0 * held;
  float bit = art > 2.5 && art < 5.5 || art > 10.5 && art < 11.5 || art > 12.5 && art < 15.5 ? 1.0 : 0.0, light = art > 0.5 && art < 1.5 ? 0.6 : art > 3.5 && art < 4.5 || art > 12.5 && art < 13.5 || art > 14.5 && art < 15.5 ? 0.9 : art > 9.5 && art < 10.5 ? 0.75 : art < 0.5 || art > 1.5 && art < 2.5 ? 0.2 : 0.0; // bit: 작은 조각, light: 바람에 실리는 정도
  vec3 v = iB.xyz, p = iA.xyz + v * e; p.y += g / k * (age - e); vec3 now = v * exp(-k * age); now.y += g * e;
  if (iD.z != 0.0) { float a = iF.z + iD.z * e * 1.4, r = iF.y + length(v.xz) * e; vec2 d = vec2(sin(a), cos(a)); p.xz = iA.xz + d * r; now = vec3(d.y * iD.z * r, now.y, -d.x * iD.z * r); }
  if (mode < 1.5 || mode > 3.5) p.xz += uBlow * light * (1.0 - held) * age * min(1.0, age * 1.6);
  if (art > 9.5 && art < 10.5) p.xz += vec2(sin(age * 3.1 + iE.z), cos(age * 2.7 + iE.z * 2.0)) * 0.07 * min(age * 2.0, 1.0); // 거품은 비틀거린다
  float size = iC.x * mix(1.0, iC.y, 1.0 - (1.0 - t) * (1.0 - t)) * smoothstep(0.0, 0.08, t + 0.02);
  if (held < 0.5 && (art < 15.5 && mode < 1.5 || mode > 3.5)) p.y = max(p.y, iF.w + size * (mode > 3.5 ? (art > 7.5 ? 1.02 : 0.62) : bit > 0.5 ? 0.3 : 0.55)); // 바닥에 반쯤 묻히지 않게
  if (mode > 1.5 && mode < 2.5) p.y = iF.w + 0.07 + iE.z * 0.01;
  if (art > 9.5 && art < 10.5 && t > 0.9) size *= 1.0 + (t - 0.9) * 3.0;
  vec2 q = position.xy; float s = sin(iE.z), c = cos(iE.z); vec3 w; vec3 toEye = normalize(cameraPosition - p + vec3(0.00001, 0.0, 0.0));
  if (mode < 0.5) { float a = iE.z + (art > 3.5 && art < 5.5 || art > 12.5 && art < 13.5 ? age * (3.0 + 5.0 * fract(iE.z * 3.7)) * sign(iE.z - 3.14) : (art > 0.5 && art < 1.5 || art > 14.5) && art < 15.5 ? age * 0.35 * sign(iE.z - 3.14) : 0.0); s = sin(a); c = cos(a); vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), y = cross(toEye, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }
  else if (mode < 1.5) { vec3 f = now / (length(now) + 0.001), x = cross(f, toEye); x /= length(x) + 0.02; float l = size * (1.0 + iD.w * min(length(now) * 0.12, 3.0)); w = p + x * q.x * size + f * q.y * l; }
  else if (mode < 2.5) { w = p + vec3(q.x * c - q.y * s, 0.0, q.x * s + q.y * c) * size; w.y += dugAt(w.xz) - dugAt(p.xz); }
  else if (mode < 3.5) { vec3 f = length(v) > 0.0001 ? normalize(v) : vec3(0.0, 0.0, 1.0), x = cross(vec3(0.0, 1.0, 0.0), f); x = length(x) > 0.0001 ? normalize(x) : vec3(1.0, 0.0, 0.0); /* 멈춘 것과 곧게 위를 보는 것도 자리가 있게 */ vec3 y = cross(f, x); w = p + (x * (q.x * c - q.y * s) + y * (q.x * s + q.y * c)) * size; }
  else { vec3 x = normalize(vec3(toEye.z, 0.0, -toEye.x)); float lean = sin(iE.z * 5.0 + uTime * (art > 7.5 ? 1.8 : 7.0)) * (art > 13.5 ? 0.02 : 0.12) + dot(uBlow, x.xz) * 0.03 * (1.0 - held) + clamp(dot(v.xz, x.xz) * 0.09, -0.42, 0.42); w = p + x * (q.x * sign(iE.z - 3.14) + (q.y + 1.0) * lean) * size + vec3(0.0, 1.0, 0.0) * q.y * size * 1.15; }
  int row = int(iD.y + 0.5); vec2 rk = uRowK[row];
  vL = shade(uAmb * 0.95 + uSunC * 0.4 + spellLight(p, vec3(0.0, 1.0, 0.0), 0.8) * 0.55, rk.x);
  float turn = art < 0.5 ? floor(age * 11.0 + iE.z) : art > 5.5 && art < 6.5 ? floor(age * 26.0 + iE.z) : 0.0, page = floor(iD.x / 32.0); if (art > 9.5 && art < 10.5 && t > 0.9) page = 3.0; // 불길과 번개는 장을 넘기고, 거품은 마지막에 터진 그림이 된다
  vG.x = art > 7.5 && art < 8.5 || mode > 3.5 && art > 13.5 && art < 14.5 ? -1.0 + 2.1 * (1.0 - pow(1.0 - clamp(age / 0.42, 0.0, 1.0), 2.0)) : 2.0; // 덩굴과 쇳가루는 밑에서부터 자란다
  vG.y = art > 0.5 && art < 1.5 && held < 0.5 && (mode < 1.5 || mode > 3.5) ? (w.y - iF.w) / (0.4 * size) : 2.0;
  vP = q; vW = w; if (art > 5.5 && art < 6.5 && mode > 0.5) { q.y = -q.y; turn = 0.0; } // 뻗어 나가는 번개는 뿌리가 안쪽이고, 장을 넘기지 않는다 (깜빡이지 않게)
  vT = vec4((q.x * 0.459 + 0.5 + art) / 16.0, (q.y * 0.459 + 0.5 + mod(page + turn, 4.0)) / 4.0, (iD.y + 0.5) / float(ROWS), art);
  vK = vec4(mix(iE.x, iE.y, t), iE.w * clearView(p, size, held) * (1.0 - (mode > 1.5 && mode < 2.5 || art > 0.5 && art < 1.5 || art > 15.5 ? 0.78 : 0.4) * onWarn(p.xz)), smoothstep(art > 9.5 && art < 10.5 ? 0.97 : bit > 0.5 || art > 1.5 && art < 2.5 || art > 7.5 && art < 8.5 ? 0.75 : 0.22, 1.0, t), rk.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
