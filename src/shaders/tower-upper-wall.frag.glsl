// 원통의 호 길이로 기둥 사잇벽을 그린다. 아랫부분은 단단한 돌, 창 너머에는 실제 하늘이 보인다.
void main(){
  if(dot(cameraPosition.xz,vWorld.xz)>uRadius*uRadius-.1)discard;
  float f=uTheme, a=atan(vWorld.x,vWorld.z);
  float bays=f==6. || f==5. ? 10. : 16.;
  float cell=a*bays/TAU, i=floor(cell+.5);
  float w=uRadius*TAU/bays;
  float u=fract(cell+.5)-.5,x=abs(u)*w,y=vWorld.y;
  vec3 gilt=vec3(.53,.256,.066), c=vec3(.018,.032,.083);
  float door=length(vec2(abs(a*uRadius),max(0.,y-3.9)))-2.22;
  if(door<.64) {
    vec2 p=vec2(a*uRadius,y-3.12);
    if(door<0.) {
      float rune=min(abs(length(p)-1.36),abs(abs(p.x)+abs(p.y)-1.85));
      rune=min(rune,max(abs(abs(p.x)*.75-p.y-.13),abs(p.x)-.74));
      c=vec3(.02,.144,.32)+vec3(.01,.42,.9)*(exp(door*2.)+.22*pow(.5+.5*sin(p.x*12.+sin(y+uTime)),4.));
      c+=vec3(.71,1.4,1.6)*(lineAt(rune,.037)+.34*exp(-9.*abs(rune)));
    } else {
      c+=gilt*(lineAt(door-.13,.12)+lineAt(door-.46,.039))+.08*uTint*exp(-5.*door);
    }
  } else if(f==9. || f==6.) {
    // 하늘마당과 정원의 난간
    float rail=lineAt(y-.94,.044)+lineAt(y-.44,.033);
    float diamond=abs(fract(cell*6.)-.5)+abs(y-.69)*2.;
    if(y>.33 && rail<.1 && abs(diamond-.5)>.042) discard;
    c=y<.33 ? (f==6.?vec3(.067,.036,.113):vec3(.72,.56,.38)) : gilt;
    c+=lineAt(y-.28,.035)*uTint*.88;
  } else if(f==7.) {
    // 서고. 여러 높이의 장정, 책등의 금박, 돌출된 층계식 책장.
    c=vec3(.092,.025,.013);
    vec2 book=vec2(u*w*4.6+mod(floor(y),2.)*.5,y*1.09);
    float v=hash(floor(book)+i*12.);
    float h=fract(book.y), j=abs(fract(book.x)-.5);
    if(x<w*.4 && y>.78) {
      c=vec3(.009,.003,.009);
      if(j<.438 && h<.64+.29*v) {
        c=v<.29?vec3(.21,.024,.011):v<.45?vec3(.024,.084,.108):v<.66?vec3(.094,.062,.024):v<.78?vec3(.08,.019,.045):vec3(.33,.092,.025);
        c+=gilt*.6*(lineAt(h-.17,.022)+lineAt(h-.51,.02)+step(j,.21)*lineAt(h-.32,.055));
        c*=.39+.48*hash(floor(book)*4.6);
      }
      if(h>.87)c=vec3(.16,.047,.025)+gilt*.66*lineAt(h-.92,.028);
    }
    c+=gilt*.7*lineAt(x-w*.418,.037);
    if(mod(y,5.5)<.54)c=vec3(.045,.013,.008)+gilt*lineAt(mod(y,5.5)-.29,.044);
    c*=.44+.58*exp(-abs(y-4.)*.42);
  } else {
    float k=abs(u)*2.,brick=floor(y/.75);
    vec2 seam=abs(fract(vec2(x/1.45+mod(brick,2.)*.5,y/.75))-.5);
    c=(vec3(.022,.035,.065)+uTint*.046)*(.66+.38*hash(vec2(i,brick)));
    if(f==4.) c=vec3(.097,.041,.028);
    if(f==2.) c=vec3(.155,.173,.22);
    if(f==8.) c=vec3(.05,.109,.085);
    c*=1.-.42*smoothstep(.46,.49,max(seam.x,seam.y));
    float frame=length(vec2(x,max(0.,y-8.45)))-w*.342;
    if(f==5.)frame=max(x-w*.34,x*.95+y-12.);
    if(f==3.)frame=length(vec2(x,max(0.,y-11.)))-w*.42;
    if(f==8.)frame=length(vec2(x,max(0.,y-7.7)))-w*.44;
    float sill=f==2.?2.2:f==3.? .78:1.45;
    frame=max(frame,sill-y);
    float band=mod(y,4.1);
    if(frame<0.){
      if(f==2. || f==4.) {
        float grid=abs(fract((x+.5*y)*1.3)-.5);
        grid=min(grid,abs(fract((x-.5*y)*1.3)-.5));
        float bar=max(lineAt(grid,.028),lineAt(x,.088));
        if(f==4.) {
          if(bar<.28 && y>2.)discard;
          c=gilt*.28;
        } else {
          c=vec3(.1,.42,.86)*(.7+.31*sin(x*6.))*(1.-bar*.9);
          if(mod(i,2.)==0. && x<.99 && y>4.3+.83*x && y<9.2) {
            c=vec3(.27,.009,.026)+gilt*(lineAt(x-.84,.043)+lineAt(y-4.5-.83*x,.067)+lineAt(x+abs(y-7.)-.73,.066));
          }
        }
      } else discard;
    }
    c+=gilt*(lineAt(frame-.16,.078)+lineAt(frame-.38,.03));
    c+=uTint*(.4*lineAt(frame-.035,.034)+.061*exp(-3.*abs(frame)));
    if(band<.32 && frame>.4) c=vec3(.024,.022,.045)+gilt*lineAt(band-.18,.055);
    if(f==4. && y>10.6) {
      vec2 p=vec2(u*w,y-13.6);
      float cog=length(p)+.095*sign(cos(16.*atan(p.y,p.x+.00001)));
      c+=gilt*.85*(lineAt(cog-1.6,.2)+lineAt(length(p)-.94,.06)+lineAt(length(p)-.36,.19));
    }
    if(f==5.)c+=uTint*.62*lineAt(abs(x)+abs(y-13.3)-1.24,.034);
  }
  // 같은 직업의 방에서도 창과 벽에 그 층의 색이 비친다.
  c=mix(c,c*(.67+.69*uAura)+.036*uAura,.69);
  float lamp=length(vec2(.5*w-x,y-3.92));
  if(f!=6. && f!=9.) c+=uTint*(.36*exp(-lamp*1.86)+.05*exp(-lamp*.55));
  c*=1.-.64*smoothstep(10.,17.,y);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
