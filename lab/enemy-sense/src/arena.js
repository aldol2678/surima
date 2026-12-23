/* 시험장: enemy-sense.ts를 움직여 보는 작은 판. 시험 페이지와 Node 시험이 함께 쓴다. 게임의 싸움이 아니라 감각을 보려고 줄인 흉내다.
 * 적은 감각이 준 look·go만 따른다. 빠르기와 배회는 field-rules.ts, 주인공의 빠르기는 index.html의 값과 같다 (docs/enemy-sense.test.mts가 견준다). */
(function (root, factory) {
  const node = typeof module !== 'undefined' && module.exports, api = factory(node ? require('../../../src/enemy-sense.ts').default : root.EnemySense);
  if (node) module.exports = api;
  root.SenseArena = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (E) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const HERO = { walk: 6.2, run: 10.5, r: 0.35, turn: 14 };
  // notice: 알아챈 동작, keep: 싸울 때 두는 거리, wind: 예고, fly: 예고 뒤 닿기까지의 빠르기, far: 멀리서 쏘는가
  const FOES = {
    fox: { name: '덤불여우', speed: 5.4, radius: 0.42, notice: 0.75, keep: 4.6, wind: 0.55, fly: 12.4, rest: 1, from: 6 },
    horn: { name: '뿔멧', speed: 3.6, radius: 0.72, notice: 0.95, keep: 7, wind: 1, fly: 14, rest: 1.3, from: 11 },
    spore: { name: '떠돌이 홀씨', speed: 3.2, radius: 0.55, notice: 0.8, keep: 9, wind: 0.9, fly: 9.5, rest: 2, from: 16.5, far: true },
    giant: { name: '이끼거인', speed: 2.7, radius: 1.7, notice: 2.4, keep: 6, wind: 1.2, fly: 20, rest: 1.3, from: 26, far: true },
  };
  const ATTACKERS = 2, WANDER = 0.28, YARD = 4.5, SEEK = 0.6, HURRY = 1.25;
  function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* o = { seed, map: { rounds, boxes, grass: [x, z, 반지름] }, foes: [{ kind, x, z, face, pack, still }], hero: { x, z, face }, view: 가로로 보이는 각도의 절반, rules } */
  function createArena(o) {
    const map = { rounds: [], boxes: [], grass: [], ...o.map }, R = rng((o.seed || 1) * 7919 + 13), cover = E.createCover(map), sense = E.createSense({ seed: o.seed || 1, cover, rules: o.rules });
    const hero = { x: 0, y: 0, z: 0, face: Math.PI, gait: 'still', grass: false, away: false, ...o.hero }, half = o.view || 0.72, back = 5;
    const foes = o.foes.map((f, i) => ({ id: i + 1, y: 0, face: 0, blind: 0, dead: false, still: false, act: 'idle', t: 0, wander: 1 + R() * 3, tx: f.x, tz: f.z, hx: f.x, hz: f.z, side: i % 2 ? 1 : -1, ...f }));
    for (const f of foes) sense.add(f);
    const eye = { x: 0, z: 0, face: 0, half };
    const world = { map, cover, sense, hero, foes, eye, time: 0, hits: 0, log: [], step, crash, strike };

    // 둥근 것과 상자 밖으로 밀어낸다
    function out(p, r) {
      for (let n = 0; n < 2; n++) {
        for (const c of map.rounds) { const dx = p.x - c[0], dz = p.z - c[1], m = c[2] + r, l2 = dx * dx + dz * dz; if (l2 >= m * m) continue; const l = Math.sqrt(l2) || 1e-3; p.x = c[0] + dx / l * m; p.z = c[1] + dz / l * m; }
        for (const b of map.boxes) {
          const nx = clamp(p.x, b[0], b[3]), nz = clamp(p.z, b[2], b[5]), dx = p.x - nx, dz = p.z - nz, l2 = dx * dx + dz * dz; if (l2 >= r * r) continue;
          if (l2 > 1e-9) { const l = Math.sqrt(l2); p.x = nx + dx / l * r; p.z = nz + dz / l * r; continue; }
          const s = [[p.x - b[0], -1, 0], [b[3] - p.x, 1, 0], [p.z - b[2], 0, -1], [b[5] - p.z, 0, 1]].sort((u, v) => u[0] - v[0])[0]; p.x += s[1] * (s[0] + r); p.z += s[2] * (s[0] + r);
        }
      }
    }
    function face(f, p, rate, dt) { const a = Math.atan2(p.x - f.x, p.z - f.z) - f.face, d = Math.atan2(Math.sin(a), Math.cos(a)); f.face += clamp(d, -rate * dt, rate * dt); }
    function walk(f, p, speed, dt) {
      const dx = p.x - f.x, dz = p.z - f.z, l = Math.sqrt(dx * dx + dz * dz); if (l < 0.05) return; const s = Math.min(l, speed * dt), k = FOES[f.kind], x = f.x, z = f.z; let vx = dx / l * s, vz = dz / l * s;
      if (f.slip > 0) { f.slip -= dt; const c = Math.cos(1.25 * f.side), n = Math.sin(1.25 * f.side), u = vx * c - vz * n; vz = vx * n + vz * c; vx = u; } // 막혔으면 잠깐 옆으로 돈다
      for (const q of foes) { if (q === f || q.dead) continue; const ex = f.x - q.x, ez = f.z - q.z, e = Math.sqrt(ex * ex + ez * ez), m = k.radius + FOES[q.kind].radius + 0.25; if (e < m && e > 0.01) { vx += ex / e * (m - e) * 4 * dt; vz += ez / e * (m - e) * 4 * dt; } }
      f.x += vx; f.z += vz; out(f, k.radius);
      if ((f.x - x) ** 2 + (f.z - z) ** 2 < (s * 0.35) ** 2 && !(f.slip > 0)) { f.slip = 0.8; f.side = -f.side; }
    }
    const to = (f, act) => { f.act = act; f.t = 0; };
    function mind(f, dt) {
      const k = FOES[f.kind], m = sense.of(f), d = Math.sqrt((hero.x - f.x) ** 2 + (hero.z - f.z) ** 2); f.t += dt;
      if (m.state !== 'alert') {
        if (f.act !== 'idle') { to(f, 'idle'); sense.cancel(f); }
        if (m.go) { face(f, m.go, 5, dt); walk(f, m.go, k.speed * (m.state === 'back' ? HURRY : m.hunt ? 0.9 : SEEK), dt); } else if (m.look) face(f, m.look, 5, dt);
        else if (!f.still) { // 배회
          if ((f.wander -= dt) <= 0) { f.wander = 2.5 + R() * 3.5; const a = R() * TAU, l = R() * YARD; f.tx = f.hx + Math.sin(a) * l; f.tz = f.hz + Math.cos(a) * l; }
          const p = { x: f.tx, z: f.tz }; if (Math.sqrt((f.tx - f.x) ** 2 + (f.tz - f.z) ** 2) > 0.5) { face(f, p, 3, dt); walk(f, p, k.speed * WANDER, dt); }
        }
        return;
      }
      if (f.act === 'idle') to(f, m.hunt ? 'chase' : 'notice');
      face(f, m.spot, f.act === 'notice' ? 9 : 5, dt);
      if (f.act === 'notice') { if (f.t >= k.notice) to(f, 'chase'); return; }
      if (f.act === 'chase') {
        if (!m.sees || d > k.keep + 1) walk(f, m.spot, k.speed, dt); else if (d < k.keep - 1.5) walk(f, { x: f.x * 2 - hero.x, z: f.z * 2 - hero.z }, k.speed * 0.6, dt);
        if (m.sees && f.t > 0.7 && d < k.from && foes.filter(q => q.act === 'windup' && !q.dead).length < ATTACKERS && (!k.far || sense.mayShoot(f))) { to(f, 'windup'); f.need = k.wind + Math.max(0, d - k.radius) / k.fly; f.need += sense.attack({ foe: f, in: f.need }); }
      } else if (f.act === 'windup') { if (f.t >= f.need) { if (d < k.from + 1) world.hits++; to(f, 'rest'); } } else if (f.t >= k.rest) to(f, 'chase');
    }
    // input = { x, z: 가는 쪽, run }
    function step(dt, input) {
      world.time += dt; const l = input ? Math.sqrt((input.x || 0) ** 2 + (input.z || 0) ** 2) : 0;
      hero.gait = l > 0.05 ? input.run ? 'run' : 'walk' : 'still';
      if (l > 0.05) { const v = HERO[hero.gait] * dt / l; face(hero, { x: hero.x + input.x, z: hero.z + input.z }, HERO.turn, dt); hero.x += input.x * v; hero.z += input.z * v; out(hero, HERO.r); }
      hero.grass = map.grass.some(g => (hero.x - g[0]) ** 2 + (hero.z - g[1]) ** 2 < g[2] * g[2]);
      eye.face = hero.face; eye.x = hero.x - Math.sin(hero.face) * back; eye.z = hero.z - Math.cos(hero.face) * back;
      sense.update(dt, hero, eye);
      for (const f of foes) if (!f.dead) mind(f, dt);
      for (const e of sense.events.splice(0)) world.log.push({ at: world.time, ...e });
    }
    function crash(x, z) { sense.noise(x, z, 'crash'); }
    // 가장 가까운 적을 한 번 때린다
    function strike(max) {
      let best = null, bd = max || 14; for (const f of foes) { const d = Math.sqrt((hero.x - f.x) ** 2 + (hero.z - f.z) ** 2); if (!f.dead && d < bd && !cover.blocked(hero.x, 1.3, hero.z, f.x, 0.8, f.z)) { bd = d; best = f; } }
      if (best) sense.hit(best); return best;
    }
    return world;
  }

  /* 무리 일곱과 숨을 바위가 있는 판을 시드로 만든다. 무리를 세우는 모양은 field-rules.ts의 fill과 같다 */
  function packOf(n, x, z, R, pack) { const kinds = ['fox', 'horn', 'spore'], turn = R() * TAU; return Array.from({ length: n }, (_, k) => { const a = k * TAU / n + turn, l = 2 + k * 0.4; return { kind: kinds[Math.floor(R() * 2.6)], x: x + Math.sin(a) * l, z: z + Math.cos(a) * l, face: R() * TAU, pack }; }); }
  function seven(seed) {
    const R = rng(seed * 104729 + 7), rounds = [], n = 4 + Math.floor(R() * 3), turn = R() * TAU;
    for (let i = 0; i < n; i++) { const a = turn + (i + R() * 0.6) * TAU / n, l = 10 + R() * 5; rounds.push([Math.sin(a) * l, Math.cos(a) * l, 0.9 + R() * 0.8, 1.7 + R() * 0.8]); }
    for (let i = 0; i < 14; i++) { const a = R() * TAU, l = 17 + R() * 18; rounds.push([Math.sin(a) * l, Math.cos(a) * l, 0.3 + R() * 1.2, 1 + R() * 4]); }
    const a = R() * TAU; return { seed, map: { rounds }, foes: packOf(7, 0, 0, R, 0), hero: { x: Math.sin(a) * 34, z: Math.cos(a) * 34, face: a + Math.PI } };
  }
  return { HERO, FOES, YARD, WANDER, rng, createArena, packOf, seven };
});
