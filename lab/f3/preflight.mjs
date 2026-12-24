import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { plan } from './plan.mjs'
import { here, lines, hash, jsonl } from './base.mjs'
import { file, identity, pack, validate, save } from './protocol.mjs'
import { launch, server } from './page.mjs'
import { match } from './match.mjs'

const jobs = plan('search').slice(0, 4)
mkdirSync(file('preflight'), { recursive: true })
const dir = mkdtempSync(file('preflight/interrupt-'))
const path = id => join(dir, 'detail', id + '.json.gz')
const requested = join(dir, 'jobs.jsonl')
writeFileSync(requested, lines(jobs))
function worker() {
  return spawn(process.execPath, [join(here, 'run.mjs'), 'search', requested, '--lanes', '2'],
    { stdio: 'inherit', env: { ...process.env, F3_OUT: dir } })
}
const child = worker()
const completed = () => jobs.filter(j => existsSync(path(j.id))).map(j => j.id)
const timer = setInterval(() => {
  if (!completed().length) return
  child.kill('SIGKILL')
  clearInterval(timer)
}, 50)
const [, signal] = await once(child, 'exit')
clearInterval(timer)
assert.equal(signal, 'SIGKILL')
const before = completed().map(id => [id, hash(readFileSync(path(id)))])
assert(before.length > 0 && before.length < jobs.length)
console.log('hard stop', before)
const [code] = await once(worker(), 'exit')
assert.equal(code, 0)
assert.equal(completed().length, jobs.length)
for (const [id, digest] of before) assert.equal(hash(readFileSync(path(id))), digest)
const runs = jsonl(join(dir, 'search.runs.jsonl'))
const resumed = runs.filter(r => r.event === 'start')[1]
assert.equal(resumed.recovered, before.length)
assert.equal(resumed.todo, 4 - before.length)
const result = { ...identity(), signal, before, resumed, comparisons: [] }
const s = await server()
const pending = jobs.slice()
async function lane() {
  const browser = await launch()
  try {
    while (pending.length) {
      const job = pending.shift()
      const first = JSON.parse(gunzipSync(readFileSync(path(job.id))))
      validate(job, first, identity())
      const again = await match(browser, s.url, job)
      const second = pack(job, again, identity())
      assert.deepEqual(JSON.parse(JSON.stringify(second)), first)
      const plain = await match(browser, s.url, job, { replay: first.trace.inputs, reference: true })
      for (const key of ['initial', 'applied', 'end', 'log']) assert.deepEqual(plain[key], again[key], job.id + ' ' + key)
      const record = {
        id: job.id, initial: first.row.initialSha256, trace: first.row.traceSha256,
        repeated: true, plainReplay: true, end: plain.end, log: plain.log,
        worldHits: first.row.worldHits, worldWrites: first.row.worldWrites,
      }
      result.comparisons.push(record)
      console.log('repeat + reference OK', record.id, record.trace)
    }
  } finally {
    await browser.close()
  }
}
try {
  await Promise.all([lane(), lane(), lane()])
} finally {
  s.close()
}
assert.equal(new Set(result.comparisons.map(c => c.initial)).size, 1)
assert(result.comparisons.some(c => c.worldHits > 0))
save('preflight/report.json', result)
console.log('PASS: isolated crash recovery, four repeated strategies and uninstrumented replay')
