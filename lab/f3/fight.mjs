// Runs inside a fresh page opened by docs/invasion.bot.js. No skipped ticks.
export function fight({ job, changes, replay, reference = false }) {
  const { configure, place, inspect, rng, check, dist, C } = F3Scenario
  const V = FieldView, T = RainRules.T
  const settings = configure(changes)
  canvas.requestPointerLock = () => {}
  __seed(job.gameSeed)
  enterField()
  locked = playing = started = true
  document.body.classList.add('playing')
  startOverlay.classList.add('hidden')
  pauseOverlay.classList.add('hidden')
  __T.frames(5)
  const group = place(job)
  __T.frames(30)
  const initial = inspect(group)
  const R = V.rain, H = V.field, slot = job.strategy === 'rock' ? 3 : 0
  const meter = reference ? null : startMeter(group.picked, job.factor ?? 1)
  const draws = rng(job.gameSeed ^ 0x4f27c91b)
  const jig = () => (draws() + draws() - 1) * 0.35
  const wait = { aim: 0, cooldown: 0, mana: 0, charge: 0, cast: 0 }
  const counts = { rain: 0, stone: 0, push: 0, shot: 0 }
  const terrain = ['rain', 'stone', 'push']
  const inputs = []
  const picked = group.picked
  const enemyHP = initial.foes.reduce((n, f) => n + f.hp, 0)
  const effective = () => picked.reduce((n, f, i) => {
    const hp = initial.foes[i].hp
    return n + Math.min(hp, Math.max(0, hp - f.hp))
  }, 0)
  const isAlive = f => !(f.dead && f.hp <= 0)
  let move = null, spent = 0, first80 = 0, chargeStart = null, maxRange = 0, awayTicks = 0
  let lastStart = picked.length === 1 ? 0 : null, ticks = 0, outcome = 'timeout', simultaneous = false
  const status = () => ({
    P: { x: player.pos.x, z: player.pos.z }, strategy: job.strategy, mp: mana,
    shotCost: loadout[slot].mana, shotRest: craftRest, charging, charge, casting: !!R.casting,
    foes: picked.filter(isAlive).map(f => ({
      x: f.x, y: f.y, z: f.z, vx: f.vx || 0, vz: f.vz || 0,
      r: InvasionRules.KINDS[f.kind].radius, height: InvasionRules.KINDS[f.kind].height,
    })),
    posts: R.pillars.filter(p => p.state === 'stand').map(p => ({
      id: p.id, x: p.x, z: p.z, w: p.w, h: p.h, wet: R.softAt(p.x, p.z) > 0.5,
      leaning: p.pre.on && p.a > 0.05,
    })),
    rest: R.rest, spells: T.spells, wet: p => R.softAt(p.x, p.z) > 0.5, room: p => R.room(p.x, p.z),
    preview(p, u) {
      const g = R.aimPush({ x: player.pos.x, z: player.pos.z, ux: u.x, uz: u.z, px: p.x, pz: p.z })
      return g.pillar ? { id: g.pillar.id, dir: g.dir } : null
    },
  })

  function wild(input) {
    // Use the actual drag/preview/release path, including the field's obstruction
    // checks. Aim at an anchor and drag to the noisy point (not to a snapped foe).
    const P = player.pos, d = dist(P, input)
    if (!d) return false
    const key = 'lab'
    check(V.wild.down(input.action, key), 'could not begin targeting')
    for (const offset of [d > 4 ? -3 : 3, 5, 9]) {
      const scale = (d + offset) / d
      __T.aim(P.x + (input.x - P.x) * scale, 0, P.z + (input.z - P.z) * scale)
      __T.look()
      const anchor = V.spot({ form: 'erupt' })
      const dx = input.x - anchor.x, dz = input.z - anchor.z
      const drag = Math.hypot(dx, dz) / 0.085
      if (drag < 8 || drag > 170) continue
      const c = Math.cos(player.yaw), s = Math.sin(player.yaw)
      V.wild.move(key, (c * dx - s * dz) / 0.085, (-s * dx - c * dz) / 0.085)
      const shown = V.wild.shown()
      if (!shown?.ok) break
      check(Math.hypot(shown.look.px - input.x, shown.look.pz - input.z) < 1e-6, 'drag drifted')
      return V.wild.up(key)
    }
    V.wild.cancel(key)
    return false
  }

  function decide() {
    const input = replay ? replay[inputs.length] :
      chooseInput(status(), move, job.threshold ?? 'cost', { x: jig(), z: jig() })
    check(input && (!replay || input.tick === ticks), 'input trace ended early')
    const entry = { ...input, tick: ticks }
    inputs.push(entry)
    move = input.move
    const { action } = input
    if (action === 'wait') {
      ++wait[input.reason]
      return
    }
    check(!R.casting, 'interrupted cast')
    if (action === 'charge') {
      check(!charging && craftRest <= 0 && job.strategy !== 'terrain', 'invalid charge')
      if (craftSel !== slot) pickCraft(slot)
      document.dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
      check(charging && !charge && curPlan() === loadout[slot], 'charge did not start')
      chargeStart = ticks
      return
    }
    check(Math.abs(input.jitter.x) <= 0.35 && Math.abs(input.jitter.z) <= 0.35, 'aim jitter')
    const before = mana
    if (action === 'shot') {
      check(charging && charge === 1 && craftRest <= 0 && craftSel === slot, 'invalid release')
      check(chargeStart !== null && ticks - chargeStart >= 60 * WorkshopRules.CHARGE * curPlan().cast - 1e-6,
        'released early')
      entry.chargedTicks = ticks - chargeStart
      chargeStart = null
      __T.aim(input.x, input.y, input.z)
      __T.look()
      document.dispatchEvent(new MouseEvent('mouseup', { button: 0 }))
      check(!charging && before - mana > 0, 'lost shot')
    } else {
      check(!charging && terrain.includes(action) && ['terrain', 'mixed'].includes(job.strategy), 'invalid spell')
      check(job.strategy !== 'mixed' || input.count >= 2 || input.wetHit, 'mixed trigger')
      check(!R.why(action, mana), 'unavailable spell')
      if (!wild(input)) {
        ++wait.aim
        entry.cancelled = true
        check(mana === before && !R.casting, 'cancel charged mana')
        return
      }
      check(R.casting?.spell === action, 'cast did not start')
    }
    const cost = before - mana
    check(Math.abs(cost - (action === 'shot' ? loadout[slot].mana : T.spells[action].mana)) < 1e-7, 'wrong cost')
    entry.cost = Math.round(cost)
    spent += entry.cost
    ++counts[action]
  }

  const start = performance.now()
  for (; ticks < 9000;) {
    if (meter) meter.tick.n = ticks + 1
    if (job.hpRefill === true) {
      if (meter) meter.tick.refill = true
      H.hp = 100
      if (meter) meter.tick.refill = false
    }
    if (ticks % 15 === 0) decide()
    const P = player.pos
    if (move) __T.walk(move.x - P.x, move.z - P.z)
    else __T.walk(0, 0)
    __frame()
    ++ticks
    maxRange = Math.max(maxRange, dist(P, C))
    if (V.awake !== 'trial') ++awayTicks
    if (spent <= 80) first80 = effective()
    const live = picked.filter(isAlive)
    check(live.every(f => run.foes.includes(f)), 'live foe removed')
    if (live.length === 1 && lastStart === null) lastStart = ticks
    if (H.phase === 'down' || H.hp <= 0 || H.falls) {
      simultaneous = !live.length
      outcome = 'death'
      break
    }
    if (live.length === 0) {
      outcome = 'win'
      break
    }
  }
  check(Math.abs(performance.now() - start - ticks * 1000 / 60) < 1e-4, 'clock drift')
  if (replay) check(inputs.length === replay.length, 'unconsumed replay actions')
  const end = {
    hp: H.hp, mp: mana, killer: H.killer, seconds: ticks / 60, ticks, outcome, simultaneous,
    mana: spent, enemyHP, effective: effective(), first80, win80: outcome === 'win' && spent <= 80,
    lastStart: lastStart === null ? null : lastStart / 60,
    lastSeconds: lastStart !== null && outcome === 'win' ? (ticks - lastStart) / 60 : null,
    endHP: picked.map(f => Math.max(0, f.hp)), kills: picked.filter(f => !isAlive(f)).length,
    maxRange, awayTicks, wait, ...counts,
  }
  const data = meter?.finish(end.effective)
  if (data) check(data.detail.shots.length === counts.shot, 'untracked shot')
  settings.reset()
  return { initial, applied: settings.applied, inputs, end, log: R.log, ...data }
}
