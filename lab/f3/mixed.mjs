// Supplementary after the primary decision. No input to the selector.
// Compare the full mixed strategy to fire, including shot-only deployments.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash, jsonl } from './base.mjs'
import { csv, flatten, labels } from './analyze.mjs'
import { check, scenes } from './plan.mjs'
import { file, atomic, json, schedule, verifiedLock } from './protocol.mjs'
import { bootstrap, draws, interval } from './statistics.mjs'
import { sum } from './select.mjs'

export function costs(rows, fire, resamples) {
  assert(rows.length && rows.length === fire.length)
  const bySeed = new Map(fire.map(r => [r.seed, r]))
  const pairs = rows.slice().sort((a, b) => a.seed - b.seed).map(m => {
    const f = bySeed.get(m.seed)
    assert(f && bySeed.delete(m.seed))
    assert.equal(m.initialSha256, f.initialSha256)
    // No survival conditioning. If there are failures in a new dataset,
    // early deaths cannot be interpreted as saving mana, time or health.
    assert(m.outcome === 'win' && f.outcome === 'win', 'interpret failures separately')
    const paid = m.rain + m.stone + m.push > 0
    const saving = m.mana < f.mana && m.ticks <= f.ticks && m.taken <= f.taken
    return { seed: m.seed, paid, shot: m.shot > 0, saving, identical: m.traceSha256 === f.traceSha256,
      mana: m.mana - f.mana, ticks: m.ticks - f.ticks, taken: m.taken - f.taken }
  })
  const count = choose => pairs.filter(choose).length
  const compare = (k, d = 1) => {
    const mean = a => sum(a, r => r[k]) / (a.length * d)
    return interval(mean(pairs), resamples.map(ix => mean(ix.map(i => pairs[i]))), false)
  }
  return {
    n: pairs.length, usedBoth: count(r => r.paid && r.shot), shotOnly: count(r => !r.paid && r.shot),
    sameShotOnly: count(r => !r.paid && r.shot && r.identical),
    saving: count(r => r.saving), usedBothSaving: count(r => r.paid && r.shot && r.saving),
    usedBothSavingSeeds: pairs.filter(r => r.paid && r.shot && r.saving).map(r => r.seed).join('|'),
    mana: compare('mana'), seconds: compare('ticks', 60), taken: compare('taken'),
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const lock = verifiedLock(), audit = json('audit.json'), data = json('analysis.json')
  assert.deepEqual(lock, data.lock)
  const path = file('holdout.jsonl')
  assert.equal(hash(readFileSync(path)), audit.phases.holdout.indexSha256)
  const records = jsonl(path)
  assert.equal(check(schedule('holdout', lock), records).length, 0)
  const resamples = draws(bootstrap.seeds.holdout, 64)
  const result = []
  for (const scene of Object.keys(scenes)) {
    for (const [preset, label] of Object.entries(labels(lock.picks))) {
      const read = strategy => records.filter(r => r.scene === scene && r.preset === preset && r.strategy === strategy)
      const row = costs(read('mixed'), read('shoot'), resamples)
      const primary = data.holdout[preset][scene].mixed, ref = primary.pairedFire
      assert.equal(row.n, 64)
      assert.equal(row.saving, ref.lessManaNoTradeoff)
      assert.equal(row.shotOnly, primary.use.shotOnly)
      assert.equal(row.usedBoth, primary.use.both)
      for (const key of ['mana', 'seconds', 'taken']) {
        const original = ref['mean' + key[0].toUpperCase() + key.slice(1) + 'Diff']
        assert(Math.abs(row[key].estimate - original) < 1e-9 && !row[key].undefinedDraws)
      }
      result.push({ preset, label, scene, ...flatten(row) })
    }
  }
  const text = csv(result)
  atomic(file('mixed.csv'), text)
  console.log('mixed.csv', result.length, 'descriptive comparisons', hash(text))
}
