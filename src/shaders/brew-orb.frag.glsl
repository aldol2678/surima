/* 마법 구슬: 속에서 두 색이 돌고 가장자리가 빛난다. uHeat가 오르면 붉은빛에서 흰빛으로 달아오른다 */
uniform float uTime, uHeat, uTwo, uFlash;
uniform vec3 uA, uB;
varying vec3 vN, vV, vL;

void main() {
  float rim = pow(1.0 - max(0.0, dot(normalize(vN), normalize(vV))), 2.2);
  float turn = uTime * 1.7, band = sin(vL.y * 9.0 + sin(vL.x * 7.0 + turn) * 1.8 + turn) * 0.5 + 0.5;
  vec3 col = mix(uA, uB, uTwo * smoothstep(0.35, 0.65, band)) * (0.75 + 0.45 * band);
  col += rim * mix(uA, vec3(1.0), 0.55) * 1.4;
  vec3 hot = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.97, 0.82), smoothstep(0.45, 1.0, uHeat)) * (1.2 + 0.25 * sin(uTime * 31.0));
  col = mix(col, hot, smoothstep(0.0, 0.85, uHeat) * 0.92) + uFlash;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
