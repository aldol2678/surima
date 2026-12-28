/* 시험의 방의 문장과 하늘마당의 천구의. 받침과 장식은 같은 움직임을 따르는 것끼리 한 번에 그린다. */
type P = [number, number, number];
type Tick = (t: number, pulse: number) => void;
const tau = Math.PI * 2, { sin, cos } = Math;
const brass = 0xb06328, gold = 0xffbf4a, pale = 0xffe79a, white = 0xfff9de, blue = 0x6caaff;
const lapis = 0x214785, ink = 0x111d38, steel = 0x344b71, ruby = 0xaf1d37;
const both = [-1,1];

class Form {
  xyz: number[] = [];
  rgb: number[] = [];
  idx: number[] = [];
  tint = new THREE.Color();
  face(c: number, a: P, b: P, d: P, e?: P) {
    const i = this.xyz.length / 3, col = this.tint.setHex(c);
    for (const p of e ? [a,b,d,e] : [a,b,d]) {
      this.xyz.push(...p);
      this.rgb.push(col.r,col.g,col.b);
    }
    this.idx.push(i,i+1,i+2);
    if (e) this.idx.push(i,i+2,i+3);
  }
  // 회전체. 바로 이웃한 층은 같은 모서리를 공유한다.
  turn(x: number, y: number, z: number, n: number, layers: [number,number,number][]) {
    for (let j=1; j<layers.length; j++) {
      const [h,r,c] = layers[j], [h0,r0] = layers[j-1];
      const at = (a: number, b: number, k: number): P => [x + b*sin(k), y + a, z + b*cos(k)];
      for (let i=0;i<n;i++) {
        const a=(i-.5)*tau/n, b=(i+.5)*tau/n;
        this.face(c, at(h0,r0,a),at(h0,r0,b),at(h,r,b),at(h,r,a));
      }
    }
  }
  // 네 모서리 사이에 능선을 솟게 한 보석. 방패 장식과 눈금에도 쓴다.
  cut(x:number,y:number,z:number,w:number,h:number,d:number,c:number,light:number) {
    const p: P = [x,y,z+d], u: P = [x,y+h,z], l: P = [x-w,y,z], a: P = [x,y-h,z], r: P = [x+w,y,z];
    this.face(light,p,u,l); this.face(c,p,l,a); this.face(c,p,a,r); this.face(light,p,r,u);
  }
  // 세로로 서는 금속 띠. 평평한 앞면의 양쪽에 다른 빛깔의 경사를 깎는다.
  wheel(r:number, width:number, z = 0, n = 64) {
    const p = (i:number, u:number, h:number): P => [sin(i*tau/n)*u,cos(i*tau/n)*u,z+h];
    for (let i=0; i<n; i++) {
      const strip = (u:number,v:number,h:number,k:number,c:number) =>
        this.face(c,p(i,u,h),p(i,v,k),p(i+1,v,k),p(i+1,u,h));
      strip(r-width, r, 0,width*.7, gold);
      strip(r,r+width,width*.7,0,pale);
      strip(r+width,r,0,-width*.7,brass);
      strip(r,r-width,-width*.7,0,gold);
    }
  }
  mesh(group:any, material:any) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3));
    geo.setIndex(this.idx);
    const m = new THREE.Mesh(geo,material);
    group.add(m);
    return m;
  }
}

function metal(pulse: { value:number }) {
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide, vertexColors:true, uniforms:{ pulse },
    vertexShader:`
      varying vec3 world, dye;
      void main(){
        dye=color;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world, dye;
      uniform float pulse;
      void main(){
        vec3 N=normalize(cross(dFdx(world),dFdy(world)));
        vec3 V=normalize(cameraPosition-world);
        vec3 L=normalize(vec3(-.65,.82,.48));
        float lit=max(0.,dot(N,L));
        float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
        float shine=pow(max(dot(normalize(L+V),N),0.),28.);
        float polished=smoothstep(.12,.6,max(dye.r,dye.b));
        vec3 col=dye*(.5+.18*N.y+.25*N.z+.65*lit+.72*pulse);
        col+=polished*(.9*shine+edge*.36)*(dye+.3);
        col+=vec3(.13,.24,.48)*max(-N.x,0.)*.09;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
}

// 따뜻한 등불과 수정에서 퍼지는 후광. 모든 점을 시점 방향의 사각형으로 펼친다.
function glows(group:any, points:[number,number,number,number,number][], pulse:{ value:number }) {
  const p:number[]=[], rgb:number[]=[], offsets:number[]=[], indices:number[]=[];
  const color = new THREE.Color();
  for (const [x,y,z,r,c] of points) {
    const i = p.length/3;
    color.setHex(c);
    for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      p.push(x,y,z); rgb.push(color.r,color.g,color.b); offsets.push(a,b,r);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('offset',new THREE.Float32BufferAttribute(offsets,3));
  g.setIndex(indices);
  group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{ pulse },
    vertexShader:`
      attribute vec3 offset;
      varying vec2 v;
      varying vec3 tint;
      void main(){
        v=offset.xy; tint=color;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.xy+=v*offset.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec3 tint;
      uniform float pulse;
      void main(){
        float d=length(v);
        float ray=exp(-68.*min(abs(v.x),abs(v.y)))*(1.-smoothstep(.04,.72,d));
        gl_FragColor=vec4(tint,(.64+pulse)*(pow(max(0.,1.-d),3.)+.26*ray));
      }`
  })));
}

function dais(group:any, mat:any, sky:boolean) {
  const f = new Form(), accent = sky ? pale : blue;
  f.turn(0,0,0,16,[[0,2.44,ink],[.15,2.44,ink],[.24,2.31,gold],[.28,2.02,steel],[.41,1.99,ink],
    [.46,1.96,accent],[.55,1.75,steel],[.59,1.62,pale],[.79,1.37,brass],[.96,1.29,ink],
    [1.06,1.53,gold],[1.14,1.53,brass],[1.16,1.4,pale],[1.16,0,lapis]]);
  for (let i=0;i<8;i++) {
    const a=i*tau/8;
    f.turn(1.72*sin(a),.29,1.72*cos(a),5,[[0,.21,ink],[.38,.17,brass],[.44,.2,pale],[.52,.16,gold],[.82,0,accent]]);
  }
  f.mesh(group,mat);
}

// 진홍·남색의 두 군기. 같은 천의 주름을 따라 가장자리의 금실과 가운데 문장을 놓는다.
function standard(f:Form, side:number) {
  const x=4.9*side, z=-3.2;
  f.turn(x,0,z,8,[[0,.56,ink],[.34,.51,steel],[.44,.45,gold],[.7,.16,brass],[8.78,.09,brass],[8.9,.22,gold],[9.36,0,pale]]);
  const edge=(i:number,y:number):P => [x+i,y,z+.17];
  f.face(gold,edge(-1.65,8.28),edge(1.65,8.28),edge(1.65,8.43),edge(-1.65,8.43));
  for (const s of both) f.cut(x+s*1.62,8.36,z+.22,.2,.31,.17,gold,pale);
  const at=(u:number,v:number):P => [x+1.35*u,8.32-v*(6.33-1.03*Math.abs(u))-.08*cos(4.7*u),z+.44+.11*sin(u*12+side*v)+.13*sin(v*6)];
  for (let j=0;j<10;j++) for (let i=0;i<24;i++) {
    const u=2*i/24-1, v=j/10, b=u+2/24, k=v+.1;
    f.face(i===0 || i===23 || j===9 ? gold : side<0 ? ruby : lapis, at(u,v),at(b,v),at(b,k),at(u,k));
  }
  for (const s of both) {
    const pt=(u:number,v:number):P => [x+u*s,v,z+.82];
    for (const y of [4.12,6.76]) f.face(gold,pt(0,y-.25),pt(.79,y+.27),pt(.79,y+.44),pt(0,y-.05));
    f.face(pale,pt(0,3.88),pt(.85,5.52),pt(.72,5.52),pt(0,4.24));
    f.face(gold,pt(0,6.54),pt(.85,5.52),pt(.72,5.52),pt(0,6.35));
  }
  f.cut(x,5.48,z+.8,.46,.74,.18,pale,white);
  f.cut(x,5.46,z+1,.2,.42,.05,side<0 ? ruby : lapis,gold);
}
function sword(f: Form, s:number) {
  // 양쪽 검의 능선에서 은빛이 갈린다.
  const pt=(x:number,y:number,z=0):P => [s*(.741*x+.671*y),4.9-.671*x+.741*y,-.4+z];
  const strip = (y:number,h:number,w:number,d:number,c:number,b:number) => {
    for (const k of both) f.face(k<0?c:b,pt(0,y,.13),pt(k*w,y),pt(k*d,h),pt(0,h,.13));
  };
  strip(-3.1,4.36,.33,.31,0x94c8fc,0xf6fcff);
  strip(4.36,5.67,.31,0,0xcae7ff,white);
  strip(-4.86,-3.1,.17,.17,ink,steel);
  for (let i=0;i<7;i++) strip(-4.7+i*.21,-4.64+i*.21,.21,.21,brass,gold);
  for (const k of both) {
    f.face(gold,pt(0,-3.28,.19),pt(.77*k,-3.25,.19),pt(1.16*k,-2.83,.2),pt(0,-2.97,.23));
    f.face(pale,pt(0,-2.97,.23),pt(1.16*k,-2.83,.2),pt(.95*k,-2.63,.21),pt(0,-2.83,.23));
  }
  for (const h of [-4.96,-3.06]) {
    const [x,y,z] = pt(0,h,.22);
    f.cut(x,y,z,.42,.5,.18,gold,pale); f.cut(x,y,z+.19,.23,.25,.09,lapis,blue);
  }
}

function shield(f: Form) {
  // 방패 테두리의 돌출된 띠를 안팎에 포갠다.
  const line = [[0,2.55],[.79,2.08],[1.72,1.85],[2.31,1.98],[2.11,.25],[1.72,-1.16],[1.01,-2],[0,-2.9]];
  for (const s of both) {
    const at=(i:number,w:number,z:number):P => [s*w*line[i][0],w*line[i][1],z-.1*w*line[i][0]];
    for (let i=0;i<line.length-1;i++) {
      const rim=(a:number,b:number,z:number,d:number,c:number)=>f.face(c,at(i,a,z),at(i+1,a,z),at(i+1,b,d),at(i,b,d));
      rim(1,1,-.23,.08,brass);
      rim(1,.966,.08,.22,pale);
      rim(.966,.873,.22,.3,gold);
      rim(.873,.835,.3,.21,brass);
      rim(.835,.74,.21,.19,ink);
      rim(.74,.702,.19,.22,pale);
      rim(.702,0,.22,.51,lapis);
      rim(1,0,-.23,-.26,steel);
    }
    for (const i of [1,2,4,5,6]) {
      const [x,y,z] = at(i,.912,.28);
      f.cut(x,y,z,.105,.14,.097,brass,white);
    }
    for (let i=0;i<4;i++) {
      // 날개 모양의 금박. 길이를 차례로 줄이면서 솟은 깃을 겹친다.
      const y=.12-i*.38, tip=1.62-i*.3;
      const a:P=[s*.28,y-.2,.59], b:P=[s*(1.84-i*.15),tip,.39], mid:P=[s*(1.08-i*.06),y+.24,.64];
      f.face(i%2?gold:pale,a,[s*1.01,y+.45,.47],b,mid);
      f.face(i%2?brass:gold,a,mid,b,[s*1.28,y+.03,.43]);
    }
    f.face(pale,[0,-2.39,.43],[s*.56,-.66,.57],[0,-.21,.66]);
    f.face(gold,[0,2.13,.42],[s*.53,1.1,.56],[0,.44,.66]);
  }
  f.cut(0,0,.64,1,1.45,.32,brass,pale);
  f.cut(0,0,.97,.81,1.25,.17,ink,gold);
  f.cut(0,0,1.14,.67,1.09,.37,0x1755ef,blue);
  f.cut(0,0,1.5,.33,.66,.1,0x76efff,white);
}
function champion(root:any, mat:any, pulse:{ value:number }): Tick {
  const arms=new Form(), plate=new Form(), fixtures=new Form();
  for (const s of both) {
    standard(fixtures,s);
    sword(arms,s);
    fixtures.turn(s*4.8,0,0,8,[[0,.65,ink],[.22,.6,brass],[.26,.54,pale],[.47,.3,ink],[1.65,.25,steel],
      [1.75,.43,gold],[1.85,.31,brass],[2.21,.72,ink],[2.34,.76,gold],[2.36,0,0xff673a]]);
  }
  fixtures.mesh(root,mat);
  arms.mesh(root,mat);
  shield(plate);
  const emblem=plate.mesh(root,mat);
  glows(emblem,[[0,0,1.67,2.46,0x338aff],[0,0,1.68,.89,0x8ae7ff]],pulse);
  const fire=new Form();
  for (const s of both) {
    const x=s*4.8;
    for (let j=0;j<7;j++) {
      const a=j*tau/7;
      fire.turn(x+.32*cos(a),0,.32*sin(a),5,[[0,.23,0],[.35,.19,0xff7527],[.88+.31*sin(2*a),0,0xffbe39]]);
    }
    fire.turn(x,0,0,6,[[0,.32,0],[.57,.32,0xffdf47],[1.56,0,white]]);
  }
  const candles=fire.mesh(root,mat);
  candles.position.y=2.33;
  glows(candles,both.map(s=>[s*4.8,.58,.53,2.54,0xff8935]),pulse);
  return (t,k) => {
    const v=Math.sin(t*1.4);
    emblem.position.y=4.92+.16*v+.42*k;
    emblem.rotation.y=.11*sin(t*.79);
    candles.scale.y=.97+.1*sin(t*7)+.12*sin(t*11.4)+k*.62;
  };
}

// 빛에 물든 공중 섬. 먼 곳은 잔가지 대신 나무 무리와 지붕 윤곽만 남긴다.
function islands(room:any,mat:any) {
  const rock = new Form();
  for (let i=0;i<12;i++) {
    const a=i*tau/12+.06*cos(i*3.4), d=55+(i*17)%63, x=d*sin(a), z=-d*cos(a);
    const y=i===0?-12:4+9*cos(i*1.8), w=3.9+2.2*(sin(i*1.7)+1);
    rock.turn(x,y,z,8,[[-w*1.3,.02,ink],[-w*.55,.66*w,0x625875],[-w*.22,.96*w,0x997787],[-.35,w,0xb6907f],[0,.93*w,0x80a085],[0,0,0xb8b173]]);
    for(let j=0;j<10;j++) {
      const t=j*2.4, xx=x+sin(t)*.71*w, zz=z+cos(t)*.71*w;
      const h=2.5+1.3*sin(i+j);
      rock.turn(xx,y,zz,5,[[0,.72,0],[h,0,j%3 ? 0x397986 : 0xd78b52]]);
      if(j%2) rock.turn(xx,y,zz,5,[[-w*(.8+.31*cos(j*3)),0,0],[-.5,1.06,0x796784]]);
    }
    if(i%3!==2) for(const s of [-1,0,1]) {
      const h=(s ? .48 : 1.02)*w, xx=x+s*.42*w;
      rock.turn(xx,y,z,8,[[0,w*.14,0],[h,w*.14,0xffdfbe],[h+.22,w*.2,brass],
        [h+.57*w,0,0x566087],[h+.68*w,.04,gold]]);
      if (!s) rock.turn(xx,y+h+.56*w,z,5,[[0,.21,0],[.48,.22,gold],[1.28,0,pale]]);
      rock.turn(xx,y+h-.78,z,8,[[0,w*.147,0],[.39,w*.147,lapis],[.42,w*.151,gold]]);
      for (const k of both) rock.cut(xx+k*w*.06,y+h*.56,z+w*.14,.12,.47,.05,ink,steel);
    }
  }
  rock.mesh(room,mat);
}

function heaven(root:any,mat:any,pulse:{value:number}):Tick {
  const frame=new Form(), gem=new Form(), orbits:any[]=[];
  frame.wheel(3.73,.13); frame.wheel(3.46,.04);
  for(let i=0;i<48;i++) {
    const a=i*tau/48;
    if(i%12===0) {
      const x=3.75*sin(a),y=3.75*cos(a);
      frame.cut(x,y,.05,.65,.65,.37,gold,pale);
      frame.cut(x,y,.42,.3,.3,.15,lapis,blue);
    } else {
      const at=(r:number,t:number):P=>[r*sin(t),r*cos(t),.04];
      frame.face(i%3?gold:pale,at(3.75,a-.02),at(3.75,a+.02),at(i%3?3.47:3.04,a));
    }
  }
  const compass=frame.mesh(root,mat);
  compass.position.y=5.37;
  for(let i=0;i<3;i++) {
    const wheel=new Form(), r=2.39+i*.74, s=.31+i*.078;
    wheel.wheel(r,.075);
    const c=[0xe45330,0x338be8,0x1da698][i];
    const bead=(x:number,radius:number,tint:number,y=0)=>wheel.turn(x,y,0,12,
      [[-radius,0,0],[-radius*.73,radius*.73,tint],[0,radius,tint],[radius*.73,radius*.73,tint],[radius,0,tint]]);
    bead(r,s,c); bead(-r,.18,pale);
    for (let j=0;j<5;j++) { const a=-.22-.08*j; bead(r*cos(a),.108-j*.011,pale,r*sin(a)); }
    if(i===2) wheel.turn(r,0,0,20,[[-.05,.74,0],[.035,.73,pale],[.04,.32,gold]]);
    const ring=wheel.mesh(root,mat);
    ring.position.y=5.37;
    orbits.push(ring);
  }
  for(let i=0;i<8;i++) {
    const a=i*tau/8, b=(i+1)*tau/8;
    const p=(a:number,r:number,h:number):P=>[r*sin(a),h,r*cos(a)];
    const l=p(a,1.11,-.02), r=p(b,1.11,-.02), k=p((a+b)/2,1.02,.59);
    const top:P=[0,2.35,0], bottom:P=[0,-2.11,0];
    gem.face(i%2?white:pale,top,k,p(a-tau/16,1.02,.59));
    gem.face(i%2?0xffd56f:white,l,k,p(a-tau/16,1.02,.59));
    gem.face(i%2?pale:0xf79832,l,r,k);
    gem.face(i%2?0xffcb57:0xfff7be,l,r,bottom);
  }
  const body=gem.mesh(root,mat);
  glows(compass,[[0,0,1.28,3.54,0xdd7528],[0,.22,1.41,2.13,0xc9a56d],
    [0,2.32,0,2.13,pale],[0,-2.13,0,2.04,gold]],pulse);
  const sparks = new Form();
  for(let i=0;i<76;i++) {
    const a=i*2.4,r=1.82+2.8*(i*.618%1),h=(i*8.21%7)-3.5, x=r*sin(a),z=r*cos(a);
    const w=.055+.094*(i*.434%1);
    sparks.cut(x,h,z,w*.29,w*1.5,.04,pale,white);
    sparks.cut(x,h,z,w,w*.21,.04,gold,pale);
  }
  const stars=sparks.mesh(root,mat);
  return (t,k)=>{
    body.position.y=5.37+.18*sin(t*1.28)+.36*k;
    body.rotation.y=t*.43-k*1.5;
    compass.rotation.y=sin(t*.34)*.26;
    stars.position.y=5.37+.34*cos(t*1.4);
    stars.rotation.y=.14*t;
    stars.scale.setScalar(1+k*.33);
    orbits.forEach((m,i)=>{
      m.rotation.set(1.37+.12*sin(t*.34+i),.28*sin(t*.12+i*2),[.72,-.64,.12][i]+.09*sin(t*.62+i),'ZYX');
      m.rotateZ((i===1?-1:1)*(.44-.081*i)*t+i*2.61-k);
    });
  };
}

function make(theme:number,room:any):Tick {
  const root = new THREE.Group(), pulse={value:0}, mat=metal(pulse), sky=theme===9;
  root.position.z=-7.5;
  room.add(root);
  dais(root,mat,sky);
  if (sky) islands(room,mat);
  const update = sky ? heaven(root,mat,pulse) : champion(root,mat,pulse);
  return (t,k)=>{
    pulse.value=k;
    update(t,k);
    const eye=camera.position, dx=player.pos.x-eye.x, dz=player.pos.z-eye.z;
    const l=dx*dx+dz*dz;
    const along=-(eye.x*dx+(eye.z+7.5)*dz)/Math.max(.001,l);
    const near=Math.hypot(eye.x+dx*Math.max(along,0),eye.z+7.5+dz*Math.max(along,0));
    root.visible=along>1 || near>(sky?3.38:2.41);
  };
}

export default { make };
