/* 마을 문 안 길 양편. 본채와 사람은 들판의 빛·안개·가림 셰이더를 쓴다.
 * 가게의 정면이 로컬 +z다. 충돌과 길 안내의 기준점은 FieldRules.TRADERS에 있다. */
type Trader = {
  id: 'merchant' | 'smith'; title: string; name: string;
  x: number; z: number; cx: number; cz: number; yaw: number; r: number; actor: number;
};
const beam = [.18,.075,.039], wood = [.46,.23,.095], dark = [.047,.029,.036];
const plaster = [.91,.66,.36], gold = [.99,.60,.13], cloth = [1,.85,.58];
const teal = [.025,.45,.45], jade = [.026,.18,.22], red = [.79,.12,.042];
const steel = [.24,.28,.34], iron = [.082,.085,.119], silver = [.63,.77,.78];
const coal = [1,.24,.015], glow = {glow:.92}, lit = {glow:.34};
const tau = Math.PI * 2;
function lantern(g: any, x: number, y: number, z: number) {
  g.box(x,y+.36,z,.024,.23,.024,bronze);
  g.tube(x,y-.17,z,.14,.14,.36,6,[1,.62,.17],glow);
  g.tube(x,y+.18,z,.22,.085,.12,6,bronze,{cap:true});
  g.tube(x,y-.23,z,.09,.19,.07,6,bronze);
  for (const side of [-1,1]) g.box(x+.12*side,y,z+.056,.016,.19,.018,bronze);
}
const bronze = [.4,.18,.063];
function hall(g: any, smith: boolean) {
  const tile = smith ? [.47,.073,.038] : jade;
  const trim = smith ? [.74,.17,.051] : teal;
  // 회벽과 목골, 옆창. 작업대 뒤는 어두워야 진열물이 잘 보인다.
  g.box(0,1.55,0,2.28,1.55,1.53,smith?steel:plaster,{grad:.52});
  g.box(0,1.55,1.53,2.09,1.38,.04,dark);
  for (const side of [-1,1]) {
    for (const end of [-1,1]) {
      g.box(2.23*side,1.67,1.54*end,.13,1.66,.13,beam);
      g.box(2.23*side,.22,1.54*end,.21,.22,.21,steel,{top:.8});
    }
    for (const y of [.31,2.84]) g.box(2.28*side,y,0,.09,.10,1.59,beam);
    g.box(2.3*side,1.76,0,.06,.6,.64,beam);
    for (const row of [-1,1]) for (const col of [-1,1])
      g.box(2.37*side,1.76+row*.278,col*.293,.02,.233,.246,smith?coal:gold,lit);
    g.box(side*1.91,2.65,1.77,.075,.57,.074,wood,{rz:-side*.76});
    lantern(g,2.2*side,2.24,1.84);
    for (const z of [-1.56,1.6]) g.box(0,3.04,z,2.53,.13,.11,beam);
    // 박공 위에 기와를 아래부터 한 줄씩 포갠다.
    const a = .54, pitch = -side*a;
    for (let i=0;i<6;i++) {
      const x = 2.52-.45*i, y = 4.72-x*Math.tan(a);
      g.box(side*x,y,0,.303,.094,2.08, i%2 ? tile : trim,{rz:pitch,j:.06});
      for (const z of [-2.08,2.08]) g.box(side*x,y+.01,z,.3,.103,.067,beam,{rz:pitch});
    }
    g.box(side*2.67,2.98,0,.104,.12,2.19,wood);
  }
  for (const end of [-1,1]) {
    const side = 2.5*end;
    g.tri([-side,3,1.61*end],[side,3,1.61*end],[0,4.68,1.61*end],plaster,{});
    g.box(0,3.75,1.63*end,.09,.82,.08,beam);
  }
  g.box(0,4.76,0,.18,.147,2.27,beam);
  for (const z of [-2.23,2.23]) g.box(0,4.78,z,.161,.161,.083,gold,{rz:.785});
  for (const y of [.19,1.12,2.83]) g.box(0,y,1.68,2.18,.085,.085,wood);
  // 출입구와 양편의 장식 간판 걸이
  for (let i=-2;i<=2;i++) g.box(.255*i,1.31,1.62,.121,1.24,.056,wood,{grad:.34});
  for (const x of [-.7,.7]) g.box(x,1.33,1.68,.061,1.34,.08,beam);
  g.box(-.43,1.13,1.74,.064,.064,.08,gold,{rz:.78});
  for (const s of [-1,1]) g.box(s*1.64,3.18,1.85,.065,.27,.08,bronze);
  g.box(0,3.45,2.16,1.86,.455,.09,beam);
  for (const y of [2.99,3.91]) g.box(0,y,2.17,1.94,.048,.115,wood);
  for (const s of [-1,1]) {
    g.box(s*1.55,.45,1.99,.67,.45,.5,beam,{grad:.44});
    for (let i=0;i<4;i++) g.box(s*1.55,.15+i*.2,2.51,.63,.087,.016,wood);
    g.box(s*1.55,.91,1.99,.74,.066,.57,wood);
  }
}

function bazaar(g: any) {
  // 청록 줄무늬 차양과 황동 장식. 앞 가장자리는 짧은 천을 여러 장 겹친다.
  for (let i=-5;i<=5;i++) {
    const x=i*.432, c=i%2?cloth:teal;
    g.box(x,2.85,2.07,.218,.046,.697,c,{rx:.31});
    g.box(x,2.54,2.727,.215,.099,.04,c);
    g.box(x,2.417,2.727,.147,.063,.04,c,{top:1.43});
    if (!i || Math.abs(i)===4) g.box(x,2.287,2.74,.054,.063,.043,gold,{rz:.78});
  }
  // 세공한 마법봉, 방패, 말아 둔 천
  for (let i=0;i<4;i++) {
    const x=-1.98+.31*i, h=1.77+.22*(i%2);
    g.tube(x,.96,1.97,.042,.034,h-.96,6,wood);
    g.tube(x,h-.07,1.97,.055,.108,.1,6,gold);
    g.blob(x,h+.12,1.97,.114,.185,.114,[teal,[.58,.19,.87],red,gold][i],{glow:.7,sub:0});
  }
  for (const y of [1.12,1.34]) g.box(-1.5,y,2.08,.616,.039,.034,bronze);
  for (let i=0;i<3;i++) g.tube(-1.79+.26*i,1.09,2.17,.121,.121,.295,8,[red,teal,cloth][i],{rx:Math.PI/2,cap:true});
  g.tube(1.57,1.64,1.74,.56,.56,.074,10,gold,{rx:Math.PI/2,cap:true});
  g.tube(1.57,1.64,1.82,.48,.48,.06,10,jade,{rx:Math.PI/2,cap:true});
  g.box(1.57,1.64,1.9,.224,.224,.033,gold,{rz:.785});
  g.box(1.57,1.64,1.945,.148,.148,.036,teal,{rz:.785,glow:.65});
  for (let i=0;i<3;i++) {
    const x=1.21+i*.3;
    g.tube(x,.98,2.23,.14,.16,.177,7,[red,teal,gold][i],{cap:true});
    g.tube(x,1.151,2.23,.124,.04,.11,7,gold,{cap:true});
  }
  g.tube(-1.61,3.41,-.2,.046,.043,1.68,6,bronze);
  g.box(-1.99,4.81,-.2,.39,.235,.028,teal);
  g.box(-1.98,4.81,-.15,.13,.13,.028,gold,{rz:.78});
}
function forge(g: any) {
  // 굴뚝와 화덕, 용광로 입구를 감싸는 쐐기돌
  const x=1.44;
  g.box(x,3.46,-.5,.428,1.93,.44,steel,{top:.72,grad:.36});
  for (const y of [4.58,5.32]) g.box(x,y,-.5,.425,.11,.437,iron);
  g.box(x,5.45,-.5,.34,.04,.34,coal,glow);
  g.box(x,1.61,1.81,.633,.642,.21,iron);
  g.box(x,1.26,2.04,.434,.25,.068,coal,glow);
  for (let i=-3;i<=3;i++) {
    const a=i*.46;
    g.box(x+Math.sin(a)*.47,1.37+Math.cos(a)*.47,2.13,.11,.144,.15,steel,{rz:-a});
  }
  for (let i=0;i<7;i++) {
    const y=1.14+(i%3)*.035;
    g.tube(x-.347+i*.111,y,2.286,.108,.004,.23+.15*(i%2),6,i%2?gold:coal,glow);
  }
  for (let i=-1;i<=1;i++) {
    g.box(-1.55+.306*i,1.167,2.2,.13,.105,.22,steel,{top:.75});
    g.box(-1.55+.36*i,1.76,1.846,.043,.418,.053,wood,{rz:i*.11});
    g.box(-1.55+.33*i,2.11,1.855,.138,.088,.083,silver,{rz:i*.11});
  }
  g.box(-.86,.39,2.67,.245,.39,.25,wood,{top:.79});
  g.box(-.86,.756,2.67,.315,.069,.256,steel);
  g.box(-.86,.874,2.67,.159,.125,.162,iron);
  g.box(-.86,.981,2.67,.36,.064,.184,steel);
  g.box(-.86,1.059,2.67,.206,.031,.08,coal,glow);
}

// 몸통·머리·오른팔을 따로 움직인다. 손님을 바라볼 때에도 발은 땅에 붙어 있다.
function villager(L: any, smith: boolean) {
  const body=new L.G(), head=new L.G(), arm=new L.G();
  const skin=smith?[.74,.339,.173]:[1,.643,.409], hair=smith?[.043,.034,.053]:[.61,.239,.051];
  const coat=smith?beam:teal, w=smith?.357:.269, face={rough:.028,round:true,j:.05,base:.78,glow:.15};
  for (const side of [-1,1]) {
    body.box(side*.164,.37,0,.128,.274,.129,iron);
    body.box(side*.171,.133,.041,.145,.132,.2,beam,{top:.82});
    body.box(side*.171,.212,.161,.096,.034,.092,bronze);
  }
  body.tube(0,smith?.47:.27,0,smith?.35:.433,.246,smith?.375:.548,12,coat,{ao0:.74,cap:true});
  body.tube(0,.77,0,.252,w, .553,12,smith?cloth:teal,{cap:true});
  body.tube(0,.78,0,.285,.279,.098,12,beam);
  body.box(0,.831,.291,.088,.062,.032,gold,lit);
  body.tube(0,1.242,0,.164,.158,.24,10,skin);
  if (smith) {
    body.box(0,.929,.285,.22,.305,.058,beam,{top:.78,grad:.4});
    for (const side of [-1,1]) {
      body.box(side*.134,1.262,.261,.036,.105,.057,wood,{rz:-side*.12});
      body.box(side*.138,1.185,.34,.027,.027,.022,gold);
    }
    body.box(0,.945,.35,.15,.084,.023,wood);
  } else {
    body.tube(0,1.25,0,.334,.22,.124,12,cloth,{cap:true});
    body.tube(0,.296,0,.42,.417,.035,12,gold);
    body.box(0,1.216,.288,.078,.078,.038,gold,{rz:.78,glow:.3});
    body.box(0,1.216,.333,.045,.045,.017,red,{rz:.78,glow:.45});
    body.box(.245,.708,.168,.128,.146,.086,wood,{ry:.33});
  }
  body.blob(w,1.138,.018,.136,.216,.154,cloth,face);
  body.blob(w+.025,.937,.139,.094,.181,.113,skin,{...face,rx:-.56});
  body.blob(w+.016,.826,.241,.1,.12,.108,smith?wood:skin,face);
  arm.blob(-.083,-.108,0,.174,.162,.155,cloth,face);
  if (smith) {
    arm.box(-.247,-.207,.064,.146,.09,.106,skin,{rz:.25});
    arm.blob(-.383,-.234,.089,.119,.127,.124,wood,face);
    arm.box(-.432,-.184,.089,.217,.036,.04,bronze,{rz:-.39});
    arm.box(-.565,-.087,.089,.142,.113,.099,iron);
    arm.box(-.565,-.171,.089,.15,.044,.106,silver);
    arm.box(-.565,-.027,.089,.052,.063,.102,gold);
  } else {
    arm.box(-.182,-.19,.031,.115,.063,.089,teal);
    arm.box(-.313,-.083,.105,.073,.171,.079,cloth,{rz:.31});
    arm.box(-.365,.081,.122,.092,.039,.104,gold);
    arm.blob(-.38,.18,.145,.092,.121,.058,skin,face);
    arm.blob(-.301,.158,.16,.054,.069,.049,skin,face);
  }
  head.blob(0,0,-.062,.332,.339,.316,hair,face);
  head.blob(0,-.036,.061,.313,.305,.282,skin,face);
  for (const side of [-1,1]) {
    head.blob(side*.296,-.053,.049,.069,.086,.055,skin,face);
    head.blob(side*.117,-.032,.316,.032,.049,.023,dark,face);
    head.blob(side*.118-.009,-.014,.335,.012,.015,.011,cloth,glow);
    head.box(side*.125,.037,.304,.061,smith?.018:.012,.015,hair,{rz:side*(smith?.16:-.12)});
    if (!smith) {
      head.blob(side*.177,-.11,.275,.05,.021,.02,[.94,.319,.184],face);
      head.blob(side*.288,-.032,-.019,.118,.245,.177,hair,face);
      for (let j=0;j<4;j++) head.blob(side*(.29+.017*(j%2)),-.237-.073*j,.047+.042*j,.078-.007*j,.078,.075,hair,face);
      head.box(side*.303,-.473,.185,.057,.032,.053,gold);
    }
  }
  head.blob(0,-.089,.338,.043,.039,.04,skin,face);
  if (smith) {
    head.blob(0,-.211,.101,.318,.228,.279,hair,face);
    for (const side of [-1,1]) head.blob(side*.103,-.155,.338,.128,.059,.05,dark,{...face,rz:-side*.29});
    head.tube(0,.088,0,.36,.321,.108,14,red,{glow:.24});
    head.blob(0,.204,-.022,.317,.172,.291,hair,face);
    head.tube(0,.332,-.062,.109,.1,.045,9,gold);
    head.blob(.016,.411,-.07,.153,.117,.121,hair,face);
    head.box(0,-.205,.378,.06,.014,.015,cloth);
  } else {
    for (const side of [-1,1]) {
      head.box(side*.044,-.172,.301,.047,.011,.012,beam,{rz:side*.28});
      head.blob(side*.15,.135,.208,.176,.085,.12,hair,{...face,rz:-side*.26});
    }
    head.tube(0,.154,0,.362,.387,.067,15,gold);
    head.blob(-.057,.251,-.021,.443,.18,.386,teal,{...face,rz:.132});
    head.blob(.29,.404,.073,.062,.253,.048,red,{...face,rz:-.43});
    head.box(.222,.223,.288,.058,.058,.045,gold,{rz:.785});
  }
  return {body,head,arm};
}

// 실제 판에 글씨를 올려 시점이 바뀌면 건물과 함께 멀어진다.
function sign(t: Trader) {
  const canvas = document.createElement('canvas');
  canvas.width=768; canvas.height=180;
  const c=canvas.getContext('2d')!, shop=t.id==='merchant';
  c.fillStyle=shop?'#104449':'#5b2719'; c.fillRect(0,0,768,180);
  c.strokeStyle='#f6bf65'; c.lineWidth=5; c.strokeRect(9,9,750,162);
  c.lineWidth=2; c.strokeRect(17,17,734,146);
  c.fillStyle='#ffdf8e';
  for (const x of [60,708]) {
    c.save(); c.translate(x,90); c.rotate(Math.PI/4);
    c.fillRect(-16,-16,32,32); c.restore();
    for (const y of [44,136]) { c.beginPath(); c.arc(x,y,5,0,tau); c.fill(); }
  }
  c.textAlign='center'; c.textBaseline='middle'; c.fillStyle='#fff5cf';
  c.font='900 114px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  c.fillText(t.title,384,99,580);
  const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
  const board=new THREE.Mesh(new THREE.PlaneGeometry(3.61,.846),new THREE.MeshBasicMaterial({map,toneMapped:false}));
  board.position.set(0,3.45,2.257);
  return board;
}

function create(group: any,L: any,kit: any,traders: Trader[]) {
  const shapes:any[]=[], nodes:any[]=[];
  L.seed(616);
  function part(parent:any,g:any,x=0,y=0,z=0) {
    const o=new THREE.Object3D();
    o.position.set(x,y,z); parent.add(o);
    shapes.push(g); nodes.push(o);
    return o;
  }
  const shops=traders.map(t=>{
    const smith=t.id==='smith', g=new L.G();
    hall(g,smith);
    if (smith) forge(g); else bazaar(g);
    const root=new THREE.Group();
    root.position.set(t.cx,0,t.cz); root.rotation.y=t.yaw;
    group.add(root); part(root,g);
    const board=sign(t); root.add(board);
    const person=villager(L,smith);
    const body=part(root,person.body,0,0,t.actor);
    const head=part(body,person.head,0,1.618,.01);
    const arm=part(body,person.arm,smith?-.34:-.273,1.277,0);
    root.updateMatrixWorld(true);
    const point=(x:number,y:number,z:number)=>root.localToWorld(new THREE.Vector3(x,y,z));
    const anvil=point(-.86,1.08,2.67), hearth=point(1.44,1.38,2.26), lamp=point(-1.53,1.88,2);
    return {root,board,body,head,arm,t,smith,anvil,hearth,lamp};
  });
  const {b:mesh,ids}=L.batch(kit,shapes,nodes.length);
  const zero=new THREE.Color(0,0,0);
  const refs=nodes.map((o,i)=>{
    const index=mesh.addInstance(ids[i]);
    mesh.setMatrixAt(index,o.matrixWorld); mesh.setColorAt(index,zero);
    return index;
  });
  group.add(mesh);
  let time=0, swing=0;
  function frame(dt:number,p:{x:number;z:number}) {
    time+=dt;
    mesh.visible=Math.abs(p.z-42)<74;
    for (const shop of shops) {
      const {root,board,body,head,arm,t,smith,anvil,hearth,lamp}=shop;
      const dx=p.x-t.cx, dz=p.z-t.cz, d=Math.hypot(dx,dz);
      board.visible=mesh.visible && d<41;
      if (!mesh.visible || d>40) continue;
      const u=time*(smith?2.18:2.77), v=Math.sin(u);
      const side=Math.cos(t.yaw)*dx-Math.sin(t.yaw)*dz;
      const front=Math.sin(t.yaw)*dx+Math.cos(t.yaw)*dz-t.actor;
      const talk=front>-.1 && Math.hypot(side,front)<5;
      body.scale.y=1+.01*v;
      head.rotation.y=talk ? Math.max(-.69,Math.min(.69,Math.atan2(side,front))) : .16*Math.sin(.65*u);
      head.rotation.x=(talk?.1:.03)+.05*v;
      if (smith) {
        const phase=(time/1.9)%1;
        const lift=phase<.82 ? Math.sin(phase*1.916)**2 : ((1-phase)/.18)**2;
        arm.rotation.z=-lift*1.13;
        head.rotation.x+=talk?0:.22-.185*lift;
        if (d<27) {
          kit.glow(hearth.x,hearth.y,hearth.z,2.2,[1,.35,.07],.53+.08*Math.sin(7*u));
          if (phase<swing && dt>0) for (let i=0;i<6;i++) {
            const a=tau*i/6;
            kit.shard(anvil.x,anvil.y,anvil.z,1.13*Math.cos(a),1.7+i%3,Math.sin(a),.4,.04,[1,.62,.11],[.95,.19,.015]);
          }
        }
        swing=phase;
      } else {
        arm.rotation.z=talk?-.42+.28*Math.sin(2.68*u):.11+.11*v;
        if (d<27) kit.glow(lamp.x,lamp.y,lamp.z,1.1,[.25,.92,1],.34+.08*v);
      }
      root.updateMatrixWorld(true);
    }
    if (mesh.visible) for (let i=0;i<nodes.length;i++) mesh.setMatrixAt(refs[i],nodes[i].matrixWorld);
  }
  return {mesh,frame};
}
export default {create};
