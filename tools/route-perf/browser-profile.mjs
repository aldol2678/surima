// Count distance tests outside the browser timer. Check each actual cost digest
// against this forest fixture before attaching its count to the browser record.
import { load, hash } from './fixture.mjs';
import { instrument, reset } from './profile.mjs';
reset();
const { F, R, ground, A } = await load('forest', instrument);
const rows = {};
for (const [mode, pass, forest] of [['first', false, false], ['unlock', false, true],
  ['relock', false, false], ['pass', true, false]]) {
  F.unlock(pass);
  F.world.forestOpen = forest;
  const counter = reset();
  const g = F.routeState
    ? R.survey({ ...F, AREA: A }, { version: F.routeState().terrain,
      lockedAt: (x, z) => !forest && x < -70 && z >= 221 && z <= 292 })
    : R.survey(ground);
  rows[mode] = { digest: hash(g.cost), segments_checked: counter.segments_checked, edge_calls: counter.edge_calls };
}
rows.retarget = { segments_checked: 0, edge_calls: 0 };
console.log(JSON.stringify(rows));
