'use strict';
/* 조작, 화면 글자, 측정, 한 판의 흐름. 규칙은 rules.js, 그리기는 view.js가 맡는다 */
(function () {
  const $ = (id) => document.getElementById(id), R = window.RainRules, { clamp, DEG } = R, S = R.SPELLS, meta = JSON.parse($('lab-meta').textContent);
  const fail = (m) => { const e = $('error'); e.hidden = false; e.textContent = m; }; window.addEventListener('error', (e) => fail('오류: ' + e.message)); window.addEventListener('unhandledrejection', (e) => fail('오류: ' + (e.reason && e.reason.message || e.reason)));
  const touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'), canvas = $('view'); document.body.classList.toggle('touch', touch);
  let core, sim, view, seed = 1 + Math.floor(Math.random() * 1e6), mode = 'load', stop = 0, acc = 0, last = 0, manual = false, lastText = '';
  const sound = new window.RainSound(), ui = { spell: touch ? null : 'rain', hold: null, foe: -1, cool: 0 }, keys = new Set(), buttons = [...document.querySelectorAll('#spells button')];

  /* ---------------- 겨누기 ---------------- */
  // 화면 가운데가 가리키는 적·기둥·땅을 찾는다. 등 떠밀기와 바위는 가운데에서 조금 빗나가도 가까운 적을 잡아 준다
  function aim(spell) {
    const r = view.ray(), h = sim.hero, o = r.o, A = sim.aim, wide = (touch ? 5 : 1.6) * DEG; let foe = null, best = 1; ui.foe = -1;
    const flat = r.y < -0.02 ? Math.min(60, -o.y / r.y) : 60; let x = o.x + r.x * flat, z = o.z + r.z * flat, y = Math.max(0, o.y + r.y * flat), pillar = -1;
    if (spell === 'push' || spell === 'rock' || spell === 'bolt') {
      let near = flat; for (const p of sim.pillars) { if (p.state !== 'stand' || p.up < 1) continue; const dx = p.x - o.x, dz = p.z - o.z, hl = Math.hypot(r.x, r.z), s = (dx * r.x + dz * r.z) / hl, l = Math.abs(dx * r.z - dz * r.x) / hl, w = p.w * (touch ? 1.5 : 1.15); if (s < 1 || l > w) continue; const t = (s - p.w) / hl, yy = o.y + r.y * t; if (t < near && yy < p.h && yy > -0.2) { near = t; pillar = p.id; y = Math.max(0.3, yy); } }
      for (const f of sim.foes) { if (f.dead) continue; const K = R.KINDS[f.kind], dx = f.x - o.x, dy = K.h * 0.5 - o.y, dz = f.z - o.z, d = Math.hypot(dx, dy, dz), c = (dx * r.x + dy * r.y + dz * r.z) / d, off = Math.acos(clamp(c, -1, 1)) / (wide + Math.atan(K.r / d)); if (c > 0 && off < best) { best = off; foe = f; } }
      if (foe) { const K = R.KINDS[foe.kind], d = Math.hypot(foe.x - h.x, foe.z - h.z), lead = foe.act !== 'walk' ? 0 : spell === 'rock' ? d / S.rock.speed : spell === 'bolt' ? S.bolt.cast : 1.4, k = spell === 'push' ? Math.min(lead, Math.max(0, d - 2.5) / K.speed) : lead; x = foe.x + foe.vx * k; z = foe.z + foe.vz * k; y = K.h * 0.55; pillar = -1; ui.foe = foe.id; }
      else if (pillar >= 0) { const p = sim.pillars[pillar]; x = p.x; z = p.z; }
    }
    const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz) || 1; Object.assign(A, { x, y, z, dx: dx / d, dz: dz / d, pillar }); if (foe) A.foe = foe.id; else delete A.foe;
    if (pillar >= 0 && spell === 'push') { const l = Math.hypot(r.x, r.z); A.dx = r.x / l; A.dz = r.z / l; }
  }
  const WHY = { busy: '', end: '', mana: '마력이 모자란다', blocked: '여기에는 세울 수 없다', nothing: '기둥, 부서진 돌, 불, 적 가운데 하나를 겨눈다' };
  function cast(spell) { if (mode !== 'play') return; aim(spell); const no = sim.cast(spell); if (no) { const m = no === 'rest' ? `${S[spell].name}: ${Math.ceil(sim.hero.rest[spell])}초 뒤에` : WHY[no]; if (m) say(m, 1.3); } return no; }
  const press = (s) => { ui.spell = s; ui.hold = s; if (s === 'rock') cast(s); }, release = () => { const s = ui.hold; ui.hold = null; if (s && s !== 'rock') cast(s); if (touch) ui.spell = null; };

  /* ---------------- 손과 마우스 ---------------- */
  const stick = $('stick'), nub = stick.firstElementChild, pads = new Map(); let sx = 0, sy = 0;
  const turnBy = (dx, dy, k) => { const c = view.cam; c.yaw += dx * k; c.pitch = clamp(c.pitch + dy * k, -0.25, 0.85); };
  const FEEL = 0.0052;
  function moveStick(e, p) { let dx = e.clientX - p.x, dy = e.clientY - p.y; const l = Math.hypot(dx, dy), m = 48; if (l > m) { dx *= m / l; dy *= m / l; } sx = Math.abs(dx) < 6 ? 0 : dx / m; sy = Math.abs(dy) < 6 ? 0 : dy / m; nub.style.transform = `translate(${dx}px, ${dy}px)`; }
  function dropStick() { sx = sy = 0; nub.style.transform = ''; stick.style.translate = ''; }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play') return; sound.wake(); if (e.pointerType === 'mouse' && !touch) { if (document.pointerLockElement === canvas) { if (e.button === 0) press(ui.spell || 'rain'); } else lock(); return; }
    canvas.setPointerCapture(e.pointerId); const b = stick.getBoundingClientRect(), left = e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45 && ![...pads.values()].some(p => p.stick);
    if (left) { const cx = b.left + b.width / 2, cy = b.top + b.height / 2, p = { stick: true, x: e.clientX, y: e.clientY }; stick.style.translate = `${e.clientX - cx}px ${e.clientY - cy}px`; pads.set(e.pointerId, p); } else pads.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', (e) => { const p = pads.get(e.pointerId); if (!p) return; if (p.stick) return moveStick(e, p); turnBy(e.clientX - p.x, e.clientY - p.y, FEEL); p.x = e.clientX; p.y = e.clientY; });
  const up = (e) => { const p = pads.get(e.pointerId); pads.delete(e.pointerId); if (p && p.stick) dropStick(); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  let grip = null; const letGo = () => { keys.clear(); pads.clear(); dropStick(); grip = null; ui.hold = null; if (touch) ui.spell = null; }; // grip: 마법 단추를 누른 손가락 하나. 떼기 전에는 다른 단추를 받지 않는다
  for (const b of buttons) {
    const s = b.dataset.s; b.querySelector('small').textContent = S[s].mana; const mine = (e) => grip && grip.b === b && grip.id === e.pointerId;
    b.addEventListener('pointerdown', (e) => { if (mode !== 'play') return; e.preventDefault(); sound.wake(); if (!touch) { ui.spell = s; return; } if (grip) return; b.setPointerCapture(e.pointerId); grip = { b, id: e.pointerId, x: e.clientX, y: e.clientY }; press(s); });
    b.addEventListener('pointermove', (e) => { if (!mine(e)) return; turnBy(e.clientX - grip.x, e.clientY - grip.y, FEEL * 0.8); grip.x = e.clientX; grip.y = e.clientY; });
    b.addEventListener('pointerup', (e) => { if (mine(e)) { grip = null; release(); } }); b.addEventListener('pointercancel', (e) => { if (mine(e)) { grip = null; ui.hold = null; ui.spell = null; } });
  }
  addEventListener('contextmenu', (e) => { if (e.target.id !== 'text') e.preventDefault(); });
  // 포인터 잠금이 안 되는 브라우저에서는 마우스를 누른 채 끌어 둘러보고, 스페이스로 쓴다
  let locked = false, noLock = false; const lock = () => { if (touch || noLock || manual) return; try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => { noLock = true; }); } catch { noLock = true; } };
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && mode === 'play') hold(); });
  addEventListener('mousemove', (e) => { if (mode !== 'play') return; if (locked) turnBy(e.movementX, e.movementY, 0.0024); else if (noLock && e.buttons) turnBy(e.movementX, e.movementY, 0.004); });
  addEventListener('mouseup', () => { if (!touch && ui.hold) release(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyR' && (mode === 'play' || mode === 'over')) return again(); if (mode !== 'play') return; const n = { Digit1: 'rain', Digit2: 'push', Digit3: 'pillar', Digit4: 'bolt', Digit5: 'rock' }[e.code];
    if (n) ui.spell = n; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) cast(ui.spell || 'rain'); } if (e.code === 'Escape' && !locked) hold(); if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', letGo);
  addEventListener('wheel', (e) => { if (mode !== 'play' || touch) return; const o = buttons.map(b => b.dataset.s), n = o.length; ui.spell = o[(o.indexOf(ui.spell) + (e.deltaY > 0 ? 1 : n - 1)) % n]; }, { passive: true });
  function walk() { let r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + sx, f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - sy; const c = Math.cos(view.cam.yaw), s = Math.sin(view.cam.yaw); sim.input.mx = r * c + f * s; sim.input.mz = r * s - f * c; }

  /* ---------------- 글자 ---------------- */
  let sayT = 0; const say = (m, t = 2.4) => { const h = $('hint'); if (h.textContent !== m) h.textContent = m; h.classList.add('on'); sayT = t; };
  const nums = Array.from({ length: 14 }, () => { const e = document.createElement('div'); e.className = 'num'; e.hidden = true; $('nums').append(e); return { e, t: 9 }; }); let numAt = 0; const V3 = new window.THREE.Vector3();
  function pop(e) { const n = nums[numAt = (numAt + 1) % nums.length]; const near = nums.filter(o => o !== n && o.t < 0.35 && Math.hypot(o.x - e.x, o.z - e.z) < 5).length; Object.assign(n, { t: 0, x: e.x, y: e.y + 0.4, z: e.z, up: near * 33 }); // 한꺼번에 뜨는 숫자는 위로 쌓는다
   ; n.e.textContent = e.damage; n.e.className = 'num' + ({ rock: '', bolt: ' zap', spark: ' zap big', stone: ' wind', fire: ' burn', ram: ' ram' }[e.from] ?? (e.damage >= 100 ? ' hot big' : ' hot')); n.e.hidden = false; }
  function drawNums(dt) { for (const n of nums) { if (n.t > 0.9) continue; n.t += dt; if (n.t > 0.9) { n.e.hidden = true; continue; } V3.set(n.x, n.y + n.t * 1.4, n.z).project(view.camera); n.e.hidden = V3.z > 1; n.e.style.transform = `translate(${((V3.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - V3.y) / 2 * innerHeight - n.up).toFixed(1)}px) translate(-50%, -100%)`; n.e.style.opacity = Math.min(1, (0.9 - n.t) * 4); } }
  // 이어짐: 두 가지 넘게 이어져 적을 다치게 할 때마다 가운데 위에 그 차례를 그림으로 잠깐 보여 준다
  const MARK = { 비: '#i-rain', 웅덩이: '#i-pool', 번개: '#i-bolt', 불: '#i-fire', 바람: '#i-push', 기둥: '#i-pillar', 돌: '#i-rock', 돌진: '#i-ram', 바위: '#i-rock' }, icons = (path) => path.map(p => `<svg viewBox="0 0 16 16" role="img" aria-label="${p}"><use href="${MARK[p]}"/></svg>`).join('<i></i>'); let chainT = 0, chainKey = '';
  function linked(path) { const key = path.join(); if (path.length < 2 || (chainT > 0.6 && path.length < chainKey.split(',').length)) return; if (key !== chainKey || chainT <= 0) { $('chain').innerHTML = icons(path.slice(0, 9)); chainKey = key; } chainT = 2; $('chain').hidden = false; }
  function chain(dt) { if (chainT > 0 && (chainT -= dt) <= 0) $('chain').hidden = true; }
  const told = {}; let hintT = 0;
  function guide(dt) { // 처음 몇 번만 다음에 할 일을 알려 준다
    sayT -= dt; if (sayT <= 0) $('hint').classList.remove('on'); hintT -= dt; let want = ''; const h = sim.hero, tell = (k, m, n) => { if (sayT <= 0 && hintT <= 0 && (told[k] || 0) < n) { told[k] = (told[k] || 0) + 1; hintT = 7; say(m, 3.4); } };
    const lean = sim.pillars.some(p => p.state === 'stand' && p.pre.on && p.soft > 0.5), foes = sim.foes.some(f => !f.dead && f.z > -14), stones = sim.pillars.filter(p => p.kind === 'stone' && !p.loose && p.state === 'stand').length, wetFoes = sim.foes.filter(f => !f.dead && sim.wetAt(f.x, f.z) * 1000 > R.WET.pool).length, ram = sim.foes.some(f => f.act === 'aim'), rubble = foes && sim.live.filter((l, i) => l === 2 && !sim.spent[i]).length > 5;
    if (!h.cast) { if (ram && sayT <= 0) tell('ram', '뿔멧이 겨눈다: 기둥 뒤로 가면 대신 들이받는다', 2); if (wetFoes > 1 && h.rest.bolt <= 0 && h.mana >= S.bolt.mana) { want = 'bolt'; tell('bolt', '적이 웅덩이에 모였다: 번개를 쏘면 함께 감전된다', 2); } else if (rubble && h.rest.push <= 0 && h.mana >= S.push.mana) { want = 'push'; tell('stone', '부서진 돌 곁의 적을 겨누고 등 떠밀기: 돌이 날아간다', 2); } else if (lean && foes && h.rest.push <= 0 && h.mana >= S.push.mana) { want = 'push'; tell('push', '적을 겨누고 등 떠밀기: 띠가 적 쪽으로 돈다', 2); } else if (h.rest.rain <= 0 && h.mana >= S.rain.mana && sim.t > 1 && stones > 2) { want = 'rain'; tell('rain', '기둥 사이에 소나기를 내린다', 2); } else if (stones <= 3 && h.rest.pillar <= 0 && h.mana >= S.pillar.mana) tell('pillar', '젖은 땅에 돌기둥을 세우면 스스로 넘어간다', 2); } return want;
  }
  const put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; }, SET = {}; const css = (e, k, v) => { const c = SET[k + (e.id || e.dataset.s || e.parentNode.id)]; if (c === v) return; SET[k + (e.id || e.dataset.s || e.parentNode.id)] = v; e.style.setProperty(k, v); };
  function hud(dt) {
    const h = sim.hero, D = sim.stat.dealt, want = guide(dt); css($('hp'), 'transform', `scaleX(${(h.hp / 100).toFixed(3)})`); css($('mana'), 'transform', `scaleX(${(h.mana / 100).toFixed(3)})`); put('hpN', String(Math.ceil(h.hp))); put('manaN', String(Math.floor(h.mana))); const shot = R.DIRECT.reduce((n, k) => n + D[k], 0); put('nT', String(Math.round(Object.values(D).reduce((a, b) => a + b, 0) - shot))); put('nD', String(Math.round(shot))); const w = sim.wind(); css($('breeze'), 'transform', `rotate(${(Math.atan2(w.x, -w.z) - view.cam.yaw).toFixed(2)}rad) scale(${w.k > 1 ? 1.25 : 0.9})`); chain(dt);
    const alive = sim.foes.filter(f => !f.dead).length, next = R.WAVES[sim.wave]; put('waveT', sim.opt.foes === false ? '재는 장면' : `무리 ${sim.wave}/${R.WAVES.length} · 적 ${alive}` + (next ? ` · 다음 ${Math.max(0, Math.ceil(next.at - sim.t))}초` : ` · 남은 ${Math.max(0, Math.ceil(R.ROUND - sim.t))}초`));
    for (const b of buttons) { const s = b.dataset.s, r = h.rest[s]; css(b, '--rest', S[s].rest ? (r / S[s].rest).toFixed(3) : '0'); let em = b.querySelector('em'); if (r > 0.05) { if (!em) b.append(em = document.createElement('em')); const n = String(Math.ceil(r)); if (em.textContent !== n) em.textContent = n; } else if (em) em.remove(); b.classList.toggle('sel', ui.spell === s); b.classList.toggle('poor', h.mana < S[s].mana); b.classList.toggle('nudge', want === s && ui.spell !== s && !h.rest[s]); }
    $('cross').classList.toggle('on', ui.foe >= 0); $('cast').hidden = !h.cast; if (h.cast) css($('cast').firstElementChild, 'transform', `scaleX(${Math.min(1, h.cast.t / S[h.cast.spell].cast).toFixed(3)})`); css($('hurt'), 'opacity', Math.max(0, 0.75 - h.hurt * 1.5).toFixed(2)); drawNums(dt);
  }

  /* ---------------- 측정 ---------------- */
  const M = { gap: [], sim: [], draw: [], steps: 0, stage: null, best: null, fix: false }; const clear = () => { M.gap.length = M.sim.length = M.draw.length = 0; };
  const pct = (a, q) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * q))]; }, avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, f1 = (x) => x.toFixed(1);
  const report = () => ({ fps: 1000 / (avg(M.gap) || 1), worst: M.gap.reduce((a, b) => Math.max(a, b), 0), slow: M.gap.filter(x => x > 34).length / (M.gap.length || 1) * 100, p99: pct(M.gap, 0.99), sim: avg(M.sim), simMax: M.sim.reduce((a, b) => Math.max(a, b), 0), draw: avg(M.draw), drawMax: M.draw.reduce((a, b) => Math.max(a, b), 0), n: M.gap.length });
  const lines = (r) => [`fps ${f1(r.fps)} (${r.n}장)`, `가장 느린 장 ${f1(r.worst)} ms`, `느린 1% ${f1(r.p99)} ms`, `30fps 못 넘긴 장 ${f1(r.slow)}%`, `계산 ${f1(r.sim)} / 최대 ${f1(r.simMax)} ms`, `그리기 ${f1(r.draw)} / 최대 ${f1(r.drawMax)} ms`]; let statT = 0;
  function meter(dt) { if ($('perf').hidden || (statT -= dt) > 0) return; statT = 0.5; const i = view.gl.info.render; $('stats').textContent = M.gap.length < 10 ? '재는 중…' : lines(report()).join('\n') + `\n그리기 부름 ${i.calls} · 삼각형 ${Math.round(i.triangles / 1000)}k\n해상도 ${canvas.width}×${canvas.height}` + (M.stage ? '\n붕괴 장면 재는 중…' : ''); }
  function startStage() { begin({ foes: false }, 7); sim.stage(); clear(); M.stage = { round: 0, t: 0 }; M.fix = true; view.cam.pitch = 0.2; say('비·불·번개·돌진과 기둥 넷의 붕괴를 한꺼번에 잰다', 2.5); }
  function stageTick(dt) { const s = M.stage; s.t += dt; if (s.round === 0 && s.t < 0.5) clear(); if (s.t < 6) return; if (s.round++ < 1) { s.t = 0; begin({ foes: false }, 8); sim.stage(); view.cam.pitch = 0.2; return; } M.best = { ...report(), size: `${canvas.width}×${canvas.height}` }; M.stage = null; M.fix = false; begin(); say('쟀다. 결과 복사를 누른다', 3); clear(); }
  function resultText() {
    const q = lastSum || sim.summary(), k = (d, m) => m ? (d / m).toFixed(1) : '-', a = [`비와 무너뜨리기 시험장 · 빌드 ${meta.id}`, `결과 ${HOW[q.how] || '하는 중'} · ${q.time.toFixed(0)}초 · 씨앗 ${sim.seed}`, `마력 ${q.mana}로 피해 ${Math.round(q.terrain + q.direct)} (마력 1에 ${k(q.terrain + q.direct, q.mana)})`, `무너뜨리고 이어서 ${Math.round(q.terrain)} · 직접 쏴서 ${Math.round(q.direct)}`, `소나기 ${q.casts.rain} · 등 떠밀기 ${q.casts.push} · 돌기둥 ${q.casts.pillar} · 번개 ${q.casts.bolt} · 바위 ${q.casts.rock} · 넘어간 기둥 ${q.falls} (연쇄 ${q.chains}) · 한 기둥이 덮친 적 최대 ${q.best} · 받은 피해 ${q.taken}`, '반응: ' + REACT.map(([key, name, unit]) => `${name} ${q.react[key]}${unit}`).join(' · '), `가장 긴 이어짐: ${q.route.join(' → ') || '없음'}`];
    if (M.gap.length > 30) a.push('', '[지금까지의 판]', ...lines(report())); if (M.best) a.push('', `[겹친 붕괴 장면: 비·불·번개·돌진 + 기둥 넷, ${M.best.size}]`, ...lines(M.best)); a.push('', `화면 ${innerWidth}×${innerHeight} · 배율 ${devicePixelRatio} · 그린 크기 ${canvas.width}×${canvas.height}`, navigator.userAgent); return a.join('\n');
  }
  async function copy(b) { const t = lastText = resultText(), old = b.textContent; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } e.remove(); } if (!ok && mode === 'over') { const e = $('text'); e.hidden = false; e.value = t; e.select(); } b.textContent = ok ? '복사했다' : '복사가 막혔다'; setTimeout(() => { b.textContent = old; }, 1500); }

  /* ---------------- 한 판 ---------------- */
  const REACT = [['spark', '함께 감전된 적', '마리', '#i-bolt'], ['stone', '날린 돌에 맞힘', '번', '#i-push'], ['ram', '뿔멧이 넘긴 기둥', '개', '#i-ram'], ['domino', '가장 긴 도미노', '개', '#i-pillar'], ['burn', '불붙은 적', '마리', '#i-fire'], ['doused', '비가 끈 불', '칸', '#i-rain']];
  const HOW = { won: '모두 막았다', lost: '쓰러졌다', time: '시간이 다 됐다' }; let lastSum = null;
  function begin(opt, s) { sim = new R.Sim(core, s || (seed = seed * 16807 % 2147483647 || 1), opt); view.fresh(); view.before(sim); acc = stop = 0; lastSum = null; chainT = 0; $('chain').hidden = true; letGo(); for (const n of nums) { n.t = 9; n.e.hidden = true; } show('play'); }
  function show(m) { mode = m; $('hud').hidden = m === 'load' || m === 'start'; $('start').hidden = m !== 'start' && m !== 'load'; $('pause').hidden = m !== 'pause'; $('over').hidden = m !== 'over'; }
  function again() { M.stage = null; M.fix = false; begin(); if (!touch && !locked) lock(); sound.wake(); }
  function hold() { if (mode !== 'play') return; letGo(); show('pause'); sound.hush(); }
  function over() {
    const q = lastSum = sim.summary(); q.time -= sim.endT; const top = Math.max(q.terrain, q.direct, 1); show('over'); if (locked) document.exitPointerLock(); $('text').hidden = true;
    $('how').textContent = HOW[q.how]; $('how2').textContent = `${q.time.toFixed(0)}초 · 남은 체력 ${Math.ceil(q.hp)}`; $('oT').textContent = Math.round(q.terrain); $('oD').textContent = Math.round(q.direct); $('wT').style.setProperty('--w', q.terrain / top * 100 + '%'); $('wD').style.setProperty('--w', q.direct / top * 100 + '%'); $('mT').textContent = `쓰러뜨린 적 ${q.kills.terrain}`; $('mD').textContent = `쓰러뜨린 적 ${q.kills.direct}`; $('react').innerHTML = REACT.map(([key, name, unit, id]) => `<div class="${q.react[key] ? '' : 'none'}"><svg viewBox="0 0 16 16"><use href="${id}"/></svg><b>${q.react[key]}<small>${unit}</small></b><span>${name}</span></div>`).join(''); $('route').innerHTML = q.route.length > 1 ? '<span>가장 길게 이어진 반응</span>' + icons(q.route.slice(0, 9)) : '';
    $('more').textContent = `마력 ${q.mana}로 마력 1에 피해 ${((q.terrain + q.direct) / (q.mana || 1)).toFixed(1)}. 넘어간 기둥 ${q.falls}개` + (q.chains ? `, 그중 연쇄 ${q.chains}개` : '') + (q.best ? `. 기둥 하나가 한 번에 적 ${q.best}마리를 덮쳤다.` : '.');
  }
  function events() {
    for (const e of sim.events) {
      view.event(e, sim); sound.event(e);
      if (e.type === 'hurt') { pop(e); if (e.path) linked(e.path); } if (e.type === 'land' && e.hits) stop = Math.max(stop, 0.05 + 0.02 * Math.min(3, e.hits)); // 덮친 순간 아주 잠깐 멈춘다
      if ((e.type === 'land' || e.type === 'harm') && touch && navigator.vibrate && Math.hypot((e.x ?? sim.hero.x) - sim.hero.x, (e.z ?? sim.hero.z) - sim.hero.z) < 14) try { navigator.vibrate(e.type === 'land' ? 45 : 25); } catch { /* 진동을 막은 기기 */ }
      if (e.type === 'wave') say(['적이 온다', '셋으로 갈라져 온다', '마지막 무리다'][e.n - 1], 2);
    } sim.events.length = 0;
  }
  /** dt초만큼 나아가고 그린다 */
  function frame(dt) {
    const t0 = performance.now(); let rate = 1; if (stop > 0) { stop -= dt; rate = 0.06; } if (sim.phase !== 'play' && sim.phase !== 'time' && sim.endT < 1.2) rate *= 0.55;
    acc = Math.min(acc + dt * rate, R.DT * 6); if (!pilot) { walk(); aim(ui.spell || 'rock'); } if (ui.hold === 'rock' && !sim.hero.cast && sim.hero.mana >= S.rock.mana) sim.cast('rock');
    while (acc >= R.DT - 1e-9) { acc -= R.DT; view.before(sim); if (pilot) pilot(); if (M.stage) sim.stageStep(); sim.step(); } events(); const t1 = performance.now();
    view.draw(sim, dt, clamp(acc / R.DT, 0, 1), ui); sound.tick(sim, dt, { x: sim.hero.x, z: sim.hero.z, yaw: view.cam.yaw }, window.Shapes.U.uRain.value.w); hud(dt); const t2 = performance.now(); if (M.sim.length > 3600) { M.sim.shift(); M.draw.shift(); } M.sim.push(t1 - t0); M.draw.push(t2 - t1);
    if (M.stage) stageTick(dt); else if (sim.phase !== 'play' && sim.endT > 1.3 && mode === 'play') over(); meter(dt);
  }
  let slowT = 0, pilot = null; // pilot: 촬영과 시험이 사람 대신 조작할 때만 쓴다
  function loop(now) {
    if (manual) return; requestAnimationFrame(loop); const gap = now - last; last = now; if (mode !== 'play') return; const dt = Math.min(0.1, gap / 1000); if (gap > 0 && gap < 1000) { if (M.gap.length > 3600) M.gap.shift(); M.gap.push(gap); }
    // 30fps를 못 지키면 그리는 크기를 줄인다. 재는 동안에는 그대로 둔다
    if (!M.fix && gap < 200) { slowT = clamp(slowT + (gap > 31 ? gap / 1000 : -gap / 2000), 0, 2); if (slowT > 1.5 && view.scale > 0.6) { view.scale -= 0.13; slowT = 0; fit(); } } frame(dt);
  }
  const fit = () => view.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, touch ? 1.5 : 2)); addEventListener('resize', () => view && fit());
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(); });
  $('go').onclick = () => { sound.wake(); clear(); again(); }; $('again').onclick = $('again0').onclick = again; $('resume').onclick = () => { show('play'); last = performance.now(); sound.wake(); lock(); };
  $('sound').onclick = () => { sound.wake(); sound.set(!sound.on); $('sound').textContent = sound.on ? '소리 켬' : '소리 끔'; $('sound').setAttribute('aria-pressed', sound.on); };
  $('meter').onclick = () => { const p = $('perf'); p.hidden = !p.hidden; document.body.classList.toggle('perf', !p.hidden); $('meter').setAttribute('aria-expanded', !p.hidden); clear(); statT = 0; }; $('stage').onclick = startStage; $('copy1').onclick = $('copy2').onclick = (e) => copy(e.currentTarget);

  (async () => {
    const raw = Uint8Array.from(atob($('lab-wasm').textContent), c => c.charCodeAt(0)); core = window.HouseWasmCore.makeFacade((await WebAssembly.instantiate(raw, {})).instance.exports);
    try { view = new window.RainView(canvas, { phone: touch }); } catch (e) { fail('이 브라우저에서 WebGL을 켤 수 없다.\n' + e.message); return; }
    fit(); sim = new R.Sim(core, seed); view.before(sim); view.draw(sim, 0.016, 1, ui); show('start'); $('go').disabled = false; $('go').textContent = '시작'; last = performance.now(); requestAnimationFrame(loop);
  })().catch(e => fail('불러오지 못했다: ' + e.message));
  // 자동 시험과 연속 촬영이 쓰는 손잡이. 게임은 쓰지 않는다
  window.__lab = { get sim() { return sim; }, get view() { return view; }, get mode() { return mode; }, get last() { return lastText; }, ui, M, cast, press, release, aim, frame, report, startStage, begin: (s, o) => begin(o, s), pilot(f) { pilot = f; }, manual(on) { manual = on; if (!on) { last = performance.now(); requestAnimationFrame(loop); } } };
})();
