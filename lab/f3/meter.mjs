// All hooks are scoped to one disposable game context. Only the depth >= 1
// shock in the separate 1.5x trial ever changes an argument to the game.
export function installMeter() {
  const { check } = F3Scenario

  // take_crush returns a SUM per target, without a piece id. Use the game's
  // already-synced snapshot to label that sum only when contact, mass and speed
  // reconcile with game.rs. This observer never calls a second takeCrush.
  function contacts(rain, debris) {
    const previous = new Map()
    const rotation = new THREE.Matrix4()
    return (targets, values) => {
      const parts = targets.map(() => [])
      for (const piece of pieces) {
        const speed = piece.vel.length()
        if (piece.state !== 'active' || speed <= 3) {
          previous.delete(piece)
          continue
        }
        const seen = previous.get(piece) ?? new Set()
        previous.set(piece, seen)
        const m = rotation.makeRotationFromQuaternion(piece.mesh.quaternion).elements
        const h = piece.half
        const reach = i => Math.abs(m[i]) * h.x + Math.abs(m[i + 4]) * h.y + Math.abs(m[i + 8]) * h.z
        const dx = reach(0), dy = reach(1), dz = reach(2)
        const p = piece.pos
        targets.forEach(([id, x, y, z, r, height], i) => {
          if (seen.has(id) || Math.abs(p.x - x) > dx + r || Math.abs(p.z - z) > dz + r ||
            p.y + dy < y || p.y - dy > height) return
          seen.add(id)
          const post = rain.pillars.find(q => q.state === 'fall' && q.parts.includes(piece.idx))
          const origin = post ?? debris.get(piece)
          parts[i].push({
            index: piece.idx, source: post ? 'crush' : 'debris',
            depth: origin?.chain ?? 0, post: origin?.id ?? null, raw: 12 * piece.mass * (speed - 3),
          })
        })
      }
      return parts.map((list, i) => {
        const raw = list.reduce((n, p) => n + p.raw, 0)
        const same = key => new Set(list.map(p => p[key])).size === 1
        const exact = list.length > 0 && Math.abs(raw - values[i]) < 1e-6
        return {
          source: exact && same('source') ? list[0].source : 'unknown',
          depth: exact && same('depth') ? list[0].depth : null,
          post: exact && same('post') ? list[0].post : null, contact: list, world: true,
        }
      })
    }
  }

  // Observe actual writes, including heals and closure-local wound() calls that
  // do not pass through run.wound. Never infer a kill from removal or absence.
  function observe(object, callback) {
    let hp = object.hp
    Object.defineProperty(object, 'hp', {
      enumerable: true, configurable: true, get: () => hp,
      set(value) {
        check(Number.isFinite(value), 'invalid HP')
        const before = hp
        hp = value
        if (value !== before) callback(before, value)
      },
    })
  }

  window.startMeter = (picked, factor) => {
    const V = FieldView, R = V.rain, H = V.field
    const events = [], damage = [], heals = [], hero = [], falls = [], shots = []
    const debris = new WeakMap(), pending = new Map(), match = contacts(R, debris)
    const shotIds = new WeakMap(), postIds = new Map()
    const world = V.world.crush, watch = V.watch, wound = run.wound, cast = V.cast
    const push = R.events.push, step = R.step
    const sources = { direct: 0, burn: 0, rise: 0, push: 0, crush: 0, shock: 0, debris: 0, unknown: 0 }
    const tick = { n: 0, refill: false }
    let context, inRain = false, worldHits = 0, worldWrites = 0, chainTriggers = 0
    let taken = 0, heroHeal = 0, refill = 0, healed = 0, overkill = 0, self = 0
    const lastHeal = new Map()
    function heal(id, before, after) {
      const prior = lastHeal.get(id)
      if (prior && prior.end === tick.n - 1 && prior.to === before) {
        prior.end = tick.n
        prior.to = after
      } else {
        const event = { id, start: tick.n, end: tick.n, from: before, to: after }
        lastHeal.set(id, event)
        heals.push(event)
      }
    }
    for (const f of picked) observe(f, (before, after) => {
      if (after > before) {
        healed += after - before
        heal(f.id, before, after)
        return
      }
      const raw = before - after, loss = Math.max(0, before) - Math.max(0, after)
      check(loss > 0, 'damage after death')
      const cause = pending.get(f.id) ?? context ?? { source: 'unknown', depth: null }
      if (cause.world) {
        check(Math.abs(cause.reported - raw) < 1e-6, 'crush vs HP')
        pending.delete(f.id)
        ++worldWrites
      }
      sources[cause.source] += loss
      overkill += raw - loss
      damage.push({ tick: tick.n, id: f.id, before, after, loss, overkill: raw - loss, ...cause })
    })
    const hurt = H.hurt
    let collapse = false
    H.hurt = function (...args) {
      collapse = args[1] === '무너지는 기둥'
      try { return hurt.apply(this, args) } finally { collapse = false }
    }
    observe(H, (before, after) => {
      if (after > before) {
        if (tick.refill) refill += after - before
        else {
          heroHeal += after - before
          heal('player', before, after)
        }
      } else {
        taken += before - after
        if (collapse) self += before - after
        hero.push({ tick: tick.n, before, after, collapse })
      }
    })
    V.world.crush = function (targets) {
      check(!pending.size, 'unmatched physical hit')
      const hit = world.call(this, targets), labels = match(targets, hit)
      targets.forEach(([id], i) => {
        if (hit[i] > 0) {
          ++worldHits
          pending.set(id, { ...labels[i], reported: hit[i] })
        }
      })
      return hit
    }
    V.cast = function (a) {
      shotIds.set(a, shots.length)
      shots.push({ cast: a, tick: tick.n })
      return cast.call(this, a)
    }
    V.watch = function (a, go) {
      const prior = context
      context = { source: 'direct', depth: 0, shot: shotIds.get(a) ?? shots.length }
      try { return watch.call(this, a, go) } finally { context = prior }
    }
    R.step = function (...args) {
      inRain = true
      try { return step.apply(this, args) } finally { inRain = false }
    }
    R.events.push = function (e) {
      const p = e.p
      const event = { tick: tick.n, type: e.type, x: e.x, z: e.z }
      if (e.spell) event.spell = e.spell
      if (p) event.post = p.id
      if (e.type === 'fall') {
        const log = R.log.at(-1)
        check(log.shown >= 0.6 - 1e-9 && log.off <= 7 + 1e-9, 'unsafe preview')
        falls.push({ ...log, frame: tick.n, post: p.id, depth: p.chain, raised: !!p.raised })
        postIds.set(p.id, falls.at(-1))
      }
      // RainRules sets q.chain AFTER the 'fall' event but before 'knock'.
      if (e.type === 'knock') postIds.get(p.id).depth = p.chain
      if (e.type === 'land' || e.type === 'break') {
        for (const i of p.parts) debris.set(pieces[i], p)
        event.depth = p.chain
        if (e.type === 'land' && p.chain >= 1) ++chainTriggers
      }
      if (e.type === 'gust') {
        event.pillar = e.g.pillar?.id ?? null
        event.foes = e.g.foes.map(f => f.id)
        event.stones = e.g.stones.map(s => s.idx)
      }
      events.push(event)
      return push.call(this, e)
    }
    run.wound = function (f, amount, cause, ...rest) {
      const prior = context
      const e = inRain ? R.events.at(-1) : null
      if (cause === 'burn') context = { source: 'burn', depth: 0 }
      else if (cause === 'crush' && e?.type === 'land') {
        const depth = e.p.chain
        check(amount === RainRules.T.topple.shock, 'unexpected land damage')
        context = { source: 'shock', depth, post: e.p.id, unscaled: amount }
        if (depth >= 1) amount *= factor
      } else if (cause === 'craft' && e?.type === 'rise') {
        context = { source: 'rise', depth: 0, post: e.p?.id }
      } else if (cause === 'craft' && e?.type === 'gust') {
        context = { source: 'push', depth: 0 }
      }
      try { return wound.call(this, f, amount, cause, ...rest) } finally { context = prior }
    }
    function finish(effective) {
      check(!pending.size && worldHits === worldWrites, 'physical hit ledger')
      const actual = Object.values(sources).reduce((n, d) => n + d, 0)
      check(Math.abs(actual - healed - effective) < 1e-5, 'enemy HP ledger')
      check(Math.abs(100 + refill + heroHeal - H.hp - taken) < 1e-5, 'player HP ledger')
      check(falls.length === R.log.length, 'incomplete post log')
      const hits = shots.map(({ cast, tick }) => ({
        tick, hit: !!cast.hit, pending: !cast.hit && crafts.some(u => u.den?.cast === cast),
      }))
      const shock = damage.filter(e => e.source === 'shock' && e.depth >= 1)
      const landed = events.filter(e => e.type === 'land')
      const hitPosts = new Set(damage.filter(e => e.source === 'shock').map(e => e.post))
      for (const e of damage) if (e.source === 'crush') {
        for (const p of e.contact) hitPosts.add(p.post)
      }
      return {
        summary: {
          taken, heroHeal, self, refill, healed, overkill, actual, sources,
          firstHit: damage.length ? damage[0].tick / 60 : null,
          worldHits, worldWrites, chainTriggers, chainHits: shock.length,
          chainShock: shock.reduce((n, e) => n + e.loss, 0),
          fell: falls.length, land: landed.length, landHit: landed.filter(e => hitPosts.has(e.post)).length,
          raised: events.filter(e => e.type === 'rise' && e.post != null).length,
          riseHit: new Set(damage.filter(e => e.source === 'rise').map(e => e.post)).size,
          shotHit: hits.filter(e => e.hit).length, shotMiss: hits.filter(e => !e.hit && !e.pending).length,
          inFlight: hits.filter(e => e.pending).length,
          refund: events.filter(e => e.type === 'stuck').length * RainRules.T.spells.stone.mana,
        },
        detail: { events, damage, heals, hero, falls, shots: hits },
      }
    }
    return { tick, finish }
  }
}
