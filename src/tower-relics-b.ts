/* 그림자·언령·원소·빙결·화염의 방 전시물. 같은 움직임을 갖는 면을 한 묶음에 담고 색과 명암은 만들 때 입힌다.
   자리와 애니메이션은 전부 받침대 가운데를 기준으로 한다. */
type P = [number, number, number];
type Tick = (time: number, pulse: number) => void;
const TAU = 2*Math.PI, gold = 0xffca62, brass = 0xac6136, pale = 0xfff3bf;
const plus = (p: P, d: P): P => [p[0]+d[0],p[1]+d[1],p[2]+d[2]];
const orbit = (r: number, a: number, y: number): P => [r*Math.sin(a),y,r*Math.cos(a)];
const dial = (r: number, a: number, z: number): P => [r*Math.cos(a),r*Math.sin(a),z];

class Art {
  xyz: number[] = [];
  rgb: number[] = [];
  idx: number[] = [];
  ink = new THREE.Color();
  face(col: number, points: P[], light = 1) {
    const start = this.xyz.length/3;
    this.ink.setHex(col);
    for (const p of points) {
      this.xyz.push(...p);
      this.rgb.push(this.ink.r*light,this.ink.g*light,this.ink.b*light);
    }
    for (let i=2; i<points.length; i++) this.idx.push(start,start+i-1,start+i);
  }
  // 각진 봉, 뾰족한 끝, 가지와 촛대에 공통으로 쓰는 두 단면.
  rod(a: P, b: P, r: number, col: number, end = r, n = 6) {
    const axis = new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const u = new THREE.Vector3(...(Math.abs(axis.x)<.9 ? [1,0,0] : [0,1,0])).cross(axis).normalize();
    const v = new THREE.Vector3().crossVectors(axis,u);
    const low: P[] = [], high: P[] = [];
    for (let i=0;i<n;i++) {
      const c = Math.cos(TAU*i/n), s = Math.sin(TAU*i/n);
      const point = (p: P,k: number): P => [p[0]+k*(u.x*c+v.x*s),p[1]+k*(u.y*c+v.y*s),p[2]+k*(u.z*c+v.z*s)];
      low.push(point(a,r)); high.push(point(b,end));
    }
    for (let i=0;i<n;i++) {
      const j = (i+1)%n;
      this.face(col,[low[i],low[j],high[j],high[i]],.72+.32*Math.cos((i+.5)*TAU/n+.75));
    }
    if (r) this.face(col,low,.55);
    if (end) this.face(col,high);
  }
  band(at: (i: number) => P, count: number, width: number, color: number) {
    let a = at(0);
    for (let i=1;i<=count;i++) {
      const b = at(i/count);
      this.rod(a,b,width,color,width,4); a = b;
    }
  }
  jewel(p: P, r: number, h: number, col: number, tip = pale) {
    this.rod(plus(p,[0,-h,0]),p,0,col,r,6);
    this.rod(p,plus(p,[0,h,0]),r,tip,0,6);
  }
  star(p: P, r: number, col: number, spin = 0) {
    for (let i=0;i<4;i++) {
      const a = spin+TAU*i/4;
      this.face(col,[p,plus(p,dial(.28*r,a-.785,0)),plus(p,dial(r,a,0)),plus(p,dial(.28*r,a+.785,0))]);
    }
  }
  mesh(parent: any) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3));
    geometry.setIndex(this.idx);
    const m = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide, toneMapped:false }));
    parent.add(m);
    return m;
  }
}

class Gallery {
  root = new THREE.Group();
  fixed = new Art();
  animate: Tick[] = [];
  lights: number[] = [];
  glow(p: P, radius: number, color: number, strength: number) {
    const c = new THREE.Color(color);
    this.lights.push(...p,radius,c.r,c.g,c.b,strength);
  }
  finish() {
    this.fixed.mesh(this.root);
    // 부드러운 광륜과 촛불의 미세한 떨림. 중심에서 멀어질수록 빠르게 약해진다.
    const g = new THREE.BufferGeometry(), vertices = [], data = [], colors = [];
    for (let i=0;i<this.lights.length;i+=8) {
      const [x,y,z,r,red,green,blue,k] = this.lights.slice(i,i+8);
      for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
        vertices.push(x,y,z); data.push(a,b,r); colors.push(red,green,blue,k);
      }
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('offset',new THREE.Float32BufferAttribute(data,3));
    g.setAttribute('ink',new THREE.Float32BufferAttribute(colors,4));
    const clock = {value:0}, power = {value:0};
    const glow = new THREE.Mesh(g,new THREE.ShaderMaterial({
      depthWrite:false, transparent:true, blending:THREE.AdditiveBlending, uniforms:{clock,power},
      vertexShader:`
        uniform float clock, power;
        attribute vec3 offset;
        attribute vec4 ink;
        varying vec4 vColor;
        varying vec2 vUv;
        void main(){
          vec4 p = modelViewMatrix * vec4(position,1.);
          float flicker = 1. + .08*sin(clock*3.2+position.x*9.+position.y*2.) + .045*sin(clock*7.+position.z);
          p.xy += offset.xy*offset.z*(flicker+.35*power);
          gl_Position = projectionMatrix*p;
          vColor = ink*(flicker+.5*power); vUv=offset.xy;
        }`,
      fragmentShader:`
        varying vec2 vUv;
        varying vec4 vColor;
        void main(){
          float a = clamp(1.-length(vUv),0.,1.);
          gl_FragColor = vec4(vColor.rgb,vColor.a*a*a*a);
        }`
    }));
    glow.frustumCulled = false;
    this.root.add(glow);
    this.animate.push((t,p)=>{ clock.value=t; power.value=p; });
  }
}

function pedestal(g: Gallery, base: number, light: number) {
  const a = g.fixed;
  for (const [y,r,h,c] of [[0,2.45,.16,base],[.16,2.37,.06,gold],[.22,2.2,.15,base],[.37,2,.05,light],[.42,1.92,.25,base],[.67,1.86,.07,brass],[.74,1.8,.08,gold],[.82,1.71,.04,base]]) {
    a.rod([0,y,0],[0,y+h,0],r,c,r-.025,16);
  }
  for (let i=0;i<16;i++) {
    const angle = TAU*i/16;
    a.jewel(orbit(1.99,angle,.55),.065,.1,light,pale);
    a.rod(orbit(.9,angle,.87),orbit(1.65,angle,.87),.022,gold);
  }
}

// 그림자 정원. 휘어진 나뭇가지가 초승달을 감싸고, 가지 끝에는 별을 매단다.
function night(g: Gallery) {
  const lilac = 0xbc82ff, silver = 0xf4e1ff, ink = 0x24193e, violet = 0x7649c2;
  const a = g.fixed;
  pedestal(g,0x403368,lilac);
  for (const side of [-1,1]) {
    const place = (x: number,y: number,z: number): P => [x*side,y,z+.25*side];
    const branch = (start: P, angle: number, len: number, r: number, depth: number, seed: number) => {
      const end = plus(start,[side*len*Math.sin(angle),len*Math.cos(angle),.42*len*Math.sin(seed)]);
      end[0] = side*Math.min(5.57,Math.abs(end[0]));
      a.rod(start,end,r,depth>2 ? 0x46306f : 0x6846a1,r*.65,5);
      a.rod(plus(start,[0,0,r*.37]),plus(end,[0,0,r*.28]),r*.85,ink,r*.56,5);
      if (depth>0) {
        branch(end,angle-.39+.23*Math.cos(seed),len*.81,r*.67,depth-1,seed+1.9);
        branch(end,angle+.66+.22*Math.sin(seed),len*.61,r*.51,depth-1,seed-1.3);
      } else if (Math.sin(seed*9)>.55 && end[1]>3) {
        const p = plus(end,[0,-.4-.65*Math.abs(Math.cos(seed)),0]);
        a.rod(end,p,.012,0xcaa5e9);
        a.jewel(p,.08,.18,violet,silver);
        g.glow(p,.48,lilac,.68);
      }
    };
    const root = place(1.2,.95,-.15), fork = place(2.86,2.5,-.35), top = place(3.39,4.26,-.56);
    a.rod(place(.35,.77,0),root,.56,0x4d3775,.4);
    a.rod(root,fork,.42,ink,.31);
    a.rod(fork,top,.35,0x442f69,.2);
    branch(fork,.99,1.17,.21,3,side+1.6);
    branch(top,.46,1.34,.24,4,side+.2);
    branch(top,-.26,1.58,.18,3,side+4.3);
    for (let i=0;i<5;i++) {
      const t = i/5;
      a.rod(place(1.24+t*1.66,.96+t*1.55,-.14-.2*t),place(1.17+t*1.32,1.44+t*1.59,.02),.12,violet,0,4);
    }
  }
  // 초승달은 안·바깥 곡선 사이를 능선으로 갈라 보석처럼 깎는다.
  const moon = new Art(), center: P = [0,5.4,-.2];
  const point = (k: number,q: number,z: number): P => {
    const a = .87+k*(TAU-1.74);
    const x = Math.cos(a)*2.53 + q*1.47*Math.pow(Math.sin(k*Math.PI),1.3);
    const y = Math.sin(a)*2.53*(1-.21*q*Math.sin(k*Math.PI));
    return [x*.94-y*.34,y*.94+x*.34,z*Math.sin(k*Math.PI)];
  };
  for (let i=0;i<48;i++) {
    const l = i/48, r = (i+1)/48;
    for (const [lo,hi,z0,z1,c] of [[0,.08,0,.16,silver],[.08,.4,.16,.39,0xdec0ff],[.4,.94,.39,.13,lilac],[.94,1,.13,0,silver],[1,.4,0,-.3,violet],[.4,0,-.3,0,0x9974ec]]) {
      moon.face(c,[point(l,lo,z0),point(r,lo,z0),point(r,hi,z1),point(l,hi,z1)],.91+.08*Math.cos(i*2.4));
    }
    if (i%5===2) moon.star(point(l,.42,.405),.045+.095*Math.sin(l*Math.PI),pale,.32);
  }
  const crescent = moon.mesh(g.root);
  crescent.position.set(...center);
  g.glow([-.6,5.3,-1],5.4,violet,.86);
  g.glow([.35,5.4,.2],2.1,lilac,.69);
  const stars = new Art();
  stars.star([.25,.1,.1],.79,pale);
  stars.star([.25,.1,.11],.43,silver,.785);
  for (let i=0;i<52;i++) {
    const p = dial(i%4===0 ? 3.07 : 2.86,i*TAU/52,-.35);
    stars.star(p,i%4===0 ? .19 : .063,i%4===0 ? gold : lilac);
  }
  stars.band(t=>dial(2.86,t*TAU,-.4),64,.017,0xa782d6);
  const halo = stars.mesh(g.root);
  halo.position.set(...center);
  g.animate.push((t,p)=>{
    crescent.position.y=center[1]+.12*Math.sin(t*1.3)+.32*p;
    crescent.rotation.y=Math.sin(t*.66)*.2;
    halo.rotation.z=t*.075;
    halo.scale.setScalar(1+p*.22);
  });
  // 세 마리의 까마귀. 몸통은 달을 도는 타원에 접하고, 날개 끝은 부채꼴이다.
  for (let i=0;i<3;i++) {
    const bird = new Art();
    bird.rod([-.56,0,0],[.28,.03,0],.047,0x160f2e,.17);
    bird.rod([.21,.09,0],[.42,.12,0],.16,ink,.11);
    bird.rod([.4,.12,0],[.6,.08,0],.076,0x9765e9,0);
    for (const s of [-1,1]) {
      bird.jewel([.34,.15,.115*s],.035,.034,lilac,silver);
      bird.face(ink,[[-.18,0,0],[-.64,.07,.16*s],[-.56,-.03,0]]);
      for (let j=0;j<5;j++) {
        const x = .22-.12*j;
        bird.face(j%2===0?0x291c50:0x442777,[[x,0,0],[x-.12,0,0],[x-.34,.32,(1.12-j*.13)*s],[x-.01,.47,.49*s]]);
      }
    }
    const m = bird.mesh(g.root);
    g.animate.push((t,p)=>{
      const a = t*(.45+.06*i)+i*2.09;
      m.position.set(3.55*Math.sin(a),5.72+1.98*Math.sin(2*a+.8*i)+p*1.2,1.42*Math.cos(a)+1.33);
      m.rotation.set(Math.sin(4*t+i)*.49+.57,a,Math.sin(2*a+i)*.38,'YXZ');
    });
  }
  // 바닥에서 올라와 중간에서 사라지는 보랏빛 불꽃
  const wisps = new Art();
  for (let i=0;i<8;i++) {
    const a = i*TAU/8;
    for (let j=0;j<14;j++) {
      const u = j/14;
      const pos = (s: number) => orbit(1.45-.78*s,a+1.64*s,.87+(i%2?2.6:1.8)*s);
      wisps.rod(pos(u),pos(u+1/14),.16*(1-u),j<4 ? 0x39235f : j<10 ? violet : lilac,.16*(1-u-1/14),4);
    }
  }
  const fire = wisps.mesh(g.root);
  g.animate.push((t,p)=>{fire.rotation.y=-t*.46; fire.scale.y=1+Math.sin(t*2)*.08+p*.6;});
  g.glow([0,1.54,.5],2.4,lilac,.51);
}

// 언령의 서고. 양쪽 종이의 휨을 따라 금박, 문자와 봉인을 얹는다.
function scripture(g: Gallery) {
  const red = 0x9b2531, ember = 0xff815b, bronze = 0x7c3530;
  pedestal(g,0x712639,ember);
  const a = g.fixed, book = new Art(), script = new Art();
  const page = (side: number,u: number,y: number,d = 0): P =>
    [side*u,y,.49*Math.sin(u*.98)-.2*y+d];
  // 정방형, 갈고리와 획을 조합한 문자. 이음새가 종이에서 뜨지 않게 짧은 선으로 긋는다.
  const writing = ['01478','0367452','147354','012467','0367824','147325','04678','102487','852406','345720','017854'];
  function glyph(art: Art, code: number, p: (x:number,y:number)=>P, size: number, color: number) {
    const line = writing[code%writing.length];
    const pos = (n: number) => p((n%3-1)*size,(1-Math.floor(n/3))*size);
    for (let i=1;i<line.length;i++) art.rod(pos(+line[i-1]),pos(+line[i]),.16*size,color,.1*size,4);
  }
  for (const s of [-1,1]) {
    const at = (x:number,y:number,d=0) => page(s,x,y,d);
    for (const [half,w,d,c] of [[2.01,3.24,-.47,red],[1.94,3.17,-.39,gold],[1.87,3.08,-.3,0xd19259],[1.87,3.08,-.2,0xf1b865],[1.87,3.08,-.1,0xca7e42],[1.87,3.08,0,0xffe5a7]]) {
      const back = d-.1;
      for (let j=0;j<14;j++) {
        const x = w*j/14, next = w*(j+1)/14;
        book.face(c,[at(x,-half,d),at(next,-half,d),at(next,half,d),at(x,half,d)],.78+.21*Math.sin(j*.23));
        for (const y of [-half,half]) book.face(c,[at(x,y,d),at(next,y,d),at(next,y,back),at(x,y,back)],y>0 ? 1 : .53);
        if (d===-.47) book.face(red,[at(x,-half,back),at(next,-half,back),at(next,half,back),at(x,half,back)]);
      }
      book.face(c,[at(w,-half,d),at(w,half,d),at(w,half,back),at(w,-half,back)],.76);
    }
    for (const j of [-1,1]) {
      book.band(t=>at(.27+t*2.54,j*1.64,.024),12,.025,red);
      book.rod(at(2.66,2*j,-.41),at(3.24,2*j,-.41),.073,gold);
      book.rod(at(3.21,1.42*j,-.38),at(3.21,1.98*j,-.38),.075,gold);
      book.star(at(2.82,1.64*j,.05),.176,red);
    }
    for (const x of [.27,2.81]) book.rod(at(x,-1.64,.027),at(x,1.64,.027),.025,red);
    book.rod(at(.08,-1.87,.041),at(.08,1.87,.041),.073,0xc47338);
    for (const j of [-1,1]) {
      book.face(gold,[at(3.12,j*1.9,.08),at(3.12,j*1.34,.08),at(2.61,j*1.9,.09)]);
      book.star(at(3,j*1.75,.17),.099,red);
    }
    // 옛 원고와 떠다니는 잉크
    for (let row=0;row<7;row++) for (let col=0;col<6;col++) {
      if (s===-1 && row<4 && col>0 && col<5) continue;
      const u = .56+.39*col, y = 1.3-row*.433;
      glyph(book,3*row+col*(s+2),(x,v)=>at(u+x,y+v,.044),.135,col===5 ? red : 0x582938);
      if ((col+row*2)%5===0) glyph(script,3*row+col*(s+2),(x,v)=>at(u+x,y+v,.076),.143,0xfffcde);
    }
    // 진홍색 책갈피
    const ribbon = (t: number, edge: number): P => [s*(.52+t*.41+.21*Math.sin(t*7)+edge),-1.72-1.62*t+.12*edge,.56+.19*Math.sin(6*t)];
    for (let i=0;i<20;i++) {
      const l=i/20, r=(i+1)/20;
      book.face(i===17 ? gold : red,[ribbon(l,-.11),ribbon(l,.11),ribbon(r,.11),ribbon(r,-.11)],.88+.19*Math.cos(i*.32));
    }
  }
  for (const r of [.62,.72]) book.band(t=>plus([-1.52,.66,.72],dial(r,t*TAU,-r*.2*Math.sin(t*TAU))),36,.027,red);
  book.star([-1.52,.66,.75],.59,red,.785);
  book.star([-1.52,.66,.79],.43,0xff9f24);
  book.rod([0,-2.12,.36],[0,2.12,-.49],.115,red);
  for (const y of [-2,2]) book.jewel([0,y,-.11-.2*(y+2)],.22,.28,gold,pale);
  // 책 위로 솟아오른 주문의 금빛 획
  const incantation = new Art();
  for (let i=-3;i<=3;i++) {
    glyph(incantation,i+3,(x,y)=>[i*.57+x,2.74-.045*i*i+y,.54],.194,pale);
    g.glow([i*.57,7.14-.045*i*i,.45],.69,0xff6731,.85);
  }
  const cover = book.mesh(g.root), light = script.mesh(cover), spell=incantation.mesh(cover);
  g.animate.push((t,p)=>{
    cover.position.y=4.4+.14*Math.sin(t*1.3)+.25*p;
    cover.rotation.set(.02*Math.sin(t),.15*Math.sin(.6*t),.035*Math.cos(.7*t));
    light.position.z=.08+.1*Math.sin(t*2)+p*.42;
    spell.position.y=.082*Math.sin(t*1.72)+p*.55;
  });
  g.glow([0,4.5,-1],6,ember,.78);
  g.glow([-1.5,5.15,.91],1.34,0xff902a,.6);
  // 서로 다른 키의 촛대와 북쪽 벽을 비추는 불
  for (let i=0;i<13;i++) {
    const theta = i*2.4;
    const base = orbit(1.37+.19*Math.sin(theta*3),theta,.88);
    const [x,,z] = base, h = 1.3+.34*(i%4)-.27*z;
    a.rod(base,[x,1.05,z],.22,bronze,.16);
    a.rod([x,1.05,z],[x,h,z],.135,0xffdea1,.124);
    a.rod([x,h,z],[x,h+.1,z],.027,bronze);
    a.jewel([x,h+.19,z],.082,.22,0xff8d25,pale);
    g.glow([x,h+.17,z+.08],.85,0xff9e39,.87);
  }
  const circle = new Art();
  for (const r of [3.35,3.94]) circle.band(t=>dial(r,TAU*t,-1),64,.026,gold);
  for (let i=0;i<32;i++) {
    const angle = i*TAU/32;
    glyph(circle,i,(x,y)=>dial(3.64+y,angle+x*.27,-1),.17,i%2 ? ember : pale);
    if (i%4===0) circle.star(dial(3.95,angle,-1),.24,pale,angle);
  }
  const halo = circle.mesh(g.root);
  halo.position.y=4.95;
  g.animate.push((t,p)=>{halo.rotation.z=t*.094+p*.25;});
  // 낱장들은 펼쳐진 책 뒤로 돌아갔다가 한 장씩 옆으로 떠오른다.
  for (let i=0;i<8;i++) {
    const leaf = new Art();
    leaf.face(i%3 ? 0xffdfa0 : 0xffedce,[[-.36,-.54,0],[.36,-.54,0],[.36,.54,0],[-.36,.54,0]]);
    for (let j=0;j<5;j++) leaf.rod([-.27,.21-j*.14,.014],[j===4?.06:.25,.21-j*.14,.014],.017,bronze,.014,4);
    leaf.rod([-.26,.38,.014],[.26,.38,.014],.036,red);
    const sheet = leaf.mesh(g.root);
    g.animate.push((t,p)=>{
      const angle = t*.29+i*TAU/8;
      sheet.position.set(4.49*Math.cos(angle),4.92+3.69*Math.sin(angle)+.22*Math.sin(t+i),.8*Math.cos(angle*2)+.9+p);
      sheet.rotation.set(.46*Math.cos(i+t),.74*Math.cos(angle*3),-.38*Math.sin(t*.73+i)+Math.cos(angle));
    });
  }
}

// 원소의 제단. 네 속성의 형상과 나선이 하나의 수정으로 모인다.
function elements(g: Gallery) {
  const aqua=0x50e2e6, colors=[0xff6333,0x43adff,0x81ffd6,0xffc24c], base=0x1c546a;
  pedestal(g,base,aqua);
  const a=g.fixed, core=new Art(), wind=new Art();
  core.jewel([0,0,0],.81,1.68,0x0ea1b6,aqua);
  for (let i=0;i<6;i++) {
    const v=orbit(.81,i*TAU/6,0);
    core.rod(v,[0,1.68,0],.022,pale);
    core.rod(v,[0,-1.68,0],.025,0x84ffff);
    core.jewel(orbit(1.13,i*TAU/6,0),.126,.39,gold,pale);
  }
  const heart=core.mesh(g.root);
  g.animate.push((t,p)=>{heart.position.y=4.72+.15*Math.sin(t*1.25); heart.rotation.y=t*.42; heart.scale.setScalar(1+p*.27);});
  g.glow([0,4.76,.1],3.32,aqua,.64);
  const seal=new Art();
  for (const r of [2.46,2.58,3.05]) seal.band(t=>dial(r,t*TAU,-1.4),56,.026,r<2.5?aqua:gold);
  for (let i=0;i<24;i++) {
    const t=i*TAU/24;
    seal.star(dial(2.81,t,-1.4),i%3 ? .107 : .25,colors[Math.floor(i/6)],t);
    if (i%3===0) seal.rod(dial(2.44,t,-1.4),dial(2.44,t+TAU*3/8,-1.4),.019,aqua);
  }
  const wheel=seal.mesh(g.root);
  wheel.position.y=4.76;
  g.animate.push((t,p)=>{wheel.rotation.z=-t*.128-p*.3;});
  for (let i=0;i<4;i++) {
    const x=[-3.44,3.44,-2.34,2.34][i], y=i<2?3.6:7, z=i<2?.2:-.38;
    const c=colors[i], center:P=[x,y,z], element=new Art();
    // 금속 받침은 바닥에 닿지 않는 공중 제단이다.
    a.rod([x,y-1.84,z],[x,y-1.11,z],.06,base,.78,8);
    a.rod([x,y-1.2,z],[x,y-1.06,z],.79,gold,.88,8);
    a.rod([x,y-1.06,z],[x,y-.94,z],.84,base,.75,8);
    a.rod([x,y-.94,z],[x,y-.885,z],.71,c,.67,8);
    for (let j=0;j<8;j++) a.jewel(plus(center,orbit(.72,j*TAU/8,-1.32)),.097,.21,c,pale);
    a.band(t=>plus(center,dial(1.12,t*TAU,-.4)),32,.03,c);
    g.glow(plus(center,[0,.06,-.32]),2,c,.89);
    if (i===0) {
      for (let j=-2;j<=2;j++) {
        const h=1.14-.22*Math.abs(j), dx=.255*j;
        element.rod([dx,-.59,0],[dx,-.1,0],.17,0xd33730,.26);
        element.rod([dx,-.1,0],[dx+.13,h*.55,0],.26,c,.13);
        element.rod([dx+.13,h*.55,0],[dx-.12,h,0],.13,0xff9e22,0);
      }
      element.jewel([0,-.24,.29],.34,.77,0xffad14,pale);
    } else if (i===1) {
      element.rod([0,-.73,0],[0,-.33,0],.17,0x2563bc,.61,9);
      element.rod([0,-.33,0],[0,.06,0],.61,0x177ddd,.59,9);
      element.rod([0,.06,0],[0,1.09,0],.59,c,0,9);
      element.jewel([-.23,.05,.49],.124,.27,aqua,0xdbfbff);
      for (let j=0;j<6;j++) element.jewel(orbit(.81,j*TAU/6,.14*Math.sin(4*j)),.087,.17,c,aqua);
    } else if (i===2) {
      for (let j=0;j<3;j++) {
        const path = (v:number) => orbit(.68-.33*v,j*TAU/3+v*5.4,-.65+1.53*v);
        for (let k=0;k<22;k++) element.rod(path(k/22),path((k+1)/22),.12-.005*k,j===2 ? 0xe2ffdd : c,.115-.005*k);
      }
      element.jewel([0,0,0],.23,.53,0x14b69f,0xa5ffcb);
    } else {
      for (const j of [-1,0,1]) {
        const p:P=[j*.41,j===0?.54:.13,0];
        element.rod([j*.13,-.7,0],p,.19,j===0 ? 0xba632b : 0xee913b,.33,5);
        element.rod(p,plus(p,[j*.14,.43,0]),.33,c,0,5);
      }
      for (let j=0;j<5;j++) element.jewel(orbit(.63,j*TAU/5,-.39),.15,.18,0x80462e,c);
    }
    const model=element.mesh(g.root);
    g.animate.push((t,p)=>{
      model.position.set(x,y+.125*Math.sin(t*1.65+i)+p*.27,z);
      model.rotation.y=i===2 ? -t*1.34 : .46*Math.cos(t*.9+i);
      model.scale.y=1+(i===0 ? .19*Math.sin(t*5) : .055*Math.cos(t*2))+p*.22;
    });
    const line=(v:number):P=>orbit(1.04-.93*v+1.57*Math.sin(v*Math.PI),i*TAU/4+v*TAU*1.17,1.04+7.64*v);
    for (let j=0;j<76;j++) {
      const t=j/76;
      wind.rod(line(t),line((j+1)/76),.035*(1-t*.69),c,.035*(1-t*.69),4);
      if (j%6===0) wind.jewel(line(t),.079,.12,c,pale);
    }
  }
  const spiral=wind.mesh(g.root);
  g.animate.push((t,p)=>{spiral.rotation.y=t*.48+p*.62;spiral.scale.y=1+.035*Math.cos(t*1.42)+.16*p;});
}

// 여섯 갈래 얼음꽃. 꽃받침 위에서 잎이 하나씩 펼쳐지고 정면의 눈 결정은 천천히 돈다.
function conservatory(g:Gallery) {
  const blue=0x247fbb, ice=0x80edff, snow=0xf1ffff;
  pedestal(g,0x224677,ice);
  const a=g.fixed;
  for (let i=0;i<12;i++) {
    const u=i*TAU/12, base=orbit(1.38,u,.91);
    a.rod(base,orbit(1.8,u,1.9+.6*(i%2)),.38,blue,0,5);
    a.jewel(orbit(1.58,u,1.32),.12,.29,ice,snow);
  }
  for (let i=0;i<6;i++) {
    const b=new Art(), u=i*TAU/6;
    b.rod([0,0,0],[0,2.1,0],.04,blue,.66);
    b.rod([0,2.1,0],[0,3.5,0],.66,ice,0);
    b.rod([0,0,.04],[0,2.1,.66],.035,snow);
    b.rod([0,2.1,.66],[0,3.5,0],.035,snow);
    const leaf=b.mesh(g.root);
    leaf.position.set(...orbit(.52,u,1.33));
    g.animate.push((t,p)=>leaf.rotation.set(.52+.06*Math.sin(t+u)+.69*p,u,0,'YXZ'));
  }
  const gem=new Art();
  gem.jewel([0,0,0],.81,1.2,blue,ice);
  for(let j=0;j<6;j++) {
    const u=TAU*j/6;
    gem.rod(dial(.5,u,.12),dial(2.65,u,.12),.124,ice,.051);
    for(const s of [-1,1]) gem.rod(dial(1.54,u,.12),dial(2.18,u+s*.31,.12),.078,snow);
    gem.star(dial(2.7,u,.12),.26,snow);
  }
  const flake=gem.mesh(g.root);
  g.animate.push((t,p)=>{
    flake.position.y=5.57+.22*Math.sin(t)+1.1*p;
    flake.rotation.z=t*.14+p*1.1;
    flake.scale.setScalar(.87+.38*p);
  });
  g.glow([0,5.65,.21],3.5,ice,.83);
  g.glow([0,2,.2],2,blue,1);
}

// 청동 화로 안쪽의 꼬인 불기둥과 튀어 오르는 숯 조각
function hearth(g:Gallery) {
  const a=g.fixed, iron=0x412333, coal=0xb73322, fire=0xff5a22;
  pedestal(g,iron,fire);
  a.rod([0,.86,0],[0,1.66,0],1.35,brass,1.13,12);
  a.rod([0,1.66,0],[0,2.59,0],1.13,iron,2.22,12);
  a.rod([0,2.59,0],[0,2.79,0],2.22,gold,2.22,12);
  a.rod([0,2.8,0],[0,2.83,0],2.04,coal,2.04,12);
  for(let i=0;i<12;i++) {
    const u=i*TAU/12;
    a.rod(orbit(1.27,u,1.53),orbit(2.22,u,2.57),.11,brass);
    a.jewel(orbit(2.19,u,2.8),.14,.3,coal,gold);
  }
  for(let i=0;i<3;i++) {
    const b=new Art(), c=[fire,gold,pale][i];
    for(let j=0;j<5;j++) {
      const u=TAU*j/5+i;
      const point=(s:number)=>orbit((1.55-i*.54)*(1-s),u+s*3.8,s*(3.8+i*.45+.51*Math.sin(u)));
      for(let k=0;k<11;k++) {
        const radius=(m:number)=>(.59-.1*i)*(1-m/11);
        b.rod(point(k/11),point((k+1)/11),radius(k),c,radius(k+1));
      }
      b.jewel(orbit(1.33,u,4.3+.62*j),.075,.24,c,gold);
    }
    const flame=b.mesh(g.root);
    flame.position.y=2.84;
    g.animate.push((t,p)=>{
      flame.rotation.y=t*(i===1?-1.4:1.16)+p*3;
      flame.scale.y=1+.11*Math.sin(6*t+i*2)+p*.56;
    });
  }
  g.glow([0,4.4,0],4.1,fire,1.3);
  g.glow([0,2.94,1.67],2.1,gold,.91);
}

function make(theme: number, room: any): Tick {
  const g = new Gallery();
  g.root.position.z = -7.5;
  room.add(g.root);
  if (theme===6) night(g);
  else if (theme===7) scripture(g);
  else if (theme===11) conservatory(g);
  else if (theme===12) hearth(g);
  else elements(g);
  g.finish();
  return (time,pulse)=>{
    // 시점이 전시물 뒤로 가면 캐릭터와 카메라 사이를 비운다.
    const dx=player.pos.x-camera.position.x, dz=player.pos.z-camera.position.z;
    const k=Math.max(0,Math.min(1,(-camera.position.x*dx+(g.root.position.z-camera.position.z)*dz)/Math.max(.001,dx*dx+dz*dz)));
    g.root.visible=Math.hypot(camera.position.x+k*dx,camera.position.z+k*dz-g.root.position.z)>2.28;
    if (g.root.visible) for (const step of g.animate) step(time,pulse);
  };
}
export default {make};
