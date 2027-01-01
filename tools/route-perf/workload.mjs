// node tools/route-perf/workload.mjs ../pr99 > workload.json
// Count only distance evaluations inside Ground.edge. Never time this process.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { load, hash } from './fixture.mjs';

if (process.argv[2] === '--worker') {
  const { R, ground, cells } = await load(process.argv[3]);
  const { hypot } = Math;
  let inside = false, edges, distances;
  const observed = { ...ground, edge(x, z) {
    edges++;
    inside = true;
    try { return ground.edge(x, z); }
    finally { inside = false; }
  } };
  const rows = [];
  try {
    Math.hypot = (...args) => {
      if (inside) distances++;
      return hypot(...args);
    };
    for (const mode of ['cold', 'repeat']) {
      edges = distances = 0;
      const grid = R.survey(observed);
      assert.equal(edges, grid.cost.length);
      rows.push({ mode, cells, edges, distances, grid: hash(grid.cost) });
    }
  } finally { Math.hypot = hypot; }
  console.log(JSON.stringify(rows));
} else {
  assert.ok(process.argv[2], 'pass previous checkout');
  const result = {};
  for (const kind of ['area', 'world', 'forest', 'ten']) {
    const sample = cwd => JSON.parse(execFileSync(process.execPath, ['--no-warnings', import.meta.filename, '--worker', kind],
      { cwd, encoding: 'utf8' }));
    const before = sample(process.argv[2]), after = sample(process.cwd());
    for (const row of [...before, ...after]) {
      assert.equal(row.grid, before[0].grid);
      assert.equal(row.edges, before[0].edges);
    }
    result[kind] = { before, after };
  }
  console.log(JSON.stringify(result, null, 2));
}
