import { strict as assert } from 'node:assert'
import { existsSync, writeFileSync } from 'node:fs'
import { jsonl } from './base.mjs'
import { select } from './select.mjs'
import { file, lockForSearch, verifiedLock, save, readDetail, validate, schedule, identity } from './protocol.mjs'

if (!existsSync(file('lock.json'))) {
  // Recheck every compressed checkpoint against the sorted index before locking.
  const stamp = identity(), index = new Map(jsonl(file('search.jsonl')).map(r => [r.id, r]))
  for (const job of schedule('search')) {
    const row = validate(job, readDetail(job.id), stamp)
    assert.deepEqual(index.get(job.id), row)
  }
  const lock = lockForSearch()
  save('selection.json', select([...index.values()]))
  writeFileSync(file('lock.json'), JSON.stringify(lock, null, 2) + '\n', { flag: 'wx', flush: true })
}
console.log(JSON.stringify({ time: new Date().toISOString(), verified: verifiedLock() }))
