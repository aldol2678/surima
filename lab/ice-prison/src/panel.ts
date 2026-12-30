/* 빙옥 · 봉인 사슬 시험장의 조절판. 접으면 시전 단추와 열기 단추만 남는다 */
import ArcPrisonRules from '../../../src/arc-prison-rules.ts';
import type { Times } from '../../../src/arc-prison-rules.ts';
import type { LabDesk } from './main.ts';

const stages = (T: Times): [number, string][] => [[0.30, '지휘 자세 — 팔을 뻗어 봉인을 겨눔'], [0.46, '여섯 창이 하늘에서 대각선으로 떨어짐'], [1.46, '여섯 창 박힘 — 땅이 얼어붙음'], [1.50, '서리 사슬이 팽팽하게 당겨짐'], [T.crack0, '결정면이 빙옥 감옥을 이룸'], [T.hush, '거미줄 균열이 번짐'], [T.shatter, '숨이 멎음'], [T.day0, '빙옥이 부서져 다이아 파편으로'], [T.melt, '낮으로 돌아옴 — 얼어붙은 땅과 파편'], [T.end + 1, '가장자리부터 녹는다']];
const CSS = `
#ice-lab { --ink: 13,17,22; --ice: 138,206,255; --pale: 232,244,252; position: fixed; z-index: 60; left: max(14px, env(safe-area-inset-left)); top: 50%; transform: translateY(-50%); width: 268px; max-height: min(86vh, 620px); overflow: auto; box-sizing: border-box; padding: 14px 16px 12px; color: rgb(var(--pale)); background: rgba(var(--ink), .88); border: 1px solid rgba(var(--ice), .34); border-radius: 10px; font: 13px/1.45 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; pointer-events: auto; user-select: none; -webkit-user-select: none; scrollbar-width: none; touch-action: pan-y; }
#ice-lab[hidden], #ice-quick[hidden] { display: none; }
#ice-lab h2 { margin: 0 32px 10px 0; font-size: 15px; font-weight: 700; letter-spacing: -.01em; }
#ice-lab button, #ice-quick button { font: inherit; color: inherit; background: rgba(var(--pale), .07); border: 1px solid rgba(var(--pale), .16); border-radius: 7px; padding: 0 10px; min-height: 32px; cursor: pointer; }
#ice-lab button:hover { background: rgba(var(--pale), .15); } #ice-lab button:active { background: rgba(var(--ice), .3); }
#ice-lab button:focus-visible, #ice-quick button:focus-visible, #ice-lab input:focus-visible { outline: 2px solid rgb(var(--ice)); outline-offset: 2px; }
#ice-lab button[aria-pressed="true"] { background: rgb(var(--ice)); border-color: rgb(var(--ice)); color: rgb(var(--ink)); font-weight: 700; }
#ice-lab .x { position: absolute; right: 10px; top: 10px; min-height: 28px; width: 28px; padding: 0; }
#ice-lab .main { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 6px; } #ice-lab .main .go { background: rgb(var(--ice)); border-color: rgb(var(--ice)); color: rgb(var(--ink)); font-weight: 700; min-height: 40px; } #ice-lab .main button { min-height: 40px; padding: 0 4px; }
#ice-lab .now { display: flex; justify-content: space-between; margin: 10px 0 0; font-variant-numeric: tabular-nums; } #ice-lab .now b { font-weight: 600; color: rgb(var(--ice)); }
#ice-lab input[type=range] { width: 100%; margin: 4px 0 6px; accent-color: rgb(var(--ice)); height: 24px; }
#ice-lab .row { margin-top: 9px; } #ice-lab .row > span { display: block; margin-bottom: 4px; color: rgba(var(--pale), .72); font-size: 12px; } #ice-lab .row > div { display: flex; gap: 4px; } #ice-lab .row button { flex: 1 1 auto; min-width: 40px; padding: 0 2px; white-space: nowrap; font-size: 12.5px; }
#ice-lab .tell { margin: 10px 0 0; min-height: 18px; color: rgb(var(--ice)); } #ice-lab .foot { margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(var(--pale), .14); font-size: 12px; color: rgba(var(--pale), .72); font-variant-numeric: tabular-nums; }
#ice-quick { position: fixed; z-index: 59; left: max(14px, env(safe-area-inset-left)); top: 44%; display: flex; flex-direction: column; gap: 8px; color: rgb(232,244,252); font: 600 14px/1.2 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; pointer-events: auto; }
#ice-quick button { --ink: 13,17,22; --pale: 232,244,252; --ice: 138,206,255; min-width: 64px; min-height: 48px; background: rgba(var(--ink), .8); border-color: rgba(var(--ice), .5); touch-action: manipulation; } #ice-quick .go { background: rgb(var(--ice)); color: rgb(var(--ink)); }
#ice-say { position: fixed; z-index: 59; left: 50%; bottom: 25%; transform: translateX(-50%); padding: 8px 14px; border-radius: 8px; background: rgba(13,17,22,.86); color: rgb(232,244,252); font: 600 14px/1.4 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; white-space: nowrap; max-width: 92vw; pointer-events: auto; } #ice-say:empty { display: none; } #ice-say button { font: inherit; margin-left: 10px; color: rgb(13,17,22); background: rgb(138,206,255); border: 0; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
body.ice-on #pause-overlay { background: rgba(8,12,18,.18) !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
body.ice-film > :not(canvas):not(#ice-film) { visibility: hidden !important; }
@media (max-width: 560px) { #ice-lab { left: 10px; right: 10px; width: auto; top: auto; bottom: 10px; transform: none; max-height: 56vh; } #ice-lab .row button { min-height: 38px; } }
@media (max-height: 480px) { #ice-lab { top: 8px; transform: none; max-height: calc(100vh - 16px); } #ice-lab .row button { min-height: 38px; } #ice-quick { top: 172px; flex-direction: row; } }
`;
type Pick = { row: string; at: () => string; set: (id: string) => void; of: [string, string][] };

function make(lab: LabDesk): any {
  const style = document.createElement('style'), box = document.createElement('section'), quick = document.createElement('div'), tell = document.createElement('div'); style.textContent = CSS; box.id = 'ice-lab'; box.setAttribute('aria-label', '빙옥 · 봉인 사슬 시험장'); quick.id = 'ice-quick'; tell.id = 'ice-say'; tell.setAttribute('role', 'status');
  const act = (label: string, f: () => void, cls = '', key = ''): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; if (key && !IS_TOUCH) { b.title = `단축키 ${key}`; b.textContent = `${label} ${key}`; } b.addEventListener('click', e => { e.stopPropagation(); f(); b.blur(); }); return b; };
  const resume = (): void => { if (!playing) beginPlay(); }, cast = (): void => { if (lab.eye === 'self') resume(); void lab.cast(lab.eye === 'self' ? null : lab.was); if (IS_TOUCH && innerWidth < 560) open(false); };
  const head = document.createElement('h2'); head.textContent = '빙옥 · 봉인 사슬'; const x = act('×', () => open(false), 'x'); x.setAttribute('aria-label', '조절판 접기');
  const main = document.createElement('div'); main.className = 'main'; const stop = act('멈춤', () => { if (!playing && lab.host.player && !lab.host.player.held) resume(); lab.hold(); }, '', '0'); main.append(act('시전', cast, 'go', '7'), stop, act('중단', () => lab.cut(), '', '8'));
  const now = document.createElement('div'), part = document.createElement('b'), clock = document.createElement('span'), bar = document.createElement('input'); now.className = 'now'; now.append(part, clock); bar.type = 'range'; bar.min = '0'; bar.max = '6.49'; bar.step = '0.01'; bar.value = '0'; bar.setAttribute('aria-label', '연출 시각');
  bar.addEventListener('input', () => { const t = +bar.value; if (!lab.host.live) void lab.cast(lab.was).then(ok => { if (ok) lab.seek(t); }); else lab.seek(t); });
  const picks: Pick[] = [...lab.aim.picks(),
    { row: '시점', at: () => lab.eye, set: id => { lab.eye = id as any; }, of: [['self', '내 시점'], ['side', '측면'], ['front', '정면'], ['high', '위']] },
    { row: '장소', at: () => lab.place, set: id => lab.go(id), of: [['plain', '들판'], ['tower', '탑 앞'], ['ruin', '기둥 터'], ['wood', '숲']] },
    { row: '품질', at: () => lab.pick, set: id => { lab.pick = id as any; if (id === 'auto') lab.slow.length = 0; void lab.load().catch(() => {}); }, of: [['auto', '자동'], ['low', '낮음'], ['mid', '보통'], ['high', '높음']] },
    { row: '속도', at: () => String(lab.rate), set: id => lab.pace(+id), of: [['1', '1배'], ['0.5', '½'], ['0.25', '¼']] },
  ];
  const rows: [Pick, HTMLButtonElement[]][] = picks.map(p => { const r = document.createElement('div'), s = document.createElement('span'), d = document.createElement('div'); r.className = 'row'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', p.row); s.textContent = p.row; const bs = p.of.map(([id, name]) => { const b = act(name, () => { p.set(id); sync(); }); b.dataset.id = id; return b; }); d.append(...bs); r.append(s, d); return [p, bs]; });
  const flips: [HTMLButtonElement, () => boolean][] = []; const flip = (name: string, get: () => boolean, set: (v: boolean) => void): HTMLButtonElement => { const b = act(name, () => { set(!get()); sync(); }); flips.push([b, get]); return b; };
  const more = document.createElement('div'); more.className = 'row'; { const s = document.createElement('span'), d = document.createElement('div'); s.textContent = '옵션'; d.append(flip('번쩍임 줄이기', () => !!Settings.get('eyes.flash'), v => Settings.set('eyes.flash', v)), flip('판정 보기', () => lab.aim.ring, v => { lab.aim.ring = v; }), flip('반복', () => lab.loop, v => { lab.loop = v; }), flip('적 비우기', () => lab.clean, v => { lab.clean = v; })); more.append(s, d); }
  const foot = document.createElement('div'); foot.className = 'foot';
  const say = document.createElement('p'); say.className = 'tell'; box.append(head, x, main, now, bar, ...rows.map(r => r[1][0]!.closest('.row')!), more, foot); quick.append(act('시전', cast, 'go', '7'), act('조절', () => open(true)));
  document.head.append(style); document.body.append(box, quick, tell); document.body.classList.add('ice-on');
  for (const e of [box, quick, tell]) for (const k of ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel']) e.addEventListener(k, v => v.stopPropagation(), { passive: true });
  let on = !IS_TOUCH, frames = 0, sum = 0, was = '';
  function open(v: boolean): void { on = v; sync(); }
  function sync(): void {
    const p = lab.host?.player, show = on && (IS_TOUCH || !playing || lab.eye !== 'self'); box.hidden = !show; quick.hidden = show && innerWidth < 560; stop.textContent = (p?.held ? '이어서' : '멈춤') + (IS_TOUCH ? '' : ' 0'); stop.disabled = !p;
    for (const [q, bs] of rows) for (const b of bs) b.setAttribute('aria-pressed', String(b.dataset.id === q.at())); for (const [b, get] of flips) b.setAttribute('aria-pressed', String(get())); was = key();
  }
  const key = (): string => `${playing}|${lab.eye}|${lab.host.live}|${lab.pick}|${on}`;
  return {
    get wide() { return !box.hidden; }, sync, open, say(text: string, retry = false) { tell.textContent = text; if (retry) tell.append(act('다시 하기', () => void lab.load().catch(() => {}))); },
    /* 프레임마다. 글자는 0.25초에 한 번만 바꾼다 */
    tick() { if (!lab.host) return; if (key() !== was) sync(); const s: any = frames++ % 15 === 0 || lab.host.player?.held ? lab.stats() : null; sum = sum * 0.92 + (lab as any).gap * 0.08; if (!s || box.hidden) return; const t = s.live ? s.t : 0, T: Times = lab.last?.T ?? ArcPrisonRules.T; bar.max = String(T.end - 0.01); part.textContent = s.live ? stages(T).find(q => t < q[0])![1] : '대기'; clock.textContent = `${t.toFixed(2)} / ${T.end.toFixed(2)}초`; if (document.activeElement !== bar) bar.value = String(t); foot.textContent = `품질 ${({ low: '낮음', mid: '보통', high: '높음' } as any)[s.grade]} · 그리기 ${s.calls}회 · 창 ${s.spears} · 사슬 ${s.links} · 결정면 ${s.panes} · 파편 ${s.shards} · 입자 ${s.motes} · ${sum > 0 ? Math.round(1000 / sum) : 0}fps`; },
    remove() { style.remove(); box.remove(); quick.remove(); tell.remove(); document.body.classList.remove('ice-on'); },
  };
}
const Panel = { make };
export default Panel;
