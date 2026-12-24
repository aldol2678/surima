// Pure arithmetic fixtures only. No writes and no comparison matches.
import test from 'node:test'
import { strict as assert } from 'node:assert'
import { distance, efficiency, rank, ratio } from './select.mjs'
import { analyzePhase, bootstrap, draws, interval, pairedResults, quantile, summarize } from './statistics.mjs'
import { scenes, strategies } from './plan.mjs'
import { schedule } from './protocol.mjs'
import { inputContrasts } from './analyze.mjs'
import { costs } from './mixed.mjs'
import { compareSeeds } from './explore.mjs'

test('mixed pairs retain shot-only savings and separate the pairs that actually used both tactics', () => {
  const row = (seed, mana, terrain, ticks = 60) => ({ seed, mana, ticks, taken: 10, outcome: 'win',
    initialSha256: 'layout' + seed, traceSha256: 'trace' + mana, rain: 0, stone: terrain, push: 0, shot: 3 })
  const mixed = [row(3, 20, 1, 120), row(1, 10, 0), row(2, 15, 1)]
  const shoot = [row(1, 15, 0), row(2, 20, 0), row(3, 25, 0)]
  const sample = [[0, 1, 2], [2, 2, 2], [1, 1, 0]]
  const result = costs(mixed, shoot, sample)
  assert.equal(result.n, 3)
  assert.equal(result.shotOnly, 1)
  assert.equal(result.usedBoth, 2)
  assert.equal(result.saving, 2)
  assert.equal(result.usedBothSaving, 1)
  assert.equal(result.usedBothSavingSeeds, '2')
  assert.equal(result.mana.low, -5)
  assert.equal(result.mana.high, -5)
  assert.equal(result.seconds.estimate, 1 / 3)
  assert.equal(result.taken.estimate, 0)
  assert.throws(() => costs(mixed, shoot.slice().fill(shoot[0]), sample))
  assert.throws(() => costs(mixed, [{ ...shoot[0], outcome: 'death' }, ...shoot.slice(1)], sample))
})

test('the deployment picker requires four distinct strategies with the same start', () => {
  const rows = [2, 1].flatMap(seed => strategies.map(strategy => ({
    phase: 'search', preset: 'P01', scene: 'dense6', strategy, seed, initialSha256: seed,
    rain: 0, stone: 1, push: 2, shot: 0,
  })))
  const games = compareSeeds(rows)['search/P01/dense6']
  assert.deepEqual(games.map(g => g.seed), [1, 2])
  assert.equal(games[0].terrain.terrain, 3)
  assert.throws(() => compareSeeds(rows.slice(1)))
  assert.throws(() => compareSeeds(rows.concat(rows[0])))
  assert.throws(() => compareSeeds([{ ...rows[0], initialSha256: 1 }, ...rows.slice(1)]))
})

test('selection excludes P00 and earlier picks, uses time, changed keys and then ID', () => {
  const item = (id, terrain, mixed, terrainTime, mixedTime, changes, vsFire) =>
    ({ id, terrain, mixed, terrainTime, mixedTime, changes, vsFire })
  const table = [
    item('P00', 0.6, 1, 1, 1, 0, 2),
    item('P05', 0.8, 1, 9, 5, 1, 2),
    item('P02', 0.8, 1, 8, 5, 1, 1),
    item('P01', 0.8, 1, 8, 5, 1, 1),
    item('P03', 0.8, 1, 8, 5, 2, 1),
    item('P04', 0.6, 1, 8, 6, 3, 1.5),
    item('P06', 0.4, 1, 2, 9, 2, 2),
  ]
  assert.deepEqual(rank(table), { picks: ['P01', 'P02', 'P04'], fallback: false, noWins: false })
  assert.deepEqual(table.map(t => t.id), ['P00', 'P05', 'P02', 'P01', 'P03', 'P04', 'P06'])
  assert.equal(distance(2.5), 0)
  assert.equal(distance(3), 0.5)
  assert.equal(distance(null), Infinity)
  table[0].terrain = 1
  assert.deepEqual(rank(table), { picks: ['P01', 'P02', 'P03'], fallback: true, noWins: false })
  for (const r of table) r.terrain = 0
  assert.equal(rank(table).noWins, true)
})

test('efficiency is a ratio of totals, zero denominators stay undefined', () => {
  assert.equal(efficiency([{ effective: 10, mana: 1 }, { effective: 6, mana: 9 }]), 1.6)
  assert.equal(efficiency([{ effective: 10, mana: 0 }]), null)
  assert.equal(ratio(1, 0), null)
  assert.equal(ratio(1, null), null)
  assert.equal(ratio(null, 2), null)
  assert.equal(ratio(0, 2), 0)
  assert.equal(quantile([], 0.9), null)
  assert.equal(quantile([3, 4, 1, 2], 0.5), 2.5)
  assert.equal(quantile([0, 10], 0.9), 9)
  assert.deepEqual(interval(1.75, [1, null, 3]), {
    estimate: 1.75, low: 1.05, high: 2.95, undefinedDraws: 1, pointInside: true, intervalInside: false,
  })
  assert.deepEqual(interval(null, [null]), {
    estimate: null, low: null, high: null, undefinedDraws: 1, pointInside: null, intervalInside: null,
  })
  assert.equal(interval(1.5, [1.5, 2.5]).intervalInside, true)
})

const sample = (seed, outcome, seconds) => ({
  seed, outcome, seconds, ticks: 60 * seconds, mana: 10, effective: 12, first80: 12, win80: outcome === 'win',
  actual: 12, healed: 0, overkill: 0, refund: 0, taken: 5, heroHeal: 0, self: 0, kills: 0,
  shot: 1, shotHit: 1, shotMiss: 0, inFlight: 0, rain: 0, stone: 0, push: 0, raised: 0, riseHit: 0,
  fell: 0, land: 0, landHit: 0, chainTriggers: 0, chainHits: 0, chainShock: 0, worldHits: 0, worldWrites: 0,
  sources: { direct: 12 }, wait: { aim: 0 }, firstHit: 0.5, lastStart: null, lastSeconds: null,
})
test('early death and timeout count for 150s, while the successful timing excludes both', () => {
  const d = summarize([sample(1, 'win', 3), sample(2, 'death', 1), sample(3, 'timeout', 150)])
  assert.equal(d.penalizedSeconds, 101)
  assert.equal(d.successTime.median, 3)
  assert.equal(d.lastKill.mean, null)
  assert.deepEqual([d.winRate, d.deathRate, d.timeoutRate], [1 / 3, 1 / 3, 1 / 3])
  assert.equal(d.use.shotOnly, 3)
  assert.equal(d.landHitRate, null)
  assert.equal(d.terrainActionRate, 0)
})

test('resampling aligns shuffled identical outcomes and proportional performance by seed', () => {
  const ids = ['P00', 'P01'], rows = []
  for (const scene of Object.keys(scenes)) for (const strategy of strategies) for (const preset of ids) {
    for (const seed of (preset === 'P00' ? [1, 2] : [2, 1])) {
      rows.push({
        ...sample(seed, seed === 1 ? 'win' : 'death', seed * 2), scene, strategy, preset,
        effective: seed === 1 ? (strategy === 'terrain' ? 20 : 10) : 0,
      })
    }
  }
  const result = analyzePhase('search', rows, ids).P01.standard6.terrain
  const na = draws(bootstrap.seeds.search, 2).filter(x => x[0] === 1 && x[1] === 1).length
  assert(na > 0 && na < bootstrap.iterations)
  assert.deepEqual(result.vsFire, { estimate: 2, low: 2, high: 2, undefinedDraws: na, pointInside: true, intervalInside: true })
  assert.deepEqual(result.winChange, { estimate: 0, low: 0, high: 0, undefinedDraws: 0 })
  assert.deepEqual(draws(19, 3, 3), draws(19, 3, 3))
  assert.notDeepEqual(draws(18, 3, 3), draws(19, 3, 3))
  assert.throws(() => analyzePhase('search', rows.slice(1), ids))
})

test('control and chain jobs have disjoint IDs outside the main search', () => {
  const core = schedule('search'), chain = schedule('chain'), controls = schedule('control')
  assert.equal(new Set([...core, ...chain, ...controls].map(j => j.id)).size, 6400 + 96 + 36)
  assert.equal(chain.filter(j => j.factor === 1.5).length, 48)
  assert.equal(controls.filter(j => j.hpRefill).length, 18)
  assert(chain.every(j => j.preset === 'P00' && j.seed <= 1012 && ['terrain', 'mixed'].includes(j.strategy)))
})

test('paired savings condition on two wins, preserve one-sided wins and reject incompatible layouts', () => {
  const left = [sample(1, 'win', 3), sample(2, 'death', 7), sample(3, 'win', 4),
    sample(4, 'death', 1), { ...sample(5, 'win', 4), mana: 5 }]
  const right = [sample(5, 'win', 3), sample(4, 'timeout', 150), sample(3, 'death', 1), sample(2, 'win', 2),
    { ...sample(1, 'win', 4), taken: 10, mana: 15 }]
  assert.deepEqual(pairedResults(left, right), { winOnly: 1, refOnly: 1, neither: 1, both: 2,
    lessMana: 2, faster: 1, lessTaken: 1, lessManaNoTradeoff: 1,
    meanManaDiff: -5, meanSecondsDiff: 0, meanTakenDiff: -2.5 })
  assert.equal(pairedResults([left[1]], [right[3]]).meanManaDiff, null)
  assert.throws(() => pairedResults([left[0]], [right[0]]))
  assert.throws(() => pairedResults([left[0]], [{ ...right[4], initialSha256: 'other' }]))
  assert.throws(() => pairedResults([left[0], left[0]], [right[4], right[3]]))
})

test('a cost-only change preserves input and combat equality, a changed aim does not', () => {
  const rows = []
  for (const strategy of strategies) for (const preset of ['P00', 'P03']) {
    const id = ['search', preset, 'standard6', 1, strategy].join('/')
    const mana = preset === 'P00' ? 12 : 8
    rows.push({ ...sample(1, 'win', 8), id, phase: 'search', preset, strategy, mana,
      scene: 'standard6', initialSha256: 'same' })
  }
  const pair = [['P00', 'P03']]
  const read = r => ({ inputs: [{ action: 'stone', cost: r.mana, tick: 0, x: 1 }], damage: [{ loss: 12 }] })
  const [same] = inputContrasts(rows, pair, read)
  assert.deepEqual([same.sameInput, same.sameEffects, same.sameResult, same.manaBefore, same.manaAfter],
    [1, 1, 1, 12, 8])
  const [changed] = inputContrasts(rows, pair, r => {
    const trace = read(r)
    if (r.preset === 'P03') ++trace.inputs[0].x
    return trace
  })
  assert.equal(changed.sameInput, 0)
  rows[1].initialSha256 = 'different'
  assert.throws(() => inputContrasts(rows, pair, read))
})
