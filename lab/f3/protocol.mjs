import { strict as assert } from 'node:assert'
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { base, plan } from './plan.mjs'
import { byId, gameHash, hash, here, jsonl, lines, presets, read } from './base.mjs'
import { select } from './select.mjs'

export const out = process.env.F3_OUT || join(here, 'out')
export const file = name => join(out, name)
export const recordPath = id => file('detail/' + id + '.json.gz')
export const sorted = rows => lines([...rows].sort(byId))
export const json = name => JSON.parse(readFileSync(file(name), 'utf8'))
export const readDetail = id => JSON.parse(gunzipSync(readFileSync(recordPath(id))))
export function atomic(path, content, exclusive = false) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = path + '.' + process.pid + '.part'
  writeFileSync(tmp, content, { flush: true })
  if (exclusive) assert(!existsSync(path), 'existing record ' + path)
  renameSync(tmp, path)
}
export const save = (name, value) => atomic(file(name), JSON.stringify(value, null, 2) + '\n')

// These digests include every input to play and selection. Report/UI code
// cannot silently change how a fight was run or a candidate was picked.
export function identity() {
  const digest = names => hash(lines(names.sort().map(name => [name, hash(read(name))])))
  return {
    base, gameHash,
    runnerSha256: digest(['base.mjs', 'page.mjs', 'match.mjs', 'scenario.mjs', 'fight.mjs', 'policy.mjs',
      'meter.mjs', 'run.mjs', 'protocol.mjs', '../../docs/invasion.bot.js']),
    rulesSha256: digest(['PLAN.md', 'select.mjs', 'plan.mjs', 'presets.json', 'verify.mjs']),
  }
}

export function schedule(phase, lock) {
  if (['search', 'holdout'].includes(phase)) return plan(phase, lock)
  const jobs = []
  for (const t of plan('search')) {
    if (t.preset !== 'P00') continue
    if (phase === 'chain' && t.seed <= 1012 && ['standard6', 'dense6'].includes(t.scene) &&
      ['terrain', 'mixed'].includes(t.strategy)) {
      for (const factor of [1, 1.5]) {
        const id = [phase, 'P00', t.scene, t.seed, t.strategy, factor].join('/')
        jobs.push({ ...t, phase, id, factor })
      }
    }
    if (phase === 'control' && t.seed <= 1006 && t.scene === 'standard6' && t.strategy === 'terrain') {
      for (const hpRefill of [false, true]) for (const threshold of ['cost', 'legacy', 'bare']) {
        const id = [phase, 'P00', t.scene, t.seed, t.strategy, threshold, hpRefill ? 'refill' : 'live'].join('/')
        jobs.push({ ...t, phase, id, hpRefill, threshold })
      }
    }
  }
  assert.equal(jobs.length, { chain: 96, control: 36 }[phase])
  return jobs
}

export function pack(job, data, stamp) {
  const { initial, end, applied, inputs, detail, summary } = data
  const initialSha256 = hash(JSON.stringify(initial))
  const trace = { initial, applied, inputs, ...detail }
  const row = {
    ...job, ...stamp, hpRefill: job.hpRefill ?? false, initialSha256,
    traceSha256: hash(JSON.stringify(trace)), ...end, ...summary,
  }
  return { row, trace }
}

export function validate(job, packet, stamp) {
  const { row: r, trace: tr } = packet
  for (const [key, value] of Object.entries({ ...job, ...stamp })) assert.equal(r[key], value, r.id + ' ' + key)
  assert.equal(r.hpRefill, job.hpRefill ?? false)
  assert.equal(r.traceSha256, hash(JSON.stringify(tr)))
  assert.equal(r.initialSha256, hash(JSON.stringify(tr.initial)))
  assert.equal(r.ticks / 60, r.seconds)
  assert(Number.isSafeInteger(r.ticks) && r.ticks > 0 && r.ticks <= 9000)
  assert.equal(r.enemyHP, job.scene === 'horn1' ? 130 : 433)
  assert.equal(r.endHP.length, tr.initial.foes.length)
  const alive = r.endHP.filter(hp => hp > 0).length
  assert.equal(r.kills, r.endHP.length - alive)
  assert.equal(r.outcome, r.hp <= 0 ? 'death' : alive ? 'timeout' : 'win')
  if (r.outcome === 'timeout') assert.equal(r.ticks, 9000)
  if (!r.hpRefill) assert.equal(r.refill, 0)
  assert.equal(r.worldHits, r.worldWrites)
  assert.equal(r.shot, r.shotHit + r.shotMiss + r.inFlight)
  assert.equal(r.fell, tr.falls.length)
  assert.equal(r.raised, tr.events.filter(e => e.type === 'rise' && e.post != null).length)
  assert(tr.falls.every(e => e.shown >= 0.6 - 1e-9 && e.off <= 7 + 1e-9))
  assert.equal(tr.initial.awake, 'trial')
  assert.equal(tr.initial.pillars.length, 8)
  assert.equal(tr.initial.player.hp, 100)
  assert.equal(tr.initial.player.mana, 100)
  assert(tr.initial.start.obstacle >= -1e-8 && (tr.initial.start.gap ?? 0) >= -1e-8)
  assert.equal(tr.inputs.length, Math.ceil(r.ticks / 15))
  assert(tr.inputs.every((input, i) => input.tick === i * 15))
  assert.equal(r.mana, tr.inputs.reduce((n, e) => n + (e.cost ?? 0), 0))
  assert(Math.abs(r.actual - r.healed - r.effective) < 1e-5)
  assert(Math.abs(r.actual - tr.damage.reduce((n, e) => n + e.loss, 0)) < 1e-5)
  assert(r.first80 <= r.enemyHP + 1e-6 && r.first80 >= 0)
  for (const e of tr.damage) if (e.source === 'shock') {
    const factor = e.depth >= 1 ? job.factor ?? 1 : 1
    assert(Math.abs(e.before - e.after - e.unscaled * factor) < 1e-6)
  }
  const changes = presets[job.preset]
  const keys = ['rain.last', 'spells.rain.rest', 'spells.rain.mana', 'spells.stone.mana',
    'spells.push.mana', 'topple.shock', 'topple.wide', 'stone.damage']
  assert.deepEqual(tr.applied, [12, 40, 20, 12, 9, 22, 1.1, 24].map((v, i) => changes[keys[i]] ?? v))
  return r
}

export function writeRecord(job, packet, stamp) {
  validate(job, packet, stamp)
  const bytes = gzipSync(JSON.stringify(packet) + '\n', { level: 6 })
  atomic(recordPath(job.id), bytes, true)
}

export function lockForSearch() {
  const rows = jsonl(file('search.jsonl')).sort(byId)
  const stamp = identity()
  for (const r of rows) for (const [k, v] of Object.entries(stamp)) assert.equal(r[k], v, k)
  const result = select(rows)
  return { ...stamp, picks: result.picks, searchSha256: hash(lines(rows)) }
}
export function verifiedLock() {
  const lock = json('lock.json')
  assert.deepEqual(lock, lockForSearch(), 'search, picks, rules or runner do not match the lock')
  return lock
}
