// Targeted fixtures outside the match schedule. Real RainRules, field inputs,
// Rust pillars, player damage and game time. No health or mana refills.
import { strict as assert } from 'node:assert'
import { launch, server, withPage } from './page.mjs'
import { gameHash, presets } from './base.mjs'

function fixture({ id, changes }) {
  const V = FieldView, F = FieldRules, T = RainRules.T
  const { C, configure, check } = F3Scenario
  const applied = configure(changes)
  canvas.requestPointerLock = () => {}
  __seed(11)
  enterField()
  locked = playing = started = true
  document.body.classList.add('playing')
  startOverlay.classList.add('hidden')
  pauseOverlay.classList.add('hidden')
  __T.frames(5)
  for (const f of run.foes) V.dropFoe(f.id)
  run.foes = []
  const R = V.rain
  const at = (x, z) => {
    player.pos.set(x, F.groundY(x, z) + 1.7, z)
    player.vel.set(0, 0, 0)
  }
  // Due east the trial's boundary can be crossed without another group taking
  // priority. Probe both ways to include the different wake and rest radii.
  const edge = F.SPOTS.find(o => o.id === 'trial').r
  const sweep = [F.WAKE + 0.1, F.WAKE - 0.1, F.REST - 0.1, F.REST + 0.1].map(gap => {
    at(C.x + edge + gap, C.z)
    __T.frames(12)
    const radius = Math.hypot(player.pos.x - C.x, player.pos.z - C.z)
    return { radius, edgeGap: radius - edge, awake: V.awake, count: R.pillars.length }
  })
  check(sweep.map(s => +(s.awake === 'trial')).join('') === '0110', 'wake ' + JSON.stringify(sweep))
  check(sweep[1].count === 8 && sweep[2].count === 8, 'initial posts')
  at(-13, 175)
  __T.frames(30)
  const baseGround = R.groundHash(), spells = {}, damage = []
  let tick = 0, firstRain = null, clear = null, wet = null, dry = null
  const hurt = V.field.hurt
  V.field.hurt = function (amount, reason, source) {
    const before = V.field.hp
    const r = hurt.call(this, amount, reason, source)
    damage.push({ tick, reason, amount, loss: before - V.field.hp })
    return r
  }
  const advance = (n = 1) => {
    for (let i = 0; i < n; ++i) {
      __frame()
      ++tick
      const rain = R.raining(-13, 184)
      if (rain) firstRain ??= tick
      if (!rain && firstRain) clear ??= tick
      if (tick % 6 === 0) {
        if (R.groundHash() !== baseGround) wet ??= tick
        else if (wet && clear) dry ??= tick
      }
      for (const [name, data] of Object.entries(spells)) {
        if (data.fired != null && R.rest[name] <= 0) data.ready ??= tick
      }
    }
  }
  function cast(name, x, z) {
    const s = T.spells[name]
    __T.aim(x, 0, z)
    __T.look()
    const before = mana, key = 'fixture'
    check(V.wild.down(name, key) && V.wild.shown()?.ok, 'unavailable ' + name)
    check(V.wild.up(key), 'failed cast ' + name)
    const cost = before - mana
    check(Math.abs(cost - s.mana) < 1e-7 && R.casting?.spell === name, 'debit ' + name)
    check(R.why('stone', mana) === 'busy' && R.rest[name] === 0, 'busy ' + name)
    const result = spells[name] = { started: tick, cost, cast: s.cast, rest: s.rest }
    while (R.casting && tick - result.started < 120) advance()
    result.fired = tick
    check(Math.abs(result.fired - result.started - 60 * s.cast) <= 1.00001, 'cast ' + name)
    check(R.rest[name] === s.rest && R.why(name, mana) === 'rest', 'rest ' + name)
  }
  cast('rain', -13, 184)
  advance(350)
  cast('stone', -13, 182.5)
  const post = R.pillars.find(p => p.raised)
  check(post && R.pillars.length === 9, 'ninth post')
  advance(42)
  at(-13, 179.2)
  cast('push', -13, 184)
  // Deliberately step onto the announced line of the raised post, on ground.
  for (let i = 0; i < 300 && R.pillars.includes(post); ++i) {
    if (post.state === 'fall') at(post.x + post.hx * 2.4, post.z + post.hz * 2.4)
    advance()
  }
  const own = damage.filter(d => d.reason === '무너지는 기둥')
  check(own.length === 1 && own[0].loss === 12, 'self ' + JSON.stringify({ damage, falls: R.log }))
  at(-13, 175)
  while (tick < 60 * 120 && (!dry || !spells.rain.ready)) advance()
  for (const [name, e] of Object.entries(spells)) {
    check(Math.abs(e.ready - e.fired - 60 * e.rest) <= 1.00001, 'ready ' + name)
    check(R.why(name, mana) === '', 'ready state ' + name)
  }
  check(firstRain && clear && wet && dry && R.groundHash() === baseGround, 'rain or soil')
  check(Math.abs(firstRain - spells.rain.fired - 60 * T.rain.lead) <= 1.00001, 'rain lead')
  check(Math.abs(clear - firstRain - 60 * T.rain.last) <= 1.00001, 'rain duration')
  check(R.log.length && R.log.every(e => e.shown >= 0.6 - 1e-9 && e.off <= 7 + 1e-9), 'warning')
  const report = { id, applied: applied.applied, sweep, spells, damage, falls: R.log, created: 1,
    firstRain, clear, wet, dry, secondsRaining: (clear - firstRain) / 60,
    groundBefore: baseGround, groundAfter: R.groundHash(), errors: document.getElementById('error-box').textContent }
  applied.reset()
  return report
}

const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(presets)
const web = await server(), browser = await launch()
try {
  for (const id of ids) {
    assert(Object.hasOwn(presets, id))
    const r = await withPage(browser, web.url, p => p.evaluate(fixture, { id, changes: presets[id] }))
    assert.equal(r.errors, '')
    assert.deepEqual(Object.values(r.spells).map(e => Math.round(e.cost)), r.applied.slice(2, 5))
    assert.equal(r.spells.rain.rest, r.applied[1])
    assert.equal(r.groundBefore, r.groundAfter)
    console.log(JSON.stringify({ gameHash, ...r }))
  }
} finally {
  await browser.close()
  web.close()
}
