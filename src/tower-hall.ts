/* 고리의 홀. 필드와 카메라·주인공만 공유한다. 건물과 고리는 처음 문을 지날 때 한 번만 만든다. */
import R from './mage-tower-rules.ts';
import Master from './tower-master.ts';
import Upper from './tower-floors.ts';
import Icons from './growth-icons.ts';
import floor from './shaders/tower-hall-floor.frag.glsl';
import wall from './shaders/tower-hall-wall.frag.glsl';
import rings from './shaders/tower-hall-rings.frag.glsl';
import sky from './shaders/tower-hall-sky.frag.glsl';

const H = R.HALL, TAU = 2 * Math.PI, bay = TAU / 16;
type Point = [number, number, number];
const polar = (a: number, r: number, y: number, x = 0): Point =>
  [r * Math.sin(a) + x * Math.cos(a), y, -r * Math.cos(a) + x * Math.sin(a)];

// 모양마다 한 번에 그린다. aPanel은 벽면 번호/장식 종류, 또는 고리 번호/고리 면이다.
class Panels {
  points: number[] = [];
  uv: number[] = [];
  ids: number[] = [];
  index: number[] = [];
  quad(p: Point[], id: number, kind: number, x0: number, x1: number, y0: number, y1: number) {
    const start = this.points.length / 3;
    for (const q of p) { this.points.push(...q); this.ids.push(id, kind); }
    this.uv.push(x0,y0, x1,y0, x1,y1, x0,y1);
    this.index.push(start,start+1,start+2,start,start+2,start+3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aPanel', new THREE.Float32BufferAttribute(this.ids, 2));
    g.setIndex(this.index);
    return g;
  }
}

function walls(level: number) {
  const g = new Panels(), half = H.radius * Math.tan(bay/2);
  // 문턱부터 천장까지 한 바퀴 이어진 아치돌. 안쪽에 들어간 빛의 막은 벽 셰이더에서 그린다.
  for (const {bay:i, angle} of R.portals(level)) {
    const arch = (n: number, r: number, depth: number) => {
      const a = Math.max(0,Math.min(12,n-7))*Math.PI/12;
      return polar(angle,H.radius-depth,4.2-.6*Math.max(0,7-n,n-19)+r*Math.sin(a),-r*Math.cos(a));
    };
    for (let n=0;n<26;n++) {
      const row = (r: number, d: number, rr: number, dd: number, v: number) =>
        g.quad([arch(n,r,d),arch(n+1,r,d),arch(n+1,rr,dd),arch(n,rr,dd)],i,4,n,n+1,v,v+1);
      row(2.04,0,2.04,.38,0);
      row(2.04,.38,2.18,.52,1);
      row(2.18,.52,2.44,.52,2);
      row(2.44,.52,2.54,0,3);
    }
  }
  for (let i = -7; i <= 8; i++) {
    const a = i * bay;
    const flat = (kind: number, r: number, y: number, w: number, h: number, b = a) => {
      const p = (x: number, t: number) => polar(b,r,t,x);
      g.quad([p(-w,y),p(w,y),p(w,y+h),p(-w,y+h)],i,kind,-w,w,y,y+h);
    };
    flat(0,H.radius,0,half,H.height);
    // 돌출된 띠와 벽기둥, 끝이 좁아지는 청동 등롱
    const belt = (r: number, y: number, rr: number, yy: number, kind: number) => {
      const p = (s: number, radius: number, h: number) => polar(a,radius,h,s*radius*Math.tan(bay/2));
      g.quad([p(-1,r,y),p(1,r,y),p(1,rr,yy),p(-1,rr,yy)],i,kind,-half,half,y,yy);
    };
    for (const y of [7.8, 15.8, 23.8, 31.8]) {
      belt(16,y-.48,15.22,y,2); belt(15.22,y,15.22,y+.36,1);
      belt(15.22,y+.36,16,y+.4,2);
    }
    const angle = a + bay / 2;
    const drum = (kind: number, r: number, y: number, w: number, yy: number, ww: number) => {
      const p = (n: number, h: number, rad: number) =>
        polar(angle,r+Math.cos(n*TAU/8)*rad,h,Math.sin(n*TAU/8)*rad);
      for (let n=0;n<8;n++) g.quad([p(n,y,w),p(n+1,y,w),p(n+1,yy,ww),p(n,yy,ww)],i,kind,n,n+1,y,yy);
    };
    drum(2,16.12,0,.54,40,.43);
    for (const y of [.2,6.86,8.53]) drum(1,16.12,y,.64,y+.22,.62);
    drum(1,15.1,3.28,.04,3.56,.33);
    drum(3,15.1,3.56,.27,4.36,.27);
    drum(1,15.1,4.36,.41,4.62,.1);
    drum(1,15.1,4.62,.034,7.95,.034);
  }
  return g.build();
}
function circles() {
  const g = new Panels();
  for (let k=0;k<9;k++) {
    const r = 6.55 - k * .48, y = 6.2 + k * 3.68;
    for (let n=0;n<64;n++) {
      const panel = (kind: number, r0: number, y0: number, r1: number, y1: number) =>
        g.quad([polar(n*TAU/64,r0,y0),polar((n+1)*TAU/64,r0,y0),polar((n+1)*TAU/64,r1,y1),polar(n*TAU/64,r1,y1)],k+1,kind,n,n+1,-1,1);
      panel(0,r,y-.16,r,y+.16);
      panel(1,r,y-.16,r-.42,y-.16);
      panel(1,r,y+.16,r-.42,y+.16);
      panel(0,r-.42,y-.16,r-.42,y+.16);
    }
  }
  return g.build();
}

const vertex = `
  attribute vec2 aPanel;
  varying vec3 vWorld;
  varying vec2 vUv, vPanel;
  void main() {
    vWorld = (modelMatrix * vec4(position,1.)).xyz;
    vUv = uv;
    vPanel = aPanel;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }`;
function withSeed<T>(level:number, build:()=>T):T {
  // 바깥 탑처럼 Three.js가 만드는 물체 식별자 때문에 필드 난수 순서가 바뀌지 않게 한다.
  const real = Math.random;
  let seed = 20261226 + level;
  Math.random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  try { return build(); } finally { Math.random = real; }
}
function make(level = 1, id = 'hall') {
  return withSeed(level, () => id === 'hall' ? buildRoom(level) : Upper.make(R.roomAt(level,id)!.theme,level));
}
function buildRoom(level: number) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x0d1c34);
  const uTime = { value: 0 }, uLit = { value: 1 }, uHero = { value: new THREE.Vector2() };
  const uTint = { value: new THREE.Color(R.floors[level-1].accent) };
  // -7…8번 벽과 그 앞 바닥이 같은 문의 색(rgb)과 문장(w)을 읽는다. 빈 벽은 w=0.
  const doors = Array.from({length:16},()=>new THREE.Vector4(0,0,0,0));
  for (const {bay:i,accent,theme} of R.portals(level)) {
    const tint = new THREE.Color(accent);
    doors[i+7].set(tint.r,tint.g,tint.b,theme);
  }
  const uniforms = { uTime,uLit,uHero,uTint,uLevel:{ value:level },uDoors:{ value:doors },
    uMaster:{ value:new THREE.Vector2(H.master.x,H.master.z) } };
  function part(geo: any, fragmentShader: string) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader, side: THREE.DoubleSide, uniforms
    }));
    room.add(m);
    return m;
  }
  const base = part(new THREE.CircleGeometry(16.4,80).rotateX(-Math.PI/2),floor);
  base.material.side = THREE.FrontSide;
  part(walls(level),wall);
  const hoops = part(circles(),rings);
  hoops.name = 'tower-rings';
  const top = part(new THREE.CircleGeometry(17,48).rotateX(Math.PI/2),sky);
  top.position.y = H.height;

  // 밝은 가장자리만 겹쳐 보이게 만든 수직 빛줄기와 부유하는 티끌
  const shaft = part(new THREE.CylinderGeometry(1.05,2.7,H.height,32,1,true),`
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uTint;
    void main() {
      float a = vUv.x * 6.283185;
      float stripe = pow(.5+.5*sin(17.*a+uTime*.4),8.) + .24*sin(a*7.-uTime*.34);
      float light = .035 + .029 * stripe + .09 * vUv.y + .085 * exp(-24.*vUv.y);
      gl_FragColor = vec4(uTint,light);
    }`);
  shaft.position.y = H.height/2;
  Object.assign(shaft.material, { transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    side:THREE.FrontSide });
  const motes = new THREE.BufferGeometry(), points = [];
  for (let i=1;i<=224;i++) points.push(...polar(i*2.4, .5 + 6.8 * (i*.618 % 1), (i*.317%1)*15));
  motes.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  room.add(new THREE.Points(motes, new THREE.ShaderMaterial({
    depthWrite:false, transparent:true, blending:THREE.AdditiveBlending, uniforms:{ uTime,uTint },
    vertexShader:`
      uniform float uTime;
      varying float vGlow;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * (.35 + .15 * sin(p.x)), 15.);
        p.x += .25*sin(p.z+uTime);
        vGlow = (.55+.38*sin(uTime*2.+p.x*3.))*smoothstep(0.,.8,p.y)*(1.-smoothstep(11.,15.,p.y));
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
        gl_PointSize = clamp(37./gl_Position.w,1.,5.);
      }`,
    fragmentShader:`varying float vGlow;
      uniform vec3 uTint;
      void main(){gl_FragColor=vec4(mix(uTint,vec3(1.),.35),vGlow*max(0.,1.-length(gl_PointCoord-.5)*2.));}`
  })));
  const master = Master.make();
  master.position.set(H.master.x,0,H.master.z);
  master.rotation.y = .69;
  room.add(master);
  return { room, step(dt: number, circle: number) {
    uTime.value += dt;
    uLit.value = circle;
    hoops.rotation.y = .035*uTime.value;
    uHero.value.set(player.pos.x,player.pos.z);
    const dx = H.master.x-camera.position.x, dz = H.master.z-camera.position.z;
    const ax = player.pos.x-camera.position.x, az = player.pos.z-camera.position.z;
    const t = Math.min(1,Math.max(0,(dx*ax+dz*az)/Math.max(.001,ax*ax+az*az)));
    master.visible = Math.hypot(dx-t*ax,dz-t*az)>.87;
  }};
}

const skin = `
  body.tower-hall :is(#field-map,#field-warn,#growth-hud,#craftbar,#crosshair,#pops),
  body.tower-hall #den > :not(#field-act,#den-vig,#den-dark,#jn-menu,#den-fps),
  body.tower-hall #touch-controls > :not(#joystick,#joy-zone,#btn-jump,#btn-pause),
  body:not(.tower-hall.playing) #hall-ui { display:none !important }
  #hall-ui { position:fixed; inset:0; z-index:12; pointer-events:none; color:#fff5d9;
    font-weight:700; font-size:14px; text-shadow:0 2px 3px #071020 }
  #hall-ui button { pointer-events:auto; cursor:pointer; position:absolute; display:flex; align-items:center;
    top:calc(env(safe-area-inset-top) + 12px); padding:7px 12px; min-height:46px; gap:8px;
    color:inherit; background:linear-gradient(120deg,#182844f5,#0c1629e8);
    border:1px solid #d4ae70; box-shadow:0 2px 7px #04082170,inset 0 0 0 2px #1b2637;
    border-radius:9px; font:inherit; text-align:left }
  #hall-ui kbd { font:600 12px sans-serif; line-height:1.5; padding-inline:5px; color:#f6d79f; border:1px solid #88705e; border-radius:4px }
  #hall-ui button:hover { background:#28435f }
  #hall-ui button:first-of-type { left:calc(env(safe-area-inset-left) + 12px) }
  #hall-ui button:last-of-type { right:calc(env(safe-area-inset-right) + 12px) }
  body.touch #hall-ui button:last-of-type { right:calc(env(safe-area-inset-right) + 62px) }
  #hall-ui #hall-lift { left:50%; transform:translateX(calc(-100% - 4px)); color:#ffdf9c; border-color:#f2c679;
    background:linear-gradient(#293b5c,#13223c); gap:7px }
  #hall-lift svg { color:#ffd584 }
  #hall-ui #hall-rooms {left:calc(50% + 4px)}
  #hall-lift .compact {display:none}
  #hall-ui .hall-label.gate {font-size:12px;background:#09152ae0; color:var(--accent);padding:3px 8px;
    border:1px solid color-mix(in srgb,var(--accent) 53%,transparent); border-radius:6px }
  #hall-ui .hall-label.gate::after {bottom:-4px; background:var(--accent); width:4px; height:4px}
  @media(max-width:700px){
    #hall-ui #hall-rooms, #hall-lift .full, #hall-ui #hall-lift svg, #hall-ui kbd {display:none}
    #hall-lift .compact {display:inline}
    #hall-ui #hall-lift {transform:translateX(-50%)}
  }
  #hall-ui small { display:block; font-size:12px; margin-top:2px; color:#86effb }
  #hall-ui .hall-label { position:absolute; white-space:nowrap; text-shadow:0 1px 2px #080b19,0 1px 5px #000;
    color:#fff2ce; transform:translate(-50%,-100%); background:linear-gradient(90deg,transparent,#091322dc 20% 80%,transparent);
    padding:4px 19px; font-size:13px }
  #hall-ui .hall-label::after { content:""; position:absolute; bottom:-7px; left:50%; transform:translateX(-50%) rotate(45deg);
    width:6px; height:6px; border:1px solid #ffefbd; background:#ce8538; box-shadow:0 0 6px #160d1b }
  #hall-ui .hall-label.teacher { color:#fff5ce; padding:4px 10px; border:1px solid #efc17b; border-radius:16px;
    background:#0b152de8; box-shadow:0 2px 7px #0005 }
  #hall-ui aside { position:absolute; left:50%; top:22%; transform:translateX(-50%);
    width:max-content; max-width:90%; background:#0b172ef0; padding:12px 18px; border:1px solid #cea668;
    border-radius:8px; text-align:center; line-height:1.7; white-space:pre-line }
  #hall-ui aside::first-line { color:#ffd583 }
  body.tower-hall:not(.touch) #field-act { translate:0 110px }
  #hall-ui .hall-tip { position:absolute; left:50%; bottom:2.4%; transform:translateX(-50%);
    --side:max(env(safe-area-inset-left),env(safe-area-inset-right));
    box-sizing:border-box; width:max-content; max-width:calc(100% - 16px - 2 * var(--side));
    background:linear-gradient(90deg,transparent,#08162ee8 10% 90%,transparent);
    color:#ffebbd; font-size:14px; padding:7px 40px; text-align:center;
    line-height:1.4; word-break:keep-all; overflow-wrap:anywhere; text-wrap:balance }
  #hall-ui .hall-tip:not([hidden]) { display:flex; flex-wrap:wrap; justify-content:center; gap:2px 2em }
  #hall-ui .hall-tip span:empty { display:none }
  #hall-ui .hall-tip span + span { color:#b6e6ff }
  body.touch #hall-ui .hall-tip { bottom:max(19%,calc(154px + env(safe-area-inset-bottom))); font-size:12px; padding:7px 28px }
  @media(max-width:339px) {
    body.touch #hall-ui .hall-tip { bottom:max(19%,calc(112px + env(safe-area-inset-bottom))) }
  }
  @media(max-width:540px) {
    #hall-ui #hall-lift { left:calc(50% - 3px); gap:4px; padding:6px 8px }
    #hall-ui #hall-lift svg, #hall-ui kbd {display:none}
    #hall-ui button:last-of-type svg {display:none}
    #hall-ui button:first-of-type svg { width:24px }
  }
  @media(max-width:390px) {
    #hall-ui button:first-of-type i {display:none}
    #hall-ui button:first-of-type {font-size:12px}
    #hall-ui button:first-of-type small {font-size:11px}
    #hall-ui button:last-of-type {min-width:52px;justify-content:center}
  }
  @media(max-height:480px) and (min-width:480px) {
    body.touch #hall-ui .hall-tip { bottom:calc(1% + env(safe-area-inset-bottom)); padding:4px 18px;
      max-width:calc(100% - 256px - 2 * var(--side)) }
  }
  @media(max-width:430px) {
    #hall-ui #hall-lift {left:calc(50% - 4px)}
    #hall-ui button { top:calc(env(safe-area-inset-top) + 8px); font-size:13px; padding:6px 8px; gap:4px }
    #hall-ui button:first-of-type { left:calc(env(safe-area-inset-left) + 8px) }
    #hall-ui .hall-label { font-size:12px }
  }`;
function hud(leave: () => void, choose: (chooseRoom:boolean) => void) {
  const ui = document.createElement('div');
  ui.id = 'hall-ui';
  ui.innerHTML = `<style>${skin}</style>
    <button type="button" aria-label="마탑 성장 열기"><i></i><span><b></b><small></small></span></button>
    <button type="button" id="hall-lift"><svg width="19" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m1 6 9-4 9 4-9 4zM1 11l9 4 9-4M1 16l9 4 9-4"/></svg><span class="full">층 이동</span><span class="compact">층·방 이동</span>${IS_TOUCH ? '' : '<kbd></kbd>'}</button>
    <button type="button" id="hall-rooms">${Icons.icon('book',22)}방 직행${IS_TOUCH ? '' : '<kbd></kbd>'}</button>
    <div class="hall-tip" hidden><span></span> <span></span></div>
    <button type="button" aria-keyshortcuts="Backspace">마을로${IS_TOUCH ? Icons.icon('arrow',19) : '<kbd>Backspace</kbd>'}</button><aside hidden></aside>`;
  document.body.appendChild(ui);
  const [open, lift, rooms, exit] = ui.querySelectorAll('button');
  const name = ui.querySelector('b')!, art = ui.querySelector('i')!, tip = ui.querySelector<HTMLElement>('.hall-tip')!;
  const [hint,lesson] = tip.querySelectorAll('span');
  const key = lift.querySelector('kbd');
  const roomKey = rooms.querySelector('kbd');
  type Room = ReturnType<typeof R.rooms>[number];
  let current: Room | undefined;
  // 조이스틱을 쥔 채로도 듣는다 (src/growth-hud.ts와 같은 방식)
  const tap = (button: HTMLElement, go: () => void) => {
    bindTap(button, () => { if (playing) go(); });
    button.addEventListener('touchend', e => e.preventDefault(), { passive: false });
  };
  tap(lift, () => choose(false));
  tap(rooms, () => choose(true));
  tap(open, () => Growth.open());
  tap(exit, () => { joyReset(); leave(); }); // 뒤로 당긴 채 나가면 등 뒤의 문으로 도로 들어간다
  const status = ui.querySelector('small')!, records = ui.querySelector('aside')!;
  const mark = document.createElement('span');
  mark.className = 'hall-label';
  ui.appendChild(mark);
  const point = new THREE.Vector3();
  function label(x: number,y: number,z: number,text: string,teacher=false) {
    if ((x-player.pos.x)*Math.sin(player.yaw)+(z-player.pos.z)*Math.cos(player.yaw)>0) return false;
    point.set(x,y,z).project(camera);
    if (Math.abs(point.z)>1 || (1-Math.abs(point.x))*innerWidth<(teacher ? 14 : 108) ||
        (1-point.y)*innerHeight<206 || point.y<-.65) return false;
    setText(mark,text);
    mark.hidden = false;
    mark.classList.toggle('teacher',teacher);
    mark.style.left = 'clamp(54px,'+(point.x+1)*50+'%,calc(100% - 54px))';
    mark.style.top = (1-point.y)*50+'%';
    return true;
  }
  // 문 위의 이름표는 화면 가운데와 가까운 것부터 겹치지 않게 놓는다.
  const signs = document.createElement('div');
  ui.appendChild(signs);
  let gates: {entry:ReturnType<typeof R.portals>[number]; sign:HTMLElement}[]=[];
  const placed:number[][]=[[],[]];
  function gateLabels() {
    placed[0].length=placed[1].length=0;
    for(const {entry,sign} of gates) {
      const {x,z}=entry;
      point.set(x,6.76,z).project(camera);
      const left=(1+point.x)*innerWidth*.5, top=(1-point.y)*innerHeight*.5;
      // 좁은 화면에서는 이웃한 문패를 두 줄로 배치한다.
      const row=innerWidth<540 ? Math.abs(entry.bay)%2 : 0;
      const visible=Math.abs(point.z)<1 && left>40 && left<innerWidth-40 && top>98+row*32 && top<innerHeight*.72
        && !placed[row].some(px=>Math.abs(px-left)<82);
      sign.hidden=!visible;
      if (!visible) continue;
      placed[row].push(left);
      sign.style.left=left+'px';
      sign.style.top=(top-row*32)+'px';
    }
  }
  const paths = (id:string) => Growth.data.branches.filter((b:{class:string})=>b.class===id);
  return function update(spot:string, circle:number, f:Room) {
    const {level,theme}=f;
    if (current!==f) {
      current=f;
      setText(name,level+'층 '+f.name);
      art.innerHTML=Icons.icon(f.icon,30);
      status.style.color=f.accent;
      signs.replaceChildren();
      gates=f.id==='hall' ? [...R.portals(level)].sort((a,b)=>Math.abs(a.bay)-Math.abs(b.bay)).map(entry=>{
        const sign=document.createElement('span');
        sign.className='hall-label gate';
        sign.style.setProperty('--accent',entry.accent);
        sign.textContent=entry.job ? entry.title : entry.name;
        signs.appendChild(sign);
        return {entry,sign};
      }) : [];
    }
    const teacher=R.mentors[theme];
    const trial=circle<9 ? (circle+1)+'서클 승급 시험' : '스승과 겨루기';
    const back=level===1 ? '마을로 나가기' : '1층 고리의 홀로';
    setText(lesson,teacher ? '중앙에서 '+level+'서클 수업' : '');
    setText(hint, teacher ? '스승 '+teacher.name+' · 전직과 마법 전수' :
      f.id==='hall' ? '빛나는 문으로 들어가거나 방을 선택하세요' :
      f.id==='study' ? '중앙 마법진 · '+level+'서클 '+R.floors[level-1].title+' 수업' :
      '중앙 마법진 · '+trial);
    if (key) setText(key,Settings.key('map'));
    if (roomKey) setText(roomKey,Settings.key('reset'));
    setText(status, (Growth.sandbox() ? '체험' : f.job ? f.title : '마탑')+' · '+circle+'서클');
    mark.hidden = true;
    tip.hidden = !!spot || player.pos.z<5 || Math.abs(player.pos.x)>4 || Math.cos(player.yaw)<.65;
    if (f.id!=='hall') {
      records.hidden=true;
      const toHall=level+'층 '+R.floors[level-1].name+'로';
      if (spot==='mentor') return '스승 '+teacher.name+' · 대화하기';
      if (spot==='exit') return toHall;
      if (spot==='relic') return f.spell;
      if (spot==='center') return f.id==='trial' ? trial : level+'서클 '+(f.job ? f.title : R.floors[level-1].title)+' · 수업 보기';
      if (spot==='left' || spot==='right') return paths(f.job)[spot==='left'?0:1].name+' · 갈래 보기';
      const {x,z} = player.pos;
      if (R.forks(theme,level) && Math.hypot(Math.abs(x)-R.shrine.x,z-R.shrine.z)<7.5)
        label(Math.sign(x)*R.shrine.x,2.8,R.shrine.z,paths(f.job)[x<0?0:1].name);
      if (teacher && mark.hidden && Math.hypot(x-R.mentor.x,z-R.mentor.z)<10)
        label(R.mentor.x,3,R.mentor.z,'스승 '+teacher.name,true);
      if (mark.hidden && z<4 && !label(0,3,R.radius(theme)-.8,toHall)) label(0,2.4,-4.8,f.spell);
      return '';
    }
    gateLabels();
    records.hidden = spot !== 'records';
    if (spot === 'records') {
      const range = player.pos.x<0 ? [2,3,4,5] : [6,7,8,9];
      const passed = range.filter(n=>n<=circle).map(n=>n+'서클 · '+Growth.data.circles[n-1].test);
      setText(records, '기록의 벽  ·  '+range[0]+'~'+range[3]+'서클\n'+(passed.join('\n')||'아직 통과한 시험이 없습니다.'));
    } else if (!spot) {
      if (!label(0,3,15.4,back)) label(H.master.x,3.16,H.master.z,'마탑 스승');
    }
    if (spot === 'exit') return back;
    if (spot === 'master') return '마탑 스승에게 배우기';
    if (spot === 'promotion') return trial;
    const gate = spot && R.roomAt(level,spot);
    return gate ? (gate.job ? gate.title+' · ' : '')+gate.name+' 입장' : '';
  };
}

export default { make, hud, withSeed };
