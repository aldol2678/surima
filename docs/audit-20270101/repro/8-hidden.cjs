'use strict';
/* 창을 숨겼을 때: 소리, 일시정지, 돌아온 첫 프레임 (진짜 시계, 진짜 AudioContext)
   NODE_PATH="$(npm root -g)" node docs/audit-20270101/repro/8-hidden.cjs [rain|gale|cold|drought]
   헤드리스 크로미움은 탭을 바꿔도 document.hidden이 바뀌지 않는다. 그래서 값을 바꾸고 visibilitychange를 보내며, rAF를 멈춰 숨긴 창을 흉내 낸다 */
const H = require('../harness.cjs');
H.run(async ({ browser, url, log }) => {
  const W = (await import('../../../src/weather-rules.ts')).default; const rainy = process.argv[2] && Array.from({ length: 20 }, (_, d) => d).find(d => W.today('dusk', d) === process.argv[2]);
  for (const touch of [false, true]) {
    const ctx = await browser.newContext({ viewport: touch ? { width: 740, height: 360 } : { width: 640, height: 360 }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(), logs = []; p.on('pageerror', e => logs.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem('wizard-sandbox:gfx:v1', '{"v":1,"preset":"low"}'); const A = window.AudioContext, conn = AudioNode.prototype.connect; window.__ac = [];
      window.AudioContext = class extends A { constructor(...a) { super(...a); __ac.push(this); this.__an = this.createAnalyser(); this.__an.fftSize = 8192; conn.call(this.__an, this.destination); } };
      AudioNode.prototype.connect = function (d, ...r) { return d === this.context.destination && this !== this.context.__an && this.context.__an ? conn.call(this, this.context.__an, ...r) : conn.call(this, d, ...r); };
      const raf = window.requestAnimationFrame.bind(window); let held = []; window.requestAnimationFrame = f => window.__hide ? (held.push(f), 0) : raf(f);
      window.__setHidden = on => { window.__hide = on; Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); if (!on) for (const f of held.splice(0)) raf(f); };
      window.__loud = async (sec = 1.5) => { const a = __ac[0]; if (!a) return '소리 없음'; const d = new Float32Array(8192); let s = 0, n = 0, t0 = Date.now(); while (Date.now() - t0 < sec * 1000) { a.__an.getFloatTimeDomainData(d); for (const v of d) s += v * v; n += d.length; await new Promise(r => setTimeout(r, 150)); } return a.state + ' ' + (10 * Math.log10(s / n + 1e-12)).toFixed(1) + ' dB'; };
    });
    await p.route('**/music/*', r => r.fulfill({ path: require('node:path').join(__dirname, '../../../music', r.request().url().split('/').pop()), contentType: 'audio/ogg' })); if (rainy !== undefined) await p.addInitScript(d => localStorage.setItem('wizard-sandbox:weather:v1', JSON.stringify({ v: 1, day: d })), rainy); await p.goto(url); await H.ready(p); await p.evaluate(() => { JourneyRules.skip(Journey.save()); Journey.keep(); }); await H.play(p, touch); await H.sleep(2500);
    const st = () => p.evaluate(() => ({ playing, paused: !pauseOverlay.classList.contains('hidden'), hp: FieldView.field.hp, time: +FieldView.field.time.toFixed(2), at: [+player.pos.x.toFixed(1), +player.pos.z.toFixed(1)], music: Music.playing ? Music.playing() : '', w: FieldView.air.now }));
    log('== ' + (touch ? '폰' : 'PC')); log('마을, 보일 때  ', await p.evaluate(() => __loud()), JSON.stringify(await st()));
    // 들판에서 첫 무리 옆. 적이 알아채고 싸움이 시작되게 둔다
    await p.evaluate(() => { const F = FieldRules, q = FieldView.field.packs.find(q => q.foes?.some(f => !f.dead) && !q.boss); window.__q = q; player.pos.set(q.x, F.landBase(q.x, q.z + 7) + F.BODY.eye, q.z + 7); player.yaw = 0; }); await H.sleep(2500);
    log('싸움, 보일 때  ', await p.evaluate(() => __loud()), JSON.stringify(await st()));
    await p.evaluate(() => __setHidden(true)); await H.sleep(1500); const a = await st(); log('숨긴 지 1.5초 ', await p.evaluate(() => __loud()), JSON.stringify(a)); await H.sleep(8000); log('숨긴 지 11초  ', await p.evaluate(() => __loud()));
    await p.evaluate(() => __setHidden(false)); await H.sleep(200); const b = await st(); log('돌아온 0.2초 뒤', JSON.stringify(b)); await H.sleep(2500); log('돌아온 2.7초 뒤', await p.evaluate(() => __loud()), JSON.stringify(await st()));
    // 일시정지한 뒤 숨기기
    await p.evaluate(() => { playing = false; document.body.classList.remove('playing'); pauseOverlay.classList.remove('hidden'); }); await H.sleep(1500); log('일시정지, 보일 때', await p.evaluate(() => __loud())); await p.evaluate(() => __setHidden(true)); await H.sleep(1500); log('일시정지, 숨김 ', await p.evaluate(() => __loud())); await p.evaluate(() => __setHidden(false));
    log('오류', logs.join(' | ').slice(0, 300) || '없음'); await ctx.close();
  }
});
