// Human control only. No policy, input synthesis, health correction or replay
// code is included in the comparison build.
export function mountComparison(state, { variants, scenes }) {
  const $ = id => document.getElementById('f3-' + id)
  const ui = document.getElementById('f3')
  const V = FieldView, S = F3Scenario
  const label = { standard6: '표준 무리', dense6: '밀집 무리', spread6: '분산 무리', horn1: '뿔멧 한 마리' }
  const changes = {
    'rain.last': ['비 지속', 12, '초'], 'spells.rain.rest': ['소나기 재사용', 40, '초'],
    'spells.rain.mana': ['소나기 마력', 20, ''], 'spells.stone.mana': ['돌기둥 마력', 12, ''],
    'spells.push.mana': ['떠밀기 마력', 9, ''], 'topple.shock': ['울림 피해', 22, ''],
    'topple.wide': ['울림 폭', 1.1, 'm'], 'stone.damage': ['솟는 피해', 24, ''],
  }
  let mode = 'intro', group, elapsed = 0, resumedAt = 0, shots = 0, terrain = 0, done = false
  const scene = () => state.scene
  const current = () => variants[state.slot]
  const job = () => ({ scene: scene(), seed: state.seed, radius: scenes[scene()], gameSeed: state.seed * 7919 + 13 })
  const summary = () => label[scene()] + ' · 배치 ' + state.seed
  const title = () => current().label + ' · ' + summary()
  const modeOf = value => {
    ui.dataset.screen = mode = value
    $('live').hidden = mode !== 'play'
  }
  // Keep settings in the sandbox. Target lock and touch steering assistance are
  // disabled even if the user normally enables them. No music files are loaded.
  Settings.set('aim.help', false)
  Settings.set('sound.music', 0)
  Music.follow = () => {}
  V.hold = () => null
  const rows = state.history
  const text = (id, value) => { $(id).textContent = value }
  $('scene').value = scene()
  $('seed').value = state.seed
  text('spells', IS_TOUCH ? '소나기 · 돌기둥 · 등 떠밀기' : 'Q 소나기　T 돌기둥　V 등 떠밀기')
  text('controls', IS_TOUCH
    ? '마법을 누른 채 끌고 떼세요. 멀리 끌면 취소해요. 불탄이나 바위를 고른 뒤 시전 버튼을 길게 눌러 쏘세요.'
    : '누른 채 조준하고 떼면 시전 · 우클릭 취소 · WASD 이동 · 1 불탄 · 4 바위 · 좌클릭을 길게 눌러 사격 · Esc 또는 P 멈춤')

  function map() {
    const x = p => 120 - (p.x - S.C.x) * 8.6
    const y = p => 114 - (p.z - S.C.z) * 8.6
    const marks = FieldRules.pieces('trial').filter(p => p.tag && p.floor === 0)
    const grid = $('grid')
    const foe = f => {
      const r = S.radius(f) * 6 + 1
      return '<path fill="#ffa593" stroke="#291c1d" stroke-width="1.2" transform="translate(' + x(f) + ' ' + y(f) +
        ')" d="M0 -' + r + ' L' + r + ' 0 0 ' + r + ' -' + r + ' 0Z"/>'
    }
    const post = p => '<g transform="translate(' + x(p) + ' ' + y(p) + ')">' +
      '<path d="M-4 5l4 7h8l-4-7z" fill="#06151d" opacity=".65"/>' +
      '<rect x="-5" y="-5" width="10" height="10" rx="1" fill="#735d3b" stroke="#ffda91" stroke-width="1.7"/>' +
      '<rect x="-2" y="-2" width="4" height="4" fill="#ffda91"/></g>'
    grid.innerHTML =
      '<defs><pattern id="f3-squares" width="17.2" height="17.2" patternUnits="userSpaceOnUse">' +
      '<path d="M17.2 0H0V17.2" stroke="#6fa5a5" stroke-opacity=".23" fill="none"/></pattern></defs>' +
      '<circle cx="120" cy="114" r="101" fill="#0c2029" stroke="#40606a"/>' +
      '<circle cx="120" cy="114" r="99" fill="url(#f3-squares)"/>' +
      '<path d="M120 8v10m0 192v10M14 114h10m192 0h10" stroke="#71969b" stroke-width="1.5"/>' +
      '<circle cx="120" cy="88.2" r="' + (job().radius * 8.6) + '" fill="#ec9788" fill-opacity=".035" stroke="#ac827a" stroke-dasharray="3 4"/>' +
      '<path d="M120 191L86 134Q120 117 154 134Z" fill="#74dad1" fill-opacity=".085"/>' +
      marks.map(post).join('') + S.layout(job()).map(foe).join('') +
      '<path d="M120 182L127 198L120 195L113 198Z" fill="#88e2d5"/>'
    grid.setAttribute('aria-label', summary())
  }

  function details() {
    const variant = current()
    const list = Object.keys(changes).filter(k => !state.slot || k in variant.changes).map(k => {
      const [name, from, unit] = changes[k]
      const delta = state.slot ? ' → ' + variant.changes[k] + unit : ''
      return '<li>' + name + ' ' + from + unit + delta + '</li>'
    })
    const selected = variant.results[scene()]
    const ratio = x => x == null ? '산출 불가' : x.toFixed(2) + '배'
    const results = [
      ['지형', selected.terrain, selected.terrainTime], ['혼합', selected.mixed, selected.mixedTime],
      ['불탄', selected.shoot, selected.fireTime], ['바위', selected.rock, selected.rockTime],
    ].map(([name, wins, time]) => '<tr><th scope="row">' + name + '</th><td>' + wins +
      ' / 64</td><td>' + time.toFixed(1) + '초</td></tr>').join('')
    $('info').replaceChildren()
    const numbers = document.createElement('div')
    numbers.innerHTML = '<section><b>' + variant.label + ' · ' + variant.id +
      (state.slot ? ' · 원본에서 달라진 값' : ' · c7d9c60 기준') + '</b><ul>' + list.join('') + '</ul></section>' +
      '<section><b>봇 독립 검증 · ' + label[scene()] + '</b>' +
      '<table><thead><tr><th>전략</th><th>전멸 성공</th><th>평균 시간</th></tr></thead><tbody>' +
      results + '</tbody></table><p>실패는 150초로 계산했습니다.</p>' +
      '<p>지형의 마력 효율은 불탄 대비 ' + ratio(selected.ratio) + ', 바위 대비 ' +
      ratio(selected.vsRock) + '입니다.</p></section>'
    $('info').append(numbers)
    if (rows.length) {
      const p = document.createElement('p')
      p.textContent = '이 창에서 마친 최근 전투'
      $('info').append(p)
      for (const entry of rows.slice(-4).reverse()) {
        const line = document.createElement('div')
        line.textContent = entry
        $('info').append(line)
      }
    }
  }

  function choose(slot) {
    state.slot = slot
    for (const [i, button] of [...$('slots').children].entries()) {
      button.setAttribute('aria-pressed', String(i === slot))
    }
    if (physReady) text('play', current().label + (slot ? '로 시작' : '으로 시작'))
    if (!$('details').hidden) details()
  }
  variants.forEach(({ label }, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.onclick = () => choose(i)
    $('slots').append(button)
  })
  function update() {
    const seed = $('seed')
    $('play').disabled = !physReady || !seed.validity.valid
    if (!seed.validity.valid) {
      text('note', '배치 번호는 1부터 999999까지의 정수입니다.')
      return
    }
    state.seed = seed.valueAsNumber
    state.scene = $('scene').value
    text('note', rows.length ? '기록은 이 창에만 남습니다.' : '처음에는 수치를 숨깁니다. 기록은 이 창에만 남습니다.')
    map()
    choose(state.slot)
  }
  $('scene').onchange = $('seed').oninput = update
  $('details').ontoggle = () => {
    const open = $('details').open
    $('details').querySelector('summary').textContent = open ? '변경점과 결과 닫기' : '변경점과 결과 보기'
    const layer = ui.querySelector('.f3-layer')
    if (open) $('details').scrollIntoView({ block: 'nearest' })
    else layer.scrollTop = 0
  }
  $('details').hidden = !rows.length
  update()

  function reset(slot, immediate) {
    if (mode === 'loading') return
    modeOf('loading')
    text('note', '같은 배치로 기둥 터를 준비하고 있습니다.')
    parent.postMessage({ type: 'f3-reset', state: {
      slot, scene: scene(), seed: state.seed, history: rows.slice(-4), immediate,
    } }, '*')
  }

  const killed = () => group.picked.filter(f => f.dead && f.hp <= 0).length
  function stop(outcome) {
    if (mode !== 'play') return
    const finish = outcome !== '멈춤'
    modeOf(finish ? 'end' : 'pause')
    done = finish
    V.wild.cancel()
    charging = false
    charge = 0
    for (const key in keys) keys[key] = false
    touchJump = false
    joyReset()
    playing = false
    document.body.classList.remove('playing')
    if (document.pointerLockElement) document.exitPointerLock()
    $('pick').hidden = true
    $('recap').hidden = $('details').hidden = false
    $('details').open = false
    $('continue').hidden = done
    $('original').disabled = state.slot === 0
    text('title', outcome)
    text('sub', title())
    text('play', '같은 배치로 다시')
    text('note', '사격 ' + shots + '회 · 지형 마법 ' + terrain + '회 · 넘어진 기둥 ' + V.rain.log.length + '개')
    const seconds = elapsed.toFixed(1) + '초'
    $('score').innerHTML = '<span>처치<strong>' + killed() + ' / ' + group.picked.length +
      '</strong></span><span>남은 체력<strong>' + Math.ceil(V.field.hp) +
      '</strong></span><span>전투 시간<strong>' + seconds + '</strong></span>'
    if (done) rows.push(title() + ' · ' + outcome + ' · ' + killed() + '마리 · ' + seconds)
    details()
    document.querySelector('.f3-layer').scrollTop = 0
    ;(done ? $('play') : $('continue')).focus({ preventScroll: true })
  }

  function resume() {
    if (done) return
    modeOf('play')
    document.activeElement?.blur()
    lastT = resumedAt = performance.now()
    lastRenderTs = 0
    beginPlay()
  }

  function nameSpells() {
    const tag = (el, name) => {
      el.dataset.f3Name = name
      el.setAttribute('aria-label', name)
      if (!IS_TOUCH) el.querySelector('.key').textContent += ' ' + name
    }
    document.querySelectorAll('.hud-wild').forEach((el, i) => tag(el, ['소나기', '돌기둥', '등 떠밀기'][i]))
    tag(craftBar.children[0], '불탄')
    tag(craftBar.children[3], '바위')
    if (IS_TOUCH) tag(castBtn, '시전')
    const mini = document.getElementById('field-map')
    mini.setAttribute('role', 'img')
    mini.setAttribute('aria-label', '기둥 터 미니맵')
  }

  function start() {
    if (mode !== 'intro' || !physReady) return
    const trial = job()
    S.configure(current().changes)
    Math.random = S.rng(trial.gameSeed)
    S.check(V.enter(), '들판을 열지 못했습니다.')
    started = playing = true
    document.body.classList.add('playing')
    startOverlay.classList.add('hidden')
    // Use exactly 35 preparation ticks. No synthetic clock remains during play.
    const original = Object.getOwnPropertyDescriptor(performance, 'now')
    let clock = 1000
    Object.defineProperty(performance, 'now', { configurable: true, value: () => clock })
    const warm = n => {
      for (let i = 0; i < n; ++i) {
        lastRenderTs = 1e15
        animate(clock += 1000 / 60)
      }
    }
    try {
      lastT = clock
      warm(5)
      group = S.place(trial)
      warm(30)
      S.inspect(group)
    } finally {
      if (original) Object.defineProperty(performance, 'now', original)
      else delete performance.now
    }
    nameSpells()
    const cast = V.cast, wild = V.rain.cast
    V.cast = function (...args) { ++shots; return cast.apply(this, args) }
    V.rain.cast = function (...args) {
      const cost = wild.apply(this, args)
      if (cost > 0) ++terrain
      return cost
    }
    playing = false
    resume()
  }
  $('play').onclick = () => mode === 'intro' ? start() : reset(state.slot, true)
  $('continue').onclick = resume
  $('original').onclick = () => reset(0, false)
  $('choose').onclick = () => reset(state.slot, false)
  addEventListener('keydown', event => {
    if (mode !== 'play') {
      event.stopImmediatePropagation()
      return
    }
    if (['Escape', 'KeyP'].includes(event.code)) {
      event.stopImmediatePropagation()
      event.preventDefault()
      stop('멈춤')
    }
  }, true)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop('멈춤') })

  function next(ts) {
    if (mode === 'play') {
      if (!playing) {
        if (performance.now() > resumedAt + 1200 || !pauseOverlay.classList.contains('hidden')) stop('멈춤')
      } else {
        elapsed = Math.min(150, elapsed + Math.min(0.05, (performance.now() - lastT) / 1000))
        animate(ts)
        if (V.field.phase === 'down' || V.field.hp <= 0) stop('쓰러짐')
        else if (killed() === group.picked.length) stop('전멸 성공')
        else if (elapsed >= 150) stop('시간 초과')
        const live = current().label + '　처치 ' + killed() + '/' + group.picked.length + '　' + Math.floor(elapsed) + '초'
        if ($('live').textContent !== live) text('live', live)
      }
    }
    requestAnimationFrame(next)
  }
  function ready() {
    if (!physReady) return requestAnimationFrame(ready)
    update()
    if (state.immediate) start()
    requestAnimationFrame(next)
  }
  ready()
}
