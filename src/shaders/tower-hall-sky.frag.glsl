varying vec3 vWorld;
uniform vec3 uTint;
void main() {
  float r = length(vWorld.xz);
  vec3 c = vec3(.024,.035,.07) + uTint * (.29 + 1.68 * exp(-.37*r));
  c += vec3(2.2,2.4,2.9)*exp(-r*r*.3);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
