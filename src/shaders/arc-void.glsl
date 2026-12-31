/* 꺼지는 하늘. 화면 한 장을 가장 먼 깊이에 펴서 하늘과 먼 산에만 칠한다. 땅과 나무와 적은 이미 깊이를 적어 두었으므로 덮이지 않는다
   갈래가 둘이다. STARS가 아니면 어둠: 하늘이 저물고, 구멍 쪽에서부터 별 하나 없는 검정이 번진다. STARS면 별: 점으로 떠 있다가 구멍 쪽 것부터 꺼지고, 남은 것은 휘어진 줄이 되어 빨려 든다. 터진 뒤에는 시간을 거꾸로 돌리듯 구멍에서 쏟아져 나와 제자리로 돌아간다
     uSky: 검정이 번진 각(라디안), 밤의 짙기, 검정의 짙기, 구멍 쪽 하늘에 고인 빛 / uFlow: 별이 흘러간 정도, 줄의 길이, 별의 밝기, 꺼진 별까지 다 보이는 정도 / uLanes: 별이 놓이는 줄의 수 */
#ifdef VERT
in vec2 position; out vec3 vR;
void main() { vR = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0) * mat3(viewMatrix); gl_Position = vec4(position, 1.0, 1.0); }
#else
in vec3 vR; uniform vec4 uSky, uFlow; uniform float uLanes; out vec4 color;
void main() {
  vec3 d = normalize(vR), h = normalize(uHole.xyz - cameraPosition), X = normalize(cross(h, vec3(0.0, 1.0, 0.0))), Y = cross(X, h); float rho = max(acos(clamp(dot(d, h), -1.0, 1.0)), 0.004), th = atan(dot(d, X), dot(d, Y)); // rho: 구멍에서 벌어진 각, th: 구멍을 도는 각
#ifndef STARS
  float n = texture(uNoise, vec2(th * 0.32, rho * 0.30 - uTime * 0.02)).r - 0.5, gone = smoothstep(uSky.x + 0.16, uSky.x - 0.08, rho + n * 0.22) * uSky.z, up = max(d.y, 0.0);
  vec3 night = mix(vec3(0.030, 0.034, 0.105), vec3(0.008, 0.011, 0.040), smoothstep(0.0, 0.7, up)); float a = max(uSky.y, gone); vec3 c = night * (1.0 - gone);
  float lap = exp(-abs(rho + n * 0.22 - uSky.x) * 9.0) * uSky.z * smoothstep(0.02, 0.3, uSky.x) * smoothstep(1.9, 0.8, uSky.x); c += mix(uPal[0], uPal[1], lap) * lap * 0.9; // 검정이 하늘을 베어 물며 번지는 가장자리
  float low = exp(-rho * 2.4) * exp(-up * 5.0) * (0.75 + 0.5 * n); c += mix(uPal[0], uPal[1], 0.35) * low * uSky.w; color = vec4(c * a, a);
#else
  float B = rho * rho + uFlow.x, A = th - SPIN * log(rho), dA = TAU / uLanes, dB = 0.72 * dA, x = mod(A / dA, uLanes), lane = floor(x), j0 = floor(B / dB), lean = sqrt(1.0 + SPIN * SPIN), px = 1.25 * length(vec2(dFdx(vR.x), length(vec2(dFdx(vR.y), dFdx(vR.z)))) / length(vR)), sum = 0.0, warm = 0.0; x = (fract(x) - 0.5) * dA;
  for (int i = 0; i < 4; i++) { // 별은 (A, B)의 칸마다 하나. A는 나선을 따라 변하지 않는 값, B는 흐르면서 고르게 줄어드는 값이라, 흐른 뒤에도 이 자리의 별이 어디서 왔는지 곧바로 안다
    float j = j0 - float(i); vec3 q = vec3(hash2(vec2(lane, j)), hash2(vec2(lane + 91.7, j)), hash2(vec2(lane - 37.3, j + 11.0))); float b = (j + 0.5 + (q.x - 0.5) * 0.7) * dB; if (b < 0.0) break;
    float was = sqrt(b), left = smoothstep(uSky.x - 0.06, uSky.x + 0.05, was + (q.z - 0.5) * 0.30), stay = step(0.58, q.z), seen = step(0.42, q.y) * max(max(left, stay), uFlow.w); if (seen <= 0.0) continue; // 구멍 쪽 별부터 하나씩 꺼진다. 다섯에 둘은 버티다가 끌려간다
    float a = x - (q.y - 0.71) * 1.2 * dA, db = B - b, across = abs(a) * rho / lean, along = db / (2.0 * rho) * lean, mag = pow(fract(q.y * 53.0 + q.x), 3.0), w = max(px, 0.0014 + 0.0026 * mag), tail = uFlow.y / (2.0 * rho) * lean;
    float head = step(max(across, abs(along)), w), streak = step(across, w * 0.75) * step(0.0, along) * exp(-along / max(tail, 1e-4)) * step(0.004, uFlow.y) * step(along, tail * 3.0), last = left * (1.0 - left) * 4.0; // last: 꺼지기 직전에 한 번 밝아진다
    float lit = (0.35 + 0.65 * mag) * (0.80 + 0.20 * sin(uTime * (1.5 + 3.0 * q.x) + q.z * 40.0)); sum = max(sum, max(head * (lit + 0.5 * last), streak * (0.55 + 0.45 * mag)) * seen); warm = max(warm, head * q.x);
  }
  if (sum < 0.01) discard; float k = min(1.0, sum) * uFlow.z; color = vec4(mix(uPal[1], uPal[3], clamp(0.35 + 0.65 * sum, 0.0, 1.0)) * k, k);
#endif
}
#endif
