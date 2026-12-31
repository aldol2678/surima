import fs from 'node:fs';
import assert from 'node:assert/strict';
const required=JSON.parse(fs.readFileSync(new URL('./acceptance.json',import.meta.url),'utf8'));
const ids=required.map(x=>x.id);
assert.equal(new Set(ids).size,ids.length);
if(!process.argv[2]){
 console.log(JSON.stringify(required.map(({id})=>({id,status:'NOT_RUN',evidence:'',note:'실행 전'})),null,2));
}else{
 const rows=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 assert.deepEqual(rows.map(r=>r.id).sort(),[...ids].sort(),'Missing, duplicate or unknown ID');
 const counts={PASS:0,FAIL:0,BLOCKED:0,NOT_RUN:0};
 for(const r of rows){
   assert.ok(Object.hasOwn(counts,r.status),r.id);
   assert.ok(typeof r.note==='string' && typeof r.evidence==='string',r.id);
   if(['PASS','FAIL'].includes(r.status))assert.ok(r.evidence.trim(),r.id+' needs evidence');
   if(r.status!=='PASS')assert.ok(r.note.trim(),r.id+' needs reason');
   counts[r.status]++;
 }
 console.log(JSON.stringify(counts));
 if(counts.PASS!==ids.length)process.exitCode=2;
}
