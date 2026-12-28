/* 중력·시간·공간의 방 전시물. 각자 움직이는 부분끼리만 나눠서 그린다.
   방 한가운데가 원점이고, 정면은 남쪽(+z)이다. */
const TAU = Math.PI * 2, HALF = Math.PI / 2;
const stone = 0x293854, blue = 0x23a6fb, mint = 0x15ef99, gold = 0xffbb50;
const brass = 0xb97a40, copper = 0x764026, ink = 0x101831, ivory = 0xffedbb;
type Animate = (time: number, pulse: number) => void;
type Point = [number, number, number];

// 한 덩어리에 든 돌·금속·빛의 꼭짓점과 색. 빛나는 조각의 세기는 넷째 성분에 둔다.
class Parts {
  xyz: number[] = [];
  tint: number[] = [];
  indices: number[] = [];
  color = new THREE.Color();
  quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 0) {
    const n = this.xyz.length / 3, rgb = this.color.setHex(color);
    this.xyz.push(...a,...b,...c,...d);
    for (let i=0; i<4; i++) this.tint.push(rgb.r,rgb.g,rgb.b,light);
    this.indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  // 각도를 받는 상자. 시계의 톱니와 시곗바늘은 z축 둘레로 돈다.
  box(x: number,y: number,z: number, w: number,h: number,d: number, color: number,
      angle = 0, light = 0, tilt = 0) {
    const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    const p = (a: number,b: number,c: number): Point => {
      const u = a*w/2, v = (b*h*ct-c*d*st)/2;
      return [x+u*ca-v*sa,y+u*sa+v*ca,z+(b*h*st+c*d*ct)/2];
    };
    const front = [p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1)];
    const back = [p(-1,-1,-1),p(1,-1,-1),p(1,1,-1),p(-1,1,-1)];
    for (const face of [front,back]) this.quad(face[0],face[1],face[2],face[3],color,light);
    for (let i=0;i<4;i++) {
      const j = (i+1)%4;
      this.quad(front[i],front[j],back[j],back[i],color,light);
    }
  }
  // 단면을 돌려 만든다. 눕히면 받침대, 모래시계가 되고 세우면 시계와 차원문이 된다.
  lathe(profile: number[][], color: number, sides = 48, light = 0, upright = false) {
    const column = (i: number) => {
      const a = i * TAU / sides, sn = Math.sin(a), cs = Math.cos(a);
      return profile.map(([r,d]): Point => upright ? [r*sn,r*cs,d] : [r*sn,d,r*cs]);
    };
    let prev = column(0);
    for (let i=1;i<=sides;i++) {
      const next = column(i);
      for (let j=1;j<profile.length;j++) this.quad(prev[j-1],prev[j],next[j],next[j-1],color,light);
      prev = next;
    }
  }
  ring(r: number, w: number, z: number, d: number, color: number, sides = 48, light = 0) {
    this.lathe([[r-w,z],[r,z],[r,z+d],[r-w,z+d],[r-w,z]],color,sides,light,true);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('aTint',new THREE.Float32BufferAttribute(this.tint,4));
    g.setIndex(this.indices);
    return g;
  }
}

const vertex = `
  attribute vec4 aTint;
  varying vec4 vTint;
  varying vec3 vWorld, vLocal;
  void main() {
    vTint = aTint;
    vLocal = position;
    vWorld = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }`;
const metal = `
  vec3 normal = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 eye = normalize(cameraPosition-vWorld);
  vec3 sun = normalize(vec3(-.65,.85,.68));
  vec3 sheen = reflect(-eye,normal);
  float light = .42 + .76*max(0.,dot(normal,sun)) + .12*normal.y;
  float rim = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
  float glint = pow(max(0.,dot(sheen,sun)),12.) + .2*pow(abs(sheen.y),8.);
  vec3 c = vTint.rgb * (light + glint + vTint.a*(.9+1.3*uPulse));
  c += (.14*rim+.25*glint)*vec3(.64,.81,1.);
  gl_FragColor = vec4(c,1.);`;

function gallery(room: any) {
  const root = new THREE.Group(), uTime = {value:0}, uPulse = {value:0};
  root.position.z = -7.5;
  room.add(root);
  function mesh(g: any, shader: string, x: number,y: number,z: number, glow = false) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: vertex, uniforms:{uTime,uPulse}, side:THREE.DoubleSide,
      transparent:glow, depthWrite:!glow, blending:glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      fragmentShader:`
        varying vec4 vTint;
        varying vec3 vWorld, vLocal;
        uniform float uTime, uPulse;
        void main() {
          if (distance(cameraPosition, vWorld) < .65) discard;
          ${shader}
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    mat.forceSinglePass = true;
    const m = new THREE.Mesh(g,mat);
    m.position.set(x,y,z);
    root.add(m);
    return m;
  }
  const solid = (b: Parts,x=0,y=0,z=0) => mesh(b.geometry(),metal,x,y,z);
  return {root,uTime,uPulse,mesh,solid};
}
type Gallery = ReturnType<typeof gallery>;

function base(g: Gallery, accent: number) {
  const b = new Parts();
  b.lathe([[2.43,0],[2.43,.17],[2.32,.26],[2.06,.26],[1.96,.44],[0,.44]],stone,24);
  b.lathe([[2.45,.11],[2.45,.17],[2.33,.27],[2.24,.27]],brass,24);
  b.lathe([[2.01,.41],[1.96,.46],[1.81,.46]],accent,24,1.1);
  b.lathe([[1.54,.45],[1.49,.45]],gold,24,.25);
  for (let i=0;i<12;i++) {
    const a = i * TAU/12;
    b.box(2.41*Math.sin(a),.18,2.41*Math.cos(a),.16,.16,.16,accent,Math.PI/4,.7);
  }
  g.solid(b);
}

// 가장자리가 빛나는 검은 구와 그 앞뒤를 가로지르는 기울어진 원반.
const horizon = `
  vec3 n = normalize(vLocal), v = normalize(cameraPosition-vWorld);
  float edge = pow(max(0.,1.-abs(dot(n,v))),2.);
  vec3 c = vec3(.001,.001,.006) + vec3(.04,.19,.58)*edge;
  c += vec3(.20,.84,1.65)*smoothstep(.48,.86,edge)*(1.+uPulse);
  gl_FragColor=vec4(c,1.);`;
const disk = `
  vec2 p = vLocal.xy;
  float r = length(p), a = atan(p.y,p.x);
  float phase = a - uTime*(2.8/max(1.,r)) - 1.7*uPulse;
  float spiral = 11.*r + 1.8*sin(phase*3.+r) + sin(phase*8.+r*2.);
  float stream = .42 + .18*sin(spiral) + .18*sin(3.8*spiral + 3.*phase) + .19*sin(6.*spiral);
  float rings = exp(-10.*abs(r-1.85)) + .32*exp(-24.*abs(r-3.25)) + .19*exp(-32.*abs(r-4.38));
  float hot = (stream+.13)*exp(-.95*abs(r-1.92))*(1.+.35*cos(a));
  vec3 c = mix(vec3(.11,.32,1.25), vec3(.31,.91,1.33), (1.-smoothstep(1.9,3.5,r)));
  c += vec3(.8,.67,.36)*rings;
  gl_FragColor = vec4(c, min(1.,(hot + rings)*(1.15+uPulse))*(1.-smoothstep(4.4,5.,r)));`;
const corona = `
  vec2 p = vLocal.xy;
  float r = length(p), a = atan(p.y,p.x);
  float d = r-1.76;
  float arc = exp(-4.*abs(d)) + .47*exp(-15.*abs(d-.17)) + .19*exp(-31.*abs(d-.26));
  float w = .74 + .21*sin(a*3.+uTime) + .08*sin(6.*a+uTime*1.4);
  vec3 c = vec3(.14,.58,1.6) + vec3(.58,.62,.56)*exp(-10.*abs(d));
  gl_FragColor = vec4(c,(arc*w + .12*exp(-abs(d)))*(1.+uPulse));`;
const waves = `
  float r = length(vLocal.xz), k = fract(.71*r-uTime*.42+uPulse);
  float wave = exp(-40.*abs(k-.46)) + .26*exp(-12.*abs(k-.58));
  gl_FragColor = vec4(.17,.77,1.,wave*(1.-smoothstep(1.2,4.8,r))*(.62+uPulse));`;

function gravity(g: Gallery): Animate {
  const center = 4.76;
  const hole = g.mesh(new THREE.SphereGeometry(1.75,48,32),horizon,0,center,0);
  const gas = g.mesh(new THREE.RingGeometry(1.65,5,80),disk,0,center,0,true);
  const light = g.mesh(new THREE.PlaneGeometry(9,9),corona,0,center,0,true);
  const wave = g.mesh(new THREE.CircleGeometry(4.8,64).rotateX(-HALF),waves,0,.52,0,true);
  // 돌 파편은 두 궤도에서 서로 다른 속도로 돈다.
  const streams = [0,1].map(track => {
    const b = new Parts(), n = track ? 21 : 35;
    for (let i=0;i<n;i++) {
      const a = i*TAU/n, r = 3.08+1.22*(.618*i%1);
      const x = Math.sin(a)*r,y = Math.cos(a)*r,z = .56*Math.cos(i*5.);
      const w = i%6 === 0 ? .63 : .09+.2*(i*.37%1);
      b.box(x,y,z,w,w*.84,w*.92,i%3 ? stone : ink,a,0,a*2.7);
      if (i%6 === 0) b.box(x,y,z,w*1.03,.076,w*.94,blue,a,1.5,a*2.7);
      else b.box(x*.81,y*.81,z,.065,.06,.07,blue,a,.85);
    }
    return g.solid(b,0,center);
  });
  return (t,pulse) => {
    const y = center+.13*Math.sin(t)+.32*pulse;
    hole.position.y = light.position.y = gas.position.y = y;
    light.quaternion.copy(camera.quaternion);
    gas.rotation.set(1.28+.05*Math.cos(t*.48),0,.35+Math.PI*pulse,'ZXY');
    streams.forEach((s,i) => {
      s.position.y = y;
      s.rotation.set(i ? .72:1.1,0,(i?-.18:.27)*t + (i?-1:1)*pulse,'ZXY');
      s.rotateOnWorldAxis(up, i?-.36:.26);
      s.scale.setScalar(1-.12*pulse);
    });
    wave.position.y = .52 + 2.8*Math.sin(pulse*Math.PI);
    hole.scale.setScalar(1+.07*pulse);
  };
}
const up = new THREE.Vector3(0,1,0);

// 테두리, 살, 톱니를 한 몸으로 묶는다.
function gear(g: Gallery, x: number,y: number,z: number, n: number) {
  const b = new Parts(), r = n*.063;
  b.ring(r,.21,0,.17,brass,n*2);
  b.ring(r-.075,.06,.17,.016,gold,n*2,.23);
  b.ring(.32,.32,-.05,.33,copper,16);
  b.ring(.24,.12,.28,.05,gold,12);
  b.ring(.13,.13,.3,.07,blue,8,1);
  for (let i=0;i<n;i++) {
    const a = i*TAU/n;
    b.box(-r*Math.sin(a),r*Math.cos(a),.072,.19,.32,.16,brass,a);
  }
  for (let i=0;i<4;i++) b.box(0,0,.06,.13,2*r-.26,.1,brass,i*TAU/8);
  return g.solid(b,x,y,z);
}

function clock(g: Gallery): Animate {
  const height = 5, face = new Parts();
  face.ring(3.26,3.26,-.39,.36,ink,64);
  face.ring(3.34,.32,-.4,.55,copper,64);
  face.ring(3.39,.12,-.28,.37,brass,64);
  for (const r of [3.29,3.1,2.91,2.06,1.89,.72]) face.ring(r,.043,.12,.057,gold,64,.4);
  face.ring(1.94,1.2,.005,.018,stone,64);
  for (let i=0;i<60;i++) {
    const a = i*TAU/60, major = i%5===0, h = major ? .33:.15, r = 2.85-h/2;
    face.box(-r*Math.sin(a),r*Math.cos(a),.082,major?.13:.047,h,.098,major?ivory:gold,a,major?.84:.27);
    if (!major) continue;
    const sn = Math.sin(a), cs = Math.cos(a);
    face.box(-3.21*sn,3.21*cs,.18,.29,.29,.16,brass,a+TAU/8);
    face.box(-3.21*sn,3.21*cs,.27,.18,.18,.075,blue,a+TAU/8,1.5);
    face.box(-1.25*sn,1.25*cs,.058,.046,1.34,.036,brass,a);
    // 시각마다 로마 숫자를 돌려 새긴다.
    const glyph = ['XII','XI','X','IX','VIII','VII','VI','V','IV','III','II','I'][i/5];
    for (let j=0;j<glyph.length;j++) {
      const q = (j-(glyph.length-1)/2)*.199, mark = glyph[j];
      for (const side of mark==='I'?[0]:[-1,1]) {
        const u = q + (mark==='V' ? side*.046 : 0);
        face.box(-2.3*sn+u*cs,2.3*cs+u*sn,.086,.044,.32,.074,ivory,a-side*.32,.45);
      }
    }
  }
  // 시계 속 별과 푸른 법랑 테두리.
  face.ring(1.85,.066,.084,.016,blue,64,.36);
  for (const r of [1.75,1.45]) face.ring(r,.065,.101,.018,brass,6,.22);
  for (let i=0;i<12;i++) {
    const a = (i+.5)*TAU/12;
    face.box(-1.16*Math.sin(a),1.16*Math.cos(a),.127,.135,.135,.024,blue,a+TAU/8,.72);
  }
  face.ring(.72,.4,.06,.08,ink);
  face.ring(.38,.38,.1,.48,brass,16);
  face.ring(.27,.27,.56,.13,blue,12,1.2);
  g.solid(face,0,height);
  const hands = [1.7,2.59].map((length,i) => {
    const b = new Parts();
    b.box(0,length/2-.32,0,.16,length+.59,.1,brass);
    b.box(0,length/2,.052,.075,length,.035,i?ivory:blue,0,1);
    b.box(0,length-.15,.056,.31,.31,.11,gold,TAU/8,.5);
    b.box(0,length-.15,.126,.164,.164,.05,ink,TAU/8);
    b.box(0,-.62,0,.22,.22,.15,gold,TAU/8,.1);
    return g.solid(b,0,height,.25+i*.17);
  });
  // 맞닿는 두 바퀴는 서로 반대로, 톱니 수에 반비례한 속도로 돈다.
  const pair = (x: number,y: number,z: number, n: number,m: number,a: number): ((spin: number)=>void) => {
    const d = (n+m)*.063+.05;
    const large = gear(g,x,y,z,n), small = gear(g,x-d*Math.sin(a),y+d*Math.cos(a),z,m);
    const offset = ((n+m)*a + (m-1)*Math.PI)/m;
    return spin => {
      large.rotation.z = spin;
      small.rotation.z = offset - spin*n/m;
    };
  };
  const left = pair(-3.17,3.46,.27,24,10,-2.59);
  const right = pair(3.06,7.06,-.84,22,14,-2.53);
  const lower = gear(g,2.8,2.33,.19,16);

  // 떠 있는 모래시계의 금속 뚜껑과 허리가 좁은 유리.
  const frame = new Parts(), glass = new Parts();
  for (const s of [1,-1]) {
    frame.lathe([[0,1.17*s],[.74,1.17*s],[.88,1.06*s],[.88,.91*s],[0,.91*s]],brass,16);
    frame.lathe([[.89,.96*s],[.89,1.01*s]],gold,16,.94);
    glass.lathe([[.59,.91*s],[.5,.57*s],[.078,0]],blue,16);
    for(const a of [0,Math.PI]) {
      const x = Math.cos(a)*.72;
      frame.box(x,.48*s,0,.095,.99,.1,gold);
      frame.box(x,.77*s,0,.18,.18,.18,brass,TAU/8);
    }
  }
  frame.lathe([[.025,.63],[.024,-.79]],ivory,8,1.6);
  const hourglass = g.solid(frame,0,1.88,1.05);
  const shell = g.mesh(glass.geometry(),`
    float r=length(vLocal.xz);
    float edge=pow(1.-abs(dot(normalize(vec3(vLocal.x,-sign(vLocal.y)*.44,vLocal.z)),normalize(cameraPosition-vWorld))),3.);
    float gleam=exp(-80.*abs(r-.49));
    gl_FragColor=vec4(.03,.53,1.,.1+edge*.54+.18*gleam);
  `,0,1.88,1.05,true);
  const grains = new Parts(), pile = new Parts();
  grains.lathe([[.018,0],[.43,.67],[0,.67]],gold,16,.46);
  pile.lathe([[.55,0],[.47,.11],[.01,.47]],gold,16,.46);
  const top = g.solid(grains,0,1.88,1.05), bottom = g.solid(pile,0,1.,1.05);
  return (t,pulse) => {
    // 발동 시 분침이 한 바퀴 거꾸로 돌고 다시 원래 시각에 맞춰진다.
    const spin = t*.59 + TAU*pulse;
    hands[0].rotation.z = .95-t*.59/12+.47*Math.sin(pulse*Math.PI);
    hands[1].rotation.z = -1.19-spin;
    left(.46*spin);
    right(-.61*spin);
    lower.rotation.z = spin*.8;
    const lift = 1.92+.09*Math.sin(t*1.3)+.32*pulse;
    const amount = .5+.36*Math.cos(t*.58);
    hourglass.position.y = shell.position.y = top.position.y = lift;
    top.scale.setScalar(.67+.32*amount);
    bottom.position.y = lift-.89;
    bottom.scale.y = 1.1-.64*amount;
  };
}

// 내다보는 방향에 따라 안쪽으로 어긋나는 겹문. 터널 벽 사이로 별이 흐른다.
const beyond = `
  vec2 p = vLocal.xy;
  vec3 look = normalize(vWorld-cameraPosition);
  vec2 inner = p + look.xy*.94;
  float r = length(inner), a = atan(inner.y,inner.x);
  float depth = log2(max(.02,abs(inner.x)+abs(inner.y)*.78)) - .19*uTime - .65*uPulse;
  float layer = fract(depth), line = exp(-29.*abs(layer-.46));
  float trails = pow(.5+.5*sin(29.*a + .6*sin(a*13.)),46.);
  vec2 grid = vec2(a*18., depth*4.);
  float spark = fract(sin(dot(floor(grid),vec2(8.19,63.4)))*14147.);
  float star = smoothstep(.62,.94,spark)*exp(-13.*length(vec2(.58,1.)*(fract(grid)-.5)));
  float haze = .4+.22*sin(3.*a-r*2.+uTime)+.27*cos(7.*a+r*5.);
  vec3 c = mix(vec3(.002,.005,.04),vec3(.026,.21,.24),haze*.6);
  c += vec3(.1,1.,.74)*(.15*trails + .43*line + star + .35*exp(-2.*r));
  c += vec3(.41,1.4,1.94)*(exp(-5.*r) + .36*exp(-27.*abs(inner.x)-abs(inner.y)*2.));
  gl_FragColor = vec4(c*(1.+.8*uPulse),1.);`;

function space(g: Gallery): Animate {
  const height = 4.86, gates: any[] = [];
  // 각각 깊이가 다른 마름모꼴 문틀과 꼭짓점의 봉인석.
  for (let i=0;i<4;i++) {
    const b = new Parts(), r = 4.08 - i*.48;
    b.ring(r,.36,-.28,.46,stone,4);
    b.ring(r-.08,.062,.185,.055,i%2?blue:mint,4,1.5);
    b.ring(r-.31,.065,-.15,.35,gold,4,.46);
    for (let k=0;k<4;k++) {
      const a = k*HALF, x=Math.sin(a)*(r-.16), y=Math.cos(a)*(r-.16);
      b.box(x,y,.15,.53,.53,.34,brass,TAU/8);
      b.box(x,y,.34,.36,.36,.16,ink,TAU/8);
      b.box(x,y,.46,.24,.24,.17,mint,TAU/8,2.);
    }
    const gate = g.solid(b,0,height,-i*.87);
    gates.push(gate);
  }
  const portal = g.mesh(new THREE.CircleGeometry(2.53,4),beyond,0,height,-2.7);
  // 어긋난 입방체의 각 모서리는 조각 사이의 빛을 남긴다.
  const cubes = [0,1,2,3,4,5].map(i => {
    const b = new Parts();
    b.box(0,0,0,.91,.91,.91,i%2 ? mint:blue,0,1.15);
    for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]) {
      const slip = (x===1 && z===-1 ? .15:0);
      b.box(x*.269,y*.27+slip,z*.27,.48,.48,.48,stone);
      b.box(x*.269,y*.27+slip,z*.515,.24,.24,.022,brass,TAU/8);
      b.box(x*.269,y*.27+slip,z*.53,.135,.135,.02,mint,TAU/8,.95);
    }
    const side = i%2 ? -1 : 1;
    return g.solid(b,side*[3.48,4.16,2.68][i>>1],0,.5);
  });
  const tracks = g.mesh(new THREE.RingGeometry(3.1,4.92,96),`
    vec2 p = vLocal.xy;
    float r = length(p), a = atan(p.y,p.x);
    float phase = a - uTime*.58 - .68*uPulse;
    float tail = 0.;
    for (int j=0;j<3;j++) {
      float n = float(j), delta = fract(phase*.63662+n*.21);
      float d = abs(r - 3.49 - .49*n);
      float tip = min(delta,1.-delta);
      tail += exp(-31.*d-10.*delta)+exp(-12.*d-64.*tip);
    }
    gl_FragColor=vec4(.29,1.,.78,tail*(1.+uPulse));
  `,0,height,0,true);
  return (t,pulse) => {
    for (let i=0;i<4;i++) {
      gates[i].position.y = portal.position.y = height+.08*Math.cos(t*.84);
      gates[i].rotation.z = (i%2?-1:1)*(.055*Math.sin(t*.72)+.22*pulse);
      gates[i].position.z = -i*.87+.24*pulse*(3-i);
    }
    portal.rotation.z = gates[3].rotation.z;
    tracks.rotation.set(.57,-.24,.62);
    cubes.forEach((c,i) => {
      const size = [1.37,.86,.65][i>>1];
      c.position.y = [2.45,5.27,7.8][i>>1]+.41*Math.sin(t*1.3+i)+.31*pulse;
      c.position.z = .32+.67*Math.cos(t*.69+i);
      c.rotation.set(.42+t*.14,.4*i+t*.63+pulse,t*.32+i);
      c.scale.setScalar(size*(1+.22*pulse));
    });
  };
}

function make(theme: number,room: any): Animate {
  const g = gallery(room);
  base(g,theme===3?blue:theme===4?gold:mint);
  const animate = theme===3 ? gravity(g) : theme===4 ? clock(g) : space(g);
  return (t,pulse) => {
    // 전시물이 카메라와 주인공 사이에 들어오면 뒤쪽에서도 걸어 나올 수 있게 비운다.
    const c = camera.position, dx = player.pos.x-c.x, dz = player.pos.z-c.z;
    const depth = Math.min(1,Math.max(0,(-c.x*dx-(c.z+7.5)*dz)/Math.max(.01,dx*dx+dz*dz)));
    g.root.visible = Math.hypot(c.x+depth*dx,c.z+7.5+depth*dz) > 2.42;
    if (!g.root.visible) return;
    g.uTime.value = t;
    g.uPulse.value = pulse;
    animate(t,pulse);
  };
}
export default {make};
