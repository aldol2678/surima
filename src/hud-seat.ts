/* 폰 단추의 자리를 끌어 옮기는 화면. 설정의 '화면' 쪽에서 연다. 자리의 셈과 겹침 검사는 hud-rules.ts, 저장은 settings-view.ts가 맡는다.
   세로와 가로의 자리는 따로 남는다. 겹치거나 화면을 벗어나면 마지막으로 괜찮았던 자리로 돌아간다 */
import Settings from './settings-view.ts';
import type { Seat } from './settings-rules.ts';

const HudSeat = (() => {
  const NAMES: Record<string, string> = { blink: '블링크', jump: '뛰기', slots: '마법', joy: '조이스틱' };
  type Disc = { x: number; y: number; d: number };
  const state = { open: false, bad: [] as string[] };
  let root: HTMLElement | null = null, done: () => void = () => {}, mine: Record<string, Seat> = {}, was: Record<string, Seat> = {}, drag: { id: string; pid: number; x: number; y: number; from: Seat; good: Seat } | null = null;
  const way = () => innerWidth > innerHeight ? 'land' : 'port', wide = () => innerWidth > innerHeight;
  const lay = () => HudRules.layout(innerWidth, innerHeight, HUD.safe(), { ...HUD.want(innerWidth, innerHeight), seats: mine, raw: true });
  const discs = (L: any): [string, Disc, number][] => [['blink', L.blink, 0], ['jump', L.jump, 0], ['joy', L.joy, 0], ...[...L.slots, L.land, L.wild[3], L.wild[4], ...L.wild.slice(0, 3)].map((d: Disc, i: number) => ['slots', d, i + 1] as [string, Disc, number])];
  function make() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); root = document.createElement('section'); root.id = 'hud-seat'; root.className = 'hidden'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '단추 자리 옮기기');
    root.innerHTML = '<div class="hs-fix"></div><div class="hs-card"><p role="status"></p><div><button type="button" class="jn-btn" data-seat="first">처음 자리로</button><button type="button" class="jn-btn" data-seat="no">그만두기</button><button type="button" class="jn-btn go" data-seat="ok">이대로 쓰기</button></div></div><div class="hs-all"></div>'; document.body.appendChild(root);
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-seat]'); if (!b) return; const k = b.dataset.seat; if (k === 'first') { mine = {}; draw('처음 자리로 되돌렸다'); } else shut(k === 'ok'); });
    const all = root.querySelector('.hs-all') as HTMLElement;
    all.addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-id]'); if (!b || drag) return; e.preventDefault(); const id = b.dataset.id as string, from = mine[id] || [0, 0]; drag = { id, pid: e.pointerId, x: e.clientX, y: e.clientY, from, good: from }; });
    window.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.pid) return; const flip = HUD.want(innerWidth, innerHeight).left ? -1 : 1, d = drag; mine = { ...mine, [d.id]: [Math.round(d.from[0] + (e.clientX - d.x) * flip), Math.round(d.from[1] + e.clientY - d.y)] }; draw(); if (!state.bad.length) d.good = mine[d.id]; });
    const end = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.pid) return; const d = drag, bad = state.bad.length > 0; drag = null; if (bad) mine = { ...mine, [d.id]: d.good }; if (mine[d.id] && !mine[d.id][0] && !mine[d.id][1]) { mine = { ...mine }; delete mine[d.id]; } draw(bad ? '다른 것과 겹쳐서 놓을 수 없다' : ''); };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); root.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    window.addEventListener('resize', () => { if (!state.open) return; drag = null; read(); draw(); }); window.addEventListener('keydown', (e) => { if (state.open && e.code === 'Escape') { e.stopImmediatePropagation(); shut(false); } }, true);
  }
  const read = () => { mine = { ...Settings.seats.get()[way()] }; was = mine; };
  function draw(note?: string) {
    const L = lay(), T = L.top, S = HUD.safe(), at = root!; state.bad = HudRules.clash(L, S); const card = at.querySelector('.hs-card') as HTMLElement, box = (b: any, t: string) => `<i style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px">${t}</i>`;
    at.querySelector('.hs-fix')!.innerHTML = box(T.stat, '체력') + (T.name.w > 40 ? box(T.name, '지역 이름') : '') + box(T.goods, '재료') + box(T.menu, '메뉴') + box(L.map, '미니맵') + box({ ...L.boss, h: wide() ? L.boss.h : 96 }, '진행');
    // 가로에서는 조이스틱과 마법 단추 사이에 둔다. 단추를 옮겨 자리가 좁아지면 가운데로
    { const low = [L.blink, L.jump, L.land, ...L.slots, ...L.wild, L.joy].filter((d: Disc) => d.y + d.d / 2 > 100), a = L.joy.x < L.w / 2, lo = Math.max(...low.filter((d: Disc) => d.x < L.w / 2 && (a ? d === L.joy : true)).map((d: Disc) => d.x + d.d / 2), 0) + 8, hi = Math.min(...low.filter((d: Disc) => d.x >= L.w / 2 && (a || d === L.joy)).map((d: Disc) => d.x - d.d / 2), L.w) - 8, fit = wide() && !L.tiny && hi - lo >= 190; card.classList.toggle('low', fit); card.style.left = fit ? (lo + hi) / 2 + 'px' : ''; card.style.width = fit ? Math.min(300, hi - lo) + 'px' : '';
      const flat = wide() && L.tiny, far = Math.min(...[...L.slots, ...L.wild].filter((d: Disc) => d.y < 140).map((d: Disc) => Math.abs(d.x - (a ? L.map.x : L.map.x + L.map.w)) - d.d / 2)) - 8; card.classList.toggle('flat', flat); if (flat) { const w = Math.max(230, Math.min(340, far)); card.style.width = w + 'px'; card.style.left = (a ? L.map.x + w / 2 : L.map.x + L.map.w - w / 2) + 'px'; } } // 아주 낮은 화면에는 가운데가 없다: 조이스틱 위에 한 줄로 눕힌다
    const all = at.querySelector('.hs-all') as HTMLElement, list = discs(L); if (all.children.length !== list.length) all.innerHTML = list.map(([id, , n]) => `<b data-id="${id}">${n ? (n < 5 ? n : ['가르기', '지형', '번개', '낙뢰', '비', '돌', '밀기'][n - 5]) : NAMES[id]}</b>`).join('');
    list.forEach(([id, d], i) => { const e = all.children[i] as HTMLElement; e.style.cssText = `left:${d.x - d.d / 2}px;top:${d.y - d.d / 2}px;width:${d.d}px;height:${d.d}px`; e.className = (i >= list.length - 3 ? 'fan ' : '') + (drag && drag.id === id ? 'on' : '') + (state.bad.includes(id) ? ' bad' : ''); });
    card.querySelector('p')!.textContent = note || (state.bad.length ? '여기에는 놓을 수 없다' : wide() ? '끌어서 옮긴다. 폰을 세우면 세로 자리를 따로 정한다' : '끌어서 옮긴다. 폰을 눕히면 가로 자리를 따로 정한다');
  }
  function open(after: () => void) { if (!root) make(); done = after; state.open = true; drag = null; read(); root!.classList.remove('hidden'); draw(); }
  function shut(keep: boolean) { if (!state.open) return; state.open = false; drag = null; root!.classList.add('hidden'); if (keep && mine !== was) Settings.seats.set({ ...Settings.seats.get(), [way()]: mine }); done(); }
  const CSS = `
  #hud-seat { position: fixed; inset: 0; z-index: 47; background: rgba(8,18,32,.94); color: var(--rpg-text); font: 15px/20px var(--rpg-font); touch-action: none; user-select: none; -webkit-user-select: none; word-break: keep-all; } #hud-seat.hidden { display: none; }
  #hud-seat .hs-fix i { position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center; overflow: hidden; font-style: normal; font-size: 12px; line-height: 14px; text-align: center; color: var(--rpg-muted); background: var(--rpg-panel); border: 1px dashed #6e879f; border-radius: 9px; }
  #hud-seat .hs-all b { position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center; border-radius: 50%; font: 700 12px/14px var(--rpg-font); color: var(--rpg-text); background: var(--rpg-raised); border: 2px solid var(--rpg-brass); box-shadow: 0 2px 6px #02080999; cursor: grab; touch-action: none; } #hud-seat .hs-all b[data-id=joy] { background: rgba(37,61,89,.65); } #hud-seat .hs-all b.fan { opacity: .5; border-style: dashed; box-shadow: none; } #hud-seat .hs-all b.on { background: #1e645e; border-color: var(--rpg-jade); } #hud-seat .hs-all b.bad { background: #7c241a; border-color: #ff9a80; }
  #hud-seat .hs-card { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); width: min(340px, calc(100% - 24px)); text-align: center; } #hud-seat .hs-card p { margin: 0 0 8px; min-height: 40px; } #hud-seat .hs-card div { display: flex; gap: 6px; justify-content: center; } #hud-seat .jn-btn { flex: 1; min-height: 46px; padding: 2px 6px; font: 700 15px/18px var(--rpg-font); color: var(--rpg-text); background: var(--rpg-raised); cursor: pointer; } #hud-seat .jn-btn.go { color: var(--rpg-inset); background: var(--rpg-gold); }
  @media (orientation: landscape) { #hud-seat .hs-card { top: 46%; width: min(300px, 36vw); } #hud-seat .hs-card div { flex-direction: column; } #hud-seat .hs-card p { min-height: 0; } #hud-seat .hs-card.low { top: auto; bottom: 8px; transform: translateX(-50%); } }
  @media (orientation: landscape) and (max-height: 360px) { #hud-seat .hs-card { font-size: 13px; line-height: 16px; } #hud-seat .hs-card p { margin-bottom: 4px; } #hud-seat .hs-card div { gap: 4px; } #hud-seat .jn-btn { min-height: 44px; } #hud-seat .hs-card.flat { top: 62px; transform: translateX(-50%); } #hud-seat .hs-card.flat div { flex-direction: row; } }
  `;
  return Object.assign(state, { show: open, shut, discs: () => discs(lay()), get seats() { return mine; } });
})();
export default HudSeat;
