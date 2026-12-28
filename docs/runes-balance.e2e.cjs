// Run in a new profile. Test the same control flow and renderer as the preview.
const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 try{
 const p=await B.open(b,srv.url,{fieldOnly:true,touch:true,vp:{width:390,height:844}});
 const res=await p.evaluate(()=>{
  enterField();__T.frames(5);playing=false;RuneLab.open('menu');
  const q=id=>document.getElementById('rl-'+id);
  const old=[mana,FieldView.field.time,JSON.stringify(shopSave())];
  const results=[];
  function example(m,g,h,mode,c) {
   for(const [i,v] of [m,g,h].entries()){
    document.querySelector('[data-step="'+i+'"]').click();
    document.querySelector('[data-option="'+v+'"]').click();
   }
   q('foes').value=mode;q('charge').value=c;q('sim').click();
   for(let j=0;j<79;j++)__frame(100);
   results.push([q('score').textContent,+q('n0').textContent,+q('n1').textContent,q('guide').textContent]);
  }
  example(0,6,3,0,3);example(0,6,3,0,4);example(0,3,3,0,0);example(0,3,3,3,0);
  example(2,0,1,4,0);example(3,2,3,4,0);example(0,0,3,2,0);
  const clean=JSON.stringify(old)===JSON.stringify([mana,FieldView.field.time,JSON.stringify(shopSave())]);
  q('close').click();playing=true;
  const E=RuneField.engine, V=FieldView;
  let notify=0,give=0,original=V.tell,refund=V.refundRune;
  V.tell=(s,...args)=>{if(s.includes('원소 반응'))notify++;return original.call(V,s,...args)};
  V.refundRune=n=>{give+=n;refund(n)};
  const f=run.foes[0],a={x:f.x,z:f.z},origin={x:f.x-9,z:f.z};
  const fake={plan:loadout[0]};
  mana=70;f.hp=f.max=10000;
  E.fire(origin,a,[4,6,4],0,60,1,fake);
  for(let n=0;n<45;n++)RuneField.step(1/60);
  const first=[give,mana,E.marks.length];
  E.fire(origin,a,[4,6,4],1,60,1,fake);
  for(let n=0;n<45;n++)RuneField.step(1/60);
  const second=[give,mana,notify,E.marks.length];
  const batches=()=>scene.children.filter(q=>q.name.startsWith('RuneBatch-')&&q.visible).map(q=>[q.name,q.count]);
  __draw(); const during=batches();
  mana=V.maxMana();E.fire(origin,a,[7,6,4],0,60,1,fake);RuneField.step(1/60);
  const capped=mana===V.maxMana();
  RuneField.reset();__draw();return {results,clean,first,second,capped,during,after:batches()};
 });
 console.log(JSON.stringify(res));
 const t=res.results;
 assert(res.clean&&res.capped);
 assert.match(t[0][0],/마력 1 회복/);assert.equal(t[0][1],35.9);assert.equal(t[0][2],12);
 assert.match(t[1][0],/미발동/);assert.equal(t[1][1],0);assert.equal(t[2][1],0);assert(t[3][1]>0);
 assert.match(t[4][3],/귀환/);assert(t[4][1]>0);assert.match(t[5][3],/3m/);assert(t[5][1]>0);assert.equal(t[6][1],153.6);
 assert.deepEqual(res.first,[1,71,3]);assert.deepEqual(res.second,[2,72,1,3]);
 assert(res.during.length>0&&res.during.length<=4);assert.equal(res.after.length,0);
 assert.deepEqual(p.logs.filter(x=>/pageerror|GL_INVALID|WebGLProgram.*Error|SHADER_ERROR|VALIDATE_STATUS/i.test(x)),[]);
 console.log('PASS M3.1–M3.3');
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
