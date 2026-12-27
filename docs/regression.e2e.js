'use strict';
/* 플레이 회귀 테스트 (브라우저): 주문·가르기·R 복원의 결과를 저장된 기준값(docs/baseline/play-*)과 비교한다.
     node docs/regression.e2e.js                          전체 (시나리오를 브라우저 여러 개에 나눠 동시에)
     node docs/regression.e2e.js spells-a cleave          일부만: spells-a spells-b cleave mix
     node docs/regression.e2e.js --record /기준본/폴더     기준값 다시 저장
     node docs/regression.e2e.js --rerecord /폴더 '주문 3' '이유' spells-b
                                                          이름이 '주문 3'으로 시작하는 것만 다시 저장. 나머지가 하나라도 달라졌으면 아무것도 저장하지 않는다
   필요: playwright + chromium. 시계·난수·오디오를 고정하고 렌더를 건너뛰므로 결과가 매번 같다. 허용 오차 1e-6.
   비교하는 값(조각마다 30개): 화면 자세(위치·회전·배율·속도·상태·건드려짐) 13개 + 코어 블록 17개. 그 밖에 조각 수·덩어리 수·카운터·난수 위치. */
const http = require('node:http'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { chromium } = require('playwright'), { freeHtml, enterFree } = require('./invasion.bot.js');
const store = require('./baseline/store.js');
const argv = process.argv.slice(2), REC = /^--(re)?record$/.test(argv[0]) ? path.resolve(argv[1]) : null;
const ONLY = argv[0] === '--rerecord' ? { scenarios: argv[2], why: argv[3] } : null;
const ROOT = REC || path.join(__dirname, '..'), COLS = 30;
const PICK = argv.slice(ONLY ? 4 : REC ? 2 : 0);
if (ONLY && !(ONLY.scenarios && ONLY.why && PICK.length)) throw Error('--rerecord 폴더 이름 이유 묶음');

const serve = (dir) => new Promise(res => {
  const s = http.createServer((q, r) => {
    const f = path.join(dir, q.url.split('?')[0].replace(/\/$/, '/index.html'));
    if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    if (f.endsWith('.html')) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(freeHtml(f)); }
    r.writeHead(200, { 'content-type': 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  s.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/index.html`, close: () => s.close() }));
});

async function open(browser, url) {
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.logs = [];
  p.on('pageerror', e => p.logs.push('pageerror: ' + e.message));
  p.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) p.logs.push(m.text()); });
  await p.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined;
    for (const at of ['surima-modes:', 'wizard-sandbox:']) localStorage.setItem(at + 'gfx:v1', JSON.stringify({ v: 1, preset: 'low' })); // 모드 프리뷰와 옛 기준본
    document.addEventListener('mousemove', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.setInterval = () => 0; // HUD·깃발 타이머(실시간)는 쓰지 않는다
    let vt = 1000, q = [], s = 7;
    performance.now = () => vt;
    window.requestAnimationFrame = f => { q.push(f); return q.length; };
    Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__seed = (x) => { s = x; }; window.__rng = () => s;
    window.__frame = () => { vt += 1000 / 60; const c = q; q = []; lastRenderTs = 1e15; c.forEach(f => f(vt)); };
  });
  await p.goto(url);
  await p.waitForFunction(() => typeof physReady !== 'undefined' && physReady, null, { polling: 50 });
  await enterFree(p); await p.waitForFunction(() => locked, null, { polling: 50 });
  await p.evaluate(([hashSrc, COLS]) => {
    const hashStep = new Function('return ' + hashSrc)(), ST = { static: 0, active: 1, sleep: 2, resetting: 3 };
    const grab = () => {
      const n = pieces.length, a = new Float64Array(n * COLS);
      for (let i = 0; i < n; i++) {
        const p = pieces[i], m = p.mesh, o = i * COLS;
        a.set([m.position.x, m.position.y, m.position.z, m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w, m.scale.x, p.vel.x, p.vel.y, p.vel.z, ST[p.state], p.disturbed ? 1 : 0], o);
        for (let f = 0; f < 17; f++) a[o + 13 + f] = physEngine.blockGet(i, f);
      }
      for (let i = 0; i < a.length; i++) a[i] += 0; // -0 → 0
      return a;
    };
    let R = null, t = 0;
    const b64 = (a) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const mark = (label, data, keep) => R.points.push({ at: label, hash: R.h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join(''),
      info: { pieces: pieces.length, blocks: physEngine.blockCount(), chunks: chunks.length, count: debrisCountEl.textContent, rng: __rng() }, data: keep ? b64(data) : undefined });
    window.__T = {
      begin(name) { R = { name, points: [], h: [1, 2] }; t = 0; },
      // n틱을 돌며 매 틱의 상태를 해시에 이어 붙인다. 10틱마다 해시만, label이 있으면 마지막에 전체 값을 남긴다
      run(n, label) { let a = null; for (let i = 0; i < n; i++) { __frame(); t++; a = grab(); hashStep(R.h, a); if (t % 10 === 0 && (i < n - 1 || !label)) mark(t, a, false); } if (label) mark(t + ' ' + label, a, true); },
      end() { const r = { name: R.name, points: R.points }; R = null; return r; },
      settle() { __seed(99); for (let i = 0; i < 120; i++) __frame(); __seed(99); }, // 묻힌 바위가 자리 잡은 뒤부터 잰다
      look(x, z, tx, ty, tz) { player.pos.set(x, 1.7, z); player.vel.set(0, 0, 0); player.yaw = Math.atan2(x - tx, z - tz); player.pitch = Math.atan2(ty - 1.7, Math.hypot(tx - x, tz - z)); this.run(1); },
      cast(k, hold) { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); selectSpell(k - 1); this.run(5); charging = true; charge = 0; this.run(hold); scene.updateMatrixWorld(true); charging = false; castSpell(curSpell, Math.max(0.12, charge)); charge = 0; },
      cut(ax, ay, bx, by) { const W = innerWidth, H = innerHeight; selectSpell(7); if (!cleaveBegin(ax * W, ay * H, 'm')) throw Error('선을 긋지 못함'); cleaveMove(bx * W, by * H); this.run(2); cleaveEnd(); this.run(1, '절단'); if (!cleaveStats.split) throw Error('아무것도 잘리지 않음'); },
      reset() { __seed(5); resetWorld(); this.run(40, 'R 도중'); this.run(200, 'R 뒤'); },
    };
  }, [store.hashStep.toString(), COLS]);
  return p;
}

// 물보라는 벽을 겨눈다: HOUSE의 조준선은 창문을 지나가 아무 조각도 맞지 않는다
const HOUSE = [-10, -2, -10, 2.4, -11], WALL = [-10, -2, -10, 1.2, -10], FLOOR = [-10, -2, -10, 0, -12.5], TOWER = [6, 2, 12, 5.6, -18];
const spell = (k, hold) => ({ name: `주문 ${k} 차지 ${hold}틱`, run: ([k, hold, L]) => { const T = __T; T.look(...L); T.cast(k, hold); T.run(20, '착탄'); T.run(60, '붕괴'); T.run(k < 6 ? 120 : 220, '뒤'); T.reset(); }, arg: [k, hold, k === 2 ? WALL : k < 6 ? HOUSE : FLOOR] });
const cut = (name, look, s) => ({ name: '가르기 ' + name, run: ([L, s]) => { const T = __T; T.look(...L); T.cut(...s); T.run(45, '분리'); T.run(65, '낙하'); T.run(240, '정지'); T.reset(); }, arg: [look, s] });
const GROUPS = {
  'spells-a': [spell(1, 6), spell(1, 80), spell(2, 6), spell(2, 80), spell(4, 6), spell(4, 80), spell(5, 6), spell(5, 80)],
  'spells-b': [spell(3, 6), spell(3, 80), spell(6, 6), spell(6, 80), spell(7, 6), spell(7, 80)],
  cleave: [
    cut('수평(탑 상단)', TOWER, [0.67, 0.5, 0.33, 0.5]),
    cut('대각선(탑)', [4, 0, 12, 4.4, -18], [0.34, 0.74, 0.66, 0.26]),
    cut('수직(집 좌우)', [-10, 2, -10, 3, -14], [0.5, 0.13, 0.506, 0.9]),
  ],
  mix: [
    { name: '나는 덩어리를 다시 자르기', run: (L) => { const T = __T; T.look(...L); T.cut(0.67, 0.5, 0.33, 0.5); T.run(50); if (chunks.length !== 1) throw Error('덩어리 ' + chunks.length); T.cut(0.44, 0.1, 0.45, 0.8); T.run(200, '두 번째 뒤'); T.cut(0.2, 0.55, 0.8, 0.62); T.run(120, '세 번째 뒤'); T.reset(); }, arg: TOWER },
    { name: '나는 덩어리에 증기 폭발, 잔해에 용암', run: (L) => { const T = __T; T.look(...L); T.cut(0.67, 0.5, 0.33, 0.5); const rode = chunks[0].list; T.run(45); T.cast(5, 6); if (chunks.length !== 1) throw Error('시전 전에 이미 풀림'); T.run(40, '맞은 뒤'); if (chunks.length) throw Error('덩어리가 풀리지 않음'); T.run(160); T.look(6, -4, 12, 0, -16); T.cast(7, 40); T.run(260, '용암 뒤'); if (!rode.some(p => p.mesh.scale.x < 0.6)) throw Error('덩어리에서 풀려난 조각 중 녹은 것이 없음'); T.reset(); }, arg: TOWER },
    { name: '벌어지는 집에 불폭풍', run: (L) => { const T = __T; T.look(...L); T.cut(0.5, 0.13, 0.506, 0.9); T.run(4); player.pitch = -0.1; T.cast(6, 20); T.run(290, '뒤'); T.reset(); }, arg: [-10, 2, -10, 3, -14] },
    { name: '부서진 집을 가르기', run: (L) => { const T = __T; T.look(...L); T.cast(4, 80); T.run(70); T.cut(0.1, 0.55, 0.9, 0.5); T.run(200, '뒤'); T.reset(); }, arg: HOUSE },
  ],
};

// 시나리오마다 새 페이지에서 시작한다: 시계의 누적 오차와 프레임 번호가 이어지지 않아, 어떤 순서로 나눠 돌려도 결과가 같다
async function worker(url, queue, done) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (let job; (job = queue.shift());) {
      const s = GROUPS[job.group][job.i], p = await open(browser, url), t = Date.now();
      const r = await p.evaluate(([name, src, arg]) => { __T.settle(); __T.begin(name); (new Function('return ' + src)())(arg); return __T.end(); }, [s.name, s.run.toString(), s.arg]);
      for (const q of r.points) if (q.data) { const b = Buffer.from(q.data, 'base64'); q.data = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
      if (p.logs.length) throw Error(`[${job.group}] ${s.name} 콘솔 오류: ` + p.logs.join(' | '));
      if (process.env.TIMING) console.log(job.group, s.name, Date.now() - t);
      done[job.group][job.i] = { ...r, cols: COLS };
      await p.context().close();
    }
    return browser.version();
  } finally { await browser.close(); }
}

(async () => {
  const names = PICK.length ? PICK : Object.keys(GROUPS), srv = await serve(ROOT), t0 = Date.now();
  const queue = names.flatMap(group => GROUPS[group].map((s, i) => ({ group, i }))).reverse(), done = Object.fromEntries(names.map(n => [n, []]));
  let bad = 0;
  const runs = await Promise.allSettled(Array.from({ length: Math.min(queue.length, os.cpus().length) }, () => worker(srv.url, queue, done)));
  for (const r of runs) if (r.status === 'rejected') { bad++; console.error('FAIL ' + (r.reason.stack || r.reason)); }
  const version = runs.map(r => r.value).find(Boolean), saves = [];
  for (const name of names) {
    if (REC) {
      if (bad) break;
      const wasm = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'house.wasm'))).digest('hex');
      if (!ONLY) { saves.push([name, { commit: 'babf76377a51bf37ed611fc244f62ec7692cc06e', wasm, chromium: version, tolerance: store.TOL }, done[name]]); continue; }
      const old = store.load('play-' + name);
      saves.push([name, { ...old.meta, changed: [...(old.meta.changed || []), { ...ONLY, wasm, chromium: version }] }, old.scenarios.map((b, i) => {
        if (b.name.startsWith(ONLY.scenarios)) { console.log(`  새로 저장할 것 ${b.name}`); return done[name][i]; }
        const r = store.compare(b, done[name][i]);
        console.log(`  그대로 둘 것 ${b.name}: 최대 차이 ${r.worst}, 해시 ${r.same}/${r.total}`);
        if (r.fails.length || r.same !== r.total) { bad++; console.error('  FAIL 다시 저장하려는 것이 아닌데 달라짐'); }
        return b;
      })]);
      continue;
    }
    const base = store.load('play-' + name);
    console.log(`[${name}] 기준 Chromium ${base.meta.chromium}, 지금 ${version}`);
    if (base.scenarios.length !== GROUPS[name].length) { bad++; console.error('  FAIL 시나리오 수가 기준값과 다름'); }
    base.scenarios.forEach((b, i) => {
      if (!done[name][i]) { bad++; console.error(`  FAIL ${b.name}: 끝까지 돌지 못함`); return; }
      const r = store.compare(b, done[name][i]); bad += r.fails.length;
      console.log([`  ${r.fails.length ? 'FAIL' : '일치'} ${b.name}: 값 ${r.values}개, 최대 차이 ${r.worst}, 매 틱 누적 해시 ${r.same}/${r.total}`, ...r.fails.slice(0, 5).map(f => '    ' + f)].join('\n'));
    });
  }
  srv.close();
  if (REC && bad) console.error('저장하지 않음');
  else for (const [name, ...a] of saves) console.log(`[${name}] 저장`, store.save('play-' + name, ...a));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`);
  if (!REC) console.log(bad ? `FAILED: ${bad}건이 기준값과 다름` : `모든 시나리오가 기준값과 일치 (허용 오차 ${store.TOL})`);
  process.exit(bad ? 1 : 0);
})();
