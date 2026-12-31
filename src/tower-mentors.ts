/* 직업별 스승. 고리의 홀과 같은 5 cm 눈금으로 옷, 얼굴, 지팡이를 만든다.
   발밑이 원점, 정면은 +z. 따로 움직이는 장식만 몸에서 떼어 그린다. */
const brass = 0xb87337, gold = 0xffc463, silver = 0xc2d6ee, white = 0xfff8df, night = 0x18172b;
const Tau = Math.PI * 2, diamond = Math.PI / 4;
const themes = [
  // 겉옷, 속옷, 안감, 금속, 마력, 머리, 피부
  [0x243664,0x132041,0x43639c,silver,0x5acbff,0xc6e6f4,0xa96549],
  [0x863b26,0x442536,0x216577,gold,0xffd465,0xc46633,0xf4b684],
  [0x118478,0x15395c,0xe8ffe8,gold,0x62ffcf,0xc9f9fa,0xe4a679],
  [0x372057,0x181328,0x7442a4,0xb2a1e5,0xd196ff,0x453164,0x0e0d20],
  [0xa12a38,0x471b31,0xffe9c0,gold,0xff8362,0x221e30,0xffc08d],
  [0xf8ebc5,0x115066,0x2b9782,gold,0x50e2e6,0x63413e,0xbf7650],
  [0x366bac,0x13376c,0xc2f3fb,silver,0x75edff,0xe5fdff,0xecbe9a],
  [0xc04622,0x411c32,0xffc67d,gold,0xff722a,0x361e31,0xc9815c]
];
const elements = [0xff6141,0x5abaff,0x89ffbd,0xffc145];
type Motion = (t: number, near: boolean) => void;

function make(theme: number) {
  const index = theme>=11 ? theme-5 : theme-3;
  const [coat,dark,lining,trim,glow,hair,skin] = themes[index];
  const root = new THREE.Group(), rig = new THREE.Group(), steps: Motion[] = [];
  rig.scale.setScalar(.05);
  root.add(rig);
  const cube = new THREE.BoxGeometry(), p = cube.attributes.position, n = cube.attributes.normal;
  const ink = new THREE.Color(), mat = new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const positions:number[] = [], colors:number[] = [], indices:number[] = [];
  function box(x:number,y:number,z:number,w:number,h:number,d:number, color:number, angle=0, tilt=0) {
    const base = positions.length/3, c = Math.cos(angle), s = Math.sin(angle);
    const cs = Math.cos(tilt), sn = Math.sin(tilt);
    ink.setHex(color);
    for (let i=0;i<p.count;i++) {
      const u = p.getX(i)*w, dy = p.getY(i)*h, dz = p.getZ(i)*d, v = dy*cs-dz*sn;
      positions.push(x + c*u-s*v,y + s*u+c*v,z + dy*sn+dz*cs);
      const nx = n.getX(i), ny = n.getY(i)*cs-n.getZ(i)*sn, nz = n.getY(i)*sn+n.getZ(i)*cs;
      const shade = (.76+.41*(s*nx+c*ny)-.16*(c*nx-s*ny)+.22*nz)*(1+.12*p.getY(i));
      const light = color===glow || elements.includes(color) ? 1.35+.28*shade : shade;
      colors.push(ink.r*light,ink.g*light,ink.b*light);
    }
    for (const i of cube.index.array) indices.push(base+i);
  }
  function mesh(x=0,y=0,z=0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices.slice());
    g.translate(-x,-y,-z);
    const m = new THREE.Mesh(g,mat);
    m.position.set(x,y,z);
    rig.add(m);
    positions.length = colors.length = indices.length = 0;
    return m;
  }
  function layer(x:number,y:number,z:number,w:number,h:number,d:number,c:number) {
    const cut = Math.max(1,Math.floor(d*.15));
    box(x,y,z,w,h,d-2*cut,c);
    for (const s of [-1,1]) box(x,y,z+s*(d-cut)/2,w-cut*2,h,cut,c);
  }
  function jewel(x:number,y:number,z:number,r:number,c=glow) {
    box(x,y,z,r*1.5,r*1.5,r*.7,trim,diamond);
    box(x,y,z+r*.29,r,r,r*.66,c,diamond);
    box(x-r*.17,y+r*.2,z+r*.65,r*.29,r*.29,.24,white,diamond);
  }
  function ring(x:number,y:number,z:number,r:number,width:number,depth:number,c:number, count=12,turn=0) {
    for (let i=0;i<count;i++) {
      const a=Tau*i/count+turn;
      box(x-r*Math.sin(a),y+r*Math.cos(a),z,2*r*Math.tan(Math.PI/count)+.16,width,depth,c,a);
    }
  }

  // 장화와 겹도포. 중력의 갑옷, 시간의 조끼, 공간의 긴 띠, 그림자 망토, 언령의 깃, 원소의 옷자락.
  const width = [21,16,19,17,19,22,20,17][index];
  for (const s of [-1,1]) {
    box(s*3.1,3,1,5,6,8,0x4e3040);
    box(s*3.1,.55,1,5.2,1.1,8.2,night);
    box(s*3.1,3,5.1,4.8,.9,.5,trim);
  }
  for (let i=0;i<4;i++) {
    const y=6.5+i*4, w=width+(13-width)*i/3, z=7-.65*i;
    layer(0,y,0,w,4,z*2,coat);
    box(0,y,z,5,4,1,lining);
    for (const s of [-1,1]) box(3*s,y,z,1,4,1.2,trim);
    if (theme===3) {
      for (const s of [-1,1]) box(s*5.4,y,z-1.4,3.4,3.7,2.6,dark,-.09*s);
      box(0,y,z+.55,3,.7,.45,glow);
    } else if (theme===8) {
      jewel(0,y,z+.5,1.45,elements[i]);
    } else box(0,y,z+.5,i%2 ? 1.1:1.8,i%2 ? 1.1:1.8,.7,i%2 ? trim : glow,diamond);
  }
  layer(0,4.5,0,width+.35,1.25,14.4,dark);
  layer(0,5.42,0,width+.4,.6,14.5,trim);
  box(0,25.5,0,13,11,10,dark);
  box(0,26,5,6,8,1,lining);
  for (const s of [-1,1]) {
    box(s*3.1,27,5.4,2,9,1,coat,-s*.41);
    box(s*3.9,26.6,5.64,.78,9,1,trim,-s*.41);
    box(s*8.1,26,0,6.8,10,8,coat,s*.32);
    box(s*10.6,22,2.8,6,9,8,coat);
    box(s*10.6,22,6.8,6,9,1,dark);
    box(s*10.6,22,7.24,5,7,1,lining);
    box(s*10.6,18,3.5,6.3,1,8,trim);
    box(s*11.8,24,8.5,4.5,3.5,4,theme===6?dark:skin);
    box(s*11.8,23,7.25,4.7,2,1.5,trim);
    box(s*7.8,30.4,0,8.3,3,10.6,trim,-s*.27);
    box(s*7.8,31.7,0,8.6,2.5,11,theme===3?lining:coat,-s*.27);
    jewel(s*7.25,30.6,5.7,1.6);
    // 망토 양옆의 수놓은 띠와 등 문장
    const trail = theme===6 ? 3*s : 0;
    box(s*4.6,18+trail*.5,-6.6,5.2,23-trail,2.5,dark);
    box(s*6.7,18+trail*.5,-7.9,.9,23-trail,.7,trim);
    box(s*4.7,7+trail,-7.9,4.2,.96,.7,lining);
  }
  box(0,19,-6.5,5,21,2.7,dark);
  ring(0,21,-8,4,.74,.8,trim,theme===5?4:8,diamond);
  box(0,21,-8.6,2.4,2.4,1,glow,diamond);
  box(0,21.3,0,13.6,3,11,night);
  box(0,21.3,0,14,1.3,11.5,trim);
  jewel(0,21.3,6,2.46);
  layer(0,31,0,14,3,11.3,dark);
  if (theme===3) {
    for (const s of [-1,1]) {
      for(let i=0;i<3;i++) box(s*(10+i),30-i*2.6,.4,6,2.4,11-i,silver,-s*.32);
      box(s*11.6,32.4,0,2.6,7,4,lining,-s*.38);
      box(s*12.64,35,0,1.4,2.6,2,glow,-s*.38);
    }
  } else if (theme===4) {
    box(3.7,20,6.4,1,5,.85,gold,-.32);
    ring(4.6,17.4,6.4,1.78,.68,1,gold,8);
    box(4.6,17.4,6.5,2.65,2.65,1,white);
    box(4.6,18,7.1,.38,1.5,.4,dark,-.6);
    for (const s of [-1,1]) box(s*1.4,29.6,6.5,2.51,2.51,1.7,glow,s*.3);
    box(0,29.6,7.2,1.52,1.7,1,brass);
  } else if (theme===5 || theme===7) {
    box(-1.7,26,6.6,3.5,10,1,lining,.72);
    box(1.9,26,7,3.6,10,1,lining,-.75);
    for (const s of [-1,1]) {
      const x=s*5.4;
      box(x,14,6.6,1.9,17,1,theme===5?trim:dark,.1*s);
      box(x+s*.73,7,6.6,2,1.6,1,glow,.1*s);
    }
  } else if (theme===6) {
    for (let i=-3;i<=3;i++) {
      const x=i*2.6;
      box(x,7+Math.abs(i%2)*2,-7,2.7,9,2,dark,-i*.085);
      box(x+i*.37,2.8+Math.abs(i%2)*2,-7,2.2,2.2,2,lining,diamond);
    }
    layer(0,32,1,17,4,14,lining);
    box(0,30,7.5,15,3,2,coat,.18);
  } else if (theme===11) {
    // 흰 털깃의 긴 도포. 어깨의 고드름 술은 길이가 다르다.
    layer(0,31,0,19,4,14,white);
    for (const s of [-1,1]) {
      box(s*4.4,29,7,8,3,2,hair,s*.54);
      for (let j=0;j<3;j++) box(s*(7+j*2),28-j,6.5,1.3,4+j*1.6,1.1,j===1?trim:glow);
    }
    jewel(0,27.5,7.6,2.1);
  } else if (theme===12) {
    for (let j=0;j<4;j++) {
      box(-5+j*3,29-j*2.35,6.6,4.6,3.2,2.3,brass,-.69);
      jewel(-5+j*3,29-j*2.35,8.1,1.5);
    }
    box(-5,12,7,3.3,14,1.5,coat,-.31);
    box(-6.8,6,7.4,3.4,1,1.5,gold,-.31);
  } else {
    for (const s of [-1,1]) for (let i=0;i<3;i++) {
      const c = [0x19968c,0x5ed9a9,0xb3fcc0][i];
      box(s*(10.7-i),30+i,5.5,3.5,6.2,2,c,-s*.85);
    }
    jewel(0,29.8,7,3.1);
  }
  const body = mesh();

  // 눈, 눈썹과 볼. 그림자술사는 복면 위로 빛나는 눈만 보인다.
  layer(0,37.7,-1,14,12,12,hair);
  box(0,37,2,11.2,10.6,9,skin);
  for (const s of [-1,1]) {
    box(s*5.9,36.8,2,1.8,3.55,3.5,skin);
    box(s*2.49,37.3,6.7,2.04,2.74,.85,theme===6 ? glow:night,-s*.07);
    box(s*2.49-.26,37.89,7.2,.71,.78,.3,white);
    box(s*2.49,39.65,6.94,3.52,1.06,1,theme===6?lining:hair,s*(theme===3?.24:.08));
    if(theme!==6) box(s*4,35.7,6.6,1.8,.81,.71,theme===3||theme===8 ? 0xb4543b:0xe68866);
  }
  if (theme!==6) box(0,34.5,6.75,1.85,.55,.61,0x783339);
  if (theme===3) {
    // 은백색의 갈기와 갈라진 턱수염, 이마의 궤도석.
    for(let i=-3;i<=3;i++) {
      box(i*2,44-Math.abs(i)*.52,-.4,2.62,7.2,11,i%2 ? hair : white,-i*.14);
      box(i*1.5,32.5,5.3,1.6,5.5-Math.abs(i)*.85,4,i%2 ? hair:silver);
    }
    for(const s of [-1,1]) {
      box(s*5.85,38,4,2,9,4,hair);
      box(s*2,34.55,7.74,4.2,1.41,1.5,white,-s*.22);
    }
    box(0,41.7,0,15,1.8,13,dark);
    jewel(0,42.1,6.85,2.4);
  } else if (theme===4) {
    for (const s of [-1,1]) {
      box(s*5.9,38,3,2,7,6,hair);
      box(s*2.4,34.6,7.4,5.41,1.95,2,hair,-s*.31);
      box(s*5,34.72,7.4,1.6,2.6,2,hair,-s*.44);
    }
    ring(-2.66,37.6,7.7,2.46,.62,.62,gold,10);
    box(-5.17,34.64,7.3,.45,6,.54,gold);
    layer(0,42,0,21,1.5,18,dark);
    layer(0,46,0,14,8,13,dark);
    layer(0,50,0,16,1,15,brass);
    layer(0,44.5,0,14.6,2.5,13.5,lining);
    ring(0,45.7,7,2.53,.97,1.3,gold,8);
    jewel(0,45.7,7.7,1.3);
    for (const s of [-1,1]) box(s*5.4,44,6.4,3.12,1.24,1,trim,-s*.27);
  } else if (theme===5) {
    // 층층이 내려오는 비취색 머리 장식과 기하학적인 관.
    for(const s of [-1,1]) {
      box(s*6.55,35.4,3.8,2.5,15,4.2,hair);
      box(s*6.5,30.3,4.9,2.6,1.6,3.4,trim);
      box(s*6.5,27.6,4.8,1.8,3.9,2.3,glow);
      box(s*5.5,44,0,3.2,10,3.2,trim,-s*.44);
      jewel(s*7.3,47.8,2,1.8);
      box(s*3,41,5.85,6,3.5,2.5,white,s*.26);
    }
    layer(0,45,-3,9,6,8,lining);
    box(0,43.7,3,14,1.7,8,dark);
    ring(0,45,6.6,2.9,.88,1.4,trim,4,diamond);
    jewel(0,45,7.2,1.62);
  } else if (theme===6) {
    layer(0,40,-.4,18,10,15,coat);
    box(0,37.5,7,11.5,7,1.1,skin);
    for (const s of [-1,1]) {
      box(s*6.6,37.5,5.41,3,11.5,6,dark,s*.09);
      box(s*5.5,41.8,7,6.75,1.62,3,lining,-s*.43);
      box(s*2.5,37.6,7.72,3.2,1.39,1,glow,s*.23);
      box(s*2.4,37.6,8.34,1,2,.46,white,s*.23);
      box(s*3,34.2,7.8,6.5,3.8,2,coat,s*.24);
      box(s*7.2,45.7,-.8,3.82,7.8,5,dark,-s*.45);
      box(s*9,49.4,-.8,2.2,2.3,3.55,lining,-s*.45);
    }
    layer(0,45.5,-1,14,3,14,coat);
    layer(0,47.6,-2,9,2,10,dark);
    jewel(0,43,7.4,1.76);
  } else if (theme===7) {
    // 붉은 매듭과 술을 단 갓.
    layer(0,42,0,27,1,23,night);
    layer(0,42.7,0,25,.5,22,dark);
    layer(0,46.3,0,12,7,12,night);
    layer(0,44,0,13,1.75,13,coat);
    jewel(0,44,6.4,1.68);
    for(const s of [-1,1]) {
      box(s*5.53,38.6,4,2,7.5,4,hair);
      box(s*7.66,37.8,5,.54,8,.5,trim);
      for (let k=0;k<3;k++) box(s*7.66,36-k*1.5,5,.94,1,.95,k===1?glow:coat);
      box(s*7.66,30.7,5,1.26,4,1.28,coat);
    }
    box(-2,40.9,6.38,7,1.35,1.62,hair,.21);
  } else if (theme===11) {
    // 서리관과 귀밑에서 어깨로 내려오는 두 가닥의 은발
    layer(0,43,0,15,3,13,hair);
    for (const s of [-1,1]) {
      box(s*6,37.5,3.7,3.1,12,5,hair,-s*.09);
      box(s*7.2,32.2,5.5,2.45,4,2.5,lining,s*.14);
      box(s*3.6,41.9,6.4,6,2,2,hair,s*.28);
    }
    box(0,42,6.5,15,1.5,1.6,dark);
    for (let j=-2;j<=2;j++) {
      box(j*3.1,45.8-Math.abs(j),5.5,2,8-1.2*Math.abs(j),2.5,trim,-.25*j);
      jewel(j*3.85,49.6-Math.abs(j)*1.62,5.6,1.6);
    }
    jewel(0,42,7.7,2.45);
  } else if (theme===12) {
    // 불꽃 모양의 상투를 장식한 황동 비녀
    layer(0,43,0,15,5,13,hair);
    layer(0,41.7,.2,16,2.2,14,coat);
    layer(0,46,-1,7,3,8,gold);
    for (let j=-2;j<=2;j++) box(j*2,48-Math.abs(j),-1,2.35,8-Math.abs(j),6,hair,-j*.16);
    for (const s of [-1,1]) {
      box(s*6.25,39,4.6,2.1,6.6,3.6,hair,-s*.19);
      ring(s*6.6,34.8,4,1.38,.61,.78,gold,8);
    }
    box(0,46.6,1,22,1.2,1.4,brass,.16);
    jewel(10,48.2,1,2.5);
    jewel(0,41.7,7.4,1.9);
  } else {
    for(const s of [-1,1]) {
      for(let i=0;i<6;i++) box(s*(6+1*(i%2)),40-i*2,4,3.6,3.6,3.7,hair,s*(i%2?.28:-.28));
      jewel(s*6.6,31,6,1.85);
      box(s*6.6,45.4,.8,2.04,9.8,2.42,brass,-s*.31);
      box(s*9.4,47.2,.8,1.7,6.45,2,trim,-s*.83);
      for(let i=0;i<3;i++) box(s*(3+i*2.61),42.6+i,5.8,2.59,5,2.22,
        [0x269b7d,0x62d7a7,0xb4f9a8][i],-s*.68);
      box(s*8,50.05,.76,1.51,2.48,1.68,glow);
    }
    layer(0,43,0,12,4,11,hair);
    jewel(0,42.2,6.99,2.53);
  }
  const head = mesh(0,32,0);

  // 오른손의 지팡이. 왼손 위에서는 직업 마법의 작은 모형이 움직인다.
  const x=-14.8, z=8.6;
  box(x,19.7,z,1.8,39.1,1.8,theme===7 ? coat:dark);
  for (const y of [1.4,18,26.9,36.3,38]) box(x,y,z,2.22,1.32,2.22,trim);
  box(x+.95,24.3,z,2.45,3,3.56,theme===6?dark:skin);
  box(x+.05,24.2,z+1.19,1.7,2.6,1.04,theme===6?lining:skin);
  if (theme===3) {
    ring(x,43,z,5.5,1.12,1.55,trim,10);
    box(x,43,z,5.3,5.3,5.3,night,diamond);
    ring(x,43,z+1.9,3.8,.58,.72,glow,8);
    for(const s of [-1,1]) jewel(x+s*5.36,43,z+.4,1.88);
  } else if (theme===4) {
    layer(x,42,z,9,9,3,lining);
    ring(x,42,z,5.28,1.53,3.6,brass,12);
    for (let i=0;i<12;i++) {
      const a=Tau*i/12;
      box(x-5.84*Math.sin(a),42+5.84*Math.cos(a),z,1.52,1.74,2.16,gold,a);
      box(x-3.81*Math.sin(a),42+3.81*Math.cos(a),z+1.65,.54,1.18,1.1,white,a);
    }
    ring(x,42,z+2,4.72,.73,.88,gold);
    // 왼손의 모래시계
    for (const s of [-1,1]) {
      box(12,28+2.4*s,9,6,1,4,trim);
      box(12+s*2.5,28,9,1,4.5,2,brass);
      box(12,28+1.46*s,9,2.6,1.12,2.2,glow);
    }
    box(12,28,9,1.15,2.14,1.15,white);
  } else if(theme===5) {
    ring(x,43,z,4.27,.93,1.81,trim,4,diamond);
    ring(x,43,z,3.4,.53,1.9,glow,4,diamond);
    for (const s of [-1,1]) jewel(x+s*5.86,43,z,1.73);
  } else if (theme===6) {
    for(let i=0;i<9;i++) {
      const a = Tau*(i-1)/12, w=1+Math.sin(i*Math.PI/8)*2.56;
      box(x-4.5*Math.sin(a),43+4.5*Math.cos(a),z,2.63,w,2.62,trim,a);
      box(x-3.7*Math.sin(a),43+3.7*Math.cos(a),z+1.38,2.05,.71,.6,glow,a);
    }
    jewel(x+.8,43,z,2.15);
  } else if (theme===7) {
    box(x,40,z,3.54,5.21,3.54,night);
    box(x,42.2,z,4.18,1.41,4.1,trim);
    for(let i=0;i<4;i++) box(x+i*i*.2,44.35+i*1.86,z,5-i*1.08,2.2,5-i*1.04,
      i<2 ? white : i===2?glow:coat,-i*.12);
    for(const s of [-1,1]) {
      box(12+s*3.13,26.55,9,6.46,.84,7,coat,s*.26);
      box(12+s*3.13,27.54,9,6.04,1.16,6.5,white,s*.26);
      for(let i=0;i<3;i++) box(12+s*3.13,28.22,7.5+1.4*i,3.28,.13,.33,dark,s*.26);
    }
    box(12,26.7,12.55,1.31,3.1,.52,trim);
  } else if (theme===11) {
    ring(x,43,z,4.6,.65,1.5,trim,6);
    for (let i=0;i<3;i++) box(x,43,z,1,13,1.35,glow,i*Tau/6);
    jewel(x,43,z+1,2.23);
  } else if (theme===12) {
    layer(x,39,z,8,2,6,brass);
    for (const s of [-1,1]) box(x+s*3.7,40.3,z,2,5,5,gold,-s*.46);
    box(x,43,z,4.7,4.7,4.4,glow,diamond);
    box(x+1,45,z,2.6,5.5,2.7,gold,-.33);
    box(x-.41,43.2,z+2,2.4,2.4,1.2,white,diamond);
  } else {
    for (const s of [-1,1]) for(let i=0;i<3;i++) {
      box(x+s*(2.25+i*1.15),38.5+i*2.64,z,2.2,6.22,2.5,[dark,lining,glow][i],-s*(.81-.15*i));
      jewel(x+s*(3.84+i*1.4),39.66+i*2.61,z+.52,1.51,elements[(s===1?0:2)+i%2]);
    }
    jewel(x,44,z,3.04);
    box(x,48.96,z,1.94,1.94,2.1,glow,diamond);
  }
  mesh();

  if (theme===3) {
    // 기울어진 궤도와 떠오른 돌
    ring(x,43,z,6.95,.62,.6,glow,14);
    box(x+6.96,43,z,1.91,1.91,1.88,white,diamond);
    const orbit=mesh(x,43,z);
    steps.push(t=>orbit.rotation.set(1.24,.22,t*1.3,'XYZ'));
    for(let i=0;i<4;i++){
      const r=i ? 1.55:3.82;
      box(0,0,0,r,r,r,dark);
      box(0,0,0,r*1.03,.42,r*1.03,glow);
      const rock=mesh();
      steps.push((t,near)=>{
        const a=t*1.5+i*Tau/3, rad=i ? 4:0;
        rock.position.set(12+Math.cos(a)*rad,31+Math.sin(a)*rad*.62+(near?2:0),9+Math.sin(a)*rad);
        rock.rotation.set(a,.61,a*.6);
      });
    }
  } else if(theme===4) {
    box(x,43.52,z+2.4,.71,3.45,.66,glow);
    box(x+1.1,42,z+2.51,2.54,.8,.82,white);
    jewel(x,42,z+2.75,1.23);
    const hand = mesh(x,42,z);
    steps.push(t=>hand.rotation.z=-Math.floor(t*2)*Tau/12);
  } else if(theme===5) {
    for(const a of [x,12]){
      for(const i of [-1,1]) for(const j of [-1,1]) for(const k of [-1,1]){
        box(i*1.35,j*1.35,k*1.35,2.25,2.25,2.25,i*j*k===1 ? coat:lining);
      }
      box(0,0,0,4.7,4.7,4.7,glow);
      const cubelet = mesh();
      cubelet.scale.setScalar(a===x?.62:1);
      steps.push((t,near)=>{
        cubelet.rotation.set(.63,t*.95,.46+t*.44);
        cubelet.position.set(a,a===x ? 43:31+Math.sin(t*2)+(near?1:0),z);
      });
    }
  } else if(theme===6) {
    // 그림자 정원의 작은 사역마
    for(const s of [-1,1]){
      box(s*1.46,1.98,0,1.57,3.66,2,dark,-s*.34);
      box(s*3.5,.82,0,3.32,2.47,1.38,lining,s*.39);
      box(s*5.19,1.83,0,1.68,2.33,1.41,glow,s*.39);
      box(s,0,1.91,.86,.7,.6,glow);
    }
    box(0,0,0,3.54,3.42,3.43,dark,diamond);
    const familiar = mesh();
    steps.push((t,near)=>{
      familiar.position.set(12,31+Math.sin(t*2.72)+(near?2:0),9);
      familiar.rotation.z=Math.sin(2*t)*.16;
      familiar.scale.y=.92+.21*Math.cos(t*6);
    });
  } else if(theme===7) {
    // 책에서 피어오르는 봉인 문양과 불꽃
    ring(0,0,0,2.8,.6,.65,glow,4);
    box(0,0,0,2.45,2.45,.82,gold,diamond);
    for(const s of [-1,1]) box(s*4.42,1,0,.61,2.45,.61,glow);
    const mark = mesh();
    steps.push((t,near)=>{
      mark.position.set(12,33+Math.sin(2.2*t)+(near?2:0),9);
      mark.rotation.y=.48*Math.sin(t*1.42);
    });
  } else if (theme===11) {
    for (let i=0;i<3;i++) box(0,0,0,.72,8,.85,glow,i*Tau/6);
    jewel(0,0,.18,1.9,white);
    const flake=mesh();
    steps.push((t,near)=>{
      flake.position.set(12,31+Math.cos(t*1.7)+(near?2:0),9);
      flake.rotation.z=-.51*t;
    });
  } else if (theme===12) {
    for (let i=0;i<3;i++) {
      box(0,0,0,2.2,3.7,2.2,i===1?gold:glow,diamond/2);
      const ember=mesh();
      steps.push((t,near)=>{
        const a=t*2.7+i*Tau/3;
        ember.position.set(12+Math.cos(a)*1.8,30+Math.sin(a)+(near?2:0),9+Math.sin(a)*1.8);
        ember.scale.y=1+.5*Math.sin(a*2);
      });
    }
  } else {
    for(let i=0;i<4;i++){
      box(0,0,0,2.45,2.45,2.5,elements[i],diamond);
      box(-.4,.51,1.32,.82,.82,.43,white,diamond);
      const mote=mesh();
      steps.push((t,near)=>{
        const a=t*1.09+i*Tau/4;
        mote.position.set(12+3.73*Math.cos(a),31+2.7*Math.sin(a)+(near?1.5:0),9+1.7*Math.sin(a));
        mote.rotation.y=a;
      });
    }
  }
  root.name = 'tower-mentor';
  root.userData.step = (t:number,near:boolean) => {
    const rise = .28*Math.sin(t*2.17+theme);
    body.scale.y = 1+rise/32;
    head.position.y = 32+rise;
    head.rotation.x = near ? .13+.055*Math.sin(t*2.42) : .028*Math.cos(t*1.46);
    head.rotation.y = .087*Math.sin(t*.95);
    for(const step of steps) step(t,near);
  };
  root.userData.step(0,false);
  cube.dispose();
  return root;
}

export default {make};
