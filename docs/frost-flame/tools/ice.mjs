// No checkout, no network, no writes to either git tree. Use an absent destination outside the repository.
import {readFileSync,existsSync,realpathSync,mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve,dirname,sep} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [mode,input,output]=process.argv.slice(2)
assert.ok(['git','dir'].includes(mode)&&input,'node ice.mjs git|dir REPO_OR_REFERENCE [NEW_STAGING_DIR]')
const root=realpathSync(input)
const m=JSON.parse(readFileSync(new URL('../data/ice-files.json',import.meta.url)))
assert.match(m.commit,/^[a-f0-9]{40}$/)
const files=new Map()
for(const [file,h] of Object.entries(m.sha256)){
 assert.match(file,/^src\/(arc-[\w-]+\.ts|shaders\/(arc|prison|glacier)-[\w-]+\.glsl)$/)
 const buf=mode==='git'?execFileSync('git',['-C',root,'show',m.commit+':'+file]):readFileSync(join(root,file))
 assert.equal(createHash('sha256').update(buf).digest('hex'),h,'source changed: '+file)
 files.set(file,buf)
}
assert.equal(files.size,42)
for(const [path,b] of files) if(path.endsWith('.ts')){
 for(const match of b.toString().matchAll(/from\s+['"]\.\/([^'"]+)['"]/g)){
  let dep='src/'+match[1]
  assert.ok(files.has(dep)||['src/shaders/fx-warn.glsl','src/dig-rules.ts'].includes(dep),path+' -> '+dep)
 }
}
if(output){
 const dest=resolve(output), physical=join(realpathSync(dirname(dest)),dest.split(sep).at(-1))
 assert.ok(!existsSync(dest)&&physical!==root&&!physical.startsWith(root+sep),'new staging directory outside source required')
 mkdirSync(dest)
 for(const [path,b] of files){const f=join(dest,path);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,b,{flag:'wx'})}
}
console.log(JSON.stringify({mode,commit:m.commit,verified:files.size,staged:!!output}))
