// Destructive cases run only inside a private, disposable test directory.
import { strict as assert } from 'node:assert'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { here, hash, jsonl, lines } from './base.mjs'
import { file, recordPath, schedule, validate, readDetail, identity, verifiedLock } from './protocol.mjs'

const early = process.argv.includes('--before-lock')
const temp = mkdtempSync(join(tmpdir(), 'surima-f3-check-'))
const stamp = identity(), job = schedule('search')[0]
const run = (args, expected) => {
  const result = spawnSync(process.execPath, args, {
    cwd: here, encoding: 'utf8', env: { ...process.env, F3_OUT: temp }, timeout: 60_000,
  })
  if (result.error) throw result.error
  if (expected) {
    assert.equal(result.status, 1, result.stdout + result.stderr)
    if (expected === 'partial') {
      assert.equal(result.stderr, '')
      assert.match(result.stdout, /"missing":6399/)
    } else assert.match(result.stderr, expected)
  } else assert.equal(result.status, 0, result.stderr)
}
const store = (name, bytes) => writeFileSync(join(temp, name), bytes)
try {
  const path = join(temp, 'detail', job.id + '.json.gz')
  mkdirSync(dirname(path), { recursive: true })
  copyFileSync(recordPath(job.id), path)
  const digest = hash(readFileSync(path))
  const packet = readDetail(job.id)
  validate(job, packet, stamp)
  packet.trace.initial.player.hp = 101
  assert.throws(() => validate(job, packet, stamp))
  run(['run.mjs', 'search', '--collect'], 'partial')
  assert.equal(jsonl(join(temp, 'search.jsonl')).length, 1)
  assert.equal(jsonl(join(temp, 'search.pending.jsonl')).length, 6399)
  const row = jsonl(join(temp, 'search.jsonl'))[0]
  store('jobs.jsonl', lines([job, job]))
  run(['run.mjs', 'search', join(temp, 'jobs.jsonl'), '--collect'], /duplicate request/)
  store('search.jsonl', lines([row, { ...row, taken: 1000 }]))
  run(['run.mjs', 'search', '--collect'], /conflict between index and checkpoints/)
  assert.equal(readdirSync(join(temp, 'quarantine')).length, 2)
  assert.equal(hash(readFileSync(path)), digest)
  console.log('PASS trace tamper, partial collection, duplicate requests, conflicting index and quarantine')
  if (!early) {
    const lock = verifiedLock()
    const verify = () => ['--input-type=module', '-e', "import {verifiedLock} from './protocol.mjs'; verifiedLock()"]
    copyFileSync(file('search.jsonl'), join(temp, 'search.jsonl'))
    store('lock.json', JSON.stringify(lock))
    run(verify())
    for (const key of ['base', 'gameHash', 'searchSha256', 'rulesSha256', 'runnerSha256', 'picks']) {
      const bad = key === 'picks' ? [...lock.picks].reverse() : '0'.repeat(lock[key].length)
      store('lock.json', JSON.stringify({ ...lock, [key]: bad }))
      run(verify(), /do not match the lock/)
    }
    store('lock.json', JSON.stringify(lock))
    const rows = jsonl(file('search.jsonl'))
    ++rows[0].taken
    store('search.jsonl', lines(rows))
    run(verify(), /do not match the lock/)
    console.log('PASS verified selection, reordered candidates, altered version, input hashes and one edited row')
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
