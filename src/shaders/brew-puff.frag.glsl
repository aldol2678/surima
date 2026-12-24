/* 김과 불티, 구슬의 빛. 둥글고 가장자리가 부드럽다 */
uniform vec3 uColor;
uniform float uKind, uOpacity;
varying float vAlpha, vHot;

void main() {
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
  float soft = uKind < 0.5 ? (1.0 - d) * (1.0 - d) : uKind < 1.5 ? smoothstep(1.0, 0.2, d) : pow(1.0 - d, 2.4);
  vec3 col = uKind > 0.5 && uKind < 1.5 ? mix(uColor, vec3(1.0, 0.95, 0.8), vHot * 0.7) : uColor;
  gl_FragColor = vec4(col, soft * vAlpha * uOpacity);
  #include <colorspace_fragment>
}
