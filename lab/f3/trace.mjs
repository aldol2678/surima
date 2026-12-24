// A local log viewer. It carries no game or game assets. The selected examples
// are full, independently replayable checkpoints from the requested run.
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash, read } from './base.mjs'
import { atomic, file, identity, readDetail, schedule, validate, verifiedLock } from './protocol.mjs'
import { describe, loadPath, pathFor } from './paths.mjs'

function viewer({ examples, stamp, labels, positions }) {
  const $ = id => document.getElementById(id)
  const set = (id, text) => { $(id).textContent = text }
  const el = (tag, text) => {
    const e = document.createElement(tag)
    e.textContent = text
    return e
  }
  const phase = { search: '탐색', holdout: '검증', control: '대조', chain: '연쇄' }
  const result = { win: '전멸 성공', death: '쓰러짐', timeout: '시간 초과' }
  const scene = { standard6: '표준', dense6: '밀집', spread6: '분산', horn1: '단독' }
  const strategy = { terrain: '지형', mixed: '혼합', shoot: '불탄', rock: '바위' }
  const foes = { horn: '뿔멧', fox: '덤불여우', spore: '떠돌이 홀씨' }
  const spell = { rain: '소나기', stone: '돌기둥', push: '등 떠밀기' }
  const cause = { direct: '직접 사격', burn: '화상', rise: '솟기', push: '밀기', crush: '물리 압착',
    shock: '울림', debris: '잔해', unknown: '미분류' }
  const why = { push: '밀기', lean: '기울기', crack: '파손', ram: '들이받기', chain: '연쇄', old: '수명·교체' }
  const event = { rain: '소나기 발동', pour: '비 시작', clear: '비 종료', rise: '솟기',
    stood: '기둥 완성', land: '착지', gust: '밀기 발동', crack: '파손', break: '부서짐',
    knock: '연쇄', rammed: '들이받기', stuck: '솟기 막힘' }
  const waits = { mana: '마력 부족', cooldown: '재사용', aim: '조준', cast: '시전', charge: '충전' }
  const number = (x, d = 2) => Number(x.toFixed(d)).toString()
  const sec = x => (x / 60).toFixed(2)
  const brief = r => [phase[r.phase], labels[r.preset] || r.preset, scene[r.scene], r.seed, strategy[r.strategy],
    r.factor ? r.factor + '배' : '', result[r.outcome]].filter(Boolean).join(' · ')
  const look = x => ' (' + number(x.x) + ', ' + number(x.z) + ')'
  const label = p => p == null ? '' : '기둥 ' + p + '번'
  const depth = d => d == null ? '' : ' · 깊이 ' + d
  const extra = r => r.hpRefill ? '체력 보정 대조' : '체력 보정 없음'
  let row, records = [], visible = [], series = [], geometry, cursor, path
  const at = $('at'), log = $('log'), svg = $('graph')
  function populate({ row: r, trace: t }) {
    const list = []
    const add = (tick, type, name, info) => list.push({ tick, type, name, info })
    const actor = id => {
      const e = t.initial.foes.find(f => f.id === id)
      return e ? foes[e.kind] + ' ' + (t.initial.foes.indexOf(e) + 1) : '플레이어'
    }
    let i = 0
    for (const a of t.inputs) {
      const time = a.tick
      if (a.action === 'wait') add(time, 'wait', '대기', waits[a.reason])
      else if (a.action === 'charge') add(time, 'action', '충전 시작', strategy[r.strategy === 'rock' ? 'rock' : 'shoot'])
      else if (a.cancelled) add(time, 'wait', '조준 취소', spell[a.action] + look(a) + ' · 소비 없음')
      else if (a.action === 'shot') {
        const s = t.shots[i++]
        add(time, 'action', r.strategy === 'rock' ? '바위' : '불탄',
          '마력 −' + a.cost + look(a) + ' · 충전 ' + sec(a.chargedTicks) + '초 · ' + (s.hit ? '적중' : s.pending ? '판정 전' : '빗나감'))
      } else add(time, 'action', spell[a.action], '마력 −' + a.cost + look(a))
    }
    for (const e of t.events) {
      if (e.type === 'cast' || e.type === 'fall') continue
      const post = label(e.post ?? e.pillar)
      add(e.tick, 'pillar', event[e.type] || e.type, post + look(e) + depth(e.depth) +
        (e.type === 'stuck' ? ' · 마력 반환 ' + t.applied[3] : ''))
    }
    for (const e of t.falls) add(e.frame, 'pillar', '전도 · ' + why[e.why],
      label(e.post) + depth(e.depth) + ' · 예고 ' + sec(e.shown * 60) + '초 · 오차 ' + number(e.off) + '°')
    for (const e of t.damage) add(e.tick, 'enemy', cause[e.source],
      actor(e.id) + ' −' + number(e.loss) + ' · 남은 체력 ' + number(Math.max(0, e.after)) +
      (e.overkill > 1e-8 ? ' · 과잉 ' + number(e.overkill) : '') +
      (e.post == null ? '' : ' · ' + label(e.post) + depth(e.depth)))
    for (const e of t.heals) add(e.end, e.id === 'player' ? 'hero' : 'enemy', '회복',
      actor(e.id) + ' +' + number(e.to - e.from) + ' · ' + sec(e.start) + '초부터')
    for (const e of t.hero) add(e.tick, 'hero', e.collapse ? '기둥 피격' : '피격',
      '체력 −' + number(e.before - e.after) + ' · 남은 체력 ' + number(e.after))
    if (r.lastStart != null) add(Math.round(r.lastStart * 60), 'phase', '마지막 한 마리', '적 한 마리 남음')
    add(r.ticks, 'phase', result[r.outcome], '처치 ' + r.kills + ' / ' + r.endHP.length + (r.killer ? ' · ' + r.killer : ''))
    const points = (title, color, entries, amount) => {
      let total = 0
      const data = entries.map(e => [e.tick, total += amount(e)])
      return { title, color, data, total }
    }
    const traces = [points('적 체력 감소', '#08756e', t.damage, e => e.loss),
      points('소비 마력', '#99600a', t.inputs.filter(x => x.cost), x => x.cost),
      points('받은 피해', '#b23838', t.hero, e => e.before - e.after)]
    for (const [k, expected] of [r.actual, r.mana, r.taken].entries()) {
      if (Math.abs(traces[k].total - expected) > 1e-5) throw Error('합계 불일치')
    }
    row = r
    path = positions[r.id]
    $('position').hidden = !path
    series = traces
    records = list.sort((a, b) => a.tick - b.tick)
    at.max = r.ticks
    at.value = 0
    $('filter').value = 'short'
    set('name', (labels[r.preset] || r.preset) + ' · ' + scene[r.scene] + ' ' + r.seed +
      ' · ' + strategy[r.strategy] + (r.factor ? ' · 울림 ' + r.factor + '배' : ''))
    set('outcome', result[r.outcome] + '　' + sec(r.ticks) + '초')
    $('outcome').className = r.outcome === 'win' ? '' : 'loss'
    const stats = [
      ['전멸까지 남은 적', r.endHP.length - r.kills + '마리'],
      ['유효 피해', number(r.effective) + ' / ' + r.enemyHP],
      ['남은 체력', number(r.hp) + ' / 100'],
      ['피해 ÷ 소비 마력', r.mana ? number(r.effective / r.mana) : '—'],
    ]
    $('stats').replaceChildren(...stats.map(([k, v]) => {
      const item = el('div', '')
      item.append(el('small', k), el('b', v))
      return item
    }))
    set('recap', [extra(r), '첫 80 피해 ' + number(r.first80), '과잉 피해 ' + number(r.overkill), '적 회복 ' + number(r.healed),
      '기둥 전도 ' + r.fell + '개', '마력 반환 ' + r.refund].join('　·　'))
    set('wait', '대기한 판단 횟수　' + Object.entries(waits).map(([k, s]) => s + ' ' + r.wait[k]).join(' · '))
    set('command', 'node replay.mjs ' + r.id + ' --events')
    set('hash', '상세 기록 SHA-256　' + r.traceSha256)
    $('legend').replaceChildren(...series.map(s => {
      const item = el('span', s.title + ' ')
      item.style.color = s.color
      item.append(s.value = el('b', '0'))
      return item
    }))
    $('first').disabled = r.firstHit == null
    $('last').disabled = r.lastStart == null
    draw()
    filter()
  }

  function graphNode(tag, values, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(values)) node.setAttribute(k, v)
    if (text != null) node.textContent = text
    svg.append(node)
    return node
  }
  function draw() {
    const width = svg.clientWidth, height = svg.clientHeight
    svg.replaceChildren()
    svg.setAttribute('viewBox', [0, 0, width, height].join(' '))
    const left = 36, right = width - 16, bottom = height - 24
    const ymax = Math.max(100, ...series.map(s => Math.ceil(s.total / 100) * 100))
    const x = tick => left + (right - left) * tick / row.ticks
    const y = val => bottom - val / ymax * (bottom - 10)
    geometry = { left, right, x }
    for (let k = 0; k <= 4; ++k) {
      const scale = k * ymax / 4
      graphNode('line', { x1: left, x2: right, y1: y(scale), y2: y(scale), stroke: '#dfebe8' })
      graphNode('text', { x: left - 7, y: y(scale) + 4, 'text-anchor': 'end', fill: '#53696b', 'font-size': 11 }, scale)
      const tick = k * row.ticks / 4
      graphNode('text', { x: x(tick), y: height - 4, 'text-anchor': 'middle', fill: '#53696b', 'font-size': 11 },
        (tick / 60).toFixed(1))
    }
    for (const s of series) {
      let d = 'M' + left + ' ' + bottom
      for (const [tick, value] of s.data) d += 'H' + x(tick) + 'V' + y(value)
      graphNode('path', { d: d + 'H' + right, stroke: s.color, 'stroke-width': 2, fill: 'none' })
    }
    cursor = graphNode('line', { y1: 0, y2: bottom, stroke: '#152d33', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' })
    move(+at.value, false)
  }
  function move(tick, follow = true) {
    at.value = tick
    const pos = +at.value
    set('time', sec(pos) + ' / ' + sec(row.ticks) + '초')
    cursor.setAttribute('x1', geometry.x(pos))
    cursor.setAttribute('x2', geometry.x(pos))
    for (const s of series) s.value.textContent = number(s.data.findLast(p => p[0] <= pos)?.[1] ?? 0)
    if (path) {
      const next = path[Math.min(path.length - 1, Math.ceil(pos / 15))]
      const closest = next.foes.reduce((a, b) => !a || b.distance < a.distance ? b : a, null)
      set('position', '재생 표본 ' + sec(next.tick) + '초　·　체력 ' + number(next.hp) + '　·　마력 ' +
        number(next.mana) + '　·　남은 적 ' + next.foes.length + '마리' + (closest ?
          '　·　가장 가까운 ' + foes[closest.kind] + '까지 ' + number(closest.distance) + 'm' : ''))
    }
    const closest = visible.findLast(e => e.tick <= pos)
    for (const rec of visible) rec.node.classList.toggle('current', rec.tick === closest?.tick)
    if (follow) {
      const box = $('rows'), node = visible.find(e => e.tick === closest?.tick)?.node
      box.scrollTop = !node ? 0 : box.scrollTop + node.getBoundingClientRect().top -
        box.getBoundingClientRect().top - box.clientHeight * 0.4
    }
  }
  function filter() {
    const v = $('filter').value
    visible = records.filter(e => v === 'all' || (v === 'short' ? e.type !== 'wait' : e.type === v))
    log.replaceChildren(...visible.map(rec => {
      const tr = rec.node = document.createElement('tr')
      tr.tabIndex = 0
      const th = el('th', rec.name)
      th.scope = 'row'
      tr.append(el('td', sec(rec.tick)), th, el('td', rec.info))
      tr.onclick = () => move(rec.tick, false)
      tr.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tr.click() }
      }
      return tr
    }))
    set('count', visible.length + '건')
    move(+at.value)
  }
  $('begin').onclick = () => move(0)
  $('end').onclick = () => move(row.ticks)
  $('first').onclick = () => move(Math.round(row.firstHit * 60))
  $('last').onclick = () => move(Math.round(row.lastStart * 60))
  $('filter').onchange = filter
  at.oninput = () => move(+at.value)
  svg.onclick = e => {
    const { left, right } = geometry
    move(Math.round((e.clientX - svg.getBoundingClientRect().left - left) * row.ticks / (right - left)))
  }
  const select = $('match'), notice = $('notice').textContent
  const options = examples.map((p, i) => new Option(brief(p.row), i))
  select.replaceChildren(...options)
  select.onchange = () => {
    if (select.value === '') return
    populate(examples[+select.value])
    set('notice', notice)
    if (select.options.length > examples.length) select.lastChild.remove()
  }
  $('file').onchange = async e => {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = ''
    try {
      if (f.size > 4000000) throw Error('크기')
      const stream = f.name.endsWith('.gz') ? f.stream().pipeThrough(new DecompressionStream('gzip')) : f.stream()
      const reader = stream.getReader(), decoder = new TextDecoder()
      let contents = ''
      for (;;) {
        const chunk = await reader.read()
        if (chunk.done) break
        contents += decoder.decode(chunk.value, { stream: true })
        if (contents.length > 4000000) { await reader.cancel(); throw Error('크기') }
      }
      const data = JSON.parse(contents + decoder.decode()), r = data.row
      if (!Object.entries(stamp).every(([k, x]) => r[k] === x) ||
          !/^(search|holdout|control|chain)\/P\d\d\/(standard6|dense6|spread6|horn1)\/\d+\/(terrain|mixed|shoot|rock)(\/(1|1\.5|(cost|legacy|bare)\/(live|refill)))?$/.test(r.id)) throw Error('기준')
      const bytes = new TextEncoder().encode(JSON.stringify(data.trace))
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      const actual = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('')
      if (actual !== r.traceSha256) throw Error('지문')
      populate(data)
      select.replaceChildren(...options, new Option('파일 · ' + brief(r), '', true, true))
      set('notice', '같은 실행기와 규칙입니다. 상세 기록의 SHA-256이 행에 저장된 값과 일치합니다.')
    } catch {
      select.value = '0'
      populate(examples[0])
      set('notice', '이 경기 파일을 확인할 수 없어 처음 예시로 돌아왔습니다. 이 실험의 detail 안에 있는 .json.gz 파일을 골라 주세요.')
    }
  }
  populate(examples[0])
  new ResizeObserver(draw).observe(svg)
}

export function traceHTML(ids, picks) {
  const stamp = identity()
  const examples = ids.map(readDetail)
  const labels = Object.fromEntries(['P00', ...picks].map((id, i) => [id, ['원본', 'A', 'B', 'C'][i] + ' ' + id]))
  const positions = {}
  for (const { row } of examples) if (existsSync(pathFor(row.id))) {
    const record = loadPath(row.id)
    describe(row, record)
    positions[row.id] = record.frames
  }
  const payload = JSON.stringify({ examples, stamp, labels, positions }).replaceAll('<', '\\u003c')
  return read('trace.html').replace('/*__F3_TRACE__*/', () => '(' + viewer + ')(' + payload + ')')
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const ids = process.argv.slice(2)
  assert(ids.length && new Set(ids).size === ids.length, 'provide distinct match IDs')
  const lock = verifiedLock()
  const jobs = new Map()
  for (const phase of ['search', 'holdout', 'control', 'chain']) for (const j of schedule(phase, lock)) jobs.set(j.id, j)
  for (const id of ids) {
    assert(jobs.has(id), 'unknown match')
    validate(jobs.get(id), readDetail(id), identity())
  }
  const html = traceHTML(ids, lock.picks)
  atomic(file('trace.html'), html)
  console.log('trace.html', hash(html), ids)
}
