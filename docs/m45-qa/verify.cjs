// Check the recorded evidence offline. No network requests or game state writes.
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const read = file => readFileSync(join(__dirname, file));
const json = file => JSON.parse(read('evidence/' + file));
const lines = file => read('evidence/' + file).toString().split('\n').filter(x => x.startsWith('{')).map(x => JSON.parse(x));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const sums = read('SHA256SUMS').toString().trim().split('\n');
for (const line of sums) {
  const [expected, file] = line.split('  ');
  assert.equal(sha(read(file)), expected, file);
}
console.log('PASS checked files', sums.length);

const build = json('perf.json').candidate;
const pages = lines('preview.log').filter(row => row.sha256);
assert.equal(pages.length, 6);
assert(pages.every(row => row.status === 200 && row.sha256 === build.sha256));
assert.equal(json('perf-solo.json').candidate.sha256, build.sha256);
console.log('PASS Worker HTML', build.sha256);

function outcomes(row) {
  const at = entry => entry.tick - (row.time || 0);
  return {
    casts: row.log.filter(e => e.type === 'cast').map(e => [at(e), e.e, e.cost]),
    ground: row.log.filter(e => e.type === 'ground').map(e => [at(e), e.land, e.cells.length, e.targets.length]),
    pairs: row.log.filter(e => e.type === 'reaction').map(e => [at(e), e.name]),
    reserved: row.log.filter(e => e.type === 'reserve').map(e => [at(e), e.token.node, e.when, e.due - e.tick])
  };
}
const loans = json('plays.json');
assert.deepEqual(loans.map(x => x.mana), [31, 32, 17, 31, 42, 46]);
for (const device of ['pc', 'touch']) {
  const ui = json('ui-final/' + device + '-plays.json');
  const field = json('field-' + device + '.json');
  assert.equal(ui.length, loans.length);
  assert.equal(field.length, loans.length);
  for (const [i, trial] of loans.entries()) {
    const live = field[i], view = ui[i], n = i + 1;
    assert.deepEqual([trial.n, live.n, view.n], [n, n, n]);
    assert.deepEqual(outcomes(live), outcomes(trial), device + ' P' + n);
    assert(view.clock.endsWith(' ' + trial.tick + '틱'));
    assert.equal(Number(view.result.match(/잔량\s*([\d.]+)/)[1]), trial.mana);
    assert.equal(live.spend, 60 - trial.mana);
    assert(Math.abs(live.before + live.regen - live.spend - live.mana) < 1e-8);
    for (const key of ['ui-final/' + device + '-p', 'field-' + device + '-P']) {
      const shot = when => read('evidence/' + key + n + '-' + when + '.jpg');
      assert.notEqual(sha(shot('before')), sha(shot('after')));
    }
  }
  const layouts = json('ui-final/' + device + '-layouts.json');
  assert.equal(layouts.length, device === 'pc' ? 2 : 5);
  assert(layouts.every(v => !v.overflow && !v.tooSmall.length && !v.hidden.length));
  console.log('PASS P1–P6', device, 'events, cost, lab clock, screens, layout');
}

for (const file of ['perf.json', 'perf-solo.json']) {
  const {raw, errors, stress, offDeltaP95} = json(file);
  assert.deepEqual(errors, []);
  assert.equal(stress.out.length, 100);
  assert.equal(stress.raf, 0);
  assert.equal(stress.added, stress.removed);
  const clean = record => Object.values(record).every(v => v === 0);
  assert(stress.out.every(row => clean(row.end)));
  for (const mode of ['#79', 'off', 'M4', 'M5', 'both']) {
    assert.equal(raw[mode].length, 10);
    assert(raw[mode].every(row => clean(row.retained)));
  }
  assert.deepEqual(raw['#79'].map(row => row.active), raw.off.map(row => row.active));
  console.log('PASS cleanup', file, 'off p95 delta', (offDeltaP95 * 100).toFixed(2) + '%');
}
const turns = lines('soak.log');
assert(turns.at(-1).ms >= 600000);
const tick = str => Number(str.match(/(\d+)틱/)[1]);
for (const row of turns) {
  assert.equal(tick(row.after) - tick(row.before), 6);
  assert.equal(row.jsEventListeners, turns[0].jsEventListeners);
}
console.log('PASS pause and reload', turns.length);
