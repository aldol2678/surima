import test from 'node:test';import assert from 'node:assert/strict';
import * as F from './rules.mts';
import J from '../../src/journey-rules.ts';
test('four existing species, one new bat pending; non-hostile bee and no missing runtime packs',()=>{
 assert.equal(F.SPECIES.length,5);assert.equal(F.SPECIES.filter(x=>x.implemented).length,4);
 assert.equal(F.SPECIES.find(x=>x.id==='049')?.hostile,false);
 assert.equal(F.availablePack('forest.h03.pending'),false);assert.equal(F.PACKS.filter(p=>F.availablePack(p.id)).length,4);
 assert.equal(new Set(F.SPECIES.map(s=>s.key)).size,5);
});
test('ordinary spell can defeat a guarded boss; two direct root breaks also expose it',()=>{
 const s=F.fresh();assert.equal(F.hit(s,100),30);
 assert.ok(F.rootHit(s,0,45));assert.ok(F.rootHit(s,1,45));assert.equal(s.phase,'exposed');assert.equal(F.hit(s,100),100);
 assert.equal(F.rootHit(s,2,45),false);F.advance(s,F.BOSS.exposed,false);assert.equal(s.phase,'recover');
 F.advance(s,F.BOSS.recover,false);assert.deepEqual(s.roots,[45,45,45]);
 assert.ok(F.hit(s,1e6)>0);assert.equal(s.phase,'defeated');
});
test('clear telegraph, danger and safe lanes, no repeated pulse while exposed',()=>{
 const a=F.fresh(),b=F.fresh();assert.equal(F.advance(a,2.2,true),0);assert.equal(a.phase,'windup');
 assert.equal(F.advance(a,1.39,true),0);assert.equal(F.advance(a,.01,true),18);assert.equal(a.phase,'exposed');
 assert.equal(F.advance(a,1,true),0);F.advance(b,2.2,false);assert.equal(F.advance(b,1.4,false),0);assert.equal(b.phase,'exposed');
});
test('defeat stops attack immediately and reward is exactly once; fresh attempt clean',()=>{
 const a=F.fresh();F.advance(a,2.2,false);assert.equal(a.phase,'windup');F.hit(a,1e6);
 const receipts:F.Receipts={};
 assert.equal(F.advance(a,100,true),0);assert.deepEqual(F.claim(a,receipts),{wood:3,moss:1});assert.equal(F.claim(a,receipts),null);
 const b=F.fresh();assert.equal(b.hp,540);assert.equal(b.rewardClaimed,false);assert.equal(F.claim(b,receipts),null);
 F.hit(b,1e6);assert.equal(F.claim(b,JSON.parse(JSON.stringify(receipts))),null);
});
test('120 distinct bestiary records retained on clean/JSON roundtrip',()=>{
 const s=J.fresh();for(let n=1;n<=120;n++)s.foes['isle-'+String(n).padStart(3,'0')]=n;
 const out=J.parse(JSON.stringify(s));assert.ok(out);assert.deepEqual(out.foes,s.foes);
});

test('zero/nonfinite force and recovery never reopen a broken root pair',()=>{
 const s=F.fresh();
 for(const bad of [0,-1,NaN,Infinity])assert.equal(F.rootHit(s,0,bad),false);
 assert.deepEqual(s.roots,[45,45,45]);
 assert.ok(F.rootHit(s,0,45));assert.ok(F.rootHit(s,1,45));
 F.advance(s,3.2,false);
 assert.equal(s.phase,'recover');
 for(const power of [0,1,45])assert.equal(F.rootHit(s,2,power),false);
 assert.equal(s.remaining,1.8);F.advance(s,1.8,false);
 assert.equal(s.phase,'guard');assert.deepEqual(s.roots,[45,45,45]);
});
