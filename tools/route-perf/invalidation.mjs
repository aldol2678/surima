// Exercise the actual minimap cache in a disposable field, without map.redraw().
import assert from 'node:assert/strict';
import B from '../../docs/invasion.bot.js';

const server = await B.serve({ fieldOnly: true });
const browser = await B.launch(process.env.ROUTE_CHROMIUM);
try {
  const p = await B.open(browser, server.url, { fieldOnly: true, vp: { width: 1280, height: 720 } });
  const result = await p.evaluate(() => {
    canvas.requestPointerLock = () => {};
    __seed(11); enterField(); locked = playing = started = true;
    document.body.classList.add('playing');
    startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden');
    JourneyRules.skip(Journey.save()); __T.frames(5);
    const F = FieldRules, R = RouteRules, map = FieldView.map, survey = R.survey;
    const target = { id: 'ring', ...F.MARKS.ring };
    const snapshots = [];
    let builds = 0, actual;
    R.survey = (...args) => { builds++; return actual = survey(...args); };
    function check(label) {
      if (!map.go(target)) throw Error('go failed ' + label);
      const fresh = survey({ ...F, AREA: MinimapRules.WORLD,
        edge: (x, z) => x < -70 && z >= 221 && z <= 292 ? 99 : F.edge(x, z) });
      const diff = fresh.cost.findIndex((v, k) => actual.cost[k] !== v);
      if (diff !== -1) throw Error(label + ' stale cell ' + diff);
      const flow = R.toward(fresh, target.x, target.z);
      const path = R.path(flow, player.pos.x, player.pos.z);
      if (path?.length !== map.goal.far) throw Error('stale path ' + label);
      snapshots.push({ label, builds, open: fresh.cost.filter(Boolean).length, metres: path.length });
    }
    check('start');
    for (let i = 0; i < 100; i++) if (!map.go(target)) throw Error('retarget ' + i);
    check('retarget');
    const tree = F.solids().list[0], radius = tree[2];
    tree[2] = radius + 1;
    check('larger obstacle');
    tree[2] = radius;
    check('restore obstacle');
    const x = F.PATHS[0][2][0];
    F.PATHS[0][2][0] = x + 6;
    check('edit road');
    F.PATHS[0][2][0] = x;
    check('restore road');
    F.MEADOW[0][2] -= 1;
    check('edit terrain');
    F.MEADOW[0][2] += 1;
    check('restore terrain');
    F.unlock(true); check('pass open');
    F.unlock(false); check('pass closed');
    return snapshots;
  });
  assert.deepEqual(result.map(r => r.builds), [1, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(result[2].open < result[0].open);
  assert.ok(result[6].open < result[0].open);
  assert.ok(result[8].open > result[0].open);
  for (const i of [1, 3, 5, 7, 9]) assert.equal(result[i].metres, result[0].metres);
  assert.deepEqual(p.logs, []);
  console.log(JSON.stringify({ browser: browser.version(), result }, null, 2));
} finally { await browser.close(); server.close(); }
