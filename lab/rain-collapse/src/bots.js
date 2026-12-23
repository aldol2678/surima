'use strict';
/* 봇 셋. terrain: 비·기둥·등 떠밀기만 쓴다. direct: 바위 던지기만 쓴다. mix: 모두 섞어 쓴다(번개, 뿔멧 꾀기까지). 규칙이 사람에게 주는 것(겨눔·시전·재사용)만 만지고,
   셋 다 같은 반응 시간과 같은 조준 흔들림을 갖는다. 뒷걸음질과 돌진 비키기도 같은 코드다. Node의 비교표와 페이지의 시범·촬영이 함께 쓴다. */
(function (root, factory) {
  const api = factory(typeof require === 'function' ? require('./rules.js') : root.RainRules);
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RainBots = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (R) {
  const { KINDS, SPELLS, TOPPLE, FIELD, clamp } = R, REACT = 0.25, SHAKE = 0.35; // 0.25초마다 한 번 생각한다. 조준은 0.35 m 안에서 흔들린다

  /** 적이 t초 뒤 있을 곳 (주인공에게 곧장 온다고 본다) */
  const ahead = (sim, f, t) => { const h = sim.hero, K = KINDS[f.kind], v = K.speed * (1 - 0.4 * sim.softAt(f.x, f.z)), m = Math.min(t, 1.5) * 0.7, dx = h.x + h.vx * m - f.x, dz = h.z + h.vz * m - f.z, d = Math.hypot(dx, dz) || 1, wait = f.act === 'stun' ? f.stun - f.t : f.act === 'walk' ? 0 : 0.5, go = Math.min(Math.max(0, d - 1.4), v * Math.max(0, t - wait)); return { x: f.x + dx / d * go, z: f.z + dz / d * go, f }; };
  /** 기둥 p가 (hx, hz)로 넘어갈 때 덮칠 적의 체력 합. 연쇄로 넘어갈 기둥까지 따라간다 */
  function worth(sim, p, hx, hz, t) {
    let sum = 0, a = p; const seen = new Set();
    for (let k = 0; k < 5 && a; k++) {
      for (const f of sim.foes) {
        if (f.dead || seen.has(f.id)) continue; const q = ahead(sim, f, t), K = KINDS[f.kind], dx = q.x - a.x, dz = q.z - a.z, s = dx * hx + dz * hz, l = Math.abs(dx * hz - dz * hx);
        if (l < a.w + K.r * 0.6 && s > 1.7 && s < a.h + a.w) { seen.add(f.id); sum += Math.min(f.hp, Math.max(TOPPLE.floor, TOPPLE.hit * 2.6 * (s - a.w))); }
      }
      a = sim.meets(a, hx, hz); t += 0.9;
    }
    return sum;
  }
  function make(kind, sim, seed = 1) {
    const rnd = R.lcg(seed * 7919 + 13), jig = () => (rnd() + rnd() - 1) * SHAKE; let think = 0;
    const point = (x, z, y = 0) => { const h = sim.hero, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz) || 1; sim.aim = { x: x + jig(), y, z: z + jig(), dx: dx / d, dz: dz / d }; };
    const near = () => { let b = null, m = 1e9; for (const f of sim.foes) { if (f.dead) continue; const d = Math.hypot(f.x - sim.hero.x, f.z - sim.hero.z); if (d < m) { m = d; b = f; } } return [b, m]; };
    let run = null, dodge = 0;
    /** 뿔멧이 겨누면 옆으로 비킨다. 길에 기둥이 서 있으면 그대로 두고 들이받게 한다 */
    function sidestep() {
      const h = sim.hero; for (const f of sim.foes) { if (f.dead || (f.act !== 'aim' && f.act !== 'charge') || (f.act === 'aim' && f.t < REACT)) continue; const s = (h.x - f.x) * f.dx + (h.z - f.z) * f.dz, l = (h.x - f.x) * f.dz - (h.z - f.z) * f.dx; if (s < 0 || s > 16 || Math.abs(l) > 1.7) continue; const p = sim.inWay(f); if (p && (p.x - f.x) * f.dx + (p.z - f.z) * f.dz < s) continue; if (!dodge) dodge = Math.sign(l) || 1; sim.input.mx = f.dz * dodge; sim.input.mz = -f.dx * dodge; run = null; return true; } dodge = 0; return false;
    }
    /** 섞는 봇만: 곧 돌진할 뿔멧과 나 사이에 기둥이 오게 선다 */
    function lure() {
      const h = sim.hero, f = sim.foes.find(f => !f.dead && f.kind === 'ram' && f.act === 'walk' && f.tired < 1.6 && Math.hypot(f.x - h.x, f.z - h.z) < 14); if (!f || near()[1] < 5) return false; let best = null, low = 5;
      for (const p of sim.pillars) { if (p.state !== 'stand' || p.up < 1) continue; const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1; if (d < 2.5 || d > 9) continue; const x = p.x + dx / d * 2.4, z = p.z + dz / d * 2.4, l = Math.hypot(x - h.x, z - h.z); if (l < low && Math.abs(x) < 17 && Math.abs(z) < 17) { low = l; best = [x, z]; } }
      if (!best) return false; if (low > 0.4) { sim.input.mx = (best[0] - h.x) / low; sim.input.mz = (best[1] - h.z) / low; } return true;
    }
    function move() { // 가까이 붙을 때까지 서서 쏘고, 붙으면 트인 쪽으로 멀리 달아난 뒤 다시 선다
      const h = sim.hero, live = sim.foes.filter(f => !f.dead), [, d] = near(); sim.input.mx = sim.input.mz = 0; if (sidestep() || (kind === 'mix' && lure())) return;
      if (run && (d > 9 || Math.hypot(run[0] - h.x, run[1] - h.z) < 0.8)) run = null;
      if (!run && d < (kind === 'direct' ? 3.4 : 4.4)) {
        let low = 1e9; for (let k = 0; k < 24; k++) for (const r of [9, 14]) {
          const a = k * Math.PI / 12, x = Math.sin(a) * r, z = Math.cos(a) * r + 1, ux = x - h.x, uz = z - h.z, l = Math.hypot(ux, uz); if (l < 6 || sim.blocked(x, z)) continue; let cost = 0;
          for (const b of sim.walls) if (b.up) { const s = ((b.x - h.x) * ux + (b.z - h.z) * uz) / (l * l); if (s > 0 && s < 1.05 && Math.hypot(h.x + ux * s - b.x, h.z + uz * s - b.z) < 1.3) { cost += 50; break; } }
          if (kind !== 'direct') cost -= 1.5 * Math.max(sim.softAt(x, z), sim.softAt(h.x + ux * 0.6, h.z + uz * 0.6)); // 젖은 자리로 끌고 간다
          for (const f of live) { const s = clamp(((f.x - h.x) * ux + (f.z - h.z) * uz) / (l * l), 0, 1), g = Math.hypot(h.x + ux * s - f.x, h.z + uz * s - f.z), e = Math.hypot(x - f.x, z - f.z); cost += (g < 2.4 ? 3 : 0) + 6 / (e + 1) + (s > 0.05 ? 1.5 / (g + 0.4) : 0); }
          if (cost < low) { low = cost; run = [x, z]; }
        }
      }
      if (run) { const l = Math.hypot(run[0] - h.x, run[1] - h.z) || 1; let mx = (run[0] - h.x) / l, mz = (run[1] - h.z) / l; for (const p of sim.pillars) { if (p.state !== 'stand') continue; const ox = p.x - h.x, oz = p.z - h.z, s = ox * mx + oz * mz, q = ox * mz - oz * mx; if (s > 0 && s < 2.5 && Math.abs(q) < 1.3) { const k = q > 0 ? -1 : 1; mx += mz * k; mz -= mx * k; } } sim.input.mx = mx; sim.input.mz = mz; }
    }
    function direct() {
      const clear = (f) => { const h = sim.hero, dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz) || 1, off = (o, r) => { const s = ((o.x - h.x) * dx + (o.z - h.z) * dz) / d; return s > 0 && s < d && Math.abs((o.x - h.x) * dz - (o.z - h.z) * dx) / d < r; }; return !sim.pillars.some(p => p.state === 'stand' && off(p, p.w + 0.45)) && !(f.kind === 'imp' && sim.walls.some(b => b.up && b.r && off(b, 0.9))); };
      let f = null, d = 1e9; for (const o of sim.foes) { if (o.dead) continue; const l = Math.hypot(o.x - sim.hero.x, o.z - sim.hero.z); if (l < d && clear(o)) { d = l; f = o; } } if (!f) return; const c = sim.hero.cast, lead = d / SPELLS.rock.speed, T = f.act === 'walk' ? lead + (c ? Math.max(0, SPELLS.rock.cast - c.t) : 0) : 0; point(f.x + f.vx * T, f.z + f.vz * T, KINDS[f.kind].h * 0.55); if (!c && d < 24) sim.cast('rock');
    }
    function terrain() {
      const h = sim.hero, live = sim.foes.filter(f => !f.dead); if (!live.length || h.cast) return; const left = live.reduce((n, f) => n + f.hp, 0) * 0.5; // 얼마 안 남은 적에게도 쓴다
      // 1. 떠밀기: 넘어가 닿을 때(약 2.4초 뒤) 가장 많이 덮칠 기둥과 방향
      if (h.rest.push <= 0 && h.mana >= SPELLS.push.mana) {
        let best = null, top = Math.min(55, left);
        for (const p of sim.pillars) {
          if (p.state !== 'stand' || p.up < 1) continue; const a = Math.hypot(p.tx, p.tz); if (!(p.loose || p.soft > 0.12 || a > 2.4 * R.DEG)) continue;
          const next = p.loose || p.soft > 0.5 ? p.limit : Math.max(TOPPLE.least, a + TOPPLE.kick), wait = next >= p.limit ? 0.7 : 0.7 + (p.soft > 0.05 ? Math.log((TOPPLE.creep + TOPPLE.grow * p.limit) / (TOPPLE.creep + TOPPLE.grow * next)) / (TOPPLE.grow * p.ease * Math.max(0.2, p.soft)) : 9), t = 0.25 + wait + 1.2; if (t > 6) continue;
          const now = p.pre.on ? worth(sim, p, p.pre.x, p.pre.z, t) : 0;
          for (const f of live) { const q = ahead(sim, f, t), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > p.h + 0.8 || d < 1.4) continue; const w = worth(sim, p, dx / d, dz / d, t) / (1 + t * 0.12); if (w > top && w > now * 1.25) { top = w; best = q; } }
          if (best && !best.p) best.p = p;
        }
        if (best) { point(best.x, best.z); const at = sim.pushTarget(sim.reach('push', sim.aim)); if (at && at.p === best.p) { sim.cast('push'); return; } }
        // 흩어진 돌이 셋 넘게 가까이 있으면 바람으로 날린다. 섞는 봇은 불길도 적 쪽으로 민다
        for (const f of live) { const q = ahead(sim, f, 0.7), n = sim.gustStones({ x: q.x, z: q.z }).length; if (n < 3) continue; point(q.x, q.z); sim.cast('push'); return; }
        if (kind === 'mix' && sim.burning > 2) { const f = near()[0]; let bx = 0, bz = 0, n = 0; sim.fire.forEach((on, k) => { if (on) { bx += (k % FIELD.n + 0.5) * 2 - 20; bz += ((k / FIELD.n | 0) + 0.5) * 2 - 20; n++; } }); const h = sim.hero; if (Math.hypot(f.x - bx / n, f.z - bz / n) < 9 && (f.x - bx / n) * (f.x - h.x) + (f.z - bz / n) * (f.z - h.z) > 0) { point(f.x, f.z); if (!sim.cast('push')) return; } }
      }
      const mid = live.reduce((m, f) => { const q = ahead(sim, f, 4); return [m[0] + q.x / live.length, m[1] + q.z / live.length]; }, [0, 0]);
      // 2. 비: 적이 지나갈 곳에 선 기둥이 많이 드는 자리
      if (h.rest.rain <= 0 && h.mana >= SPELLS.rain.mana + 5) {
        let best = null, top = 1.5; const seen = sim.pillars.filter(p => p.state === 'stand');
        for (const p of seen) for (const o of seen) { const x = (p.x + o.x) / 2, z = (p.z + o.z) / 2, n = seen.filter(q => (q.x - x) ** 2 + (q.z - z) ** 2 < 60).length - Math.hypot(x - mid[0], z - mid[1]) * 0.35; if (n > top) { top = n; best = [x, z]; } }
        if (!best && h.mana >= 33) best = [clamp((mid[0] + h.x) / 2, -15, 15), clamp((mid[1] + h.z) / 2, -15, 15)]; // 선돌이 모자라면 기둥을 세울 자리를 적신다
        if (best) { point(best[0], best[1]); if (!sim.cast('rain')) return; }
      }
      // 3. 기둥: 무른 땅, 나와 적 사이. 처음부터 적 쪽으로 기울어 선다
      if (h.rest.pillar <= 0 && h.mana >= SPELLS.pillar.mana) {
        let best = null, top = Math.min(60, left);
        const t = 0.6 + 0.35 + (h.rest.push < 1 && h.mana > 13 ? 0.85 : 1.8) + 1.1; // 떠밀기가 남아 있으면 세우자마자 민다
        for (const f of live) { const q = ahead(sim, f, t), dx = q.x - h.x, dz = q.z - h.z, d = Math.hypot(dx, dz) || 1; for (const back of [2, 2.8, 3.6]) for (const turn of [0, 0.5, -0.5, 1.2, -1.2]) {
          const c = Math.cos(turn), n = Math.sin(turn), ux = (dx * c - dz * n) / d, uz = (dx * n + dz * c) / d, x = q.x - ux * back, z = q.z - uz * back; if (Math.abs(x) > 17 || Math.abs(z) > 17 || sim.softAt(x, z) < 0.6 || sim.blocked(x, z) || Math.hypot(x - h.x, z - h.z) > SPELLS.pillar.range) continue;
          const w = worth(sim, { x, z, h: SPELLS.pillar.h, w: SPELLS.pillar.w }, ux, uz, t) * (turn ? 0.85 : 1); if (w > top) { top = w; best = [x, z]; }
        } }
        if (best) { point(best[0], best[1]); sim.cast('pillar'); }
      }
    }
    /** 섞는 봇: 물에 모이면 감전, 뭉친 적이 마른 풀 위에 있고 바람이 저쪽이면 불, 그다음 지형, 마력이 남으면 바위 */
    function mix() {
      const h = sim.hero, live = sim.foes.filter(f => !f.dead), c = h.cast; if (!live.length) return;
      if (c) { if (c.spell === 'rock') direct(); return; }
      if (h.rest.bolt <= 0 && h.mana >= SPELLS.bolt.mana) {
        let best = null, top = Math.min(60, live.reduce((n, f) => n + f.hp, 0) * 0.5); for (const f of live) { const q = ahead(sim, f, SPELLS.bolt.cast), d = Math.hypot(q.x - h.x, q.z - h.z); if (d > SPELLS.bolt.range) continue; const plan = sim.boltPlan({ x: q.x, z: q.z, foe: f.id }), w = Math.min(f.hp, SPELLS.bolt.damage) + plan.hit.reduce((n, o) => n + Math.min(o.hp, SPELLS.bolt.spark), 0), W = sim.wind(), crowd = live.filter(o => Math.hypot(o.x - f.x, o.z - f.z) < 5).length, burn = plan.fire >= 0 && !sim.burning && d > 8 && crowd > 2 && W.x * (q.x - h.x) + W.z * (q.z - h.z) > -d * 0.3 ? crowd * 24 : 0; if (w + burn > top) { top = w + burn; best = [q, f]; } }
        if (best) { point(best[0].x, best[0].z); sim.aim.foe = best[1].id; if (!sim.cast('bolt')) return; }
      }
      terrain(); if (!h.cast && h.mana > 45) direct();
    }
    return () => { if (sim.phase !== 'play') { sim.input.mx = sim.input.mz = 0; return; } move(); think -= R.DT; if (think > 0) return; think = kind === 'direct' && sim.hero.cast ? 0.1 : REACT; ({ direct, terrain, mix })[kind](); };
  }
  return { make, worth, ahead };
});
