import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'
import { hash } from './base.mjs'
import { launch } from './page.mjs'
import { file } from './protocol.mjs'

const path = process.argv[2] || file('overview.html'), csv = process.argv[3] || file('groups.csv')
const pics = process.argv[4]
if (pics) mkdirSync(pics, { recursive: true })
const browser = await launch()
try {
  for (const [width, height] of [[1280, 840], [390, 844], [568, 320]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 690, isMobile: width < 690 })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', r => { if (/^https?:\/\//.test(r.url())) errors.push(r.url()) })
    await page.goto(pathToFileURL(resolve(path)).href)
    assert.deepEqual(errors, [])
    const rows = page.locator('#chart button')
    assert.equal(await rows.count(), 4)
    if (pics) await page.screenshot({ path: join(pics, width + '-overview.png') })
    // Every filter combination and every preset. Check actual DOM selection,
    // detailed tables and overflow. Only the labelled tables scroll sideways.
    const views = await page.evaluate(() => {
      const select = (id, i) => {
        const el = document.getElementById(id)
        el.selectedIndex = i
        el.dispatchEvent(new Event('change'))
      }
      let seen = 0, inspected = 0
      for (let p = 0; p < 2; ++p) {
        select('phase', p)
        const n = p === 0 ? 4 : 16
        for (let sc = 0; sc < 4; ++sc) {
          select('scene', sc)
          for (let s = 0; s < 2; ++s) for (let w = 0; w < 2; ++w) {
            select('strategy', s)
            select('weapon', w)
            if (document.querySelectorAll('#chart button').length !== n) throw Error('chart length')
            const el = document.querySelector('#chart button:last-child')
            const id = el.dataset.key
            el.click()
            if (!document.getElementById('choice').textContent.includes(id)) throw Error('selection')
            if (document.querySelectorAll('#mainTable tbody tr').length !== 4) throw Error('table')
            if (document.querySelectorAll('#falls tbody tr').length !== 6) throw Error('falls')
            const [pairs, a, b, neither, both] = Array.from(document.querySelectorAll('#paired tbody tr > *'),
              e => parseInt(e.textContent, 10))
            if (pairs !== a + b + neither + both) throw Error('pair totals')
            const ids = () => Array.from(document.querySelectorAll('#pairs tbody th'), e => Number(e.textContent))
            const counts = Array.from(document.querySelector('#paired p').textContent.matchAll(/(\d+)쌍/g), m => +m[1])
            const checkFilter = (i, count) => {
              select('match', i)
              const numbers = ids()
              if (count != null && numbers.length !== count) throw Error('filtered pair count ' + i)
              if (!numbers.every((v, j) => Number.isInteger(v) && (!j || v > numbers[j - 1]))) throw Error('seed order')
              const display = document.getElementById('pairCount').textContent
              if (display !== numbers.length + ' / ' + pairs + '쌍') throw Error('filter summary')
              ++inspected
            }
            checkFilter(0, pairs)
            checkFilter(1, counts[2] ?? 0)
            checkFilter(2, counts[1] ?? 0)
            checkFilter(3)
            checkFilter(4)
            checkFilter(5, s === 0 || sc === 3 ? 0 : null)
            checkFilter(6, s === 0 ? 0 : sc === 3 ? pairs : null)
            checkFilter(7, a + b + neither)
            if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('overflow ' + innerWidth)
            ++seen
          }
        }
        for (let i = 0; i < n; i++) {
          const b = document.querySelectorAll('#chart button')[i]
          b.click()
          const current = document.querySelector('#chart [aria-pressed="true"]').dataset.key
          if (current !== b.dataset.key) throw Error('chart key')
        }
      }
      return { views: seen, filters: inspected }
    })
    assert.deepEqual(views, { views: 32, filters: 256 })
    await page.locator('#reset').click()
    assert.equal(await rows.count(), 4)
    assert.equal(await page.locator('#chart [aria-pressed=true]').getAttribute('data-key'), 'P00')
    assert(!/NaN|Infinity|undefined/.test(await page.locator('body').innerText()))
    for (const summary of await page.locator('summary').all()) await summary.click()
    assert.equal(await page.locator('details[open]').count(), 4)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    if (pics) {
      await page.locator('#picker').evaluate(el => el.scrollIntoView({ block: 'start' }))
      await page.screenshot({ path: join(pics, width + '-pairs.png') })
    }
    const response = page.waitForEvent('download')
    await page.locator('#csv').click()
    const download = await response
    const sha = hash(readFileSync(await download.path()))
    assert.equal(sha, hash(readFileSync(csv)))
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ width, height, ...views, csvSha256: sha, errors }))
    await page.close()
  }
} finally {
  await browser.close()
}
