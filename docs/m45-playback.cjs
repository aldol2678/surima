// Validate the rendered laboratory results under different frame batches, including
// low FX. Playwright's normal clock and real controls are covered in m45-ui.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),B=require('./invasion.bot.js');
const hash=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
(async()=>{
  const browser=await require('./trial-browser.cjs')(),srv=await B.serve({fieldOnly:true});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(srv.url+'?runes=1&trial=links&p=1',{timeout:90000});
    await p.tap('#field-btn',{timeout:90000});await p.waitForSelector('#cl-start',{timeout:90000});
    console.log(browser.version(),'sha256',hash(fs.readFileSync('index.html')));
    for(let n=1;n<=6;n++){
      const rows=await p.evaluate(n=>{
        const find=id=>document.getElementById('cl-'+id), click=id=>find(id).click();
        const text=id=>find(id).textContent;
        function run(rate,particles){
          const preset=find('preset');
          preset.value=n;preset.dispatchEvent(new Event('change',{bubbles:true}));
          if(text('rate')!==(rate===.25?'0.25×':'1×'))click('rate');
          gfx.particles=particles;
          click(rate==='step'?'next':'start');
          let now=performance.now();
          for(let i=0;i<800&&!find('edit');i++){
            if(rate==='step')click('next');
            else RuneLab.frame(now+=100);
          }
          if(!find('edit'))throw Error('Playback stalled');
          return {clock:text('clock'),live:text('live'),events:text('events'),summary:text('summary'),
            stats:text('result'),map:find('map').toDataURL()};
        }
        const previous=gfx.particles;
        try{return [run(1,1),run(.25,1),run('step',1),run(1,0)];}
        finally{gfx.particles=previous;}
      },n);
      rows.forEach(row=>row.map=hash(row.map));
      for(const row of rows.slice(1))assert.deepEqual(row,rows[0]);
      console.log(JSON.stringify({n,rates:['1×','0.25×','6 ticks','1× FX off'],...rows[0]}));
    }
    assert.deepEqual(errors,[]);
    console.log('D14 D15 PASS');
  }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e.stack.slice(0,1200));process.exitCode=1;});
