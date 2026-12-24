// Re-run recorded inputs inside the original game. The policy is not installed.
// Supply one or more complete IDs. No checkpoint is ever modified.
import { strict as assert } from 'node:assert'
import { launch, server, withPage } from './page.mjs'
import { match } from './match.mjs'
import { presets } from './base.mjs'
import { fight } from './fight.mjs'
import { installMeter } from './meter.mjs'
import { identity, pack, readDetail, schedule, validate, verifiedLock } from './protocol.mjs'
import { parseArgs } from 'node:util'

const { values, positionals: ids } = parseArgs({ allowPositionals: true, options: {
  events: { type: 'boolean' }, positions: { type: 'boolean' },
} })
assert(ids.length, 'node replay.mjs search/P00/standard6/1005/terrain [other IDs] [--events] [--positions]')

// On demand only, take position samples during an input replay. Samples are
// never provided to a policy or written into the original result or trace.
async function inspectPath(browser, url, job, replay) {
  return withPage(browser, url, async page => {
    await page.evaluate(installMeter)
    await page.evaluate(() => {
      const place = F3Scenario.place
      F3Scenario.place = job => {
        const before = new Map(run.foes.map(({ id, kind, x, z }) => [id, { id, kind, x, z }]))
        const trial = place(job)
        window.beforeMove = trial.picked.map(f => before.get(f.id))
        return trial
      }
      const begin = window.startMeter
      window.startMeter = (foes, factor) => {
        const meter = begin(foes, factor)
        const step = window.__frame, samples = window.positionSamples = []
        const capture = () => {
          const p = player.pos
          samples.push({
            tick: meter.tick.n, x: p.x, z: p.z, hp: FieldView.field.hp, mana,
            foes: foes.filter(f => f.hp > 0).map(f => ({
              id: f.id, kind: f.kind, hp: f.hp, x: f.x, y: f.y, z: f.z, distance: Math.hypot(p.x - f.x, p.z - f.z),
            })),
          })
        }
        capture()
        window.__frame = (...args) => {
          const result = step(...args)
          if (meter.tick.n % 15 === 0 || FieldView.field.hp <= 0 || foes.every(f => f.hp <= 0)) capture()
          return result
        }
        return meter
      }
    })
    const data = await page.evaluate(fight, { job, changes: presets[job.preset], replay })
    const [path, beforeMove] = await page.evaluate(() => [window.positionSamples, window.beforeMove])
    assert.equal(path.at(-1).tick, data.end.ticks)
    assert.equal(path.length, replay.length + 1)
    return { ...data, path, beforeMove }
  })
}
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
    const data = values.positions ? await inspectPath(browser, web.url, job, previous.trace.inputs) :
      await match(browser, web.url, job, { replay: previous.trace.inputs })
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
    if (values.positions) {
      console.log(JSON.stringify({ id, kind: 'beforeMove', foes: data.beforeMove }))
      for (const [i, e] of data.path.entries()) {
        const input = replay.trace.inputs[i]
        console.log(JSON.stringify({ id, kind: 'position', seconds: e.tick / 60, ...e,
          next: input?.action, reason: input?.cancelled ? 'cancel' : input?.reason }))
      }
    }
  }
} finally {
  await browser.close()
  web.close()
}
