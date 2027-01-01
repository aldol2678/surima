// Load the exact old and new HTML under a single local origin, using a disposable save.
const fs=require('node:fs'),assert=require('node:assert/strict'),http=require('node:http');
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const old=process.argv[2] ? fs.readFileSync(process.argv[2]) :
  require('node:child_process').execFileSync('git',['show','46d2bd9219e4122d4482a73dc750530df326a32b:index.html'],{maxBuffer:32*1024*1024});
const build=fs.readFileSync('index.html');
assert.equal(hash(old),'6f3cce8f49cca3b30ca11384e3e2ee80067deae231cd8b0e6344e3e04dc268a0');
const server=http.createServer((req,res)=>{
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
  res.end(req.url.startsWith('/old')?old:build);
});
server.listen(0,'127.0.0.1',async()=>{
  const b=await require('./trial-browser.cjs')();
  try {
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const open=async version=>{
      await p.goto('http://127.0.0.1:'+server.address().port+'/'+version+'?runes=1');
      await p.tap('#field-btn');await p.waitForSelector('#rl-lab[open]');
    };
    const stored=()=>p.evaluate(()=>[localStorage.getItem('surima:rune-loadout:v1'),localStorage.getItem('wizard-sandbox:workshop:v1')]);
    await open('old');
    await p.tap('[data-option="7"]');await p.tap('#rl-equip');await p.evaluate(()=>saveShop());
    const initial=await stored();assert(initial.every(Boolean));
    // #75 already normalizes JSON property order on load. Keep this control in the comparison.
    await open('old');
    const before=await stored();
    assert.deepEqual(before.map(s=>JSON.parse(s)),initial.map(s=>JSON.parse(s)));
    console.log('Control #75 first save → #75 reload. Equal parsed values, hashes',initial.map(hash),before.map(hash));
    await open('m34');
    const migrated=await stored();
    assert.equal(migrated[0],before[0]);
    const original=await p.evaluate(()=>localStorage.getItem('wizard-sandbox:workshop:v1:before-v5'));
    assert.equal(original,before[1]);
    const legacy=JSON.parse(original), current=JSON.parse(migrated[1]);
    assert.equal(legacy.growth.v,4);
    assert.equal(current.growth.v,5);
    assert.deepEqual(current.growth.slotRank,{staff:0,offhand:0,robe:0,gloves:0,boots:0,charm:0});
    for(const [key,v] of Object.entries(legacy.growth)) if(key!=='v')assert.deepEqual(current.growth[key],v);
    assert.deepEqual({...current,growth:legacy.growth},legacy);
    assert.deepEqual(await p.evaluate(()=>loadout[0].runes),[7,0,4]);
    const snap=()=>p.evaluate(()=>JSON.stringify([localStorage,shopSave(),Journey.save(),loadout,FieldView.field.time,
      FieldView.field.hp,mana,FieldView.field.stats,run.stats,FieldView.field.drops,run.foes.map(f=>[f.id,f.hp])]));
    const base=await snap();
    await p.tap('#rl-trials');await p.tap('[data-trial=pierce]');
    await p.tap('#tr-setup summary');await p.selectOption('#tr-axis1','0');await p.selectOption('#tr-axis3','0');
    await p.tap('#tr-setup summary');await p.tap('#tr-start');await p.waitForSelector('#tr-result');
    await p.tap('#tr-exit');await p.waitForSelector('#rl-trials');
    assert.equal(await snap(),base);assert.deepEqual(await stored(),migrated);
    // 구버전은 v5를 읽지 못한다. 격리한 시험 원본만 복원한 뒤 다시 연다.
    await p.evaluate(raw=>localStorage.setItem('wizard-sandbox:workshop:v1',raw),original);
    await open('old');assert.deepEqual(await stored(),before);
    assert.deepEqual(await p.evaluate(()=>loadout[0].runes),[7,0,4]);
    console.log('PASS #75 → M3.4 → #75 same-origin round trip',hash(old),hash(build),
      'runes/workshop hashes',before.map(hash),'paused snapshot',hash(base));
  } finally {await b.close();server.close()}
});
