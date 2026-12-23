'use strict';
// 측정 화면. 화면 갱신마다 한 스텝만 계산해 게임과 비슷한 박자로 돌린다. 네트워크를 쓰지 않는다(페이지 CSP가 막는다).
(() => {
  const $ = (id) => document.getElementById(id), S = globalThis.Scenes, meta = JSON.parse($('lab-meta').textContent);
  const raf = () => new Promise(f => requestAnimationFrame(f)), now = () => performance.now();
  const bytes = (id) => Uint8Array.from(atob($(id).textContent), c => c.charCodeAt(0));
  const rank = (s, q) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
  const stats = (list) => { const s = list.slice().sort((a, b) => a - b); return { median: rank(s, 0.5), p99: rank(s, 0.99), mean: s.reduce((a, b) => a + b, 0) / s.length, n: s.length }; };
  const f = (x) => x < 1 ? x.toFixed(2) : x.toFixed(1), NAMES = ['전', '후'];
  const trace = JSON.parse($('lab-trace').textContent), v = S.village(trace);
  let mods, results = null;

  // 장면: 이름, 스텝 수, (코어) → 한 스텝을 돌리고 걸린 ms를 돌려주는 함수
  const town = (n, share) => (core) => { S.town(core, v, n, share); return { step: () => { const t = now(); core.stepPieces(1 / 60); return now() - t; }, end: () => S.hash(core) }; };
  const SCENES = [
    { name: '집과 석탑이 무너지는 장면 (475조각)', steps: 600, make: (core) => { const g = S.replayer(core, trace); let same = 0; return { step: () => { const ms = g.step(now); if (S.poseHash(g.pose()) === trace.hashes[g.tick() - 1]) same++; return ms; }, end: () => `게임과 같은 자세 ${same}/${g.length}` }; } },
    { name: '마을 100조각, 전부 움직임', steps: 120, make: town(100, 1) },
    { name: '마을 441조각, 전부 움직임', steps: 120, make: town(441, 1) },
    { name: '마을 1,000조각, 1/4 움직임', steps: 60, make: town(1000, 0.25) },
    { name: '마을 1,000조각, 전부 움직임', steps: 60, make: town(1000, 1) },
    { name: '마을 2,000조각, 전부 움직임', steps: 20, make: town(2000, 1) },
  ];

  async function measure({ rounds = 2, scenes = SCENES } = {}) {
    let hidden = document.hidden, lock = null; const onHide = () => { if (document.hidden) hidden = true; };
    document.addEventListener('visibilitychange', onHide); $('measure').disabled = true; $('result').hidden = true;
    try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 없어도 된다 */ }
    const rows = scenes.map(s => ({ name: s.name, ms: [[], []], end: [[], []] })), total = rounds * 2 * scenes.reduce((a, s) => a + s.steps, 0); let done = 0;
    try {
      for (let r = 0; r < rounds; r++) for (let k = 0; k < scenes.length; k++) for (const w of r % 2 ? [1, 0] : [0, 1]) { // 홀짝으로 뒤집어 뜨거워지는 영향을 줄인다
        const sc = scenes[k]; $('status').textContent = `${r + 1}/${rounds}번째 · ${sc.name} · 고치기 ${NAMES[w]}`;
        const run = sc.make(globalThis.HouseWasmCore.makeFacade((await WebAssembly.instantiate(mods[w], {})).exports));
        for (let i = 0; i < sc.steps; i++) { await raf(); rows[k].ms[w].push(run.step()); if (++done % 10 === 0) $('bar').value = done / total; }
        rows[k].end[w].push(run.end());
      }
    } finally { document.removeEventListener('visibilitychange', onHide); lock?.release?.(); $('measure').disabled = false; }
    results = { when: new Date().toISOString(), build: meta, ua: navigator.userAgent, cores: navigator.hardwareConcurrency, screen: `${innerWidth}×${innerHeight} @${devicePixelRatio}`, rounds, hidden,
      rows: rows.map(r => ({ name: r.name, before: stats(r.ms[0]), after: stats(r.ms[1]), same: new Set(r.end.flat()).size === 1, end: r.end[1][0] })) };
    $('bar').value = 1; $('status').textContent = '끝났습니다. "결과 복사"를 눌러 보내 주세요.'; table();
    return results;
  }
  const cell = (s) => `${f(s.median)} / ${f(s.p99)}`, times = (r) => `${(r.before.mean / Math.max(r.after.mean, 1e-3)).toFixed(0)}배`;
  function table() {
    $('rows').textContent = ''; $('result').hidden = false;
    for (const r of results.rows) { const tr = document.createElement('tr'); for (const t of [r.name, cell(r.before), cell(r.after), times(r)]) { const td = document.createElement('td'); td.textContent = t; tr.append(td); } $('rows').append(tr); }
    $('note').textContent = (results.hidden ? '⚠ 측정 중 화면이 가려졌습니다. 다시 재 주세요. ' : '') + (results.rows.every(r => r.same) ? '두 코어의 계산 결과는 모든 장면에서 같습니다.' : '⚠ 두 코어의 계산 결과가 다른 장면이 있습니다.');
  }
  function report() {
    if (!results) return '';
    return ['《마법사 샌드박스》 물리 충돌 전후 측정', `기기: ${results.ua}`, `CPU 코어 ${results.cores}, 화면 ${results.screen}`, `시각: ${results.when} · ${results.rounds}회 왕복${results.hidden ? ' · 화면이 가려진 적 있음(다시 재야 함)' : ''}`,
      `빌드 ${meta.id} · 전 ${meta.before.slice(0, 8)} · 후 ${meta.after.slice(0, 8)}`, '', '장면 | 전 ms 중앙/최악1% (평균) | 후 ms 중앙/최악1% (평균) | 평균의 비 | 결과',
      ...results.rows.map(r => `${r.name} | ${cell(r.before)} (${r.before.mean.toFixed(3)}) | ${cell(r.after)} (${r.after.mean.toFixed(3)}) | ${times(r)} | ${r.same ? '같음' : '다름'}, ${r.end}`), '', JSON.stringify(results)].join('\n');
  }
  const fail = (e) => { $('error').hidden = false; $('error').textContent = '오류: ' + (e && e.message || e); console.error(e); };
  addEventListener('error', (e) => fail(e.error || e.message)); addEventListener('unhandledrejection', (e) => fail(e.reason));
  (async () => {
    mods = await Promise.all(['lab-before', 'lab-after'].map(id => WebAssembly.compile(bytes(id))));
    $('measure').addEventListener('click', () => measure().catch(fail));
    $('copy').addEventListener('click', async () => {
      const t = report() || '아직 결과가 없습니다. "측정 시작"을 먼저 눌러 주세요.';
      try { await navigator.clipboard.writeText(t); $('copy').textContent = '복사했습니다'; }
      catch { $('text').hidden = false; $('text').value = t; $('text').select(); $('copy').textContent = document.execCommand('copy') ? '복사했습니다' : '아래 글을 직접 복사해 주세요'; }
      setTimeout(() => { $('copy').textContent = '결과 복사'; }, 2500);
    });
    $('build').textContent = `빌드 ${meta.id} · 전 ${meta.before.slice(0, 8)} · 후 ${meta.after.slice(0, 8)}`;
    $('status').textContent = '준비됐습니다.'; $('measure').disabled = false;
    globalThis.__lab = { SCENES, measure, report, results: () => results };
  })().catch(fail);
})();
