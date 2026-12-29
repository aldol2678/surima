// Node 22.18+. Compare against the pre-optimization mesh or a saved copy of it.
// node docs/m5-mesh.cjs [reference.js [candidate.js]]  |  node docs/m5-mesh.cjs --reference-only
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const vm = require('node:vm');
const TerrainRules = require('../src/terrain-rules.ts').default;

const referenceOnly = process.argv[2] === '--reference-only';
const read = p => fs.readFileSync(p, 'utf8');
const reference = !referenceOnly && process.argv[2] ? read(process.argv[2]) :
  execFileSync('git', ['show', '2849ef5:src/terrain-view.js'], {cwd: __dirname, encoding: 'utf8'});

// Model both ordinary triangle lists and instanced indexed quads. Keep a copy of
// uploaded bytes so a missed dirty flag or a truncated update range fails too.
function world(source) {
  const live = new Set(), meshes = new Set(), gpu = new WeakMap();
  const stats = {frames:0, visible:0, static:0, uploads:0, bytes:0, firstBytes:0, peakVertices:0, growths:0,
    instanced:false, maxCoordinateDelta:0};
  let lastGeometry, lastCapacity;
  class Attribute {
    constructor(array, itemSize) {
      assert.ok(array instanceof Float32Array || array instanceof Uint16Array);
      assert.ok([1,3,16].includes(itemSize));
      Object.assign(this, {array, itemSize, count:array.length / itemSize, updateRanges:[], version:0});
    }
    setUsage(value) { this.usage = value; return this; }
    setXYZ(i,x,y,z) { assert.ok(i < this.count); this.array.set([x,y,z], i*3); return this; }
    clearUpdateRanges() { this.updateRanges.length = 0; }
    addUpdateRange(start,count) { this.updateRanges.push({start,count}); }
    set needsUpdate(v) { if (v) this.version++; }
  }
  class Resource {
    constructor() { live.add(this); }
    dispose() { assert.ok(live.delete(this), 'double disposal'); }
  }
  class Geometry extends Resource {
    attributes = {};
    drawRange = {start:0,count:Infinity};
    setAttribute(name,attr) { this.attributes[name] = attr; return this; }
    getAttribute(name) { return this.attributes[name]; }
    setIndex(indices) {
      this.index = Array.isArray(indices) ? new Attribute(new Uint16Array(indices),1) : indices;
      return this;
    }
    setDrawRange(start,count) { this.drawRange = {start,count}; }
  }
  class Material extends Resource {
    constructor(options) { super(); Object.assign(this, options); }
  }
  class Mesh {
    constructor(geometry,material) { Object.assign(this, {geometry,material,visible:true}); }
  }
  class InstancedMesh extends Mesh {
    constructor(geometry,material,count) {
      super(geometry,material);
      this.count = count;
      this.isInstancedMesh = true;
      this.instanceMatrix = new Attribute(new Float32Array(count*16),16);
      for (let i=0;i<count;i++) for (let j=0;j<4;j++) this.instanceMatrix.array[i*16+j*5] = 1;
      live.add(this);
    }
    dispose() { assert.ok(live.delete(this),'double mesh disposal'); }
  }
  class Vector3 {
    constructor(x=0,y=0,z=0) { this.set(x,y,z); }
    set(x,y,z) { Object.assign(this,{x,y,z}); return this; }
  }
  class Sphere {
    constructor(center=new Vector3(),radius=-1) { Object.assign(this,{center,radius}); }
  }
  function uploaded(attr,n) {
    assert.ok(attr && n <= attr.count);
    const stride = attr.array.BYTES_PER_ELEMENT;
    const bytes = Buffer.from(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength);
    let record = gpu.get(attr);
    if (!record) {
      record = {data:Buffer.from(bytes), version:attr.version};
      gpu.set(attr,record);
      stats.uploads++; stats.bytes += bytes.length;
    } else if (record.version !== attr.version) {
      assert.equal(record.data.length, bytes.length, 'existing attribute resized in place');
      const ranges = attr.updateRanges.length ? attr.updateRanges : [{start:0,count:attr.array.length}];
      for (const {start,count} of ranges) {
        assert.ok(start >= 0 && count >= 0 && start+count <= attr.array.length);
        bytes.copy(record.data, start*stride, start*stride, (start+count)*stride);
        stats.uploads++; stats.bytes += count*stride;
      }
      attr.clearUpdateRanges();
      record.version = attr.version;
    }
    const used = n * attr.itemSize * stride;
    assert.ok(bytes.subarray(0,used).equals(record.data.subarray(0,used)), 'visible GPU bytes are stale');
    return Buffer.from(record.data.subarray(0,used));
  }
  // Match the column-major affine transform in the vertex shader and expand
  // the actual index order. Every source buffer must match its uploaded bytes.
  function expand(m,out) {
    stats.instanced = true;
    const {index,attributes:{position,runeAlpha}} = m.geometry;
    assert.equal(out.count,6);
    assert.equal(position.itemSize,3);
    assert.equal(m.instanceColor.itemSize,3);
    assert.equal(runeAlpha.itemSize,1);
    assert.ok(Number.isInteger(m.count) && m.count>0);
    uploaded(index,6); uploaded(position,4); uploaded(runeAlpha,m.count);
    if (m.geometry.attributes.normal) uploaded(m.geometry.attributes.normal,4);
    uploaded(m.instanceMatrix,m.count); uploaded(m.instanceColor,m.count);
    out.count *= m.count;
    const xyz = new Float32Array(out.count*3), rgb = new Float32Array(out.count*3);
    const matrix = m.instanceMatrix.array;
    let dest = 0;
    for (let i=0;i<m.count;i++) {
      const base = 16*i;
      assert.equal(runeAlpha.array[i],1);
      for (let j=3;j<15;j+=4) assert.equal(matrix[base+j],0);
      assert.equal(matrix[base+15],1);
      for (let k=0;k<6;k++) {
        const v = index.array[k]*3;
        const x = position.array[v], y = position.array[v+1], z = position.array[v+2];
        for (let j=0;j<3;j++) {
          const r = base+j;
          xyz[dest] = x*matrix[r]+y*matrix[r+4]+z*matrix[r+8]+matrix[r+12];
          rgb[dest++] = m.instanceColor.array[3*i+j];
        }
      }
    }
    out.position = Buffer.from(xyz.buffer);
    out.color = Buffer.from(rgb.buffer);
  }
  const player = {pos:{x:0,z:0}}, run = {foes:[],zones:[]};
  const floor = {height:0, sx:0, sz:0, base:()=>({brush:true})};
  const FieldView = {
    low:(x,z)=>floor.height + floor.sx*x + floor.sz*z,
    terrainBase:(x,z)=>floor.base(x,z)
  };
  const sandbox = {
    TerrainRules, FieldView, run, player, InvasionRules:{KINDS:{}},
    RuneField:{batchMaterial:()=>new Material({transparent:true,side:2,depthWrite:false,forceSinglePass:true})},
    THREE:{BufferGeometry:Geometry, BufferAttribute:Attribute, MeshBasicMaterial:Material, Mesh,
      InstancedMesh, InstancedBufferAttribute:Attribute,
      DynamicDrawUsage:35048, DoubleSide:2, Vector3, Sphere},
    scene:{add:m=>meshes.add(m), remove:m=>meshes.delete(m)}, Float32Array
  };
  vm.runInNewContext(source, sandbox, {filename:'terrain-view.js'});
  const view = sandbox.TerrainView, g = view.ground;
  function draw(e,p) {
    const before = JSON.stringify([[...g.cells],g.tick,g.fireCount,g.conductCount,run.foes]);
    const uploads = stats.uploads;
    const result = view.draw(e,p);
    assert.equal(JSON.stringify([[...g.cells],g.tick,g.fireCount,g.conductCount,run.foes]), before, 'preview mutated simulation');
    stats.frames++;
    assert.ok(meshes.size <= 1);
    const m = [...meshes][0];
    assert.equal(live.size,m ? (m.isInstancedMesh ? 3 : 2) : 0,'orphaned render resources during draw');
    const capacity = m?.instanceMatrix?.count ?? m?.geometry.attributes.position.count;
    if (m && lastGeometry && m.geometry !== lastGeometry) {
      assert.ok(!live.has(lastGeometry),'previous geometry still live after growth');
      if (capacity > lastCapacity) stats.growths++;
    }
    lastGeometry = m?.geometry; lastCapacity = capacity;
    const visible = !!m?.visible;
    const out = {result:structuredClone(result),warning:view.warning,visible,start:0,count:0};
    if (visible) {
      assert.ok(live.has(m.geometry) && live.has(m.material));
      assert.equal(m.name,'RuneTerrain');
      Object.assign(out,m.geometry.drawRange);
      assert.equal(out.start,0);
      assert.ok(out.count > 0 && out.count%6 === 0);
      assert.equal(m.material.opacity,.84);
      assert.equal(m.material.depthTest,false);
      assert.equal(m.material.depthWrite,false);
      assert.equal(m.renderOrder,4);
      if (m.isInstancedMesh) expand(m,out);
      else {
        out.position = uploaded(m.geometry.attributes.position,out.count);
        out.color = uploaded(m.geometry.attributes.color,out.count);
      }
      stats.visible++;
      stats.firstBytes ||= stats.bytes;
      stats.peakVertices = Math.max(stats.peakVertices,out.count);
    }
    return {out,uploads:stats.uploads-uploads};
  }
  function clear() {
    view.clear();
    lastGeometry = undefined;
    assert.equal(meshes.size,0);
    assert.equal(live.size,0,'orphaned geometry or material');
    assert.equal(g.cells.size + g.fireCount + g.conductCount + g.tick,0);
    assert.equal(view.warning,'');
  }
  return {g,view,run,floor,pos:player.pos,draw,clear,stats,live};
}

function compare(label,actual,expected,stats,geometryOnly=false) {
  const {position,color,...metadata} = actual;
  const {position:oldPosition,color:oldColor,...oldMetadata} = expected;
  if (!geometryOnly) assert.deepEqual(metadata,oldMetadata,label);
  for (const [name,a,b] of [['position',position,oldPosition],['color',color,oldColor]]) {
    if (!a && !b) continue;
    assert.equal(a?.length,b?.length,label+' '+name+' size');
    if (a.equals(b)) continue;
    assert.ok(stats.instanced && name==='position' && !geometryOnly,label+' '+name+' bytes');
    // Instance matrices introduce a second Float32 rounding. RGB, the old
    // triangle path and repeated static draws must always be byte-identical.
    for (let i=0;i<a.length;i+=4) {
      const delta = Math.abs(a.readFloatLE(i)-b.readFloatLE(i));
      stats.maxCoordinateDelta = Math.max(stats.maxCoordinateDelta,delta);
      if (!(delta<=.00004)) assert.fail(label+' component '+(i/4)+' differs by '+delta+' m');
    }
  }
}

function replay(source,baseline) {
  const {g,view,run,floor,pos,draw,clear,stats,live} = world(source);
  const frames = [];
  const point = (x,z=0,dx=1,dz=0) => ({x,z,dx,dz});
  const apply = (e,p) => g.apply(e,p,run.foes);
  const tick = t => view.step(t);
  function frame(label,e,p,stable=false) {
    const {out,uploads} = draw(e,p);
    if (baseline) {
      const expected = baseline.frames[frames.length];
      assert.equal(expected.label,label);
      compare(label,out,expected.out,stats);
    }
    if (stable) {
      assert.ok(out.visible);
      compare(label,out,frames.at(-1).out,stats,true);
      stats.static++;
      if (baseline) assert.equal(uploads,0,label+' uploaded unchanged attributes');
    }
    frames.push({label,out});
    return out;
  }
  assert.ok(!frame('empty').visible);
  assert.ok(!frame('dry freeze',5,point(0)).visible);
  if (baseline) assert.equal(live.size,0,'failed forecast allocated render resources');
  const p = point(0);
  assert.equal(frame('water preview',1,p).result.land,'젖음');
  frame('same preview',1,p,true);
  tick(1);
  frame('new preview deadline, same outline',1,p,true);
  frame('shifted forecast',1,point(1.1));
  floor.base = x=>({brush:true,blocked:x===.5});
  assert.ok(!frame('raw point blocked',1,point(.5)).visible);
  frame('unblocked centre',1,p);
  apply(1,p);
  frame('wet and preview',1,p);
  frame('repeat wet and preview',1,p,true);
  const wet = frame('wet only');
  tick(12);
  frame('clock moves',undefined,undefined,true);
  floor.sx = .25;
  assert.ok(!wet.position.equals(frame('slope only').position));
  floor.sz = -.375;
  frame('second slope');
  floor.height = -1.25;
  frame('lowered surface');
  frame('same edited surface',undefined,undefined,true);
  pos.x = 22;
  assert.ok(frame('edge of range').visible);
  pos.x = 22.001;
  assert.ok(!frame('culled').visible);
  apply(3,point(44));
  assert.ok(frame('other tile in range').visible);
  pos.x = 0;
  frame('equal count, original tile');
  // Frames can be simulated without WebGL submission at a lower render rate.
  view.draw(1,point(-4)); view.draw(3,point(8));
  frame('changes between submissions',3,point(8));
  apply(3,p);
  frame('replacement');
  clear();

  let block = 4;
  floor.base = x=>({brush:true,blocked:x===block});
  apply(0,p);
  assert.equal(frame('wind hits second',2,p).result.blocked.x,4);
  tick(1);
  frame('persistent wind arrow and obstacle',2,p,true);
  block = 2;
  assert.equal(frame('wind hits first',2,p).result.blocked.x,2);
  block = 80;
  frame('wind clears',2,p);
  frame('wind reverses',2,point(0,0,-1));
  frame('wind rotates',2,point(0,0,0,1));
  frame('no direction',2,point(0,0,0,0));
  frame('fire');
  apply(1,p);
  frame('same vertex count, different glyph');
  clear();

  floor.base = ()=>({creek:true});
  assert.equal(frame('five ice outlines',5,p).result.cells.length,5);
  apply(5,p);
  tick(239);
  assert.equal(frame('ice intact').warning,'');
  tick(240);
  assert.ok(frame('fracture').warning);
  pos.x = 20;
  assert.ok(frame('16 m from nearest').warning);
  pos.x = 20.01;
  assert.equal(frame('outside warning').warning,'');
  frame('unchanged distant cracks',undefined,undefined,true);
  pos.x = 0;
  tick(299);
  assert.ok(frame('final warning').warning);
  tick(300);
  assert.ok(!frame('ice expires').visible);
  clear();

  floor.base = ()=>({brush:true});
  run.foes = [{x:0,z:0,id:1,hp:1}];
  for (const x of [0,2,4,6]) apply(1,point(x));
  assert.equal(frame('conduct preview',4,p).result.cells.length,4);
  run.foes[0].x = 9;
  assert.equal(frame('target gone',4,p).result.cells.length,0);
  run.foes[0].x = 0;
  const path = apply(4,p);
  assert.equal(path.land,'전도');
  view.conduct(path.cells);
  assert.ok(frame('discharge').visible);
  tick(23);
  frame('persistent discharge',undefined,undefined,true);
  tick(24);
  assert.ok(!frame('discharge expires').visible);
  clear();

  // Use field-scale coordinates far from the origin to exercise Float32
  // precision of world-space translations in the instance matrix.
  pos.z = 448;
  const beforeGrowth = stats.growths;
  for (let n=1;n<=48;n++) {
    apply(3,point((n-1)%8*2-8, pos.z + Math.floor((n-1)/8)*2-6));
    assert.equal(g.cells.size,n);
    assert.equal(frame('grow '+n).count,17*6*n);
  }
  if (baseline) assert.ok(stats.growths > beforeGrowth,'did not exercise buffer growth');
  frame('full capacity',undefined,undefined,true);
  tick(60);
  frame('full capacity next second',undefined,undefined,true);
  frame('full with forecast',3,point(-8,pos.z-6));
  assert.ok(frame('full refusal',1,point(16,pos.z)).result.reason.includes('48'));
  view.conduct(path.cells.map(({x,z})=>({x,z:z+pos.z})));
  frame('full with discharge and forecast',1,point(-8,pos.z-6));
  clear();
  pos.z = 0;
  assert.ok(!frame('reset while active').visible);
  apply(1,p); apply(5,p); tick(240);
  assert.ok(frame('rebuild after clear').warning);
  clear(); clear();
  assert.ok(!frame('double reset').visible);
  if (baseline) assert.equal(frames.length,baseline.frames.length);
  return {frames,stats};
}
const original = replay(reference);
console.log('reference',JSON.stringify(original.stats));
if (!referenceOnly) {
  const candidate = replay(read(process.argv[3] || __dirname+'/../src/terrain-view.js'),original);
  assert.ok(candidate.stats.firstBytes < original.stats.firstBytes);
  assert.ok(candidate.stats.bytes < original.stats.bytes);
  if (!candidate.stats.instanced) assert.ok(candidate.stats.uploads < original.stats.uploads);
  console.log('candidate',JSON.stringify(candidate.stats));
  console.log('PASS M5 active vertices, colors, ranges, forecasts, warnings, uploads and disposal');
}
