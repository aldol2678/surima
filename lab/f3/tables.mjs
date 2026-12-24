// Rebuild the review tables from the audited experiment and original LOUD log.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash, presets } from './base.mjs'
import { atomic, file, json, verifiedLock } from './protocol.mjs'
import { sum } from './select.mjs'

const names = { terrain: '지형', mixed: '혼합', shoot: '불탄', rock: '바위' }
const labels = { standard6: '표준 무리 5m', dense6: '밀집 무리 3m', spread6: '분산 무리 7m', horn1: '뿔멧 한 마리 5m' }
const fallNames = { lean: '기울기', push: '등 떠밀기', crack: '파손', ram: '들이받기', chain: '연쇄', old: '수명·교체' }
const n = x => x.toLocaleString('ko-KR')
const fixed = (x, places = 2) => Number.isFinite(x) ? x.toFixed(places) : '—'
const rate = x => x == null ? '—' : fixed(100 * x, 1) + '%'
const pp = x => x == null ? '—' : (x > 0 ? '+' : '') + fixed(x * 100, 1)
const seconds = x => fixed(x, 1)
const ci = (q, f = fixed) => f(q.estimate) + (q.low == null ? '' : ' [' + f(q.low) + ', ' + f(q.high) + ']')
const mark = x => x == null ? '—' : x ? '진입' : '밖'
const table = (header, rows) => {
  const line = cols => '| ' + cols.join(' | ') + ' |'
  assert(rows.every(r => r.length === header.length))
  return [line(header), line(header.map((_, i) => i ? '---:' : '---')), ...rows.map(line)].join('\n')
}

export function baseline(text) {
  const rows = [...text.matchAll(/^(terrain|shoot|rock),(\d+) (\{.*\})\r?$/gm)].map(
    ([, key, seed, entry]) => ({ key, seed: Number(seed), ...JSON.parse(entry) }))
  assert.equal(rows.length, 36)
  const reference = { terrain: ['2.53', '115.7', 4], shoot: ['5.97', '7.7', 12], rock: ['3.95', '8.3', 12] }
  return Object.entries(reference).map(([key, expected]) => {
    const group = rows.filter(r => r.key === key).sort((a, b) => a.seed - b.seed)
    assert.deepEqual(group.map(r => r.seed), Array.from({ length: 12 }, (_, i) => i + 1))
    assert(group.every(r => r.total === 433))
    const avg = col => sum(group, r => r[col]) / group.length
    const observed = [fixed(avg('dealt') / avg('mana')), seconds(avg('t')), group.filter(r => r.won).length]
    return [names[key], observed[0], observed[1], observed[2] + '/12', fixed(avg('first'), 1),
      fixed(avg('mana'), 1), fixed(avg('dealt'), 1),
      JSON.stringify(expected) === JSON.stringify(observed) ? '일치' : '다름']
  })
}

export function tables(data, audit, selection, original) {
  const { alias, search, holdout, bootstrap, chain, control } = data
  const out = [], write = (...parts) => out.push(...parts)
  const ids = Object.keys(holdout)
  const label = id => alias[id] ? alias[id] + ' ' + id : id
  const panel = (scene, keys, fn) => ids.flatMap(id => keys.map(s => [
    label(id), names[s], ...fn(holdout[id][scene][s], holdout[id][scene][s].totals, s),
  ]))
  const result = (k, g) => k + ' (' + rate(k / g.n) + ')'
  const caption = (title, ...body) => write('<details><summary>' + title + '</summary>', ...body, '</details>')
  const counts = audit.phases
  write('# F3 전투의 수치와 검증표',
    '[검토 요약](../README.md) · [방법과 열 설명](../REPRODUCE.md) · [전체 320행](groups.csv) · [선정 기록](selection.json) · [감사 기록](audit.json)',
    '기준은 ' + data.lock.base + '이다. 표시할 때만 반올림했다. 독립 검증 표는 각 설정·장면·전략마다 64판이고, 탐색 표는 25판이다. 대괄호는 같은 시드끼리 짝지은 95% 구간이다. 관측이 없거나 계산할 수 없는 값은 대시로 표시했다.',
    '## 주 비교와 목표 판정',
    '표준 무리에서 모든 판의 유효 피해 합을 소비 마력 합으로 나누고, 그 값을 같은 설정의 불탄 효율로 나눴다. 목표는 1.5~2.5배다. 성공률 차이는 원본의 같은 전략 대비 %p다.',
    table(['설정', '지형 효율', '불탄 효율', '지형 ÷ 불탄 [95%]', '점추정', '구간 전체', '지형 성공', '성공률 차이 [95%]'],
      ids.map(id => {
        const { terrain: t, shoot: s } = holdout[id].standard6
        return [label(id), fixed(t.efficiency, 3), fixed(s.efficiency, 3), ci(t.vsFire, v => fixed(v, 3)),
          mark(t.vsFire.pointInside), mark(t.vsFire.intervalInside), result(t.wins, t), ci(t.winChange, pp)]
      })))
  const metrics = ['vsFire', 'vsRock', 'winChange', 'winVsFire']
  const countsOf = block => {
    const groups = Object.values(block).flatMap(s => Object.values(s).flatMap(c => Object.values(c)))
    return [groups.length, ...metrics.map(k => n(sum(groups, b => b[k].undefinedDraws)))]
  }
  write('단계마다 시드를 묶어 ' + n(bootstrap.iterations) + '회 복원추출했다. Mulberry32로 탐색 ' +
    bootstrap.seeds.search + ', 독립 검증 ' + bootstrap.seeds.holdout + '을 사용했다. 각 비교에서 양끝 2.5%를 제외한 백분위 구간을 선형 보간했다. 모든 시드에서 두 전략 모두 이기면 관측된 성공률 차이의 구간이 0으로 좁아질 수 있다. 모집단에서 차이가 없다는 증거로 해석할 수 없다.',
    '아래는 계산할 수 없었던 복원표본 횟수의 합이다. 각 행의 세부 횟수는 CSV의 undefinedDraws 열에 있다.',
    table(['단계', '집계 수', '÷ 불탄', '÷ 바위', '원본 대비 성공률 차이', '불탄 대비 성공률 차이'],
      [['탐색', ...countsOf(search)], ['검증', ...countsOf(holdout)]]),
    '## 원본 봇 재현과 탐색 선정',
    '시드 1~12로 원래 봇을 다시 실행한 값이다. 기존 기록과의 대조는 효율 소수 둘째 자리, 시간 첫째 자리, 전멸 횟수로 했다. 원래 봇은 매 프레임 체력을 채운다. 그 성공률로 생존을 판단할 수 없다.',
    table(['기존 봇', '효율', '평균 초', '전멸', '첫 80 피해', '소비 / 판', '피해 / 판', '대조'], baseline(original)),
    'A는 지형 성공률, B는 남은 설정의 혼합 성공률로 정했다. C는 남은 설정 중 지형 성공률이 원본 이상인 경우 목표까지의 거리를 썼다. 동점은 해당 전략의 실패 포함 평균 시간, 변경 키 수, ID 순이다. [사전 계획](../PLAN.md)과 [잠금](lock.json)을 참고한다.',
    (selection.fallback ? 'C의 조건에 맞는 설정이 없어 남은 후보의 지형 성공률 순으로 골랐다. ' : 'C의 조건에 맞는 설정이 있었다. ') +
      (selection.noWins ? '모든 지형 성공률이 0이므로 목표는 실패였다. ' : '') + '독립 검증에서 재선정하지 않았다.',
    table(['탐색', '키 수', '지형 성공', '혼합 성공', '지형 초', '혼합 초', '지형 ÷ 불탄 [95%]', '지형 ÷ 바위 [95%]', '혼합 ÷ 불탄 [95%]'],
      selection.table.map(row => {
        const { terrain: a, mixed: m } = search[row.id].standard6
        assert.equal(row.changes, Object.keys(presets[row.id]).length)
        assert.equal(row.terrain, a.winRate)
        assert.equal(row.mixed, m.winRate)
        assert.equal(row.vsFire, a.vsFire.estimate)
        return [label(row.id), row.changes, result(a.wins, a), result(m.wins, m), fixed(row.terrainTime),
          fixed(row.mixedTime), ci(a.vsFire), ci(a.vsRock), ci(m.vsFire)]
      })),
    '## 독립 검증의 네 장면',
    '전멸은 플레이어가 살아남은 성공이다. 사망과 시간 초과를 모두 실패로 센다. 첫 80은 소비가 80을 넘기 전까지 준 유효 피해의 평균이다. 80 이내 성공률의 분모는 전체 64판이다. 시간은 초 단위이며 실패 포함 평균에서 모든 실패에 150초를 썼다. 성공한 경기만 중앙값과 p90에 넣었다.')
  caption('보조 분석 · 비용을 바꿨을 때 같은 행동을 했는가?',
    '표준 무리에서 시드별로 짝지었다. 같은 입력은 차감액만 제외한 전체 판단 기록의 일치, 같은 사건은 전투 사건·피해·회복·전도·사격 내역의 일치다. 같은 결과는 판정, 종료 틱, 남은 적과 플레이어 체력, 받은 피해, 유효 피해의 일치다. 소비는 집계 전체의 합이다. 선정과 주 가설에는 사용하지 않았다. [네 전략 비교표](contrasts.csv)',
    table(['단계', '설정', '전략', '쌍', '같은 입력', '같은 사건', '같은 결과', '소비 합계', '전멸 성공'],
      data.contrasts.filter(c => c.strategy === 'terrain' || c.strategy === 'mixed').map(c => [
        c.phase === 'search' ? '탐색' : '검증', c.from + ' → ' + c.to, names[c.strategy], c.n, c.sameInput,
        c.sameEffects, c.sameResult, n(c.manaBefore) + ' → ' + n(c.manaAfter), c.winsBefore + ' → ' + c.winsAfter,
      ])))
  for (const [scene, title] of Object.entries(labels)) {
    const everyone = Object.keys(names)
    write('### ' + title, table(['설정', '전략', '효율', '÷ 불탄 [95%]', '÷ 바위 [95%]', '원본 대비 %p [95%]', '첫 80', '80 이내 성공'],
      panel(scene, everyone, g => [fixed(g.efficiency), ci(g.vsFire), ci(g.vsRock), ci(g.winChange, pp),
        fixed(g.meanFirst80, 1), result(g.wins80, g)])))
    caption('전멸·사망·시간 초과와 전투 시간',
      table(['설정', '전략', '전멸', '사망', '초과', '받은 피해 / 판', '기둥 피격 판', '성공 중앙', '성공 p90', '전체 평균'],
        panel(scene, everyone, g => [result(g.wins, g), result(g.deaths, g), result(g.timeouts, g),
          fixed(g.meanTaken, 1), g.selfGames, seconds(g.successTime.median), seconds(g.successTime.p90), seconds(g.penalizedSeconds)])))
    caption('피해·마력·명중과 마지막 한 마리',
      '유효·실제·회복·과잉 피해, 소비 마력과 반환액은 판당 평균이다. 첫 피해와 마지막 한 마리 시간은 관측한 판만의 평균이다. 마지막 한 마리가 따로 남지 않은 경우는 제외했다. 단독은 처음부터 잰다.',
      table(['설정', '전략', '유효', '실제', '회복', '과잉', '소비', '반환', '첫 피해 초 (판)', '마지막 초 (판)'],
        panel(scene, everyone, (g, t) => [...['effective', 'actual', 'healed', 'overkill', 'mana', 'refund'].map(k => fixed(t[k] / g.n)),
          seconds(g.firstHit.mean) + ' (' + g.firstHit.n + ')', seconds(g.lastKill.mean) + ' (' + g.lastKill.n + ')'])),
      '사격은 적중·빗나감·경기 종료 시 판정 전의 순서다. 솟기와 착지는 적중 수를 실제 생성·착지 수와 나란히 적었다. 대기는 마력 부족·재사용·조준·충전·시전 순의 판단 횟수 합계다.',
      table(['설정', '전략', '사격', '솟기', '착지', '대기 횟수'],
        panel(scene, everyone, (g, t) => [[t.shotHit, t.shotMiss, t.inFlight].join(' / '), t.riseHit + ' / ' + t.raised,
          t.landHit + ' / ' + t.land, ['mana', 'cooldown', 'aim', 'charge', 'cast'].map(k => n(g.waits[k])).join(' / ')])))
    caption('혼합에서 실제로 고른 행동과 두 전략이 모두 성공한 배치',
      '혼합 전략의 시전 비용이 나간 행동을 센다. 지형 사용률은 한 번이라도 지형을 쓴 판의 비율이다.',
      table(['설정', '둘 다', '사격만', '지형만', '없음', '지형 사용률', '비·기둥·밀기 횟수', '사격 횟수', '지형 행동 비율'],
        ids.map(id => {
          const m = holdout[id][scene].mixed, t = m.totals
          return [label(id), m.use.both, m.use.shotOnly, m.use.terrainOnly, m.use.neither, rate(m.terrainGameRate),
            [t.rain, t.stone, t.push].join(' / '), t.shot, rate(m.terrainActionRate)]
        })),
      '상대는 같은 설정의 불탄이다. 둘 다 성공한 배치에서만 마지막 네 열을 계산한다. 차이는 왼쪽 전략에서 불탄을 뺀 평균이다. 음수는 마력이 적게 들거나, 시간이 짧거나, 받은 피해가 적음을 뜻한다.',
      table(['설정', '전략', '이 전략만 성공', '불탄만 성공', '둘 다 실패', '둘 다 성공', '마력 절약 판', '마력 차이', '시간 차이', '피해 차이'],
        panel(scene, ['terrain', 'mixed'], g => {
          const p = g.pairedFire
          return [p.winOnly, p.refOnly, p.neither, p.both, p.lessMana, fixed(p.meanManaDiff), fixed(p.meanSecondsDiff), fixed(p.meanTakenDiff)]
        })))
    caption('실제 적 체력 감소의 원인별 합계',
      '연쇄는 울림 중 깊이 1 이상인 부분합이다. 다른 원인에 더하지 않는다. 전체 실제 감소에서 회복을 빼면 유효 피해가 된다. 열별로 반올림해 표시 합계는 다를 수 있다.',
      table(['설정', '전략', '사격', '화상', '솟기', '밀기', '압착', '울림', '잔해', '미분류', '전체', '울림 중 연쇄'],
        panel(scene, everyone, (g, t) => [...['direct', 'burn', 'rise', 'push', 'crush', 'shock', 'debris', 'unknown']
          .map(k => fixed(g.sources[k])), fixed(t.actual), fixed(t.chainShock)])))
  }

  write('## 별도 대조와 연쇄',
    '표준 P00, 새 지형 봇, 1001~1006번을 같은 조건에서 반복한 36판이다. ‘같은 기록’은 체력 조건별로 비용과 예비 마력을 적용한 판과 입력·사건 해시가 일치한 횟수다. P00에서는 고정 9·25·21과 비용에 예비 마력을 더한 문턱이 같다. [대조 6개 집계](controls.csv)',
    table(['문턱', 'HP 보정', '성공', '사망', '초과', '평균 초', '받은 피해 / 판', '강제 보정 / 판', '효율', '같은 기록'],
      control.map(g => [{ cost: '비용+예비', legacy: '고정', bare: '비용만' }[g.threshold], g.hpRefill ? '매 틱' : '없음',
        g.wins, g.deaths, g.timeouts, fixed(g.penalizedSeconds), fixed(g.meanTaken),
        fixed(g.meanRefill), fixed(g.efficiency), g.identicalToCost])),
    '연쇄는 P00에 표준·밀집, 지형·혼합, 시드 1001~1012를 교차한 48쌍이다. 깊이 1 이상인 착지의 울림만 1배와 1.5배로 비교했다. 최초 충격과 잔해는 건드리지 않았다. 각 쌍을 새로 실행했다. [쌍별 자료](chain-pairs.csv)',
    table(['장면·전략', '쌍', '연쇄 착지', '적중 판', '적중 건', '울림 피해 1배 → 1.5배', '성공 1배 → 1.5배', '판정 변화', '기록 동일'],
      [...Object.entries(chain.subsets), ['total', chain.total]].map(([key, g]) => {
        const [sc, s] = key.split('/')
        const pair = fn => [g.base, g.stronger].map(fn).join(' → ')
        return [key === 'total' ? '전체' : labels[sc] + ' · ' + names[s], g.pairs,
          g.base.totals.chainTriggers, g.affectedGames, g.base.totals.chainHits, pair(p => fixed(p.totals.chainShock)),
          pair(p => p.wins), g.outcomeChanges, g.identical]
      })),
    '착지와 적중 횟수는 기본 배율 기준이다. 연쇄 울림으로 실제 적 체력이 줄어든 사건만 적중으로 셌다. 전체 실패 포함 평균은 ' +
      fixed(chain.total.base.penalizedSeconds, 3) + '초에서 ' + fixed(chain.total.stronger.penalizedSeconds, 3) +
      '초로, 효율은 ' + fixed(chain.total.base.efficiency, 4) + '에서 ' + fixed(chain.total.stronger.efficiency, 4) +
      '로 관측됐다. 연쇄 비교는 결정 39번을 위한 참고 자료다.')
  const phases = [['탐색', counts.search], ['독립 검증', counts.holdout]]
  write('## 시작 배치와 기둥 예고',
    '실제 시작 간격은 m 단위다. 같은 장면·시드의 모든 설정·전략은 보정 후 같은 초기 상태를 썼다. 시작 기둥은 8개다. 회전 보정은 충돌하는 적에만 같은 원 위에서 적용했다. 마지막 두 열은 각 단계·장면 전체의 합계다.',
    table(['단계', '장면', '배치 수', '보정 배치', '조정한 적', '적 중심 최소', '적 표면 최소', '장애물 최소', '나와 적 거리', '기둥 생성', '비활성 판'],
      phases.flatMap(([phase, g]) => Object.entries(labels).map(([key, title]) => {
        const c = g.cells[key]
        return [phase, title, c.layouts, c.adjusted, c.moved, fixed(c.minPair, 3), fixed(c.minGap, 4), fixed(c.minObstacle, 4),
          fixed(c.minPlayer) + '–' + fixed(c.maxPlayer), n(c.pillarsCreated), c.awayGames]
      }))),
    '전도 원인별로 실제 넘어진 기둥의 수와 가장 짧은 예고, 가장 큰 방향 오차를 집계했다. 기준은 0.6초 이상, 7° 이하다. 전도가 없었던 원인은 시간과 오차가 미관측이다. [설정별 원자료](audit.json)의 byPreset에 P00~P15를 보관했다.',
    table(['단계', '원인', '넘어짐', '최소 예고 (초)', '최대 오차 (°)'],
      phases.flatMap(([phase, g]) => Object.entries(fallNames).map(([key, title]) => {
        const c = g.falls[key]
        return [phase, title, n(c.count), fixed(c.minSeconds, 4), fixed(c.maxDegrees, 4)]
      }))))
  caption('독립 검증의 원본과 후보별 예고',
    table(['설정', '원인', '넘어짐', '최소 예고 (초)', '최대 오차 (°)'],
      ids.flatMap(id => Object.entries(fallNames).map(([key, title]) => {
        const c = counts.holdout.byPreset[id][key]
        return [label(id), title, n(c.count), fixed(c.minSeconds, 4), fixed(c.maxDegrees, 4)]
      }))))
  const all = [...phases, ['연쇄', counts.chain], ['대조', counts.control]]
  write('## 완전성과 피해 대조',
    '입력은 한 판에서 15틱마다 기록한 판단 횟수다. 물리 보고와 해당 체력 감소가 1대1로 맞아야 통과한다. 접촉한 물체의 출처가 섞이거나 물체별 계산값과 보고값을 맞출 수 없으면 체력 감소는 한 번만 세고 출처를 미분류로 남긴다.',
    table(['단계', '유효 행', '누락', '중복', '오류 기록', '입력', '물리 보고', '대응 감소', '전체 감소 건', '미분류 건', '미분류 피해 비율', '동시 사망'],
      all.map(([phase, g]) => [phase, n(g.rows), g.missing, g.duplicates, g.errors, n(g.verifiedInputs),
        n(g.worldHits), n(g.worldWrites), n(g.hpWrites), n(g.unknownWrites), rate(g.unknownLoss / g.hpLoss), g.simultaneous])),
    '연쇄 1배의 ' + counts.chain.comparisons + '판과 무보정 비용+예비 대조 ' + counts.control.comparisons +
      '판은 해당 탐색 P00 경기의 전체 출력과 일치했다. 종료 시 판정이 끝나지 않은 지형 시전은 탐색 ' +
      n(counts.search.unfinishedCasts) + '회, 독립 검증 ' + n(counts.holdout.unfinishedCasts) +
      '회다. 이들도 실제 소비를 포함했다.',
    '### 결과 색인의 SHA-256',
    table(['단계', '정렬된 JSONL 파일의 SHA-256'], all.map(([name, item]) => [name, item.indexSha256])),
    '위 파일은 대용량 증거 ZIP의 data 폴더에 있다. [잠금](lock.json)에 기준 커밋, 게임, 실행기와 규칙, 정렬한 탐색 결과의 지문이 있다.')
  const report = out.join('\n\n') + '\n'
  assert(!/undefined(?!Draws)|NaN|Infinity|\[object Object\]/.test(report))
  return report
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const data = json('analysis.json'), audit = json('audit.json'), selection = json('selection.json')
  assert.deepEqual(data.lock, verifiedLock())
  assert.deepEqual(selection.picks, data.lock.picks)
  const report = tables(data, audit, selection, readFileSync(file('checks/baseline.log'), 'utf8'))
  atomic(file('TABLES.md'), report)
  console.log('TABLES.md', hash(report))
}
