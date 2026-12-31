// node tools/route-perf/summary.mjs out [--ten-only] > summary.json
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = process.argv[2];
const tenOnly = process.argv[3] === '--ten-only';
function stats(rows, key) {
  const v = rows.map(r => r[key]).sort((a, b) => a - b);
  assert.ok(v.length && v.every(Number.isFinite), key);
  const mid = (v.length - 1) / 2;
  return { p50: (v[Math.floor(mid)] + v[Math.ceil(mid)]) / 2, p95: v[Math.ceil(v.length * 0.95) - 1], max: v.at(-1) };
}
const summary = {}, revisions = {};
let failures = 0;
const files = ['area', 'world', 'ten', 'area-profile', 'world-profile', 'ten-profile', 'browser-bench'];
for (const file of tenOnly ? ['ten', 'ten-profile'] : files) {
  const rows = readFileSync(resolve(out, file + '.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
  const browser = file === 'browser-bench';
  const modes = browser ? ['first', 'retarget', 'unlock', 'relock', 'pass'] : ['cold', 'warm'];
  const n = rows.length / (2 * modes.length);
  assert.ok(Number.isInteger(n) && n >= 20 && n % 2 === 0);
  const groups = summary[file] = {};
  for (const mode of modes) {
    const group = groups[mode] = {};
    const set = rows.filter(r => r.mode === mode);
    assert.equal(set.length, 2 * n);
    for (const [j, row] of set.entries()) {
      const i = 1 + Math.floor(j / 2);
      assert.equal(row.iteration, i);
      assert.equal(row.order, i % 2 ? 'AB' : 'BA');
      assert.equal(row.side, row.order[j % 2]);
      revisions[row.side] ??= row.revision;
      assert.equal(row.revision, revisions[row.side]);
      assert.equal(row.environment, rows[0].environment);
      if (row.result === 'PASS') {
        assert.equal(row.digest, set[0].digest);
        assert.ok(Number.isInteger(row.segments_checked));
        if (row.kind === 'ten' && 'path_calls' in row) {
          assert.equal(row.path_calls, row.side === 'B' ? 1 : 2);
          assert.deepEqual(row.end, { x: 7201, z: 1 });
          assert.equal(row.path_points, 3610);
          assert.equal(row.path_length, set[0].path_length);
          assert.ok(row.complete_path_ms >= row.path_ms);
        }
        if (browser) assert.deepEqual(row.goal, set[0].goal);
      }
    }
    for (const side of ['A', 'B']) {
      const valid = set.filter(r => r.side === side && r.result === 'PASS');
      failures += n - valid.length;
      const item = group[side] = { n, failures: n - valid.length };
      if (!browser && !file.endsWith('-profile')) {
        item.survey_ge_400 = valid.filter(r => r.survey_ms >= 400).length;
        item.toward_ge_100 = valid.filter(r => r.toward_ms >= 100).length;
      }
      for (const key of Object.keys(valid[0] ?? {})) {
        if (key.endsWith('_ms') || key === 'heap_delta') item[key] = stats(valid, key);
        if (['cells','gaps','open','segments_checked','obstacles_checked','edge_calls','writes','link_cells',
          'path_calls','path_points','path_length'].includes(key)) {
          assert.ok(valid.every(row => row[key] === valid[0][key]));
          item[key] = valid[0][key];
        }
      }
    }
  }
}
if (tenOnly) {
  console.log(JSON.stringify({ revisions, failures, summary }, null, 2));
  process.exit(failures ? 2 : 0);
}
const change = (a, b) => 100 * (b / a - 1);
const { A, B } = summary.area.cold;
const survey = change(A.survey_ms.p50, B.survey_ms.p50);
const toward = change(A.toward_ms.p95, B.toward_ms.p95);
const A12 = { first_survey_p50_pct: survey, toward_p95_pct: toward, pass: survey <= -25 && toward <= 5 };
console.log(JSON.stringify({ revisions, failures, A12, summary }, null, 2));
if (failures || !A12.pass) process.exitCode = 2;
