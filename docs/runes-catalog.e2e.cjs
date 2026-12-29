const assert=require('node:assert/strict'),B=require('./invasion.bot.js');
(async()=>{
 const b=await B.launch(process.env.QA_CHROMIUM),srv=await B.serve({fieldOnly:true});
 try{
 const p=await B.open(b,srv.url,{fieldOnly:true,touch:true,vp:{width:390,height:844}});
 const results=await p.evaluate(()=>{
   enterField();__T.frames(5);playing=false;RuneLab.open('menu');
   const q=id=>document.getElementById('rl-'+id);
   const snap=()=>JSON.stringify([shopSave(),mana,FieldView.field.time,Journey.save()]);
   const base=snap(),catalog=[];
   for(let i=0;i<12;i++){
    q('book').click();document.querySelector('[data-pair="'+i+'"]').click();
    for(let j=0;j<65;j++)__frame(100);
    catalog.push([RuneRules.pairs[i][2],q('score').textContent,+q('n0').textContent]);
   }
   const unchanged=snap()===base;
   const records=q('record').options.length-1;
   document.querySelector('[data-slot="0"]').click();
   document.querySelector('[data-step="1"]').click();
   document.querySelector('[data-option="6"]').click();q('charge').value=2;
   q('sim').click();for(let j=0;j<38;j++)__frame(100);
   const miss=q('score').textContent;
   q('close').click();return {catalog,unchanged,records,miss};
 });
 console.log(JSON.stringify(results));
 assert(results.unchanged);assert.equal(results.records,5);assert.match(results.miss,/미발동/);
 assert(results.catalog.every(([n,s,v])=>s.includes(n)&&v>0));
 assert.deepEqual(p.logs.filter(x=>x.startsWith('pageerror')),[]);console.log('PASS catalog');
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
