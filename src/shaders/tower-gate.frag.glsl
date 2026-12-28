/* 돌문 너머로 계단이 비치는 회랑. 기둥 사이에서 실제로 넘어가는 선에만 둔다. */
uniform float uTime, uLit;
varying vec2 vP;
void main() {
  vec2 p = vP;
  float edge = 3.58 - length(vec2(p.x, max(0., p.y-3.35)));
  if (edge < -.18) discard;
  float aa = max(.009, fwidth(edge));
  float arch = 1.-smoothstep(.036,.036+aa,min(abs(edge),abs(edge-.19)));
  float ribbon = sin(p.x*9. + .43*sin(p.y*1.7+uTime))*.5+.5;
  vec2 q = p-vec2(0.,3.56);
  float r = length(q), a = atan(q.x,q.y+.00001)*1.432394;
  float da = (fract(a+.5)-.5)*.7;
  float lit = step(mod(floor(a+.5),9.)+.5,uLit);
  float gem = abs(da) * 1.75 + abs(r-1.62);
  float rune = 1.-smoothstep(.035,.035+aa,min(abs(r-1.3),abs(r-1.96)));
  rune += (1.-smoothstep(.02,.02+aa,abs(gem-.2))) + lit * (1.-smoothstep(.11,.11+aa,gem));
  rune += 1.-smoothstep(.04,.04+aa,abs(abs(q.x)*1.56+abs(q.y)-.78));
  float light = exp(-abs(edge-.09)*4.) + exp(-p.y*1.8) + .24*pow(ribbon,9.) + .36*exp(-abs(r-1.6)*3.);
  vec3 c = vec3(.012,.043,.13) + vec3(.026,.62,1.) * light;
  c += mix(vec3(.56,1.55,2.4),vec3(2.6,1.47,.33),lit*step(gem,.23))*rune;
  c += arch * vec3(.59,1.82,2.3);
  gl_FragColor = vec4(c, smoothstep(-.18,.0,edge)*min(.98,.76+.24*light+.28*rune));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
