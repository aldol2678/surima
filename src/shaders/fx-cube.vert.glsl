/* 단단한 조각. 던지고, 한 번 튀고, 멈추는 것까지 식 하나로 셈한다 */
attribute vec4 iA; // 태어난 자리, 태어난 때
attribute vec4 iB; // 빠르기, 목숨
attribute vec4 iC; // 크기, 위로 긴 정도, 중력, 저항
attribute vec4 iD; // 색띠, 처음 뜨거움, 끝 뜨거움, 놓는 법(0 던진 것 1 땅에서 솟아 박힌 것 2 이번 프레임만 3 이번 프레임만·곧게 선 것) + 4 위가 뾰족함 + 8 손에 든 것
attribute vec4 iE; // 씨앗, 기울기 x, 기울기 z, 바닥 높이
varying vec3 vN, vC, vP; varying vec4 vK;
mat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x) * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0) * mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y); } // 제자리에서 돈 다음 세상 쪽으로 기운다
void main() {
  float held = step(7.5, iD.w), how = iD.w - 8.0 * held, sharp = step(3.5, how); how -= 4.0 * sharp;
  float age = uTime - iA.w, life = iB.w; if (how > 1.5 ? iA.w < -1e5 : age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float t = clamp(age / life, 0.0, 1.0), s = iE.x, size = iC.x, g = iC.z, k = max(iC.w, 0.02); vec3 p = iA.xyz, a; vec3 v = iB.xyz;
  vec3 box = vec3(0.82 + 0.36 * fract(s * 7.3), 0.82 + 0.36 * fract(s * 3.1), 0.82 + 0.36 * fract(s * 11.7)) * vec3(1.0, iC.y, 1.0);
  if (how > 2.5) a = vec3(iE.y, s * 6.28, iE.z);
  else if (how > 1.5) { a = vec3(s * 6.28 + uTime * (1.0 + 2.0 * fract(s * 5.0)), s * 40.0 + uTime * 1.7, 0.0); }
  else if (how > 0.5) { // 솟아 박힌 돌: 0.12초에 올라오고, 끝에 가라앉는다
    float up = 1.0 - pow(1.0 - clamp(age / 0.13, 0.0, 1.0), 3.0), over = 1.0 + 0.16 * sin(clamp(age / 0.26, 0.0, 1.0) * 3.1416), sink = smoothstep(0.86, 1.0, t); a = vec3(iE.y, s * 6.28, iE.z);
    p.y = iE.w + size * iC.y * (0.5 * up * over - 0.5 + 0.34 * up - 1.5 * sink);
  } else {
    float r = size * 0.45, floorY = iE.w + r, live = age, spin = 1.0;
    if (g < -0.5) {
      float y0 = max(p.y, floorY), th = (-v.y - sqrt(max(0.0, v.y * v.y - 2.0 * g * (y0 - floorY)))) / g;
      if (age > th) { float up = -(v.y + g * th) * 0.33, t2 = age - th, th2 = -2.0 * up / g, m = min(t2, th2); p.y = floorY + max(0.0, up * m + 0.5 * g * m * m); live = th + m * 0.45; spin = 0.4 + 0.6 * th / max(age, 0.01); }
      else p.y = y0 + v.y * age + 0.5 * g * age * age;
    } else { float e = (1.0 - exp(-k * age)) / k; p.y += v.y * e + g / k * (age - e); }
    p.xz += v.xz * (1.0 - exp(-k * live)) / k; float w = live * (4.0 + 9.0 * fract(s * 5.7)) * spin; a = vec3(w + s * 9.0, s * 6.28 + w * 0.4, w * 0.3);
    size *= smoothstep(0.0, 0.05, age + 0.02) * (1.0 - smoothstep(0.78, 1.0, t));
  }
  vec3 q = position, m = normal; if (sharp > 0.5) { q.xz *= q.y > 0.0 ? 0.1 : 1.0; m = abs(m.y) > 0.5 ? m : normalize(m + vec3(0.0, 0.35, 0.0)); } // 결정: 위가 뾰족하다
  mat3 R = turn(a); vec3 n = R * m, w = R * (q * box * size) + p; float heat = how > 1.5 ? iD.y : mix(iD.y, iD.z, clamp(t * 1.5 + (fract(s * 17.0) - 0.5) * 0.3, 0.0, 1.0));
  float fade = clearView(p, size, held) * (1.0 - 0.85 * seeWarn(p + vec3(0.0, size * iC.y * 0.4, 0.0))); if (fade < 0.4) w = mix(p, w, fade / 0.4); // 단단한 조각은 비치지 않으니 줄여서 비킨다
  vN = normal; vP = position; vK = vec4(heat, (iD.x + 0.5) / float(ROWS), s, uRowK[int(iD.x + 0.5)].y);
  vC = shade(uAmb * (1.02 + 0.3 * n.y) + uSunC * max(0.0, dot(n, uSun)) * 1.35 + spellLight(p, n, 0.25) * 0.7, uRowK[int(iD.x + 0.5)].x);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
