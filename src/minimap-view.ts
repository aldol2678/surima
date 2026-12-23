/* 미니맵과 구역 지도, 화면 밖 공격의 화살표를 그린다. 셈은 minimap-rules.ts에 있다.
   땅은 처음 한 번만 그려 두고(chart) 돌려서 얹는다. 보이는 것이 바뀌지 않으면 다시 그리지 않는다 */
import M, { type Box, type Land, type Sheet } from './minimap-rules.ts';
export type Dot = { x: number; z: number };
export type Shot = {
  x: number; z: number; face: number; half: number; hidden: boolean; found: ReadonlySet<string>;
  foes: readonly (Dot & { mark: string })[]; drops: readonly (Dot & { color: string })[]; breaks: readonly (Dot & { big: boolean })[]; threats: readonly { turn: number; left: number }[];
};
export type Host = { land: Land; name: string; board: string; touch: boolean; look(): Shot; canOpen(): boolean; pause(on: boolean): void; key: string };
const PX = 3, TAU = Math.PI * 2, RIM = 5; // 땅 그림의 1 m당 점 · 나무테의 두께(px)
type Ctx = CanvasRenderingContext2D;

function makeMinimap(o: Host) {
  const { land } = o, el = (tag: string, id: string, at: HTMLElement) => { const e = document.createElement(tag); e.id = id; at.appendChild(e); return e; };
  let chart: HTMLCanvasElement | null = null, box: Box | null = null, was = '', open = false, drawn = 0, safe: { t: number; r: number; b: number; l: number } | undefined;
  const css = el('style', 'map-css', document.head); css.textContent = CSS.replace('BOARD', o.board);
  const root = el('div', 'field-map', document.body), cv = document.createElement('canvas'), page = el('div', 'zone-map', document.body), sheetCv = document.createElement('canvas'), shut = document.createElement('button'), warn = el('div', 'field-warn', document.body);
  root.appendChild(cv); root.setAttribute('role', 'button'); root.setAttribute('aria-label', '구역 지도 열기'); page.appendChild(sheetCv); page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '구역 지도'); shut.type = 'button'; shut.textContent = '✕'; shut.setAttribute('aria-label', '지도 닫기'); page.appendChild(shut);
  if (!o.touch) { const k = el('span', 'map-key', root); k.textContent = o.key; }
  const arrows = Array.from({ length: 4 }, () => { const e = document.createElement('i'); e.innerHTML = '<svg viewBox="0 0 34 26" width="34" height="26"><path d="M17 1 33 24 17 17 1 24Z" fill="#ff5a36" stroke="#1a0805" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 7 25 19 17 15.500Z" fill="#ffd9a8"/></svg>'; warn.appendChild(e); return { e, on: false }; });

  /* --- 땅 한 장 --- */
  function survey(): HTMLCanvasElement {
    const g = M.ground(land), small = document.createElement('canvas'), big = document.createElement('canvas'), c = small.getContext('2d')!, x = big.getContext('2d')!, A = M.AREA, T = M.TONE;
    small.width = g.w; small.height = g.h; const img = c.createImageData(g.w, g.h), lay = (px: Uint8ClampedArray) => { img.data.set(px); c.putImageData(img, 0, 0); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(small, 0, 0, big.width, big.height); x.restore(); };
    big.width = (A.x1 - A.x0) * PX; big.height = (A.z1 - A.z0) * PX; x.imageSmoothingEnabled = true; lay(g.px); x.setTransform(PX, 0, 0, PX, -A.x0 * PX, -A.z0 * PX); x.lineCap = x.lineJoin = 'round';
    const line = (l: Land['STREAM'], w: number, color: string) => { x.lineWidth = w; x.strokeStyle = color; x.beginPath(); l.forEach(([a, b], i) => { if (!i) { x.moveTo(a, b); return; } const n = l[i + 1]; if (n) x.quadraticCurveTo(a, b, (a + n[0]) / 2, (b + n[1]) / 2); else x.lineTo(a, b); }); x.stroke(); };
    const disc = (a: number, b: number, r: number, color: string) => { x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
    line(land.STREAM, land.STREAM_HALF * 2 + 2.2, T.streamRim); line(land.STREAM, land.STREAM_HALF * 2 + 0.6, T.stream); lay(g.lake);
    for (const p of land.PATHS) line(p, 5.4, T.pathRim); for (const p of land.PATHS) line(p, 3.6, T.path);
    for (const [a, b, r] of land.GRASS) { disc(a, b, r + 0.7, T.grassRim); disc(a, b, r, T.grass); x.strokeStyle = T.grassEar; x.lineWidth = 0.6; for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(a + i * 1.5, b + 1.2); x.lineTo(a + i * 1.5 + 0.5, b - 1.4); x.stroke(); } }
    for (const r of land.scenery().rocks) if (land.edge(r.x, r.z) < 0) { const s = Math.max(0.8, r.s * 0.82); disc(r.x, r.z, s + 0.6, T.rockRim); disc(r.x, r.z, s, T.rock); }
    return big;
  }

  /* --- 표시 --- */
  function ink(c: Ctx, name: string, x: number, y: number, dot: number) { const g = M.GLYPH[name]; if (!g) return; const n = g[0].length, x0 = Math.round(x - n * dot / 2), y0 = Math.round(y - g.length * dot / 2); g.forEach((row, j) => { for (let i = 0; i < n; i++) if (row[i] !== '.') { c.fillStyle = M.INK[row[i]]; c.fillRect(x0 + i * dot, y0 + j * dot, dot + 0.3, dot + 0.3); } }); }
  function round(c: Ctx, x: number, y: number, r: number, fill: string, rim: string, w: number) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = rim; c.stroke(); }
  // 알아챈 적은 속이 찬 붉은 점, 의심하는 적은 속이 빈 노란 고리다. 색을 가리기 어려워도 모양으로 갈린다
  function foe(c: Ctx, x: number, y: number, mark: string, k: number) { if (mark === '!') { round(c, x, y, 4.1 * k, '#ff3b24', '#1a0705', 1.6 * k); round(c, x, y, 1.2 * k, '#ffe3c8', '#ffe3c8', 0.1); } else { round(c, x, y, 3.7 * k, '#2a1c05', '#1a0f05', 3.6 * k); round(c, x, y, 3.7 * k, 'rgba(0,0,0,0)', '#ffd428', 2 * k); } }
  function gem(c: Ctx, x: number, y: number, color: string, k: number) { c.beginPath(); c.moveTo(x, y - 3.6 * k); c.lineTo(x + 3 * k, y); c.lineTo(x, y + 3.6 * k); c.lineTo(x - 3 * k, y); c.closePath(); c.fillStyle = color; c.fill(); c.lineWidth = 1.1 * k; c.strokeStyle = '#fff7e2'; c.stroke(); }
  function square(c: Ctx, x: number, y: number, big: boolean, k: number) { const s = (big ? 4.4 : 2.8) * k; c.fillStyle = '#1b130c'; c.fillRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2); c.fillStyle = big ? '#f2ead8' : '#c99a5a'; c.fillRect(x - s / 2, y - s / 2, s, s); }
  function hero(c: Ctx, x: number, y: number, turn: number, k: number) { c.save(); c.translate(x, y); c.rotate(turn); c.beginPath(); c.moveTo(0, -6.4 * k); c.lineTo(4.8 * k, 5 * k); c.lineTo(0, 2.6 * k); c.lineTo(-4.8 * k, 5 * k); c.closePath(); c.fillStyle = '#fdfdff'; c.lineJoin = 'round'; c.lineWidth = 3 * k; c.strokeStyle = '#10203a'; c.stroke(); c.fill(); c.restore(); }
  function leaf(c: Ctx, x: number, y: number) { c.save(); c.translate(x, y); round(c, 0, 0, 8.5, 'rgba(16,24,10,.88)', '#b9d95a', 1.4); c.beginPath(); c.moveTo(-4, 4); c.quadraticCurveTo(-5, -4, 4.5, -4.5); c.quadraticCurveTo(4.5, 4.500, -4, 4); c.fillStyle = '#b9d95a'; c.fill(); c.beginPath(); c.moveTo(-5, 5.4); c.lineTo(2, -2); c.lineWidth = 1.1; c.strokeStyle = '#2f3f12'; c.stroke(); c.restore(); }
  // 땅을 얹는다. 화면의 (cx, cy)에 세계의 (x, z)가 오고, face 쪽이 위다. scale: 1 m당 px
  function lay(c: Ctx, cx: number, cy: number, x: number, z: number, face: number, scale: number) { chart = chart || survey(); c.save(); c.translate(cx, cy); c.rotate(face - Math.PI); c.scale(scale / PX, scale / PX); c.imageSmoothingEnabled = true; c.drawImage(chart, -(x - M.AREA.x0) * PX, -(z - M.AREA.z0) * PX); c.restore(); }
  const PLACES = () => [...Object.entries(land.MARKS).map(([id, m]) => ({ id, name: m.name, x: m.x, z: m.z })), { id: 'stall', name: '마을 공방', x: land.STALL.x, z: land.STALL.z }];

  /* --- 미니맵 --- */
  function small(s: Shot) {
    if (!box) return; const n = box.w - RIM * 2, key = [s.x.toFixed(1), s.z.toFixed(1), s.face.toFixed(2), s.hidden, s.foes.map(f => f.mark + f.x.toFixed(1) + f.z.toFixed(1)), s.drops.map(d => d.x.toFixed(1) + d.z.toFixed(1)), s.breaks.length, n].join(); if (key === was) return; was = key; drawn++;
    const dpr = Math.min(3, window.devicePixelRatio || 1), W = Math.round(n * dpr); if (cv.width !== W) cv.width = cv.height = W; const c = cv.getContext('2d')!, R = M.RADIUS, mid = n / 2, k = n / 78, at = (x: number, z: number) => M.place(s, s.face, x, z, R);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = 'rgb(' + M.TONE.wood.join() + ')'; c.fillRect(0, 0, n, n); lay(c, mid, mid, s.x, s.z, s.face, mid / R);
    // 내가 보는 폭
    c.beginPath(); c.moveTo(mid, mid); c.arc(mid, mid, mid * 0.62, -Math.PI / 2 - s.half, -Math.PI / 2 + s.half); c.closePath(); const glow = c.createRadialGradient(mid, mid, 2, mid, mid, mid * 0.62); glow.addColorStop(0, 'rgba(255,255,255,.42)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = glow; c.fill();
    for (const b of s.breaks) { const p = at(b.x, b.z); if (!p.out) square(c, mid + p.right * mid, mid - p.up * mid, b.big, 0.82 * k); }
    for (const m of PLACES()) { const p = at(m.x, m.z), q = M.pull(p, 0.87); c.globalAlpha = p.out ? 0.85 : 1; ink(c, m.id, mid + q.right * mid, mid - q.up * mid, (p.out ? 0.85 : 1.25) * k); c.globalAlpha = 1; }
    for (const d of s.drops) { const p = at(d.x, d.z); if (!p.out) gem(c, mid + p.right * mid, mid - p.up * mid, d.color, 0.9 * k); }
    hero(c, mid, mid, 0, k); for (const f of s.foes) { const p = at(f.x, f.z); if (!p.out) foe(c, mid + p.right * mid, mid - p.up * mid, f.mark, k); }
    if (s.hidden) leaf(c, 11, n - 11);
  }

  /* --- 구역 지도 --- */
  function large(s: Shot) {
    const w = innerWidth, h = innerHeight, S: Sheet = M.sheet(w, h, safe), dpr = Math.min(3, window.devicePixelRatio || 1), c = sheetCv.getContext('2d')!, m = S.map, A = M.AREA, X = (A.x0 + A.x1) / 2, Z = (A.z0 + A.z1) / 2, cx = m.x + m.w / 2, cy = m.y + m.h / 2, k = m.w > 420 || m.h > 520 ? 1.35 : 1.1;
    const at = (x: number, z: number) => { const p = M.place({ x: X, z: Z }, S.face, x, z, 1); return [cx + p.right * S.scale, cy - p.up * S.scale] as const; };
    sheetCv.width = Math.round(w * dpr); sheetCv.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = '#150a05'; c.fillRect(m.x - 6, m.y - 6, m.w + 12, m.h + 12); c.fillStyle = '#b98a42'; c.fillRect(m.x - 4, m.y - 4, m.w + 8, m.h + 8); c.fillStyle = '#150a05'; c.fillRect(m.x - 2, m.y - 2, m.w + 4, m.h + 4);
    c.save(); c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip(); lay(c, cx, cy, X, Z, S.face, S.scale); c.restore();
    for (const b of s.breaks) { const [x, y] = at(b.x, b.z); square(c, x, y, b.big, 0.75 * k); }
    for (const d of s.drops) { const [x, y] = at(d.x, d.z); gem(c, x, y, d.color, k); }
    const font = (size: number, bold = 800) => { c.font = `${bold} ${size}px ${getComputedStyle(document.body).fontFamily}`; }, write = (t: string, x: number, y: number, align: CanvasTextAlign = 'left', color = '#fff3da') => { c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(16,8,4,.92)'; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); };
    for (const p of PLACES()) { const [x, y] = at(p.x, p.z); ink(c, p.id, x, y, 1.9 * k); font(13); const t = p.id === 'stall' || s.found.has(p.id) ? p.name : '?', half = c.measureText(t).width / 2 + 4, mid = Math.max(m.x + half, Math.min(m.x + m.w - half, x)), low = y + 9 * k + 9, high = Math.max(m.y + 10, y - 9 * k - 9);
      const busy = (row: number) => [s, ...s.foes].filter(o => { const [a, b] = at(o.x, o.z); return Math.abs(a - mid) < half + 9 * k && Math.abs(b - row) < 8 + 9 * k; }).length; write(t, mid, busy(low) > busy(high) ? high : low, 'center'); } // 나와 적이 이름을 덮으면 그림 위에 적는다
    for (const f of s.foes) { const [x, y] = at(f.x, f.z); foe(c, x, y, f.mark, 1.15 * k); }
    { const [x, y] = at(s.x, s.z), f = M.place({ x: 0, z: 0 }, S.face, Math.sin(s.face), Math.cos(s.face), 1); round(c, x, y, 11 * k, 'rgba(255,255,255,.22)', 'rgba(255,255,255,.75)', 1.3); hero(c, x, y, Math.atan2(f.right, f.up), 1.25 * k); }
    font(20, 900); write(o.name, S.title.x, S.title.y + S.title.h / 2 + 1);
    const rows: [string, (x: number, y: number) => void][] = [['나', (x, y) => hero(c, x, y, 0, 1.1)], ['알아챈 적', (x, y) => foe(c, x, y, '!', 1.2)], ['의심하는 적', (x, y) => foe(c, x, y, '?', 1.2)], ['주울 것', (x, y) => gem(c, x, y, '#ffd15c', 1.2)], ['부술 수 있는 것', (x, y) => { square(c, x - 4, y, true, 1.2); square(c, x + 5, y, false, 1.2); }], ['숨을 풀숲과 바위', (x, y) => { round(c, x - 4, y, 4, M.TONE.grass, M.TONE.grassRim, 1.4); round(c, x + 6, y, 3.4, M.TONE.rock, M.TONE.rockRim, 1.4); }]];
    const G = S.legend, cols = S.column ? 1 : 2, rh = S.column ? Math.min(32, (G.h - 34) / rows.length) : G.h / 3, cw = G.w / cols; font(14, 700); rows.forEach(([t, f], i) => { const x = G.x + (i % cols) * cw + 14, y = G.y + (Math.floor(i / cols) + 0.5) * rh; f(x, y); write(t, x + 18, y + 1); });
    if (S.column) { font(12, 600); write('모르는 적은 보이지 않는다', G.x, G.y + rows.length * rh + 18, 'left', '#cbb48c'); }
    Object.assign(shut.style, { left: S.close.x + 'px', top: S.close.y + 'px', width: S.close.w + 'px', height: S.close.h + 'px' });
  }
  function toggle(on = !open, resume = true) {
    if (on === open || on && !o.canOpen()) return; open = on; page.classList.toggle('on', on); if (on) { o.pause(true); large(o.look()); } else if (resume) o.pause(false);
  }

  /* --- 화면 밖 공격 --- */
  function point(list: Shot['threats']) {
    arrows.forEach((a, i) => {
      const t = list[i]; if (!t) { if (a.on) { a.on = false; a.e.className = ''; } return; }
      const p = M.arrow(t.turn, innerWidth, innerHeight), k = 1 + 0.45 * Math.max(0, 1 - t.left / 0.5); if (!a.on) { a.on = true; a.e.className = 'on'; } a.e.style.transform = `translate(${(p.x - 17).toFixed(1)}px,${(p.y - 13).toFixed(1)}px) rotate(${p.turn.toFixed(3)}rad) scale(${k.toFixed(2)})`;
    });
  }

  /* --- 손과 글쇠 ---
     누른 손가락이 떼어지는 순간에 연다. click에 기대지 않는다: 다른 손가락이 조이스틱에 있으면 브라우저가 click을 보내지 않는다 */
  let finger: number | null = null; const eat = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  // 닫기 단추 밑에는 일시정지 단추가 있다. 손을 떼면 지도가 먼저 사라지고 뒤늦은 click이 그 단추를 누르므로, 터치에서 click이 생기지 않게 한다
  for (const at of [root, page]) for (const k of ['touchstart', 'touchend'] as const) at.addEventListener(k, eat, { passive: false });
  root.addEventListener('pointerdown', (e) => { eat(e); finger = e.pointerId; }); root.addEventListener('pointerup', (e) => { eat(e); if (finger === e.pointerId) toggle(true); finger = null; }); root.addEventListener('pointercancel', () => { finger = null; });
  let tap: number | null = null; page.addEventListener('pointerdown', (e) => { eat(e); tap = e.pointerId; }); page.addEventListener('pointerup', (e) => { eat(e); if (tap === e.pointerId) toggle(false); tap = null; }); page.addEventListener('pointercancel', () => { tap = null; });
  // 마우스를 붙잡은 채 열려 있으면 본체가 마우스를 시점과 시전으로 읽는다. 먼저 받아서 막고, 누르면 닫는다
  window.addEventListener('mousemove', (e) => { if (open) e.stopImmediatePropagation(); }, true); for (const k of ['mousedown', 'mouseup'] as const) window.addEventListener(k, (e) => { if (!open) return; e.stopImmediatePropagation(); if (k === 'mousedown' && !o.touch && document.pointerLockElement) toggle(false); }, true); window.addEventListener('wheel', (e) => { if (open) e.stopImmediatePropagation(); }, true);
  window.addEventListener('keydown', (e) => { if (!box) return; if (open && (e.code === 'Escape' || e.code === 'KeyM')) { e.stopImmediatePropagation(); if (!e.repeat) toggle(false); } else if (e.code === 'KeyM' && !e.repeat) toggle(true); }, true);
  document.addEventListener('pointerlockchange', () => { if (open && !document.pointerLockElement) toggle(false, false); }); // 고정이 풀리면 본체가 멈춤 화면을 띄운다
  return {
    get open() { return open; }, get drawn() { return drawn; }, get box() { return box; }, toggle,
    place(b: Box | null, edge?: typeof safe) { box = b; safe = edge; was = ''; if (!b) { toggle(false, false); point([]); root.classList.remove('on'); return; } root.classList.add('on'); Object.assign(root.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); if (open) large(o.look()); },
    frame(s: Shot) { if (!box) return; if (!open) small(s); point(open ? [] : s.threats); },
  };
}

const CSS = `
  #field-map { position: fixed; z-index: 15; display: none; box-sizing: border-box; border: ${RIM}px solid transparent; border-image: BOARD 40 fill / ${RIM}px stretch; image-rendering: pixelated; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; }
  body.playing #field-map.on { display: block; } body.shopping #field-map { display: none !important; } #field-map canvas { display: block; width: 100%; height: 100%; image-rendering: auto; } #field-map:active { filter: brightness(1.15); }
  #map-key { position: absolute; right: 3px; bottom: 3px; font-size: 11px; line-height: 15px; font-weight: 800; padding: 0 5px; color: #ffeccb; background: rgba(28,16,10,.85); border: 1px solid #8a6a3c; }
  #zone-map { position: fixed; inset: 0; z-index: 60; display: none; background: rgba(17,11,8,.9); touch-action: none; } #zone-map.on { display: block; } #zone-map canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  #zone-map button { position: absolute; padding: 0; font-family: inherit; font-size: 20px; font-weight: 900; line-height: 1; color: #ffeccb; background: #3a2417; border: 2px solid #b98a42; cursor: pointer; }
  #field-warn { position: fixed; inset: 0; z-index: 9; pointer-events: none; } #field-warn i { position: absolute; left: 0; top: 0; width: 34px; height: 26px; opacity: 0; transition: opacity .12s; } #field-warn i.on { opacity: 1; } #field-warn svg { display: block; filter: drop-shadow(0 0 5px rgba(255,70,30,.75)); }
  body:not(.playing) #field-warn, body.shopping #field-warn { display: none; }
`;
export default { makeMinimap };
