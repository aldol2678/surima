// Installed verbatim in the real page and in the local comparison build.
export function installScenario() {
  const F = FieldRules, V = FieldView, T = RainRules.T
  const C = F.MARKS.trial
  const check = (ok, message) => { if (!ok) throw Error(message) }
  const keys = ['rain.last', 'spells.rain.rest', 'spells.rain.mana', 'spells.stone.mana',
    'spells.push.mana', 'topple.shock', 'topple.wide', 'stone.damage']
  const original = JSON.stringify(T)
  const read = path => path.split('.').reduce((a, k) => a[k], T)
  check(JSON.stringify(keys.map(read)) === '[12,40,20,12,9,22,1.1,24]', 'wrong P00')

  function configure(changes) {
    const tree = {}
    for (const [path, value] of Object.entries(changes)) {
      check(keys.includes(path) && Number.isFinite(value) && typeof read(path) === 'number', 'invalid preset path ' + path)
      const names = path.split('.'), key = names.pop()
      const branch = names.reduce((o, k) => o[k] ??= {}, tree)
      branch[key] = value
    }
    function patch(to, from) {
      for (const [key, value] of Object.entries(from)) {
        check(Object.hasOwn(to, key), 'missing ' + key)
        if (typeof value === 'number') to[key] = value
        else patch(to[key], value)
      }
    }
    // Keep the existing sub-object references held by FieldRules.
    patch(T, tree)
    for (const [path, value] of Object.entries(changes)) check(read(path) === value, path)
    const applied = keys.map(read)
    const reset = () => {
      patch(T, JSON.parse(original))
      check(JSON.stringify(T) === original, 'P00 restoration failed')
    }
    return { applied, reset }
  }

  // Same generator as docs/invasion.bot.js. Neither layout nor aim consumes game draws.
  function rng(seed) {
    return () => {
      seed = seed + 0x6D2B79F5 | 0
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
      return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
  }

  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const radius = f => InvasionRules.KINDS[f.kind].radius
  const obstacles = F.pieces('trial').filter(o => o.floor === 0)
  function clearance(f) {
    const r = radius(f)
    if (F.slide(f.x, f.z, r).bump) return -1
    return Math.min(...obstacles.map(o => {
      const dx = f.x - o.x, dz = f.z - o.z, c = Math.cos(o.ry), s = Math.sin(o.ry)
      const x = Math.max(0, Math.abs(c * dx - s * dz) - o.half[0])
      const z = Math.max(0, Math.abs(s * dx + c * dz) - o.half[2])
      return Math.hypot(x, z) - r
    }))
  }
  function spacing(group) {
    const pairs = group.flatMap((f, i) => group.slice(0, i).map(g => ({
      ids: [f.id, g.id], distance: dist(f, g), gap: dist(f, g) - radius(f) - radius(g),
    })))
    const hero = group.map(f => dist(f, player.pos))
    return {
      pairs, hero, obstacle: Math.min(...group.map(clearance)),
      gap: pairs.length ? Math.min(...pairs.map(p => p.gap)) : null,
      closest: Math.min(...hero),
    }
  }

  function layout(job) {
    const rand = rng(job.gameSeed)
    const kinds = job.scene === 'horn1' ? ['horn'] : ['horn', 'fox', 'fox', 'horn', 'spore', 'fox']
    const placed = []
    for (const [i, kind] of kinds.entries()) {
      const angle = i / kinds.length * 6.283 + rand()
      // Keep the original centre and radius. Only a collision permits changing the
      // angle, searching outwards in 0.01 rad steps, positive before negative.
      let chosen
      for (let k = 0; k <= 630; ++k) {
        const shift = Math.ceil(k / 2) * (k % 2 ? 0.01 : -0.01)
        const x = C.x + Math.sin(angle + shift) * job.radius
        const z = C.z + 3 + Math.cos(angle + shift) * job.radius
        const f = { kind, x, z, angle, shift }
        if (clearance(f) >= 0 && placed.every(g => dist(f, g) >= radius(f) + radius(g))) {
          chosen = f
          break
        }
      }
      check(!!chosen, 'no valid point on ring')
      placed.push(chosen)
    }
    return placed
  }

  function place(job) {
    const positions = layout(job), picked = []
    player.pos.set(C.x, 1.7, C.z - 9)
    player.vel.set(0, 0, 0)
    player.yaw = Math.PI
    player.pitch = -0.12
    for (const point of positions) {
      const f = run.foes.find(f => f.kind === point.kind && !picked.includes(f))
      check(!!f, 'missing ' + point.kind)
      picked.push(f)
      f.x = point.x
      f.z = point.z
      f.hx = f.tx = C.x
      f.hz = f.tz = C.z
    }
    for (const f of run.foes) if (!picked.includes(f)) V.dropFoe(f.id)
    run.foes = picked.slice()
    return { picked, positions }
  }

  function inspect({ picked, positions }) {
    // The 30 warm-up ticks can move idle foes into one another. Reapply the
    // same legal ring at time zero, before any inputs. Never restore health.
    picked.forEach((f, i) => {
      f.x = positions[i].x
      f.z = positions[i].z
      f.vx = f.vz = 0
    })
    const start = spacing(picked)
    check(start.obstacle >= -1e-8 && (start.gap ?? 0) >= -1e-8, 'overlap ' + JSON.stringify(start))
    check(V.awake === 'trial' && V.rain.pillars.length === 8 && !V.rain.log.length, 'trial not awake')
    check(V.field.hp === F.HERO.hp && V.field.phase === 'play' && !V.field.stats.hits &&
      mana === WorkshopRules.MANA.max && !V.field.inVillage, 'pre-fight damage or mana')
    check(picked.every(f => run.foes.includes(f) && !f.dead && f.hp === f.max), 'invalid foe')
    check(loadout[0]?.prop === 'fire' && loadout[0].form === 'bolt' &&
      loadout[3]?.prop === 'earth' && loadout[3].form === 'bolt', 'wrong weapon slots')
    return {
      positions, start,
      player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, hp: V.field.hp, mana },
      gear: loadout.map(p => ({ name: p.recipe.name, form: p.form, prop: p.prop, mana: p.mana, cast: p.cast })),
      foes: picked.map(({ id, kind, x, y, z, hp, face }) => ({ id, kind, x, y, z, hp, face })),
      awake: V.awake, pillars: V.rain.pillars.map(({ tag, x, z, h, w }) => ({ tag, x, z, h, w })),
    }
  }
  window.F3Scenario = { configure, place, inspect, layout, rng, dist, radius, check, C }
}
