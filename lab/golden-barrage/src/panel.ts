/* 시험장의 조절판. 접으면 시전 단추와 열기 단추만 남는다 */
import ArcBarrageRules from '../../../src/arc-barrage-rules.ts';
import type { LabDesk } from './main.ts';

const STAGES: [number, string][] = [[0.45, '지면 표식'], [1.2, '달 쌓기'], [1.85, '한 달을 늘어놓기'], [4.2, '세 차례 포격'], [4.55, '보름'], [5.05, '가르기'], [6.91, '여운'], [8.41, '불티']];
const CSS = `
#arc-lab { --ink: 22,17,13; --gold: 238,190,104; --pale: 250,240,220; position: fixed; z-index: 60; left: max(14px, env(safe-area-inset-left)); top: 50%; transform: translateY(-50%); width: 268px; max-height: min(86vh, 620px); overflow: auto; box-sizing: border-box; padding: 14px 16px 12px; color: rgb(var(--pale)); background: rgba(var(--ink), .88); border: 1px solid rgba(var(--gold), .34); border-radius: 10px; font: 13px/1.45 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; pointer-events: auto; user-select: none; -webkit-user-select: none; scrollbar-width: none; touch-action: pan-y; }
#arc-lab[hidden], #arc-quick[hidden] { display: none; }
#arc-lab h2 { margin: 0 32px 10px 0; font-size: 15px; font-weight: 700; letter-spacing: -.01em; }
#arc-lab button, #arc-quick button { font: inherit; color: inherit; background: rgba(var(--pale), .07); border: 1px solid rgba(var(--pale), .16); border-radius: 7px; padding: 0 10px; min-height: 32px; cursor: pointer; }
#arc-lab button:hover { background: rgba(var(--pale), .15); } #arc-lab button:active { background: rgba(var(--gold), .3); }
#arc-lab button:focus-visible, #arc-quick button:focus-visible, #arc-lab input:focus-visible { outline: 2px solid rgb(var(--gold)); outline-offset: 2px; }
#arc-lab button[aria-pressed="true"] { background: rgb(var(--gold)); border-color: rgb(var(--gold)); color: rgb(var(--ink)); font-weight: 700; }
#arc-lab .x { position: absolute; right: 10px; top: 10px; min-height: 28px; width: 28px; padding: 0; }
#arc-lab .main { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 6px; } #arc-lab .main .go { background: rgb(var(--gold)); border-color: rgb(var(--gold)); color: rgb(var(--ink)); font-weight: 700; min-height: 40px; } #arc-lab .main button { min-height: 40px; padding: 0 4px; }
#arc-lab .now { display: flex; justify-content: space-between; margin: 10px 0 0; font-variant-numeric: tabular-nums; } #arc-lab .now b { font-weight: 600; color: rgb(var(--gold)); }
#arc-lab input[type=range] { width: 100%; margin: 4px 0 6px; accent-color: rgb(var(--gold)); height: 24px; }
#arc-lab .row { margin-top: 9px; } #arc-lab .row > span { display: block; margin-bottom: 4px; color: rgba(var(--pale), .72); font-size: 12px; } #arc-lab .row > div { display: flex; gap: 4px; } #arc-lab .row button { flex: 1; padding: 0 2px; white-space: nowrap; font-size: 12.5px; }
#arc-lab .tell { margin: 10px 0 0; min-height: 18px; color: rgb(var(--gold)); } #arc-lab .foot { margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(var(--pale), .14); font-size: 12px; color: rgba(var(--pale), .72); font-variant-numeric: tabular-nums; }
#arc-quick { position: fixed; z-index: 59; left: max(14px, env(safe-area-inset-left)); top: 44%; display: flex; flex-direction: column; gap: 8px; color: rgb(250,240,220); font: 600 14px/1.2 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; pointer-events: auto; }
#arc-quick button { --ink: 22,17,13; --pale: 250,240,220; --gold: 238,190,104; min-width: 64px; min-height: 48px; background: rgba(var(--ink), .8); border-color: rgba(var(--gold), .5); touch-action: manipulation; } #arc-quick .go { background: rgb(var(--gold)); color: rgb(var(--ink)); }
#arc-say { position: fixed; z-index: 59; left: 50%; bottom: 25%; transform: translateX(-50%); padding: 8px 14px; border-radius: 8px; background: rgba(22,17,13,.86); color: rgb(250,240,220); font: 600 14px/1.4 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; white-space: nowrap; max-width: 92vw; pointer-events: auto; } #arc-say:empty { display: none; } #arc-say button { font: inherit; margin-left: 10px; color: rgb(22,17,13); background: rgb(238,190,104); border: 0; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
#arc-bench { position: fixed; z-index: 61; right: max(14px, env(safe-area-inset-right)); top: max(14px, env(safe-area-inset-top)); max-width: min(560px, calc(100vw - 28px)); box-sizing: border-box; padding: 12px 14px; border-radius: 10px; background: rgba(22,17,13,.92); color: rgb(250,240,220); font: 12.5px/1.6 system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; font-variant-numeric: tabular-nums; pointer-events: auto; } #arc-bench[hidden] { display: none; } #arc-bench p { margin: 0; white-space: pre-line; word-break: keep-all; overflow-wrap: anywhere; } #arc-bench button { font: inherit; font-weight: 600; margin: 10px 8px 0 0; min-height: 36px; padding: 0 14px; color: rgb(22,17,13); background: rgb(238,190,104); border: 0; border-radius: 7px; cursor: pointer; }
body.arc-on #pause-overlay { background: rgba(10,8,14,.18) !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
body.arc-film > :not(canvas):not(#arc-film) { visibility: hidden !important; }
@media (max-width: 560px) { #arc-lab { left: 10px; right: 10px; width: auto; top: auto; bottom: 10px; transform: none; max-height: 56vh; } #arc-lab .row button { min-height: 38px; } }
@media (max-height: 480px) { #arc-lab { top: 8px; transform: none; max-height: calc(100vh - 16px); } #arc-quick { top: 172px; flex-direction: row; } }
`;
type Pick = { row: string; at: () => string; set: (id: string) => void; of: [string, string][] };

function make(lab: LabDesk): any {
  const style = document.createElement('style'), box = document.createElement('section'), quick = document.createElement('div'), tell = document.createElement('div'); style.textContent = CSS; box.id = 'arc-lab'; box.setAttribute('aria-label', '황금 마법진 집중 포격 시험장'); quick.id = 'arc-quick'; tell.id = 'arc-say'; tell.setAttribute('role', 'status');
  const act = (label: string, f: () => void, cls = '', key = ''): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; if (key && !IS_TOUCH) { b.title = `단축키 ${key}`; b.textContent = `${label} ${key}`; } b.addEventListener('click', e => { e.stopPropagation(); f(); b.blur(); }); return b; };
  const resume = (): void => { if (!playing) beginPlay(); }, cast = (): void => { if (lab.eye === 'self') resume(); void lab.cast(lab.eye === 'self' ? undefined : lab.last?.target); if (IS_TOUCH && innerWidth < 560) open(false); };
  const head = document.createElement('h2'); head.textContent = '황금 마법진 집중 포격'; const x = act('×', () => open(false), 'x'); x.setAttribute('aria-label', '조절판 접기');
  const main = document.createElement('div'); main.className = 'main'; const stop = act('멈춤', () => { if (!playing && lab.host.player && !lab.host.player.held) resume(); lab.hold(); }, '', '0'); main.append(act('시전', cast, 'go', '7'), stop, act('중단', () => lab.cut(), '', '8'));
  const now = document.createElement('div'), part = document.createElement('b'), clock = document.createElement('span'), bar = document.createElement('input'); now.className = 'now'; now.append(part, clock); bar.type = 'range'; bar.min = '0'; bar.max = '8.39'; bar.step = '0.01'; bar.value = '0'; bar.setAttribute('aria-label', '연출 시각');
  bar.addEventListener('input', () => { const t = +bar.value; if (!lab.host.live) void lab.cast(lab.last?.target).then(ok => { if (ok) lab.seek(t); }); else lab.seek(t); });
  const picks: Pick[] = [
    { row: '시점', at: () => lab.eye, set: id => { lab.eye = id as any; }, of: [['self', '내 시점'], ['side', '측면'], ['front', '정면'], ['high', '위']] },
    { row: '장소', at: () => lab.place, set: id => lab.go(id), of: [['plain', '들판'], ['tower', '탑 앞'], ['ruin', '기둥 터'], ['wood', '숲']] },
    { row: '시간대', at: () => lab.nightTo ? 'night' : 'day', set: id => { lab.nightTo = id === 'night' ? 1 : 0; }, of: [['day', '낮'], ['night', '밤']] },
    { row: '품질', at: () => lab.pick, set: id => { lab.pick = id as any; if (id === 'auto') lab.slow.length = 0; void lab.load().catch(() => {}); }, of: [['auto', '자동'], ['low', '낮음'], ['mid', '보통'], ['high', '높음']] },
    { row: '속도', at: () => String(lab.rate), set: id => lab.pace(+id), of: [['1', '1배'], ['0.5', '½'], ['0.25', '¼']] },
  ];
  const rows: [Pick, HTMLButtonElement[]][] = picks.map(p => { const r = document.createElement('div'), s = document.createElement('span'), d = document.createElement('div'); r.className = 'row'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', p.row); s.textContent = p.row; const bs = p.of.map(([id, name]) => { const b = act(name, () => { p.set(id); sync(); }); b.dataset.id = id; return b; }); d.append(...bs); r.append(s, d); return [p, bs]; });
  const flips: [HTMLButtonElement, () => boolean][] = []; const flip = (name: string, get: () => boolean, set: (v: boolean) => void): HTMLButtonElement => { const b = act(name, () => { set(!get()); sync(); }); flips.push([b, get]); return b; };
  const more = document.createElement('div'); more.className = 'row'; { const s = document.createElement('span'), d = document.createElement('div'); s.textContent = '옵션'; d.append(flip('번쩍임 줄이기', () => !!Settings.get('eyes.flash'), v => Settings.set('eyes.flash', v)), flip('반복', () => lab.loop, v => { lab.loop = v; }), flip('적 비우기', () => lab.clean, v => { lab.clean = v; })); more.append(s, d); }
  more.lastElementChild!.after((() => { const d = document.createElement('div'); d.style.marginTop = '6px'; d.append(act('땅 메우기', () => { resume(); lab.fill(); }), act('성능 재기 (2분 45초)', () => { resume(); if (IS_TOUCH) open(false); void lab.bench().catch(() => {}); })); return d; })());
  /* 잰 것: 재는 동안에는 한 줄, 끝나면 표와 기록 복사 */
  const sheet = document.createElement('div'), text = document.createElement('p'), log = document.createElement('div'); sheet.id = 'arc-bench'; sheet.hidden = true; sheet.setAttribute('role', 'status'); sheet.append(text, log); let kept = '';
  const report = (t: string, r: any): void => { sheet.hidden = false; text.textContent = t; sheet.dataset.done = r ? '1' : ''; kept = r ? JSON.stringify(r) : ''; sheet.dataset.log = kept; log.replaceChildren(...(r ? [act('기록 복사', () => void navigator.clipboard?.writeText(kept).catch(() => {})), act('닫기', () => { sheet.hidden = true; })] : [])); };
  const foot = document.createElement('div'); foot.className = 'foot';
  const say = document.createElement('p'); say.className = 'tell'; box.append(head, x, main, now, bar, ...rows.map(r => r[1][0]!.closest('.row')!), more, foot); quick.append(act('시전', cast, 'go', '7'), act('조절', () => open(true)));
  document.head.append(style); document.body.append(box, quick, tell, sheet); document.body.classList.add('arc-on');
  for (const e of [box, quick, tell, sheet]) for (const k of ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel']) e.addEventListener(k, v => v.stopPropagation(), { passive: true });
  let on = !IS_TOUCH, frames = 0, sum = 0, was = '';
  function open(v: boolean): void { on = v; sync(); }
  function sync(): void {
    const p = lab.host?.player, show = on && (IS_TOUCH || !playing || lab.eye !== 'self'); box.hidden = !show; quick.hidden = show && innerWidth < 560; stop.textContent = (p?.held ? '이어서' : '멈춤') + (IS_TOUCH ? '' : ' 0'); stop.disabled = !p;
    for (const [q, bs] of rows) for (const b of bs) b.setAttribute('aria-pressed', String(b.dataset.id === q.at())); for (const [b, get] of flips) b.setAttribute('aria-pressed', String(get())); was = key();
  }
  const key = (): string => `${playing}|${lab.eye}|${lab.host.live}|${lab.pick}|${on}`;
  return {
    get wide() { return !box.hidden; }, sync, open, report, say(text: string, retry = false) { tell.textContent = text; if (retry) tell.append(act('다시 하기', () => void lab.load().catch(() => {}))); },
    /* 프레임마다. 글자는 0.25초에 한 번만 바꾼다 */
    tick() { if (!lab.host) return; if (key() !== was) sync(); const s: any = frames++ % 15 === 0 || lab.host.player?.held ? lab.stats() : null; sum = sum * 0.92 + (lab as any).gap * 0.08; if (!s || box.hidden) return; const t = s.live ? s.t : 0; part.textContent = s.live ? STAGES.find(q => t < q[0])![1] : '대기'; clock.textContent = `${t.toFixed(2)} / ${ArcBarrageRules.T.end.toFixed(2)}초`; if (document.activeElement !== bar) bar.value = String(t); foot.textContent = `품질 ${({ low: '낮음', mid: '보통', high: '높음' } as any)[s.grade]} · 그리기 ${s.calls}회 · 광선 ${s.beams} · ${sum > 0 ? Math.round(1000 / sum) : 0}fps`; },
    remove() { style.remove(); box.remove(); quick.remove(); tell.remove(); sheet.remove(); document.body.classList.remove('arc-on'); },
  };
}
const Panel = { make };
export default Panel;
