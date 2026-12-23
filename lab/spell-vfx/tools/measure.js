'use strict';
/* 효과의 값 재기: node lab/spell-vfx/tools/measure.js [phone]
   한 가지씩 가득 모아 쏘는 3.5초 동안과, 28가지를 1초에 약 7.6발씩 겹쳐 쏘는 5초 동안의 프로세서 시간·그리기 횟수·입자 수를 잰다. 브라우저 시계의 눈금이 0.1 ms라 평균을 함께 본다. 그래픽 칩의 시간은 재지 못한다 (여기에는 그래픽 칩이 없다) */
const { open } = require('./film.js'), phone = process.argv.includes('phone'), f = (x, n = 2) => x.toFixed(n);
(async () => {
  const { browser, page, errors } = await open(phone ? { w: 390, h: 844, phone: 1 } : { w: 1280, h: 720 });
  const r = await page.evaluate((phone) => {
    const L = LAB, P = SpellVfx.PROP_KEYS, F = SpellVfx.FORM_KEYS, q = (a, k) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * k))]; }, pack = (ms, dr, n, u) => ({ mid: ms.reduce((a, b) => a + b, 0) / ms.length, p95: q(ms, 0.95), max: Math.max(...ms), calls: Math.max(...dr), n: Math.max(...n), up: u });
    const run = (sec, each) => { const ms = [], dr = [], n = []; for (let i = 0; i < sec * 60; i++) { if (each) each(i); L.step(1 / 60); if (L.S.view === 'before') { ms.push(L.oldMs); dr.push(L.stage.before.children.filter(m => m.visible && (!m.geometry || !m.geometry.isInstancedBufferGeometry || m.geometry.instanceCount > 0)).length); n.push(0); } else { ms.push(L.fx.ms); dr.push(L.fx.layers.drawn); const c = L.fx.counts(); n.push(c.sprites + c.cubes); } } return pack(ms, dr, n); };
    const out = { atlas: 0, one: {}, storm: {}, old: null }; let t = performance.now(); SpellVfx.paintAtlas(128); out.atlas = performance.now() - t; const tier = phone ? 2 : 3; L.fx.setTier(tier);
    for (const p of P) for (const k of F) { L.S.prop = p; L.pickForm(k); L.fx.reset(); L.shots.clear(); L.press(); out.one[p + ' ' + k] = run(k === 'whirl' ? 6.5 : 3.5, i => { if (i === 72) L.release(); }); }
    L.pickForm('bolt'); L.S.storm = true; for (let i = 3; i >= 0; i--) { L.fx.reset(); L.shots.clear(); L.fx.setTier(i); out.storm[SpellVfx.TIERS[i].name] = run(5); } L.setView('before'); out.old = run(5); L.S.storm = false; L.setView('after');
    L.fx.reset(); L.shots.clear(); L.fx.setTier(tier); L.draw(); out.base = L.calls; L.pickForm('cleave'); out.cleave = run(3, i => { if (i === 40) L.press(); if (i === 112) L.release(); }); return out;
  }, phone);
  const all = Object.entries(r.one), most = (k) => all.reduce((a, b) => (b[1][k] > a[1][k] ? b : a)), row = (n, x) => console.log(`| ${n} | ${f(x.mid, 3)} | ${f(x.p95)} | ${f(x.max)} | ${x.calls} | ${x.n || '-'} |`);
  console.log(`${phone ? '폰 화면 390×844, 보통' : 'PC 화면 1280×720, 높음'} · 클라우드 컴퓨터의 값 (실제 폰이 아니다) · 그림 한 장 만들기 ${f(r.atlas, 0)} ms · 쉬는 화면 전체 그리기 ${r.base}번\n\n| 무엇 | 평균 ms | 느린 5% ms | 최대 ms | 그리기 | 입자 |\n|---|---|---|---|---|---|`);
  for (const k of ['bolt', 'blade', 'whirl', 'erupt']) { const L = all.filter(([n]) => n.endsWith(k)).map(x => x[1]), m = (g) => Math.max(...L.map(x => x[g])); row({ bolt: '탄', blade: '칼날', whirl: '회오리', erupt: '솟음' }[k] + ' (일곱 가운데 가장 큰 값)', { mid: m('mid'), p95: m('p95'), max: m('max'), calls: m('calls'), n: m('n') }); } row('가르기', r.cleave); for (const [k, x] of Object.entries(r.storm)) row('겹쳐 쏘기 · ' + k, x); row('겹쳐 쏘기 · 지금 게임의 효과', r.old); console.log(`\n입자가 가장 많은 것 ${most('n')[0]} ${most('n')[1].n}, 가장 오래 걸린 것 ${most('p95')[0]} ${f(most('p95')[1].p95)} ms`); if (errors.length) { console.log('오류', errors.slice(0, 3)); process.exitCode = 1; } await browser.close();
})();
