import { strict as assert } from 'node:assert'
import { presets } from './base.mjs'
import { check, plan } from './plan.mjs'

export const sum = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0)
export const divide = (n, d) => d > 0 ? n / d : null
export const efficiency = rows => divide(sum(rows, r => r.effective), sum(rows, r => r.mana))
export const ratio = (a, b) => a === null ? null : divide(a, b)
export const success = rows => divide(sum(rows, r => +(r.outcome === 'win')), rows.length)
export const penalty = r => r.outcome === 'win' ? r.ticks : 9000
export const distance = x => x === null ? Infinity : Math.max(0, 1.5 - x, x - 2.5)

// Only complete search data may reach the selector.
export function rank(table) {
  const tie = field => (a, b) => a[field] - b[field] || a.changes - b.changes || a.id.localeCompare(b.id)
  const byTerrain = (a, b) => b.terrain - a.terrain || tie('terrainTime')(a, b)
  const byMixed = (a, b) => b.mixed - a.mixed || tie('mixedTime')(a, b)
  const byGap = (a, b) => distance(a.vsFire) - distance(b.vsFire) || tie('terrainTime')(a, b)
  const baseline = table.find(p => p.id === 'P00')
  const pool = table.filter(p => p !== baseline)
  const a = pool.sort(byTerrain).shift()
  const b = pool.sort(byMixed).shift()
  const eligible = pool.filter(p => p.terrain >= baseline.terrain && p.vsFire !== null)
  const c = eligible.length ? eligible.sort(byGap)[0] : pool.sort(byTerrain)[0]
  return { picks: [a.id, b.id, c.id], fallback: !eligible.length, noWins: table.every(p => !p.terrain) }
}

export function select(rows) {
  assert.equal(check(plan('search'), rows).length, 0)
  const main = rows.filter(r => r.scene === 'standard6')
  const table = Object.keys(presets).map(id => {
    const get = strategy => main.filter(r => r.preset === id && r.strategy === strategy)
    const t = get('terrain'), m = get('mixed')
    return {
      id, changes: Object.keys(presets[id]).length,
      terrain: success(t), mixed: success(m),
      terrainTime: sum(t, penalty) / (60 * t.length), mixedTime: sum(m, penalty) / (60 * m.length),
      vsFire: ratio(efficiency(t), efficiency(get('shoot'))),
    }
  })
  return { ...rank(table), table }
}
