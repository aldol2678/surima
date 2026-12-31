// info: generate a static build-info.json to stdout. verify: two read-only HTTP GETs.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const [mode,repo,expected,url]=process.argv.slice(2)
assert.ok(['info','verify'].includes(mode)&&repo&&expected,'node preview.mjs info|verify FIELD_DIR DRAFT_HEAD_SHA [HTTPS_PREVIEW_ORIGIN]')
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim()
const hash=b=>createHash('sha256').update(b).digest('hex')
assert.match(expected,/^[a-f0-9]{40}$/)
assert.equal(git('rev-parse','HEAD'),expected,'Draft PR HEAD mismatch')
assert.equal(git('status','--porcelain','--untracked-files=no'),'','tracked files are dirty')
const local=readFileSync(join(repo,'index.html'))
const info={commit:expected,indexSha256:hash(local),indexBytes:local.length}
if(mode==='info')console.log(JSON.stringify(info,null,2))
else{
 const base=new URL(url)
 assert.ok(base.pathname==='/'&&!base.username&&!base.password&&!base.search&&!base.hash)
 assert.ok(base.protocol==='https:'||['localhost','127.0.0.1'].includes(base.hostname)&&base.protocol==='http:')
 const get=async(path,kind)=>{
  const u=new URL(path,base)
  u.searchParams.set('build',expected.slice(0,12))
  const r=await fetch(u,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)})
  assert.equal(r.status,200)
  assert.match(r.headers.get('content-type')||'',kind)
  return Buffer.from(await r.arrayBuffer())
 }
 const meta=JSON.parse((await get('/build-info.json',/application\/json/i)).toString())
 for(const [k,v] of Object.entries(info))assert.equal(meta[k],v,'deployed metadata mismatch: '+k)
 const served=await get('/',/text\/html/i)
 assert.equal(served.length,info.indexBytes)
 assert.equal(hash(served),info.indexSha256,'deployed index bytes differ')
 console.log(JSON.stringify({origin:base.origin,...info,byteMatch:true,scope:'HTTP only, browser checks still required'}))
}
