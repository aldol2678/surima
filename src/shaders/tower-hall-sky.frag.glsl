varying vec3 vWorld;
void main() {
  float r = length(vWorld.xz);
  vec3 c = vec3(.06,.16,.38) + vec3(.23,1.1,1.65) * exp(-.37*r);
  c += vec3(2.2,2.4,2.9)*exp(-r*r*.3);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
