// 문 안의 상을 오므린 뒤 새 방을 안에서부터 펼친다. 홀로 돌아갈 때는 고리가 거꾸로 돈다.
vec4 portal(vec2 p,float t,float spin) {
  float shortSide=min(1.,uAspect);
  p/=shortSide;
  float r=length(p), a=atan(p.y,p.x+.00001);
  float turn=spin*(t-.5);
  // 출발 방이 어둠에 잠긴 다음에 문양을 들여온다. 도착 장면은 고리 안에서만 열린다.
  float iris=smoothstep(.20,.38,t)*(1.-smoothstep(.64,1.,t));
  float scale=.338+.023*cos(t*TAU);
  float extent=.5*length(vec2(1.,uAspect))/shortSide;
  float radius=mix(scale,extent+.12,pow(1.-iris,2.));
  float d=r-radius;
  float open=smoothstep(-.06,.07,d);
  float ink=max(uCover,smoothstep(-.108,-.078,d));
  vec3 gold=vec3(1.38,.73,.24);
  vec3 light=.13+1.7*uTint;
  vec3 sky=vec3(.006,.012,.037)+uTint*.015;
  float scallop=abs(fract(a*12./TAU+turn*.49)-.5);
  float energy=.65+.24*sin(a*5.+turn*4.)+.11*sin(a*13.-turn*6.);
  vec3 c=sky+uTint*(.11*exp(-abs(d)*5.)+.035*open*energy);

  // 여러 겹의 얇은 금박과 역회전하는 눈금.
  float arc=abs(fract(a*8./TAU-turn*.69)-.5);
  float tick=abs(fract(a*112./TAU+turn*1.7)-.5);
  float edge=lineAt(d,.0037)+.62*lineAt(d-.044,.0017)+.43*lineAt(d+.047,.0013);
  float trim=lineAt(d-.053,.0013)+lineAt(d+.056,.0013)+lineAt(d+.036,.0032)*step(.08,arc);
  trim+=lineAt(tick,.088)*lineAt(d-.027,.008+.008*step(.44,arc));
  // 여덟 방향의 마름모 보석
  float x=arc*.31;
  float jewel=x+abs(d)*.62;
  float notch=abs(x-.023)-abs(d)*.42;
  trim+=lineAt(notch,.0019)*step(abs(d),.034);
  trim+=lineAt(jewel-.019,.002);
  c+=uGlow*(gold*trim+light*(edge+.52*exp(-55.*abs(d))+.36*exp(-18.*abs(d))*energy));
  c+=uGlow*(light+gold*.48)*(1.-smoothstep(.007,.013,jewel)+.49*exp(-61.*jewel));

  // 문 너머로 이어지는 열두 갈래의 궤적과 그 사이를 흐르는 별가루.
  float halo=abs(d-.122-.064*cos(scallop*TAU));
  c+=uGlow*(uTint+.11)*(.27*lineAt(halo,.0019)+.09*exp(-15.*halo));
  c+=gold*.44*uGlow*lineAt(d-.126,.001)*step(.25,scallop);
  float ray=abs(fract(a*24./TAU+turn*.98)-.5);
  c+=light*uGlow*exp(-max(0.,d)*4.)*open*(.19*exp(-22.*ray)+.066*pow(energy,3.));
  vec2 cell=vec2(a*84./TAU,5.*r-turn*2.7);
  float seed=hash(floor(cell));
  vec2 local=(fract(cell)-.5)*vec2(1.,2.);
  float star=abs(local.x)+.66*abs(local.y);
  c+=(gold+uTint)*uGlow*step(.63,seed)*(1.-smoothstep(.008,.085,star))*open;
  return vec4(c,clamp(ink,0.,1.));
}
