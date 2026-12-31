// node --expose-gc tools/route-perf/retention.mjs
// Inspect the actual single-entry cache in a separate test module only.
import assert from 'node:assert/strict';
import { load, change, hash } from './fixture.mjs';

assert.ok(global.gc, 'use --expose-gc');
const { F, M, R } = await load('forest', source => change(source, 'export default RouteRules;',
  'export default { ...RouteRules, current: () => last };'));
F.unlock(false);
let calls = 0;
const ground = { ...F, AREA: M.WORLD, edge(x, z) { calls++; return F.edge(x, z); } };
const terrain = { version: F.routeState().terrain,
  lockedAt: (x, z) => !F.world.forestOpen && x < -70 && z >= 221 && z <= 292 };
let grid = R.survey(ground, terrain);
const slot = R.current(), initial = hash(grid.cost);
let flow, trail;
function go() {
  flow = R.toward(grid, 8, 264);
  trail = R.path(flow, F.START.x, F.START.z);
  assert.ok(trail && R.ahead(trail.points, 14));
}
function read() {
  global.gc(); global.gc();
  const { heapUsed, arrayBuffers, external } = process.memoryUsage();
  return { heapUsed, arrayBuffers, external };
}
for (let i = 0; i < 3; i++) go();
const reference = hash([hash(flow.far), trail]);
const before = read();
for (let i = 0; i < 100; i++) {
  go();
  assert.equal(R.current(), slot);
  assert.equal(hash([hash(flow.far), trail]), reference);
}
const after100 = read();
for (let i = 0; i < 100; i++) {
  F.world.forestOpen = !F.world.forestOpen;
  grid = R.survey(ground, terrain);
  assert.equal(R.current(), slot);
  assert.equal(hash(grid.cost) === initial, !F.world.forestOpen);
}
go();
const after100Locks = read();
assert.equal(calls, grid.cost.length);
assert.equal(hash([hash(flow.far), trail]), reference);
console.log(JSON.stringify({ node: process.version, repeats: 100, transitions: 100, entries: 1,
  roadBytes: slot.roads.byteLength, edgeBytes: slot.rim.byteLength, edgeCalls: calls,
  currentGridBytes: grid.cost.byteLength, currentFieldBytes: flow.far.byteLength,
  before, after100, after100Locks, reference }, null, 2));
