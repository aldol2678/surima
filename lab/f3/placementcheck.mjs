// Connect the human comparison and the experiment. Observe (without altering)
// the return value of the ordinary time-zero inspection, before user input.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { comparison } from './build.mjs'
import { hash, here } from './base.mjs'
import { scenes } from './plan.mjs'
import { launch } from './page.mjs'
import { json, readDetail, verifiedLock } from './protocol.mjs'

export async function checkLayouts(file, ids, trials) {
  const browser = await launch()
  try {
    for (const [scene, phase, seed, width, height] of trials) {
      const touch = width < 700
      for (const [slot, preset] of ids.entries()) {
        const id = [phase, preset, scene, seed, 'terrain'].join('/')
        const { row, trace } = readDetail(id)
        const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
        const errors = []
        page.on('pageerror', e => errors.push(e.message))
        page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
        await page.goto(pathToFileURL(file).href)
        await page.frameLocator('iframe').locator('#f3-play:enabled').waitFor()
        const f = page.frames()[1]
        const click = sel => touch ? f.locator(sel).tap() : f.locator(sel).click()
        await f.locator('#f3-seed').fill(String(seed))
        await f.locator('#f3-scene').selectOption(scene)
        await click('#f3-slots button:nth-child(' + (slot + 1) + ')')
        assert(await f.locator('#f3-details').isHidden())
        const dots = await f.locator('#f3-grid path[transform]').evaluateAll(nodes => nodes.map(el => {
          const { e, f } = el.transform.baseVal.getItem(0).matrix
          return [e, f]
        }))
        assert.equal(dots.length, trace.initial.foes.length)
        for (const [i, pos] of trace.initial.foes.entries()) {
          assert(Math.abs(dots[i][0] - (120 - (pos.x + 13) * 8.6)) < 1e-4)
          assert(Math.abs(dots[i][1] - (114 - (pos.z - 189) * 8.6)) < 1e-4)
        }
        await f.evaluate(() => {
          const inspect = F3Scenario.inspect
          F3Scenario.inspect = function (...args) {
            const result = inspect.apply(this, args)
            window.startRecord = JSON.stringify(result)
            return result
          }
        })
        await click('#f3-play')
        const observed = await f.evaluate(() => window.startRecord)
        assert.equal(typeof observed, 'string')
        assert.deepEqual(JSON.parse(observed), trace.initial, id)
        assert.equal(hash(observed), row.initialSha256)
        assert.deepEqual(errors, [])
        console.log(JSON.stringify({ id, width, height, preview: true, matchingStart: hash(observed) }))
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const file = join(here, 'dist', 'surima-f3.html')
  const lock = verifiedLock()
  assert.equal(hash(readFileSync(file)), hash(comparison(lock, json('review.json'))), 'build first')
  const cases = [
    ['standard6', 'search', 1005, 1280, 720],
    ['dense6', 'search', 1008, 390, 844],
    ['spread6', 'holdout', 90001, 568, 320],
    ['horn1', 'holdout', 90064, 960, 640],
  ]
  assert.deepEqual(cases.map(row => row[0]), Object.keys(scenes))
  await checkLayouts(file, ['P00', ...lock.picks], cases)
}
