// Replay every death and timeout, keeping diagnostics separate from the
// experimental results. A sampled distance is not a hit or kill criterion.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync, gunzipSync } from 'node:zlib'
import { here, jsonl } from './base.mjs'
import { check } from './plan.mjs'
import { atomic, file, schedule, verifiedLock } from './protocol.mjs'
import { csv } from './analyze.mjs'

export const pathFor = id => file('replays/' + id + '.json.gz')
export const loadPath = id => JSON.parse(gunzipSync(readFileSync(pathFor(id))))
export function describe(r, path) {
  const { replay, beforeMove, frames } = path
  assert.equal(r.id, replay.id)
  assert.equal(replay.identical, true)
  assert.equal(replay.traceSha256, r.traceSha256)
  assert.equal(replay.inputs, Math.ceil(r.ticks / 15))
  assert.equal(frames.length, replay.inputs + 1)
  assert.equal(frames.at(-1).tick, r.ticks)
  assert.equal(frames.at(-1).hp, r.hp)
  assert.equal(frames.at(-1).mana, r.mp)
  assert.equal(frames.at(-1).foes.length, r.endHP.length - r.kills)
  assert.equal(beforeMove.length, r.endHP.length)
  for (const [i, sample] of frames.entries()) {
    assert.equal(sample.tick, Math.min(i * 15, r.ticks))
    for (const f of sample.foes) {
      assert(Math.abs(f.distance - Math.hypot(sample.x - f.x, sample.z - f.z)) < 1e-8)
      assert(f.hp > 0)
    }
  }
  const range = frames.flatMap(t => t.foes.map(e => e.distance))
  const one = frames.filter(t => t.foes.length === 1)
  const old = beforeMove.find(f => f.id === one[0]?.foes[0].id)
  const native = old ? frames.flatMap(t => t.foes.filter(f => f.id === old.id)
    .map(f => Math.hypot(f.x - old.x, f.z - old.z))) : []
  const lastRange = one.map(t => t.foes[0].distance)
  const closest = arr => arr.length ? Math.min(...arr) : null
  return {
    id: r.id, outcome: r.outcome, killer: r.killer, seconds: r.seconds, simultaneous: r.simultaneous,
    endMP: r.mp, endHP: r.hp, endFoes: r.endHP.length - r.kills, finalHP: r.endHP.join('|'),
    mana: r.mana, taken: r.taken, self: r.self, firstHit: r.firstHit, lastStart: r.lastStart,
    waitAim: r.wait.aim, waitCooldown: r.wait.cooldown, waitMana: r.wait.mana,
    samples: frames.length, maxDistance: Math.max(...range),
    lastKind: old?.kind ?? null, nearestOriginalSpawn: closest(native),
    lastMinDistance: closest(lastRange), lastEndDistance: lastRange.at(-1) ?? null,
    replay: 'node replay.mjs ' + r.id + ' --positions', traceSha256: r.traceSha256,
  }
}

function collect(group) {
  const pending = group.filter(r => !existsSync(pathFor(r.id)))
  if (!pending.length) return
  const output = execFileSync(process.execPath, [join(here, 'replay.mjs'), '--positions', ...pending.map(r => r.id)],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const byId = Map.groupBy(output.trim().split('\n').map(s => JSON.parse(s)), e => e.id)
  for (const r of pending) {
    const [replay, before, ...samples] = byId.get(r.id)
    assert.equal(before.kind, 'beforeMove')
    const frames = samples.map(({ id, kind, ...frame }) => {
      assert.equal(kind, 'position')
      return frame
    })
    const record = { replay, beforeMove: before.foes, frames }
    describe(r, record)
    atomic(pathFor(r.id), gzipSync(JSON.stringify(record) + '\n'), true)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const phase = process.argv[2]
  assert(['search', 'holdout'].includes(phase), 'node paths.mjs search|holdout')
  const rows = jsonl(file(phase + '.jsonl'))
  const lock = verifiedLock()
  assert.deepEqual(check(schedule(phase, lock), rows), [])
  const failures = rows.filter(r => r.outcome !== 'win')
  const summaries = []
  for (let i = 0; i < failures.length; i += 8) {
    const group = failures.slice(i, i + 8)
    collect(group)
    for (const r of group) summaries.push(describe(r, loadPath(r.id)))
    console.log(JSON.stringify({ phase, identical: summaries.length, totalFailures: failures.length }))
  }
  if (summaries.length) atomic(file('paths-' + phase + '.csv'), csv(summaries))
  const timeouts = summaries.filter(r => r.outcome === 'timeout')
  console.log(JSON.stringify({ phase, identical: summaries.length, timeouts: timeouts.length,
    oneRemaining: timeouts.filter(r => r.endFoes === 1).length,
    lastNeverWithin16mAtSamples: timeouts.filter(r => r.lastMinDistance > 16).length }))
}
