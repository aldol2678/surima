/* 날아가고 도는 몸의 겉. uShape: 0 덩어리 1 꼬리 2 초승달 3 깔때기 4 기둥 5 얇은 면 6 벽. 모양은 여기서, 결은 body.frag.glsl에서 */
attribute vec4 iA; // 자리, 크기(반지름)
attribute vec4 iB; // 향하는 쪽, 땅을 따르는가(벽)
attribute vec4 iC; // 색띠, 둘째 색띠, 씨앗, 짙음 (0보다 작으면 손에 든 것)
attribute vec4 iD; // 뚫림, 결, 딱지, 부드러움
attribute vec4 iE; // 자라남 0~1, 흩어짐 0~1, 길이, 뜨거움
attribute vec4 iF; // 둘째 색의 몫, 흐름, 옆 방향 x, z (얇은 면·벽) 또는 겹(깔때기·기둥)
varying vec2 vUv; varying vec4 vA, vB, vD; varying vec3 vL, vW; varying float vEdge, vRim;
uniform sampler2D uFlow; uniform int uShape; // 모양마다 셰이더를 따로 번역하면 첫 화면이 늦다: 한 벌을 나눠 쓴다
void main() {
  vec3 p = iA.xyz, f = iB.xyz, w = p, n = vec3(0.0, 1.0, 0.0); float R = iA.w, u = position.x, v = position.y, grow = iE.x, seed = iC.z; vEdge = 1.0; vRim = 1.0; vec2 flow = vec2(u, v);
  if (uShape == 0) {
  n = position; float bump = texture2D(uFlow, vec2(n.x + n.z * 0.7, n.y + n.z * 0.4) * 0.27 + vec2(seed, uTime * 0.35 * iF.y)).r - 0.5; vec3 q = n * R * (1.0 + bump * 0.55); q += f * dot(q, f) * 0.22; w = p + q; flow = vec2(n.x + n.z * 0.7, n.y + n.z * 0.4) * 0.5 + vec2(uTime * 0.6, 0.0); /* 감싸 붙이면 뒤에 이음매가 생긴다 */ vRim = abs(dot(n, normalize(cameraPosition - w))); vEdge = 0.35 + vRim;
  } else if (uShape == 1) {
  vec3 eye = normalize(cameraPosition - p), x = cross(f, eye); x /= length(x) + 0.06; float wide = R * (0.18 + 0.95 * pow(1.0 - v, 0.8)) * smoothstep(-0.02, 0.1, v + 0.06); w = p - f * v * iE.z * grow + x * u * wide; w.y += sin(v * 9.0 - uTime * 16.0 + seed * 9.0) * R * 0.12 * v; flow = vec2(u * 0.35, v * iE.z * 0.22); vEdge = (1.0 - abs(u)) * (1.0 - v * 0.85); n = eye;
  } else if (uShape == 2) {
  /* 칼날: 앞선이 날카롭고 뒤로 갈수록 들리며 흩어진다. 뒤에서도 옆에서도 얇아지지 않게 뒤쪽을 세운다 */
  float a = u * 1.36, r = 1.0 - v * 0.5 * (1.0 - u * u * 0.6); vec3 s = normalize(vec3(f.z, 0.0, -f.x)), up = vec3(0.0, 1.0, 0.0); w = p + (f * (cos(a) * r - 0.42) + s * sin(a) * 1.18 * r) * R + (up * 0.85 - f * 0.25) * v * v * R * 0.62 * (1.0 - u * u * 0.7) + up * u * R * 0.3; flow = vec2(u * R * 0.55, v * 0.5); vEdge = min((1.0 - abs(u)) * 1.8, 1.0) * (1.0 - v); n = normalize(up - f * 0.4);
  } else if (uShape == 3) {
  /* 깔때기와 기둥은 u = 0을 늘 카메라 쪽에 두고 뒤쪽 면부터 그린다 (parts의 back). 비치는 앞뒤가 한 번에 바르게 겹치고, 무늬는 땅에 붙어 있다
     깔때기: 아래가 좁고 위가 넓다. 가운데 줄기가 흔들린다 */
  float turn = atan(cameraPosition.x - p.x, cameraPosition.z - p.z), a = u * 6.2832 + turn; u += turn / 6.2832; float h = v * iE.z * grow * (1.0 + 0.09 * v * sin(u * 18.85 - uTime * 5.0)), layer = iF.z, prof = mix(0.22, 1.0, pow(v, 1.25)) * mix(1.0, 0.52, layer) * (1.0 + 0.1 * sin(v * 11.0 - uTime * 7.0 + layer * 2.0)); vec2 sway = vec2(sin(uTime * 2.1 + h * 0.85 + seed * 6.0), cos(uTime * 1.7 + h * 0.7 + seed * 6.0)) * 0.075 * h; n = vec3(sin(a), -0.35, cos(a)); w = p + vec3(sway.x, h, sway.y) + vec3(sin(a), 0.0, cos(a)) * R * prof * grow;
  flow = vec2(u * 2.0 + v * 1.15, v * 0.9); vRim = abs(dot(normalize(n), normalize(cameraPosition - w))); vEdge = smoothstep(0.0, 0.1, v) * smoothstep(1.03, 0.9, v) * (0.35 + 0.65 * smoothstep(0.0, 0.5, vRim));
  } else if (uShape == 4) {
  /* 기둥: 밑이 퍼지고 허리가 조이고 위에서 벌어진다 */
  float turn = atan(cameraPosition.x - p.x, cameraPosition.z - p.z), a = u * 6.2832 + turn; u += turn / 6.2832; float layer = iF.z, H = iE.z * grow, prof = (0.5 + 0.75 * pow(1.0 - v, 5.0) + 0.55 * pow(v, 3.0)) * mix(1.0, 0.5, layer); float wob = texture2D(uFlow, vec2(u * 2.0 + seed, v * 0.6 - uTime * 0.9)).r - 0.5; n = vec3(sin(a), 0.1, cos(a)); w = p + vec3(0.0, v * H * mix(1.0, 1.12, layer), 0.0) + vec3(sin(a), 0.0, cos(a)) * R * prof * (1.0 + wob * 0.7) * (0.55 + 0.45 * grow);
  flow = vec2(u * 2.0, v * iE.z * 0.17); vRim = abs(dot(normalize(n), normalize(cameraPosition - w))); vEdge = smoothstep(-0.02, 0.05, v) * smoothstep(1.0, 0.62, v + (texture2D(uFlow, vec2(u * 3.0 + seed, 0.3)).r - 0.5) * 0.5) * (0.4 + 0.6 * smoothstep(0.0, 0.45, vRim));
  } else if (uShape == 6) {
  /* 벽: 옆으로 길게 선 장막. 앞뒤로 너울거리고 윗자락이 들쭉날쭉하다. 폭과 높이는 게임의 벽 그대로다 */
  vec3 s = vec3(iF.z, 0.0, iF.w); float along = u * R, H = iE.z * grow; w = p + s * along + vec3(0.0, v * H, 0.0) + f * sin(along * 2.2 + v * 4.0 - uTime * 3.2 * iF.y + seed * 6.0) * 0.09 * (0.3 + v); w.y += dugAt(w.xz) * (1.0 - v) * iB.w; n = f; flow = vec2(along * 0.42 + seed, v * iE.z * 0.3);
  vEdge = smoothstep(1.0, 0.93, abs(u)) * smoothstep(-0.02, 0.05, v) * smoothstep(1.02, 0.6, v + (texture2D(uFlow, vec2(along * 0.21 + seed, uTime * 0.16)).r - 0.5) * 0.42);
  } else {
  vec3 s = vec3(iF.z, sqrt(max(0.0, 1.0 - iF.z * iF.z - iF.w * iF.w)), iF.w); w = p + f * (v - 0.5) * iE.z + s * u * R; flow = vec2(u, v); vEdge = (1.0 - abs(u)) * smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.8, v); n = s;
  }
  vUv = flow; vW = w; vA = vec4((iC.x + 0.5) / float(ROWS), (iC.y + 0.5) / float(ROWS), iF.x, abs(iC.w) * clearView(w, min(R, 1.6) * 0.3, step(iC.w, 0.0))); vB = iD; vD = vec4(iE.y, iE.w, iF.y, seed);
  if (uShape < 5) {
  vD.w += iF.z * 0.37; // 겹마다 다른 무늬 (5·6에서 iF.z는 방향이다)
  }
 
  vec2 rk = uRowK[int(iC.x + 0.5)]; vL = shade(uAmb + uSunC * (0.25 + 0.4 * max(0.0, dot(normalize(n), uSun))) + spellLight(w, normalize(n), 0.7) * 0.5, rk.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
