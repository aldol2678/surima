'use strict';
/* 측정·시험 장면. Node와 측정 페이지가 같은 코드를 쓴다. 바깥 상태가 없고 난수는 시드로 정해진다.
   배치는 게임이 실제로 쓰는 441조각(집·석탑·나무·울타리)이고, 더 많은 조각은 같은 마을을 옆에 이어 붙여 만든다. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Scenes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const lcg = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const APART = 60; // 마을 사이 간격(m). 마을 하나는 약 45 m다

  /** 기록에서 처음 배치를 꺼낸다: 조각마다 setPiece의 숫자 27개와 받침 목록 */
  function village(trace) {
    const set = [], sup = [];
    for (const c of trace.settle) { if (c[0] === 'setPiece') set[c[1]] = c[2]; if (c[0] === 'setSupports') c[1].forEach((l, i) => { sup[i] = l; }); }
    return { set, sup: set.map((_, i) => sup[i] || []) };
  }
  /** n조각을 놓고, 그중 `share`만큼을 한쪽 끝에서부터 걷어찬다 */
  function town(core, v, n, share, seed = 1) {
    core.init(); core.clearPieces();
    const m = v.set.length, xs = [], sup = [];
    for (let i = 0; i < n; i++) {
      const k = i % m, copy = Math.floor(i / m), dx = (copy % 2) * APART, dz = (copy >> 1) * APART, a = v.set[k].slice();
      a[0] += dx; a[2] += dz; a[14] += dx; a[16] += dz;
      core.setPiece(i, a); xs.push(a[14]);
      sup.push(v.sup[k].map(j => j < 0 ? j : j + copy * m).filter(j => j < n));
    }
    core.setSupports(sup);
    const rnd = lcg(seed), order = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b] || a - b);
    for (const i of order.slice(0, Math.round(n * share))) { core.disturb(i); core.impulse(i, (rnd() - 0.5) * 8, 2 + rnd() * 5, (rnd() - 0.5) * 8); }
  }
  /** n조각을 폭 `wide` m 안에 욱여넣는다. 서로 겹친 채로 시작해 크게 밀어낸다 (일부러 만든 최악의 장면) */
  function pile(core, v, n, wide) {
    town(core, v, n, 1);
    for (let i = 0; i < n; i++) {
      const g = (f) => core.blockGet(i, f);
      core.setBlock(i, g(0) % wide, g(1), g(2) % wide, g(6), g(7), g(8), g(9), g(14), g(15), g(16));
      core.impulse(i, 0, 0.01, 0);
    }
  }
  function moving(core) { let k = 0; for (let i = 0, n = core.blockCount(); i < n; i++) if (core.blockGet(i, 13) === 1) k++; return k; }
  /** 블록 상태 전체의 해시. 비트가 하나라도 다르면 달라진다 */
  function hash(core) {
    const n = core.blockCount(), a = new Float64Array(n * 17);
    for (let i = 0; i < n; i++) for (let f = 0; f < 17; f++) a[i * 17 + f] = core.blockGet(i, f);
    const u = new Uint32Array(a.buffer); let h = 0x811c9dc5, g = 0x9e3779b9;
    for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 0x01000193); g = Math.imul(g ^ u[i] ^ (h >>> 15), 0x85ebca6b); g ^= g >>> 13; }
    return (h >>> 0).toString(16).padStart(8, '0') + (g >>> 0).toString(16).padStart(8, '0');
  }
  /** 게임이 기록한 600틱을 다시 돌린다. each(틱 번호, 솔버 ms, 자세 배열)를 매 틱 부른다 */
  function replayer(core, trace) {
    const P = new Float64Array(800 * 7); let n = 0, ms = 0;
    const apply = (c, now) => {
      const [name, ...a] = c;
      if (name === 'eachChanged') core.eachChanged((m, at) => { const o = m[at] * 7; for (let k = 0; k < 7; k++) P[o + k] = m[at + 1 + k]; });
      else if (name === 'releaseChunk') { let k = 0; core.releaseChunk(a[0], a[1], a[2], () => a[3][k++]); }
      else if (name === 'stepPieces' && now) { const t = now(); core.stepPieces(a[0]); ms += now() - t; }
      else {
        if (name === 'setPiece') { const o = a[0] * 7; for (let k = 0; k < 7; k++) P[o + k] = a[1][14 + k]; if (a[0] >= n) n = a[0] + 1; }
        else if (name === 'clearPieces') n = 0;
        core[name](...a);
      }
    };
    core.init(); for (const c of trace.settle) apply(c);
    let t = 0;
    return { length: trace.ticks.length, tick: () => t, step(now) { ms = 0; for (const c of trace.ticks[t].c) apply(c, now); t++; return ms; }, pose: () => P.subarray(0, n * 7) };
  }
  /** 자세 해시. 기록할 때 쓴 식(engine-render-lab의 pose-hash.js)과 같다: -0은 0으로 본다 */
  function poseHash(a) {
    const n = new Float64Array(a.length); for (let i = 0; i < a.length; i++) n[i] = a[i] + 0;
    const u = new Uint32Array(n.buffer); let h = 0x811c9dc5, g = 0x9e3779b9;
    for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 0x01000193); g = Math.imul(g ^ u[i] ^ (h >>> 15), 0x85ebca6b); g ^= g >>> 13; }
    return (h >>> 0).toString(16).padStart(8, '0') + (g >>> 0).toString(16).padStart(8, '0');
  }
  return { village, town, pile, moving, hash, replayer, poseHash, lcg };
});
