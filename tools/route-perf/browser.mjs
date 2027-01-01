// node tools/route-perf/browser.mjs ../baseline out ui|bench
// Playwright + Chromium. Use the field build, never the modes preview.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const [base, out, task] = process.argv.slice(2);
assert.ok(base && out && ['ui', 'bench'].includes(task));
const roots = { A: resolve(base), B: process.cwd() };
const views = [[1280, 720], [390, 844], [844, 390]];
const file = resolve(out, 'browser-' + task + '.jsonl');
mkdirSync(out, { recursive: true });
writeFileSync(file, '', { flag: 'wx' });
const require = createRequire(import.meta.url);

async function enter(p) {
  await p.evaluate(() => {
    canvas.requestPointerLock = () => {};
    __seed(11);
    enterField();
    window.resume = () => {
      wantPlay = false;
      locked = !IS_TOUCH;
      playing = started = true;
      document.body.classList.add('playing');
      startOverlay.classList.add('hidden');
      pauseOverlay.classList.add('hidden');
    };
    resume();
    JourneyRules.skip(Journey.save());
    __T.frames(5);
    if (!FieldRules.forestEnabled || FieldRules.world.forestOpen || FieldRules.world.open)
      throw Error('expected a new forest field, both locks closed');
    window.setJournal = solved => {
      Evidence.book.save.solved = solved;
      __T.frames(5);
      if (FieldRules.world.forestOpen !== solved) throw Error('journal state mismatch');
    };
  });
}

async function exercise(p, touch, prefix) {
  const points = [];
  const press = async selector => {
    const xy = await p.evaluate(sel => {
      const el = document.querySelector(sel);
      if (!el) throw Error('missing control ' + sel);
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) throw Error('hidden ' + sel);
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, selector);
    await tap(xy);
  };
  const tap = ([x, y]) => touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
  const show = async () => {
    if (touch) await press('#field-map');
    else await p.keyboard.press('KeyM');
    assert.ok(await p.evaluate(() => FieldView.map.open));
  };
  const close = async () => {
    await press('#zm-x');
    await p.evaluate(() => resume()); // like map.e2e, pointer lock is stubbed
  };
  const save = async label => {
    const state = await p.evaluate(() => ({
      goal: FieldView.map.goal, forest: FieldRules.world.forestOpen, open: FieldView.map.open,
      note: document.querySelector('#zm-info').textContent
    }));
    const image = prefix + '-' + label + '.png';
    points.push({ label, ...state, image });
    await p.screenshot({ path: resolve(out, image) });
    return state;
  };
  await p.evaluate(async () => { __draw(); await document.fonts.ready; });
  await show();
  await save('map');
  await close();
  await p.evaluate(() => {
    const q = Journey.data.quests.find(q => q.id === 'q.hunt.fox');
    JourneyRules.accept(Journey.save(), q);
    Journey.show('quest');
  });
  await press('[data-do="way"][data-val="q.hunt.fox"]');
  await p.evaluate(() => { if (Journey.open) throw Error('quest still open'); resume(); __T.frames(3); });
  await show();
  const before = await save('quest');
  assert.equal(before.goal?.name, '덤불여우 무리');
  await press('[data-map="merchant"]');
  assert.equal((await save('merchant')).goal?.id, 'merchant');
  await press('[data-map="pull"]');
  assert.deepEqual((await save('restored')).goal, before.goal);

  const forest = () => p.evaluate(() => {
    const M = MinimapRules, A = M.AREA, S = M.sheet(innerWidth, innerHeight, HUD.safe(), A);
    const q = M.place({ x: (A.x0 + A.x1) / 2, z: (A.z0 + A.z1) / 2 }, S.face, -96, 247, 1);
    return [S.map.x + S.map.w / 2 + q.right * S.scale, S.map.y + S.map.h / 2 - q.up * S.scale];
  }).then(tap);
  await forest();
  const held = await save('locked');
  assert.deepEqual(held.goal, before.goal);
  assert.match(held.note, /연구일지/);
  await close();
  await p.evaluate(() => setJournal(true));
  await show();
  await forest();
  assert.equal((await save('unlocked')).goal?.id, 'forest');
  await close();
  await p.evaluate(() => setJournal(false));
  await show();
  await forest();
  const closed = await save('relocked');
  assert.equal(closed.goal, null);
  assert.match(closed.note, /연구일지/);
  assert.deepEqual(p.logs, []);
  assert.equal(await p.evaluate(() => document.querySelector('#error-box').textContent), '');
  return points;
}

// The bot freezes the game clock. Always time with the native browser clock.
const benchmark = p => p.evaluate(async () => {
  const R = RouteRules, F = FieldRules, m = FieldView.map;
  const now = () => Performance.prototype.now.call(performance);
  let timings = {};
  for (const key of ['survey', 'toward', 'path']) {
    const fn = R[key];
    R[key] = (...args) => {
      const start = now(), result = fn(...args);
      timings[key + '_ms'] = now() - start;
      if (key === 'survey') {
        timings.cells = result.cost.length;
        timings.grid = result.cost;
      }
      return result;
    };
  }
  const results = [];
  function go(mode, name = 'ring') {
    const goal = { id: name, ...F.MARKS[name] }, heap = performance.memory.usedJSHeapSize;
    timings = { survey_ms: 0, cells: 106 * 345 };
    const start = now(), ok = m.go(goal), go_ms = now() - start;
    const heap_delta = performance.memory.usedJSHeapSize - heap;
    const locks = [F.world.open, F.world.forestOpen].map(Number).join('');
    results.push({ mode, locks, ...timings, go_ms, heap_delta, goal: m.goal,
      result: ok && m.goal?.id === name ? 'PASS' : 'FAIL' });
  }
  go('first');
  for (let i = 0; i < 3; i++) m.go({ id: 'tree', ...F.MARKS.tree });
  go('retarget');
  setJournal(true);
  go('unlock', 'forest');
  setJournal(false);
  go('relock');
  F.unlock(true);
  go('pass');
  for (const r of results) if (r.grid) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', r.grid));
    r.digest = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    delete r.grid;
  }
  return results;
});

let failures = 0;
const expected = {}, counts = {};
for (let i = 1; i <= (task === 'ui' ? 1 : 20); i++) {
  const order = i % 2 ? 'AB' : 'BA';
  for (const side of order) {
    const cwd = roots[side], B = require(resolve(cwd, 'docs/invasion.bot.js'));
    if (task === 'bench') counts[side] ??= JSON.parse(execFileSync(process.execPath,
      ['--no-warnings', resolve(import.meta.dirname, 'browser-profile.mjs')], { cwd, encoding: 'utf8' }));
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
    const s = await B.serve({ fieldOnly: true });
    const browser = await B.launch(process.env.ROUTE_CHROMIUM);
    try {
      for (const [width, height] of task === 'ui' ? views : views.slice(0, 1)) {
        const touch = width !== 1280, prefix = side + '-' + width;
        const meta = { side, revision, environment: process.platform + ' Chromium ' + browser.version(),
          kind: 'browser', size: 1, width, height, touch, iteration: i, order, seed: 11 };
        let p, rows;
        try {
          p = await B.open(browser, s.url, { fieldOnly: true, vp: { width, height }, touch });
          await enter(p);
          rows = task === 'ui' ? [{ mode: 'ui', points: await exercise(p, touch, prefix), result: 'PASS' }]
            : await benchmark(p);
          assert.deepEqual(p.logs, []);
          for (const r of rows) {
            const key = width + '-' + r.mode;
            const value = r.points?.map(({ image, ...state }) => state) ?? r.goal;
            expected[key] ??= value;
            assert.deepEqual(value, expected[key]);
            if (task === 'bench') {
              const c = counts[side][r.mode];
              assert.equal(r.digest, c.digest);
              r.segments_checked = c.segments_checked;
              r.edge_calls = c.edge_calls;
              assert.equal(r.cells, 36570);
              assert.equal(r.survey_ms === 0, r.mode === 'retarget');
            }
          }
        } catch (e) {
          console.error(prefix, e);
          rows = [{ result: 'FAIL', mode: task, error: e.message.slice(0, 200) }];
          if (p && task === 'ui') await p.screenshot({ path: resolve(out, prefix + '-failed.png') });
        } finally { await p?.context().close(); }
        for (const row of rows) {
          if (row.result !== 'PASS') failures++;
          appendFileSync(file, JSON.stringify({ ...meta, ...row }) + '\n');
        }
        console.log(i, prefix, 'failures', failures);
      }
    } finally { await browser.close(); s.close(); }
  }
}
process.exitCode = failures ? 2 : 0;
