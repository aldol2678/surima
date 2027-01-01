// Run in the checkout being measured. No production imports from the driver checkout.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';

export const stride = 800;
export const hash = x => createHash('sha256').update(ArrayBuffer.isView(x) ? x : JSON.stringify(x)).digest('hex');
export function change(source, needle, replacement) {
  assert.equal(source.split(needle).length, 2, 'expected one occurrence of ' + needle);
  return source.replace(needle, () => replacement);
}

export async function load(kind, instrument) {
  if (kind === 'forest') globalThis.document = { querySelector: s => s.includes('forest-f06') };
  const read = async name => (await import(pathToFileURL(resolve('src/' + name + '.ts')).href)).default;
  const F = await read('field-rules'), M = await read('minimap-rules');
  const size = kind === 'ten' ? 10 : 1;
  const A = kind === 'area' ? M.AREA : M.WORLD;
  assert.equal(F.forestEnabled, kind === 'forest');
  let R;
  if (size === 1 && !instrument) R = await read('route-rules');
  else {
    // The village penalty is hard-coded at (0,0). Only in the synthetic fixture,
    // shift its origin to the local village on BOTH sides. Guard against source drift.
    let source = readFileSync('src/route-rules.ts', 'utf8');
    if (size > 1) source = change(source, 'Math.hypot(x, z) < 34',
      'Math.hypot(x - Math.round(x / 800) * 800, z) < 34');
    if (instrument) source = instrument(source);
    const js = stripTypeScriptTypes(source, { mode: 'strip' });
    R = (await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))).default;
  }
  const ground = { ...F, AREA: A };
  if (F.forestEnabled) ground.edge = (x, z) =>
    !F.world.forestOpen && x < -70 && z >= 221 && z <= 292 ? 99 : F.edge(x, z);
  if (kind !== 'area') F.unlock(true);
  const offsets = Array.from({ length: size }, (_, i) => i * stride);
  if (size > 1) {
    ground.AREA = { ...A, x1: A.x1 + offsets.at(-1) };
    ground.PATHS = offsets.flatMap(dx => F.PATHS.map(line => line.map(([x, z]) => [x + dx, z])));
    ground.edge = (x, z) => {
      const u = x - Math.round(x / stride) * stride;
      return u < A.x0 || u >= A.x1 ? 99 : F.edge(u, z);
    };
    // One translated copy per solid. Preserve the exact local spatial index.
    let copies;
    ground.solids = () => {
      const s = F.solids();
      copies ??= offsets.map(dx => new Map(s.list.map(c => [c, [c[0] + dx, ...c.slice(1)]])));
      return {
        copies,
        near(x, z) {
          const i = Math.round(x / stride);
          return s.near(x - i * stride, z).map(c => copies[i].get(c));
        }
      };
    };
  }
  const cells = size * Math.ceil((A.x1 - A.x0) / R.STEP) * Math.ceil((A.z1 - A.z0) / R.STEP);
  return { F, M, R, ground, size, A, offsets, cells };
}

// Join the outermost open cells on the same village row. Never change the surveyed input.
export function join(grid, step, cut = false) {
  const cost = grid.cost.slice(), pitch = stride / step, row = Math.floor((1 - grid.z0) / step) * grid.w;
  const middle = row + Math.floor(-grid.x0 / step);
  let added = 0;
  for (let i = 0; i < 9; i++) {
    const split = middle + pitch * i + pitch / 2;
    let a = split, b = split;
    while (a > split - pitch / 2 && !cost[a]) a--;
    while (b < split + pitch / 2 && !cost[b]) b++;
    assert.ok(cost[a] && cost[b] && a < b);
    cost.fill(1, a + 1, b);
    added += b - a - 1;
    if (cut && i === 4) { cost[split] = 0; added--; }
  }
  return { ...grid, cost, added };
}

// In this fixture the old 2,000-step boundary falls on a straight line in
// both directions. Keep the actual calls and check EVERY point across the join.
export function walk(R, f, from, first = R.path(f, from.x, from.z)) {
  if (!first) return null;
  const part = r => ({ length: r.length, points: r.points.length, end: r.points.at(-1), digest: hash(r) });
  const parts = [part(first)], p = parts[0].end;
  if (p.x === f.to.x && p.z === f.to.z) return { parts, full: first, resume_ms: 0 };
  assert.equal(first.points.length, 2001);
  const start = performance.now();
  const second = R.path(f, p.x, p.z), resume_ms = performance.now() - start;
  assert.deepEqual(second.points[0], p);
  assert.deepEqual(second.points.at(-1), f.to);
  parts.push(part(second));
  const points = first.points.concat(second.points.slice(1));
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return { parts, full: { points, length }, resume_ms };
}
