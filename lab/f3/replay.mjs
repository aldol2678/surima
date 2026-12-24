// Re-run recorded inputs inside the original game. The policy is not installed.
// Supply one or more complete IDs. No checkpoint is ever modified.
import { strict as assert } from 'node:assert'
import { launch, server } from './page.mjs'
import { match } from './match.mjs'
import { identity, pack, readDetail, schedule, validate, verifiedLock } from './protocol.mjs'
import { parseArgs } from 'node:util'

const { values, positionals: ids } = parseArgs({ allowPositionals: true, options: { events: { type: 'boolean' } } })
assert(ids.length, 'node replay.mjs search/P00/standard6/1005/terrain [other IDs] [--events]')
const jobs = new Map()
for (const phase of new Set(ids.map(id => id.split('/')[0]))) {
  assert(['search', 'holdout', 'chain', 'control'].includes(phase))
  for (const job of schedule(phase, phase === 'holdout' ? verifiedLock() : null)) jobs.set(job.id, job)
}
for (const id of ids) assert(jobs.has(id), 'unknown ID ' + id)
const stamp = identity()
const web = await server(), browser = await launch()
try {
  for (const id of ids) {
    const job = jobs.get(id), previous = readDetail(id)
    validate(job, previous, stamp)
    const data = await match(browser, web.url, job, { replay: previous.trace.inputs })
    const replay = pack(job, data, stamp)
    const r = validate(job, replay, stamp)
    assert.deepEqual(r, previous.row)
    assert.deepEqual(JSON.parse(JSON.stringify(replay.trace)), previous.trace)
    console.log(JSON.stringify({
      id, identical: true, inputs: replay.trace.inputs.length, traceSha256: r.traceSha256, outcome: r.outcome,
      seconds: r.seconds, mana: r.mana, effective: r.effective, taken: r.taken, hp: r.hp, endHP: r.endHP,
      self: r.self, firstHit: r.firstHit, lastSeconds: r.lastSeconds, fell: r.fell, killer: r.killer,
    }))
    if (values.events) {
      const timeline = []
      for (const kind of ['inputs', 'events', 'falls', 'damage', 'heals', 'hero', 'shots']) {
        for (const e of replay.trace[kind]) {
          const tick = e.tick ?? e.frame ?? e.start
          timeline.push({ seconds: tick / 60, kind, ...e })
        }
      }
      const { initial, applied } = replay.trace
      console.log(JSON.stringify({ id, initial, applied }))
      for (const e of timeline.sort((a, b) => a.seconds - b.seconds)) console.log(JSON.stringify(e))
    }
  }
} finally {
  await browser.close()
  web.close()
}
