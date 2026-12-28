/* 마탑과 장비 메뉴의 공통 프레임. 선택은 청록색, 확정 동작은 금색으로 구분한다. */
export default `
#growth-win {
  --gold:var(--rpg-gold); --jade:var(--rpg-jade); --line:var(--rpg-line); --dim:var(--rpg-muted);
  --edge:#304458; --selected:#194149; --accent:#54baa8; --pad:18px;
  width:min(1100px,96vw); height:min(808px,95vh); height:min(808px,95dvh);
  max-width:calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 10px);
  max-height:calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 10px);
  padding:0; border:1px solid var(--rpg-brass); border-radius:14px; background:var(--rpg-bg); color:var(--rpg-text);
  box-shadow:var(--rpg-shadow); font:15px/1.5 var(--rpg-font); font-variant-numeric:tabular-nums;
  word-break:keep-all; overflow-wrap:anywhere; text-align:left; overflow:hidden;
}
#growth-win::backdrop { background:#050d19aa }
#growth-win * { box-sizing:border-box; min-width:0 }
#growth-win [hidden],#growth-bar:empty,#growth-note:empty,.gr-options:empty,.gr-branches:empty { display:none }
.gr-frame { display:flex; flex-direction:column; height:100% }
#growth-win header,#growth-win nav,.gr-tile,.gr-row,.gr-step,.gr-options,.gr-path,.gr-try,.gr-head,#growth-bar,
#growth-win button,.gr-quick,.gr-search,.gr-search label { display:flex; align-items:center; gap:8px }
#growth-win header {
  padding:12px 18px; background:linear-gradient(108deg,#233951,var(--rpg-panel) 70%); border-bottom:1px solid var(--edge);
  gap:18px; flex-shrink:0
}
#growth-win h2,#growth-win h3,#growth-win h4,#growth-win p,#growth-win dl,#growth-win dd { margin:0 }
#growth-win h2 { font:700 24px/1.3 var(--rpg-display); color:var(--gold); margin-inline:8px 18px }
#growth-win h3 { font-size:18px; line-height:1.35; color:var(--rpg-text) }
#growth-win h4 { margin:14px 0 6px; font-size:15px; color:var(--gold) }
#growth-win b { color:var(--gold) }
#growth-win strong,#growth-win dd { color:var(--jade); font-weight:700; font-size:16px }
#growth-win small,#growth-win dt { display:block; font:400 14px/1.45 var(--rpg-font); color:var(--dim) }
#growth-win p { margin:9px 0 14px }
#growth-win svg { flex-shrink:0; pointer-events:none }
#growth-win button,#growth-win select,#growth-win input {
  min-height:44px; font:600 15px/1.32 var(--rpg-font); color:var(--rpg-text); letter-spacing:-.2px;
  background:var(--rpg-raised); border:1px solid var(--line); border-radius:8px;
  cursor:pointer; min-width:44px; padding:7px 12px; touch-action:manipulation; -webkit-tap-highlight-color:transparent;
}
#growth-win button { justify-content:center }
@media(hover:hover) {
  #growth-win button:enabled:hover { border-color:var(--jade); filter:brightness(1.13) }
}
#growth-win button:enabled:active { transform:translateY(1px) }
#growth-win :focus-visible { outline:2px solid var(--jade); outline-offset:-3px }
#growth-win button:disabled { color:#95aaba; background:#142235; border-color:var(--edge); cursor:default }
#growth-win select { background:var(--rpg-inset); padding-inline:10px; font-weight:500 }
#growth-win nav,.gr-groups,.gr-filters,.eq-modes { background:var(--rpg-inset); border-radius:10px; padding:4px }
#growth-win nav { flex:1; gap:4px }
#growth-win :is(nav,.gr-groups,.gr-filters,.eq-modes) button { color:var(--dim); background:none; border:1px solid transparent; border-radius:7px }
#growth-win nav button { flex:1; padding:5px; font-size:16px }
#growth-win header button[data-do=close] { flex:0 0 44px; padding:0; border-color:transparent; background:#0a142562 }
#growth-win button[aria-pressed=true] {
  border-color:var(--accent); color:#e6fffa; background:var(--selected); box-shadow:inset 0 0 20px #49ceb60c
}
#growth-win button[aria-pressed=true] small { color:#c5ebe5 }
#growth-win .gr-gold:enabled {
  color:#30230e; background:linear-gradient(#f9da93,#e5b863); border-color:#f5d388; font-weight:700;
  box-shadow:inset 0 1px #fff3cf6b
}
#growth-bar,#growth-note { padding:6px 18px; text-align:center; color:var(--jade); background:#143039; justify-content:space-between }
#growth-win #growth-bar b { display:flex; align-items:center; gap:8px; font-size:15px; color:var(--jade) }
#growth-note.gr-error { color:#ffcdab; background:#5b2521 }
#growth-pages,.gr-detail { overscroll-behavior:contain; scrollbar-color:#60778a transparent; scrollbar-width:thin; scroll-padding:6px }
#growth-pages { flex:1; container-type:size; overflow:auto; padding:var(--pad) }
.gr-pair,.gr-home { display:grid; grid-template-columns:1.14fr 1fr; gap:16px; align-items:start }
.gr-home { grid-template-columns:1fr 1.12fr }
.gr-rank { display:grid; gap:12px }
.gr-panel { padding:var(--pad); background:var(--rpg-panel); border:1px solid var(--edge); border-radius:11px }
.gr-detail { position:sticky; top:0; max-height:100cqh; overflow:auto }
#growth-win .gr-back { display:none }
.gr-head { gap:14px }
.gr-detail .gr-head { background:linear-gradient(110deg,#243e55,#1b3045); border-radius:8px; margin-bottom:14px; padding:15px }
#growth-win .gr-head h3 { font-size:20px }
.gr-row { justify-content:space-between; padding:9px 0; border-bottom:1px solid var(--edge) }
.gr-row:first-child { padding-top:0 }
.gr-row:last-child { padding-bottom:0; border-bottom:0 }
.gr-step { flex-shrink:0; text-align:center; line-height:1.25 }
.gr-step > div { width:68px; color:var(--dim) }
#growth-win .gr-step button { font:bold 22px/1 system-ui }
.gr-pips { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:2px; height:6px; margin-top:3px }
.gr-pips i { background:#344e65; border-radius:2px }
.gr-pips .on { background:var(--gold) }
.gr-groups,.gr-gates { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; margin:9px 0 3px }
#growth-win :is(.gr-groups,.gr-gates) button { flex-direction:column; padding:6px 0; gap:0; font-size:15px }
#growth-win :is(.gr-groups,.gr-gates) small { font-size:14px }
#growth-win .gr-groups button small { font-size:13px }
#growth-win .gr-stats > .gr-row:first-child { padding-bottom:4px; border-bottom:0 }
#growth-win .gr-stats > .gr-row:first-child strong { background:#10353f; padding:4px 10px; border-radius:6px; font-size:14px }
#growth-win .gr-stat .gr-tile > span { font-weight:600 }
#growth-win .gr-stat strong { margin-left:4px }
#growth-win .gr-stat > small { padding-left:40px }
#growth-win .gr-step button:enabled { color:var(--jade) }
#growth-win .gr-step b { font-size:17px }
#growth-win .gr-step span { font-size:13px }
#growth-win .gr-gates button { color:var(--dim); background:var(--rpg-inset); border-color:var(--edge) }
#growth-win .gr-gates button.gr-open { color:var(--jade); background:#1b3749; border-color:#519c9d }
.gr-gates span { position:relative; display:flex; margin-bottom:3px }
.gr-gates span svg:last-child { position:absolute; bottom:-1px; right:-6px; background:#111a32; border-radius:4px }
.gr-gates button:not(.gr-open) svg:first-child { filter:saturate(.55) }
.gr-stat { display:grid; grid-template-columns:1fr auto; gap:3px 6px; padding:7px 0; align-items:center; border-bottom:1px solid var(--edge) }
.gr-stat > small { grid-column:1/-1 }
#growth-win .gr-stat .gr-tile small { color:#99bdd3; font-size:13px }
#growth-win .gr-stats .gr-row:last-child button { flex-shrink:0 }
#growth-win .gr-exam b { display:flex; align-items:center; gap:4px; color:var(--dim); font-size:15px }
#growth-win .gr-exam p { margin:8px 0 4px }
#growth-win .gr-promotion h4 { margin:13px 0 4px }
.gr-options { margin:12px 0; flex-wrap:wrap }
.gr-options button,.gr-options select,.gr-quick button { flex:1 0 auto }
#growth-win .gr-detail > button.gr-gold { width:100%; margin:12px 0 6px }
.gr-quick { margin-top:10px }
#growth-win .gr-quick button { padding-inline:6px; flex:1 }
.gr-promotion { display:flex; flex-direction:column }
.gr-promotion .gr-options { margin:10px 0 0 }
#growth-win .gr-promotion > button { margin-top:8px }
.gr-try { flex-direction:column; justify-content:space-between; gap:12px; background:linear-gradient(120deg,#1b3647,var(--rpg-panel)) }
.gr-try .gr-options { width:100%; flex-wrap:nowrap; flex-shrink:0; margin:0 }
.gr-banner { position:relative; isolation:isolate; margin:0 0 15px; border-radius:8px; padding:14px 18px; line-height:1.4;
  background:linear-gradient(125deg,#12243d,#204160); overflow:hidden }
.gr-banner > svg {
  position:absolute; width:63%; height:100%; right:-2%; bottom:0; z-index:-1;
  mask-image:linear-gradient(90deg,transparent 12%,black 39%,black 76%,transparent 87%)
}
#growth-win .gr-banner h2 { font:700 32px/1.35 var(--rpg-font); margin:2px 0; color:var(--rpg-text) }
#growth-win .gr-banner > b { position:absolute; right:26%; bottom:6px; transform:translateX(50%); background:#07152bea;
  border:1px solid var(--rpg-brass); border-radius:6px; padding:2px 9px; font-size:15px }
#growth-win .gr-banner small { font-size:16px; font-weight:600; color:var(--jade) }
.gr-meter { margin-top:9px; width:50%; height:7px; border-radius:4px; background:#081322; overflow:hidden }
.gr-meter i { display:block; height:100%; background:linear-gradient(90deg,#3cbbbe,#b4ffe2) }

.gr-tile { text-align:left; width:100%; gap:10px }
.gr-tile > span { flex:1 }
.gr-choices,.gr-branches,.gr-filters,.gr-belt,.gr-tier > div { display:grid; gap:8px; grid-template-columns:repeat(2,minmax(0,1fr)) }
.gr-choices { grid-template-columns:repeat(6,minmax(0,1fr)); margin-bottom:12px }
.gr-branches { margin-bottom:8px }
.gr-branches .gr-tile { width:auto }
#growth-win :is(.gr-choices,.gr-fork,.gr-tier) button { padding:8px; gap:5px }
.gr-path { justify-content:center; color:var(--jade); margin-bottom:10px; flex-wrap:wrap }
.gr-fork { display:grid; grid-template-columns:1fr 26px 1fr; grid-template-rows:1fr 1fr; margin-top:14px; row-gap:6px }
.gr-fork > svg,.gr-fork button:first-child { grid-row:span 2; align-self:center }
.gr-fork > svg { height:100%; width:100% }
.gr-filters { grid-template-columns:repeat(9,1fr) }
#growth-win .gr-filters button { padding:5px 1px; font-size:15px }
.gr-search { position:relative; margin:10px 0 14px }
.gr-search label { flex:1; position:relative }
.gr-search label svg { position:absolute; left:10px }
#growth-win .gr-search input { width:100%; user-select:text; -webkit-user-select:text; font:16px var(--rpg-font); padding:0 44px 0 40px; background:var(--rpg-inset); color:var(--rpg-text); cursor:text }
.gr-search input::placeholder { color:var(--dim); opacity:1 }
#growth-win [data-do=clear-query] { background:none; box-shadow:none; border:none; margin-left:-52px; position:relative }
#growth-win .gr-tier h4 { display:flex; align-items:center; gap:10px; margin:12px 0 7px; color:#99c8ff; font-size:15px }
.gr-tier h4::after { content:''; flex:1; height:1px; background:linear-gradient(90deg,#49769b,transparent) }
.gr-tier button[aria-pressed=true] { position:relative }
.gr-tier em { font:14px var(--rpg-font); flex-shrink:0; color:var(--jade) }
.gr-tier .gr-lock { display:inline-flex; align-items:center }
.gr-tier .gr-lock span { position:absolute; clip-path:inset(50%); width:1px; height:1px }
#growth-win .gr-tier button:has(.gr-lock):not([aria-pressed=true]) { background:#122034; color:var(--dim); border-color:var(--edge) }
.gr-tier:has(.gr-training-badge) > div { grid-template-columns:repeat(auto-fit,minmax(min(100%,218px),1fr)) }
.gr-training-badge {
  display:inline-block; padding:2px 6px; border-radius:5px; white-space:nowrap;
  background:#143c38; color:var(--jade); border:1px solid #43877b; font:600 12px/1.3 var(--rpg-font)
}
.gr-training {
  display:grid; gap:5px; margin-top:10px; padding:10px 12px;
  background:linear-gradient(115deg,#153d40,#182f40); border:1px solid #356a65; border-radius:8px
}
.gr-training > div { display:flex; align-items:center; flex-wrap:wrap; gap:4px 9px }
#growth-win .gr-training small { color:#c5ebe5; margin-bottom:3px }
.gr-metrics { padding:12px; background:var(--rpg-inset); border-radius:8px }
.gr-metrics { display:grid; grid-template-columns:repeat(3,1fr); text-align:center }
.gr-metrics div+div { border-left:1px solid var(--line) }
.gr-belt { margin:6px 0 12px }
#growth-win .gr-belt button { padding:8px; text-align:left; justify-content:flex-start }
#growth-win .gr-belt b { flex:none; width:25px; height:25px; color:var(--gold); background:#101d34; font-size:16px; text-align:center; border:1px solid #956f40; border-radius:3px }
.gr-empty { display:grid; justify-items:center; text-align:center; padding:36px 0; gap:14px }
.big-text #growth-win,.big-text #growth-win small,.big-text #growth-win button { font-size:17px }
@media(min-width:701px) {
  .gr-quick { display:none }
  #growth-win .gr-demo-link { display:none }
  .gr-try { gap:7px; padding-block:12px }
  #growth-win .gr-try > small { width:100%; padding-left:46px; font-size:14px }
  #growth-win .gr-try .gr-head h3 { font-size:17px }
  #growth-win .gr-try .gr-head small { font-size:14px }
}
@media(min-width:951px) and (max-height:780px) {
  #growth-win { --pad:14px }
  #growth-win header { padding-block:8px }
  .gr-banner { padding-block:9px; margin-bottom:10px }
  #growth-win .gr-banner h2 { font-size:28px }
  #growth-win .gr-promotion h4 { margin:9px 0 0 }
  #growth-win .gr-exam p { margin:4px 0 0 }
  .gr-try { gap:4px; padding-block:9px }
  .gr-stat { padding-block:5px }
  .gr-rank { gap:8px }
}
@media(max-width:950px) {
  #growth-win header h2 { display:none }
  #growth-win { --pad:13px }
  #growth-pages { padding:10px }
  .gr-pair,.gr-home { gap:10px }
  .gr-choices { grid-template-columns:repeat(3,minmax(0,1fr)) }
  .gr-detail .gr-head,.gr-banner { margin:0 0 12px; padding:12px }
  .gr-tile,.gr-stats .gr-tile,.gr-step,.gr-belt,.gr-tier > div,#growth-win nav { gap:6px }
  .gr-step > div { width:56px }
  .gr-quick button svg:last-child { display:none }
  #growth-win .gr-options button,.gr-options select { padding-inline:7px }
  #growth-win .gr-search input { padding-right:34px }
}
@media(max-width:800px) {
  .gr-filters { grid-template-columns:repeat(3,1fr); gap:3px }
  #growth-win .gr-stat > small { padding-left:0 }
  .gr-fork { grid-template-columns:1fr 18px 1fr }
  #growth-win nav button { gap:4px }
  #growth-win button,.gr-stats .gr-tile { font-size:15px }
  #growth-win .gr-groups { gap:2px }
  #growth-win small { font-size:14px }
}
@media(max-width:700px),(max-height:570px) {
  .gr-pair { grid-template-columns:1fr; gap:9px }
  .gr-detail { position:static; max-height:none; overflow:visible }
  #growth-win .gr-back { display:flex; width:100%; margin-bottom:12px }
  .gr-detail .gr-head { margin:0 0 12px }
  #growth-pages:not(.gr-inspect) .gr-detail,.gr-inspect :is(.gr-tools,.gr-list) { display:none }
}
@media(max-width:700px) {
  #growth-win { width:calc(100vw - 10px); height:calc(100% - 10px); --pad:11px }
  #growth-win header,#growth-win nav,.gr-choices,.gr-filters { gap:4px }
  #growth-win header { padding:5px }
  #growth-win nav button { flex-direction:column; gap:2px; font-size:14px; line-height:1.2; padding:4px 0 }
  #growth-win header button[data-do=close] { flex-basis:44px }
  #growth-win nav .gr-icon { width:22px; height:22px }
  #growth-pages { padding:8px }
  .gr-home { grid-template-columns:1fr; gap:9px }
  .gr-try,.gr-rank { gap:8px }
  .gr-try .gr-head,.gr-detail .gr-head { gap:10px }
  #growth-win .gr-head h3 { font-size:18px }
  #growth-bar,#growth-note { padding:4px 10px; font-size:14px }
  #growth-bar span { display:none }
  #growth-win #growth-bar b { font-size:15px }
  .gr-choices .gr-tile { flex-direction:column; text-align:center; gap:3px }
  #growth-win .gr-choices button { padding:6px 2px }
  .gr-branches .gr-tile small { display:none }
  #growth-win .gr-tier button { padding-inline:5px }
  .gr-groups,.gr-gates { gap:4px }
  #growth-win .gr-tile small { font-size:13px }
  .gr-fork { grid-template-columns:1fr 22px 1fr }
  .gr-path { font-size:15px }
  .gr-stats .gr-tile .gr-icon { width:28px }
}
@media(max-width:380px) {
  #growth-win nav button,.big-text #growth-win nav button { font-size:clamp(13px,4vw,15px); letter-spacing:-.35px }
  #growth-win button,.gr-stats .gr-tile,#growth-win .gr-filters button { font-size:14px }
  #growth-win :is(.gr-groups,.gr-gates) button { font-size:14px }
  .gr-try .gr-head > svg,.gr-quick svg,.gr-stats .gr-tile .gr-icon { display:none }
  #growth-win .gr-stat .gr-tile small { font-size:13px }
  #growth-win .gr-search input { padding-inline:32px 6px }
  #growth-win .gr-search:has(button:not([hidden])) input { padding-right:42px }
  .gr-step > div { width:50px }
  .gr-tile { gap:4px }
  #growth-win :is(.gr-fork,.gr-belt,.gr-tier) button { padding-inline:4px }
  #growth-win .gr-tier .gr-icon:not(.gr-lock svg) { width:24px }
}
@media(max-height:570px) {
  #growth-win { height:calc(100% - 10px) }
  #growth-pages,#growth-win header,#growth-bar { padding-block:3px }
  #growth-win header button { min-height:44px; padding-block:4px }
  #growth-win nav button { flex-direction:row }
  #growth-bar span { display:none }
}
@media(max-height:570px) and (max-width:560px) {
  #growth-win nav .gr-icon { display:none }
}
`;
