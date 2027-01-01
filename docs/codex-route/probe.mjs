// Run from the field checkout. No file writes. Timing is deliberately excluded.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read = async k => (await import(pathToFileURL(resolve('src/'+k+'.ts')).href)).default;
const [F,M,R] = await Promise.all(['field-rules','minimap-rules','route-rules'].map(read));
const grid = R.survey({...F,AREA:M.AREA});
const hash = x => createHash('sha256').update(x).digest('hex');
const destinations = {stall:F.STALL,ruin:F.MARKS.ruin,tree:F.MARKS.tree,ring:F.MARKS.ring,camp:F.SPOTS[0],blocked:F.TREE,far:{x:900,z:900}};
const routes = {};
for (const [id,p] of Object.entries(destinations)) {
  const f=R.toward(grid,p.x,p.z);
  if(id==='far'){assert.equal(f,null); routes[id]=null; continue;}
  assert.ok(f,id);
  const r=R.path(f,F.START.x,F.START.z);
  if(id!=='blocked')assert.ok(r,id);
  routes[id]={target:f.to,flow:hash(f.far),path:r?hash(JSON.stringify(r)):null,metres:r?.length??null};
}
assert.equal(grid.cost.length,grid.w*grid.h);
assert.ok(grid.cost.every(Number.isFinite));
console.log(JSON.stringify({step:R.STEP,w:grid.w,h:grid.h,x0:grid.x0,z0:grid.z0,open:grid.cost.filter(x=>x>0).length,
  segments:F.PATHS.reduce((s,p)=>s+p.length-1,0),grid:hash(grid.cost),routes},null,2));
