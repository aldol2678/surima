import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { hash, jsonl, presets } from './base.mjs'
import { scenes, strategies } from './plan.mjs'
import { atomic, file, json, readDetail, save, verifiedLock } from './protocol.mjs'
import { analyzePhase, bootstrap, summarize } from './statistics.mjs'
import { divide, sum } from './select.mjs'

export const labels = picks => Object.fromEntries(['P00', ...picks].map((id, i) => [id, ['원본', 'A', 'B', 'C'][i]]))

// Review data embedded in the offline comparison. Include only holdout outcomes.
export function makeReview(holdout) {
  return Object.fromEntries(Object.entries(holdout).map(([id, block]) => [id, Object.fromEntries(
    Object.entries(block).map(([scene, b]) => [scene, {
      terrain: b.terrain.wins, mixed: b.mixed.wins, shoot: b.shoot.wins, rock: b.rock.wins,
      ratio: b.terrain.vsFire.estimate, vsRock: b.terrain.vsRock.estimate,
      terrainTime: b.terrain.penalizedSeconds, mixedTime: b.mixed.penalizedSeconds,
      fireTime: b.shoot.penalizedSeconds, rockTime: b.rock.penalizedSeconds,
    }]))]))
}

export function flatten(obj, prefix = '') {
  const row = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') Object.assign(row, flatten(v, prefix + k + '.'))
    else row[prefix + k] = v
  }
  return row
}
export function csv(rows) {
  const cols = [...new Set(rows.flatMap(Object.keys))]
  const quote = v => v == null ? '' : typeof v === 'string' ? '"' + v.replaceAll('"', '""') + '"' : String(v)
  return '\ufeff' + cols.join(',') + '\n' + rows.map(r => cols.map(k => quote(r[k])).join(',') + '\n').join('')
}

export function chainReport(rows) {
  const pairs = Map.groupBy(rows, r => [r.scene, r.seed, r.strategy].join('/'))
  assert.equal(pairs.size, 48)
  const diff = []
  for (const both of pairs.values()) {
    assert.equal(both.length, 2)
    const a = both.find(r => r.factor === 1), b = both.find(r => r.factor === 1.5)
    assert.equal(a.initialSha256, b.initialSha256)
    // No shock on a downstream post means the two games must be identical.
    if (!a.chainHits) assert.equal(a.traceSha256, b.traceSha256, a.id)
    diff.push({
      scene: a.scene, seed: a.seed, strategy: a.strategy, id1: a.id, id15: b.id, identical: a.traceSha256 === b.traceSha256,
      land1: a.chainTriggers, land15: b.chainTriggers, hits1: a.chainHits, hits15: b.chainHits,
      shock1: a.chainShock, shock15: b.chainShock, outcome1: a.outcome, outcome15: b.outcome,
      seconds1: a.seconds, seconds15: b.seconds, mana1: a.mana, mana15: b.mana,
      effective1: a.effective, effective15: b.effective, taken1: a.taken, taken15: b.taken,
    })
  }
  const group = selected => {
    const a = summarize(selected.filter(r => r.factor === 1))
    const b = summarize(selected.filter(r => r.factor === 1.5))
    const n = a.n
    const paired = diff.filter(d => selected.some(r => r.id === d.id1))
    return {
      pairs: n, triggeredGames: paired.filter(p => p.land1).length, affectedGames: paired.filter(p => p.hits1).length,
      outcomeChanges: paired.filter(p => p.outcome1 !== p.outcome15).length,
      identical: paired.filter(p => p.identical).length, base: a, stronger: b,
      deltaWin: b.winRate - a.winRate, deltaSeconds: b.penalizedSeconds - a.penalizedSeconds,
      deltaEfficiency: a.efficiency != null && b.efficiency != null ? b.efficiency - a.efficiency : null,
    }
  }
  const subsets = Object.fromEntries([...Map.groupBy(rows, r => r.scene + '/' + r.strategy)]
    .map(([key, g]) => [key, group(g)]))
  return { total: group(rows), subsets, diff }
}

function controlReport(rows) {
  const output = []
  for (const hpRefill of [false, true]) {
    const baseline = rows.filter(r => r.hpRefill === hpRefill && r.threshold === 'cost')
    for (const threshold of ['cost', 'legacy', 'bare']) {
      const group = rows.filter(r => r.hpRefill === hpRefill && r.threshold === threshold)
      assert.equal(group.length, 6)
      const identical = group.filter(r => baseline.find(b => b.seed === r.seed).traceSha256 === r.traceSha256)
      output.push({ hpRefill, threshold, identicalToCost: identical.length,
        meanRefill: divide(sum(group, r => r.refill), group.length), ...summarize(group) })
    }
  }
  return output
}

// Supplementary diagnosis. Did a new price change the decisions themselves,
// or the mana bill for the same actions? Never used by the selector.
export function inputContrasts(rows, pairs, readTrace = r => readDetail(r.id).trace) {
  const output = []
  const phase = rows[0].phase
  const index = new Map(rows.map(r => [r.id, r]))
  const withoutCost = t => t.inputs.map(({ cost, ...rest }) => rest)
  for (const [from, to] of pairs) for (const strategy of strategies) {
    const base = rows.filter(r => r.scene === 'standard6' && r.preset === from && r.strategy === strategy)
    assert(base.length)
    const target = base.map(a => index.get([phase, to, a.scene, a.seed, strategy].join('/')))
    let sameInput = 0, sameEffects = 0, sameResult = 0
    for (const [i, a] of base.entries()) {
      const b = target[i]
      assert.equal(a.initialSha256, b.initialSha256)
      const x = readTrace(a), y = readTrace(b)
      if (isDeepStrictEqual(withoutCost(x), withoutCost(y))) ++sameInput
      if (['events', 'damage', 'heals', 'hero', 'falls', 'shots'].every(k => isDeepStrictEqual(x[k], y[k]))) ++sameEffects
      if (['outcome', 'ticks', 'hp', 'taken', 'effective', 'endHP'].every(k => isDeepStrictEqual(a[k], b[k]))) ++sameResult
    }
    output.push({ phase, from, to, strategy, n: base.length, sameInput, sameEffects, sameResult,
      manaBefore: sum(base, r => r.mana), manaAfter: sum(target, r => r.mana),
      winsBefore: base.filter(r => r.outcome === 'win').length, winsAfter: target.filter(r => r.outcome === 'win').length })
  }
  return output
}

export function experiment() {
  const lock = verifiedLock(), audit = json('audit.json'), alias = labels(lock.picks)
  const load = phase => {
    const path = file(phase + '.jsonl')
    assert.equal(hash(readFileSync(path)), audit.phases[phase].indexSha256, 'audit again ' + phase)
    return jsonl(path)
  }
  const search = load('search'), holdout = load('holdout')
  assert.equal(search.length, 6400)
  assert.equal(holdout.length, 4096)
  const outcomes = {
    search: analyzePhase('search', search, Object.keys(presets)),
    holdout: analyzePhase('holdout', holdout, Object.keys(alias)),
  }
  const chain = chainReport(load('chain')), control = controlReport(load('control'))
  const candidates = lock.picks.flatMap((p, i) => lock.picks.slice(i + 1).map(q => [p, q]))
  const contrasts = [
    ...inputContrasts(search, ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P10'].map(id => ['P00', id])),
    ...inputContrasts(holdout, [...lock.picks.map(id => ['P00', id]), ...candidates]),
  ]
  const data = { lock, bootstrap, alias, ...outcomes, control, chain, contrasts }
  save('analysis.json', data)
  save('review.json', makeReview(outcomes.holdout))
  const rows = []
  for (const [phase, table] of Object.entries(outcomes)) {
    for (const [preset, block] of Object.entries(table)) {
      for (const scene of Object.keys(scenes)) {
        for (const strategy of strategies) {
          const g = block[scene][strategy]
          rows.push({ phase, preset, label: alias[preset] ?? '', scene, strategy, ...flatten(g) })
        }
      }
    }
  }
  assert.equal(rows.length, 320)
  const saveCSV = (name, rows) => atomic(file(name + '.csv'), csv(rows))
  saveCSV('groups', rows)
  saveCSV('controls', control.map(r => flatten(r)))
  saveCSV('chain-pairs', chain.diff)
  saveCSV('contrasts', contrasts)
  const failures = [...search, ...holdout].filter(r => r.outcome !== 'win')
  if (failures.length) saveCSV('failures', failures.map(r => ({
    id: r.id, outcome: r.outcome, killer: r.killer, seconds: r.seconds, hp: r.hp, effective: r.effective,
    endHP: r.endHP.join('|'), mana: r.mana, taken: r.taken, self: r.self, simultaneous: r.simultaneous,
    trace: 'detail/' + r.id + '.json.gz', replay: 'node replay.mjs ' + r.id,
  })))
  console.log(JSON.stringify({ search: search.length, holdout: holdout.length, groups: rows.length,
    chainPairs: chain.total.pairs, controls: control.length, failures: failures.length, bootstrap }))
  return data
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) experiment()
