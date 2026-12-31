/* 벽돌. 마법의 몸은 모두 이것으로 쌓는다. 남빛 돌에 금테를 두르고 금 무늬를 박았다 (주인공의 옷과 같은 짝).
   시전할 때 한 번만 올려 보내고, 날아와 앉고 뒤집히고 부서지는 것은 모두 여기서 시각으로 셈한다. 비치지 않는 몸이라 겹쳐도 값이 싸고 서로를 바르게 가린다.
   a0: 집(무리 안의 자리 또는 세계의 자리)·무리 번호 / a1: 반 크기·무늬 / a2: 갈래·때·동안·씨앗 / a3: 떠난 자리·맴도는 바퀴
   갈래: 0 쌓기 1 고리에 쌓기(접선으로 눕는다) 2 고리에 마름모로 3 빛살 조각 4 땅에서 솟는 기둥 5 파동을 타는 땅 6 기둥을 감는 계단 7 떠올랐다가 날아가는 덩이
   8 나선으로 끌려가는 땅(바닥 없는 밤, NIGHT): 뜯겨 구멍으로 든다. a3.x가 0보다 크면 들지 않고 그 반지름으로 구멍을 돌다가 터질 때 날아간다
   무리: uSpot 가운데·크기, uSpin 기울기, uAct 달이 차오른 각·달아오름·벌어진 틈·금빛, uCut 부서지는 때·미끄러지는 거리·사라지는 때, uHit 멈춘 듯 떠 있는 동안·열·힘·번지는 정도 */
#ifdef VERT
in vec3 position, normal; in vec4 a0, a1, a2, a3; uniform vec4 uSpot[GROUPS], uSpin[GROUPS], uAct[GROUPS], uCut[GROUPS], uHit[GROUPS], uDay; uniform float uSize; uniform vec3 uRight, uFace, uKey;
#ifdef NIGHT
uniform vec3 uTilt;
#endif
out vec2 vE; out vec3 vI; flat out vec2 vH, vEdge; flat out vec4 vK; flat out vec3 vL; // vK: 무늬, 열, 금빛, 씨앗 / vL: 빛, 무늬와 금테의 밝기, 무늬가 보이는 면인지
mat3 quat(vec4 q) { vec3 a = q.xyz * 2.0, x = a * q.x, y = a * q.y, z = a * q.z, w = a * q.w; return mat3(1.0 - y.y - z.z, x.y + w.z, x.z - w.y, x.y - w.z, 1.0 - x.x - z.z, y.z + w.x, x.z + w.y, y.z - w.x, 1.0 - x.x - y.y); }
mat3 about(vec3 u, float a) { float c = cos(a), s = sin(a), k = 1.0 - c; return mat3(c + u.x * u.x * k, u.y * u.x * k + u.z * s, u.z * u.x * k - u.y * s, u.x * u.y * k - u.z * s, c + u.y * u.y * k, u.z * u.y * k + u.x * s, u.x * u.z * k + u.y * s, u.y * u.z * k - u.x * s, c + u.z * u.z * k); }
/* 적의 예고가 놓인 자리와 그 앞에서는 낮게 솟는다 (0~1). 비치지 않는 몸이라 옅어질 수 없다. 높이 h까지의 몸 어디로든 예고를 가리면 비켜야 하므로 네 군데를 묻는다 */
float low(vec3 p, float h) { if (uKeepOn.x < 0.5) return 0.0; float k = 0.0; for (int i = 1; i < 5; i++) k = max(k, seeWarn(p + vec3(0.0, h * 0.25 * float(i), 0.0))); return max(onWarn(p.xz), min(1.0, 2.0 * k)); }
/* 카메라 코앞이면 0, uTame.x보다 멀면 1. 코앞을 지나는 돌 하나가 화면을 통째로 가렸다 열면 그것이 번쩍임이 된다 */
float clear(vec3 p, float r) { return uTame.x > 0.0 ? smoothstep(0.35, 1.0, (length(p - cameraPosition) - r) / uTame.x) : 1.0; }
float calmed(vec3 p) { return uTame.x > 0.0 ? smoothstep(0.30, 1.15, length(p.xz - cameraPosition.xz) / uTame.x * 0.6) : 1.0; } // 솟는 땅은 더 멀리서부터 낮아진다
/* 던져진 조각이 rel초 뒤에 있는 자리. 땅에 닿으면 한 번 튀고 미끄러지다 멎는다. 돌려주는 값: 구른 정도, 땅에 닿은 뒤의 시간 */
vec2 fling(inout vec3 p, vec3 v, float rel, float G, float half_) {
  float low = groundAt(p.xz + v.xz * 0.5) + half_, h = max(p.y - low, 0.0), tl = (v.y + sqrt(v.y * v.y + 2.0 * G * h)) / G, q1 = min(rel, tl), r2 = max(rel - tl, 0.0), vb = (G * tl - v.y) * 0.24;
  p.xz += v.xz * ((1.0 - exp(-1.1 * q1)) / 1.1 + (1.0 - exp(-7.0 * r2)) / 7.0 * exp(-1.1 * tl)); p.y = rel < tl ? p.y + v.y * rel - 0.5 * G * rel * rel : low + max(0.0, vb * r2 - 0.5 * G * r2 * r2); return vec2(q1 + min(r2, 0.12) * 0.6, r2);
}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); float mode = a2.x, seed = a2.w, t = uT - a2.y; if (t <= 0.0 && !(mode > 4.5 && mode < 5.5 && a3.y > 0.0 && uT >= a3.y)) return; // 뚜껑인 땅은 물마루보다 먼저 보인다
  vec3 s = a1.xyz, an = abs(normal), U = an.x > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), V = an.y > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), p, rnd = vec3(hash1(seed + 0.31), hash1(seed + 0.57), hash1(seed + 0.83)), ax = normalize(rnd - 0.5 + 0.01); vH = vec2(dot(U, s), dot(V, s)); vE = vec2(dot(position, U), dot(position, V)) * vH;
  float hot = 0.0, glow = 0.0, limb = 1.0, gild = 0.0, size = 1.0, k = uSize, face = an.z > 0.5 ? 1.0 : 0.0; mat3 M = mat3(uRight, vec3(0.0, 1.0, 0.0), cross(uRight, vec3(0.0, 1.0, 0.0)));
  if (mode < 2.5) {
    int g = int(a0.w + 0.5); vec4 act = uAct[g]; mat3 Q = quat(uSpin[g]); vec3 c = uSpot[g].xyz, o = Q * a0.xyz, home = c + o * uSpot[g].w * (1.0 + act.z), d = normalize(o + 0.0001); s *= uSpot[g].w; vE *= uSpot[g].w; vH *= uSpot[g].w;
    if (mode > 0.5) { vec2 r = normalize(a0.xy); if (mode > 1.5) r = normalize(vec2(r.x - r.y, r.x + r.y)); Q = Q * mat3(r.y, -r.x, 0.0, r.x, r.y, 0.0, 0.0, 0.0, 1.0); }
    float f = min(t / a2.z, 1.0), w = pow(f, 1.8), e = 1.0 - w; p = mix(a3.xyz, home, w); vec2 q = square(a3.w * e * TAU + seed * TAU); p += (uRight * q.x + vec3(-uRight.z, 0.0, uRight.x) * q.y) * (w * e * 4.0) * (1.5 + 1.4 * rnd.x) * k; // 네모 길을 감아 오르다 빨라지며 제자리에 박힌다
    size = mix(0.45, 1.0, w) * smoothstep(0.0, 0.12, f); if (f < 1.0) Q = about(ax, e * (3.0 + 5.0 * rnd.y)) * Q; float knock = f < 1.0 ? 0.0 : exp(-(t - a2.z) * 6.5); hot = max(knock * 0.75, (1.0 - step(1.0, f)) * 0.5); gild = act.w; glow = act.y;
    if (act.x > -9.0) { // 달: 빛을 받는 쪽의 조각은 뒤집혀 금빛 면을 내보인다. 달이 차면 경계를 따라 뒤집는 물결이 지나간다
      float lit = dot(d, uFace * cos(act.x) + uRight * sin(act.x)) + (rnd.z - 0.5) * 0.10, flip = smoothstep(-0.13, 0.13, lit); gild = step(0.5, flip); float mid = flip * (1.0 - flip) * 4.0; Q = Q * about(abs(a0.y) > abs(a0.x) && abs(a0.y) > abs(a0.z) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), flip * 3.14159); size *= 1.0 - 0.3 * mid; hot = gild > 0.5 ? max(max(hot, mid * 0.55), act.y * smoothstep(0.0, 0.3, t - a2.z)) : max(hot * 0.6, mid * 0.5); limb = 0.58 + 0.46 * max(dot(d, uFace), 0.0); }
    if (a1.w > 36.5) hot = max(hot, act.y * clamp(0.40 + 0.42 * dot(d, uFace) + 0.34 * (rnd.x - 0.5) + 0.05 * sin(uTime * 9.0 + seed * 60.0), 0.0, 1.0)); // 유성의 돌: 바람을 맞는 앞쪽이 희게 달아오르고 뒤는 검게 탄다
    vec4 cut = uCut[g], hit = uHit[g]; float b = uT - cut.x; if (b > 0.0) { // 가르기: 한 줄로 갈라져 두 쪽이 미끄러지고, 벤 자리부터 조각으로 부서진다. 깨진 채 멈춘 듯 떠 있다가 뒤늦게 날아가기도 한다
      b = b < hit.x ? b * 0.12 : b - hit.x * 0.88; vec3 off = home - c; float side = dot(off, uRight), way = side < 0.0 ? -1.0 : 1.0, far = abs(side) / (3.5 * k), rel = b - (0.05 + 0.16 * min(far, 1.4)) * hit.w - 0.10 * rnd.x; p += uRight * way * cut.y * (1.0 - exp(-7.0 * min(b, b - max(rel, 0.0))));
      if (rel > 0.0) { vec3 v = normalize(off + 0.001) * (3.0 + 8.0 * rnd.y) * k + uRight * way * (3.0 + 7.0 * rnd.z) * k + vec3(0.0, (0.5 + 5.0 * rnd.x) * k, 0.0) + uFace * (rnd.z - 0.35) * 7.0 * k; vec2 roll = fling(p, v * hit.z, rel, 33.0 * k, s.y); if (a1.w > 36.5) size *= uTame.x > 0.0 ? 1.0 - (0.70 + 0.18 * uTame.w) * smoothstep(0.0, 0.22 - 0.16 * uTame.w, rel) : 1.0 - 0.38 * smoothstep(0.0, 0.5, rel); Q = about(ax, roll.x * (5.0 + 9.0 * rnd.y)) * Q; hot = max(hot * exp(-rel * 3.0), 0.70 * hit.y * exp(-rel * (a1.w > 36.5 ? 1.1 + 0.8 * rnd.z : 2.4 + 1.5 * rnd.z))); } // 유성의 파편은 더 오래 달아 있다
     
      else hot = max(hot, 0.74 * hit.y * exp(-far * 3.5) * smoothstep(0.0, 0.05, b)); size *= 1.0 - smoothstep(0.0, 0.16, uT - cut.z - 0.34 * rnd.y); }
    M = Q;
  } else if (mode < 3.5) { // 빛살이 지나간 자리에 남는 조각. a2.z: 길 위의 자리, a3.w: 감아 도는 반지름
    float u = a2.z, q = t - u * 0.075, life = 0.2 + 0.24 * rnd.x + 0.12 * u; if (q <= 0.0 || q > life) return; vec3 d = normalize(a3.xyz - a0.xyz), X = normalize(cross(d, vec3(0.0, 1.0, 0.0))), Y = cross(X, d); float z = q / life; p = mix(a0.xyz, a3.xyz, u);
    if (a3.w > 0.0) { vec2 r = square(u * TAU * 3.0 + q * 7.0 + a0.w) * a3.w * (0.5 + 0.9 * z); p += X * r.x + Y * r.y; M = mat3(X, Y, d) * about(ax, q * 9.0); } else { p += (X * (rnd.y - 0.5) + Y * (rnd.z - 0.5)) * z * z * 1.6 * k; M = mat3(X, Y, d) * about(vec3(0.0, 0.0, 1.0), a0.w + z * (rnd.y - 0.5) * 3.0); }
    size = smoothstep(0.0, 0.03, q) * (1.0 - z * z); hot = 1.0 - 0.75 * z; gild = 1.0;
  } else if (mode < 4.5) { // 기둥. a2.z: 솟는 동안, a3.x: 무너지는 때, a3.y: 처음의 열
    float f = min(t / a2.z, 1.0), g = f - 1.0, up = 1.0 + 3.2 * g * g * g + 2.2 * g * g, end = smoothstep(a3.x, a3.x + 0.22, uT); p = a0.xyz; up *= (1.0 - 0.8 * low(p, 2.0 * s.y)) * clear(p, s.x); p.y += (2.0 * up * (1.0 - end) - 1.0) * s.y; size = 1.0; hot = a3.y * exp(-t * 2.6) + 0.9 * end; if (end >= 1.0) return; gild = a3.z;
  } else if (mode < 5.5) { // 파동을 타고 솟았다 가라앉는 땅. a2.y: 물마루가 닿는 때, a2.z: 높이, a3.x: 밑이 꺼진 깊이, a3.y: 뚜껑으로 덮기 시작하는 때
    float q = t - 0.05, lid = a3.y, sink = lid > 0.0 ? max(a0.y - groundAt(a0.xz), 0.0) + 0.6 : a3.x, w = smoothstep(-0.05, 0.04, q) * (1.0 - smoothstep(0.04, 0.27, q)) * (1.0 - low(a0.xyz, a2.z)) * calmed(a0.xyz) * (1.0 - 0.45 * uTame.w); if (w < 0.01 && (sink <= 0.0 || q > 0.30 || (q < 0.0 && lid <= 0.0))) return; float near = lid > 0.0 ? smoothstep(-0.16, 0.0, q) : 1.0; p = a0.xyz; p.y += w * a2.z - s.y - sink * smoothstep(0.06, 0.30, q); if (uTame.x > 0.0 && q > 0.0) size *= mix(1.0, clear(p + vec3(0.0, s.y, 0.0), s.x), smoothstep(0.0, 0.06, q)); hot = (an.y > 0.5 ? 0.62 : 0.50) * exp(-max(q, 0.0) * 9.0) * near; glow = 0.9 * exp(-max(q, 0.0) * 3.5) * near; if (uTame.x > 0.0) { float far = calmed(a0.xyz); hot *= far; glow *= mix(0.25, 1.0, far); }
  } else if (mode < 6.5) { // 계단. a3: 각·반지름·흩어지는 때
    float end = smoothstep(a3.z, a3.z + 0.32, uT), a = a3.x + 5.0 * (1.0 - exp(-1.4 * t)); vec3 X = uRight * cos(a) + vec3(-uRight.z, 0.0, uRight.x) * sin(a), Z = vec3(-X.z, 0.0, X.x); if (end >= 1.0) return; p = a0.xyz + X * a3.y * (1.0 + 1.6 * end * end) + vec3(0.0, 1.5 * end * k, 0.0); M = mat3(X, vec3(0.0, 1.0, 0.0), cross(X, vec3(0.0, 1.0, 0.0))) * about(ax, end * 5.0); size = smoothstep(0.0, 0.07, t) * (1.0 - end * end); hot = 0.80 * exp(-t * 7.0) + 0.6 * end; glow = 0.9; gild = 1.0;
  }
#ifdef NIGHT
  else if (mode > 7.5) { // 끌려가는 땅. a0.w: 뜯기기 전에 들리는 높이, a2.y: 들리기 시작하는 때, a2.z: 뜯긴 뒤 구멍에 닿기까지, a3: 붙들려 도는 반지름(m, 14 m 기준)·오르내리는 폭·터질 때의 빠르기·그때의 열
    float q = t - 0.35, k_ = clamp(q / a2.z, 0.0, 1.0), held = a3.x, blow = uT - uNight.y; if (held <= 0.0 && q >= a2.z) return; vec2 away = normalize(a0.xz - uHole.xz + 0.001); vec3 tip = vec3(away.y, 0.0, -away.x);
    p = sink(a0.xyz, a0.w * smoothstep(0.0, 0.25, k_), k_); p.y += (smoothstep(0.0, 0.35, t) - 1.0) * s.y * 1.4 + 0.25 * a0.w * smoothstep(0.1, 0.35, t) * (1.0 - k_); M = about(tip, -0.5 * smoothstep(0.0, 0.35, t)) * about(ax, max(q, 0.0) * (1.0 + 3.0 * rnd.y)); // 구멍 쪽이 먼저 들린다
    size = smoothstep(0.0, 0.12, t); hot = 0.45 * smoothstep(0.70, 1.0, k_); gild = normal.y > 0.5 ? 1.0 : 0.0; // 윗면에는 풀이 붙어 있다
    if (held > 0.0) { float w = seed * 57.0 + uNight.w * (1.25 - 0.09 * held); vec3 c = vec3(sin(w), 0.0, cos(w)) * held * uSize * mix(0.62, 1.0, uPress.x); c.y = -1.7 * dot(c.xz, uTilt.xz) + a3.y * uSize * sin(w * 2.0 + seed * 91.0); p = mix(p, uHole.xyz + c, smoothstep(0.80, 1.0, k_)); hot *= 0.5 * (1.0 - uNight.z);
      if (blow > 0.0) { vec3 v = normalize(c + vec3(0.0, 0.35 + rnd.y, 0.0) * length(c)) * a3.z * (0.55 + 0.75 * rnd.z); p = uHole.xyz + c * 0.6; vec2 roll = fling(p, v, blow, 20.0, s.y); M = about(ax, seed * TAU + roll.x * (4.0 + 7.0 * rnd.y)); size *= 1.0 - smoothstep(0.6, 1.0, roll.y - 0.7 * rnd.z); hot = a3.w * exp(-blow * (0.8 + 0.7 * rnd.x)); } }
    else size *= 1.0 - 0.80 * smoothstep(0.70, 1.0, k_); // 구멍에 가까울수록 잘게 부서져 든다
  }
#endif
  else { // 덩이. a0.w: 떠오르는 높이, a2.z: 날아가는 때, a3: 날아가는 속도·처음의 열
    float b = uT - a2.z, q = min(t, a2.z - a2.y); p = a0.xyz + vec3(0.0, a0.w * (1.0 - exp(-1.3 * q)) + 0.10 * a0.w * sin(uTime * 1.7 + seed * 40.0) * min(q, 1.0), 0.0); vec2 roll = vec2(0.0); if (b > 0.0) roll = fling(p, a3.xyz, b, 20.0, s.y);
    M = about(ax, seed * TAU + q * (0.5 + rnd.y) * min(a0.w, 1.0) + roll.x * (3.0 + 6.0 * rnd.y)); size = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.5, 0.9, roll.y - 0.7 * rnd.z)); hot = b > 0.0 ? a3.w * exp(-b * (0.55 + 0.5 * rnd.x)) : 0.34 * smoothstep(-0.9, 0.0, b); glow = hot;
  }
  if (mode < 3.5 || mode > 5.5) size *= 1.0 - 0.75 * min(1.0, 2.0 * seeWarn(p)); // 날리는 조각은 예고 앞에서 작아진다
  if (a1.w > 36.5 || mode > 6.5) size *= smoothstep(2.0, 9.0, length(p - cameraPosition) - 2.0 * max(s.x, s.z)); // 큰 파편이 눈앞을 가로막지 않는다
  if (uTame.x > 0.0 && (mode < 3.5 || mode > 5.5)) size *= clear(p, max(s.x, max(s.y, s.z)));
  vec3 w = p + M * (position * s * size), n = M * normal, eye = normalize(cameraPosition - w); vec3 r = reflect(-eye, n);
  float key = max(dot(n, uKey), 0.0);
#ifdef NIGHT
  if (a1.w > 37.5) w = mix(p, w, mix(1.0, smoothstep(5.0, 13.0, length(p - cameraPosition)), smoothstep(1.4, 2.4, uT - uNight.y)) * mix(0.45, 1.0, smoothstep(0.60, 0.80, length(cameraPosition.xz - uHole.xz) / uNight.x))); // 한가운데까지 들어선 렌즈 앞에서는 작게. 여운에 늦게 떨어지는 흙은 렌즈 가까이에서 더 작다. 환해진 비탈 앞을 검은 덩이가 줄지어 지나면 번쩍임이 된다
  if (a1.w > 37.5) { vec3 h = uHole.xyz - w; float l = length(h), lit = max(dot(n, h / max(l, 0.1)), 0.0) * uPress.y * step(uT, uNight.y) * 2.4 / (1.0 + 0.16 * l * l / max(uSize * uSize, 0.3)); if (mode < 7.5) gild = normal.y > 0.5 && seed > 0.5 ? 1.0 : 0.0; glow = lit; } // 구멍을 바라보는 면이 고리의 빛을 받는다
#endif
  vL = vec3((0.40 + 0.62 * key + 0.12 * n.y) * uDay.x * limb + uDay.y, glow, face); vEdge = vec2(dot(uKey, M * U), dot(uKey, M * V)); vK = vec4(a1.w, clamp(hot, 0.0, 1.0), gild, seed); vI = vec3(0.5 + 0.5 * r.y, pow(max(dot(r, uKey), 0.0), 5.0), pow(1.0 - max(dot(n, eye), 0.0), 3.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in vec2 vE; in vec3 vI; flat in vec2 vH, vEdge; flat in vec4 vK; flat in vec3 vL; uniform vec4 uDay; uniform vec3 uSoil; out vec4 color;
void main() {
  float kind = vK.x, hot = vK.y, px = max(fwidth(vE.x), fwidth(vE.y)), least = min(vH.x, vH.y); vec2 d = vH - abs(vE); float e = min(d.x, d.y), rim = min(0.16 * least, 0.07), band = 1.0 - smoothstep(rim - px * 0.5, rim + px * 0.7, e), bevel = (d.x < d.y ? sign(vE.x) * vEdge.x : sign(vE.y) * vEdge.y) * band; // 가장자리는 깎인 면이라 빛을 달리 받는다
  float grain = 0.86 + 0.28 * hash1(vK.w * 7.0 + 0.13), light = vL.x; vec3 gold = mix(uPal[0] * 0.75, uPal[1], smoothstep(0.15, 0.75, vI.x)) * (0.55 + 0.6 * light); gold = mix(gold, uPal[2], clamp(vI.y * 0.9 + smoothstep(0.8, 1.0, vI.x) * 0.35, 0.0, 0.85));
  vec3 stone = uStone * grain * (0.55 + 1.0 * light) * (1.0 + 0.5 * bevel) + uRim * (vI.z * 0.30 + max(bevel, 0.0) * 0.30) * (0.4 + 0.6 * uDay.x), c = stone; float shine = 0.0;
  if (kind > 32.5 && kind < 33.5) { // 달의 돌: 어두운 쪽은 남빛, 빛나는 쪽은 크림빛에 옅은 바다
    float sea = hash1(floor(vK.w * 9.0) + 3.7); vec3 rock = mix(uPal[2], uPal[3], 0.45 + 0.4 * grain - 0.2); rock = mix(rock, mix(uPal[1], uPal[2], 0.45), step(0.70, sea) * 0.75); rock *= 0.74 + 0.34 * light; rock *= 1.0 + 0.22 * bevel; rock = mix(rock, uPal[1] * 0.82, band * 0.35); c = mix(stone, rock, vK.z); shine = vK.z;
  } else if (kind > 34.5 && kind < 35.5) { c = mix(gold, uPal[2] * (0.45 + 0.65 * light), 0.6); }
#ifdef NIGHT
  else if (kind > 37.5) { // 뜯긴 흙: 네모 점이 박힌 흙덩이. 윗면은 풀이다
    vec2 g = floor(vE / least * 3.0 + 0.5); float h = hash2(g + vK.w * 71.0); vec3 soil = mix(uSoil * 0.62, uSoil * 1.35, h * h), turf_ = mix(vec3(0.075, 0.125, 0.045), vec3(0.19, 0.27, 0.085), h); c = mix(soil, turf_, max(vK.z, 0.0)) * grain * (0.45 + 0.95 * light) * (1.0 + 0.28 * bevel) + uRim * vI.z * 0.12; c += mix(uPal[1], uPal[2], 0.5) * vL.y * (0.30 + 0.35 * h) + uPal[2] * max(bevel, 0.0) * vL.y * 0.5; }
#endif
  else if (kind > 36.5) { c = mix(uSoil * 0.55, uStone * 0.8, vK.w) * grain * (0.35 + 0.9 * light) + uRim * vI.z * 0.16; c *= 1.0 + 0.35 * bevel; // 유성의 돌: 테가 없는 거친 현무암. 네모 칸마다 저마다의 때에 타올라, 갈라진 틈으로 속불이 새는 숯이 된다
    vec2 g = floor(vE / least * 2.0 + 0.5); float h = hash2(g + vK.w * 71.0), h2 = hash2(floor(g * 0.5) + vK.w * 23.0), fine = smoothstep(0.9, 0.25, px / least * 2.0), on = hot * 1.35 - mix(0.36, 0.44 * h + 0.28 * h2, fine), lit = smoothstep(0.0, 0.16, on); c = mix(c, heat(clamp(0.14 + on * 0.80, 0.0, 1.0)) * (0.80 + 0.20 * min(light, 1.0)), lit); if (uTame.x > 0.0) c = mix(mix(c, uPal[1] * 0.62, uTame.y * 0.6), uPal[3], uTame.z); hot = 0.0; }
  else if (kind > 35.5) { c = mix(uSoil * (0.5 + 0.9 * light) * grain, stone, 0.55); c = mix(c, gold, band * 0.8); }
  else {
    c = mix(stone, gold, vK.z * 0.85); c = mix(c, gold * (1.0 + 0.3 * bevel), band * (0.55 + 0.45 * vL.z)); // 금테
    if (vL.z > 0.5 && kind > 0.5) { // 박아 넣은 금 무늬
      vec2 q = (vE / least * 0.5 * 0.96 + 0.5) * 11.0; ivec2 cell = ivec2(floor(q)); vec3 m = vec3(0.0); int n = int(kind + 0.5); if (n == 34) n = 32; if (all(greaterThanEqual(cell, ivec2(0))) && all(lessThan(cell, ivec2(11)))) m = texelFetch(uInlay, ivec2((n % 8) * 11 + cell.x, (n / 8) * 11 + 10 - cell.y), 0).rgb; float blur = smoothstep(0.55, 1.4, px / least * 5.5), on = mix(m.r, 0.36, blur); c = mix(c, uStone * 0.45, (1.0 - on) * 0.30 * (1.0 - band)); c = mix(c, mix(gold, heat(0.42 + 0.58 * max(vL.y, hot)), clamp(0.25 + max(vL.y, hot) * 1.4, 0.0, 1.0)), on * (1.0 - 0.35 * m.b)); }
  }
  /* 달아오르면 모서리부터 안쪽으로 금빛이 차오른다. 돌빛과 섞지 않고 경계를 두어, 식을 때도 재처럼 뜨지 않고 이음매로 물러난다 */
  if (vL.y > 0.0 && kind < 36.5) c = mix(c, heat(0.35 + 0.55 * vL.y), band * min(vL.y * 0.8, 0.85));
  if (hot > 0.02) { float in0 = 1.0 - clamp(e / least, 0.0, 1.0), lead = in0 + hot * 1.25 - 1.0, cover = smoothstep(0.0, 0.10 + px / least, lead) * smoothstep(0.02, 0.16, hot); vec3 glow = heat(clamp(0.20 + hot * 0.55 + lead * 0.35, 0.0, 1.0)); c = mix(c, glow * (0.80 + 0.20 * min(light, 1.0) + 0.10 * bevel), cover); }
  if (uTame.y > 0.0 && kind > 35.5 && kind < 36.5) c = mix(c, uPal[1] * (0.62 + 0.26 * min(light, 1.0) + 0.12 * band) * (0.92 + 0.16 * (grain - 0.86)), uTame.y); // 불빛에 잠긴 돌은 검게 남지 않는다. 밝은 불 앞을 지나도 어두워졌다 밝아지지 않는다
  color = vec4(c, 1.0);
}
#endif
