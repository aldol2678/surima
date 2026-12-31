// 작은 빙결 마법과 모든 직업 조준선. 한 개의 동적 버퍼로 결정, 테두리, 궤적을 함께 그린다.
import type { Aim,Point } from './frost-rules.ts';
type Tint = [number,number,number];
const ice:Tint=[.32,.83,1], white:Tint=[.9,1,1], blue:Tint=[.08,.26,.82], gold:Tint=[1,.55,.12];
const pos=new Float32Array(36000),color=new Float32Array(48000);
const tau=2*Math.PI, ground=(p:Point)=>FieldView.low(p.x,p.z);
let mesh:any,n=0,time=0;
function init(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',new THREE.BufferAttribute(color,4).setUsage(THREE.DynamicDrawUsage));
  mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  mesh.frustumCulled=false;mesh.renderOrder=1;
}
function vertex(p:Point,h:number,c:Tint,a:number){
  if(n>=12000)return;
  pos[n*3]=p.x;pos[n*3+1]=ground(p)+h;pos[n*3+2]=p.z;
  color[n*4]=c[0];color[n*4+1]=c[1];color[n*4+2]=c[2];color[n*4+3]=a;n++;
}
function strip(p:Point,q:Point,w:number,h:number,c:Tint,a:number,y=h){
  const s=w/(Math.hypot(q.x-p.x,q.z-p.z)||1),x=(q.z-p.z)*s,z=(p.x-q.x)*s;
  const l={x:p.x-x,z:p.z-z},r={x:p.x+x,z:p.z+z},u={x:q.x-x,z:q.z-z},v={x:q.x+x,z:q.z+z};
  vertex(l,h,c,a);vertex(r,h,c,a);vertex(v,y,c,a);
  vertex(l,h,c,a);vertex(u,y,c,a);vertex(v,y,c,a);
}
const polar=(p:Point,r:number,t:number)=>({x:p.x+r*Math.cos(t),z:p.z+r*Math.sin(t)});
function ring(p:Point,r:number,h=.08,c:Tint=ice,a=.9,k=36,w=.045){
  for(let i=0;i<k;i++)strip(polar(p,r,tau*i/k),polar(p,r,tau*(i+1)/k),w,h,c,a);
}
function shard(p:Point,r:number,h:number,lean=.12,base=.045){
  const top={x:p.x+lean,z:p.z+lean*.6};
  for(let i=0;i<5;i++){
    vertex(polar(p,r,tau*i/5),base,blue,.74);
    vertex(polar(p,r,tau*(i+1)/5),base,ice,.54);
    vertex(top,h+base,i%2?white:ice,.98);
  }
}
const offset=(a:Aim,d:number,u=0,p=a.from)=>({x:p.x+a.dir.x*d-a.dir.z*u,z:p.z+a.dir.z*d+a.dir.x*u});
function guide(a:Aim){
  const {id,from,at,dir}=a,c=id>=181?gold:ice;
  if(id===185){
    const angle=Math.atan2(dir.z,dir.x),w=35*Math.PI/180;
    for(let i=0;i<24;i++)strip(polar(from,14,angle-w+w*i/12),polar(from,14,angle-w+w*(i+1)/12),.05,.09,c,.8);
    for(const sign of [-1,1])strip(from,polar(from,14,angle+sign*w),.035,.09,c,.65);
  } else if(id===188||id===168){
    const w=id===188?5:2.5;
    strip(offset(a,0,-w,at),offset(a,0,w,at),.07,.08,c,.85);
  } else if(id===167||id===183){
    strip(from,id===167?offset(a,-3):offset(a,0,3*a.side),.06,.12,c,.8);
  } else if([165,169,171,174,175,181,193].includes(id)){
    const widths:Record<number,number>={171:2.5,174:3,175:5,193:1.5};
    const end=id===169?ArcField.aim(id,from,at,Math.atan2(dir.x,dir.z)).at:at;
    const length=Math.hypot(end.x-from.x,end.z-from.z);
    for(const s of [-1,1]){
      const edge=(i:number)=>offset(a,i*length/12,s*(id===169?ArcField.halfWidth(i/12):widths[id]||.12));
      for(let i=0;i<12;i++)strip(edge(i),edge(i+1),.025,.1,c,.65);
    }
  } else {
    const r=id===173||id===170?ArcField.aim(id,from,at,Math.atan2(dir.x,dir.z)).radius:FrostFlame.radius[id];
    ring(at,r||.8,.09,c,.76);
    if(a.target)ring(a.target,.65,.24,white,.82,6);
  }
}
const effects:{a:Aim,at:Point,start:number,duration:number,impact:boolean}[]=[];
function fx(id:number,a:Aim,at?:Point){
  if([169,170,173,176,178].includes(id))return;
  if(at&&(id===165||id===179)){
    const flight=effects.find(e=>e.a===a);if(flight)flight.duration=0;
  }
  const duration=at?24:({165:45,166:20,167:38,171:67,174:55,175:170,179:36} as Record<number,number>)[id]||26;
  effects.push({a,at:at?{x:at.x,z:at.z}:a.at,start:time,duration,impact:!!at});
}
function tick(){time++;for(let i=effects.length-1;i>=0;i--)if(time-effects[i].start>=effects[i].duration)effects.splice(i,1);}
function draw(a:Aim|null,state:any){
  n=0;
  if(a&&playing)guide(a);
  if(state){
    const {snow,mirror,mark,bond,wedge,palaces,chained}=state;
    if(snow){
      ring(snow.at,2.5);
      for(let i=0;i<16;i++)shard(polar(snow.at,1.65*(i%4)/3,i*2.4),.62,.76-i%4*.12);
    }
    if(mirror){
      const l=offset(mirror,0,-2.5,mirror.at),r=offset(mirror,0,2.5,mirror.at);
      for(const p of [l,r])shard(p,.12,2.6);
      for(const h of [.08,2.5])strip(l,r,.065,h,white,.9);
      vertex(l,.1,blue,.48);vertex(r,.1,ice,.4);vertex(l,2.5,ice,.2);
      vertex(l,2.5,ice,.2);vertex(r,.1,ice,.4);vertex(r,2.5,white,.32);
    }
    if(mark){
      const h=(InvasionRules.KINDS[mark.kind].height||1)+.38;
      for(let j=0;j<6;j++)strip(mark,polar(mark,.57,j*tau/6+time*.01),.055,h,white,1,h+.12);
      shard(mark,.15,.4,0,h-.25);
      if(mark.act==='windup'){
        const q=polar(mark,mark.len||6,Math.PI/2-mark.face);
        strip(mark,q,.065,.2,white,.8);
        for(const sign of [-1,1])strip(q,polar(q,1,-Math.PI/2-mark.face+sign*.55),.09,.2,white,.85);
      }
    }
    if(wedge)shard(wedge,.32,1.6,-.2);
    if(bond){
      const [u,v]=bond,p=(i:number)=>({x:u.x+(v.x-u.x)*i/16,z:u.z+(v.z-u.z)*i/16});
      for(let i=0;i<16;i+=2)strip(p(i),p(i+1),.045,.95,white,.94);
    }
    for(const f of chained)ring(f,.85,.35,white,.7,8);
    for(const {a,seen} of palaces){
      ring(a.at,6,.15,ice,.72,8);
      for(let i=0;i<8;i++){
        const p=polar(a.at,6,tau*i/8);
        shard(p,.42,3.8,.04);if(i>=seen.size)ring(p,.65,2.8,white,.87,6);
      }
    }
  }
  for(const e of effects){
    const t=time-e.start,u=t/(e.duration||1),{a,at}=e,id=a.id;
    if(e.impact){
      ring(at,(id===172?2.5:1.4)*Math.sqrt(u),.22,white,1-u,16,.1);
      for(let j=0;j<8;j++)shard(polar(at,u*1.5,tau*j/8),.12*(1-u),.6*(1-u),.2,u*(1-u)*3);
    } else if(id===165||id===179){
      const d=t*(id===165?.4:.5);
      strip(offset(a,Math.max(0,d-2)),offset(a,d+.3),.075,1.1,white,1);
      for(let i=0;i<5;i++)shard(offset(a,d-i*.52,Math.sin(i*9)*.13),.09,.28,.08,.96);
    } else if(id===167){
      for(let i=0;i<6;i++)if(i*2<=t)ring(offset(a,-i*.52,i%2?.2:-.2),.25,.14,ice,1-u,6,.12);
    } else if([171,174,175].includes(id)){
      const rows=id===175?3:1;
      for(let row=0;row<rows;row++){
        const age=t-row*36;
        if(age<0)continue;
        const x=id===175?[-3,3,0][row]:0;
        for(let j=0;j<18;j++){
          const p=id===171?offset(a,Math.min(t/6,10),j*5/17-2.5):
            offset(a,(j+.5)*(id===175?1:.9),x+(j%2?1:-1)*(id===174?Math.max(.1,Math.min(2.8,(age-23)*.14)):.7));
          const h=id===171?1.9:Math.min(2.85,Math.max(.12,(age-(id===174?23:30))*.48));
          shard(p,id===171?.45:.72,h*Math.min(1,(e.duration-t)/13),Math.sin(j*35)*.42);
        }
      }
    } else if(id===166||id===177){
      const p=a.target||at;
      ring(p,.35+1.45*Math.max(0,1-t/12),.2+u*.6,white,1-u,id===166?6:28,.08);
    }
  }
  if(!mesh&&!n)return;
  if(!mesh)init();
  if(!mesh.parent)scene.add(mesh);
  mesh.visible=n>0;
  if(n){mesh.geometry.setDrawRange(0,n);mesh.geometry.attributes.position.needsUpdate=mesh.geometry.attributes.color.needsUpdate=true;}
}
function reset(){time=0;effects.length=0;if(mesh){mesh.visible=false;mesh.removeFromParent();}}
export default {fx,draw,reset,tick,hide(){if(mesh)mesh.visible=false;}};
