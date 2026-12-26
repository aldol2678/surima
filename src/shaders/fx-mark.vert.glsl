/* 바닥에 남는 것: 잘게 나눈 네모를 땅에 눕힌다. 파이고 쌓인 땅에서는 그 높이를 따라 휜다. 둥근 자국과 길게 그은 자국이 같은 셰이더다 */
attribute vec4 iA; // x, 높이, z, 태어난 때
attribute vec4 iB; // 폭의 반, 길이의 반, 도는 각, 목숨
attribute vec4 iC; // 종류, 색띠, 씨앗, 짙음
varying vec2 vP, vW; varying vec4 vK; varying vec4 vR; varying vec3 vL;
void main() {
  float age = uTime - iA.w; if (age < 0.0 || age >= iB.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = sin(iB.z), c = cos(iB.z); vec2 q = position.xy * iB.xy * 1.12; vec3 p = vec3(iA.x + q.x * c + q.y * s, iA.y, iA.z - q.x * s + q.y * c); float dug = dugAt(p.xz); p.y += dug;
  vP = q; vW = p.xz; vK = vec4(iC.x, age, iB.w, iC.z); vR = vec4(iB.x, iB.y, (iC.y + 0.5) / float(ROWS), iC.w); vL = max(uAmb * 0.9 + uSunC * 0.35 + spellLight(p, vec3(0.0, 1.0, 0.0), 0.3) * 0.6, vec3(uGain.y * 0.7));
  vec4 v = viewMatrix * vec4(p, 1.0); if (uDugAt.z > 0.5) v.xyz *= 0.985; gl_Position = projectionMatrix * v; // 굽은 땅에 살짝 묻히지 않게 당긴다
}
