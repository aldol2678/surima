// node tools/route-perf/compare.mjs ../baseline > comparison.json
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { load, hash, join, walk, stride, change } from './fixture.mjs';

function snapshot(R, grid, from, to) {
  const f = R.toward(grid, to.x, to.z), route = f && R.path(f, from.x, from.z);
  return {
    from: [from.x, from.z], to: [to.x, to.z], start: R.openNear(grid, from.x, from.z, 3),
    corrected: f?.to ?? null, field: f && hash(f.far), path: route && hash(route.points),
    length: route?.length ?? null, ahead: route && [0, 6, 10, 14, route.length + 1].map(d => R.ahead(route.points, d))
  };
}

function pairs(F, A, g, R) {
  const open = [], blocked = [], sets = [];
  g.cost.forEach((v, k) => (v ? open : blocked).push(k));
  const kinds = ['open', 'blocked', 'outside', 'negative', 'corner'];
  for (let seed = 11; seed <= 20; seed++) {
    const rand = F.rng(seed), pick = a => a[Math.floor(rand() * a.length)];
    function point(type) {
      if (type < 2) return R.spotOf(g, pick(type ? blocked : open));
      if (type === 2) return { x: A.x1 + rand() * 40, z: A.z0 + rand() * (A.z1 - A.z0) };
      if (type === 3) return { x: -rand() * 50, z: -rand() * 50 };
      return { x: pick([A.x0, A.x1, 0, 2]), z: pick([A.z0, A.z1, 0, 44]) };
    }
    for (let i = 0; i < 25; i++) sets.push({ seed, kind: kinds[i % 5], from: point(Math.floor(i / 5)), to: point(i % 5) });
  }
  return sets;
}

async function sample(kind) {
  const { F, R, A, ground, offsets } = await load(kind);
  const g = R.survey(ground), grids = {}, routes = [], details = {}, calls = [];
  function save(id, grid) {
    grids[id] = { w: grid.w, h: grid.h, x0: grid.x0, z0: grid.z0, open: grid.cost.filter(Boolean).length,
      sha256: hash(grid.cost), bytes: Buffer.from(grid.cost.buffer).toString('base64') };
  }
  save(kind, g);
  details.geometry = { scenery: hash(F.scenery()), obstacles: hash(F.solids().list), roads: hash(F.PATHS) };
  if (kind === 'world' || kind === 'forest') {
    // Check raw signed distances, including positions which are never walkable.
    const random = F.rng(11), distances = new Float64Array(g.cost.length + 10000);
    for (let i = 0; i < g.cost.length; i++) {
      const { x, z } = R.spotOf(g, i);
      distances[i] = F.edge(x, z);
    }
    for (let i = g.cost.length; i < distances.length; i++)
      distances[i] = F.edge(260 * random() - 130, 800 * random() - 130);
    details.edge = { samples: distances.length, sha256: hash(distances) };
    // Revisit the same points with a moved centre, including fractional offsets
    // and the boundary of the distance table. Restore geometry before other tests.
    const moved = [], circle = F.MEADOW[0], original = circle[0];
    for (const dx of [0, 3, 3.5, -2, 0]) {
      circle[0] = original + dx;
      for (const x of [0, 1, -1, 159, -160, 161, 0.25, 2000])
        for (const z of [0, 5, -5, 639, -640, 641, 1.5, -2000]) moved.push(F.edge(x, z));
    }
    assert.deepEqual(moved.slice(0, 64), moved.slice(-64));
    details.moved = { samples: moved.length, sha256: hash(Float64Array.from(moved)) };
  }
  if (kind === 'area') {
    const places = { stall: F.STALL, ruin: F.MARKS.ruin, tree: F.MARKS.tree, ring: F.MARKS.ring,
      camp: F.SPOTS[0], blocked: F.TREE, far: { x: 900, z: 900 } };
    for (const [name, p] of Object.entries(places)) routes.push({ name, ...snapshot(R, g, F.START, p) });
    for (const { seed, kind, from, to } of pairs(F, A, g, R)) routes.push({ seed, kind, ...snapshot(R, g, from, to) });

    const one = { ...ground, PATHS: [], AREA: { x0: -1, x1: 1, z0: -1, z1: 1 }, edge: () => -5 };
    const near = [], line = [[0, 0], [0, 0]];
    one.solids = () => ({ near: () => near });
    for (const boundary of [0.55, 1.6, 2.6]) for (const delta of [-1e-10, 0, 1e-10]) {
      if (boundary < 2) {
        near[0] = [boundary + delta, 0, 0];
        save('solid-' + (boundary + delta), R.survey(one));
      } else {
        near.length = 0;
        one.PATHS = [line];
        for (const width of [0, 4]) {
          line[0] = [-width, boundary + delta]; line[1] = [width, boundary + delta];
          save('road-' + width + '-' + (boundary + delta), R.survey(one));
        }
      }
    }
    one.PATHS = [];
    save('before', R.survey(one));
    near.push([0, 0, 1]); save('insert', R.survey(one));
    near[0][0] = 12; save('move', R.survey(one));
    one.edge = () => 1; save('new-edge', R.survey(one));
    one.AREA.x0 -= 2; save('resize', R.survey(one));
    const corner = { w: 2, h: 2, x0: 0, z0: 0, cost: Float32Array.of(1, 0, 0, 1) };
    details.corner = snapshot(R, corner, { x: 1, z: 1 }, { x: 3, z: 3 });
    assert.equal(details.corner.path, null);
    const rock = F.scenery().rocks.find(r => r.solid && F.edge(r.x, r.z) < -4);
    for (const [name, p] of Object.entries({ lake: { x: -75, z: 144 }, rock, gate: F.GATE })) {
      routes.push({ name, ...snapshot(R, g, F.START, p) });
    }
  }
  if (kind === 'forest') {
    for (const [open, forestOpen] of [[false, false], [true, false], [true, true], [false, true], [false, false]]) {
      F.unlock(open); F.world.forestOpen = forestOpen;
      const id = 'locks-' + Number(open) + Number(forestOpen), next = R.survey(ground);
      if (F.routeState) {
        const cached = R.survey({ ...F, AREA: A }, { version: F.routeState().terrain,
          lockedAt: (x, z) => !forestOpen && x < -70 && z >= 221 && z <= 292 });
        assert.deepEqual(cached.cost, next.cost);
      }
      if (grids[id]) assert.equal(hash(next.cost), grids[id].sha256);
      save(id, next);
      for (const p of [{ x: 8, z: 350 }, { x: -96, z: 247 }, { x: -71, z: 239 }, { x: -69, z: 239 }])
        routes.push({ name: id, ...snapshot(R, next, F.START, p) });
    }
    assert.equal(new Set(Object.values(grids).map(r => r.sha256)).size, 4);
  }
  if (kind === 'ten') {
    const base = R.survey({ ...F, AREA: A }), { copies } = ground.solids();
    const segmentCount = lines => lines.reduce((n, p) => n + p.length - 1, 0);
    details.copies = offsets.map((dx, i) => {
      const cost = new Float32Array(base.cost.length);
      for (let j = 0; j < g.h; j++) {
        const pos = j * g.w + dx / R.STEP;
        cost.set(g.cost.subarray(pos, pos + base.w), j * base.w);
      }
      const diff = cost.findIndex((v, k) => v !== base.cost[k]);
      assert.equal(diff, -1, 'copy ' + i + ' first unequal cell ' + JSON.stringify(R.spotOf(base, diff)));
      const lines = ground.PATHS.slice(i * F.PATHS.length, (i + 1) * F.PATHS.length);
      assert.deepEqual(lines.map(p => p.map(([x, z]) => [x - dx, z])), F.PATHS);
      for (const [c, moved] of copies[i]) assert.deepEqual(moved, [c[0] + dx, ...c.slice(1)]);
      assert.equal(copies[i].size, F.solids().list.length);
      return { dx, cells: cost.length, open: cost.filter(Boolean).length, solids: copies[i].size,
        segments: segmentCount(lines), grid: hash(cost), diff: 0 };
    });
    assert.equal(grids.ten.open, 10 * base.cost.filter(Boolean).length);
    const linked = join(g, R.STEP), cut = join(g, R.STEP, true);
    details.linkCells = linked.added;
    details.crossings = [];
    let reference;
    for (const [name, grid] of [['separate', g], ['linked', linked], ['cut', cut]]) {
      const left = { x: 1, z: 1 }, right = { x: 9 * stride + 1, z: 1 };
      for (const [from, to] of [[left, right], [right, left]]) {
        const flow = R.toward(grid, to.x, to.z), route = walk(R, flow, from);
        const distance = flow.far[R.openNear(grid, from.x, from.z)];
        assert.equal(!!route, name === 'linked');
        assert.equal(Number.isFinite(distance), !!route);
        const crossing = { name, from, to, distance, field: hash(flow.far) };
        if (route) {
          const { parts, full } = route;
          calls.push({ from, to, parts });
          if (parts.length > 1) {
            // Independent oracle in the OLD checkout, outside the benchmark.
            // Lift just the step limit and preserve its original smoothing loop.
            reference ??= (await load('ten', s => change(s, 'n < 2000 && f.far[k] > 0',
              'n < g.cost.length && f.far[k] > 0'))).R;
            assert.deepEqual(full, reference.path(flow, from.x, from.z));
          }
          assert.deepEqual(full.points.at(-1), to);
          const joint = 2000;
          let metres = 0;
          for (let i = 1; i <= joint; i++) {
            const a = full.points[i - 1], b = full.points[i];
            metres += Math.hypot(b.x - a.x, b.z - a.z);
          }
          Object.assign(crossing, { points: full.points.length, length: full.length, digest: hash(full),
            ahead: [14, metres - 1, metres, metres + 1, full.length + 1].map(d => R.ahead(full.points, d)) });
        }
        details.crossings.push(crossing);
      }
    }
  }
  return { grids, routes, details, calls };
}

if (process.argv[2] === '--worker') {
  console.log(JSON.stringify(await sample(process.argv[3])));
} else {
  assert.ok(process.argv[2], 'pass path to clean baseline checkout');
  const results = {};
  for (const kind of ['area', 'world', 'forest', 'ten']) {
    const read = cwd => JSON.parse(execFileSync(process.execPath, [import.meta.filename, '--worker', kind],
      { cwd, maxBuffer: 32 * 1024 ** 2, encoding: 'utf8' }));
    const a = read(process.argv[2]), b = read(process.cwd());
    for (const [id, grid] of Object.entries(a.grids)) {
      const other = b.grids[id];
      assert.deepEqual([other.w, other.h, other.x0, other.z0], [grid.w, grid.h, grid.x0, grid.z0], id);
      if (grid.bytes !== other.bytes) {
        const bytes = Buffer.from(grid.bytes, 'base64'), after = Buffer.from(other.bytes, 'base64');
        const k = Math.floor(bytes.findIndex((n, i) => n !== after[i]) / 4);
        throw Error(JSON.stringify({ kind, id, k, x: grid.x0 + 2 * (k % grid.w) + 1, z: grid.z0 + 2 * Math.floor(k / grid.w) + 1 }));
      }
      delete grid.bytes; delete other.bytes;
      assert.deepEqual(other, grid);
    }
    for (const [i, row] of a.routes.entries()) assert.deepEqual(b.routes[i], row,
      JSON.stringify({ kind, i, seed: row.seed, from: row.from, to: row.to }));
    if (kind === 'ten') {
      assert.equal(a.calls.length, 2);
      assert.equal(b.calls.length, 2);
      for (const { parts, to } of b.calls) {
        assert.equal(parts.length, 1);
        assert.deepEqual(parts[0].end, to);
      }
      results.longPaths = { before: a.calls, after: b.calls };
    }
    delete a.calls; delete b.calls;
    assert.deepEqual(b, a);
    results[kind] = { ...a, differingCells: 0, passabilityFlips: 0, differingRoutes: 0,
      routeCount: a.routes.length, reached: a.routes.filter(r => r.path).length };
  }
  for (const copy of results.ten.details.copies) assert.equal(copy.grid, results.world.grids.world.sha256);
  console.log(JSON.stringify(results));
}
