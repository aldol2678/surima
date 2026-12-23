/* 꾀어내는 봇 (o.show: 발소리 대신 모습을 보여 부르는 다른 방법): 사람이 화면에서 볼 수 있는 것(적의 자리, ?와 !, 바위)만 보고 움직인다. 시야각이나 의심의 양은 보지 않는다.
   멀리 돌아 바위 뒤에 숨는다 → 발소리를 내거나 잠깐 내밀어 한 마리를 부른다 → 가만히 기다린다 → !가 뜨면 바위를 등지고 물러난다 */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.SenseBot = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const HOLD = 5, APART = 6, LIMIT = 60, TAU = Math.PI * 2, len = (x, z) => Math.sqrt(x * x + z * z);
  function createLurer(w, o) {
    const pack = w.foes.filter(f => !f.dead && (!o || o.pack === undefined || f.pack === o.pack)), hero = w.hero, cx = pack.reduce((s, f) => s + f.x, 0) / pack.length, cz = pack.reduce((s, f) => s + f.z, 0) / pack.length;
    const mark = (f) => w.sense.of(f).mark, start = w.time, woke = new Set(); let step = 'round', t = 0, side = 1, first = null, since = 0;
    // 숨을 바위: 무리 한가운데에서 9~17 m, 가장 가까운 것이 6 m 넘게 떨어진 것 가운데 12 m에 가까운 것
    const rock = w.map.rounds.filter(c => c[2] >= (o && o.thin || 0.8) && c[3] >= 1.6).map(c => ({ c, d: len(c[0] - cx, c[1] - cz) })).filter(r => r.d - r.c[2] > 8.5 && r.d < 17 && pack.every(f => len(f.x - r.c[0], f.z - r.c[1]) > 6)).sort((a, b) => Math.abs(a.d - 12) - Math.abs(b.d - 12))[0];
    const bot = { result: rock ? null : 'norock', step: () => step, rock: rock && rock.c, input, first: () => first, time: () => w.time - start };
    if (!rock) return bot;
    const ux = (rock.c[0] - cx) / rock.d, uz = (rock.c[1] - cz) / rock.d, at = (out, across) => ({ x: rock.c[0] + ux * (rock.c[2] + out) + uz * (across || 0), z: rock.c[1] + uz * (rock.c[2] + out) - ux * (across || 0) });
    const go = (p, run) => { const dx = p.x - hero.x, dz = p.z - hero.z, l = len(dx, dz); return l < 0.15 ? null : { x: dx / l, z: dz / l, run: !!run }; }, turn = (s) => { step = s; t = 0; };
    function input(dt) {
      t += dt; for (const f of pack) if (mark(f) === '!' && !woke.has(f)) { woke.add(f); if (!first) { first = f; since = w.time; } }
      if (woke.size > 1) bot.result = 'many'; else if (w.time - start > LIMIT) bot.result = 'late';
      else if (first && w.time - since >= HOLD) bot.result = pack.every(f => f === first || len(f.x - first.x, f.z - first.z) > APART) ? 'lured' : 'close';
      if (bot.result) return null;
      if (first && step !== 'away') turn('away');
      const curious = pack.filter(f => mark(f) === '?'), near = Math.min(...pack.map(f => len(f.x - hero.x, f.z - hero.z)));
      if (step === 'round') { // 무리에서 26 m 떨어져 바위 쪽으로 돈다
        const a = Math.atan2(hero.x - cx, hero.z - cz), b = Math.atan2(ux, uz), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (Math.abs(d) < 0.03) { turn('in'); return null; }
        const n = a + Math.sign(d) * Math.min(0.2, Math.abs(d)), p = { x: cx + Math.sin(n) * 26, z: cz + Math.cos(n) * 26 }; return go(p, true) || (turn('in'), null);
      }
      if (step === 'in') return go(at(0.9)) || (turn('call'), null);
      if (step === 'call') { // 8 m 안에 있으면 바위 뒤에서 뛰고, 아니면 살짝 내민다
        if (o && o.show) return go(at(0.6, side * (rock.c[2] + 0.9))) || (t > 4 && (side = -side, turn('call')), null); // 다른 방법: !가 뜰 때까지 몸을 내밀고 있는다
        if (curious.length || t > 3) { turn('wait'); return null; }
        if (near < 7.4) return go(at(0.9 + (Math.floor(t / 0.2) % 2 ? 0 : 1.6)), true);
        return go(at(0.6, side * (rock.c[2] + 0.9))) || null;
      }
      if (step === 'wait') { if (!curious.length && t > 2) { side = -side; turn('call'); return null; } return go(at(0.9)); }
      return go({ x: cx + ux * 30, z: cz + uz * 30 }); // away
    }
    return bot;
  }
  // 한 판을 끝까지
  function lure(world, fps, o) { const bot = createLurer(world, o); while (!bot.result) { const i = bot.input(1 / fps); if (bot.result) break; world.step(1 / fps, i); } return { result: bot.result, time: bot.time(), kind: bot.first() && bot.first().kind }; }
  return { createLurer, lure, HOLD, APART, LIMIT };
});
