// Smoke test the file as delivered, with native display timing and no init scripts.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hash, here } from './base.mjs'
import { launch } from './page.mjs'

const file = join(here, 'dist', 'surima-f3.html')
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
  page.setDefaultTimeout(90_000)
  const errors = [], requests = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()) })
  await page.goto(pathToFileURL(file).href)
  const inside = page.frameLocator('iframe')
  await inside.locator('#f3-play:enabled').waitFor()
  const f = page.frames()[1]
  const start = async () => {
    await inside.locator('#f3-play').click()
    await f.waitForFunction(() => document.querySelector('#f3')?.dataset.screen === 'play' &&
      playing && FieldView.awake === 'trial' && document.querySelector('#f3-live').textContent.includes('처치'),
    null, { polling: 100 })
    assert.deepEqual(await f.evaluate(() => [typeof __T, typeof stepComparison, FieldView.ctl.help,
      FieldView.rain.pillars.length, FieldView.wild.shown(), !!FieldView.lock, !!FieldView.helped]),
    ['undefined', 'undefined', false, 8, null, false, false])
  }
  assert.equal(await inside.locator('#f3-slots [aria-pressed=true]').innerText(), '원본')
  await inside.locator('#f3-scene').selectOption('horn1')
  await start()
  await page.keyboard.down('q')
  assert.equal(await f.evaluate(() => FieldView.wild.shown()?.spell), 'rain')
  await page.keyboard.up('q')
  await f.waitForFunction(() => FieldView.rain.casting?.spell === 'rain' || FieldView.rain.rest.rain > 0,
    null, { polling: 100 })
  const mp = await f.evaluate(() => mana)
  assert(mp < 100)
  await page.keyboard.press('Escape')
  await inside.locator('#f3[data-screen="pause"] #f3-continue').waitFor()
  assert.match(await inside.locator('#f3-note').innerText(), /지형 마법 1회/)
  await start()
  assert.deepEqual(await f.evaluate(() => [mana, FieldView.rain.rest.rain, run.foes.length]), [100, 0, 1])
  await page.keyboard.press('p')
  await inside.locator('#f3[data-screen="pause"] #f3-continue').waitFor()
  assert.match(await inside.locator('#f3-note').innerText(), /지형 마법 0회/)
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ sha256: hash(readFileSync(file)), browser: browser.version(), file: true,
    nativeFrameLoop: true, scene: 'horn1', rainMP: mp, pause: ['Escape', 'P'], restart: true, errors, requests }))
} finally {
  await browser.close()
}
