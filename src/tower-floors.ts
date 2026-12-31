/* 위층마다 고유한 전시물과 벽, 바닥 문양을 쓴다. 방 밖으로 물러난 카메라를 위해
   배경과 벽 안쪽만 보이고, 가까운 난간이나 부조는 주인공을 가리지 않는다. */
import R from './mage-tower-rules.ts';
import Study from './tower-study.ts';
import pennant from './shaders/tower-pennant.frag.glsl';
import Mentors from './tower-mentors.ts';
import A from './tower-relics-a.ts';
import B from './tower-relics-b.ts';
import C from './tower-relics-c.ts';
import floor from './shaders/tower-upper-floor.frag.glsl';
import wall from './shaders/tower-upper-wall.frag.glsl';
import sky from './shaders/tower-upper-sky.frag.glsl';

type Point = [number,number,number];
const TAU = 2*Math.PI;
const polar = (r:number,a:number,h:number):Point=>[r*Math.sin(a),h,-r*Math.cos(a)];
const vertex = `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vWorld=(modelMatrix*vec4(position,1.)).xyz;
    vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`;

// 한 무리의 단, 기둥, 금속 테, 보석의 면을 한 번에 그린다.
function fixtures(theme:number, level:number, radius:number, hue:any) {
  const pos:number[]=[], colors:number[]=[], ix:number[]=[];
  const gold = new THREE.Color(theme===6?0x9d93c6:0xe2ab5f);
  const dark = new THREE.Color([0,0,0x354466,0x20365f,0x703d2a,0x155865,0x2d1e50,0x642622,0x21505d,0xdface3,0x233052,0x285a79,0x582332][theme]);
  const light = theme===9 ? new THREE.Color(0xffedd0) : dark.clone().lerp(gold,.22);
  function tier(x:number,z:number,y:number,h:number,r:number,rr:number,n:number,color:any,bright=1) {
    for(let j=0;j<n;j++) {
      const a=TAU*(j-.5)/n,b=TAU*(j+.5)/n,start=pos.length/3;
      const k=bright*(.73+.25*Math.cos(a+2.4)+.12*Math.cos(4*a));
      for (const [side,t,d] of [[a,0,r],[b,0,r],[b,1,rr],[a,1,rr]]) {
        const p=polar(d,side,y+t*h);
        pos.push(p[0]+x,p[1],p[2]+z);
        const c=k*(.86+.28*t);
        colors.push(c*color.r,c*color.g,c*color.b);
      }
      ix.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const count = theme===6 || theme===5 ? 10 : 16;
  // 각 층의 창살과 난간, 하늘마당의 짧은 석주
  for(let i=0;i<count;i++) {
    const a=TAU*(i+.5)/count, [x,,z]=polar(radius-.08,a,0);
    const col=(y:number,h:number,r:number,rr:number,c:any,b=1)=>tier(x,z,y,h,r,rr,8,c,b);
    col(0,.29,.63,.56,dark); col(.29,.09,.57,.56,gold); col(.38,.25,.55,.34,light);
    if (theme===9 || theme===6) {
      col(.63,.64,.33,.26,light); col(1.27,.11,.41,.43,gold);
      col(1.38,.16,.43,.08,dark); col(1.54,.36,.18,0,hue,2.4);
    } else {
      col(.63,16.37,.34,.26,dark);
      for (const y of [1,4.5,8.2,13.4,16.4]) {
        col(y-.12,.15,.34,.44,gold,.7);
        col(y+.03,.08,.44,.44,hue,1.8);
        col(y+.11,.22,.44,.34,gold,.8);
      }
      col(3.05,.44,.34,.56,gold);
      col(3.49,.84,.47,.36,hue,2.5);
      col(4.33,.19,.49,.28,gold);
    }
  }
  if (theme===6) {
    // 난간을 따라 핀 달맞이꽃. 남쪽으로 난 길과 기둥 자리는 비운다.
    const leaf = new THREE.Color(0x3f918b), lilac = new THREE.Color(0xcd83ff);
    const petal = new THREE.Color(0x7dcafd);
    for(let j=0;j<178;j++) {
      const a=j*TAU/178;
      if (Math.abs(a-Math.PI)<.26 || Math.cos(a*count)<-.88) continue;
      const [x,,z]=polar(radius-.45-.56*(j*.618%1),a,0);
      const h=.33+.31*(1+Math.sin(a*16))+.38*(j*.733%1);
      const c=j%3 ? lilac : petal;
      const blade=(angle:number,y:number,w:number,len:number,col:any,glow:number)=>{
        const dx=Math.sin(angle),dz=Math.cos(angle),base=pos.length/3;
        for(const [u,v,t,k] of [[0,0,0,.15],[w,len*.55,.55,.7],[0,len,1,1],[-w,len*.55,.55,.48]]) {
          pos.push(x+dx*v+dz*u,y+t*(y?h*.13:h*.75),z+dz*v-dx*u);
          colors.push(k*glow*col.r,k*glow*col.g,k*glow*col.b);
        }
        ix.push(base,base+1,base+2,base,base+2,base+3);
      };
      tier(x,z,0,h,.024,.014,3,leaf);
      tier(x,z,h-.04,.16,.085,0,5,gold,4);
      for(let k=0;k<5;k++) {
        const angle=j+k*TAU/5;
        blade(angle,0,.1,.34,leaf,.56);
        blade(angle,h,.074,.17,c,2.2);
      }
    }
  }
  if (R.forks(theme,level)) for (const s of [-1,1]) {
    const x=R.shrine.x*s,z=R.shrine.z;
    const p=(y:number,h:number,r:number,rr:number,c:any,b=1)=>tier(x,z,y,h,r,rr,8,c,b);
    p(0,.17,.86,.84,dark); p(.17,.16,.84,.58,gold);
    p(.33,.6,.58,.34,dark); p(.93,.05,.4,.4,hue,2); p(.98,.21,.4,.69,gold);
    p(1.19,.1,.69,.66,dark); p(1.29,.01,.66,0,gold); p(1.31,.01,.49,0,hue,2);
    for(let j=0;j<4;j++){
      const [dx,,dz]=polar(.54,j*TAU/4+.4,0);
      tier(x+dx,z+dz,1.31,.42,.11,0,4,gold);
    }
    const gem=s===1 ? gold : hue;
    p(1.64,.58,0,.4,gem,1.8); p(2.22,.28,.4,0,gem,2.5);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(ix);
  return g;
}

function make(theme:number,level:number) {
  const room = new THREE.Scene(), radius = R.radius(theme);
  const aura = new THREE.Color(R.floors[level-1].accent);
  const tint = theme===10 ? aura : new THREE.Color(R.themes[theme-1].accent);
  const uniforms = {
    uCircle:{value:level},uAura:{value:aura},
    uTime:{value:0}, uPulse:{value:0}, uTheme:{value:theme}, uRadius:{value:radius},
    uMentor:{value:new THREE.Vector2(R.mentor.x,R.mentor.z)},
    uTint:{value:tint}, uHero:{value:new THREE.Vector2()}
  };
  const common = `
    varying vec3 vWorld;
    varying vec2 vUv;
    uniform float uTime,uPulse,uRadius,uTheme,uCircle;
    uniform vec2 uHero,uMentor;
    uniform vec3 uTint,uAura;
    const float TAU=6.28318530718;
    float hash(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
    float lineAt(float v,float w) {
      float aa=clamp(.6*fwidth(v),.003,.095);
      return 1.-smoothstep(w-aa,w+aa,abs(v));
    }
  `;
  const part=(geo:any,frag:string)=>{
    const m = new THREE.Mesh(geo,new THREE.ShaderMaterial({
      vertexShader:vertex, fragmentShader:common+frag, side:THREE.DoubleSide,uniforms
    }));
    room.add(m); return m;
  };
  const land=part(new THREE.CircleGeometry(radius+.13,128).rotateX(-Math.PI/2),floor);
  land.material.side=THREE.FrontSide;
  const shell=part(new THREE.CylinderGeometry(radius,radius,17,128,1,true),wall);
  shell.position.y=8.5;
  const dome=part(new THREE.SphereGeometry(224,40,24),sky);
  dome.material.side=THREE.BackSide;
  room.add(new THREE.Mesh(fixtures(theme,level,radius,tint),new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, vertexColors:true,
    vertexShader:`
      varying vec3 ink,vWorld;
      uniform float uTime;
      void main(){
        vec3 p=position;
        if(abs(abs(p.x)-6.8)<.45 && abs(p.z+3.)<.45 && p.y>1.6 && p.y<2.6) {
          float s=sign(p.x),a=uTime*s;
          vec2 d=p.xz-vec2(6.8*s,-3.);
          p.xz+=mat2(cos(a),sin(a),-sin(a),cos(a))*d-d;
          p.y+=.11*sin(uTime*1.8+s);
        }
        ink=color; vWorld=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 ink,vWorld;
      uniform vec2 uHero;
      uniform float uPulse;
      void main(){
        vec2 p=vWorld.xz;
        if(dot(cameraPosition.xz,p)>dot(p,p)-.1 && length(p)>10.)discard;
        vec2 d=cameraPosition.xz-uHero;
        float w=clamp(dot(p-uHero,d)/max(.0001,dot(d,d)),0.,1.);
        if(w>0. && distance(uHero+w*d,p)<.89) discard;
        gl_FragColor=vec4(ink*(1.+uPulse*.44),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })));
  // 공중의 먼지와 마법에 반응해 퍼지는 티끌. 한 번의 점 그리기로 처리한다.
  const particles=new THREE.BufferGeometry(), dots=[];
  for(let i=1;i<=420;i++) dots.push(...polar(11*Math.sqrt(i*.618%1),2.4*i,i*.317%1*14));
  particles.setAttribute('position',new THREE.Float32BufferAttribute(dots,3));
  room.add(new THREE.Points(particles,new THREE.ShaderMaterial({
    uniforms, depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float uTime,uPulse,uTheme,uCircle;
      varying float vGlow;
      void main(){
        vec3 p=position;
        float signY=(uTheme==4.||uTheme==6.||uTheme==11.) ? -1. : 1.;
        p.y=mod(p.y+signY*uTime*(.21+.1*sin(p.x)),14.);
        p.x+=.36*sin(p.y+uTime*.7);
        if(uCircle==5.) {
          p.y=mod(position.y-uTime*4.8,14.);
          p.x-=p.y*.17;
        } else if(uCircle==6.||uCircle==8.) {
          float a=uTime*.35*sign(position.z);
          p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz;
          p.y=1.+mod(position.y,4.)+sin(position.z*.4+uTime)*.4;
        } else if(uCircle==7.) {
          p.y=mod(position.y-uTime*.76,14.);
          p.x=mod(p.x+uTime*1.8,22.)-11.;
        }
        if(uPulse>0.) {
          float a=p.x*9.+uTime;
          p.xz=mix(p.xz,vec2(sin(a),cos(a))*(1.8+(1.-uPulse)*8.)+vec2(0.,-7.5),smoothstep(.0,.35,uPulse));
          p.y+=uPulse;
        }
        vGlow=(.55+.4*cos(uTime*2.+position.x*3.)+uPulse*.7)*smoothstep(.0,.6,p.y)*(1.-smoothstep(10.,14.,p.y));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(((uCircle>=5.?65.:38.)+uPulse*64.)/gl_Position.w,1.,9.);
      }`,
    fragmentShader:`
      uniform vec3 uTint,uAura;
      uniform float uCircle;
      varying float vGlow;
      void main(){
        vec2 p=abs(2.*gl_PointCoord-1.);
        if(uCircle==5.)p.x*=4.;
        float star=uCircle==9.?pow(p.x*p.y,.46)*3.:p.x+p.y;
        gl_FragColor=vec4(.3+mix(uTint,uAura,.55),vGlow*max(0.,1.-star));
      }`
  })));
  // 양쪽 휘장에는 이 방의 서클을 새긴다. 천의 아래쪽은 바람에 흔들린다.
  const banner = new THREE.PlaneGeometry(2.36,6.3,10,12);
  const cloth = new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, fragmentShader:common+pennant,
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform float uTime;
      void main(){
        vUv=uv;
        vec3 p=position;
        p.z+=.17*(1.-uv.y)*sin(uv.x*8.+uv.y*2.-uTime*1.7);
        vWorld=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`
  });
  const angle=theme===5 || theme===6 ? TAU/10 : TAU/8;
  for(const side of [-1,1]){
    const flag=new THREE.Mesh(banner,cloth);
    flag.position.set(...polar(radius-1.22,side*angle,5.48));
    flag.rotation.y=-side*angle;
    room.add(flag);
  }
  const mentor = R.mentors[theme] ? Mentors.make(theme) : null;
  if (mentor) {
    mentor.name = 'tower-mentor';
    mentor.position.set(R.mentor.x,0,R.mentor.z);
    mentor.rotation.y = -.4;
    room.add(mentor);
  }
  const animate=theme===10 ? Study.make(level,room) : (theme===2 || theme===9 ? C : theme<=5 ? A : B).make(theme,room);
  return {room,
    enter(n:number){
      uniforms.uPulse.value=0;
      uniforms.uCircle.value=n;
      aura.set(R.floors[n-1].accent);
      room.name='tower-'+n+'-'+theme;
    },
    activate(){ uniforms.uPulse.value=1; },
    step(dt:number){
      uniforms.uTime.value+=dt;
      uniforms.uPulse.value=Math.max(0,uniforms.uPulse.value-dt/3);
      uniforms.uHero.value.set(player.pos.x,player.pos.z);
      animate(uniforms.uTime.value,uniforms.uPulse.value);
      if (!mentor) return;
      const dx=player.pos.x-R.mentor.x, dz=player.pos.z-R.mentor.z;
      const near=Math.hypot(dx,dz) < R.mentor.reach;
      // 가까이 오면 몸을 돌려 인사한다. 카메라와 주인공 사이에 끼면 가린다.
      const turn=(near ? Math.atan2(dx,dz) : -.4)-mentor.rotation.y;
      mentor.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-8*dt));
      const ax=camera.position.x-player.pos.x, az=camera.position.z-player.pos.z;
      const t=Math.min(1,Math.max(0,-(dx*ax+dz*az)/Math.max(.001,ax*ax+az*az)));
      mentor.visible=Math.hypot(dx+t*ax,dz+t*az)>.83;
      mentor.userData.step(uniforms.uTime.value,near);
    }
  };
}
export default {make};
