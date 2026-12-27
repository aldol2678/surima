/* 열여섯 면으로 쌓은 돌벽. 북쪽 벽감 다섯에는 직업 문장, 남쪽 문 양옆에는 승급 기록을 새긴다. */
uniform float uTime, uLit;
varying vec2 vUv, vPanel;
varying vec3 vWorld;
const vec3 brass = vec3(.75,.375,.105);
const vec3 flame = vec3(2.7,1.08,.23);
float stripe(float d,float w,float aa) {return 1.-smoothstep(w-aa,w+aa,abs(d));}
float hash(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
float crest(float i,vec2 p) {
  float d = length(p);
  vec2 a = abs(p);
  if (i < -3.) return min(max(abs(a.x-a.y*.78),a.y-.54),max(abs(a.y-.58),a.x-.58)); // 모래시계
  if (i < -1.) return (d<.62 && length(p-vec2(.25,.17))>.52) ? 0. : 1.; // 그믐달
  if (i < 1.) return min(d-.23,abs(length(vec2(.7*p.x-.55*p.y,.9*p.x+1.25*p.y))-.61)); // 궤도
  if (i < 3.) return min(max(abs(a.y-.29),a.x-.53),max(a.x,a.y-.61)); // 언령
  return min(abs(a.x+a.y-.72),abs(a.x+a.y-.31)); // 겹쳐진 공간
}
void main() {
  // 등 뒤의 벽과 붙박이 장식은 카메라와 주인공 사이에 놓일 때 걷어 낸다.
  if (dot(cameraPosition.xz,vWorld.xz) > dot(vWorld.xz,vWorld.xz)-.1) discard;
  float i = floor(vPanel.x+.5), kind = vPanel.y, y = vUv.y, x = abs(vUv.x);
  float aa = clamp(fwidth(vUv.x)*.6,.005,.09);
  float lamp = length(vec2(3.18-x,y-3.98));
  vec3 c;
  if (kind>.5) {
    float light = .46+.26*cos(3.14*(floor(vUv.x)+.5)/4.);
    c = kind>2.5 ? flame*(1.3+light) : kind>1.5 ? vec3(.095,.145,.24)*light : brass*light;
    if (kind<2.5) c+=flame*.19*exp(-abs(y-4.)*1.86);
    if (kind>2.5) c*=.98-.76*stripe(fract(vUv.x),.055,aa);
  } else {
    float row = floor(y/.78);
    vec2 block = vec2((vUv.x+3.18)/1.59+.5*mod(row,2.),y/.78);
    vec2 seam = abs(fract(block+.002)-.5);
    float joint = max(seam.x,seam.y);
    c = vec3(.087,.141,.25)*(.55+.39*hash(floor(block)+vec2(i*5.,3.)));
    c *= 1.-.55*smoothstep(.464,.497,joint);
    c *= .64+.48*exp(-.53*abs(y-4.5));
    c *= .47+.53*smoothstep(.0,.95,y);
    c += vec3(.026,.05,.073)*stripe(joint-.454,.008,.013);
    float band = mod(y,8.);
    if (band<.64 || band>7.2) c = mix(vec3(.026,.04,.083),brass*.6,stripe(band-.54,.038,aa)+stripe(band-7.29,.03,aa));
    // 남쪽 마을의 노을이 비치는 문
    if (i==8. && y<7.2) {
      float arch = length(vec2(x,max(0.,y-4.1)))-2.3;
      if (arch<.0) {
        float v = y/6.;
        c = mix(vec3(2.2,.96,.28),vec3(.23,.62,1.45),v);
        vec2 p = vec2(vUv.x-.67,y-2.62);
        c+=vec3(3.,2.,1.1)*exp(-dot(p,p)*3.);
        if (y<1.98+.23*sin(vUv.x*2.1)+.21*cos(vUv.x*3.3)) c=vec3(.73,.48,.36);
        if (y<1.18-.17*sin(vUv.x*3.)+.2*x) c=vec3(.33,.26,.25);
        c+=flame*.45*exp(5.*arch);
      } else {
        c+=brass*(stripe(arch-.16,.11,aa)+stripe(arch-.42,.027,aa));
        c+=flame*.4*exp(-4.*arch);
      }
    } else if (y<7.2 && abs(i)<=4. && mod(i,2.)==0.) {
      float arch = length(vec2(x,max(0.,y-4.5)))-2.06;
      vec3 tint = i==0. ? vec3(.08,.82,1.) : i==-4. ? vec3(.22,.65,1.) :
                 i==4. ? vec3(.19,.9,.57) : i==-2. ? vec3(.58,.26,1.) : vec3(1.,.26,.15);
      if (arch<0. && y>.53) {
        c = vec3(.012,.021,.056)+tint*.055*exp(-.4*abs(y-2.));
        float bottom = y-1.43-x*.62;
        if (x<1.22 && bottom>0. && y<6.19) {
          c += tint*(.12+.024*cos(x*14.));
          c += brass*(stripe(x-1.11,.041,aa)+stripe(bottom-.14,.055,aa)+stripe(y-6.08,.053,aa));
        }
        vec2 p=vec2(vUv.x,y-4.);
        float d=length(p);
        c+=brass*(stripe(d-.99,.03,aa)+stripe(abs(p.y)+x-1.4,.023,aa));
        c+=tint*.19*exp(-d*d);
        float symbol=crest(i,p);
        c+=(tint*1.55+.24)*(1.-smoothstep(.047-aa,.047+aa,symbol));
        c+=tint*.33*exp(-6.*abs(symbol));
      }
      c+=brass*(.85*stripe(arch-.14,.115,aa)+.62*stripe(arch-.38,.028,aa));
      c+=brass*.66*stripe(y-.67,.108,aa)*step(x,2.46);
    } else if (abs(i)==6. && y<7.2) {
      // 문장이 두 벽에 넷씩. 2~9서클 시험을 통과한 개수만큼 빛난다.
      vec2 p=vec2(x-1.08,abs(y-3.67)-1.12);
      float tier = (i < 0. ? 2. : 6.)+step(.0,vUv.x)+2.*step(y,3.67);
      float on = step(tier,uLit+.5), d = abs(p.x)+abs(p.y);
      c+=brass*(stripe(d-.94,.044,aa)+stripe(x-2.32,.05,aa)+stripe(abs(y-3.67)-2.35,.05,aa)*step(x,2.32));
      float gem = stripe(length(p)-.49,.035,aa)+stripe(d-.33,.085,aa);
      c+=mix(vec3(.09,.12,.16),vec3(.25,1.18,1.73),on)*gem+on*vec3(.14,.41,.62)*exp(-2.*d);
    } else {
      // 위로 겹겹이 이어지는 창과 살대
      float windowD = max(length(vec2(x,max(0.,band-5.36)))-1.24,1.44-band);
      if (windowD<0.) {
        float bar = max(stripe(mod(x+.31,.62)-.31,.045,aa),stripe(band-4.93,.068,aa));
        bar = max(bar,stripe(abs(band-4.26)+x-1.28,.041,aa));
        c = mix(vec3(.044,.22,.51)*(.14+band*.18),vec3(.032,.07,.125),bar);
      }
      c+=brass*.43*stripe(windowD-.17,.065,aa);
      c+=vec3(.028,.094,.17)*exp(-1.7*abs(windowD));
    }
    c+=flame*(.72*exp(-lamp*lamp*1.05)+.055*exp(-lamp*.45));
  }
  c=mix(c,vec3(.06,.16,.38),smoothstep(15.,40.,vWorld.y));
  c *= .65 + .35*smoothstep(0.,1.8,y);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
