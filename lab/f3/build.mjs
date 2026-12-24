// Build one offline comparison HTML. Never write or serve the production HTML.
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { base, scenes } from './plan.mjs'
import { gameHTML, gameHash, hash, here, presets, read } from './base.mjs'
import { installScenario } from './scenario.mjs'
import { mountComparison } from './compare.mjs'

// No persistent storage, no access to the host origin, even with a file:// URL.
function isolate() {
  // Suppress navigation into the full game's map, shop, quests or world reset.
  // Install before the original capture handlers. Native form editing still works.
  addEventListener('keydown', e => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^Key[MBIGJKER]$/.test(e.code)) e.stopImmediatePropagation()
  }, true)
  const memory = () => {
    const items = new Map()
    return {
      get length() { return items.size },
      key: i => [...items.keys()][i] ?? null,
      getItem: k => items.get(String(k)) ?? null,
      setItem: (k, v) => items.set(String(k), String(v)),
      removeItem: k => items.delete(String(k)),
      clear: () => items.clear(),
    }
  }
  for (const key of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, key, { value: memory(), writable: false, configurable: false })
  }
}

function launcher(template) {
  const frame = document.querySelector('iframe')
  function load(state) {
    // Never interpolate a message as markup or executable source.
    const data = JSON.stringify(state).replaceAll('<', '\\u003c')
    frame.srcdoc = template.replace('/*__F3_STATE__*/null', () => data)
  }
  addEventListener('message', event => {
    if (event.source === frame.contentWindow && event.data?.type === 'f3-reset') load(event.data.state)
  })
  load({ slot: 0, scene: 'standard6', seed: 1001, history: [] })
}

export function comparison(lock, results) {
  assert.equal(lock.base, base)
  assert.equal(lock.gameHash, gameHash)
  assert.equal(lock.picks.length, 3)
  assert.equal(new Set(lock.picks).size, 3)
  assert(lock.picks.every(p => Object.hasOwn(presets, p) && p !== 'P00'))
  assert.deepEqual(Object.keys(results).sort(), ['P00', ...lock.picks].sort())
  for (const id of Object.keys(results)) for (const scene of Object.keys(scenes)) {
    const cell = results[id][scene]
    for (const k of ['terrain', 'mixed', 'shoot', 'rock']) {
      assert(Number.isInteger(cell?.[k]) && cell[k] >= 0 && cell[k] <= 64, id + ' ' + scene + ' ' + k)
    }
    for (const k of ['terrainTime', 'mixedTime', 'fireTime', 'rockTime']) {
      assert(Number.isFinite(cell[k]) && cell[k] > 0 && cell[k] <= 150)
    }
    for (const k of ['ratio', 'vsRock']) assert(cell[k] === null || Number.isFinite(cell[k]) && cell[k] >= 0)
  }
  const variants = ['P00', ...lock.picks].map((id, i) => ({
    id, label: ['원본', 'A', 'B', 'C'][i], changes: presets[id], results: results[id],
  }))
  let game = gameHTML()
  const boot = '<script>(' + isolate + ')()</script>'
  game = game.replace('<head>', () => '<head>' + boot)
  // The wrapper calls the original animate once per display frame and freezes
  // the scene on the first terminal frame, before the field can respawn.
  const hook = 'requestAnimationFrame(animate);'
  assert.equal(game.split(hook).length - 1, 2)
  game = game.replaceAll(hook, '/* rAF owned by the local comparison */')
  const extra = [
    '<style>', read('compare.css'), '</style>', read('compare.html'),
    '<script>', '(' + installScenario + ')();',
    '(' + mountComparison + ')(/*__F3_STATE__*/null, ' + JSON.stringify({ variants, scenes }) + ');',
    '</script>',
  ].join('\n')
  game = game.replace('</body>', () => extra + '</body>')
  const encoded = JSON.stringify(game).replaceAll('<', '\\u003c')
  return [
    '<!doctype html><html lang="ko"><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<title>수리마 F3 · 기우는 기둥 터</title><link rel="icon" href="data:,">',
    '<style>body{margin:0;background:#0c1920;color:#eee;font:16px system-ui}iframe{border:0;position:fixed;inset:0;width:100%;height:100%}</style>',
    '<body><iframe title="전투 비교판" sandbox="allow-scripts allow-pointer-lock"></iframe>',
    '<script>(' + launcher + ')(' + encoded + ')</script></body></html>',
  ].join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const dir = process.argv[2] ?? join(here, 'results')
  const load = name => JSON.parse(readFileSync(join(dir, name), 'utf8'))
  const output = join(here, 'dist', 'surima-f3.html')
  const html = comparison(load('lock.json'), load('review.json'))
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, html)
  console.log(output, hash(html))
}
