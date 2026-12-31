/* 미니맵과 구역 지도, 길찾기의 선과 깃발, 화면 밖 공격의 화살표를 그린다. 셈은 minimap-rules.ts와 route-rules.ts에 있다.
   땅은 처음 한 번만 그려 두고(chart) 돌려서 얹는다. 보이는 것이 바뀌지 않으면 다시 그리지 않는다 */
import M, { type Area, type Box, type Land, type Sheet } from './minimap-rules.ts';
import WorldRules from './world-rules.ts';
import RouteRules, { type Flow, type Grid, type Spot } from './route-rules.ts';
import MageTowerRules from './mage-tower-rules.ts';
export type Dot = { x: number; z: number };
export type Shot = {
  x: number; z: number; face: number; half: number; hidden: boolean; found: ReadonlySet<string>;
  foes: readonly (Dot & { mark: string })[]; drops: readonly (Dot & { color: string })[]; breaks: readonly (Dot & { big: boolean })[]; threats: readonly { turn: number; left: number }[];
};
export type Host = { land: Land; seen(): readonly string[]; forestSeen?(): readonly string[]; touch: boolean; look(): Shot; canOpen(): boolean; pause(on: boolean, rest?: boolean): void; say(text: string): void; home: { no(): string; go(): void } };
export type Goal = Spot & { id: string; name: string; near?: number };
const PX = 3, TAU = Math.PI * 2, RIM = 1; // 땅 그림의 1 m당 점 · 테두리 두께(px)
type Ctx = CanvasRenderingContext2D;

function makeMinimap(o: Host) {
  const { land } = o, el = (tag: string, id: string, at: HTMLElement) => { const e = document.createElement(tag); e.id = id; at.appendChild(e); return e; };
  let chart: HTMLCanvasElement | null = null, paper: HTMLCanvasElement | null = null, box: Box | null = null, was = '', open = false, drawn = 0, safe: { t: number; r: number; b: number; l: number } | undefined;
  const css = el('style', 'map-css', document.head); css.textContent = CSS;
  const root = el('div', 'field-map', document.body), cv = document.createElement('canvas'), page = el('section', 'zone-map', document.body), warn = el('div', 'field-warn', document.body); page.className = 'jn-ui';
  root.appendChild(cv); root.setAttribute('role', 'button'); root.setAttribute('aria-label', '구역 지도 열기'); page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', '구역 지도');
  page.innerHTML = `<h2></h2><button type="button" id="zm-x" data-map="shut" aria-label="지도 닫기"><i class="px px-x"></i></button><div id="zm-paper"></div><canvas></canvas><button type="button" id="zm-world" class="jn-btn" data-map="world"></button><aside id="zm-info" class="jn-slip" aria-live="polite"></aside>`;
  const sheetCv = page.querySelector('canvas') as HTMLCanvasElement, sheetEl = page.querySelector('#zm-paper') as HTMLElement, shut = page.querySelector('#zm-x') as HTMLElement, title = page.querySelector('h2') as HTMLElement, info = page.querySelector('#zm-info') as HTMLElement, knob = page.querySelector('#zm-world') as HTMLElement; let laid: Sheet | null = null, far = false; // far: 한 걸음 물러난 월드맵
  const keyEl = o.touch ? null : el('span', 'map-key', root), keys = () => { if (keyEl) keyEl.textContent = Settings.key('map'); }; keys(); Settings.hear(keys);
  const arrows = Array.from({ length: 4 }, () => { const e = document.createElement('i'); e.innerHTML = '<svg viewBox="0 0 34 26" width="34" height="26"><path d="M17 1 33 24 17 17 1 24Z" fill="#ff5a36" stroke="#1a0805" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 7 25 19 17 15.500Z" fill="#ffd9a8"/></svg>'; warn.appendChild(e); return { e, on: false }; });

  // 지도에서는 가게 사이가 10m뿐이다. 눌러야 할 표지는 실제 대화 자리의 양쪽으로 벌린다.
  const shops = land.TRADERS.map(t => {
    const button = el('button', '', page) as HTMLButtonElement;
    button.type = 'button';
    button.className = 'zm-trader';
    button.dataset.map = t.id;
    button.setAttribute('aria-label', t.title + ' · ' + t.name + ' 길 찾기');
    const icon = document.createElement('canvas');
    icon.width = icon.height = 44;
    button.append(icon, t.title);
    ink(icon.getContext('2d')!, t.id, 22, 22, 4);
    return { ...t, button };
  });
  const trader = (id: string) => shops.find(t => t.id === id);
  /* --- 땅 한 장 --- */
  function survey(): HTMLCanvasElement {
    const g = M.ground(land), small = document.createElement('canvas'), big = document.createElement('canvas'), c = small.getContext('2d')!, x = big.getContext('2d')!, A = M.WORLD, T = M.TONE;
    small.width = g.w; small.height = g.h; const img = c.createImageData(g.w, g.h), lay = (px: Uint8ClampedArray) => { img.data.set(px); c.putImageData(img, 0, 0); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(small, 0, 0, big.width, big.height); x.restore(); };
    big.width = (A.x1 - A.x0) * PX; big.height = (A.z1 - A.z0) * PX; x.imageSmoothingEnabled = true; lay(g.px); x.setTransform(PX, 0, 0, PX, -A.x0 * PX, -A.z0 * PX); x.lineCap = x.lineJoin = 'round';
    const line = (l: Land['STREAM'], w: number, color: string) => { x.lineWidth = w; x.strokeStyle = color; x.beginPath(); l.forEach(([a, b], i) => { if (!i) { x.moveTo(a, b); return; } const n = l[i + 1]; if (n) x.quadraticCurveTo(a, b, (a + n[0]) / 2, (b + n[1]) / 2); else x.lineTo(a, b); }); x.stroke(); };
    const disc = (a: number, b: number, r: number, color: string) => { x.fillStyle = color; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
    line(land.STREAM, land.STREAM_HALF * 2 + 2.2, T.streamRim); line(land.RIVER, land.RIVER_HALF * 2 + 2.2, T.streamRim); line(land.STREAM, land.STREAM_HALF * 2 + 0.6, T.stream); line(land.RIVER, land.RIVER_HALF * 2 + 0.6, T.stream); lay(g.lake);
    for (const p of land.PATHS) line(p, 5.4, T.pathRim); for (const p of land.PATHS) line(p, 3.6, T.path);
    for (const [a, b, r] of land.GRASS) { disc(a, b, r + 0.7, T.grassRim); disc(a, b, r, T.grass); x.strokeStyle = T.grassEar; x.lineWidth = 0.6; for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(a + i * 1.5, b + 1.2); x.lineTo(a + i * 1.5 + 0.5, b - 1.4); x.stroke(); } }
    for (const r of land.scenery().rocks) if (land.edge(r.x, r.z) < 0) { const s = Math.max(0.8, r.s * 0.82); disc(r.x, r.z, s + 0.6, T.rockRim); disc(r.x, r.z, s, T.rock); }
    return big;
  }

  // 양피지 지도. 점 하나가 1 m이고 번지지 않게 키워 쓴다
  function drawPaper(): HTMLCanvasElement {
    const T = M.PAPER, A = M.WORLD, g = M.ground(land, T), c = document.createElement('canvas'), low = document.createElement('canvas'), x = c.getContext('2d')!, y = low.getContext('2d')!; c.width = low.width = g.w; c.height = low.height = g.h;
    const img = y.createImageData(g.w, g.h), lay = (px: Uint8ClampedArray) => { img.data.set(px); y.putImageData(img, 0, 0); x.drawImage(low, 0, 0); }, dot = (a: number, b: number, w: number, h: number, color: string) => { x.fillStyle = color; x.fillRect(Math.round(a - A.x0 - w / 2), Math.round(b - A.z0 - h / 2), w, h); };
    lay(g.px); const line = (l: Land['STREAM'], w: number, color: string, gap = 0) => { for (let i = 1, run = 0; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.ceil(Math.hypot(c - a, d - b)); for (let k = 0; k < n; k++, run++) if (!gap || run % (gap * 2) < gap) dot(a + (c - a) * k / n, b + (d - b) * k / n, w, w, color); } };
    line(land.STREAM, 6, T.streamRim); line(land.RIVER, 8, T.streamRim); line(land.STREAM, 4, T.stream); line(land.RIVER, 6, T.stream); lay(g.lake); for (const p of land.PATHS) line(p, 3, T.path, 4);
    for (const [a, b, r] of land.GRASS) { x.fillStyle = T.grass; x.beginPath(); x.arc(a - A.x0, b - A.z0, r, 0, TAU); x.fill(); for (let i = -1; i <= 1; i++) dot(a + i * 3, b, 1, 3, T.grassEar); }
    const S = land.scenery(); for (const r of S.rocks) if (land.edge(r.x, r.z) < 0 && r.s > 0.9) { const n = Math.max(2, Math.round(r.s * 1.5)); dot(r.x, r.z, n, n, T.rock); }
    S.trees.forEach((t, i) => { const d = land.edge(t.x, t.z); if (d > 1 && i % 3 || d > 40) return; dot(t.x, t.z, 1, 2, T.trunk); const crown = land.regionAt?.(t.x, t.z).id === 'forest' ? '#b96818' : T.tree; dot(t.x, t.z - 2, 5, 2, crown); dot(t.x, t.z - 4, 3, 2, crown); }); return c;
  }

  /* --- 길찾기 ---
     깃발은 한 번에 하나. 길은 처음 깃발을 꽂을 때 땅을 한 번 살펴 두고, 그 뒤로는 발밑의 숫자만 따라간다 */
  const forestLocked = () => !!land.forestEnabled && !land.world.forestOpen;
  const lockedAt = (x:number,z:number) => forestLocked() && x < -70 && z>=221 && z<=292;
  let grid: Grid | null = null, gridKey = '', gridObstacles = '', goal: Goal | null = null, flow: Flow | null = null, trail: { points: Spot[]; length: number } | null = null, trailAt: Spot | null = null;
  // near가 있는 깃발(기록판, 물때 돌)은 그만큼 다가가야 닿은 것이고, 길도 칸의 끝이 아니라 그 물건까지 잇는다
  const lead = (f: Flow, to: Goal, x: number, z: number) => { const t = RouteRules.path(f, x, z); if (t && to.near) { const e = t.points[t.points.length - 1]; t.points.push({ x: to.x, z: to.z }); t.length += Math.hypot(to.x - e.x, to.z - e.z); } return t; };
  let previous: Goal | null = null;
  function navigate(id: string): boolean {
    const t = trader(id);
    return !!t && go({ id:t.id, x:t.x, z:t.z, name:t.title, near:t.r });
  }
  // 상점 방문 중에도 원래 꽂은 의뢰 깃발을 기억한다. 새 목적지를 직접 고르면 그쪽을 따른다.
  function finish() {
    const restore = previous;
    go(null);
    if (restore) go(restore);
  }
  function go(to: Goal | null): boolean {
    if (!to) { previous = null; goal = flow = trail = trailAt = null; was = ''; return true; }
    if (lockedAt(to.x, to.z)) return false;
    const state = land.routeState?.();
    const key = JSON.stringify([M.WORLD, land.PATHS, land.world.open, land.world.forestOpen, land.forestEnabled, state?.terrain]);
    if (!grid || !state || gridKey !== key || gridObstacles !== state.obstacles) {
      const ground = { ...land, AREA: M.WORLD };
      grid = state ? RouteRules.survey(ground, { version: state.terrain, lockedAt })
        : RouteRules.survey({ ...ground, edge: (x, z) => lockedAt(x, z) ? 99 : land.edge(x, z) });
      gridKey = key;
      gridObstacles = state?.obstacles ?? '';
    }
    const f = RouteRules.toward(grid, to.x, to.z), me = o.look(), t = f && lead(f, to, me.x, me.z);
    if (!f || !t) return false;
    if (!trader(to.id)) previous = null;
    else if (goal && !trader(goal.id)) previous = goal;
    goal = to; flow = f; trail = t; trailAt = { x: me.x, z: me.z }; was = ''; return true;
  }
  function follow(x: number, z: number) {
    if (!goal || !flow) return; if (!trailAt || Math.hypot(trailAt.x - x, trailAt.z - z) > 1) { trail = lead(flow, goal, x, z) || trail; trailAt = { x, z }; was = ''; }
    const d = Math.hypot(goal.x - x, goal.z - z); if (trail && (goal.near ? d < goal.near : Math.min(trail.length, d) < 6)) { const n = goal.name; finish(); o.say(n === '깃발' ? '깃발에 닿았다' : `${n}에 닿았다`); }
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
  function lay(c: Ctx, cx: number, cy: number, x: number, z: number, face: number, scale: number) { chart = chart || survey(); c.save(); c.translate(cx, cy); c.rotate(face - Math.PI); c.scale(scale / PX, scale / PX); c.imageSmoothingEnabled = true; c.drawImage(chart, -(x - M.WORLD.x0) * PX, -(z - M.WORLD.z0) * PX); c.restore(); }
  const glyphOf = (id: string) => id === 'forest' ? 'tree' : id;
  const places: Goal[] = [...Object.entries(land.MARKS).map(([id, m]) => ({ id, name: m.name, x: m.x, z: m.z })), { id: 'stall', name: '마을 공방', x: land.STALL.x, z: land.STALL.z }];
  // 공방과 마탑은 따로 찾아간다. 탑의 중심은 산 속이므로 걷는 땅의 문에 깃발을 꽂는다.
  if (MageTowerRules.state.on) {
    const { x, z, near } = MageTowerRules.GATE;
    places.push({ id:'tower', name:'마탑 층계 문', x, z, near });
  }
  // 숲 구역 지도에서는 숲 전체를 가리키는 나무 대신 관찰·사냥·도전 장소를 구분한다.
  const habitats: Goal[] = [];
  if (land.forestEnabled && land.FOREST_BOSS && land.FOREST_PACKS) {
    const {x,z} = land.FOREST_BOSS;
    habitats.push({id:'ancient', name:'고목 빈터', x, z, near:9});
    for (const pack of land.FOREST_PACKS) {
      const bee = pack.kinds.includes('isle-049');
      const name = bee ? '뒤영벌' : pack.kinds.includes('isle-027') ? '왕관박쥐' : pack.kinds.includes('isle-028') ? '잎날사마귀' : '다람쥐';
      habitats.push({id: bee ? 'pollen' : 'paw', name, x:pack.x, z:pack.z});
    }
  }
  const markers = (a: Area) => a === M.AREAS.forest && !forestLocked() ? habitats : places;

  /* --- 미니맵 --- */
  function small(s: Shot) {
    if (!box) return; const n = box.w - RIM * 2, key = [s.x.toFixed(1), s.z.toFixed(1), s.face.toFixed(2), s.hidden, s.foes.map(f => f.mark + f.x.toFixed(1) + f.z.toFixed(1)), s.drops.map(d => d.x.toFixed(1) + d.z.toFixed(1)), s.breaks.length, goal ? goal.x + goal.z : '', n].join(); if (key === was) return; was = key; drawn++;
    const dpr = Math.min(3, window.devicePixelRatio || 1), W = Math.round(n * dpr); if (cv.width !== W) cv.width = cv.height = W; const c = cv.getContext('2d')!, R = M.RADIUS, mid = n / 2, k = n / 78, at = (x: number, z: number) => M.place(s, s.face, x, z, R);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = 'rgb(' + M.TONE.wood.join() + ')'; c.fillRect(0, 0, n, n); lay(c, mid, mid, s.x, s.z, s.face, mid / R);
    // 내가 보는 폭
    c.beginPath(); c.moveTo(mid, mid); c.arc(mid, mid, mid * 0.62, -Math.PI / 2 - s.half, -Math.PI / 2 + s.half); c.closePath(); const glow = c.createRadialGradient(mid, mid, 2, mid, mid, mid * 0.62); glow.addColorStop(0, 'rgba(255,255,255,.42)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = glow; c.fill();
    if (trail) { c.beginPath(); trail.points.forEach((q, i) => { const p = at(q.x, q.z); if (i) c.lineTo(mid + p.right * mid, mid - p.up * mid); else c.moveTo(mid, mid); }); c.lineJoin = c.lineCap = 'round'; c.lineWidth = 4.4 * k; c.strokeStyle = '#3d2205'; c.stroke(); c.lineWidth = 2.2 * k; c.strokeStyle = '#ffd34d'; c.stroke(); }
    for (const b of s.breaks) { const p = at(b.x, b.z); if (!p.out) square(c, mid + p.right * mid, mid - p.up * mid, b.big, 0.82 * k); }
    for (const m of places) { const p = at(m.x, m.z), q = M.pull(p, 0.87); c.globalAlpha = p.out ? 0.85 : 1; ink(c, glyphOf(m.id), mid + q.right * mid, mid - q.up * mid, (p.out ? 0.85 : 1.25) * k); c.globalAlpha = 1; }
    for (const t of shops) {
      const p = at(t.x, t.z);
      if (p.out && goal?.id !== t.id) continue;
      const q = M.pull(p, .84);
      const x = mid+q.right*mid, y = mid-q.up*mid;
      round(c,x,y,5.5*k,t.id==='merchant'?'#693506':'#112c45',goal?.id===t.id?'#fff4b9':'#2f1b0a',k);
      ink(c,t.id,x,y,1.03*k);
    }
    for (const d of s.drops) { const p = at(d.x, d.z); if (!p.out) gem(c, mid + p.right * mid, mid - p.up * mid, d.color, 0.9 * k); }
    if (goal && !trader(goal.id)) { const q = M.pull(at(goal.x, goal.z), 0.84); ink(c, 'flag', mid + q.right * mid, mid - q.up * mid - 3 * k, 1.5 * k); }
    hero(c, mid, mid, 0, k); for (const f of s.foes) { const p = at(f.x, f.z); if (!p.out) foe(c, mid + p.right * mid, mid - p.up * mid, f.mark, k); }
    if (s.hidden) leaf(c, 11, n - 11);
  }

  /* --- 구역 지도 --- */
  const LEGEND: [string, (c: Ctx) => void][] = [['나', (c) => hero(c, 11, 11, 0, 1.1)], ['알아챈 적', (c) => foe(c, 11, 11, '!', 1.2)], ['의심하는 적', (c) => foe(c, 11, 11, '?', 1.2)], ['주울 것', (c) => gem(c, 11, 11, '#ffd15c', 1.3)], ['부술 것', (c) => { square(c, 7, 11, true, 1.3); square(c, 16, 11, false, 1.3); }], ['숨을 풀숲', (c) => round(c, 11, 11, 6, M.PAPER.grass, M.PAPER.grassEar, 1.6)]];
  function large(s: Shot) {
    const zone = land.regionAt?.(s.x,s.z) ?? land.zoneOf(s.z), A: Area = far ? M.WORLD : M.AREAS[zone.id], w = innerWidth, h = innerHeight, S: Sheet = laid = M.sheet(w, h, safe, A), dpr = Math.min(3, window.devicePixelRatio || 1), c = sheetCv.getContext('2d')!, m = S.map, X = (A.x0 + A.x1) / 2, Z = (A.z0 + A.z1) / 2, cx = m.x + m.w / 2, cy = m.y + m.h / 2, k = m.w > 420 || m.h > 520 ? 1.35 : 1.1;
    const at = (x: number, z: number) => { const p = M.place({ x: X, z: Z }, S.face, x, z, 1); return [cx + p.right * S.scale, cy - p.up * S.scale] as const; }, seat = (e: HTMLElement, b: Box, grow = 0) => Object.assign(e.style, { left: b.x - grow + 'px', top: b.y - grow + 'px', width: b.w + grow * 2 + 'px', height: b.h + grow * 2 + 'px' });
    seat(sheetEl, m, 9); seat(shut, S.close); seat(title, S.title); seat(info, S.legend); seat(knob, S.world); title.textContent = far ? '월드맵' : zone.name; knob.textContent = far ? '구역 지도' : '월드맵'; page.setAttribute('aria-label', far ? '월드맵' : '구역 지도'); info.className = 'jn-slip' + (S.column ? ' tall' : '');
    sheetCv.width = Math.round(w * dpr); sheetCv.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    paper = paper || drawPaper(); c.save(); c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip(); c.translate(cx, cy); c.rotate(S.face - Math.PI); c.scale(S.scale, S.scale); c.imageSmoothingEnabled = false; c.drawImage(paper, -(X - M.WORLD.x0), -(Z - M.WORLD.z0)); if (far) veil(c); c.restore(); if (far) zones(c, at, m, k);
    // 확대 지도 밖으로 이어지는 마을 귀환 경로와 적·전리품 표시는 종이 바깥에서 자른다.
    c.save(); c.beginPath(); c.rect(m.x, m.y, m.w, m.h); c.clip();
    if (A === M.AREAS.forest && land.FOREST_BOSS) {
      const a = land.FOREST_BOSS, [x, y] = at(a.x, a.z);
      c.save(); c.setLineDash([4,4]);
      round(c, x, y, a.challenge * S.scale, 'rgba(164,61,26,.12)', '#913915', 1.6);
      c.restore();
    }
    if (trail) { c.beginPath(); trail.points.forEach((q, i) => { const [x, y] = at(q.x, q.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.lineJoin = 'round'; c.lineCap = 'butt'; c.lineWidth = 3 * k; c.strokeStyle = '#a32018'; c.setLineDash([6 * k, 4 * k]); c.stroke(); c.setLineDash([]); }
    for (const b of s.breaks) { const [x, y] = at(b.x, b.z); square(c, x, y, b.big, 0.75 * k); }
    for (const d of s.drops) { const [x, y] = at(d.x, d.z); gem(c, x, y, d.color, k); }
    c.font = '700 12px JnTitle, sans-serif'; const write = (t: string, x: number, y: number) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#ecd09a'; c.strokeText(t, x, y); c.fillStyle = '#3b1d0a'; c.fillText(t, x, y); };
    for (const p of markers(A)) { const [x, y] = at(p.x, p.z); if (x < m.x || y < m.y || x > m.x + m.w || y > m.y + m.h) continue; const grove = A === M.AREAS.forest;
      ink(c, glyphOf(p.id), x, y, (grove ? 1.6 : far ? 1.3 : 1.9) * k);
      if (far || grove && p.id === 'paw' && S.scale < 5) continue; const t = nameOf(p, s), half = c.measureText(t).width / 2 + 4, mid = Math.max(m.x + half, Math.min(m.x + m.w - half, x)), low = y + 9 * k + 8, high = Math.max(m.y + 10, y - 9 * k - 8);
      const busy = (row: number) => [s, ...s.foes].filter(o => { const [a, b] = at(o.x, o.z); return Math.abs(a - mid) < half + 9 * k && Math.abs(b - row) < 8 + 9 * k; }).length; write(t, mid, busy(low) > busy(high) ? high : low); } // 나와 적이 이름을 덮으면 그림 위에 적는다
    for (const t of shops) {
      const [x,y] = at(t.x,t.z);
      t.button.hidden = t.z<A.z0 || t.z>A.z1;
      if (t.button.hidden) continue;
      // 세로 지도는 좌우, 가로 지도는 위아래로 나누고 양피지의 대화 지점까지 선으로 잇는다.
      const dir = t.id === 'merchant' ? -1 : 1;
      const bx = S.column ? Math.max(m.x+48,x) : Math.max(56,Math.min(w-56,x+dir*73));
      const by = S.column ? Math.max(S.world.y+S.world.h+25,Math.min(m.y+m.h-22,y+dir*62)) : y;
      seat(t.button,{x:bx-47,y:by-22,w:94,h:44});
      t.button.setAttribute('aria-pressed',String(goal?.id===t.id));
      c.save(); c.beginPath(); c.moveTo(x,y); c.lineTo(bx,by);
      c.strokeStyle = '#452507'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = '#ffdd90'; c.lineWidth = 1; c.stroke(); c.restore();
      round(c,x,y,3,t.id==='merchant'?'#ffe178':'#a7e9ff','#442404',1.5);
    }
    for (const f of s.foes) { const [x, y] = at(f.x, f.z); foe(c, x, y, f.mark, 1.15 * k); }
    if (goal) { const [x, y] = at(goal.x, goal.z); ink(c, 'flag', x + 4 * k, y - 7 * k, 2.2 * k); }
    { const [x, y] = at(s.x, s.z), f = M.place({ x: 0, z: 0 }, S.face, Math.sin(s.face), Math.cos(s.face), 1); round(c, x, y, 11 * k, 'rgba(255,255,255,.35)', '#3b1d0a', 1.5); hero(c, x, y, Math.atan2(f.right, f.up), 1.25 * k); }
    c.restore();
    tellInfo();
  }
  /* 월드맵: 가 보지 않은 칸(40 m)은 흐리게 덮고, 아직 갈 수 없는 구역은 가려 두고 ?만 적는다. 세계의 좌표로 그린다 (땅 그림과 같은 변환 안에서 부른다) */
  function veil(c: Ctx) {
    const W = M.WORLD, X = (W.x0 + W.x1) / 2, Z = (W.z0 + W.z1) / 2, n = WorldRules.CELL, had = new Set(o.seen()), shutFrom = land.world.open ? Infinity : land.PASS.z;
    c.fillStyle = 'rgba(206,170,112,.8)'; for (let z = Math.floor(W.z0 / n) * n; z < W.z1; z += n) for (let x = Math.floor(W.x0 / n) * n; x < W.x1; x += n) if (!had.has(WorldRules.cell(x + 1, z + 1)) && z < shutFrom) c.fillRect(Math.max(x, W.x0) - X, Math.max(z, W.z0) - Z, Math.min(x + n, W.x1) - Math.max(x, W.x0), Math.min(z + n, W.z1, shutFrom) - Math.max(z, W.z0));
    if (shutFrom < W.z1) { c.fillStyle = '#c9a56c'; c.fillRect(W.x0 - X, shutFrom - Z, W.x1 - W.x0, W.z1 - shutFrom); c.strokeStyle = 'rgba(90,56,22,.35)'; c.lineWidth = 1; c.beginPath(); for (let d = -(W.x1 - W.x0); d < W.z1 - shutFrom; d += 9) { c.moveTo(W.x0 - X, shutFrom - Z + d); c.lineTo(W.x1 - X, shutFrom - Z + d + (W.x1 - W.x0)); } c.save(); c.beginPath(); c.rect(W.x0 - X, shutFrom - Z, W.x1 - W.x0, W.z1 - shutFrom); c.clip(); c.beginPath(); for (let d = -(W.x1 - W.x0); d < W.z1 - shutFrom; d += 9) { c.moveTo(W.x0 - X, shutFrom - Z + d); c.lineTo(W.x1 - X, shutFrom - Z + d + (W.x1 - W.x0)); } c.stroke(); c.restore(); }
  }
  // 구역의 이름과 가 본 몫. 갈 수 없는 구역은 ?
  const rangeOf = (i: number): Area => ({ ...M.WORLD, z0: i ? land.ZONES[i].from : M.WORLD.z0, z1: land.ZONES[i + 1] ? land.ZONES[i + 1].from : M.WORLD.z1 });
  function zones(c: Ctx, at: (x: number, z: number) => readonly [number, number], m: Box, k: number) {
    if (forestLocked()) { const [fx,fy]=at(-96,247); round(c,fx,fy,9*k,'#c9a56c','#6d4524',1.5); c.font='700 14px JnTitle,sans-serif';c.fillStyle='#3b1d0a';c.textAlign='center';c.textBaseline='middle';c.fillText('?',fx,fy); }
    if (land.world.open) return; const A = rangeOf(1), [x, y] = at(0, (land.PASS.z + A.z1) / 2); c.font = `700 ${Math.round(40 * k)}px JnTitle, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#ecd09a'; c.strokeText('?', x, y); c.fillStyle = '#3b1d0a'; c.fillText('?', x, y);
  }
  // 월드맵의 쪽지: 구역마다 이름과 가 본 몫
  const zoneLines = () => { const seen = { v: 1 as const, seen: [...o.seen()] }; return land.ZONES.map((z, i) => i && !land.world.open ? '<li class="no"><b>?</b><span>아직 갈 수 없다</span></li>' : `<li><b>${z.name}</b><span>가 본 곳 ${Math.round(WorldRules.share(seen, rangeOf(i), (a, b) => land.edge(a, b) < 0 && (!land.regionAt || land.regionAt(a,b).id===z.id)) * 100)}%</span></li>`).join('') + (land.forestEnabled ? forestLocked() ? '<li class="no"><b>금빛 숲</b><span>연구일지 완료 후 개방</span></li>' : `<li><b>금빛 숲</b><span>가 본 곳 ${Math.round(WorldRules.forestShare(o.forestSeen?.() || [], M.AREAS.forest, (a,b)=>land.edge(a,b)<0 && land.regionAt?.(a,b).id==='forest')*100)}%</span></li>`:''); };
  // 아직 가 보지 않은 곳의 이름은 모른다
  const nameOf = (p: { id: string; name: string }, s: Shot) => p.id === 'forest' && forestLocked() ? '금빛 숲 · 잠김' : ['stall','tower','forest','pollen','paw','ancient'].includes(p.id) || s.found.has(p.id) ? p.name : '?';
  let note = '';
  function tellInfo() {
    const btn = (what: string, text: string, more = '') => `<button type="button" class="jn-btn${more}" data-map="${what}">${text}</button>`;
    if (goal && trail) {
      const town = goal.id === 'stall', no = town ? o.home.no() : '', shop = trader(goal.id);
      const label = shop ? shop.title + ' · ' + shop.name : goal.name;
      info.innerHTML = `<h4>${label}</h4><p>${note || (town && no ? no : `걸어서 ${Math.round(trail.length)}m`)}</p><div class="zm-do">${town ? `<button type="button" class="jn-btn go" data-map="home"${no ? ' disabled' : ''}>바로 돌아가기</button>` : ''}${btn('walk', town ? '걸어가기' : '길 따라가기', town ? '' : ' go')}${btn('pull', '깃발 뽑기')}</div>`; return;
    }
    if (far) { info.innerHTML = `<p>${note || '가고 싶은 곳을 누르면 깃발을 꽂고 길을 알려 준다'}</p><ul class="zm-zones">${zoneLines()}</ul>`; return; }
    const help = laid?.area === M.AREAS.forest ? '벌은 관찰, 발자국은 사냥터, 점선 원은 고목 빈터다. 표식을 눌러 길을 찾자.' : '가고 싶은 곳을 누르면 깃발을 꽂고 길을 알려 준다';
    info.innerHTML = `<p>${note || help}</p><div class="zm-key">${LEGEND.map(([t]) => `<span><canvas width="44" height="44"></canvas>${t}</span>`).join('')}</div>`; info.querySelectorAll('canvas').forEach((e, i) => { const c = e.getContext('2d')!; c.scale(2, 2); LEGEND[i][1](c); });
  }
  function toggle(on = !open, resume = true, rest = false) {
    if (on === open || on && !o.canOpen()) return; open = on; note = ''; if (on) far = false; page.classList.toggle('on', on); if (on) { o.pause(true); large(o.look()); if (document.fonts) document.fonts.load('700 12px JnTitle', '가').then(() => { if (open) large(o.look()); }); shut.focus({ preventScroll: true }); } else if (resume) o.pause(false, rest);
  }
  function act(what: string) {
    if (trader(what)) {
      note = navigate(what) ? '' : '여기에서는 갈 길이 없다';
      large(o.look());
      return;
    }
    if (what === 'shut' || what === 'walk') { toggle(false); return; } if (what === 'world') far = !far; else if (what === 'pull') finish(); else if (what === 'home' && !o.home.no()) { go(null); toggle(false); o.home.go(); return; } note = ''; large(o.look());
  }
  // 누른 자리: 이름난 곳이 가까우면 그곳, 아니면 그 자리에 깃발을 꽂는다
  function tapAt(px: number, py: number) {
    if (!laid) return; const m = laid.map; if (px < m.x || py < m.y || px > m.x + m.w || py > m.y + m.h) return; const s = o.look(), at = M.unplace(laid, px, py), near = markers(laid.area).map(p => ({ p, d: Math.hypot(p.x - at.x, p.z - at.z) * laid!.scale })).sort((a, b) => a.d - b.d)[0]; note = '';
    const shop = shops.find(t => Math.hypot(t.x-at.x,t.z-at.z)<5);
    if (shop) { act(shop.id); return; }
    if (lockedAt(at.x,at.z) || near.d<24 && near.p.id==='forest' && forestLocked()) note = '연구일지를 마치면 금빛 숲길이 열린다'; else if (!land.world.open && at.z > land.PASS.z) note = '아직 갈 수 없는 곳이다. 길이 막혀 있다'; else if (near.d < 24) { const n = nameOf(near.p, s); if (!go({ ...near.p, name: n === '?' ? '가 보지 않은 곳' : n })) note = '여기에서는 갈 길이 없다'; } else if (land.edge(at.x, at.z) > 1 || !go({ id: '', name: '깃발', x: at.x, z: at.z })) note = '갈 수 없는 곳이다. 땅 위를 눌러 보자'; large(s);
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
  for (const k of ['touchstart', 'touchend'] as const) root.addEventListener(k, eat, { passive: false });
  root.addEventListener('pointerdown', (e) => { eat(e); finger = e.pointerId; }); root.addEventListener('pointerup', (e) => { eat(e); if (finger === e.pointerId) toggle(true); finger = null; }); root.addEventListener('pointercancel', () => { finger = null; });
  // 닫기 단추 밑에는 일시정지 단추가 있다. 손을 떼면 지도가 먼저 사라지고 뒤늦은 click이 그 단추를 누르므로, 터치에서 click이 생기지 않게 한다
  for (const k of ['touchstart', 'touchend'] as const) page.addEventListener(k, eat, { passive: false });
  let tap: { id: number; on: string } | null = null; const under = (e: PointerEvent) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-map]'); return b ? b.disabled ? '-' : b.dataset.map! : ''; };
  page.addEventListener('pointerdown', (e) => { eat(e); tap = { id: e.pointerId, on: under(e) }; }); page.addEventListener('pointerup', (e) => { eat(e); const t = tap; if (!t || t.id !== e.pointerId) return; tap = null; if (t.on !== under(e)) return; if (!t.on) tapAt(e.clientX, e.clientY); else if (t.on !== '-') act(t.on); }); page.addEventListener('pointercancel', () => { tap = null; });
  page.addEventListener('click', (e) => { if (e.detail) return; const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-map]'); if (b && !b.disabled) act(b.dataset.map!); }); // 글쇠로 누른 것. 손가락과 마우스는 위에서 들었다
  // Esc로 닫으면 멈춤 화면으로 간다: 브라우저가 마우스를 곧바로 다시 붙잡게 해 주지 않는다
  window.addEventListener('keydown', (e) => { if (!box) return; if (open && (e.code === 'Escape' || e.code === 'KeyM')) { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) toggle(false, true, e.code === 'Escape'); } else if (e.code === 'KeyM' && !e.repeat) toggle(true); }, true);
  return {
    get open() { return open; }, get drawn() { return drawn; }, get box() { return box; },
    get goal() {
      if (!goal || !trail) return null;
      // 마을 문 바깥에서 상점을 향할 때 건물 모퉁이를 지나쳐 가리키지 않게 한다.
      const ahead = trader(goal.id) && trail.length < 30 ? 6 : 14;
      return { ...goal, far: trail.length, next: RouteRules.ahead(trail.points, ahead) };
    },
    toggle, go, navigate, act, redraw() { was = ''; grid = null; if (open) large(o.look()); }, get far() { return far; },
    place(b: Box | null, edge?: typeof safe, hide?: boolean) { box = b; safe = edge; was = ''; if (!b) { toggle(false, false); go(null); point([]); root.classList.remove('on'); return; } root.classList.toggle('on', !hide); Object.assign(root.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); if (open) large(o.look()); },
    frame(s: Shot) { if (!box) return; if (!open) { if(goal && lockedAt(goal.x,goal.z)) go(null); follow(s.x, s.z); if (root.classList.contains('on')) small(s); } point(open ? [] : s.threats); },
  };
}

const CSS = `
  #field-map { position: fixed; z-index: 15; display: none; box-sizing: border-box; image-rendering: pixelated; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; }
  body.playing #field-map.on { display: block; } body.shopping #field-map { display: none !important; } #field-map canvas { display: block; width: 100%; height: 100%; image-rendering: auto; } #field-map:active { filter: brightness(1.15); }
  #zone-map { position: fixed; inset: 0; z-index: 24; display: none; background: rgba(6,15,26,.93); touch-action: none; user-select: none; -webkit-user-select: none; } #zone-map.on { display: block; } #zone-map > canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  #zone-map > * { position: absolute; margin: 0; } #zone-map h2 { display: flex; align-items: center; font: 700 22px/28px var(--rpg-display); color: var(--rpg-gold); } #zm-paper { cursor: crosshair; border-radius: 10px; background: #e9cf9b; border: 2px solid var(--rpg-brass); box-shadow: var(--rpg-shadow); } .zm-zones { list-style: none; margin: 6px 0 0; padding: 0; } .zm-zones li { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-top: 1px solid var(--rpg-line); } .zm-zones b { color: var(--rpg-gold); } .zm-zones .no { opacity: .7; } #zm-world { z-index: 1; padding: 0 !important; min-width: 0; font-size: 15px; line-height: 1; white-space: nowrap; }
  #zone-map .zm-trader { position:absolute; z-index:2; display:flex; align-items:center; justify-content:center; gap:5px;
    box-sizing:border-box; cursor:pointer; background:var(--rpg-bg); border:1px solid var(--rpg-brass); border-radius:9px;
    color:var(--rpg-gold); font:700 14px/17px var(--rpg-font); letter-spacing:0; padding:0; white-space:nowrap;
    box-shadow:0 2px 5px #0c172675 }
  #zone-map .zm-trader[hidden] { display:none }
  #zone-map .zm-trader[data-map=smith] { color:var(--rpg-jade); border-color:#5ba59f }
  #zone-map .zm-trader[aria-pressed=true], #zone-map .zm-trader:focus-visible { outline:3px solid var(--rpg-gold); outline-offset:2px }
  #zone-map .zm-trader canvas { width:22px; height:22px; image-rendering:pixelated; pointer-events:none }
  #zm-info { padding: 10px 12px; overflow: hidden auto; touch-action: pan-y; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; display: flex; flex-direction: column; } #zm-info h4 { font-size: 18px; line-height: 22px; color: var(--rpg-gold); } .zm-do { display: flex; gap: 6px; margin-top: auto; } .zm-do .jn-btn { flex: 1 1 0; min-width: 0; padding: 2px 4px !important; } .tall .zm-do { flex-direction: column; } .tall .zm-do .jn-btn { flex: none; }
  .zm-key { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 0 6px; margin-top: 6px; } .zm-key span { display: flex; align-items: center; gap: 5px; } .zm-key canvas { width: 22px; height: 22px; } .tall .zm-key canvas { margin: -1px 0; } .tall .zm-key { margin-top: 4px; }
  @media (max-height: 580px), (max-width: 395px) { #zm-info { padding: 7px 9px; font-size: 14px; line-height: 18px; } }
  @media (max-height: 340px) { .tall .zm-do { gap: 4px; } #zone-map h2 { font-size: 18px; } }
  #field-warn { position: fixed; inset: 0; z-index: 9; pointer-events: none; } #field-warn i { position: absolute; left: 0; top: 0; width: 34px; height: 26px; opacity: 0; transition: opacity .12s; } #field-warn i.on { opacity: 1; } #field-warn svg { display: block; filter: drop-shadow(0 0 5px rgba(255,70,30,.75)); }
  body:not(.playing) #field-warn, body.shopping #field-warn { display: none; }
`;
export default { makeMinimap };
