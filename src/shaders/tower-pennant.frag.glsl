// 색실로 짠 층의 휘장. 금사로 수놓은 로마 숫자와 방 고유의 보석을 단다.
float strokes(float x,float y,float n) {
  float nearest=clamp(floor(x/.245+n*.5),0.,n-1.)-(n-1.)*.5;
  return max(abs(x-.245*nearest)-.036,abs(y)-.35);
}
float numeral(vec2 p){
  float n=uCircle;
  if(n<4.)return strokes(p.x,p.y,n);
  bool before=n==4.||n==9.;
  n=before?1.:n-5.;
  float x=p.x+(before?-1.:1.)*.127*n;
  float v=abs(abs(x)-.32*(p.y+.35));
  if(uCircle==9.)v=min(v,abs(abs(x)-.32*(.35-p.y)));
  float d=max(v-.042,abs(p.y)-.35);
  return n==0.?d:min(d,strokes(p.x+(before?.37:-.37),p.y,n));
}
void main() {
  if(dot(cameraPosition.xz,vWorld.xz)>dot(vWorld.xz,vWorld.xz))discard;
  vec2 p=(vUv-.5)*vec2(2.,5.35);
  float x=abs(p.x),y=p.y,tip=y+2.675-.73*x;
  if(tip<0. || (x>.92 && y<2.45))discard;
  vec3 gold=vec3(.99,.59,.19);
  float fold=.82+.12*sin(x*14.)+.05*sin(p.x*9.+y-uTime*1.7);
  vec3 c=mix(vec3(.012,.011,.036),uAura,.13)*fold;
  c+=gold*(lineAt(x-.854,.034)+lineAt(x-.77,.013)+lineAt(tip-.14,.065)+lineAt(tip-.32,.021));
  c+=gold*(lineAt(y-2.52,.09)+lineAt(y-2.23,.034));
  float k=abs(y-1.85)+x;
  c+=gold*lineAt(k-.235,.03);
  float r=length(p-vec2(0.,.62));
  c+=gold*(lineAt(r-.672,.024)+lineAt(r-.61,.012));
  c+=vec3(1.6,1.16,.59)*(1.-smoothstep(-.018,.018,numeral(p-vec2(0.,.62))));
  float ruby=x+abs(y+1.13)*.55;
  c+=gold*(lineAt(ruby-.41,.019)+lineAt(tip-1.39,.017)*step(.41,ruby));
  c+=uTint*(step(ruby,.26)*(.68+.49*step(.0,p.x))+.57*exp(-ruby*4.6));
  c+=uAura*.37*exp(-r*4.);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
