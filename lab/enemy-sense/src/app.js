/* 시험 페이지: 그리기와 조작. 규칙은 enemy-sense.ts, 움직임은 arena.js, 시범은 bot.js */
(function () {
  'use strict';
  const E = EnemySense, A = SenseArena, S = E.SENSE, $ = (id) => document.getElementById(id), TAU = Math.PI * 2, STEP = 1 / 60;
  const canvas = $('map'), g = canvas.getContext('2d'), css = getComputedStyle(document.documentElement), C = Object.fromEntries(['bg', 'calm', 'ask', 'mad', 'hero', 'ink'].map(k => [k, css.getPropertyValue('--' + k).trim()]));
  const FOX = { kind: 'fox', still: true };
  /* 장면. 북쪽(-z)이 화면 위다 */
  const SCENES = {
    back: { say: '여우의 뒤로 걸어가 보자. 4 m까지는 모른다', make: () => ({ seed: 1, hero: { x: 0, z: 17, face: Math.PI }, foes: [{ ...FOX, x: 0, z: 0, face: Math.PI }, { ...FOX, x: 13, z: -5, face: -Math.PI / 2, pack: 1 }, { kind: 'giant', x: -16, z: -14, face: 0.7, pack: 2, still: true }],
      map: { rounds: [[-4, 9, 1.4, 2.4], [6.5, 4, 1.2, 2.2], [-9, 1, 1.6, 0.9], [15, 8, 0.4, 6], [-13, 14, 0.4, 6]], boxes: [[4, 0, -9, 12, 3, -8.2], [4, 0, -14, 4.8, 3, -9]], grass: [[-9, -5, 3.6], [9, 11, 3]] } }) },
    seven: { say: '바위 뒤에서 소리를 내 한 마리만 꾀어내 보자', make: (n) => { const s = A.seven(n); s.map.grass = [[-16, 12, 4], [17, -9, 3.5]]; return s; } },
    field: { say: '들판과 같은 18마리. 아래쪽 숫자가 감각 셈에 든 시간이다', make: (n) => { const R = A.rng(n * 31 + 5), foes = [], rounds = [], spots = [[0, -16, 3], [-20, -6, 2], [20, -6, 2], [-24, 16, 3], [24, 16, 3], [0, 30, 2], [-30, 34, 2]]; spots.forEach(([x, z, k], i) => foes.push(...A.packOf(k, x, z, R, i))); foes.push({ kind: 'giant', x: 0, z: -44, face: 0, pack: 9, still: true });
      for (let i = 0; i < 400 && rounds.length < 60; i++) { const x = R() * 90 - 45, z = R() * 100 - 55, r = R() < 0.5 ? 0.35 : 0.8 + R() * 1.1; if (Math.hypot(x, z - 6) < 4 || foes.some(f => Math.hypot(f.x - x, f.z - z) < r + 3) || rounds.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + r + 1.5)) continue; rounds.push([x, z, r, r < 0.5 ? 6 : 1.4 + R() * 1.2]); }
      return { seed: n, hero: { x: 0, z: 6, face: Math.PI }, foes, map: { rounds, boxes: [[-8, 0, 12, -7.2, 3, 20], [-8, 0, 19.2, -1, 3, 20]], grass: [[10, 4, 4], [-12, -14, 4.5], [14, 28, 4]] } }; } },
  };
  let world = null, scene = 'back', seed = 1, bot = null, showScreen = false, runOn = false, rings = [], flash = 0, sayT = 0, ms = 0, worst = 0, warns = [], shown = 0, over = false;
  const keys = new Set(); let stick = null;
  const say = (t, s) => { $('say').textContent = t; $('say').hidden = !t; sayT = s || 6; };
  const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
  function start(name, next) { if (next) seed++; else if (name !== scene) seed = 1; scene = name; world = A.createArena({ ...SCENES[name].make(seed), view: 0.72 }); bot = null; press('bot', false); rings = []; warns = []; shown = 0; worst = 0; over = false; hits = 0; for (const b of document.querySelectorAll('[data-scene]')) b.setAttribute('aria-pressed', String(b.dataset.scene === name)); say(SCENES[name].say, 7); }
  let hits = 0;

  /* ---------------- 조작 ---------------- */
  /* 단추. 손가락 하나가 이미 화면을 누르고 있으면 다른 손가락으로 눌러도 click이 오지 않는다 → pointer로 받는다.
     now: 닿자마자 먹는다(싸울 때 쓰는 단추). 아니면 움직이는 중에만 손을 뗄 때 먹고, 평소에는 click 그대로다.
     키보드와 화면 읽기는 pointer 없이 click만 오므로 click도 받는다. 같은 누름에 뒤따라온 click만 거른다 */
  function button(b, f, now) {
    let until = 0; const used = () => { until = Infinity; f(); };
    b.addEventListener('pointerdown', (e) => { until = 0; if (now && e.button === 0) used(); });
    b.addEventListener('pointerup', (e) => { if (!now && stick && e.pointerId !== stick.id && e.button === 0 && b.contains(document.elementFromPoint(e.clientX, e.clientY))) used(); });
    for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { if (until) until = performance.now() + 500; });
    b.addEventListener('click', (e) => { const same = e.detail > 0 && performance.now() < until; until = 0; if (!same) f(); });
  }
  for (const b of document.querySelectorAll('[data-scene]')) button(b, () => { start(b.dataset.scene); canvas.focus(); });
  button($('again'), () => { start(scene, scene !== 'back'); canvas.focus(); });
  button($('bot'), () => { if (bot) { bot = null; press('bot', false); say('봇을 멈췄다', 3); return; } if (scene !== 'seven' || world.time > 0.5) start('seven', scene === 'seven'); bot = SenseBot.createLurer(world); press('bot', true); say('봇이 바위 뒤에 숨어 한 마리를 부른다', 5); canvas.focus(); });
  button($('screen'), () => { showScreen = !showScreen; press('screen', showScreen); });
  button($('run'), () => { runOn = !runOn; press('run', runOn); }, true);
  const about = () => { $('about').showModal(); $('about').scrollTop = 0; }; button($('help'), () => { clear(); about(); }); $('about').addEventListener('close', () => { clear(); canvas.focus(); });
  const crash = () => { world.crash(world.hero.x, world.hero.z); rings.push({ x: world.hero.x, z: world.hero.z, r: S.sound.crash, t: 0 }); }, hit = () => { const f = world.strike(); say(f ? A.FOES[f.kind].name + '를 맞혔다' : '14 m 안에 맞힐 적이 없다', 2); };
  button($('crash'), crash, true); button($('hit'), hit, true);
  const clear = () => { keys.clear(); stick = null; };
  addEventListener('keydown', (e) => { if ($('about').open || e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); e.preventDefault(); } else if (e.key === 'Shift') keys.add('Shift'); else if (!e.repeat && e.code === 'KeyC') crash(); else if (!e.repeat && e.code === 'KeyF') hit(); });
  addEventListener('keyup', (e) => keys.delete(e.key === 'Shift' ? 'Shift' : e.code)); addEventListener('blur', clear);
  canvas.addEventListener('pointerdown', (e) => { if (stick) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', (e) => { if (stick && e.pointerId === stick.id) { stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y; } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => { if (stick && e.pointerId === stick.id) stick = null; });
  const REACH = 52, FAR = 66; // 엄지로 끄는 거리(px): 이보다 멀리 끌면 달린다
  function input() {
    const has = (...k) => k.some(c => keys.has(c)); let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0), z = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0), run = keys.has('Shift') || runOn;
    if (!x && !z && stick) { const l = Math.hypot(stick.dx, stick.dy); if (l > 10) { x = stick.dx / l; z = stick.dy / l; run = run || l > FAR; } }
    if (!x && !z) return null; if (bot) { bot = null; press('bot', false); say('직접 움직인다', 2); } return { x, z, run };
  }

  /* ---------------- 그리기 ---------------- */
  let W = 0, H = 0, dpr = 1, scale = 14; const cam = { x: 0, z: 0 };
  function fit() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); scale = Math.max(8.5, Math.min(W / 40, H / 34, 22)); }
  addEventListener('resize', fit); fit();
  const X = (x) => (x - cam.x) * scale + W / 2, Y = (z) => (z - cam.z) * scale + H * (W < H ? 0.46 : 0.5);
  const disc = (x, z, r) => { g.beginPath(); g.arc(X(x), Y(z), Math.max(0, r * scale), 0, TAU); };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  // 적이 실제로 보는 곳: 가리는 것에 막힌 데까지 선을 긋는다
  function fan(f, m) {
    const k = S.kinds[f.kind], half = k.view * Math.PI / 360, r = k.sight * (world.hero.grass ? S.grass : 1), n = 44, c = m.mark === '!' ? C.mad : m.mark ? C.ask : C.calm;
    g.beginPath(); g.moveTo(X(f.x), Y(f.z)); for (let i = 0; i <= n; i++) { const a = f.face - half + 2 * half * i / n, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r, t = world.cover.reach(f.x, k.eye, f.z, x, S.chest, z); g.lineTo(X(f.x + (x - f.x) * t), Y(f.z + (z - f.z) * t)); } g.closePath();
    g.fillStyle = rgba(c, m.mark ? 0.2 : 0.13); g.fill(); g.strokeStyle = rgba(c, m.mark ? 0.75 : 0.4); g.lineWidth = 1; g.stroke();
  }
  function mark(f, m) {
    if (!m.mark) return; const x = X(f.x), y = Y(f.z) - Math.max(24, A.FOES[f.kind].radius * scale + 18), mad = m.mark === '!'; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fillStyle = mad ? C.mad : '#1b1a10'; g.fill(); g.lineWidth = 3; g.strokeStyle = rgba(C.ask, 0.35); if (!mad) { g.stroke(); g.beginPath(); g.arc(x, y, 12, -TAU / 4, -TAU / 4 + TAU * m.meter); g.strokeStyle = C.ask; g.stroke(); }
    g.fillStyle = mad ? '#22100b' : C.ask; g.font = '700 16px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.mark, x, y + 1);
  }
  function draw(dt) {
    const h = world.hero, sense = world.sense; cam.x += (h.x - cam.x) * Math.min(1, dt * 8); cam.z += (h.z - cam.z) * Math.min(1, dt * 8); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#2a362c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; g.beginPath(); const u = 4; for (let x = Math.floor((cam.x - W / 2 / scale) / u) * u; X(x) < W; x += u) { g.moveTo(X(x), 0); g.lineTo(X(x), H); } for (let z = Math.floor((cam.z - H / scale) / u) * u; Y(z) < H; z += u) { g.moveTo(0, Y(z)); g.lineTo(W, Y(z)); } g.stroke();
    for (const [x, z, r] of world.map.grass) { disc(x, z, r); g.fillStyle = '#39592f'; g.fill(); g.strokeStyle = '#6d9a55'; g.setLineDash([3, 5]); g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
    if (showScreen) { const e = world.eye, R = 60; g.beginPath(); g.moveTo(X(e.x), Y(e.z)); for (const s of [-1, 1]) g.lineTo(X(e.x + Math.sin(e.face + s * e.half) * R), Y(e.z + Math.cos(e.face + s * e.half) * R)); g.closePath(); g.fillStyle = rgba(C.hero, 0.07); g.fill(); g.strokeStyle = rgba(C.hero, 0.6); g.setLineDash([8, 6]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
    for (const f of world.foes) fan(f, sense.of(f));
    const tall = (c) => c[c.length === 6 ? 4 : 3] > 1.5; for (const c of world.map.rounds) { disc(c[0], c[1], c[2]); g.fillStyle = tall(c) ? c[2] < 0.5 ? '#6d5640' : '#8b9189' : '#5d665e'; g.fill(); g.strokeStyle = '#0008'; g.lineWidth = 1; g.stroke(); } for (const b of world.map.boxes) { g.fillStyle = '#9a9a8c'; g.fillRect(X(b[0]), Y(b[2]), (b[3] - b[0]) * scale, (b[5] - b[2]) * scale); }
    for (const f of world.foes) { const m = sense.of(f), p = m.go || (m.mark && m.look); if (!p || m.state === 'back') continue; g.strokeStyle = rgba(m.mark === '!' ? C.mad : C.ask, 0.6); g.lineWidth = 1.5; const x = X(p.x), y = Y(p.z); g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
    const loud = S.sound[h.gait]; if (loud) { disc(h.x, h.z, loud); g.fillStyle = rgba(C.hero, 0.07); g.fill(); g.strokeStyle = rgba(C.hero, 0.7); g.lineWidth = 1.5; g.stroke(); }
    rings = rings.filter(r => (r.t += dt) < 1.2); for (const r of rings) { disc(r.x, r.z, r.r * Math.min(1, r.t * 3)); g.strokeStyle = rgba(C.hero, 1 - r.t / 1.2); g.lineWidth = 3; g.stroke(); }
    for (const f of world.foes) { const k = A.FOES[f.kind], m = sense.of(f), r = Math.max(6, k.radius * scale), x = X(f.x), y = Y(f.z); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = f.act === 'windup' ? '#fff' : m.mark === '!' ? C.mad : m.mark ? C.ask : C.calm; g.fill(); g.strokeStyle = '#15190f'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(f.face) * r * 1.5, y + Math.cos(f.face) * r * 1.5); g.stroke(); }
    { const x = X(h.x), y = Y(h.z), r = Math.max(8, 0.45 * scale), fx = Math.sin(h.face), fy = Math.cos(h.face); g.beginPath(); g.moveTo(x + fx * r * 1.6, y + fy * r * 1.6); g.lineTo(x - fy * r - fx * r * 0.8, y + fx * r - fy * r * 0.8); g.lineTo(x + fy * r - fx * r * 0.8, y - fx * r - fy * r * 0.8); g.closePath(); g.fillStyle = flash > 0 ? C.mad : C.hero; g.fill(); g.strokeStyle = '#0b1a24'; g.lineWidth = 2; g.stroke(); }
    for (const f of world.foes) mark(f, sense.of(f));
    if (stick) { g.beginPath(); g.arc(stick.x, stick.y, REACH, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke(); const l = Math.hypot(stick.dx, stick.dy) || 1, k = Math.min(1, FAR / l); g.beginPath(); g.arc(stick.x + stick.dx * k, stick.y + stick.dy * k, 20, 0, TAU); g.fillStyle = l > FAR ? rgba(C.hero, 0.75) : 'rgba(255,255,255,.4)'; g.fill(); }
  }
  // 알림은 글로만 보인다. 화살표로 그리는 일은 게임이 한다
  const side = (t) => { const a = Math.abs(t) * 180 / Math.PI, s = t > 0 ? '오른쪽' : '왼쪽'; return a > 150 ? '뒤' : a > 105 ? s + ' 뒤' : s; };
  function info() {
    const n = { '!': 0, '?': 0 }; for (const f of world.foes) { const m = world.sense.of(f).mark; if (m) n[m]++; } const h = world.hero, sees = world.foes.filter(f => world.sense.of(f).sees).length;
    $('info').innerHTML = `${{ still: '멈춤', walk: '걷기 · 4 m까지 들림', run: '달리기 · 8 m까지 들림' }[h.gait]}${h.grass ? ' · 풀숲' : ''}<br>알아챔 <b>${n['!']}</b> · 의심 <b>${n['?']}</b> · 나를 보는 적 <b>${sees}</b><br>감각 셈 ${ms.toFixed(3)} ms, 가장 길 때 ${worst.toFixed(3)} ms${warns.length ? '<br><span class="warn">화면 밖 공격: ' + warns.map(w => `${A.FOES[w.foe.kind].name} ${side(w.turn)} ${Math.max(0, w.left).toFixed(1)}초`).join(', ') + '</span>' : ''}`;
  }

  /* ---------------- 진행 ---------------- */
  function advance() {
    let i = input(); if (bot) { i = bot.input(STEP); if (bot.result) { say(bot.result === 'lured' ? '한 마리만 꾀어냈다' : '이번에는 실패했다. 봇 시범을 다시 누르면 다른 자리에서 해 본다', 8); bot = null; press('bot', false); over = true; i = null; } }
    const up = world.sense.update; world.sense.update = (...a) => { const t = performance.now(); up(...a); const d = performance.now() - t; ms += (d - ms) * 0.05; if (world.time > 1) worst = Math.max(worst, d); }; world.step(STEP, i); world.sense.update = up;
    if (world.hits > hits) { hits = world.hits; flash = 0.25; } flash = Math.max(0, flash - STEP); if ((sayT -= STEP) <= 0) $('say').hidden = true;
    for (; shown < world.log.length; shown++) { const e = world.log[shown]; if (e.type === 'warn') warns.push({ foe: e.foe, turn: e.turn, left: e.left }); } warns = warns.filter(w => (w.left -= STEP) > -0.3);
  }
  let last = 0, rest = 0, paused = false, tick = 0;
  function frame(t) { const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; if (!paused && !$('about').open) { rest += dt; while (rest >= STEP) { rest -= STEP; advance(); } } draw(dt); if (tick++ % 6 === 0) info(); requestAnimationFrame(frame); }
  start('back'); cam.x = world.hero.x; cam.z = world.hero.z; if (!/[?&]quiet/.test(location.search)) about(); requestAnimationFrame(frame);
  // 시험이 시계를 직접 돌릴 때 쓴다
  window.LAB = { get world() { return world; }, get bot() { return bot; }, get over() { return over; }, start: (s, n) => { seed = n || 1; scene = s; start(s); cam.x = world.hero.x; cam.z = world.hero.z; }, pause: (on) => { paused = on; }, go: (sec) => { for (let i = Math.round(sec / STEP); i > 0; i--) advance(); draw(1); info(); } };
})();
