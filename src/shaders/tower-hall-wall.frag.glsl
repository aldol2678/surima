/* 열여섯 면으로 쌓은 돌벽. 층마다 열린 문 위에는 방의 문장, 남쪽 문 양옆에는 승급 기록을 새긴다. */
uniform float uTime, uLit, uLevel;
uniform vec3 uTint;
uniform vec4 uDoors[16];
varying vec2 vUv, vPanel;
varying vec3 vWorld;
const vec3 brass = vec3(.75,.375,.105);
const vec3 flame = vec3(2.7,1.08,.23);
float stripe(float d,float w,float aa) {return 1.-smoothstep(w-aa,w+aa,abs(d));}
float hash(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
float crest(float theme,vec2 p) {
  float d = length(p);
  vec2 a = abs(p);
  if (theme==2.) { // 검
    float blade = max(a.x-.054,max(-p.y-.21,p.y+1.5*a.x-.72));
    return min(blade,min(max(a.x,abs(p.y+.4)-.16),max(abs(p.y+.21),a.x-.4)));
  }
  if (theme==3.) return min(d-.23,abs(length(vec2(.7*p.x-.55*p.y,.9*p.x+1.25*p.y))-.61)); // 궤도
  if (theme==4.) return min(max(abs(a.x-a.y*.78),a.y-.54),max(abs(a.y-.58),a.x-.58)); // 모래시계
  if (theme==5.) return min(abs(a.x+a.y-.72),abs(a.x+a.y-.31)); // 겹쳐진 공간
  if (theme==6.) return max(d-.55,.58-length(p-vec2(.25,.17))); // 그믐달
  if (theme==7.) return min(max(abs(a.y-.29),a.x-.53),max(a.x,a.y-.61)); // 언령
  if (theme==8.) return min(d-.1,abs(min(length(a-vec2(.46,0.)),length(a-vec2(0.,.46)))-.19)); // 네 원소
  if (theme==9.) return min(min(a.x,a.y)+.32*max(a.x,a.y)-.16,abs(d-.57)); // 별
  if (theme==11.) return min(max(min(a.x,abs(a.x*.5-.866*a.y)),d-.75),abs(d-.41)); // 눈 결정
  if (theme==12.) return min(abs(length(vec2(p.x*(1.4+.65*p.y),p.y))-.61),length(p+vec2(0.,.21))-.2); // 불씨
  float fold = p.y+.08-.19*sin(a.x*3.84);
  vec2 page = abs(vec2(a.x-.3,fold))-vec2(.3,.39);
  return min(abs(max(page.x,page.y)),max(abs(fold+.57),a.x-.68)); // 펼친 책
}
// 층을 새긴 수직 깃발. 같은 문장을 찾아도 층은 달라질 수 있다.
float numeral(vec2 p) {
  float n = uLevel;
  if (n==8.) p.x = 1.17*p.x+.044;
  float v = abs(p.x+.21*clamp(n-5.,-1.,3.));
  float glyph = n==9. ? abs(abs(p.x-.21)-abs(p.y)*.67) : abs(v-.33*p.y-.22);
  if (n<4.) glyph=2.;
  float count = n<4. ? n : (n==4. || n==9. ? 1. : n-5.);
  float start = n<4. ? -.21*(n-1.) : (n==4. || n==9. ? -.58 : .75-.21*count);
  if (count>0.) {
    float bar = abs(p.x-start-.42*clamp(floor((p.x-start)/.42+.5),0.,count-1.));
    glyph = min(glyph,min(bar,max(bar-.11,abs(abs(p.y)-.55))));
  }
  return max(glyph,abs(p.y)-.55);
}
vec3 gateway(vec4 door,vec2 uv,float aa) {
  vec3 ink = door.rgb;
  float x=abs(uv.x), y=uv.y;
  float arch = length(vec2(x,max(0.,y-4.2)))-2.04;
  float drift = .55+.22*sin(uv.x*4.3+y*.66-uTime)+.18*sin(uv.x*7.3-y*.4+uTime*.65);
  vec3 c = vec3(.005,.011,.032)+ink*(.035+.17*drift*drift);
  c += ink*(.33*exp(-abs(y-.95))+.53*exp(2.1*arch));
  float ripple = 1.+.092*sin(uv.x*2.5+y*2.7-uTime);
  c += ink*(.23*stripe(arch+.22*ripple,.035,aa)+.86*exp(6.*arch));
  // 별가루가 올라가는 문 안쪽, 빛 속으로 사라지는 계단
  vec2 cell = uv*1.85-vec2(0.,uTime*.56+door.w);
  float seed = hash(floor(cell)*vec2(5.3,8.21)+door.w);
  float dotD = length(fract(cell)-.21-.58*fract(vec2(19.,11.)*seed));
  c += (ink+.29)*step(.44,seed)*(1.-smoothstep(.0,.09+aa,dotD))*(.7+.4*sin(uTime*2.+seed*21.));
  if (y<.9) {
    float edge = y*(4.+y*2.);
    float width = 1.93-1.41*y;
    c *= .16+.45*y;
    if (x<width) {
      c += ink*(.12+.50*stripe(fract(edge)-.79,.083,aa*4.)+.2*fract(edge));
      c += brass*.6*stripe(x-width+.08,.071,aa);
    }
  }
  vec2 p = vec2(uv.x,y-3.78-.073*sin(uTime+door.w));
  float d = length(p), symbol = crest(door.w,p*.9);
  c *= .26+.74*smoothstep(.75,1.15,d);
  c += brass*(stripe(d-1.03,.04,aa)+stripe(abs(p.y)+x-1.5,.022,aa));
  c += ink*(.22*exp(-d*d)+.44*exp(-5.*abs(symbol))+.67*stripe(d-1.14,.019,aa));
  c += (ink*1.65+.37)*(1.-smoothstep(.055-aa,.055+aa,symbol));
  return c;
}
void main() {
  // 등 뒤의 벽과 붙박이 장식은 카메라와 주인공 사이에 놓일 때 걷어 낸다.
  if (dot(cameraPosition.xz,vWorld.xz) > dot(vWorld.xz,vWorld.xz)-.1) discard;
  float i = floor(vPanel.x+.5), kind = vPanel.y, y = vUv.y, x = abs(vUv.x);
  float aa = clamp(fwidth(vUv.x)*.6,.005,.09);
  float lamp = length(vec2(3.18-x,y-3.98));
  vec4 door = uDoors[int(i)+7];
  vec3 c;
  if (kind>3.5) {
    // 한 장씩 깎은 황동 아치돌과 안쪽 모서리를 따라 이어지는 빛
    float stone = .53+.25*cos(floor(vUv.x)*3.52);
    c = mix(brass*stone,vec3(.036,.046,.076)+door.rgb*.095,step(2.,y));
    c += brass*(stripe(y-2.81,.08,.06)+.35*stripe(y-3.15,.09,.06));
    c *= 1.-.75*stripe(.5-abs(fract(vUv.x)-.5),.036,aa);
    c += door.rgb * (1.4*stripe(y-1.02,.17,.12)+.7*exp(-2.55*abs(y-1.)));
    c += (door.rgb+.18)*stripe(abs(fract(vUv.x)-.5)+.63*abs(y-2.41),.105,aa);
  } else if (kind>.5) {
    float light = .46+.26*cos(3.14*(floor(vUv.x)+.5)/4.);
    c = kind>2.5 ? flame*(1.3+light) : kind>1.5 ? (vec3(.08,.09,.15)+uTint*.12)*light : brass*light;
    if (kind<2.5) c+=flame*.19*exp(-abs(y-4.)*1.86);
    if (kind>2.5) c*=.98-.76*stripe(fract(vUv.x),.055,aa);
  } else {
    float row = floor(y/.78);
    vec2 block = vec2((vUv.x+3.18)/1.59+.5*mod(row,2.),y/.78);
    vec2 seam = abs(fract(block+.002)-.5);
    float joint = max(seam.x,seam.y);
    c = (vec3(.069,.075,.138)+uTint*.12)*(.55+.39*hash(floor(block)+vec2(i*5.,3.)));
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
    } else if (y<7.2 && door.w>0.) {
      float arch = length(vec2(x,max(0.,y-4.2)))-2.04;
      if (arch<.02) c = gateway(door,vUv,aa);
      else c+=door.rgb*.18*exp(-3.*abs(arch-.5));
    } else if (abs(i)==6. && y<7.2) {
      // 문장이 두 벽에 넷씩. 2~9서클 시험을 통과한 개수만큼 빛난다.
      vec2 p=vec2(x-1.08,abs(y-3.67)-1.12);
      float tier = (i < 0. ? 2. : 6.)+step(.0,vUv.x)+2.*step(y,3.67);
      float on = step(tier,uLit+.5), d = abs(p.x)+abs(p.y);
      c+=brass*(stripe(d-.94,.044,aa)+stripe(x-2.32,.05,aa)+stripe(abs(y-3.67)-2.35,.05,aa)*step(x,2.32));
      float gem = stripe(length(p)-.49,.035,aa)+stripe(d-.33,.085,aa);
      c+=mix(vec3(.09,.12,.16),1.7*uTint,on)*gem+on*.64*uTint*exp(-2.*d);
    } else if ((y<7.2 && (i==0. || abs(i)==5. || abs(i)==3.)) || (y>8.6 && y<15.2 && mod(i,4.)==0.)) {
      float edge = min(1.74-x,min(6.97-band,band-1.04-x*.71));
      if (edge>0.) {
        vec2 p = vec2(vUv.x,band-4.17);
        float d = length(p);
        float thread = .83+.15*cos(vUv.x*8.)+.045*sin(vUv.x*21.);
        c = vec3(.01,.012,.033)+uTint*thread*(.11+.22*exp(-.83*d));
        c += brass*(stripe(edge-.13,.05,aa)+stripe(edge-.27,.022,aa)+stripe(d-1.32,.052,aa));
        c += (brass+.23)*stripe(abs(p.y)-1.88+1.7*x,.11,aa)*step(1.32,abs(p.y));
        c += (uTint+.8)*(1.-smoothstep(.059-aa,.059+aa,numeral(p)));
      }
      c+=brass*stripe(band-6.96,.09,aa)*step(x,2.04);
    } else {
      // 위로 겹겹이 이어지는 창과 살대
      float windowD = max(length(vec2(x,max(0.,band-5.36)))-1.24,1.44-band);
      if (windowD<0.) {
        float bar = max(stripe(mod(x+.31,.62)-.31,.045,aa),stripe(band-4.93,.068,aa));
        bar = max(bar,stripe(abs(band-4.26)+x-1.28,.041,aa));
        c = mix((vec3(.014,.04,.083)+uTint*.37)*(.14+band*.18),vec3(.032,.07,.125),bar);
      }
      c+=brass*.43*stripe(windowD-.17,.065,aa);
      c+=uTint*.17*exp(-1.7*abs(windowD));
    }
    c+=flame*(.72*exp(-lamp*lamp*1.05)+.055*exp(-lamp*.45));
  }
  c=mix(c,vec3(.024,.035,.07)+uTint*.29,smoothstep(15.,40.,vWorld.y));
  c *= .65 + .35*smoothstep(0.,1.8,vWorld.y);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
