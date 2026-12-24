import { strict as assert } from 'node:assert'
import { divide, efficiency, penalty, ratio, sum } from './select.mjs'
import { scenes, strategies } from './plan.mjs'

export const bootstrap = {
  iterations: 5000, seeds: { search: 20261224, holdout: 20261225 }, generator: 'Mulberry32',
  unit: 'seed', interval: 'equal-tailed percentile 95%, linear type 7', target: [1.5, 2.5],
}

const numeric = (a, b) => a - b
function percentile(sorted, p) {
  if (!sorted.length) return null
  const pos = p * (sorted.length - 1)
  const a = Math.floor(pos)
  return sorted[a] + (pos - a) * (sorted[Math.ceil(pos)] - sorted[a])
}
export function quantile(values, p) {
  return percentile([...values].sort(numeric), p)
}
export function interval(estimate, draws, isRatio = true) {
  const defined = draws.filter(Number.isFinite).sort(numeric)
  const low = percentile(defined, 0.025), high = percentile(defined, 0.975)
  const out = { estimate, low, high, undefinedDraws: draws.length - defined.length }
  if (isRatio) {
    const inside = x => x == null ? null : x >= bootstrap.target[0] && x <= bootstrap.target[1]
    out.pointInside = inside(estimate)
    out.intervalInside = low == null || high == null ? null : inside(low) && inside(high)
  }
  return out
}

export function draws(seed, n, times = bootstrap.iterations) {
  assert(Number.isInteger(seed) && n > 0)
  function pick() {
    seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return Math.floor(((t ^ t >>> 14) >>> 0) * n / 4294967296)
  }
  return Array.from({ length: times }, () => Array.from({ length: n }, pick))
}

const win = r => r.outcome === 'win'
const terrain = r => r.rain + r.stone + r.push
const mean = (items, fn) => divide(sum(items, fn), items.length)
function timings(rows, field) {
  const series = rows.map(r => r[field]).filter(Number.isFinite).sort(numeric)
  return { n: series.length, mean: mean(series, t => t), median: percentile(series, 0.5), p90: percentile(series, 0.9) }
}

// All sums include failures. Only explicitly conditional timings use a subset.
// Combat totals, source totals and decision counts can be re-aggregated.
export function summarize(rows) {
  const n = rows.length
  assert(n > 0)
  const wins = rows.filter(win), deaths = rows.filter(r => r.outcome === 'death').length
  const timeouts = rows.filter(r => r.outcome === 'timeout').length
  assert.equal(wins.length + deaths + timeouts, n)
  const totals = {}
  for (const k of [
    'mana', 'effective', 'actual', 'healed', 'overkill', 'refund', 'taken', 'heroHeal', 'self', 'kills',
    'shot', 'shotHit', 'shotMiss', 'inFlight', 'rain', 'stone', 'push', 'raised', 'riseHit', 'fell', 'land',
    'landHit', 'chainTriggers', 'chainHits', 'chainShock', 'worldHits', 'worldWrites',
  ]) totals[k] = sum(rows, r => r[k])
  const grouped = key => Object.fromEntries(Object.keys(rows[0][key]).map(k => [k, sum(rows, r => r[key][k])]))
  const sources = grouped('sources'), waits = grouped('wait')
  const count = fn => sum(rows, r => Number(!!fn(r)))
  const use = {
    both: count(r => terrain(r) && r.shot), shotOnly: count(r => !terrain(r) && r.shot),
    terrainOnly: count(r => terrain(r) && !r.shot), neither: count(r => !terrain(r) && !r.shot),
  }
  assert.equal(Object.values(use).reduce((a, b) => a + b), n)
  const terrainActions = sum(rows, terrain)
  return {
    n, wins: wins.length, deaths, timeouts, winRate: wins.length / n, deathRate: deaths / n, timeoutRate: timeouts / n,
    meanEffective: totals.effective / n, meanMana: totals.mana / n, efficiency: efficiency(rows),
    meanFirst80: mean(rows, r => r.first80), wins80: count(r => r.win80), winRate80: count(r => r.win80) / n,
    meanTaken: totals.taken / n, selfGames: count(r => r.self), meanKills: totals.kills / n,
    penalizedSeconds: mean(rows, penalty) / 60, successTime: timings(wins, 'seconds'),
    firstHit: timings(rows, 'firstHit'), reachedLast: count(r => r.lastStart != null), lastKill: timings(wins, 'lastSeconds'),
    use, terrainActions, terrainGameRate: (use.terrainOnly + use.both) / n,
    terrainActionRate: divide(terrainActions, terrainActions + totals.shot),
    shotHitRate: divide(totals.shotHit, totals.shotHit + totals.shotMiss),
    riseHitRate: divide(totals.riseHit, totals.raised), landHitRate: divide(totals.landHit, totals.land),
    totals, sources, waits,
  }
}

// Descriptive comparison only. A win on one side is not a resource saving
// on a shared victory. Keep asymmetric failures visible alongside the latter.
export function pairedResults(group, reference) {
  assert.equal(group.length, reference.length)
  const bySeed = new Map(reference.map(r => [r.seed, r]))
  assert.equal(bySeed.size, group.length)
  const shared = []
  let winOnly = 0, refOnly = 0, neither = 0
  for (const row of group) {
    const ref = bySeed.get(row.seed)
    assert(ref, 'missing or repeated pair ' + row.seed)
    assert.equal(row.initialSha256, ref.initialSha256)
    bySeed.delete(row.seed)
    if (win(row) && win(ref)) shared.push({
      mana: row.mana - ref.mana, ticks: row.ticks - ref.ticks, taken: row.taken - ref.taken,
    })
    else if (win(row)) ++winOnly
    else if (win(ref)) ++refOnly
    else ++neither
  }
  assert.equal(winOnly + refOnly + shared.length + neither, group.length)
  const count = fn => sum(shared, d => +fn(d))
  return {
    winOnly, refOnly, neither, both: shared.length,
    lessMana: count(d => d.mana < 0), faster: count(d => d.ticks < 0), lessTaken: count(d => d.taken < 0),
    lessManaNoTradeoff: count(d => d.mana < 0 && d.ticks <= 0 && d.taken <= 0),
    meanManaDiff: mean(shared, d => d.mana), meanSecondsDiff: mean(shared, d => d.ticks / 60),
    meanTakenDiff: mean(shared, d => d.taken),
  }
}

function sample(group, indices) {
  let effective = 0, mana = 0, wins = 0
  for (const i of indices) {
    const r = group[i]
    effective += r.effective
    mana += r.mana
    wins += +win(r)
  }
  return { efficiency: divide(effective, mana), wins }
}

// Once per phase draw ONE index matrix, then apply each row jointly to
// every scene, strategy and preset. Align by seed before doing arithmetic.
export function analyzePhase(phase, rows, ids) {
  const seeds = [...new Set(rows.map(r => r.seed))].sort(numeric)
  const n = seeds.length, index = draws(bootstrap.seeds[phase], n)
  const results = Object.fromEntries(ids.map(id => [id, {}]))
  const groups = Map.groupBy(rows, r => [r.preset, r.scene, r.strategy].join('/'))
  assert.equal(groups.size, ids.length * Object.keys(scenes).length * strategies.length)
  for (const scene of Object.keys(scenes)) {
    const samples = new Map()
    for (const id of ids) {
      const block = results[id][scene] = {}
      const cells = {}
      for (const s of strategies) {
        const group = groups.get([id, scene, s].join('/')).sort((a, b) => a.seed - b.seed)
        assert.deepEqual(group.map(r => r.seed), seeds)
        block[s] = summarize(group)
        cells[s] = index.map(xs => sample(group, xs))
      }
      samples.set(id, cells)
    }
    for (const id of ids) {
      const g = results[id][scene], cells = samples.get(id)
      for (const s of strategies) {
        const d = g[s], array = cells[s]
        const result = ref => interval(ratio(d.efficiency, g[ref].efficiency),
          array.map((a, i) => ratio(a.efficiency, cells[ref][i].efficiency)))
        const delta = (other, ref) => interval((d.wins - results[other][scene][ref].wins) / n,
          array.map((a, i) => (a.wins - samples.get(other)[ref][i].wins) / n), false)
        d.vsFire = result('shoot')
        d.vsRock = result('rock')
        d.winChange = delta('P00', s)
        d.winVsFire = delta(id, 'shoot')
        const rowsOf = key => groups.get([id, scene, key].join('/'))
        d.pairedFire = pairedResults(rowsOf(s), rowsOf('shoot'))
        d.pairedRock = pairedResults(rowsOf(s), rowsOf('rock'))
        assert.equal(d.winVsFire.estimate, (d.pairedFire.winOnly - d.pairedFire.refOnly) / n)
      }
    }
  }
  return results
}
