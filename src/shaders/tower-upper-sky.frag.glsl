// 9층의 햇무리와 구름바다, 야간 층의 은하와 달.
float noiseAt(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p) {
  return noiseAt(p)*.54+.29*noiseAt(p*2.16)+.13*noiseAt(p*4.6)+.04*noiseAt(p*9.5);
}
void main(){
  vec3 d=normalize(vWorld-cameraPosition);
  float h=max(0.,d.y);
  vec3 c;
  if(uTheme==9. || uTheme==8. || uTheme==5. || uTheme==4.) {
    vec3 air=uTheme==9.? vec3(.105,.29,.71):uTheme==8.?vec3(.029,.38,.47):uTheme==5.?vec3(.012,.055,.235):vec3(.17,.069,.27);
    vec3 dawn=uTheme==9.?vec3(1.6,.56,.31):uTheme==8.?vec3(.54,1.,.71):uTheme==5.?vec3(.05,.67,.68):vec3(1.3,.43,.11);
    c=mix(dawn,air,smoothstep(-.08,.53,h));
    float sun=length(d-normalize(vec3(-.61,.29,-1.)));
    c+=vec3(2.,1.35,.65)*(1.2*(1.-smoothstep(.064,.068,sun))+.78*exp(-6.*sun)+.5*exp(-14.*sun));
    vec2 p=d.xz/(abs(d.y)+.065)*1.23+vec2(uTime*.012,0.);
    float cloud=clouds(p);
    float a=smoothstep(.42,.74,cloud)*(.22+.5*smoothstep(.0,.11,h));
    vec3 lin=mix(dawn*.68,vec3(1.45,1.1,.84),smoothstep(.32,.7,cloud));
    float below=smoothstep(0.,.13,-d.y);
    lin=mix(lin,mix(vec3(.27,.23,.49),vec3(1.8,1.27,.94),smoothstep(.32,.68,cloud)),below);
    a=mix(a,1.,below);
    c=mix(c,lin,a);
  } else {
    float band=clouds(d.xy*4.+d.z*3.+uTime*.003);
    c=mix(vec3(.002,.003,.016),uTint*(uTheme==3.?.16:.42),pow(1.-h,3.)*.5+.6*band*band);
    if(uTheme==3.) {
      float nebula=clouds(d.xy*9.+vec2(d.z,0.));
      float dust=exp(-abs(d.y-.16+.32*d.x-.24*band)*8.)*nebula;
      c+=vec3(.12,.035,.43)*dust + vec3(.03,.15,.44)*dust*dust;
    }
    c+=uTint*(.12+uPulse*.63)*exp(-abs(d.y-.38-d.x*.5)*5.)*band;
    vec2 st=vec2(atan(d.x,d.z+.00001)*110.,d.y*120.);
    float rnd=hash(floor(st));
    c+=vec3(.76,.92,1.)*step(.967,rnd)*smoothstep(-.15,.26,d.y)*(1.-smoothstep(.015,.21,length(fract(st)-.5)))*(.82+.33*sin(rnd*500.+uTime));
    if(uTheme==6.) {
      float moon=length(d-normalize(vec3(.69,.31,-1.)));
      c+=vec3(.63,.49,1.)*((1.-smoothstep(.09,.092,moon))+.45*exp(-5.*moon));
      float ridge=noiseAt(d.xz*22.)*.022;
      c=mix(vec3(.048,.016,.095),c,smoothstep(.01,.023,d.y-.16*band-ridge));
      c=mix(vec3(.012,.006,.036),c,smoothstep(-.085,-.068,d.y-.11*band-1.6*ridge));
    }
    c*=.46+.54*smoothstep(-.21,.045,d.y);
  }
  c+=uAura*(.05+.19*exp(-abs(h-.13)*9.));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
