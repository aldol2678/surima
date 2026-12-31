/* 가로 블리자드 소용돌이: 지팡이 끝에서 앞으로 뻗는 나팔꼴 회오리. 깔때기 겉면 하나에 여러 겹 나선 띠와 눈보라 결을 그린다.
   uAxisO·uAxisD·uAxisX·uAxisY: 깔때기의 시작점·축·옆·위 / uFunnel: 최대 길이, 시작 반지름, 끝 반지름, 상승 높이
   uFront: 머리 거리, 꼬리 거리(m) / uSwirlK: 짙기(0~1), 비틀림(rad), 도는 빠르기(회전/초), 흐르는 빠르기(결/초) */
#ifdef VERT
in vec2 position; uniform vec3 uAxisO, uAxisD, uAxisX, uAxisY; uniform vec4 uFunnel, uFront, uSwirlK;
out float vU, vA, vW01; out vec3 vN, vW;
void main() {
  if (uSwirlK.x <= 0.003) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float u = position.x, a = position.y, phi = a * TAU;
  float s = mix(uFront.y, uFront.x, u);
  float w01 = clamp(s / uFunnel.x, 0.0, 1.0);
  float r = uFunnel.y + (uFunnel.z - uFunnel.y) * pow(w01, 0.8);
  float tw = uSwirlK.y;
  vec3 rad = uAxisX * cos(phi + tw * w01) + uAxisY * sin(phi + tw * w01);
  r *= 1.0 + 0.06 * sin(phi * 2.0 - w01 * 9.0 - uTime * 7.5) + 0.04 * sin(phi * 3.0 + w01 * 5.0 + uTime * 5.5);
  vec3 c = uAxisO + uAxisD * s + uAxisY * (uFunnel.w * w01 * w01) + uAxisX * (0.16 * sin(w01 * 2.8 - uTime * 1.6) * w01);
  vec3 w = c + rad * r;
  vN = normalize(rad); vW = w; vU = u; vA = a; vW01 = w01;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
#else
in float vU, vA, vW01; in vec3 vN, vW; uniform vec4 uFunnel, uFront, uSwirlK; out vec4 color;
void main() {
  float fade = uSwirlK.x; if (fade <= 0.003) discard;
  float u = vU, a = vA, w = vW01, tt = uTime;
  float spin = uSwirlK.z, flow = uSwirlK.w;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float ndv = abs(dot(N, V)); float fres = pow(1.0 - ndv, 2.2);
  float ang = a - tt * spin;
  /* 굵은 나선 띠 세 가닥: 바깥으로 흐르며 돈다. 띠 안쪽 가장자리가 밝다 */
  float q1 = ang * 3.0 + w * 0.85 - tt * flow * 0.45;
  float f1 = fract(q1);
  float bandA = smoothstep(0.0, 0.05, f1) * (1.0 - smoothstep(0.26, 0.50, f1));
  float ridge = 1.0 - smoothstep(0.0, 0.035, abs(f1 - 0.04));
  /* 반대로 감기는 가는 띠 네 가닥 */
  float q2 = -ang * 4.0 + w * 1.55 - tt * flow * 0.72;
  float f2 = fract(q2);
  float bandB = smoothstep(0.0, 0.03, f2) * (1.0 - smoothstep(0.08, 0.20, f2));
  /* 길을 따라 밀려 나가는 굵은 고리: 감긴 띠가 고리마다 비스듬히 보인다 */
  float ring2 = pow(0.5 + 0.5 * sin(w * 34.0 - tt * flow * 15.0 + ang * 6.2831), 4.0);
  /* 길게 늘어선 눈보라 결 */
  float n1 = texture(uNoise, vec2(ang * 5.0 + w * 1.0, w * 1.5 - tt * flow * 0.95)).r;
  float n2 = texture(uNoise, vec2(ang * 11.0 - w * 2.0, w * 3.0 - tt * flow * 1.8)).g;
  float n3 = texture(uNoise, vec2(ang * 2.4 + w * 0.6 + 0.4, w * 0.85 - tt * flow * 0.42)).b;
  float streak = pow(max(n1 * 0.72 + n2 * 0.5, 0.0), 2.3) * 2.0;
  /* 정면 입구: 빙글 도는 동심 고리와 테두리 */
  float mouth = smoothstep(0.74, 0.98, u);
  float rings = pow(0.5 + 0.5 * sin((1.0 - u) * 74.0 - tt * spin * 10.0 + a * 6.2832), 1.7);
  float rim = smoothstep(0.984, 0.999, u);
  float ends = smoothstep(0.0, 0.06, u) * (1.0 - 0.82 * smoothstep(0.86, 1.0, u));
  float I = bandA * (0.85 + 0.50 * n1) * (0.60 + 0.65 * n3) + bandB * (0.60 + 0.50 * n2) * 0.72 + ring2 * 0.55 + streak * 0.42 + ridge * 0.90 + mouth * (rings * 0.42 + 0.06) + rim * 0.30;
  I *= ends;
  float facing = dot(vN, V);
  I *= mix(0.62, 1.0, smoothstep(-0.35, 0.35, facing));
  I *= 0.82 + 0.36 * fres;
  float alpha = clamp(I * 0.52, 0.0, 0.97) * fade * (1.0 - min(1.0, 1.6 * seeWarn(vW)));
  vec3 col = mix(uPal[1], uPal[2], clamp(I * 0.70 + fres * 0.30, 0.0, 1.0));
  col = mix(col, uPal[3], clamp(I * 1.20 - 0.70, 0.0, 1.0));
  col = mix(uPal[0] * 1.05, col, clamp(0.30 + I * 1.35, 0.0, 1.0));
  color = vec4(col * alpha * (0.90 + 0.5 * uGlow), alpha);
}
#endif
