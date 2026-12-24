// One local writer per output directory. Individual .json.gz files are the
// durable checkpoints. JSONL is a sorted, regenerable index of those files.
import { strict as assert } from 'node:assert'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'
import { check } from './plan.mjs'
import { hash, jsonl, lines } from './base.mjs'
import { match } from './match.mjs'
import { server, launch } from './page.mjs'
import {
  file, recordPath, atomic, readDetail, schedule, sorted, identity, verifiedLock, pack, validate, writeRecord,
} from './protocol.mjs'

const { values, positionals: [phase, jobPath] } = parseArgs({
  allowPositionals: true,
  options: { lanes: { type: 'string', default: '3' }, limit: { type: 'string' }, collect: { type: 'boolean' } },
})
const lanes = Number(values.lanes), limit = values.limit ? Number(values.limit) : Infinity
assert(Number.isSafeInteger(lanes) && lanes >= 1 && lanes <= 8)
assert(limit === Infinity || Number.isSafeInteger(limit) && limit >= 0)
assert(['search', 'holdout', 'control', 'chain'].includes(phase))
const lock = phase === 'holdout' ? verifiedLock() : null
const jobs = schedule(phase, lock)
const stamp = identity()
const expected = new Map(jobs.map(t => [t.id, t]))
const requested = jobPath ? jsonl(jobPath) : jobs
const now = () => new Date().toISOString()
const logPath = file(phase + '.runs.jsonl')
const errorPath = file(phase + '.errors.jsonl')
const log = event => {
  const entry = { time: now(), ...event }
  appendFileSync(logPath, lines([entry]))
  console.log(JSON.stringify(entry))
}
mkdirSync(dirname(logPath), { recursive: true })
appendFileSync(errorPath, '')
function quarantine(name, reason, contents) {
  const path = file('quarantine/' + phase + '-' + Date.now() + '-' + name)
  atomic(path, contents)
  appendFileSync(errorPath, lines([{ time: now(), reason, path }]))
  throw Error(reason)
}
const requestedIds = new Set()
for (const t of requested) {
  try {
    assert.deepEqual(t, expected.get(t.id))
    assert(!requestedIds.has(t.id), 'duplicate request')
  } catch (e) {
    quarantine('job.json', e.message, lines([t]))
  }
  requestedIds.add(t.id)
}
const index = new Map(), layouts = new Map()
function register(r) {
  const key = r.scene + '/' + r.seed
  if (layouts.has(key)) assert.equal(layouts.get(key), r.initialSha256, 'layout mismatch ' + r.id)
  layouts.set(key, r.initialSha256)
  assert(!index.has(r.id), 'duplicate ' + r.id)
  index.set(r.id, r)
}
const folder = file('detail/' + phase)
if (existsSync(folder)) {
  for (const path of readdirSync(folder, { recursive: true })) {
    if (!path.endsWith('.json.gz')) continue
    const id = phase + '/' + path.slice(0, -8).replaceAll('\\', '/')
    const job = expected.get(id)
    assert(job, 'unexpected checkpoint ' + id)
    try {
      const packet = readDetail(id)
      if (packet.row.runnerSha256 !== stamp.runnerSha256 || packet.row.rulesSha256 !== stamp.rulesSha256) {
        throw new Error('incompatible runner or rules: use a different F3_OUT', { cause: 'version' })
      }
      register(validate(job, packet, stamp))
    } catch (e) {
      if (e.cause === 'version') throw e
      const target = file('quarantine/' + Date.now() + '/' + id + '.json.gz')
      mkdirSync(dirname(target), { recursive: true })
      renameSync(recordPath(id), target)
      appendFileSync(errorPath, lines([{ time: now(), id, target, error: e.stack }]))
      throw e
    }
  }
}
const indexPath = file(phase + '.jsonl')
if (existsSync(indexPath)) {
  const seen = new Set()
  for (const r of jsonl(indexPath)) {
    if (seen.has(r.id) || !index.has(r.id) || JSON.stringify(index.get(r.id)) !== JSON.stringify(r)) {
      quarantine('conflict.json', 'conflict between index and checkpoints for ' + r.id, lines([r]))
    }
    seen.add(r.id)
  }
}
const start = Date.now(), recovered = index.size
const queue = requested.filter(t => !index.has(t.id)).slice(0, limit)
let peak = 0
function memory() {
  const cgroup = '/sys/fs/cgroup/memory.current'
  const bytes = existsSync(cgroup) ? Number(readFileSync(cgroup, 'utf8')) : process.memoryUsage().rss
  peak = Math.max(peak, Math.round(bytes / 1048576))
}
function checkpoint(event) {
  memory()
  const seconds = (Date.now() - start) / 1000
  atomic(indexPath, sorted(index.values()))
  log({ event, rows: index.size, remaining: jobs.length - index.size, new: index.size - recovered,
    seconds, gamesPerSecond: seconds ? +((index.size - recovered) / seconds).toFixed(4) : null, peakMiB: peak })
}
const require = createRequire(import.meta.url)
log({ event: 'start', phase, ...stamp, node: process.version, playwright: require('playwright/package.json').version,
  requested: requested.length, recovered, todo: queue.length, lanes })
let stopped = false, failures = 0
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopped = true })
async function lane(n, url) {
  let browser, count = 0
  const open = async () => {
    const b = await launch()
    if (!count && n === 0) log({ event: 'browser', chromium: b.version() })
    return b
  }
  try {
    while (queue.length && !stopped) {
      const job = queue.shift()
      for (let attempt = 1; attempt <= 2; ++attempt) {
        let timer
        try {
          browser ??= await open()
          timer = setTimeout(() => { browser?.close().catch(() => {}) }, 180_000)
          const data = await match(browser, url, job)
          clearTimeout(timer)
          const packet = pack(job, data, stamp)
          const known = layouts.get(job.scene + '/' + job.seed)
          if (known && known !== packet.row.initialSha256) {
            atomic(file('quarantine/' + Date.now() + '/' + job.id + '.json'), JSON.stringify(packet))
            throw Error('layout mismatch ' + job.id)
          }
          writeRecord(job, packet, stamp)
          register(packet.row)
          memory()
          ++count
          if (index.size % 64 === 0) checkpoint('batch')
          if (count % 160 === 0) {
            await browser.close()
            browser = null
          }
          break
        } catch (e) {
          clearTimeout(timer)
          const error = { time: now(), id: job.id, attempt, lane: n, error: e.stack }
          appendFileSync(errorPath, lines([error]))
          console.error(error)
          await browser?.close().catch(() => {})
          browser = null
          if (index.has(job.id)) throw e
          if (attempt === 2) {
            ++failures
            stopped = true
          }
        }
      }
    }
  } finally {
    await browser?.close()
  }
}
if (!values.collect && queue.length) {
  const s = await server()
  try {
    const workers = Array.from({ length: Math.min(lanes, queue.length) }, (_, i) => lane(i, s.url))
    const done = await Promise.allSettled(workers)
    for (const r of done) if (r.status === 'rejected') throw r.reason
  } finally {
    s.close()
  }
}
assert.deepEqual(stamp, identity(), 'runner changed during batch')
if (lock) verifiedLock()
checkpoint(stopped ? 'stop' : 'finish')
const rows = [...index.values()]
const pending = ['search', 'holdout'].includes(phase) ? check(jobs, rows) : jobs.filter(t => !index.has(t.id))
atomic(file(phase + '.pending.jsonl'), lines(pending))
log({ event: 'check', phase, missing: pending.length, failures, sha256: hash(sorted(rows)) })
if (stopped || failures || (!jobPath && limit === Infinity && pending.length)) process.exitCode = 1
