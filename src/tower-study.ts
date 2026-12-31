/* 서클 연구실. 각 층에서 새로 배울 수 있는 마법을 움직이는 모형으로 보여 준다.
   직업의 방과 같이 남쪽(+z)이 정면이다. 받침대에서 2.25 m 밖으로 뻗는 장식은 공중에만 둔다. */
type Point = [number,number,number];
type Tick = (time:number,pulse:number)=>void;
const tau = 2*Math.PI, half = Math.PI/2;
const gold = 0xf6ba59, brass = 0xad6033, light = 0xfff3c6, navy = 0x182745, slate = 0x44577c;
const flame = 0xff6134, water = 0x429fff, ice = 0x67edff, wind = 0x51efae, earth = 0xda8949, violet = 0xc385ff;
const colors = [ice,flame,wind,0xffda38,water,wind,ice,violet,gold];
const dial = (r:number,a:number,z=0):Point => [r*Math.sin(a),r*Math.cos(a),z];
const orbit = (r:number,a:number,h:number):Point => [r*Math.sin(a),h,r*Math.cos(a)];

// 움직임이 같은 조각들의 정점과 색을 한 번에 보낸다.
class Model {
  positions:number[]=[];
  colors:number[]=[];
  indices:number[]=[];
  ink = new THREE.Color();
  part(g:any,c:number,x=0,y=0,z=0) {
    const offset = this.positions.length/3, pos = g.attributes.position;
    this.ink.setHex(c);
    for (let i=0;i<pos.count;i++) {
      this.positions.push(x+pos.getX(i),y+pos.getY(i),z+pos.getZ(i));
      this.colors.push(this.ink.r,this.ink.g,this.ink.b);
    }
    if (g.index) for (const i of g.index.array) this.indices.push(offset+i);
    else for (let i=0;i<pos.count;i++) this.indices.push(offset+i);
    g.dispose();
  }
  rod(a:Point,b:Point,r:number,c:number,end=r,sides=5) {
    const dir = new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    const tube = new THREE.CylinderGeometry(end,r,dir.length(),sides).applyQuaternion(q);
    this.part(tube,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  path(points:Point[],r:number,c:number) {
    for (let i=1;i<points.length;i++) this.rod(points[i-1],points[i],r,c);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,a=0) {
    this.part(new THREE.BoxGeometry(w,h,d).rotateZ(a),c,x,y,z);
  }
  ring(r:number,w:number,c:number,x=0,y=0,z=0,tilt=0,angle=0,n=40) {
    this.part(new THREE.TorusGeometry(r,w,5,n).rotateX(tilt).rotateZ(angle),c,x,y,z);
  }
  gem(p:Point,r:number,h:number,c:number) {
    this.part(new THREE.OctahedronGeometry().scale(r,h,r).rotateY(.46),c,...p);
  }
  stone(x:number,y:number,z:number,r:number,h:number,d:number,c:number,detail=0) {
    this.part(new THREE.IcosahedronGeometry(1,detail).scale(r,h,d),c,x,y,z);
  }
  place(g:Study,x=0,y=0,z=0) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    geo.setIndex(this.indices);
    const mesh = new THREE.Mesh(geo,g.surface);
    mesh.position.set(x,y,z);
    g.root.add(mesh);
    return mesh;
  }
}

class Study {
  root = new THREE.Group();
  fixed = new Model();
  steps:Tick[] = [];
  pulse = {value:0};
  surface = new THREE.ShaderMaterial({
    uniforms:{power:this.pulse},vertexColors:true,side:THREE.DoubleSide,
    vertexShader:`
      varying vec3 p,paint;
      void main() {
        paint=color;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float power;
      varying vec3 p,paint;
      void main() {
        if(distance(cameraPosition,p)<.7) discard;
        vec3 n=normalize(cross(dFdx(p),dFdy(p))), v=normalize(cameraPosition-p);
        vec3 sun=normalize(vec3(-.62,.89,.71));
        float bright=max(paint.r,max(paint.g,paint.b));
        float lit=.38+.12*n.y+.84*max(0.,dot(n,sun));
        float shine=pow(max(0.,dot(reflect(-v,n),sun)),12.);
        float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        vec3 col=paint*(lit+.43*bright+1.32*power+.48*shine)+vec3(.34,.51,.9)*(.17*rim+.32*shine);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  aura(y:number,r:number,color:number) {
    const mat = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{power:this.pulse,ink:{value:new THREE.Color(color)}},
      vertexShader:`varying vec2 plane;
        void main(){vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          plane=uv*2.-1.; center.xy+=position.xy; gl_Position=projectionMatrix*center;}`,
      fragmentShader:`varying vec2 plane; uniform float power; uniform vec3 ink;
        void main(){float gain=pow(max(0.,1.-length(plane)),2.);
          gl_FragColor=vec4(ink,gain*(.46+.48*power));}`
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2*r,2*r),mat);
    mesh.position.y=y;
    this.root.add(mesh);
  }
}

function pedestal(g:Study,level:number) {
  const b=g.fixed, c=colors[level-1];
  b.rod([0,0,0],[0,.22,0],2.22,navy,2.12,24);
  b.rod([0,.22,0],[0,.32,0],2.12,gold,1.88,24);
  b.rod([0,.32,0],[0,.74,0],1.74,slate,1.9,24);
  b.rod([0,.74,0],[0,.82,0],1.94,brass,1.96,24);
  b.ring(1.82,.055,c,0,.85,0,half);
  b.ring(1.32,.062,light,0,.84,0,half);
  for(let i=-4;i<=4;i++) {
    const p=orbit(1.84,i*.29,.52);
    b.gem(p,.15,.21,i+4<level?c:navy);
  }
}

// 불꽃, 물방울, 바람의 소용돌이, 흙섬을 펼친 첫 마법책.
function basics(g:Study) {
  const book = new Model();
  for (const s of [-1,1]) {
    book.box(1.29*s,-.05,0,2.75,.24,3.32,0x932c3f,s*.29);
    book.box(1.23*s,.29,0,2.52,.51,3.11,light,s*.29);
    book.box(2.55*s,.35,0,.14,.58,3.33,gold,s*.29);
    for(let i=-2;i<=2;i++) book.box(1.12*s,.55,i*.42,1.66,.064,.076,brass,s*.29);
  }
  book.box(0,-.19,0,.38,.65,3.45,brass);
  book.gem([0,-.1,1.79],.23,.32,ice);
  const pages=book.place(g,0,1.72);
  pages.rotation.x=.29;
  g.steps.push((t,p)=>{pages.position.y=1.72+.1*Math.sin(t)+.34*p;});
  for(let i=0;i<4;i++) {
    const b=new Model(), c=[flame,water,wind,earth][i];
    b.ring(1.22,.056,gold,0,0,-.39);
    b.ring(1.09,.036,c,0,0,-.39);
    if(i===0) {
      for(let j=-1;j<=1;j++)
        b.rod([j*.27,-.56,0],[j*.71+.12,1.04-.74*Math.abs(j),0],.43,flame,0,7);
      b.rod([0,-.64,.26],[-.15,.42,.54],.44,gold,0);
    } else if(i===1) {
      b.stone(0,-.31,0,.7,.65,.7,water,1);
      b.rod([0,-.18,0],[.08,1.03,0],.67,water,0,10);
      b.gem([-.29,-.24,.62],.13,.29,light);
    } else if(i===2) {
      const curl = (a:number):Point => orbit(.18+.056*a,a,.097*a-.84);
      for(let j=0;j<42;j++) b.rod(curl(j*.33),curl((j+1)*.33),.092,j<20?wind:ice);
    } else {
      b.rod([0,-.94,0],[0,0,0],.16,earth,.9,7);
      b.rod([0,0,0],[0,.22,0],.91,0x64c44a,.81,7);
      b.rod([0,.2,0],[0,.62,0],.084,brass);
      b.stone(0,.74,0,.42,.35,.41,wind);
    }
    const x=i%2===0?-1:1, h=i<2?6.53:4.1;
    const symbol=b.place(g);
    g.steps.push((t,p)=>{
      symbol.position.set(x*(i<2?1.51:2.35)*(1-.24*p),h+.14*Math.sin(t*1.3+i),.4*Math.cos(t+i)+p);
      symbol.rotation.y=.32*Math.cos(t+i);
    });
  }
  g.aura(5,4.65,ice);
}

// 두 원소가 나선을 그리며 하나의 별로 합쳐진다.
function fusion(g:Study) {
  for(const s of [-1,1]){
    const b=new Model(), c=s===1?water:flame;
    const at=(u:number):Point=>orbit(.3+2.65*Math.sin(Math.PI*u),u*8+s*half,1.02+5.76*u);
    for(let j=0;j<64;j++){
      b.rod(at(j/64),at((j+1)/64),.065+.0037*j,c);
      if(j%5===0) b.gem(at(j/64),.24,.29,s>0?ice:gold);
    }
    b.stone(...at(.54),.69,.69,.69,c,1);
    const strand=b.place(g);
    g.steps.push((t,p)=>{strand.rotation.y=t*.65-p*tau;strand.scale.x=strand.scale.z=1-.34*p;});
  }
  const star=new Model();
  star.gem([0,0,0],.88,1.5,light);
  for(let j=0;j<2;j++) star.ring(1.56,.083,j?ice:gold,0,0,0,.94,j?-.66:.66);
  const core=star.place(g,0,6.94);
  g.steps.push((t,p)=>{core.rotation.y=t;core.scale.setScalar(1+.52*p);});
  g.aura(6.94,4.25,gold);
}

// 일곱 직업의 문장. 중력 궤도, 시계, 차원문, 초승달, 펼친 두루마리, 눈 결정, 화로.
function crests(g:Study) {
  const star = new Model();
  star.path(Array.from({length:8},(_,j)=>dial(3.03,j*3*tau/7)),.055,gold);
  star.ring(3.12,.048,brass);
  star.gem([0,0,0],.69,1.21,ice);
  star.ring(1.16,.055,light);
  const frame=star.place(g,0,4.86,-.88);
  g.steps.push((_,p)=>{frame.rotation.z=-p*tau;});
  for(let i=0;i<7;i++) {
    const b=new Model(), c=[ice,gold,wind,violet,flame,ice,flame][i];
    b.rod([0,0,-.35],[0,0,0],1.27,navy,1.18,12);
    b.ring(1.21,.081,gold,0,0,-.03,0,0,12);
    b.ring(1.07,.049,c,0,0,.02);
    if(i===0) {
      b.stone(0,0,.39,.51,.51,.48,c,1);
      b.ring(.89,.08,light,0,0,.41,1.23,.42);
    } else if(i===1) {
      b.ring(.75,.089,c,0,0,.13);
      b.path([[0,.64,.18],[0,0,.18],[.46,-.18,.18]],.076,light);
    } else if(i===2) {
      for(const r of [.42,.88]) b.ring(r,.083,c,0,0,.16,0,0,4);
    } else if(i===3) {
      for(let j=0;j<16;j++)
        b.rod(dial(.72,j*.261,.14),dial(.72,(j+1)*.261,.14),.035+.25*Math.sin(j*Math.PI/16),c);
      b.gem([-.32,.16,.22],.15,.31,light);
    } else if(i===5) {
      for(let j=0;j<3;j++) b.rod(dial(.91,j*tau/6,.2),dial(-.91,j*tau/6,.2),.094,c);
      b.ring(.46,.056,light,0,0,.24,0,0,6);
    } else if(i===6) {
      b.rod([0,-.68,.15],[0,-.28,.15],.31,gold,.76);
      b.gem([0,.28,.21],.44,.65,c);
      b.gem([.05,.15,.41],.23,.33,gold);
    } else {
      for(const s of [-1,1]) {
        b.box(s*.37,0,.11,.68,1.13,.21,c,s*.17);
        b.box(s*.37,0,.24,.48,.94,.09,light,s*.17);
      }
      b.rod([0,-.56,.34],[0,.52,.34],.076,gold);
    }
    const crest=b.place(g);
    g.steps.push((t,p)=>{
      const [x,y,z]=dial(3.03,i*tau/7+p*tau,.23*Math.sin(t+i));
      crest.position.set(x,y+4.86,z);crest.rotation.y=.18*Math.sin(t+i);
    });
  }
  g.aura(4.86,3.72,violet);
}

function lightning(g:Study) {
  const b=new Model();
  for(const s of [-1,1]) {
    const x=1.69*s;
    b.rod([x,.8,0],[x,3.31,0],.38,navy,.21,8);
    for(let j=0;j<5;j++) b.ring(.39-j*.025,.081,gold,x,1.34+j*.41,0,half,0,12);
    b.gem([x,3.62,0],.36,.71,ice);
  }
  b.ring(2.67,.15,slate,0,5.51,-.7);
  b.ring(2.46,.055,ice,0,5.51,-.7);
  for(let i=0;i<16;i++) {
    const p=dial(2.65,i*tau/16,-.57);
    p[1]+=5.51;b.gem(p,.14,.22,gold);
  }
  b.place(g);
  // 금빛 번개는 두께가 있는 한 덩어리다. 주위의 잔가지는 번갈아 켜진다.
  const flash=new Model(), shape=new THREE.Shape();
  shape.moveTo(.3,3.06); shape.lineTo(-1.52,-.18); shape.lineTo(-.27,-.18);
  shape.lineTo(-1.17,-3.16); shape.lineTo(1.68,.59); shape.lineTo(.32,.59); shape.lineTo(1.68,3.06);
  shape.closePath();
  flash.part(new THREE.ExtrudeGeometry(shape,{depth:.34,bevelSize:.087,bevelThickness:.12,bevelSegments:1}),0xffdb32);
  const bolt=flash.place(g,0,5.28);
  g.steps.push((t,p)=>{bolt.rotation.y=.27*Math.sin(t);bolt.scale.setScalar(1+.18*p);});
  for(let i=0;i<3;i++) {
    const arcs=new Model();
    for (const s of [-1,1]) {
      const path:Point[]=[[1.69*s,4,.14]];
      for(let j=1;j<8;j++) {
        const x=s*(1.69+Math.sin(j*.63)*1.55+.32*Math.sin(i*5+j*2));
        path.push([x,4+j*.42,.12*Math.cos(i+j)]);
        if(j===3) arcs.rod(path[j],[x+s*.92,4.71,0],.066,ice,0);
      }
      path.push([0,7.9,0]);arcs.path(path,.055,ice);
    }
    const arc=arcs.place(g);
    g.steps.push((t,p)=>{arc.visible=i===Math.floor(5*t)%3||p>.66;});
  }
  g.aura(5.58,4.2,ice);
}

function downpour(g:Study) {
  const b=g.fixed;
  b.rod([0,.87,0],[0,1.25,0],1.31,slate,1.94,24);
  b.ring(1.92,.094,gold,0,1.29,0,half);
  b.rod([0,1.23,0],[0,1.3,0],1.75,water,1.86,24);
  const cloud=new Model();
  for(let i=0;i<13;i++) {
    const a=i*tau/13;
    cloud.stone(2.28*Math.sin(a),.44*Math.cos(3*a),1.25*Math.cos(a),1.42,.99+.19*Math.cos(i),1.21,
      [0x415b9c,0x6883b9,0x789bcc][i%3],1);
  }
  cloud.stone(0,.66,0,2.61,1.72,1.71,0xb9ddff,1);
  cloud.stone(0,-.39,0,3.09,.73,1.7,slate,1);
  const sky=cloud.place(g,0,6.64);
  g.steps.push((t,p)=>{sky.rotation.y=.34*Math.sin(.69*t)+p*tau;sky.position.y=6.64+.19*Math.sin(t);});
  // 빗줄기가 그릇에 닿으면 한 번 더 파문이 번진다.
  for(let i=0;i<4;i++) {
    const drops=new Model(), ripple = new Model();
    for(let j=0;j<19;j++) {
      const [x,,z]=orbit(1.74*Math.sqrt((j+.5)/19),j*2.4+i*1.6,0);
      const y=(j*.618%1)-.5;
      drops.rod([x,y,z],[x+.035,y+.31+.37*(j*.63%1),z],.037,j%2 ? ice:water,.012,4);
    }
    ripple.ring(1,.034,ice,0,0,0,half,0,24);
    const rain=drops.place(g), wave=ripple.place(g,0,1.33);
    g.steps.push((t,p)=>{
      const u=(t*1.22+i/4+2*(1-p))%1;
      rain.position.y=5.73-4.31*u;
      rain.scale.y=.18+.82*Math.sin(u*Math.PI);
      wave.scale.setScalar(.25+u*1.53);
    });
  }
  const spark=new Model();
  spark.path([[-.53,6,0],[-1.17,4.61,.17],[.14,4.98,.21],[-.47,3.51,.34],[.59,3.74,.45],[0,1.42,.36]],.106,light);
  const strike=spark.place(g);
  g.steps.push((t,p)=>{strike.visible=p>.42||Math.cos(t*1.41)>.91;});
  g.aura(3.77,3.9,water);
}

function branches(g:Study) {
  // 검 한 자루의 자루에서 두 갈래로 뻗은 빛과 서로 반대쪽을 가리키는 검날.
  const b=g.fixed;
  b.rod([0,.87,0],[0,3.5,0],.29,navy,.26,8);
  for(let j=0;j<6;j++) b.ring(.29,.067,gold,0,1.2+.38*j,0,half,0,10);
  b.gem([0,3.67,0],.86,1.2,brass);
  b.gem([0,3.67,.49],.56,.74,light);
  const hue=[0xff794f,wind];
  for(let i=0;i<2;i++) {
    const c=hue[i], s=i*2-1, blade=new Model();
    b.rod([0,3.37,0],[1.93*s,2.86,0],.2,gold,.31);
    b.rod([1.93*s,2.86,0],[2.57*s,3.45,0],.32,gold,0);
    blade.rod([0,0,0],[0,3.8,0],.26,c,.69,4);
    blade.rod([0,3.8,0],[0,5.65,0],.69,c,0,4);
    blade.rod([0,.42,.28],[0,3.8,.69],.054,light);
    blade.rod([0,3.8,.69],[0,5.45,.076],.054,light);
    for(let j=0;j<3;j++) blade.box(0,1.53+j*.64,.6,.29,.29,.13,gold,Math.PI/4);
    blade.ring(1.09,.062,gold,0,3.5,-.18);
    blade.ring(1.24,.051,c,0,3.5,-.18);
    const hilt=blade.place(g,s*.24,3.61);
    g.steps.push((t,p)=>{hilt.rotation.z=-s*(.46+.04*Math.sin(t)+.36*p);});
  }
  g.aura(3.6,3.31,gold);
}

// 여러 구역의 날씨를 한눈에 보는 지구의. 해, 빗방울, 바람, 눈꽃이 바깥 궤도를 돈다.
function climates(g:Study) {
  const b=g.fixed;
  b.rod([0,.81,0],[0,1.77,0],.83,brass,.38,12);
  b.ring(2.85,.15,gold,0,4.63,0);
  b.ring(2.93,.073,light,0,4.63,0,1.2,-.28);
  const land=new Model();
  land.stone(0,0,0,2.39,2.39,2.39,0x207acc,3);
  for(let j=0;j<9;j++) {
    const a=j*2.4,y=1.52*Math.sin(j*2.01);
    const [x,,z]=orbit(Math.sqrt(2.23**2-y*y),a,y);
    for(let k=0;k<6;k++) {
      const island=new THREE.IcosahedronGeometry(.67-(k%3)*.125)
        .scale(1,.91,.53).rotateX(-y*.38).rotateY(a);
      land.part(island,k%3===1?0x83ce77:0x4cac70,x+.32*Math.sin(k),y+.28*Math.cos(k),z+.25*Math.sin(k*3));
    }
  }
  for(const s of [-1,1]) land.stone(0,2.22*s,0,1.15,.31,1.15,0xc8fbff,1);
  const globe=land.place(g,0,4.63);
  g.steps.push((t,p)=>{globe.rotation.set(0,t*.28-p*tau,-.32,'ZXY');});
  for(let i=0;i<4;i++) {
    const mark=new Model();
    if(i===0) {
      mark.stone(0,0,0,.55,.55,.55,gold,1);
      for(let j=0;j<10;j++) mark.rod(dial(.6,j*tau/10),dial(.94,j*tau/10),.114,gold,0);
    } else if(i===1) {
      mark.stone(0,-.22,0,.61,.53,.61,ice,1);
      mark.rod([0,-.11,0],[0,.96,0],.58,ice,0,9);
    } else if(i===2) {
      for(const j of [-1,0,1]) mark.ring(.61+j*.17,.094,wind,0,j*.39,0,1.25);
    } else for(let j=0;j<6;j++) {
      const a=j*tau/6;
      mark.rod([0,0,0],dial(.88,a),.077,light);
      for(const s of [-1,1]) mark.rod(dial(.34,a),dial(.68,a+s*.36),.077,ice);
    }
    const icon=mark.place(g);
    g.steps.push((t,p)=>{
      const [x,y,z]=dial(4,t*.21+i*half-p*half,.45);
      icon.position.set(x,4.94+y*.8,z+Math.max(0,-y-.86));icon.rotation.z=.26*Math.sin(t+i);
    });
  }
  g.aura(4.63,4.91,ice);
}

function runes(g:Study) {
  const b=g.fixed;
  b.gem([0,4.53,0],.74,1.78,violet);
  b.gem([0,4.53,.56],.35,.89,light);
  for (const s of [-1,1]) {
    const wheel = new Model();
    wheel.ring(2.4,.19,navy);
    wheel.ring(2.25,.052,gold);
    wheel.ring(2.51,.059,ice);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      const [x,y]=dial(2.36,a);
      wheel.box(x,y,.21,.86,1.1,.19,brass,-a);
      wheel.box(x,y,.34,.73,.95,.17,navy,-a);
      const rune = (u:number,v:number):Point=>[x+Math.cos(a)*u+Math.sin(a)*v,y+Math.cos(a)*v-Math.sin(a)*u,.46];
      wheel.path([rune(-.2,-.29),rune(.2,.32),rune(-.17,.14),rune((i%3-1)*.21,-.25)],.039,i%2?ice:light);
      wheel.gem(dial(1.78,a+.39),.12,.19,violet);
    }
    const circle=wheel.place(g,s*1.64,4.53,-.68+s*.41);
    g.steps.push((t,p)=>{
      circle.rotation.set(.12*Math.cos(t),-.13*s,s*(t*.29+p*Math.PI));
      circle.position.x=s*(1.64+.36*p);
    });
  }
  g.aura(4.53,3.5,violet);
}

function mastery(g:Study) {
  const crown = new Model();
  crown.rod([0,-.72,0],[0,.19,0],1.71,brass,2.03,18);
  for(const y of [-.61,-.38,.18]) crown.ring(1.97+y*.36,.112,gold,0,y,0,half,0,18);
  for(let j=0;j<9;j++) {
    const a=j*tau/9, top=orbit(2.48,a,1.5+(j%3?0:.58));
    crown.rod(orbit(1.91,a,.12),top,.67,gold,.061,5);
    crown.gem(top,.24,.38,j%3 ? ice:flame);
    crown.gem(orbit(1.93,a,-.13),.25,.31,j%3 ? violet:water);
  }
  const circlet=crown.place(g,0,3.23);
  g.steps.push((t,p)=>{circlet.rotation.y=t*.32+p*tau;circlet.position.y=3.23+.19*Math.sin(t)+p*.34;});
  const star=new Model();
  for(let j=0;j<8;j++) star.rod([0,0,0],dial(j%2?1.1:1.77,j*tau/8),.41,light,0,4);
  star.ring(1.39,.064,gold);
  star.gem([0,0,.38],.46,.62,ice);
  const sun=star.place(g,0,6.78);
  g.steps.push((t,p)=>{sun.rotation.z=t*.32;sun.scale.setScalar(1+.29*p);});
  for(const s of [-1,1]) {
    const wing=new Model();
    for(let i=0;i<6;i++) {
      const start:Point=[i*.19*s,-i*.22,0], end:Point=[(3.56-.19*i)*s,2.41-.81*i,0];
      wing.rod(start,end,.48,i%2?light:gold,0,4);
      wing.gem(start,.25,.3,gold);
    }
    const feathers=wing.place(g,1.42*s,4.77,-.81);
    g.steps.push((t,p)=>{feathers.rotation.z=s*(.083*Math.sin(t)+p*.25);});
  }
  g.aura(6.78,4.97,gold);
}

function make(level:number,room:any):Tick {
  const g=new Study();
  g.root.name='tower-study-'+level;
  g.root.position.z=-7.5;
  room.add(g.root);
  pedestal(g,level);
  [basics,fusion,crests,lightning,downpour,branches,climates,runes,mastery][level-1](g);
  g.fixed.place(g);
  return (time,pulse)=>{
    // 시점이 받침대 뒤로 넘어갈 때만 주인공과 카메라 사이를 비운다.
    const eye=camera.position, dx=player.pos.x-eye.x,dz=player.pos.z-eye.z;
    const k=Math.min(1,Math.max(0,(-eye.x*dx-(eye.z+7.5)*dz)/Math.max(.001,dx*dx+dz*dz)));
    g.root.visible=Math.hypot(eye.x+k*dx,eye.z+7.5+k*dz)>2.35;
    if (!g.root.visible) return;
    g.pulse.value=pulse;
    for(const step of g.steps) step(time,pulse);
  };
}
export default {make};
