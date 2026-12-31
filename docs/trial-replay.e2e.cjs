// Supplemental replay through the deployed editor and six-tick button. Not a real-device run.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const inputs=require(path.resolve(process.argv[2],'qa/cases.json'));
const out=process.argv[3], origin=process.env.PREVIEW_URL;
assert.equal(origin,'https://surima-m34-trials-preview.aldol-lab.workers.dev');
(async()=>{
  const b=await require('./trial-browser.cjs')();
  try{
    const p=await b.newPage({viewport:{width:360,height:780},deviceScaleFactor:3,isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(origin+'/?runes=1',{timeout:60000});
    const sha=await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(location.href)).arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join(''));
    assert.equal(sha,require('node:crypto').createHash('sha256').update(fs.readFileSync('index.html')).digest('hex'));
    await p.tap('#field-btn');await p.tap('#rl-trials');
    const rows=[];
    for(const {id,win,...input} of inputs){
      const result=await p.evaluate(c=>{
        const q=k=>document.getElementById('tr-'+k),tap=k=>q(k).click();
        const pick=(k,v)=>{q(k).value=String(v);q(k).dispatchEvent(new Event('change',{bubbles:true}))};
        document.querySelector('[data-trial='+c.scene+']').click();
        function set(r,charge,aim){
          r.forEach((v,i)=>pick('axis'+i,v));pick('charge',charge??1);
          const current=q('guide').innerText.match(/\(([-\d.]+), ([-\d.]+)\)/).slice(1).map(Number);
          for(const i of [0,1]){
            const delta=aim[i]-current[i],dir=i?(delta>0?'Down':'Up'):(delta>0?'Right':'Left');
            for(let j=0;j<Math.abs(delta);j++)
              q('map').dispatchEvent(new KeyboardEvent('keydown',{key:'Arrow'+dir,bubbles:true}));
          }
        }
        const aim=c.aim??[c.scene==='pierce'?5:9,0];
        set(c.a,c.charge,aim);
        if(c.b){tap('slotB');set(c.b,c.chargeB,c.aimB??aim);pick('gap',c.gap??60);}
        for(let i=0;i<100&&!q('result');i++)tap('next');
        const report=q('result'), stats=Array.from(report.querySelectorAll('.tr-stats b'),e=>e.innerText);
        const result={win:report.querySelector('strong').innerText==='성공',summary:report.querySelector('.tr-result b').innerText,
          tip:report.querySelector('.tr-tip').innerText,damage:+stats[2],first:stats[1],net:+stats[3]};
        tap('back');
        return result;
      },input);
      assert.equal(result.win,win,id);rows.push({id,...result});
    }
    const actual=JSON.parse(fs.readFileSync(path.join(out,'actual.json')));
    for(const row of rows){
      const a=actual.find(e=>e.id===row.id);
      assert.equal(a.summary,row.summary);assert.equal(+a.damage.toFixed(2),row.damage,row.id);
      assert.equal(a.net,row.net);assert.equal(a.firstTick?+((a.firstTick/60).toFixed(2))+'초':'없음',row.first);
      assert.equal(a.tip,row.tip);
    }
    fs.writeFileSync(path.join(out,'ui-24.json'),JSON.stringify(rows,null,2));
    console.log('PASS',rows.length,'deployed UI cases',sha);
    await p.tap('[data-trial=free]');await p.tap('#tr-setup summary');
    await p.selectOption('#tr-count','32');await p.selectOption('#tr-axis1','4');await p.selectOption('#tr-axis3','4');
    await p.selectOption('#tr-casts','2');await p.tap('#tr-setup summary');await p.tap('#tr-slotB');
    await p.tap('#tr-setup summary');await p.selectOption('#tr-axis0','1');await p.tap('#tr-setup summary');
    await p.tap('#tr-start');await p.waitForTimeout(1100);await p.screenshot({path:path.join(out,'remote/360x780-dpr3.png')});
    await p.waitForSelector('#tr-result');await p.tap('#tr-retry');await p.tap('#tr-exit');
    await p.waitForSelector('#rl-trials');await p.tap('#rl-close');
    await p.waitForFunction(()=>playing&&FieldView.on&&!RuneLab.active);
    assert.deepEqual(errors,[]);console.log('PASS emulated 360x780 @3x 32 targets split circle, retry, close');
  }finally{await b.close();}
})().catch(e=>{console.error(e.message.slice(0,400),e.stack.split('\n').filter(s=>s.includes(' at ')).slice(-5));process.exitCode=1});
