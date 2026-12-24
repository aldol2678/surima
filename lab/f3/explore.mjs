// Build a self-contained, read-only view of group totals. No game assets.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash, jsonl, presets, read } from './base.mjs'
import { strategies } from './plan.mjs'
import { atomic, file, json, verifiedLock } from './protocol.mjs'

// Keep the per-seed observations beside the aggregates for an offline reader.
// No trajectory, game asset, or date from the execution is needed here.
export function compareSeeds(rows) {
  const out = {}
  for (const [key, group] of Map.groupBy(rows, r => [r.phase, r.preset, r.scene].join('/'))) {
    const bySeed = Map.groupBy(group, r => r.seed)
    out[key] = [...bySeed].sort(([a], [b]) => a - b).map(([seed, same]) => {
      assert.equal(new Set(same.map(r => r.initialSha256)).size, 1, key)
      assert.deepEqual(same.map(r => r.strategy).sort(), [...strategies].sort())
      const pairs = { seed }
      for (const { strategy, outcome, mana, ticks, taken, rain, stone, push, shot } of same) {
        pairs[strategy] = { outcome, mana, ticks, taken, terrain: rain + stone + push, shot }
      }
      return pairs
    })
  }
  return out
}

function show({ data, audit, presets, csv, records }) {
  const $ = id => document.getElementById(id)
  const { bootstrap, alias } = data
  const names = { terrain: '지형', mixed: '혼합', shoot: '불탄', rock: '바위' }
  const causes = { lean: '기울기', push: '등 떠밀기', crack: '파손', ram: '들이받기', chain: '연쇄', old: '수명·교체' }
  const rules = {
    'rain.last': ['비 지속', 12, '초'], 'spells.rain.rest': ['소나기 재사용', 40, '초'],
    'spells.rain.mana': ['비 마력', 20, ''], 'spells.stone.mana': ['기둥 마력', 12, ''],
    'spells.push.mana': ['밀기 마력', 9, ''], 'topple.shock': ['울림 피해', 22, ''],
    'topple.wide': ['울림 폭', 1.1, 'm'], 'stone.damage': ['솟기 피해', 24, ''],
  }
  const fmt = (v, n = 2, suffix = '') => Number.isFinite(v) ? v.toFixed(n) + suffix : '—'
  const count = v => v.toLocaleString('ko-KR')
  const time = v => fmt(v, 1, '초')
  const rate = x => x == null ? '—' : fmt(x * 100, 1, '%')
  const pp = x => x == null ? '—' : (x > 0 ? '+' : '') + fmt(x * 100, 1, '%p')
  const mult = x => fmt(x, 2, '배')
  const ci = (o, convert = v => fmt(v)) => o.low == null ? '산출 불가' : convert(o.low) + ' ~ ' + convert(o.high)
  const result = (w, n) => count(w) + ' / ' + count(n)
  const table = (heads, rows, chosen, ref) => {
    const header = heads.map(v => '<th scope="col">' + v + '</th>').join('')
    const body = rows.map(([name, ...cells]) => {
      const cls = name === chosen ? 'on' : name === ref ? 'ref' : ''
      return '<tr class="' + cls + '"><th scope="row">' + name + '</th>' +
        cells.map(v => '<td>' + v + '</td>').join('') + '</tr>'
    }).join('')
    return '<div class="table" tabindex="0"><table><thead><tr>' + header +
      '</tr></thead><tbody>' + body + '</tbody></table></div>'
  }
  const title = id => alias[id] ? alias[id] + ' · ' + id : id
  let active = 'P00'
  const plot = (ids, points) => {
    const max = Math.max(3, ...points.map(p => Math.ceil(Math.max(p.high ?? 0, p.estimate ?? 0))))
    const pc = x => x / max * 100 + '%'
    const step = max > 4 ? Math.ceil(max / 6) : 0.5
    const chart = $('chart')
    chart.style.setProperty('--tick', pc(step))
    chart.style.setProperty('--from', pc(1.5))
    chart.style.setProperty('--band', pc(1))
    const ticks = []
    for (let x = 0; x <= max; x += step) ticks.push('<span style="left:' + pc(x) + '">' + x + '</span>')
    chart.innerHTML = '<div class="row axis"><span>설정</span><span class="ticks">' +
      ticks.join('') + '</span><span>배율　　95% 구간</span></div>'
    for (const [i, id] of ids.entries()) {
      const q = points[i]
      const dot = q.estimate == null ? '' : '<i style="left:' + pc(q.estimate) + '"></i>'
      const bar = q.low == null ? '' : '<b style="left:' + pc(q.low) + ';width:' + pc(q.high - q.low) + '"></b>'
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'row'
      button.dataset.key = id
      button.setAttribute('aria-pressed', String(active === id))
      button.setAttribute('aria-label', title(id) + ', ' + mult(q.estimate) + ', 95% 구간 ' + ci(q))
      button.innerHTML = '<span class="name">' + (alias[id] ? alias[id] + '<small>' + id + '</small>' : id) +
        '</span><span class="rail">' + bar + dot + '</span><span class="value">' + mult(q.estimate) +
        '<small>' + ci(q) + '</small></span>'
      button.onclick = () => {
        active = id
        update()
        chart.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
      }
      chart.append(button)
    }
  }
  function listPairs() {
    const phase = $('phase').value, scene = $('scene').value, s = $('strategy').value, w = $('weapon').value
    const pairs = records[[phase, active, scene].join('/')]
    const visible = pairs.filter(pair => {
      const a = pair[s], b = pair[w]
      const win = a.outcome === 'win' && b.outcome === 'win'
      switch ($('match').value) {
        case 'strong': return win && a.mana < b.mana && a.ticks <= b.ticks && a.taken <= b.taken
        case 'mana': return win && a.mana < b.mana
        case 'time': return win && a.ticks < b.ticks
        case 'taken': return win && a.taken < b.taken
        case 'both': return a.terrain && a.shot
        case 'shot': return !a.terrain && a.shot
        case 'loss': return !win
        default: return true
      }
    })
    const name = $('scene').selectedOptions[0].textContent
    $('pairCount').textContent = result(visible.length, pairs.length) + '쌍'
    $('pairHelp').textContent = title(active) + ' · ' + name + '. 왼쪽은 ' + names[s] + ', 오른쪽은 ' + names[w] +
      '입니다. ' + (alias[active] ? '비교판에서 이 장면과 배치 번호를 선택하세요.' :
        '이 탐색 설정은 비교판에 없습니다. 원본 또는 A·B·C에서 같은 배치 번호를 쓸 수 있습니다.')
    const outcome = { win: '성공', death: '사망', timeout: '시간 초과' }
    $('pairs').innerHTML = visible.length ? table(
      ['배치', '결과', '마력', '시간(초)', '받은 피해', '지형 횟수', '사격 횟수'],
      visible.map(pair => {
        const a = pair[s], b = pair[w]
        const both = fn => [fn(a), fn(b)].join(' / ')
        return [pair.seed, both(r => outcome[r.outcome]), both(r => r.mana), both(r => fmt(r.ticks / 60)),
          both(r => fmt(r.taken, 1)), a.terrain, a.shot]
      })) : '<p class="reading">이 조건에 맞는 배치가 없습니다.</p>'
  }
  function update() {
    const phase = $('phase').value, scene = $('scene').value, s = $('strategy').value, w = $('weapon').value
    const ids = Object.keys(data[phase])
    if (!ids.includes(active)) active = 'P00'
    const block = data[phase][active][scene]
    const a = block[s], ref = block[w]
    const lens = d => d[w === 'shoot' ? 'vsFire' : 'vsRock']
    const ratio = lens(a)
    const name = $('scene').selectedOptions[0].textContent
    $('title').textContent = name + '　' + names[s] + ' / ' + names[w]
    $('sample').textContent = $('phase').selectedOptions[0].textContent + ' · 전략별 ' + a.n + '판'
    plot(ids, ids.map(id => lens(data[phase][id][scene][s])))
    const verdict = ratio.estimate == null ? '배율을 산출할 수 없습니다.' :
      ratio.intervalInside ? '95% 구간 전체가 목표 안에 있습니다.' :
        ratio.pointInside ? '점추정은 목표 안에 있고 95% 구간의 일부가 목표 밖입니다.' :
          ratio.high != null && ratio.high < 1.5 ? '95% 구간의 상한도 1.5배에 못 미칩니다.' :
            ratio.low != null && ratio.low > 2.5 ? '95% 구간의 하한도 2.5배를 넘습니다.' : '점추정이 목표 밖에 있습니다.'
    $('reading').textContent = title(active) + ' · ' + names[s] + ' ' + fmt(a.efficiency) + ' ÷ ' +
      names[w] + ' ' + fmt(ref.efficiency) + ' ≈ ' + mult(ratio.estimate) + '. ' + verdict +
      (s === 'terrain' && w === 'shoot' && scene === 'standard6' ? '' : ' 이 조합은 보조 비교입니다.') +
      (ratio.undefinedDraws ? ' 산출 불가 ' + ratio.undefinedDraws + '회.' : '')
    $('choice').textContent = title(active) + '의 전투 기록'
    $('sceneTitle').textContent = name + '　/　' + $('phase').selectedOptions[0].textContent
    $('chips').innerHTML = Object.entries(rules).filter(([k]) => active === 'P00' || k in presets[active])
      .map(([k, [key, from, unit]]) => '<span>' + key + ' ' + from + unit +
        (active === 'P00' ? '' : ' → ' + presets[active][k] + unit) + '</span>').join('')
    const badge = (k, v, text) => '<div class="metric"><span>' + k + '</span><b>' + v + '</b><small>' + text + '</small></div>'
    $('metrics').innerHTML =
      badge(names[s] + ' 전멸 성공률', rate(a.winRate), result(a.wins, a.n) + '판') +
      badge('원본 대비 성공률 차이', pp(a.winChange.estimate), '95% 구간 ' + ci(a.winChange, pp)) +
      badge('실패 포함 평균 시간', time(a.penalizedSeconds), names[w] + ' ' + time(ref.penalizedSeconds))
    const all = (head, item) => table(['전략', ...head],
      Object.entries(names).map(([k, name]) => [name, ...item(block[k], block[k].totals)]), names[s], names[w])
    $('mainTable').innerHTML = all(['성공', '사망', '시간 초과', '받은 피해', '성공 중앙값', '성공 p90', '전체 평균'],
      b => [b.wins, b.deaths, b.timeouts, fmt(b.meanTaken, 1), time(b.successTime.median), time(b.successTime.p90), time(b.penalizedSeconds)])
    $('mana').innerHTML = all(['유효 피해 / 판', '소비 / 판', '유효 피해 ÷ 소비', '첫 80 / 판', '80 이내 성공', '적 회복 / 판', '과잉 / 판', '마력 환급 / 판'],
      (b, t) => [fmt(b.meanEffective, 1), fmt(b.meanMana, 1), fmt(b.efficiency), fmt(b.meanFirst80, 1),
        rate(b.winRate80), fmt(t.healed / b.n, 1), fmt(t.overkill / b.n, 1), fmt(t.refund / b.n, 1)])
    const paired = w === 'shoot' ? a.pairedFire : a.pairedRock
    $('pairedTitle').textContent = '같은 배치에서 ' + names[s] + '과 ' + names[w] + ' 비교'
    listPairs()
    const sign = (x, unit = '') => (x > 0 ? '+' : '') + fmt(x, 1, unit)
    $('paired').innerHTML = table(['기준', names[s] + '만 성공', names[w] + '만 성공', '둘 다 실패', '둘 다 성공',
      '마력 차이', '시간 차이', '받은 피해 차이'], [
      [a.n + '쌍', paired.winOnly, paired.refOnly, paired.neither, paired.both,
        sign(paired.meanManaDiff), sign(paired.meanSecondsDiff, '초'), sign(paired.meanTakenDiff)],
    ]) + (paired.both ? '<p>둘 다 이긴 ' + paired.both + '쌍 중 ' + names[s] + '이 마력을 덜 쓴 경우는 ' +
      paired.lessMana + '쌍입니다. 이 중 시간과 받은 피해도 늘지 않은 경우는 ' + paired.lessManaNoTradeoff + '쌍입니다.</p>' :
      '<p>둘 다 이긴 배치가 없어 성공 시의 차이를 계산할 수 없습니다.</p>')
    const m = block.mixed
    $('mix').textContent = m.n + '판 중 두 전술을 모두 쓴 경기는 ' + m.use.both + '판입니다. ' +
      '사격만 ' + m.use.shotOnly + '판, 지형만 ' + m.use.terrainOnly + '판, 둘 다 쓰지 못한 경기는 ' +
      m.use.neither + '판입니다. 마력을 쓴 지형 행동은 총 ' + count(m.terrainActions) + '회, 사격은 ' +
      count(m.totals.shot) + '회였습니다. 지형을 한 번이라도 쓴 비율은 ' + rate(m.terrainGameRate) +
      ', 마력을 쓴 행동 중 지형의 비율은 ' + rate(m.terrainActionRate) + '입니다.'
    $('hits').innerHTML = all(['소나기', '돌기둥', '등 떠밀기', '사격 적중 / 발사', '판정 전', '솟기 적중 / 생성', '착지 적중 / 착지'],
      (_, t) => [t.rain, t.stone, t.push, result(t.shotHit, t.shot), t.inFlight,
        result(t.riseHit, t.raised), result(t.landHit, t.land)])
    $('wait').innerHTML = all(['첫 피해 평균', '표본', '마지막 적 평균', '표본', '마력 부족', '재사용', '조준', '충전', '시전'],
      b => [time(b.firstHit.mean), b.firstHit.n, time(b.lastKill.mean), b.lastKill.n,
        b.waits.mana, b.waits.cooldown, b.waits.aim, b.waits.charge, b.waits.cast])
    $('causes').innerHTML = all(['직접 사격', '화상', '솟기', '밀기', '압착', '울림', '잔해', '미분류', '합계', '울림 중 연쇄'],
      (b, t) => ['direct', 'burn', 'rise', 'push', 'crush', 'shock', 'debris', 'unknown']
        .map(k => fmt(b.sources[k], 2)).concat([fmt(t.actual), fmt(t.chainShock)]))
    const fall = audit.phases[phase].byPreset[active]
    $('falls').innerHTML = table(['원인', '넘어진 기둥', '최소 예고', '최대 오차'],
      Object.entries(causes).map(([k, label]) => [label, count(fall[k].count),
        fmt(fall[k].minSeconds, 3, '초'), fmt(fall[k].maxDegrees, 3, '°')]))
  }

  const main = Object.entries(data.holdout).map(([id, b]) => ({ id, ...b.standard6.terrain.vsFire }))
  const relative = main.filter(o => o.id !== 'P00' && o.estimate != null).sort((a, b) => b.estimate - a.estimate)
  const best = relative[0]
  const met = relative.filter(x => x.pointInside).length, full = relative.filter(x => x.intervalInside).length
  $('run').textContent = '탐색 ' + count(audit.phases.search.rows) + '판　/　독립 검증 ' +
    count(audit.phases.holdout.rows) + '판'
  $('primary').textContent = '표준 무리에서 지형의 불탄 대비 효율은 원본 ' + mult(main[0].estimate) +
    (best ? ', 후보 중 최고는 ' + title(best.id) + '의 ' + mult(best.estimate) + '입니다.' : '입니다.') +
    ' 독립 검증에서 목표에 든 후보는 점추정 기준 ' + met + '개, 95% 구간 전체 기준 ' + full + '개입니다.'
  const { total: c, subsets } = data.chain
  const groups = Object.entries(subsets).map(([k, g]) => {
    const [scene, s] = k.split('/')
    return [(scene === 'standard6' ? '표준' : '밀집') + ' · ' + names[s], g.pairs, g.base.totals.chainTriggers,
      g.base.totals.chainHits, fmt(g.base.totals.chainShock, 1), fmt(g.stronger.totals.chainShock, 1), g.outcomeChanges]
  })
  const control = data.control.map(b => [
    { cost: '현재 비용과 예비 마력', bare: '현재 비용만', legacy: '고정 9·25·21' }[b.threshold],
    b.hpRefill ? '매 틱' : '없음', result(b.wins, b.n), time(b.penalizedSeconds), fmt(b.meanTaken, 1),
    fmt(b.meanRefill, 1), fmt(b.efficiency),
  ])
  $('extra').innerHTML = '<h3>두 번째 기둥부터 울림을 1.5배로 키우면?</h3><p>깊이 1 이상인 기둥만 대상으로 한 ' + c.pairs +
    '쌍 중 실제로 연쇄 울림이 적에게 닿은 쌍은 ' + c.affectedGames + '쌍입니다. 전멸 성공은 기본 ' + result(c.base.wins, c.pairs) +
    '판, 강화 ' + result(c.stronger.wins, c.pairs) + '판입니다.</p>' +
    table(['장면 · 전략', '비교 쌍', '연쇄 착지', '적중 건수', '울림 피해 1배', '울림 피해 1.5배', '판정 변화'], groups) +
    '<p class="note">연쇄 착지와 적중 건수는 기본 배율에서 집계했습니다. 최초 충격과 잔해는 그대로 두었습니다. 신호가 드물어 결정 39번의 참고 자료로만 봅니다.</p>' +
    '<h3>체력과 마력 문턱의 영향</h3>' +
    table(['마력 문턱', '체력 보정', '성공', '전체 평균', '받은 피해 / 판', '보정량 / 판', '효율'], control) +
    '<p class="note">새 지형 봇으로 P00 표준 무리 1001~1006번을 반복한 대조입니다. 기존 봇의 36판과 별개입니다. P00에서 비용에 예비 마력을 더한 문턱은 고정 문턱과 같습니다. 체력 보정 경기의 전멸 성공률을 생존율로 해석할 수 없습니다.</p>'
  const explanation = [
    '주 비교는 표준 무리의 지형 대 불탄입니다. 밀집·분산·단독 장면과 바위·혼합 전략은 보조 비교입니다. 탐색 25개 시드에서 A, B, C를 고정한 다음 새 시드 64개로 독립 검증했습니다.',
    '마력 효율은 모든 판에서 적별 시작 체력과 종료 체력의 차이를 시작 체력 범위로 제한해 더한 뒤, 전체 소비 마력으로 나눈 값입니다. 마력 자연 회복분은 빼지 않았습니다.',
    '같은 시드의 모든 전략과 설정을 묶어 ' + count(bootstrap.iterations) + '회 복원추출했습니다. 2.5백분위수와 97.5백분위수를 선형 보간했습니다. 난수 시드는 탐색 ' +
      bootstrap.seeds.search + ', 독립 검증 ' + bootstrap.seeds.holdout + '입니다. 모든 판에서 이긴 경우 표본 안에서 승률 차이가 흔들리지 않을 수 있습니다.',
    '신뢰구간은 각 비교에 대한 구간입니다. 여러 조합 중 가장 큰 값을 사후 선택한 효과까지 반영하지 않습니다. 배율은 반올림 전 값으로 판정했습니다. CSV에서 성공률 1은 100%, 성공률 차이 0.01은 1%p입니다. 산출할 수 없는 값은 빈칸입니다.',
    '체력 보정 없는 60Hz 봇 전투입니다. 같은 틱에 전멸과 플레이어 사망이 겹치면 패배로 셉니다. 사람의 재미와 실기기 성능은 별도로 확인해야 합니다.',
  ]
  $('method').innerHTML = explanation.map(t => '<li>' + t + '</li>').join('')
  $('base').innerHTML = '기준 커밋　<code>' + data.lock.base + '</code><br>탐색 결과 SHA-256　<code>' +
    data.lock.searchSha256 + '</code>'
  $('reset').onclick = () => {
    active = 'P00'
    for (const el of document.querySelectorAll('select')) el.selectedIndex = 0
    update()
  }
  for (const select of document.querySelectorAll('nav select')) select.onchange = update
  $('match').onchange = listPairs
  $('csv').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = 'surima-f3-groups.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  update()
}

export function explorer(data, audit, csv, rows) {
  const records = compareSeeds(rows)
  const payload = JSON.stringify({ data, audit, presets, csv, records }).replaceAll('<', '\\u003c')
  return read('explore.html').replace('/*__F3_REPORT__*/', () => '(' + show + ')(' + payload + ')')
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const data = json('analysis.json'), audit = json('audit.json')
  assert.deepEqual(data.lock, verifiedLock())
  const rows = ['search', 'holdout'].flatMap(phase => {
    const path = file(phase + '.jsonl')
    assert.equal(hash(readFileSync(path)), audit.phases[phase].indexSha256)
    const group = jsonl(path)
    assert.equal(group.length, audit.phases[phase].rows)
    return group
  })
  const html = explorer(data, audit, readFileSync(file('groups.csv'), 'utf8'), rows)
  atomic(file('overview.html'), html)
  console.log('overview.html', hash(html))
}
