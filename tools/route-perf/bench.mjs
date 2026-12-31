// node tools/route-perf/bench.mjs ../baseline out [area,world,ten] [20]
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { load, join, hash, stride, walk } from './fixture.mjs';
import { instrument, reset } from './profile.mjs';

const now = () => performance.now();
async function run(kind, profile) {
  reset();
  const { F, R, ground, size, cells } = await load(kind, profile ? instrument : undefined);
  const from = size === 1 ? F.START : { x: 1, z: 1 };
  const to = size === 1 ? F.MARKS.ring : { x: 9 * stride + 1, z: 1 };
  function once(mode) {
    const probe = reset();
    const heap = process.memoryUsage().heapUsed, start = now();
    const base = R.survey(ground), surveyed = now();
    const g = size === 1 ? base : join(base, R.STEP), linked = now();
    const f = R.toward(g, to.x, to.z), flowed = now();
    const path = f && R.path(f, from.x, from.z), traced = now();
    const ahead = path && R.ahead(path.points, 14), guided = now();
    const nearest = R.openNear(g, to.x, to.z), snapped = now();
    const delta = process.memoryUsage().heapUsed - heap;
    if (!mode) return;
    const route = size === 10 && f ? walk(R, f, from) : null;
    return {
      mode, survey_ms: surveyed - start, connect_ms: size === 1 ? 0 : linked - surveyed,
      toward_ms: flowed - linked, path_ms: traced - flowed, ahead_ms: guided - traced,
      openNear_ms: snapped - guided, heap_delta: delta, cells, gaps: base.cost.length - cells,
      open: base.cost.filter(Boolean).length, link_cells: g.added ?? 0,
      result: path && ahead && nearest >= 0 && (size === 1 || route) ? 'PASS' : 'FAIL',
      digest: hash([hash(base.cost), f && hash(f.far), path, ahead, nearest, route]),
      ...(profile && probe)
    };
  }
  const cold = once('cold');
  for (let i = 0; i < 3; i++) once();
  return [cold, once('warm')];
}

if (process.argv[2] === '--worker') {
  console.log(JSON.stringify(await run(process.argv[3], process.argv[4] === 'profile')));
} else {
  const [base, out, kinds = 'area,world,ten', count = '20'] = process.argv.slice(2);
  const n = Number(count);
  assert.ok(base && out && Number.isInteger(n) && n >= 20 && n % 2 === 0);
  const roots = { A: resolve(base), B: process.cwd() };
  assert.notEqual(roots.A, roots.B);
  const revisions = {};
  for (const [side, cwd] of Object.entries(roots)) {
    execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'src', 'index.html'], { cwd });
    revisions[side] = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
  }
  const environment = [os.platform(), os.release(), os.arch(), os.cpus()[0].model, process.version, os.endianness()].join(' / ');
  mkdirSync(out, { recursive: true });
  let bad = 0;
  for (const kind of kinds.split(',')) {
    assert.ok(['area', 'world', 'ten'].includes(kind));
    const file = resolve(out, kind + '.jsonl');
    writeFileSync(file, '', { flag: 'wx' });
    const counts = {};
    let expected;
    // Probe runs have their own processes, samples and file. Counts are deterministic
    // for a fixed route and come from the independent run with the same digest.
    for (const profile of [true, false]) {
      const target = profile ? resolve(out, kind + '-profile.jsonl') : file;
      for (let i = 1; i <= n; i++) {
        const order = i % 2 ? 'AB' : 'BA';
        for (const side of order) {
          const meta = { side, revision: revisions[side], environment, kind, size: kind === 'ten' ? 10 : 1,
            locks: kind === 'area' ? 'pass-closed' : 'pass-open', seed: [3131, 5151], order, iteration: i };
          let rows;
          try {
            rows = JSON.parse(execFileSync(process.execPath,
              ['--no-warnings', import.meta.filename, '--worker', kind, profile ? 'profile' : 'clean'],
              { cwd: roots[side], encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
          } catch (e) {
            rows = ['cold','warm'].map(mode => ({ mode, result: 'FAIL', exit: e.status, error: e.code || 'worker failed' }));
          }
          for (const row of rows) {
            const key = side + row.mode;
            expected ??= row.digest;
            if (profile && row.digest) counts[key] ??= row.segments_checked;
            row.segments_checked ??= counts[key];
            if (row.digest !== expected || counts[key] !== row.segments_checked) row.result = 'FAIL';
            if (row.result !== 'PASS') bad++;
            appendFileSync(target, JSON.stringify({ ...meta, ...row }) + '\n');
          }
        }
        console.error(new Date().toISOString(), kind, profile ? 'profile' : 'clean', i, '/', n, 'failures', bad);
      }
    }
  }
  process.exitCode = bad ? 2 : 0;
}
