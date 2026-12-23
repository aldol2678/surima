'use strict';
/* 연속 화면 찍기: 지형 봇이 한 판을 하는 동안 시점은 겨눈 곳을 따라가고, 정한 때마다 한 장씩 찍는다
     node lab/rain-collapse/tools/film.js <폴더> [--seed 5] [--from 0] [--to 12] [--every 0.5] [--size 412x915] [--bot terrain|direct|mix] [--dpr 1] [--around land|fall|clash [--nth 1]]
   --around: 그 사건이 일어난 때를 0으로 두고 from~to를 잡는다. Playwright가 있어야 한다 (게임에는 필요 없다) */
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; }, dir = path.resolve(A[0]), LAB = path.join(__dirname, '..');
(async () => {
  const [w, h] = opt('size', '412x915').split('x').map(Number), touch = w < 1000, from = +opt('from', 0), to = +opt('to', 12), every = +opt('every', 0.5), seed = +opt('seed', 5), around = opt('around', ''), nth = +opt('nth', 1), kind = opt('bot', 'terrain'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +opt('dpr', 1), hasTouch: touch, isMobile: touch }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message));
  await p.goto('file://' + path.join(LAB, 'rain-collapse-lab.html')); await p.waitForSelector('#go:not([disabled])'); await p.evaluate(fs.readFileSync(path.join(LAB, 'src/bots.js'), 'utf8'));
  let zero = 0; // 사건이 난 때를 먼저 찾는다. 같은 씨앗은 같은 판이다
  if (around) zero = await p.evaluate(([seed, kind, around, nth]) => { __lab.manual(true); __lab.begin(seed); const s = __lab.sim, bot = RainBots.make(kind, s, seed); let n = 0; while (s.phase === 'play') { bot(); s.step(); for (const e of s.events) if (e.type === around && (around !== 'land' || e.hits > 0) && ++n === nth) return s.t; s.events.length = 0; } return -1; }, [seed, kind, around, nth]); if (zero < 0) throw Error('그 사건이 없는 판이다');
  await p.evaluate(([seed, kind]) => {
    __lab.manual(true); __lab.begin(seed); const L = __lab, s = L.sim, bot = RainBots.make(kind, s, seed), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    L.pilot(() => { bot(); const c = L.view.cam, h = s.hero, a = h.cast ? h.cast.aim : s.aim, foes = s.foes.filter(f => !f.dead), m = h.cast || foes.length === 0 ? a : { x: foes.reduce((n, f) => n + f.x, 0) / foes.length, z: foes.reduce((n, f) => n + f.z, 0) / foes.length }, d = Math.hypot(m.x - h.x, m.z - h.z); L.ui.spell = h.cast ? h.cast.spell : null; if (d < 1) return; c.yaw += turn(Math.atan2(m.x - h.x, h.z - m.z) - c.yaw) * 0.05; c.pitch += (Math.min(0.5, Math.max(0.18, Math.atan2(4.6, d + 6))) - c.pitch) * 0.05; });
  }, [seed, kind]);
  let k = 0; for (let t = from; t <= to + 1e-6; t += every) {
    const at = await p.evaluate((T) => { const L = __lab; L.view.blind = true; while (L.sim.t < T - 1 / 60 - 1e-6 && L.mode === 'play') L.frame(1 / 60); L.view.blind = false; L.frame(1 / 60); return [L.sim.t, L.mode]; }, zero + t); const f = path.join(dir, String(k++).padStart(3, '0') + '.png'); await p.screenshot({ path: f }); if (at[1] !== 'play') break;
  }
  console.log(`${k}장, 0초 = ${zero.toFixed(2)}초`, bad.length ? bad : '오류 없음'); await b.close();
})();
