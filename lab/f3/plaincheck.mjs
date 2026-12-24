// Replay the first seed in every cell and every non-win with the entire
// meter removed. Only stored inputs enter the browser, never the policy.
// For both primary phases this is a read-only check, never an extra game.
import { strict as assert } from 'node:assert'
import { hash, jsonl } from './base.mjs'
import { file, identity, readDetail, schedule, validate, verifiedLock } from './protocol.mjs'
import { check } from './plan.mjs'
import { launch, server } from './page.mjs'
import { match } from './match.mjs'

const phase = process.argv[2]
assert(['search', 'holdout'].includes(phase), 'node plaincheck.mjs search|holdout')
const jobs = schedule(phase, verifiedLock())
const records = jsonl(file(phase + '.jsonl'))
assert.equal(check(jobs, records).length, 0)
const index = new Map(records.map(r => [r.id, r]))
const first = jobs[0].seed
const selected = jobs.filter(j => j.seed === first || index.get(j.id).outcome !== 'win')
const stamp = identity()
const serverForReplay = await server()
const browser = await launch()
try {
  for (const job of selected) {
    const { id } = job
    const packet = readDetail(id)
    const { row, trace } = packet
    assert.deepEqual(validate(job, packet, stamp), index.get(id))
    const run = await match(browser, serverForReplay.url, job, { reference: true, replay: trace.inputs })
    // Serializing once gives the same treatment of absent fields and -0
    // as the original checkpoint. Compare every field actually emitted.
    const plain = JSON.parse(JSON.stringify(run))
    assert.equal(plain.detail, undefined)
    assert.equal(plain.summary, undefined)
    for (const k of ['initial', 'applied', 'inputs']) assert.deepEqual(plain[k], trace[k], id + ' ' + k)
    const falls = trace.falls.map(({ frame, post, depth, raised, ...e }) => e)
    assert.deepEqual(plain.log, falls, id + ' post log')
    for (const k of ['outcome', 'ticks', 'hp', 'mp', 'mana', 'endHP', 'effective', 'first80', 'kills']) {
      assert(Object.hasOwn(plain.end, k), k)
    }
    for (const [k, v] of Object.entries(plain.end)) assert.deepEqual(v, row[k], id + ' ' + k)
    console.log(JSON.stringify({ id, first: job.seed === first, outcome: row.outcome, identical: true,
      ticks: row.ticks, falls: falls.length, traceSha256: row.traceSha256, plainSha256: hash(JSON.stringify(plain)) }))
  }
} finally {
  await browser.close()
  serverForReplay.close()
}
