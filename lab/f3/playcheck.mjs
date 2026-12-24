// Exercise the actual offline build using hardware-style mouse, keyboard and
// touch events. Only the test controls frame scheduling, never the delivered UI.
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { comparison } from './build.mjs'
import { hash, here, presets } from './base.mjs'
import { launch, server } from './page.mjs'

const results = process.argv[2] || join(here, 'results')
const load = name => JSON.parse(readFileSync(join(results, name + '.json'), 'utf8'))
const lock = load('lock'), review = load('review')
const path = join(here, 'dist', 'surima-f3.html')
const html = readFileSync(path, 'utf8')
assert.equal(hash(html), hash(comparison(lock, review)), 'build first')
const pics = process.argv[3]
if (pics) mkdirSync(pics, { recursive: true })
const web = await server(html)
const browser = await launch()

// No artificial input, aim, enemy, hit or HP changes. Drive the page callback
// at 60 Hz so input release is independent of the host's software GPU speed.
function instrument(schedule) {
  if (window === top) {
    // A sandboxed srcdoc may be replaced before Playwright can run an
    // addInitScript in its new context. Attach the same clock on every load.
    const proto = HTMLIFrameElement.prototype
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'srcdoc')
    Object.defineProperty(proto, 'srcdoc', {
      ...descriptor,
      set(value) {
        const hook = '<head><script>(' + schedule + ')()</script>'
        descriptor.set.call(this, value.replace('<head>', () => hook))
      },
    })
    if (location.protocol !== 'file:') {
      for (const key of ['workshop', 'hero', 'journey', 'settings', 'settings:pc', 'settings:touch', 'gfx']) {
        localStorage.setItem('wizard-sandbox:' + key + ':v1', 'preserve ' + key)
      }
      sessionStorage.setItem('test', 'preserve this tab')
    }
    return
  }
}

function schedule() {
  const native = requestAnimationFrame.bind(window)
  let callback
  window.requestAnimationFrame = f => {
    if (f.name !== 'next') return native(f)
    callback = f
    return 0
  }
  window.stepComparison = (ticks, draw = false) => {
    const before = Object.getOwnPropertyDescriptor(performance, 'now')
    let t = lastT
    Object.defineProperty(performance, 'now', { configurable: true, value: () => t })
    try {
      for (let i = 1; i <= ticks; ++i) {
        lastRenderTs = i === ticks && draw ? 0 : 1e15
        const frame = callback
        callback = null
        frame(t += 1000 / 60)
      }
    } finally {
      if (before) Object.defineProperty(performance, 'now', before)
      else delete performance.now
    }
  }
}

async function checkView(width, height, slot, scene) {
  const touch = slot !== 1
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  page.setDefaultTimeout(60_000)
  const errors = [], requests = []
  page.on('pageerror', e => { errors.push(e.message); console.error('page error', e.message) })
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()) })
  await page.addInitScript(instrument, String(schedule))
  const url = slot === 3 ? pathToFileURL(path).href : web.url
  await page.goto(url)
  await page.frameLocator('iframe').locator('#f3-play').waitFor()
  const outer = () => page.evaluate(() => location.protocol === 'file:' ? null :
    [Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()])
  const saves = await outer()
  if (slot !== 3) assert.equal(saves[0].length, 7)
  const f = page.frames()[1]
  const screen = mode => f.waitForFunction(mode => {
    const ready = document.querySelector('#f3')?.dataset.screen === mode && window.stepComparison
    if (mode === 'play') return !!(ready && FieldView.awake === 'trial' && playing)
    return !!(ready && !document.querySelector('#f3-play').disabled)
  }, mode, { timeout: 30_000, polling: 100 }).catch(async error => {
    console.error('waiting for', mode, await f.evaluate(() => [document.querySelector('#f3')?.dataset.screen,
      document.querySelector('#error-box')?.textContent, typeof stepComparison, typeof playing !== 'undefined' && playing,
      typeof FieldView !== 'undefined' && FieldView.awake, typeof FieldView !== 'undefined' && FieldView.field?.hp,
      typeof player !== 'undefined' && player.pos.toArray(), typeof window.FieldView]))
    throw error
  })
  const click = id => touch ? f.locator(id).tap() : f.locator(id).click()
  const step = (n, draw = false) => f.evaluate(([n, draw]) => stepComparison(n, draw), [n, draw])
  const snap = kind => pics && page.screenshot({ path: join(pics, width + '-' + kind + '.png'), timeout: 90_000 })
  const fits = () => f.evaluate(() => {
    const layer = document.querySelector('.f3-layer')
    return layer.scrollWidth <= layer.clientWidth && layer.scrollHeight <= layer.clientHeight
  })
  const selected = () => f.locator('#f3-slots [aria-pressed=true]').innerText()
  const initial = () => f.evaluate(() => {
    const V = FieldView, T = RainRules.T
    return {
      layout: run.foes.map(p => [p.kind, p.x, p.z, p.hp]), posts: V.rain.pillars.map(p => [p.x, p.z]),
      hp: V.field.hp, mana, gear: loadout.map(p => p.prop), help: V.ctl.help, lock: V.hold(),
      testBot: typeof __T, saved: localStorage.getItem('wizard-sandbox:hero:v1'), session: sessionStorage.getItem('test'),
      rules: [T.rain.last, T.spells.rain.rest, T.spells.rain.mana, T.spells.stone.mana,
        T.spells.push.mana, T.topple.shock, T.topple.wide, T.stone.damage],
    }
  })
  await screen('intro')
  assert.equal(await selected(), '원본')
  assert(await fits(), width + ' initial menu clipped')
  assert(await f.locator('#f3-details').isHidden())
  await snap('intro')
  await f.locator('#f3-seed').fill('0')
  assert(await f.locator('#f3-play').isDisabled())
  await f.locator('#f3-seed').fill('4207')
  await f.locator('#f3-scene').selectOption(scene)
  await click('#f3-slots button:nth-child(' + (slot + 1) + ')')
  const id = lock.picks[slot - 1]
  assert.equal(await selected(), 'ABC'[slot - 1])
  assert.equal(await f.locator('#f3-info').textContent(), '')
  await click('#f3-play')
  await screen('play')
  const first = await initial()
  const original = [12, 40, 20, 12, 9, 22, 1.1, 24]
  const keys = ['rain.last', 'spells.rain.rest', 'spells.rain.mana', 'spells.stone.mana',
    'spells.push.mana', 'topple.shock', 'topple.wide', 'stone.damage']
  assert.deepEqual(first.rules, original.map((v, i) => presets[id][keys[i]] ?? v))
  assert.deepEqual([first.hp, first.mana, first.posts.length, first.layout.length, first.gear[0], first.gear[3],
    first.help, first.lock, first.testBot, first.session], [100, 100, 8, 6, 'fire', 'earth', false, null, 'undefined', null])
  assert.notEqual(first.saved, 'preserve hero')
  await f.evaluate(() => {
    localStorage.setItem('wizard-sandbox:hero:v1', 'ephemeral')
    sessionStorage.setItem('test', 'ephemeral')
  })
  await step(2, !!pics)
  await snap('play')
  const wild = await f.locator('.hud-wild').evaluateAll(buttons => buttons.map(e => {
    const r = e.getBoundingClientRect()
    return { name: e.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2, size: r.width }
  }))
  assert.deepEqual(wild.map(e => e.name), ['소나기', '돌기둥', '등 떠밀기'])
  assert(wild.every(e => e.size >= 44 && e.x > 0 && e.x < width && e.y > 0 && e.y < height))
  assert.equal(await f.locator('[data-f3-name]').count(), touch ? 6 : 5)
  const c = await page.context().newCDPSession(page)
  const point = (type, x, y) => c.send('Input.dispatchTouchEvent',
    { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] })
  const preview = () => f.evaluate(() => {
    const a = FieldView.wild.shown()
    return a ? [a.spell, a.look.px, a.look.pz, a.ok] : null
  })
  const key = ['q', 't', 'v']
  const down = i => touch ? point('touchStart', wild[i].x, wild[i].y) : page.keyboard.down(key[i])
  const up = i => touch ? point('touchEnd') : page.keyboard.up(key[i])
  await down(1)
  const a = await preview()
  assert.equal(a?.[0], 'stone')
  if (touch) {
    await point('touchMove', wild[1].x - 52, wild[1].y)
    const b = await preview()
    assert(b && Math.abs(a[1] - b[1]) > 2)
    await point('touchMove', wild[1].x - 200, wild[1].y - 45)
  } else {
    // Chromium's headless pointer lock drops absolute CDP cursor movements.
    // Send its relative mouse event directly to the same document listener.
    await f.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove',
      { movementX: 112, movementY: 93, bubbles: true })))
    await step(8)
    const b = await preview()
    assert(b && Math.hypot(a[1] - b[1], a[2] - b[2]) > 0.1,
      JSON.stringify([a, b, await f.evaluate(() => [locked, freeMouse, player.yaw, player.pitch])]))
    await page.mouse.down({ button: 'right' })
    await page.mouse.up({ button: 'right' })
  }
  assert.equal(await preview(), null)
  await up(1)
  assert.deepEqual(await f.evaluate(() => [mana, FieldView.rain.rest.stone, !!FieldView.rain.casting]), [100, 0, false])

  const spells = ['rain', 'stone', 'push']
  for (const [i, spell] of spells.entries()) {
    const mp = await f.evaluate(() => mana)
    await down(i)
    // A position on a standing obstacle is not a legal place to raise a post.
    if (i === 1 && !(await preview())?.[3]) {
      if (touch) await point('touchMove', wild[i].x - 42, wild[i].y + 10)
      else {
        await f.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove',
          { movementX: -105, movementY: 105, bubbles: true })))
        await step(2)
      }
    }
    const p = await preview()
    assert(p?.[0] === spell && p[3], width + ' preview ' + JSON.stringify(p))
    await up(i)
    const [charged, casting] = await f.evaluate(() => [mana, FieldView.rain.casting?.spell])
    assert.equal(casting, spell)
    assert(Math.abs(mp - charged - first.rules[2 + i]) < 1e-6)
    await step([82, 46, 25][i])
    assert(await f.evaluate(s => FieldView.rain.rest[s] > 0, spell))
  }
  for (const i of [0, 3]) {
    if (touch) await click('#craftbar > .cslot:nth-child(' + (i + 1) + ')')
    else await page.keyboard.press(String(i + 1))
    assert.equal(await f.evaluate(() => craftSel), i)
    if (touch) {
      const r = await f.locator('#btn-cast').boundingBox()
      await point('touchStart', r.x + r.width / 2, r.y + r.height / 2)
    } else await page.mouse.down()
    await step(120)
    assert.deepEqual(await f.evaluate(() => [charging, charge]), [true, 1])
    const before = await f.evaluate(() => mana)
    if (touch) await point('touchEnd')
    else await page.mouse.up()
    assert(await f.evaluate(mp => mp > mana && !charging && craftRest > 0, before))
    await step(45)
  }
  const pause = async () => {
    if (touch) {
      await click('#btn-pause')
      await step(1)
    } else await page.keyboard.press('p')
    await screen('pause')
    assert(await fits(), width + ' pause menu clipped')
  }
  await pause()
  assert.match(await f.locator('#f3-note').innerText(), /사격 2회 · 지형 마법 3회/)
  await click('#f3-details summary')
  const info = await f.locator('#f3-info').innerText()
  assert(info.includes(id) && info.includes('봇 독립 검증') && info.includes('→'), info)
  assert(await f.evaluate(() => {
    const panel = document.querySelector('.f3-layer')
    return panel.scrollWidth <= panel.clientWidth
  }))
  await snap('detail')
  await click('#f3-details summary')
  await click('#f3-continue')
  await screen('play')
  await step(1)
  await pause()
  await click('#f3-play')
  await screen('play')
  assert.deepEqual(await initial(), first, 'same preset restart')
  // Leave the hero idle. The original game must really take HP away and stop
  // at the first death, never teleport or apply the old bot's HP refill.
  await step(9001)
  await screen('end')
  assert.equal(await f.locator('#f3-title').innerText(), '쓰러짐')
  assert(await f.evaluate(() => FieldView.field.hp <= 0 && !playing))
  await snap('end')
  await click('#f3-original')
  await screen('intro')
  assert.equal(await selected(), '원본')
  assert.equal(await f.locator('#f3-seed').inputValue(), '4207')
  assert.equal(await f.locator('#f3-scene').inputValue(), scene)
  await click('#f3-play')
  await screen('play')
  assert.deepEqual(await initial(), { ...first, rules: original }, 'same ring in P00')
  await step(1)
  await pause()
  await click('#f3-choose')
  await screen('intro')
  // Verify both other terminal screens on the original preset. These are
  // fixed mouse deltas for one seed, never tracking a live target.
  if (!touch) {
    await f.locator('#f3-seed').fill('1011')
    await f.locator('#f3-scene').selectOption('horn1')
    await click('#f3-play')
    await screen('play')
    await f.waitForFunction(() => locked, null, { polling: 100 })
    const fire = type => f.evaluate(type =>
      canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 })), type)
    for (const [x, y] of [[-39, -30], [-16, 6], [35, -1]]) {
      if (await f.evaluate(() => !playing)) break
      await fire('mousedown')
      await step(72)
      await f.evaluate(([x, y]) => document.dispatchEvent(new MouseEvent('mousemove', {
        movementX: x, movementY: y, clientX: 640, clientY: 360, bubbles: true,
      })), [x, y])
      await step(3)
      await fire('mouseup')
      await step(30)
    }
    await step(120)
    await screen('end')
    assert.equal(await f.locator('#f3-title').innerText(), '전멸 성공')
    assert.match(await f.locator('#f3-score').textContent(), /1 \/ 1/)
    assert(await f.evaluate(() => FieldView.field.hp > 0 && !playing))
    await snap('won')
    // Retreat outside the trial. The surviving enemy still counts after
    // 150 seconds, even if the player cannot see it any more.
    await click('#f3-play')
    await screen('play')
    await page.keyboard.down('s')
    await step(9002)
    await page.keyboard.up('s')
    await screen('end')
    assert.equal(await f.locator('#f3-title').innerText(), '시간 초과')
    const score = await f.locator('#f3-score').textContent()
    assert.match(score, /0 \/ 1/)
    assert.match(score, /150\.0초/)
    assert(await f.evaluate(() => FieldView.field.hp > 0 && !playing && run.foes.some(v => v.hp > 0)))
    await click('#f3-details summary')
    const history = await f.locator('#f3-info').innerText()
    for (const label of ['쓰러짐', '전멸 성공', '시간 초과']) assert(history.includes(label))
    await snap('timeout')
    console.log(JSON.stringify({ width, scene: 'horn1', seed: 1011, victory: true, timeout: true, history: true }))
  }
  assert.deepEqual(await outer(), saves)
  assert.deepEqual(requests, slot === 3 ? [] : [web.url])
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ width, height, touch, id, scene, seed: 4207, url: slot === 3 ? 'file' : 'loopback',
    initialLayout: hash(JSON.stringify(first.layout)), dragCancel: true, spells, fullyCharged: [0, 3],
    realDeath: true, storage: saves ? 'unchanged' : 'memory only', repeated: true, original: true, errors }))
  await page.close()
}

try {
  console.log('build SHA-256', hash(html))
  await checkView(1280, 720, 1, 'standard6')
  await checkView(390, 844, 2, 'dense6')
  await checkView(568, 320, 3, 'spread6')
} finally {
  await browser.close()
  web.close()
}
