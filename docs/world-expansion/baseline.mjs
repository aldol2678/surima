// Read-only baseline for the #81 field build. Run from the checked-out repository root.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const html = readFileSync('index.html', 'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
assert.equal(sha(html), '86431fc66ec9ec2170f377f4d54df47bc71b826a022edc1e2781b5388f72b62b',
  'Use the #81 baseline checkout. Do not overwrite a modified index.html.');
assert.match(html, /name="surima-region" content="forest-f06"/);
globalThis.document = {querySelector: s => s.includes('forest-f06') ? {} : null};
const load = async name => (await import(pathToFileURL(resolve('src', name + '.ts')))).default;
const F = await load('field-rules'), M = await load('minimap-rules'), R = await load('route-rules');
assert(F.forestEnabled);
let sheets = 0, webpBytes = 0;
const split = html.replace(/(id="sheet-data">)(.*?)(<\/script>)/, (_, start, json, end) => {
  const data = JSON.parse(json);
  for (const entry of Object.values(data)) {
    const raw = Buffer.from(entry[1], 'base64');
    assert.equal(raw.toString('ascii', 8, 12), 'WEBP');
    webpBytes += raw.length;
    entry[1] = '/s/' + (++sheets) + '.webp';
  }
  return start + JSON.stringify(data) + end;
}).replace("'data:image/webp;base64,'+db[key][1]", "db[key][1]");
assert.equal(sheets, 234);
assert(split.includes("img.src=db[key][1]"));
const gzip = s => gzipSync(s, {level: 6}).length;
const B = F.BOUNDS, tile = F.CELL;
const tiles = [], regions = {}, seen = new Set();
for (let z=B.z0; z<B.z1; z+=tile) for (let x=B.x0; x<B.x1; x+=tile) {
  let least = Infinity;
  for (let i=0; i<=4; i++) for (let j=0; j<=4; j++) least = Math.min(least, F.edge(x+i*10, z+j*10));
  if (least<=52) tiles.push([x,z]);
}
for (let z=B.z0+.5; z<B.z1; z++) for (let x=B.x0+.5; x<B.x1; x++) {
  if (F.edge(x,z)>0) continue;
  const id=F.regionAt(x,z).id;
  regions[id]=(regions[id]||0)+1;
  seen.add([Math.floor(x/tile), Math.floor(z/tile)].join(','));
}
function samples(list) {
  const unique = new Set();
  let calls = 0;
  for (const [x,z] of list) for(let dx=0;dx<=tile;dx+=2) for(let dz=0;dz<=tile;dz+=2)
    for(const [i,j] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]) {
      calls++;
      unique.add([x+dx+i,z+dz+j].join(','));
    }
  return {meshes:list.length, calls, unique:unique.size};
}
F.unlock(true);
F.world.forestOpen = true;
const grid=R.survey({...F,AREA:M.WORLD}), flow=R.toward(grid,F.START.x,F.START.z);
const result={
  source:'0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad',
  htmlSHA256:sha(html), wasmSHA256:sha(readFileSync('house.wasm')),
  bytes:{raw:Buffer.byteLength(html),gzip6:gzip(html),hypotheticalHtmlGzip6:gzip(split),webpBytes},
  sheets, terrainBounds:B, tile, regionSampleM2:regions, interiorCells:seen.size,
  candidates:(B.x1-B.x0)*(B.z1-B.z0)/(tile*tile),
  all:samples(tiles), start5x5:samples(tiles.filter(([x,z]) =>
    Math.abs(x/tile-Math.floor(F.START.x/tile))<=2 && Math.abs(z/tile-Math.floor(F.START.z/tile))<=2)),
  packs:F.PACKS.length, sites:F.SPOTS.length, routeGrid:[grid.w,grid.h],
  reachableM2:flow.far.filter(Number.isFinite).length*4
};
assert.deepEqual([result.all.meshes,result.start5x5.meshes,result.reachableM2],[109,25,50416]);
console.log(JSON.stringify(result,null,2));
