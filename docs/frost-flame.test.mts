// node docs/frost-flame.test.mts
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import Frost from '../src/frost-rules.ts';
import I from '../invasion-rules.js';
import Field from '../src/field-rules.ts';
import Growth from '../src/growth-rules.ts';
import Flame from '../src/flame-rules.ts';
const read=(name:string)=>JSON.parse(readFileSync(new URL('../src/'+name+'.json',import.meta.url),'utf8'));
const data=read('growth');
const spells=data.spells.slice(164);
test('기존 164종 뒤에 전직별 16종, 4칸과 전수·대가·구판 저장',()=>{
  assert.deepEqual(spells.map(s=>s.id),Array.from({length:32},(_,i)=>'s'+(165+i)));
  const rules=Growth.create(data,read('equipment'));
  for(const job of ['frost-mage','flame-mage']){
    const list=spells.filter(s=>s.class===job);
    assert.equal(list.length,16);
    assert.ok(list.every(s=>s.recipe===null));
    for(const path of data.branches.filter(p=>p.class===job)){
      const g=rules.fresh();g.xp10=data.levels.at(-1)*10;
      for(let i=1;i<=9;i++){
        if(i>1)assert.equal(rules.apply(g,'promote',i===6?path.id:undefined),'');
        if(i===3)assert.equal(rules.apply(g,'job',job),'');
        if(i===6){
          const skill=list.find(s=>s.access==='mentor');
          assert.ok(!rules.available(g).some(s=>s.id===skill.id));
          assert.equal(rules.apply(g,'learn',skill.id),'');
        }
        assert.equal(g.bookSlots.length,4);
        assert.equal(rules.available(g).filter(s=>s.class===job).length,[0,0,0,3,4,5,8,9,10,11][i]);
        assert.deepEqual(rules.clean(JSON.parse(JSON.stringify(g))),g);
      }
    }
  }
  for(let i=1;i<=9;i++){
    const g=rules.fresh();
    if(i>1)assert.equal(rules.apply(g,'preview',i),'');
    assert.equal(rules.clean(JSON.parse(JSON.stringify(g)))?.circle,i);
    assert.equal(rules.clean({...g,bookSlots:['s999',null,null,null]}),null);
  }
});
const foe=(x=0,z=6,id=1)=>({id,x,z,hp:1000,wet:0,nip:0,chill:0,thaw:0,frozen:0,daze:0,act:'chase',kind:'horn',t:0,dead:false,boss:false,retreating:false});
function battle(...foes:ReturnType<typeof foe>[]){
  const hits:number[][]=[];let now=0,wall=false;
  const ice=Frost.create({
    foes:()=>foes.filter(f=>!f.dead),boss:f=>f.boss,radius:()=>.5,clear:()=>!wall,fx:()=>{},step:()=>{},
    hit(f,n,id){hits.push([now,id,f.id,n]);f.hp-=n;},
    push(f,x,z){if(!wall){f.x+=x;f.z+=z;}},
    cold(f,react){f.chill++;if(react&&(f.wet||f.nip>.5)&&!f.thaw&&!f.boss)f.frozen=1.8;},
    interrupt(f){if(f.act!=='windup'||f.boss)return false;f.act='rest';return true;}
  });
  function cast(id:number,f=foes[0],at={x:0,z:6},arc?:any){
    const a={id,from:{x:0,z:0},dir:{x:0,z:1},at,target:f,damage:spells[id-165].damage,side:1 as const};
    const why=ice.check(a);if(!why)ice.cast(a,arc);return !why;
  }
  function step(n:number,fps=60){
    const dt=60/fps;
    for(let i=0;i<n;i+=dt)for(let j=0;j<Math.min(dt,n-i);j++){now++;ice.tick();}
  }
  return {ice,hits,cast,step,hide(v=true){wall=v;}};
}
test('서리 바늘, 매듭 · 벽과 거리 재확인, 원본 냉기 0.49/0.50/0.51, 면역',()=>{
  const f=foe(), b=battle(f);b.cast(165);b.hide();b.step(45);assert.equal(f.hp,1000);
  b.hide(false);b.cast(166);f.z=17;b.step(12);assert.equal(f.hp,1000);
  const field=Field.createField(),run=I.createRun(1,{range:true});
  field.fill(run);field.step(1/60,run,{x:0,y:0,z:110});
  const enemy=field.packs[1].foes[0];
  for(const [nip,wet,thaw,freeze] of [[.49,0,0,0],[.50,0,0,0],[.51,0,0,1],[0,1,0,1],[1,1,3,0]]){
    Object.assign(enemy,{wet,nip,chill:2,thaw,frozen:0,daze:0});
    field.struck(enemy,'ice');
    assert.equal(enemy.frozen,freeze?1.8:0);
    assert.equal(enemy.thaw,freeze?6.8:thaw);
    assert.equal(enemy.chill,freeze?4.8:3);
    if(freeze)assert.equal(enemy.wet,0);
  }
  assert.equal(field.frozen,0);
});
test('거울 서리 · 전면 한 발만 통과 차단, 보스와 뒷면은 제외',()=>{
  const f=foe(),b=battle(f);b.cast(168);
  const s={owner:f,r:.2,x:0,z:5};
  assert.ok(!b.ice.block(s,0,4));f.boss=true;assert.ok(!b.ice.block(s,0,7));f.boss=false;
  assert.ok(b.ice.block(s,0,7));assert.ok(!b.ice.block(s,0,7));
});
test('눈더미 · 교체한 중심만 전진 빙벽으로 소비, 밀침 1회',()=>{
  const f=foe(),boss=foe(1,7,2);boss.boss=true;const b=battle(f,boss);
  b.cast(172,f,{x:4,z:3});b.cast(172,f,{x:0,z:9});b.cast(171);b.step(60);
  assert.equal(b.ice.state().snow,null);assert.equal(f.z,9);assert.equal(f.chill,1);assert.equal(boss.z,7);
  assert.equal(f.hp,972);assert.equal(boss.hp,972);
});
test('세 대형 주문 · 늦은 진입, 이탈, 후방, 틱과 반응 수',()=>{
  for(const fps of [60,30,10]){
    for(const [id,ticks,amount] of [[169,[87,117,147,177,207],75],[170,[52,89,178,251],64],[173,[143,205],80]] as const){
      const a=foe(),b=foe(1,-2,2),c=foe(2,-3,3),x=battle(a,b,c);
      x.cast(id,a,{x:0,z:6},{ticks,covers:(x,z)=>z>=0,advance:()=>{}});
      x.step(120,fps);
      if(id===170){assert.equal(x.ice.slow(a),.65);a.z=12;x.step(1);assert.equal(x.ice.slow(a),1);a.z=6;}
      b.z=6;x.step(280,fps);
      assert.equal(1000-a.hp,amount);assert.equal(c.hp,1000);
      assert.equal(b.hp,id===169?955:id===170?950:920);
      assert.equal(a.chill,id===170?2:1);assert.equal(b.chill,1);
    }
  }
});
test('빙옥 첫 창·폐쇄와 균열 정점만 얼음 반응을 일으킨다',()=>{
  for(const id of [170,173]){
    const dry=foe(),wet=foe(1,6,2),immune=foe(2,6,3);
    wet.wet=immune.wet=3; immune.thaw=5;
    const b=battle(dry,wet,immune), ticks=id===170?[52,89,178,251]:[143,205];
    b.cast(id,dry,{x:0,z:6},{ticks,covers:()=>true,advance:()=>{}});
    b.step(ticks[0]);
    assert.equal(dry.frozen,0);assert.equal(wet.frozen,1.8);assert.equal(immune.frozen,0);
    dry.nip=wet.nip=1;
    wet.frozen=0;wet.thaw=5;
    if(id===170){
      b.step(178-52);
      assert.equal(dry.frozen,1.8);assert.equal(wet.frozen,0);
      dry.frozen=0;
    }
    b.step(id===170?251-178:205-143);
    assert.equal(dry.frozen,0);assert.equal(wet.frozen,0);assert.equal(immune.frozen,0);
    assert.equal(dry.chill,id===170?2:1);
  }
});
test('빙붕과 행진 · 중앙선 고정, 겹친 능선 첫 적중 1회',()=>{
  const a=foe(),b=foe(-1,8,2),x=battle(a,b);x.cast(174);x.step(27);
  assert.equal(a.x,-3);assert.equal(b.x,-4);
  a.x=1;b.x=0;x.cast(175);x.step(145);
  assert.equal(a.hp,625);assert.equal(a.x,0);assert.equal(b.hp,625);
});
test('낙인 · 준비 도중에만 차단, 사슬 1회, 쐐기와 궁전의 시작 이벤트',()=>{
  const a=foe(),b=foe(-1,8,2),x=battle(a,b);
  x.cast(176);assert.equal(x.cast(177),false);a.act='windup';a.boss=true;assert.equal(x.cast(177),false);
  a.boss=false;assert.ok(x.cast(177));assert.equal(a.act,'rest');assert.equal(x.ice.state().mark,null);
  x.cast(176);x.cast(178);b.x=10;x.step(1);assert.equal(x.ice.state().bond,null);
  b.x=2;x.cast(178);a.frozen=1;x.step(2);assert.equal(b.chill,1);a.frozen=0;
  assert.ok(!x.cast(179));a.act='chase';a.retreating=true;a.thaw=3;assert.ok(x.cast(179));x.step(15);
  assert.ok(x.ice.windup(a,true));assert.ok(!x.ice.windup(a,true));assert.equal(a.thaw,3);
  x.cast(179);x.step(260);assert.ok(!x.ice.windup(a,true));
  b.act='windup';x.cast(180);assert.equal(b.hp,1000);assert.ok(x.ice.windup(b,false));assert.ok(!x.ice.windup(b,false));
  assert.equal(b.hp,800);a.boss=true;assert.ok(!x.ice.windup(a,false));
});
test('화염 세션 교체 뒤 예약이 넘어가지 않는다',()=>{
  const f=foe(),hits=[];
  const fresh=()=>Flame.create({foes:()=>[f],clear:()=>true,water:()=>false,boss:()=>false,step:()=>{},hit:(f,n)=>hits.push(n),push:()=>{},burn:()=>{},fx:()=>{}});
  const first=fresh();first.seed(f);first.cast({id:192,target:f,from:{x:0,z:0},at:f,damage:64,dir:{x:0,z:1},side:1});
  const second=fresh();for(let i=0;i<400;i++)second.tick();
  assert.equal(second.mark(f),null);assert.deepEqual(hits,[]);
});

test('뿔멧 AI · 실제 후퇴 중 쐐기 적중, 걷기는 허용하고 돌진 한 번만 봉인',()=>{
  const field=Field.createField(),run=I.createRun(17,{range:true});
  field.fill(run);
  const h=field.packs[1].foes[0];
  const me={x:h.x,y:0,z:h.z-1.6};
  const world={goal:()=>null,strike(){},integrity:()=>1,crush:()=>[],mind:field.mind,move:field.move,knocked:field.knocked};
  run.foes=run.foes.filter(f=>f===h);
  for(const p of field.packs)p.foes=p.foes.filter(f=>f===h);
  const env={
    foes:()=>[h],boss:()=>false,radius:()=>.72,clear:()=>true,fx:()=>{},step:()=>{},cold:()=>{},push:()=>{},
    hit:(f,n)=>run.wound(f,n,'craft',0,0,0),interrupt:()=>false
  };
  const ice=Frost.create(env);let blocks=0;
  field.io.spellWindup=(f,movement)=>{
    if(ice.windup(f,movement)){blocks++;return true;}
    return false;
  };
  function step(){
    ice.tick();field.step(1/60,run,me);run.step(1/60,world);
  }
  function cast(id:number) {
    const l=Frost.dist(me,h);
    const a={id,from:{...me},at:Frost.point(h),dir:{x:(h.x-me.x)/l,z:(h.z-me.z)/l},target:h,
      damage:spells[id-165].damage,side:1 as const};
    assert.equal(ice.check(a),'');ice.cast(a);
  }
  step(); field.struck(h,null);
  for(let i=0;i<120&&!h.retreating;i++)step();
  assert.equal(h.retreating,true);
  cast(176);
  for(let i=0;i<27;i++)step();
  cast(179);
  const old=Frost.dist(me,h);
  for(let i=0;i<90&&!blocks;i++)step();
  assert.equal(h.hp,h.max-54);
  assert.ok(Frost.dist(me,h)>old);
  assert.equal(blocks,1);
  for(let i=0;i<240&&h.act!=='dash';i++)step();
  assert.equal(h.act,'dash');assert.equal(blocks,1);
});
