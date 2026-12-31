import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const input=join(import.meta.dirname,process.argv[2]||'index.html')
const bytes=readFileSync(input)
const sha256=createHash('sha256').update(bytes).digest('hex')
const logs=[]
const server=createServer((req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(bytes)
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH})
const out=join(import.meta.dirname,'.runs')
mkdirSync(out,{recursive:true})
try{
  for(const [width,height,local] of [[1280,720,true],[390,844,false],[844,390,false],[360,800,true]]){
    const touch=width<1000
    const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:local})
    const p=await context.newPage(), errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('file:'))errors.push(r.url())})
    const tap=selector=>touch?p.locator(selector).first().tap():p.locator(selector).first().click()
    const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'가로 넘침 '+width)
    await p.goto(local?pathToFileURL(input).href:url)
    await context.setOffline(true)
    await p.locator('.row').first().waitFor({timeout:15000})
    await fit()
    await p.screenshot({path:join(out,width+'.png')})
    assert.equal(await p.locator('.row').count(),196)
    await p.selectOption('#status',{label:'기본 피해 0'})
    assert.equal(await p.locator('.row').count(),95)
    await tap('#reset')
    for(const [id,label] of Object.entries({job:'빙결술사',circle:'5서클',role:'공격',count:'5마리',env:'건조',level:'필드 입력'}))
      await p.selectOption('#'+id,{label})
    await p.fill('#q','169')
    assert.equal(await p.locator('.row').count(),1)
    await tap('[data-id="s169"]')
    assert.match(await p.innerText('#detail'),/블리자드/)
    await tap('summary')
    await fit()
    await p.selectOption('#scenario',{value:'first.s169.37'})
    assert.match(await p.innerText('.timeline'),/123틱/)
    for(const ext of ['json','csv']){
      const [file]=await Promise.all([p.waitForEvent('download'),tap('#'+ext)])
      const text=readFileSync(await file.path(),'utf8')
      if(ext==='json')assert.equal(JSON.parse(text)[0].id,'s169')
      else assert.match(text,/s169/)
    }
    await tap('#compare')
    await tap('#focus')
    assert.match(await p.innerText('#diff'),/물보라/)
    assert.match(await p.innerText('#diff'),/바람칼/)
    await fit()
    await tap('[data-page="2"]')
    assert.equal(await p.locator('#combo option').count(),126)
    await p.selectOption('#combo','1')
    await p.selectOption('#order','1')
    await fit()
    await tap('[data-page="3"]')
    await p.selectOption('#fixture',{value:'twins.s185-s192-s194.37'})
    assert.match(await p.innerText('#fixtureBody'),/105/)
    await fit()
    await tap('[data-page="4"]')
    await p.fill('#case','first.s196.37')
    await tap('#find button')
    assert.match(await p.innerText('#found'),/실패/)
    await fit()
    assert.deepEqual(errors,[])
    logs.push({width,height,touch,entry:local?'file':'localhost',offline:true,rows:196,zero:95,
      filters:6,timeline:true,exports:['csv','json'],compare:true,books:126,errors})
    console.log(width,height,'PASS')
    await context.close()
  }
  writeFileSync(join(out,'ui-'+(process.argv[2]||'index.html')+'.json'),JSON.stringify({sha256,chrome:browser.version(),logs},null,2)+'\n')
}finally{await browser.close();server.close()}
