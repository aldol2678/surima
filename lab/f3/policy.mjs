// Policy input is an observation: locations, motion, visible posts, the player's
// resources and public spell/creature sizes. No AI, RNG or future game state.
export function installPolicy() {
  const { dist, C } = F3Scenario
  const unit = (a, b) => {
    const d = dist(a, b) || 1
    return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
  }
  const advance = (a, u, d) => ({ x: a.x + u.x * d, z: a.z + u.z * d })
  const estimate = (f, dt) => ({ x: f.x + f.vx * dt, z: f.z + f.vz * dt })

  function retreat(P, foes, destination) {
    const closest = Math.min(...foes.map(f => dist(P, f)))
    if (destination && (closest > 9 || dist(P, destination) < 1)) destination = null
    if (!destination && closest < 4) {
      let low = Infinity
      for (let k = 0; k < 16; ++k) {
        const a = k * Math.PI / 8
        const point = { x: C.x + Math.sin(a) * 9, z: C.z + Math.cos(a) * 9 }
        const cost = foes.reduce((n, f) => n + 8 / (dist(f, point) + 1), 0) + (dist(P, point) < 5 ? 9 : 0)
        if (cost < low) {
          destination = point
          low = cost
        }
      }
    }
    return destination
  }

  // Count bodies in the footprint, independent of each preset's shock damage.
  function cover(post, u, foes, delay) {
    return foes.filter(f => {
      const b = estimate(f, delay)
      const x = b.x - post.x, z = b.z - post.z
      const along = x * u.x + z * u.z
      return along > 0 && along < post.h + post.w + f.r && Math.abs(x * u.z - z * u.x) < post.w + f.r
    }).length
  }

  function terrain(o, mode) {
    const { P, foes, posts, spells, rest, mp } = o
    const minimum = mode === 'legacy' ? { push: 9, rain: 25, stone: 21 } : {
      push: spells.push.mana,
      rain: spells.rain.mana + (mode === 'bare' ? 0 : 5),
      stone: spells.stone.mana + (mode === 'bare' ? 0 : spells.push.mana),
    }
    const ready = k => !rest[k] && mp >= minimum[k]
    let push = null, stone = null, group = 0
    for (const f of foes) {
      const future = estimate(f, 0.6)
      for (const target of [future, f]) {
        const u = unit(P, target)
        const k = o.preview(target, u)
        if (!k) continue
        const post = posts.find(p => p.id === k.id)
        if (!post) continue
        const count = cover(post, k.dir, foes, 0.6)
        const now = cover(post, k.dir, foes, 0)
        group = Math.max(group, count)
        const wetHit = post.wet && now > 0
        if (!ready('push') || !(post.wet || post.leaning) || !(count || wetHit)) continue
        const score = count * 4 + now + (wetHit ? 2 : 0)
        if (!push || score > push.score) push = { action: 'push', target, score, count, wetHit }
      }

      // Rise close to the leading body, with space to topple through the group.
      const u = unit(P, future)
      for (const back of [0.9, 1.35, 2.4]) {
        const target = advance(future, u, -back)
        if (dist(P, future) < back + 1.3 || dist(P, target) > spells.stone.reach ||
          !o.room(target)) continue
        const post = { ...target, w: 0.66, h: 4 }
        const count = cover(post, u, foes, 0.6)
        group = Math.max(group, count)
        if (!ready('stone')) continue
        const rise = foes.filter(g => dist(estimate(g, 0.6), target) < 1.11 + g.r).length
        const score = count * 4 + rise * 2 + Number(o.wet(target))
        if (!stone || score > stone.score) stone = { action: 'stone', target, count, score }
      }
    }
    const mixed = o.strategy === 'mixed'
    if (push && (!mixed || push.count >= 2 || push.wetHit)) return push
    if (mixed && group < 2) return null
    if (ready('rain')) {
      const mid = foes.reduce((b, f) => ({ x: b.x + f.x / foes.length, z: b.z + f.z / foes.length }), { x: 0, z: 0 })
      return { action: 'rain', target: { x: (P.x + mid.x) / 2, z: (P.z + mid.z) / 2 }, count: group }
    }
    if (stone && (!mixed || stone.count >= 2)) return stone
    if (mixed) return null
    const reason = ['stone', 'rain', 'push'].every(k => mp < minimum[k]) ||
      (!rest.stone && mp < minimum.stone) ? 'mana' : rest.stone > 0 && rest.rain > 0 ? 'cooldown' : 'aim'
    return { action: 'wait', reason }
  }

  window.chooseInput = (o, destination, mode, jitter) => {
    const { P, foes, strategy } = o
    const move = retreat(P, foes, destination)
    if (o.casting) return { action: 'wait', move, reason: 'cast' }
    let choice
    if (!o.charging && (strategy === 'terrain' || strategy === 'mixed')) choice = terrain(o, mode)
    if (!choice) {
      if (o.mp < o.shotCost) return { action: 'wait', move, reason: 'mana' }
      if (o.shotRest > 0) return { action: 'wait', move, reason: 'cooldown' }
      if (!o.charging) return { action: 'charge', move }
      if (o.charge < 1) return { action: 'wait', move, reason: 'charge' }
      const f = foes.slice().sort((a, b) => dist(P, a) - dist(P, b))[0]
      choice = { action: 'shot', target: estimate(f, dist(P, f) / 46), y: f.y + f.height / 2 }
    }
    const { action, y, target, count, wetHit, reason } = choice
    if (!target) return { action, move, reason }
    return { action, move, x: target.x + jitter.x, z: target.z + jitter.z, y, jitter, count, wetHit }
  }
}
