// The live PR can advance. Use only the exact game embedded at the requested commit.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { base } from './plan.mjs'

export const here = fileURLToPath(new URL('.', import.meta.url))
export const root = join(here, '../..')
export const read = name => readFileSync(join(here, name), 'utf8')
export const hash = content => createHash('sha256').update(content).digest('hex')
export const presets = JSON.parse(read('presets.json'))
export const gameHash = 'a2d297295ab66c0ecd6ae3c5b98b994a2d115e1160065004cae7cc206461d5f9'
export const clockHash = '40a30c75dddecc289c53bc89be6add6cb47d945281f54dd2c8a2145d442603da'

export function gameHTML() {
  let bytes = readFileSync(join(root, 'index.html'))
  if (hash(bytes) !== gameHash) {
    bytes = execFileSync('git', ['show', base + ':index.html'], {
      cwd: root, maxBuffer: 10 * 1024 * 1024,
    })
  }
  assert.equal(hash(bytes), gameHash, 'F3 base HTML mismatch')
  return bytes.toString('utf8')
}

export const lines = rows => rows.map(r => JSON.stringify(r) + '\n').join('')
export const jsonl = path => readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean).map(s => JSON.parse(s))
export const byId = (a, b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1
