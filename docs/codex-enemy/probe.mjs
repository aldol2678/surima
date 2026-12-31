// Node practice catalogue. These entries do not assert field availability.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const read = async k => (await import(pathToFileURL(resolve('src/'+k+'.ts')).href)).default;
const [B,F,E,T] = await Promise.all(['bestiary','field-rules','enemy-sense','terrain-rules'].map(read));
assert.equal(B.practiceMode,true);
assert.equal(typeof E.createSense,'function');
assert.equal(typeof T.create,'function');
const roster=Object.entries({'001':'weave','029':'hop','057':'cover','031':'veil','058':'jet'}).map(([id,skill])=>{
  const key='isle-'+id;
  const b=B.byKind[key];
  assert.equal(b.skill,skill);
  assert.equal(b.region,id==='001'?'valley':'wetland');
  assert.equal(b.speed===0,id==='058');
  assert.ok(F.KINDS[key]);
  return Object.fromEntries(['id','key','name','region','skill','hp','speed','radius','damage','windup','rest','hits','leash'].map(k=>[k,b[k]]));
});
console.log(JSON.stringify({mode:'node-practice',attackers:F.ATTACKERS,firstGap:F.FIRST_GAP,terrainLimit:T.limit,roster},null,2));
