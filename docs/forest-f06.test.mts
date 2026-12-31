import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import J from '../src/journey-rules.ts';
import {forest} from '../tools/preview-forest.mjs';
import {readFileSync} from 'node:fs';
function mode(mode:string,code:string){
 const setup = `globalThis.document={querySelector:s=>s.includes('surima-region')&&${mode==='forest'}?{}:s.includes('surima-preview')&&${mode==='modes'}?{}:null};`;
 const r=spawnSync(process.execPath,['--input-type=module','-e',setup+code],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
}
const inspect = `
const {default:B}=await import('./src/bestiary.ts');
const {default:F}=await import('./src/field-rules.ts');
const lab=await import('./lab/forest-f06/rules.mts');
console.log(JSON.stringify({forest:B.forestMode,practice:B.practiceMode,list:B.list.map(b=>b.id),rule:lab.SPECIES.length,
 count:F.PACKS.length,region:F.regionAt(-96,247).id,valley:F.regionAt(-96,297).id,slots:B.slots(F.PACKS)['isle-025']}));
`;
test('legacy field, forest field and practice registries stay distinct',()=>{
 const a=mode('field',inspect),b=mode('forest',inspect),c=mode('modes',inspect);
 assert.deepEqual(a,{forest:false,practice:false,list:['002','001','013','003','014','015','101'],rule:5,count:13,region:'meadow',valley:'valley'});
 assert.equal(b.practice,false);assert.equal(b.forest,true);assert.equal(b.list.length,13);assert.equal(b.count,18);
 assert.ok(b.list.includes("027") && b.list.includes("108"));
 assert.equal(b.slots,4);assert.equal(b.region,'forest');assert.equal(b.valley,'valley');
 assert.equal(c.list.length,25);assert.equal(c.practice,true);assert.equal(c.forest,false);assert.equal(c.count,13);
});
test('west route is dry, navigable, slope-bounded; five packs inside ground',()=>{
 const data=mode('forest',`
 const {default:F}=await import('./src/field-rules.ts');
 const {default:R}=await import('./src/route-rules.ts');
 const {default:M}=await import('./src/minimap-rules.ts');
 const path=F.FOREST_TRAIL, samples=[];
 for(let j=1;j<path.length;j++){
  let [x,z]=path[j-1],[a,b]=path[j],n=Math.ceil(Math.hypot(a-x,b-z)*2);
  for(let i=0;i<=n;i++){
   const px=x+(a-x)*i/n,pz=z+(b-z)*i/n;
   samples.push([px,pz,F.edge(px,pz),F.landBase(px,pz),F.lakeAt(px,pz)]);
  }
 }
 const slope=Math.max(...samples.slice(1).map((p,i)=>Math.hypot(p[0]-samples[i][0],p[1]-samples[i][1])>0?Math.abs(p[3]-samples[i][3])/Math.hypot(p[0]-samples[i][0],p[1]-samples[i][1]):0));
 const grid=R.survey({...F,AREA:M.WORLD}),flow=R.toward(grid,-96,247),route=flow&&R.path(flow,1.2,33);
 console.log(JSON.stringify({min:Math.min(...samples.map(p=>-p[2])),water:Math.max(...samples.map(p=>p[4])),slope,peak:Math.max(...samples.map(p=>p[3])),length:route?.length,end:route?.points.at(-1),packs:F.FOREST_PACKS.map(p=>[F.regionAt(p.x,p.z).id,F.edge(p.x,p.z)])}));
 `);
 assert.ok(data.min>3);assert.equal(data.water,0);assert.ok(data.slope<.45);assert.ok(data.peak>4);
 assert.ok(data.length>0 && data.length<400);assert.ok(Math.hypot(data.end.x+96,data.end.z-247)<3);
 for(const p of data.packs){assert.equal(p[0],'forest');assert.ok(p[1]<-3)}
});
test('120 records survive JSON and WS1 journey packing',()=>{
 const s=J.fresh();s.research={};s.findings={};
 for(let n=1;n<=120;n++){const k='isle-'+String(n).padStart(3,'0');s.foes[k]=n;s.research[k]=true;s.findings[k]=1+n%3}
 const clean=J.parse(JSON.stringify(s));assert.deepEqual(clean,s);
 const packed=[...(J.pack(s,[]) as unknown[]),null,s.research,s.findings]; // slot 5 reserved for evidence
 const out=J.unpack(packed,[]);assert.deepEqual(out,s);
});
test('본편과 체험판은 같은 숲을 열고 저장과 바로 가기는 분리한다',()=>{
 const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),p=forest(h);
 const tag='<meta name="surima-region" content="forest-f06">';
 for(const html of [h,p])assert.equal(html.split(tag).length,2);
 assert.ok(!h.includes('id="trail-start"') && !h.includes('surima:forest-trip:'));
 assert.ok(p.includes('id="trail-start"'));
 assert.ok(p.includes('Object.defineProperty(window,name'));assert.ok(p.includes('noindex,nofollow,noarchive'));
});
