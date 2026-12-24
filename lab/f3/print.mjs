// PDF is a local export only. The source HTML stays usable offline.
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hash, here } from './base.mjs'
import { launch } from './page.mjs'

const inputs = process.argv.length > 2 ? process.argv.slice(2) : [join(here, 'scorecard.html')]
const browser = await launch()
try {
  for (const src of inputs) {
    assert(src.endsWith('.html'))
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const output = join(here, 'dist', basename(src, '.html') + '.pdf')
    const warnings = []
    page.on('pageerror', e => warnings.push(String(e)))
    page.on('request', r => { if (/^https?:/.test(r.url())) warnings.push(r.url()) })
    await page.goto(pathToFileURL(resolve(src)).href)
    await page.emulateMedia({ media: 'print' })
    await page.evaluate(() => document.fonts.ready)
    if (basename(src) === 'scorecard.html') {
      assert.equal(await page.locator('article').count(), 3)
      assert.equal(await page.locator('[contenteditable]').count(), 120)
      assert.equal(await page.locator('[contenteditable]:not(:empty)').count(), 0)
    }
    mkdirSync(dirname(output), { recursive: true })
    await page.pdf({ path: output, printBackground: true, preferCSSPageSize: true, tagged: true })
    assert.deepEqual(warnings, [])
    console.log(basename(output), hash(readFileSync(output)))
    await page.close()
  }
} finally {
  await browser.close()
}
