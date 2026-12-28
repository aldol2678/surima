// 아홉 단의 안쪽. 고리의 금속 테는 꺼진 층에서도 희미하게 보인다.
uniform float uLit, uTime;
uniform vec3 uTint;
varying vec2 vUv, vPanel;
varying vec3 vWorld;
void main() {
  float on = step(vPanel.x, uLit + .5);
  float x = fract(vUv.x * .5) - .5, y = abs(vUv.y);
  float gem = 1. - smoothstep(.35,.49,abs(x)*3.+y*.7);
  float lines = step(.78,y) + step(abs(x),.018);
  float base = .6 + .2*cos(vUv.x*.7854-uTime*.8) + .15*sin(vWorld.z*2.);
  vec3 c = vec3(.035,.072,.14) * base;
  c += vec3(.10,.09,.07) * (lines + gem);
  c += on * mix(uTint*(2.15*base+.44),vec3(1.65,1.17,.44),min(1.,lines));
  c += on * (gem*vec3(2.,1.7,1.1)+mix(uTint,vec3(1.),.52)*(1.-smoothstep(.0,.29,y)));
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
