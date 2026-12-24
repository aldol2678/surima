import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hash } from './base.mjs'
import { file, readDetail, recordPath } from './protocol.mjs'
import { launch } from './page.mjs'

const html = process.argv[2] ?? file('trace.html')
const pics = process.argv[3]
if (pics) mkdirSync(pics, { recursive: true })
const browser = await launch()
try {
  for (const [width, height] of [[1280, 870], [390, 844], [568, 320]]) {
    const touch = width < 700, errors = []
    const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
    await page.goto(pathToFileURL(resolve(html)).href)
    const text = sel => page.locator(sel).textContent()
    const select = page.locator('#match')
    const size = await select.locator('option').count()
    assert(size >= 2)
    const check = async () => {
      const command = await text('#command')
      const id = command.split(' ')[2], { row, trace } = readDetail(id)
      assert.equal(command, 'node replay.mjs ' + id + ' --events')
      assert((await text('#hash')).includes(row.traceSha256))
      assert.equal(await page.locator('#graph path').count(), 3)
      assert(!/NaN|undefined|Infinity/.test(await text('body').then(s => s.split('function viewer')[0])))
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      assert.equal(await page.locator('#first').isDisabled(), row.firstHit == null)
      assert.equal(await page.locator('#last').isDisabled(), row.lastStart == null)
      if (row.firstHit != null) {
        await page.locator('#first').click()
        assert.equal(+(await page.locator('#at').inputValue()), Math.round(row.firstHit * 60))
      }
      await page.locator('#end').click()
      const totals = await page.locator('#legend b').allTextContents()
      assert.deepEqual(totals.map(Number), [trace.damage.reduce((s, e) => s + e.loss, 0), row.mana, row.taken].map(x => +x.toFixed(2)))
      assert.equal(+(await page.locator('#at').inputValue()), row.ticks)
      assert(await page.locator('tr.current').count() > 0)
      await page.locator('#filter').selectOption('wait')
      assert.equal(await page.locator('#log tr').count(), Object.values(row.wait).reduce((s, n) => s + n, 0))
      await page.locator('#filter').selectOption('all')
      await page.locator('#log tr').first().click()
      assert.equal(await page.locator('#at').inputValue(), '0')
      await page.locator('#filter').selectOption('short')
    }
    for (let i = 0; i < size; ++i) {
      await select.selectOption(String(i))
      await check()
    }
    const input = page.locator('#file')
    const id = 'search/P00/standard6/1005/terrain'
    await input.setInputFiles(recordPath(id))
    await page.waitForFunction(() => document.getElementById('notice').textContent.includes('일치합니다'))
    await check()
    assert((await text('#command')).includes(id))
    await page.locator('#last').click()
    assert.equal(+(await page.locator('#at').inputValue()), Math.round(readDetail(id).row.lastStart * 60))
    if (pics) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: join(pics, width + '-trace.png') })
    }
    const bad = readDetail(id)
    ++bad.trace.initial.player.hp
    await input.setInputFiles({ name: 'tampered.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bad)) })
    await page.waitForFunction(() => document.getElementById('notice').textContent.includes('확인할 수 없어'))
    assert.equal(await select.inputValue(), '0')
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ width, height, size, sha256: hash(readFileSync(html)), imported: id, tamperRejected: true, errors }))
    await page.close()
  }
} finally {
  await browser.close()
}
