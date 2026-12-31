// Instrument a separate, in-memory copy of survey only. Timers here include
// probe overhead. Never subtract them from the clean wall-clock observations.
import { change } from './fixture.mjs';
export function instrument(source) {
  const counters = `
    const P = globalThis.probe;
    let tick;
    function start() { tick = performance.now(); }
    function end(k) { P[k] += performance.now() - tick; }
    function edge(G, x, z) {
      start(); const d = G.edge(x, z); end('edge_ms'); P.edge_calls++; return d;
    }
    function solids(G) {
      start(); const s = G.solids(); end('solids_ms'); return s;
    }\n`;
  let s = change(source, 'S = G.solids()', 'S = solids(G)');
  s = change(s, 'd = G.edge(x, z)', 'd = edge(G, x, z)');
  s = change(s, '=> { const dx = b[0]', '=> { P.segments_checked++; const dx = b[0]');
  s = change(s, 'let near = 9;', 'start(); P.near_calls++; let near = 9;');
  s = change(s, 'if (near < BODY) continue;', "end('near_ms'); if (near < BODY) continue;");
  if (s.includes('function roadMask')) {
    s = change(s, 'const key = JSON.stringify', 'start(); const key = JSON.stringify');
    s = change(s, 'const road = last.roads;', "const road = last.roads; end('road_ms');");
    s = change(s, 'const dx = x - c[0]', 'P.obstacles_checked++; const dx = x - c[0]');
  } else {
    s = change(s, 'near = Math.min(near, Math.hypot(x - c[0], z - c[1]) - c[2]);',
      '{ P.obstacles_checked++; near = Math.min(near, Math.hypot(x - c[0], z - c[1]) - c[2]); }');
    s = change(s, 'let road = 99;', 'start(); let road = 99;');
    s = change(s, 'cost[j * w + i] =', "end('road_ms'); cost[j * w + i] =");
  }
  const write = s.match(/cost\[(?:j \* w \+ i|n)\] = \(road[^;]+;/)[0];
  return counters + change(s, write, "start(); " + write + " end('write_ms'); P.writes++;");
}
export function reset() {
  const p = globalThis.probe ??= {};
  for (const k of ['solids_ms', 'edge_ms', 'road_ms', 'near_ms', 'write_ms', 'edge_calls',
    'near_calls', 'segments_checked', 'obstacles_checked', 'writes']) p[k] = 0;
  return p;
}
