// Independent reconstruction of the published ledgers from ID checkpoints.
// --progress [--holdout] checks the latest complete index without writing.
import { strict as assert } from 'node:assert'
import { readFileSync, readdirSync } from 'node:fs'
import { hash, jsonl } from './base.mjs'
import { check } from './plan.mjs'
import { file, identity, readDetail, save, schedule, sorted, validate, verifiedLock } from './protocol.mjs'
import { sum } from './select.mjs'

const progress = process.argv.includes('--progress')
const partialPhase = process.argv.includes('--holdout') ? 'holdout' : 'search'
const searchOnly = process.argv.includes('--search')
assert(progress || partialPhase !== 'holdout', 'use --progress --holdout or omit both for a full audit')
assert(!(progress && searchOnly), 'use --search to require complete search, --progress to allow partial')
const stamp = identity()
const lock = searchOnly || (progress && partialPhase === 'search') ? null : verifiedLock()
const why = ['lean', 'push', 'crack', 'ram', 'chain', 'old']
const stats = () => Object.fromEntries(why.map(k => [k, { count: 0, minSeconds: null, maxDegrees: null }]))
const layouts = new Map(), search = new Map()
const gear = new Set()

function near(a, b, r, what) {
  assert(Number.isFinite(a) && Math.abs(a - b) < 1e-5, r.id + ' ' + what + ' ' + a + ' vs ' + b)
}

// Derive layout angles and every aim offset again from the two streams,
// including unused draws on waits. Neither stream consumes in-game draws.
function random(state) {
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let v = Math.imul(state ^ (state >>> 15), state | 1)
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61)
    return ((v ^ (v >>> 14)) >>> 0) / (2 ** 32)
  }
}

function checkInputs(r, tr, report) {
  const [,, rain, stone, push] = tr.applied
  const weapon = tr.initial.gear[r.strategy === 'rock' ? 3 : 0]
  const cost = { rain, stone, push, shot: weapon.mana }
  const actions = { rain: 0, stone: 0, push: 0, shot: 0 }
  const waits = { aim: 0, cooldown: 0, mana: 0, charge: 0, cast: 0 }
  let charge = null, lastShot = -Infinity, spent = 0, cutoff = r.ticks
  const casts = [], shots = []
  const roll = random(r.gameSeed ^ 0x4f27c91b)
  const offset = () => (roll() + roll() - 1) * 0.35
  const nextCast = { rain: 0, stone: 0, push: 0 }
  const effect = { rain: 'rain', rise: 'stone', stuck: 'stone', gust: 'push' }
  const completions = tr.events.filter(e => Object.hasOwn(effect, e.type))
  let busyUntil = 0
  for (const a of tr.inputs) {
    const expected = { x: offset(), z: offset() }
    if (a.tick < busyUntil) assert.equal(a.reason, 'cast', r.id)
    if (a.action === 'wait') {
      assert(Object.hasOwn(waits, a.reason))
      ++waits[a.reason]
      continue
    }
    if (a.action === 'charge') {
      assert.equal(charge, null)
      assert.notEqual(r.strategy, 'terrain')
      assert(a.tick - lastShot >= 60 * 0.35 * weapon.cast - 1e-8)
      charge = a.tick
      continue
    }
    assert(Object.hasOwn(cost, a.action))
    assert.deepEqual(a.jitter, expected, r.id)
    const jitter = Math.max(Math.abs(a.jitter.x), Math.abs(a.jitter.z))
    assert(jitter <= 0.35)
    report.maxJitterAxis = Math.max(report.maxJitterAxis, jitter)
    if (a.action === 'shot') {
      assert(charge != null && !a.cancelled && r.strategy !== 'terrain')
      assert.equal(a.chargedTicks, a.tick - charge)
      assert(a.chargedTicks >= 60 * 1.15 * weapon.cast - 1e-8)
      charge = null
      lastShot = a.tick
      shots.push(a.tick + 1)
    } else {
      assert.equal(charge, null)
      assert(['mixed', 'terrain'].includes(r.strategy))
      if (r.strategy === 'mixed') assert(a.count >= 2 || a.wetHit)
      if (a.cancelled) {
        assert.equal(a.cost, undefined)
        ++waits.aim
        ++report.cancelled
        continue
      }
      assert(a.tick >= nextCast[a.action], r.id + ' cooldown')
      const duration = { rain: 72, stone: 36, push: 15 }[a.action]
      // The original fire() uses only 0.4s of rest and refunds a blocked
      // rise. Date the cooldown from the recorded completion, not key-down.
      // Hit stop can stretch a cast. Its nominal duration is a lower bound.
      // Only the last cast can be interrupted by the match ending.
      const finish = completions[casts.length]
      if (finish) {
        assert.equal(effect[finish.type], a.action, r.id)
        assert(finish.tick >= a.tick + duration && finish.tick <= r.ticks, r.id + ' cast time')
      } else ++report.unfinishedCasts
      const rest = finish?.type === 'stuck' ? 0.4 : { rain: tr.applied[1], stone: 4, push: 3 }[a.action]
      busyUntil = finish?.tick ?? (r.ticks + 1)
      nextCast[a.action] = busyUntil + 60 * rest
      casts.push([a.tick + 1, a.action])
    }
    assert.equal(a.cost, cost[a.action])
    ++actions[a.action]
    spent += a.cost
    if (spent > 80) cutoff = Math.min(cutoff, a.tick)
  }
  assert.deepEqual(tr.events.filter(e => e.type === 'cast').map(e => [e.tick, e.spell]), casts, r.id)
  assert(completions.length === casts.length || completions.length === casts.length - 1)
  assert.deepEqual(tr.shots.map(s => s.tick), shots, r.id)
  for (const key of Object.keys(actions)) assert.equal(actions[key], r[key], r.id)
  assert.equal(r.shotHit, tr.shots.filter(s => s.hit).length)
  assert.equal(r.inFlight, tr.shots.filter(s => s.pending).length)
  assert.equal(r.refund, stone * tr.events.filter(e => e.type === 'stuck').length)
  assert.equal(r.win80, r.outcome === 'win' && spent <= 80)
  assert.deepEqual(r.wait, waits)
  assert.equal(spent, r.mana)
  return cutoff
}

function checkDamage(r, tr, cutoff, report) {
  const sources = Object.fromEntries(Object.keys(r.sources).map(k => [k, 0]))
  const targets = new Map(tr.initial.foes.map(f => [f.id, { ...f, loss: 0, heal: 0 }]))
  const deaths = []
  let first = 0, partial = false
  const causedBy = (type, e) => tr.events.find(x =>
    x.type === type && x.tick === e.tick && (e.post == null || x.post === e.post))
  for (const e of tr.damage) {
    assert(e.tick > 0 && e.tick <= r.ticks && targets.has(e.id))
    assert(e.loss > 0 && e.before > e.after && Object.hasOwn(sources, e.source))
    assert(e.depth == null || Number.isInteger(e.depth) && e.depth >= 0)
    near(e.loss, Math.max(0, e.before) - Math.max(0, e.after), r, 'loss')
    near(e.overkill, e.before - e.after - e.loss, r, 'overkill')
    if (e.world) {
      near(e.reported, e.before - e.after, r, 'Rust')
      if (e.source !== 'unknown') {
        assert(e.contact.length && e.contact.every(p => p.source === e.source))
        near(sum(e.contact, p => p.raw), e.reported, r, 'contact')
      } else ++report.unknownWorld
    }
    if (e.source === 'rise') {
      near(e.before - e.after, tr.applied[7], r, 'rise')
      assert(causedBy('rise', e), r.id)
    }
    if (e.source === 'shock') {
      near(e.unscaled, tr.applied[5], r, 'shock')
      assert.equal(causedBy('land', e)?.depth, e.depth, r.id)
    }
    if (e.source === 'push') assert(causedBy('gust', e), r.id)
    if (e.source === 'direct') assert(tr.shots[e.shot]?.tick <= e.tick, r.id)
    if (e.source === 'unknown') {
      ++report.unknownWrites
      report.unknownLoss += e.loss
    }
    if (e.tick <= cutoff) first += e.loss
    if (e.after <= 0) deaths.push(e.tick)
    targets.get(e.id).loss += e.loss
    sources[e.source] += e.loss
  }
  for (const h of tr.heals) {
    assert(h.start <= h.end && h.end <= r.ticks && h.to > h.from)
    if (h.id === 'player') continue
    targets.get(h.id).heal += h.to - h.from
    const max = targets.get(h.id).hp
    // A return home can also set HP to full on the last tick, recorded
    // separately from the ordinary 25%-per-second write on that same tick.
    const regen = n => Math.min(max - h.from, n * max / 240)
    if (h.end > h.start || h.to < max) near(h.to - h.from, regen(h.end - h.start + 1), r, 'regen')
    if (h.end <= cutoff) first -= h.to - h.from
    else if (h.start <= cutoff) {
      partial = true
      first -= regen(cutoff - h.start + 1)
    }
  }
  if (partial) ++report.first80DuringHeal
  near(first, r.first80, r, 'first80')
  assert.equal(deaths.length, r.kills)
  const penultimate = deaths[targets.size - 2]
  const last = targets.size === 1 ? 0 : penultimate != null && penultimate !== deaths[targets.size - 1]
    ? penultimate / 60 : null
  assert.equal(r.lastStart, last, r.id + ' last')
  if (last != null && r.outcome === 'win') near(r.lastSeconds, r.seconds - last, r, 'last seconds')
  else assert.equal(r.lastSeconds, null)
  assert.equal(r.firstHit, tr.damage.length ? tr.damage[0].tick / 60 : null)
  let effective = 0
  for (const [i, f] of [...targets.values()].entries()) {
    near(f.hp - f.loss + f.heal, r.endHP[i], r, 'endHP')
    effective += Math.max(0, Math.min(f.hp, f.hp - r.endHP[i]))
  }
  near(effective, r.effective, r, 'effective')
  near(sum(tr.initial.foes, f => f.hp), r.enemyHP, r, 'start')
  near(sum([...targets.values()], f => f.heal), r.healed, r, 'healed')
  near(sum(tr.damage, e => e.overkill), r.overkill, r, 'excess')
  for (const k of Object.keys(sources)) near(sources[k], r.sources[k], r, k)
  const chain = tr.damage.filter(e => e.source === 'shock' && e.depth >= 1)
  near(sum(chain, e => e.loss), r.chainShock, r, 'chain')
  assert.equal(chain.length, r.chainHits)
  assert.equal(tr.damage.filter(e => e.world).length, r.worldWrites)
  assert.equal(tr.events.filter(e => e.type === 'land' && e.depth >= 1).length, r.chainTriggers)
  const landings = tr.events.filter(e => e.type === 'land')
  assert.equal(landings.length, r.land)
  // The field's per-cast hit flag must agree with at least one enemy HP
  // decrement on that projectile. A multi-target hit is still one shot.
  const directShots = new Set(tr.damage.filter(e => e.source === 'direct').map(e => e.shot))
  for (const [i, shot] of tr.shots.entries()) {
    assert.equal(shot.hit, directShots.has(i), r.id + ' shot ' + i)
    assert(!(shot.hit && shot.pending), r.id + ' hit still pending')
  }
  report.shots += tr.shots.length
  report.shotsWithLoss += directShots.size
  report.missedShots += r.shotMiss
  report.unresolvedShots += r.inFlight
  const contacts = new Set(tr.damage.flatMap(e => e.source === 'crush'
    ? e.contact.map(p => p.post) : e.source === 'shock' ? [e.post] : []))
  assert.equal(landings.filter(e => contacts.has(e.post)).length, r.landHit)
  assert.equal(new Set(tr.damage.filter(e => e.source === 'rise').map(e => e.post)).size, r.riseHit)
  assert.deepEqual(tr.events.filter(e => e.type === 'fall').map(e => [e.tick, e.post]),
    tr.falls.map(e => [e.frame, e.post]))
  near(sum(tr.hero, h => h.before - h.after), r.taken, r, 'hero')
  near(sum(tr.hero.filter(h => h.collapse), h => h.before - h.after), r.self, r, 'self')
  near(sum(tr.heals.filter(h => h.id === 'player'), h => h.to - h.from), r.heroHeal, r, 'hero heal')
  near(100 + r.heroHeal + r.refill - r.taken, r.hp, r, 'hero HP')
  assert.equal(r.simultaneous, r.outcome === 'death' && r.endHP.every(h => h === 0))
  report.worldHits += r.worldHits
  report.worldWrites += r.worldWrites
  report.hpLoss += r.actual
  report.hpWrites += tr.damage.length
  report.simultaneous += +r.simultaneous
}

function checkPlacement(r, tr, cells) {
  const { positions, start, foes, player } = tr.initial
  const key = r.seed + '/' + r.scene
  if (layouts.has(key)) assert.equal(r.initialSha256, layouts.get(key))
  layouts.set(key, r.initialSha256)
  gear.add(hash(JSON.stringify(tr.initial.gear)))
  assert.deepEqual([player.x, player.z], [-13, 180])
  assert.deepEqual(foes.map(f => f.kind), r.scene === 'horn1' ? ['horn'] : ['horn', 'fox', 'fox', 'horn', 'spore', 'fox'])
  const entry = cells[r.scene] ??= { layouts: 0, adjusted: 0, moved: 0, maxAngle: 0, minGap: null, minObstacle: null,
    minPair: null, minPlayer: null, maxPlayer: null, maxRange: 0, awayTicks: 0, awayGames: 0,
    pillarsCreated: 0, initialPosts: 8, rows: 0, seen: new Set() }
  entry.maxRange = Math.max(entry.maxRange, r.maxRange)
  entry.awayTicks += r.awayTicks
  entry.awayGames += +(r.awayTicks > 0)
  entry.pillarsCreated += r.raised
  ++entry.rows
  if (entry.seen.has(r.seed)) return
  entry.seen.add(r.seed)
  ++entry.layouts
  const min = (k, v) => { entry[k] = Math.min(v, entry[k] ?? Infinity) }
  const roll = random(r.gameSeed)
  for (const [i, p] of positions.entries()) {
    assert.equal(p.angle, (i / positions.length) * 6.283 + roll(), r.id)
    near(p.x, foes[i].x, r, 'x')
    near(p.z, foes[i].z, r, 'z')
    near(Math.hypot(p.x + 13, p.z - 192), r.radius, r, 'ring')
    near(p.x, -13 + Math.sin(p.angle + p.shift) * r.radius, r, 'angle x')
    near(p.z, 192 + Math.cos(p.angle + p.shift) * r.radius, r, 'angle z')
    if (p.shift) ++entry.moved
    entry.maxAngle = Math.max(entry.maxAngle, Math.abs(p.shift))
  }
  if (positions.some(p => p.shift)) ++entry.adjusted
  for (const pair of start.pairs) {
    min('minGap', pair.gap)
    min('minPair', pair.distance)
  }
  min('minObstacle', start.obstacle)
  min('minPlayer', start.closest)
  entry.maxPlayer = Math.max(...start.hero, entry.maxPlayer ?? 0)
}

function audit(phase) {
  const jobs = schedule(phase, lock), expected = new Map(jobs.map(j => [j.id, j]))
  // Read once so an in-progress atomic checkpoint cannot change under us.
  const bytes = readFileSync(file(phase + '.jsonl'), 'utf8')
  const index = bytes.split('\n').filter(Boolean).map(s => JSON.parse(s))
  const ids = new Set(index.map(r => r.id))
  assert.equal(ids.size, index.length, 'duplicate')
  assert.equal(hash(sorted(index)), hash(bytes), 'index must already be in bytewise ID order')
  if (['search', 'holdout'].includes(phase)) {
    const missing = check(jobs, index)
    if (!progress) assert.deepEqual(missing, [])
  }
  if (!progress) {
    assert.equal(index.length, expected.size)
    const stored = readdirSync(file('detail/' + phase), { recursive: true })
      .filter(p => p.endsWith('.json.gz')).map(p => phase + '/' + p.slice(0, -8).replaceAll('\\', '/'))
    assert.deepEqual(new Set(stored), ids)
    assert.equal(jsonl(file(phase + '.pending.jsonl')).length, 0)
    if (['search', 'holdout'].includes(phase)) assert.deepEqual(jsonl(file(phase + '.jobs.jsonl')), jobs)
  }
  const report = {
    phase, scheduled: jobs.length, rows: index.length, missing: jobs.length - index.length, duplicates: 0,
    indexSha256: hash(bytes), errors: jsonl(file(phase + '.errors.jsonl')).length,
    verifiedInputs: 0, ticks: 0, maxJitterAxis: 0, cancelled: 0, unfinishedCasts: 0, worldHits: 0, worldWrites: 0,
    shots: 0, shotsWithLoss: 0, missedShots: 0, unresolvedShots: 0,
    hpWrites: 0, hpLoss: 0, unknownWrites: 0, unknownLoss: 0, unknownWorld: 0, first80DuringHeal: 0, simultaneous: 0,
    cells: {}, falls: stats(), byPreset: {}, depth: {}, comparisons: 0,
  }
  for (const row of index) {
    const job = expected.get(row.id)
    assert(job, row.id)
    const packet = readDetail(job.id), tr = packet.trace
    const r = validate(job, packet, stamp)
    assert.deepEqual(r, row)
    checkPlacement(r, tr, report.cells)
    const cutoff = checkInputs(r, tr, report)
    checkDamage(r, tr, cutoff, report)
    report.verifiedInputs += tr.inputs.length
    report.ticks += r.ticks
    const by = report.byPreset[r.preset] ??= stats()
    for (const e of tr.falls) {
      assert(why.includes(e.why), e.why)
      assert(e.shown >= 0.6 - 1e-9 && e.off >= 0 && e.off <= 7 + 1e-9)
      for (const group of [report.falls, by]) {
        const b = group[e.why]
        ++b.count
        b.minSeconds = Math.min(b.minSeconds ?? Infinity, e.shown)
        b.maxDegrees = Math.max(b.maxDegrees ?? 0, e.off)
      }
    }
    for (const e of tr.damage) {
      const d = report.depth[e.depth ?? 'unknown'] ??= {}
      const cell = d[e.source] ??= { count: 0, loss: 0 }
      ++cell.count
      cell.loss += e.loss
    }
    if (phase === 'search') search.set(r.id, r)
    if (r.factor === 1 || phase === 'control' && !r.hpRefill && r.threshold === 'cost') {
      const link = ['search', 'P00', r.scene, r.seed, r.strategy].join('/')
      const ref = search.get(link)
      // Compare every output, including the digest over inputs and all events.
      const { id, phase: name, factor, threshold, ...rest } = r
      const { id: other, phase: phase2, ...match } = ref
      assert.deepEqual(rest, match, r.id + ' P00 mismatch ' + link)
      ++report.comparisons
    }
  }
  for (const s of Object.values(report.cells)) delete s.seen
  assert.equal(report.shots, report.shotsWithLoss + report.missedShots + report.unresolvedShots)
  if (phase === 'chain') assert.equal(report.comparisons, 48)
  if (phase === 'control') assert.equal(report.comparisons, 6)
  console.log(JSON.stringify({ phase, scheduled: report.scheduled, rows: report.rows, missing: report.missing,
    errors: report.errors, comparisons: report.comparisons, hpWrites: report.hpWrites, unknown: report.unknownWrites,
    worldHits: report.worldHits, worldWrites: report.worldWrites, unknownWorld: report.unknownWorld,
    first80DuringHeal: report.first80DuringHeal, falls: report.falls }))
  return report
}
const phases = progress ? { [partialPhase]: audit(partialPhase) } : { search: audit('search') }
if (!progress && lock) {
  for (const phase of ['holdout', 'control', 'chain']) phases[phase] = audit(phase)
  assert.equal(phases.search.rows + phases.holdout.rows, 10_496)
  assert.equal(phases.search.indexSha256, lock.searchSha256)
  assert.equal(layouts.size, 4 * (25 + 64))
}
assert.equal(gear.size, 1, 'equipment drift')
if (!progress) {
  const name = lock ? 'audit.json' : 'search-audit.json'
  save(name, { ...stamp, phases, layouts: layouts.size, gear: [...gear][0] })
}
