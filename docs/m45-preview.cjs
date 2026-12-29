// Restrict every check to the independent Worker. No account or save data.
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const base='https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/';
const digest=data=>createHash('sha256').update(data).digest('hex');
const expected=digest(fs.readFileSync('index.html'));
async function check(path,method='GET',status=200) {
 const response=await fetch(base+path,{method,redirect:'manual'});
 const {headers}=response;
 const info={path,method,status:response.status,revision:headers.get('x-surima-revision'),
  type:headers.get('content-type'),bytes:headers.get('content-length')};
 assert.equal(response.status,status,JSON.stringify(info));
 assert.equal(headers.get('x-surima-edition'),'m45-preview');
 if(process.argv[2])assert.equal(info.revision,process.argv[2]);
 if(path.startsWith('music/')){
  const entry=require('./m5-qa/manifest.json')['/'+path];
  info.etag=headers.get('etag');
  assert.equal(info.etag,JSON.stringify(entry.hash));
  assert.equal(fs.statSync(path).size,entry.size);
  assert.match(info.type,/^audio\//);
 }else if(status===200){
  assert.match(info.type,/^text\/html/);
  if(method==='GET'){
   info.sha256=digest(Buffer.from(await response.arrayBuffer()));
   assert.equal(info.sha256,expected);
  }
 }
 console.log(JSON.stringify(info));
}
(async()=>{
 for(const path of ['','index.html','?runes=1','?runes=1&trial=free','?runes=1&trial=links&p=1','?runes=1&trial=links&p=5','?runes=1&trial=links&p=6'])await check(path);
 for(const file of fs.readdirSync('music'))await check('music/'+file,'HEAD');
 await check('','HEAD');await check('missing','GET',404);await check('','POST',405);
 console.log('PASS independent preview');
})().catch(e=>{console.error(e);process.exitCode=1;});
