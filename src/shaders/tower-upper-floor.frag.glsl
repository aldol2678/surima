// 직업 고유 문양과 갈래 제단의 빛. y축을 올려다보는 3인칭 시점에서도 상감 두께를 보정한다.
vec2 rotate2(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
void main() {
  vec2 p=vWorld.xz;
  float r=length(p),a=atan(p.x,p.y+.00001),f=uTheme;
  vec3 gold=vec3(.68,.338,.078);
  float rim=uRadius-r;
  vec2 tile=(f==4. || f==7.) ? vec2(p.x*.79,p.y*.32) : rotate2(p,.7854)*.56;
  if(f==6.)tile+=.1*sin(1.7*tile.yx);
  tile.y+=.5*mod(floor(tile.x),2.);
  float v=hash(floor(tile)),grain=hash(floor(p*14.));
  float edge=min(.5-abs(fract(tile.x)-.5),.5-abs(fract(tile.y)-.5));
  float tone=(.7+.35*v+.09*grain)*(.42+.58*smoothstep(0.,.023,edge));
  vec3 base=vec3(.018,.028,.061)+uTint*.037;
  if(f==2.) base=vec3(.17,.19,.25);
  if(f==4. || f==7.) {
    base=vec3(.159,.053,.022)*(.93+.09*sin(128.*p.x+3.*sin(p.y*2.)+grain));
  }
  if(f==6.) base=mix(vec3(.026,.018,.047),vec3(.032,.087,.087),smoothstep(4.,10.,r)*v);
  if(f==11.) base=vec3(.067,.177,.28);
  if(f==12.) base=vec3(.15,.044,.032);
  if(f==8.) base=vec3(.067,.147,.13);
  if(f==9.) base=vec3(.52,.377,.315)*(.8+.12*sin(p.x+.4*p.y+sin(p.x*2.4)));
  float lit=sin(8.*a)*sin(8.*a);
  vec3 c=base*tone*(.78+.22*smoothstep(0.,1.2,rim));
  c+=uAura*.11*lit*exp(-.5*rim);
  if(f==3.||f==5.) {
    c+=vec3(.14,.3,.6)*pow(grain,120.)*(.55+.4*sin(uTime+p.y));
    c+=uTint*.29*lineAt(edge,.007);
  }
  float d=abs(p.x);
  float carpet=f==7. || f==2. ? 1. : 0.;
  float path=step(d,1.86)*step(3.45,p.y);
  if(carpet>0.)c=mix(c,vec3(.32,.009,.024)*(.78+.16*grain+.16*cos(12.*d)),path);
  float laneDouble=lineAt(d-1.76,.034)+lineAt(d-1.59,.016);
  float knot=lineAt(abs(d-1.76)+abs(mod(p.y,2.)-1.)-.21,.025);
  c+=gold*((laneDouble+knot)*step(3.89,r)*step(0.,p.y)+lineAt(rim-1.1,.071)+lineAt(rim-1.42,.025));
  // 중앙 문장 바깥의 상감은 해당 층의 수업을 따른다.
  if (r>4.1 && r<10.6) {
    float ring=abs(r-6.1);
    float d=1.;
    if (uCircle==4.) {
      float bolt=abs(fract(a*8./TAU+.5)-.5);
      d=abs((bolt-.26)*4.+.3*fract((r-4.)*.83)-.22*sin(4.*r));
    } else if(uCircle==5.) {
      vec2 rain=p*.45;
      float t=fract(hash(floor(rain))+uTime*.43);
      d=3.*abs(length(fract(rain)-.5)-t*.42)+.08*t;
    } else if(uCircle==6.) {
      d=abs(ring-1.25*abs(sin(3.*a)));
    } else if(uCircle==7.) {
      d=abs(r-6.3-.97*sin(a*4.+uTime*.7)-.35*cos(a*8.+uTime*1.4));
    } else if(uCircle==8.) {
      d=abs(ring-1.48*cos(a*4.+uTime*.22));
    } else if(uCircle==9.) {
      d=abs(r-6.55+2.8*(abs(fract(a*9./TAU)-.5)-.25)*2.);
    }
    c+=uAura*(lineAt(d,.046)*.37+.16*exp(-d*5.))*smoothstep(4.1,5.,r)*(1.-smoothstep(8.,10.6,r));
  }
  float dist=distance(p,vec2(0.,-7.5));
  c*=.44+.56*smoothstep(1.8,3.,dist);
  c+=uTint*(.115*exp(-1.1*abs(dist-2.3))+.57*lineAt(dist-2.5,.041));
  if(((f>=3. && f<=7.) || f>=11.) && uCircle>=6.) {
    float q=length(vec2(abs(p.x)-6.8,p.y+3.));
    c+=mix(uTint,gold,step(.0,p.x))*(.32*exp(-2.*abs(q-.9))+.95*lineAt(q-1.22,.036));
    c+=gold*lineAt(q-1.46,.023);
  }
  float seal=0.;
  vec2 s=p/3.;
  vec2 q=abs(s);
  float turn=a/TAU;
  if(r<4.6) {
    c=mix(c,base*.29+vec3(.012,.02,.036),.85*(1.-smoothstep(3.79,3.88,r)));
    if(f==2. || f==9.) {
      float beams=abs(fract(turn*(f==9.?8.:4.)+.5)-.5);
      seal=abs(r*(1.+beams*3.4)-2.73);
      seal=min(seal,abs(r-1.22));
    } else if(f==3.) {
      seal=abs(r-1.12);
      for(int i=0;i<3;i++){
        vec2 m=rotate2(p,float(i)*1.0472+uTime*.09);
        seal=min(seal,abs(length(m*vec2(1.,2.8))-2.7));
      }
    } else if(f==4.) {
      vec2 h=rotate2(p,uTime*.34), m=rotate2(p,-uTime*.066);
      seal=min(abs(r-2.67),abs(r-.33));
      seal=min(seal,min(length(vec2(h.x,h.y-clamp(h.y,-.34,2.44))),length(vec2(m.x,m.y-clamp(m.y,-.34,1.62)))));
      seal=min(seal,max(abs(fract(turn*12.+.5)-.5),abs(r-2.34)-.15));
    } else if(f==5.) {
      vec2 m=abs(rotate2(p,uTime*.11));
      seal=min(abs(m.x+m.y-2.6),min(abs(m.x+m.y-1.42),abs(max(m.x,m.y)-1.92)));
    } else if(f==6.) {
      seal=min(abs(r-2.52),abs(length(p-vec2(1.12,.53))-2.34));
      if(r>2.58 || length(p-vec2(1.12,.53))<2.27)seal=.4;
      if(r<2.52 && length(p-vec2(1.12,.53))>2.34)c+=uTint*.18;
      seal=min(seal,abs(length(p-vec2(1.,.1))-.45));
    } else if(f==7.) {
      seal=abs(q.y-.42-q.x*.28)+max(0.,q.x-.68);
      seal=min(seal,abs(q.x-.68)+max(0.,q.y-.61));
      seal=min(seal,max(q.x,q.y-.64));
      seal=min(seal,max(abs(q.y-.14-.26*q.x),q.x-.52));
      seal*=3.;
    } else if(f==11.) {
      vec2 m=rotate2(p,TAU/6.*floor(turn*6.+.5));
      m.x=abs(m.x);
      seal=min(max(m.x,r-2.57),max(abs(m.y-m.x-1.34),m.x-.73));
      seal=min(seal,abs(r-.7));
    } else if(f==12.) {
      vec2 coal=vec2(p.x-.22*sin(p.y*2.+uTime),p.y);
      seal=abs(length(coal*vec2(1.34+.34*p.y,.88))-1.89);
      seal=min(seal,abs(length(coal+vec2(.0,.59))-.73));
      seal=min(seal,abs(abs(p.x)+abs(p.y+1.43)-1.18)+max(0.,p.y+1.42));
    } else if(f==10.) {
      float petals=3.+uCircle;
      seal=min(abs(r-2.57),abs(r-1.63-.81*cos(a*petals+uTime*.55)));
      seal=min(seal,abs(r-.69));
    } else {
      float theta=TAU*fract(turn*6.+.5)/6.-TAU/12.;
      seal=abs(length(vec2(sin(theta),cos(theta))*r-vec2(0.,1.67))-1.);
    }
    float ticks=abs(fract(turn*60.+.5)-.5);
    float gem=abs(fract(turn*uCircle+.5)-.5)*15./uCircle+abs(r-3.31);
    float glyph=lineAt(seal,.046)+lineAt(r-3.,.052)+lineAt(r-3.72,.042);
    c+=uTint*(glyph*(1.2+.12*sin(uTime*2.))+.28*exp(-7.*seal))+uAura*lineAt(gem,.16)*1.45;
    c+=gold*(lineAt(r-3.85,.029)+lineAt(r-2.9,.03)+lineAt(gem-.28,.036)+lineAt(ticks,.05)*lineAt(r-3.29,.13));
  }
  if((f>=3. && f<=8.) || f>=11.) {
    float m=distance(p,uMentor);
    c*=.21+.79*smoothstep(.38,.95,m);
    c+=uTint*(lineAt(m-.79,.022)*.82+.14*exp(-5.*abs(m-.78)));
  }
  float wave=abs(dist-(1.-uPulse)*19.);
  c+=uTint*uPulse*(.22+exp(-wave*2.)+1.2*lineAt(wave,.09));
  c*=.36+.64*smoothstep(.13,.78,distance(p,uHero));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
