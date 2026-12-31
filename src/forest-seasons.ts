/* 두 그루에 묶인 같은 색의 끈과 서로 다른 나이테. 사냥감 목록에 들지 않는 숲의 새.
 * 들판이 재사용되므로 메시도 한 번만 만들고 높이와 관찰 상태는 입장 때 맞춘다. */
type Ground = (x:number,z:number)=>number;
type Stump = {x:number; z:number; count:number; height:number};
const pair: Stump[] = [
  {x:-77.4,z:243.65,count:3,height:.59},
  {x:-79.2,z:244.3,count:7,height:.94}
];
const kind='isle-108';
let group:any, timber:any, bird:any, dust:any, ground:Ground;
let y=0, time=0, read=false, cleared=false, callAfter=0;
let at:any, shade:any;
const leaves=100;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let still=false;

function batch(geometry:any, material:any, count:number) {
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  mesh.frustumCulled=false;
  group.add(mesh);
  return mesh;
}
function set(mesh:any,index:number,x:number,y:number,z:number,w:number,h:number,d:number,
             color:number|null,rx=0,ry=0,rz=0) {
  at.position.set(x,y,z); at.scale.set(w,h,d); at.rotation.set(rx,ry,rz); at.updateMatrix();
  mesh.setMatrixAt(index,at.matrix);
  if(color!==null)mesh.setColorAt(index,shade.setHex(color));
}
function build(parent:any, low:Ground) {
  ground=low; at=new THREE.Object3D(); shade=new THREE.Color();
  group=new THREE.Group(); group.name='forest-seasons';group.visible=false;parent.add(group);
  const mat=new THREE.MeshLambertMaterial({flatShading:true});
  timber=batch(new THREE.CylinderGeometry(1,1,1,12),mat,32);
  bird=batch(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),20);
  const geo=new THREE.OctahedronGeometry(1,0);
  dust=batch(geo,new THREE.MeshBasicMaterial({transparent:true,opacity:.84,depthWrite:false}),leaves);
  for(let i=0;i<leaves;i++)dust.setColorAt(i,shade.setHex([0xf3ad32,0xffdb5d,0xf6a130,0xfff5b6][i%4]));
}
function enter() {
  if (!group) return;
  group.visible=false;
  read=false;time=0;still=reduced();callAfter=0;
  cleared=!!Journey.save().foes[kind];
  let index=0;
  for(const s of pair){
    const base=ground(s.x,s.z),h=s.height;
    const log=(radius:number,height:number,offset:number,tint:number)=>{
      set(timber,index++,s.x,base+offset,s.z,radius,height,radius,tint);
    };
    log(.75,.27,.04,0x6b4128);log(.64,h,h/2,0x955130);
    log(.655,.085,h*.59,0x32b8a3);
    for(let j=s.count*2;j>=0;j--)log(.57*(j+1)/(2*s.count+1),.015,h+.004*(2*s.count-j),j%2?0xbd7239:0xffcf77);
  }
  timber.count=index; timber.instanceMatrix.needsUpdate=true;timber.instanceColor.needsUpdate=true;
  y=ground(pair[1].x,pair[1].z)+pair[1].height+.07;
}
// 머리, 날개, 두 갈래 꼬리, 부리와 양쪽 눈을 같은 큐브 묶음으로 그린다.
function songbird(t:number,won:boolean) {
  const wave=won?Math.sin(t*.8):0, wing=won?.65+.48*Math.sin(t*19):.07;
  const x=pair[1].x+.67*wave, z=pair[1].z-(won?.54:0), h=y+.29+(won?.87+.17*Math.sin(t*3):.018*Math.sin(t*4));
  const nod=.04*Math.sin(t*2);
  let n=0;
  function box(dx:number,dy:number,dz:number,w:number,l:number,d:number,c:number,rz=0,rx=0) {
    set(bird,n++,x+dx,h+dy,z+dz,w,l,d,c,rx,0,rz);
  }
  box(0,0,0,.59,.43,.41,0x13605f);
  box(.16,-.07,0,.36,.29,.42,0xffdb89);
  box(.2,.24+nod,0,.4,.37,.38,0x238e7f);
  box(.47,.22+nod,0,.18,.105,.13,0xff9826,-.12);
  box(.12,.44+nod,0,.22,.105,.12,0xffd857,-.28);
  for(const d of [-1,1]){
    box(.26,.27+nod,d*.196,.13,.13,.025,0xffefbc);
    box(.28,.27+nod,d*.211,.067,.071,.015,0x182931);
    box(-.42,-.04,d*.08,.54,.09,.12,d===1?0x277e77:0x174052,.14);
    box(-.08,.08+wing*.1,d*(.23+.18*wing),.49,.17,.11+.3*wing,0x30ab95,.22,-d*wing);
    box(.07,-.23,d*.085,.065,.15,.045,0xe08637);
  }
  bird.count=n;bird.instanceMatrix.needsUpdate=true;bird.instanceColor.needsUpdate=true;
}
function step(dt:number) {
  if(!group)return;
  const p=player.pos;
  const show=p.x < -49 && p.z>194 && p.z<318 && Journey.forestOpen();
  const wake=show&&!group.visible;
  group.visible=show;
  if(!show)return;
  time+=dt;
  const won=!!Journey.save().foes[kind];
  const changed=won&&!cleared;
  if(changed){cleared=true;callAfter=time+4;}
  if(callAfter && time>callAfter){
    callAfter=0;
    FieldView.tell('버들피리방울새가 다시 울기 시작했다. 두 나무에 같은 계절이 돌아왔다.',4.5);
  }
  const close=Math.hypot(p.x-pair[1].x,p.z-pair[1].z);
  if(!read && close<6 && !FieldView.field.ancient){
    read=true;
    FieldView.tell(won?'버들피리방울새의 노랫소리가 숲에 퍼진다.':'같은 날 심은 나무인데 나이테는 셋과 일곱. 버들피리방울새도 조용하다.',4.5);
  }
  // 고목을 쓰러뜨린 뒤에만 가까운 나무에서 짧은 새 울음소리가 난다.
  if(won && close<12 && Math.floor(time/8)>Math.floor((time-dt)/8)){
    DungeonView.kit.tone(1900,3140,.11,.055,{at:pair[1]});
    DungeonView.kit.tone(3090,1570,.16,.048,{at:pair[1],w:.105});
  }
  if(!wake && still && !changed)return;
  const t=still?0:time;
  songbird(t,won);
  for(let i=0;i<leaves;i++){
    const a=i*2.4+t*(.38+(i%5)*.065);
    const x=-74-(i*47%365)/10+1.45*Math.sin(a),z=226+(i*71%530)/10+.85*Math.cos(a);
    const h=(i*.739+t*(.42+(i%6)*.057))%8;
    const size=(i%3===0?.04:.096)*Math.min(1,h*2,(8-h)*2);
    set(dust,i,x,10.4-h,z,size,size*.22,size*.55,null,a,2*a,.4*Math.sin(a));
  }
  dust.instanceMatrix.needsUpdate=true;
}
export default {build,enter,step};
