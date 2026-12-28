// 고리의 홀과 같은 열여섯 면의 수직 통로. 위아래로 움직이는 시점에서 벽을 향해 광선을 쏜다.
float ascentSparks(vec2 cell, float speed) {
  float seed=hash(floor(cell));
  vec2 d=fract(cell)-vec2(.21+.58*fract(45.73*seed),.2+.34*fract(9.73*seed));
  float len=.08+speed*(.14+.28*seed);
  float tail=1.-smoothstep(.0,len,max(0.,d.y));
  float streak=tail*lineAt(d.x,.012+.019*seed)*smoothstep(-.035,.0,d.y);
  float star=1.-smoothstep(.0,.082,abs(d.x)*.61+abs(d.y));
  return (star+streak)*smoothstep(.27,.87,seed);
}

vec4 ascent(vec2 p,float t,float dir) {
  float alpha=smoothstep(.0,.32,t)*(1.-smoothstep(.64,1.,t));
  float travel=2.9*t*t*(3.-2.*t);
  float speed=4.*t*(1.-t);
  vec3 gold=vec3(.91,.49,.145), pale=vec3(1.19,.94,.56);
  vec3 hue=mix(vec3(.15,.49,.92),uTint,.71);
  vec2 q=vec2(p.x,p.y*dir);
  // 카메라는 이동 방향으로 약 55도 기울어 있다. 내려갈 때는 세로축만 뒤집는다.
  vec2 ray=vec2(q.x,.334-.817*q.y);
  float r=max(.009,length(ray));
  float rise=(.474+.576*q.y)/r;
  float angle=atan(ray.x,ray.y+.000001)/TAU;
  float bay=16.*angle;
  float x=abs(fract(bay+.5)-.5), edge=.5-x;
  float y=rise/cos(.392699*x)+travel;
  float band=fract(y+.5)-.5, h=abs(band);
  float focus=1.-smoothstep(2.7,6.8,rise);

  // 푸른 석재 벽, 금동 세로 장식과 아치 안의 빛. 같은 돌은 올라가는 동안 색이 바뀌지 않는다.
  float course=y*8.;
  float block=hash(vec2(floor(2.*bay+.5*mod(floor(course),2.)),floor(course)));
  float seam=lineAt(fract(course)-.5,.026);
  float rib=1.-smoothstep(.046,.069,edge);
  float rim=lineAt(edge-.064,.009)+.5*lineAt(edge-.108,.004);
  float arch=max(x-.272,abs(h-.29)+x*.28-.153);
  float glass=1.-smoothstep(-.008,.008,arch);
  float spill=exp(-8.*abs(arch));
  float fleck=.5+.5*cos(13.*bay + 2.1*floor(y));
  vec3 wall=vec3(.022,.036,.071)*(.79+.4*block)*(1.-.28*seam);
  wall+=mix(vec3(.086,.28,.59),hue,.52)*(.013+.06*spill+.078*glass*(1.-x*3.)+.011*cos(31.42*x));
  wall=mix(wall,vec3(.034,.042,.068),rib);
  wall+=gold*(.23*rim+.26*lineAt(arch,.006));
  wall+=hue*(.32*lineAt(edge,.01)+.07*exp(-19.*edge));
  wall+=uGlow*(pale+.5*hue)*glass*lineAt(abs(h-.29)+.63*x,.027)*(.36+.33*fleck);

  // 층마다 돌출된 고리. 시점과 가까운 쪽은 넓어지면서 화면 아래로 지나간다.
  float level=rise*1.12+travel;
  float k=abs(fract(level+.5)-.5);
  float trim=lineAt(k-.094,.006)+.58*lineAt(k-.068,.003);
  float ticks=lineAt(fract(10.*bay)-.5,.056)*lineAt(k-.053,.01);
  float diamond=abs(fract(2.*bay+.5)-.5)*.29+k;
  vec3 hoop=vec3(.018,.026,.055)+gold*(.75*trim+.43*ticks);
  hoop+=hue*(.22*exp(-24.*k)+.45*lineAt(k,.015)+.24*exp(-23.*k))*uGlow;
  hoop=mix(hoop,vec3(.047,.042,.061),1.-smoothstep(.05,.056,diamond));
  hoop+=gold*lineAt(diamond-.053,.007)+pale*(1.-smoothstep(.017,.029,diamond))*uGlow;
  wall=mix(wall,hoop,1.-smoothstep(.097,.112,k));
  wall+=hue*.135*exp(-12.*k)*uGlow;

  // 가까운 별빛과 위층으로 이어지는 빛줄기.
  float dust=ascentSparks(vec2(96.*angle,1.52*rise+travel*2.6),speed);
  float rays=pow(.5+.5*cos(24.*TAU*angle),9.)*smoothstep(.01,.09,r);
  vec3 mist=vec3(.027,.048,.10)+hue*(.113+.28*rays+.61*exp(-22.*r))*uGlow;
  vec3 c=mix(mist,wall,focus);
  c+=uGlow*(hue*(.09*exp(-7.*r)+.021*rays)+mix(pale,hue,.48)*dust*focus);

  // 도착지 문장이 들어갈 자리는 가로·세로 화면 모두 어둡게 비운다.
  float pixel=fwidth(p.y);
  vec2 radius=vec2(min(.46*uAspect,clamp(178.*pixel,.245,.48)),clamp(105.*pixel,.139,.29));
  vec2 v=p/radius;
  float d=length(v);
  float vignette=smoothstep(.74,1.77,d);
  c=mix(vec3(.005,.012,.032)+hue*(.009+.016*d),c,vignette);

  float frame=smoothstep(.16,.43,t)*(1.-smoothstep(.61,.88,t));
  float a=atan(v.x,v.y+.00001)/TAU;
  float arc=1.-smoothstep(.102,.235,abs(v.y)/max(.01,d));
  float f=d-1.29-.16*(1.-frame);
  float dots=abs(fract(a*24.+.5)-.5)*.31+abs(f);
  float thread=(.62*lineAt(f,.0045)+.27*lineAt(f-.044,.003))*(1.-arc);
  c+=frame*(gold*(thread+.47*lineAt(dots,.021))+uGlow*hue*.079*exp(-14.*abs(f)));
  return vec4(c,alpha);
}
