/* 마탑은 필드의 금테·나무 단추와 같은 글꼴을 쓴다. 선택은 밝은 테두리, 실행은 금색 면으로 구분한다. */
export default `
#growth-win {
  --gold:#ffdd93; --jade:#91edd6; --line:#425878; --dim:#c1d2e9; --navy:#101b30;
  width:min(1016px,96vw); height:min(740px,95vh); height:min(740px,95dvh);
  max-width:calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 10px);
  max-height:calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 10px);
  padding:0; box-sizing:border-box; border:2px solid #e3b66e; color:#fff5df; background:#111b31;
  box-shadow:0 0 0 3px #332118,inset 0 0 0 3px #422918,0 12px 48px #010617aa;
  font:16px/1.5 JnBody,sans-serif; word-break:keep-all; overflow-wrap:anywhere; text-align:left;
}
#growth-win::backdrop { background:rgba(5,9,22,.72) }
#growth-win * { box-sizing:border-box; min-width:0 }
#growth-win [hidden],#growth-bar:empty,#growth-note:empty,.gr-options:empty,.gr-branches:empty { display:none }
.gr-frame { display:flex; flex-direction:column; margin:4px; height:calc(100% - 8px); background:radial-gradient(ellipse at top,#263f60,transparent 75%) }
#growth-win header,#growth-win nav,.gr-tile,.gr-row,.gr-step,.gr-options,.gr-path,.gr-try,.gr-head,#growth-bar,
#growth-win button,.gr-quick,.gr-search,.gr-search label { display:flex; align-items:center; gap:8px }
#growth-win header { padding:9px; border-block:1px solid #c58d4c; background:linear-gradient(#75442d,#3a221c); box-shadow:inset 0 2px #ffc47236 }
#growth-win nav { flex:1 }
#growth-win h2,#growth-win h3,#growth-win h4,#growth-win p,#growth-win dl,#growth-win dd { margin:0 }
#growth-win h2,#growth-win h3,#growth-win h4,#growth-win strong,#growth-win b,#growth-win dd {
  font:700 18px/1.4 JnTitle,sans-serif; color:var(--gold)
}
#growth-win h2 { font-size:25px; margin-inline:12px 15px; text-shadow:0 2px #2b1715 }
#growth-win h4 { margin:15px 0 6px; font-size:16px }
#growth-win strong,#growth-win dd { color:var(--jade); font-size:16px }
#growth-win small,#growth-win dt { display:block; font:15px/1.42 JnBody,sans-serif; color:var(--dim) }
#growth-win p { margin:9px 0 14px }
#growth-win svg { flex-shrink:0; pointer-events:none }
#growth-win button,#growth-win select,#growth-win input {
  min-height:44px; font:700 16px/1.34 JnTitle,sans-serif; color:#fff4d8;
  background:linear-gradient(#2d4463,#20314c); border:1px solid #607999; border-radius:4px;
  cursor:pointer; min-width:44px; padding:7px 12px; touch-action:manipulation;
  box-shadow:inset 0 1px #ffffff24,0 2px #0c1526; -webkit-tap-highlight-color:transparent
}
#growth-win button { justify-content:center }
#growth-win button:enabled:hover { border-color:var(--gold); filter:brightness(1.1) }
#growth-win button:enabled:active { transform:translateY(1px) }
#growth-win :focus-visible { outline:2px solid var(--jade); outline-offset:2px }
#growth-win button[aria-pressed=true] { border-color:#ffe39d; color:#ffe7a7; background:linear-gradient(#445877,#284064);
  box-shadow:inset 0 0 0 1px #e6b861,0 2px #090f1c }
#growth-win button[aria-pressed=true] small { color:#ffedbe }
#growth-win button:disabled { color:#b4c1d3; background:#1a273c; border-color:#42516b; cursor:default; box-shadow:none }
#growth-win select { color-scheme:dark; background:#17263f; padding-inline:9px }
#growth-win header button { flex:1; background:#45251c; border-color:#bc8854; padding:7px 4px; min-height:48px }
#growth-win header button[data-do=close] { flex:0 0 48px }
#growth-win header button[aria-pressed=true],#growth-win .gr-gold:enabled,#growth-win .gr-filters button[aria-pressed=true] {
  color:#3b2113; background:linear-gradient(#ffeab0,#e6a549); border-color:#ffde8e;
  box-shadow:inset 0 2px #fff3cb,0 2px #7c461e
}
#growth-bar,#growth-note { padding:6px 18px; text-align:center; color:var(--jade); background:#173940; justify-content:space-between }
#growth-win #growth-bar b { display:flex; align-items:center; gap:8px; font-size:16px; color:var(--jade) }
#growth-note.gr-error { color:#ffcdab; background:#5b2521 }
#growth-pages { flex:1; container-type:size; overflow:auto; overscroll-behavior:contain; scrollbar-color:#b2915a #111b2e; padding:18px; scroll-padding:6px }
.gr-pair,.gr-home { display:grid; grid-template-columns:1.15fr 1fr; gap:16px; align-items:start }
.gr-home { grid-template-columns:1fr 1.12fr }
.gr-rank { display:grid; gap:12px }
.gr-panel { padding:18px; background:linear-gradient(112deg,#1f304c,#17243e); border:1px solid #576b88;
  box-shadow:inset 0 0 0 3px #101a2b,inset 0 4px #c2e9ff17,0 2px #0b1324; border-radius:4px }
.gr-detail { position:sticky; top:0; border-color:#c49c60; max-height:100cqh; overflow:auto; scrollbar-color:#b2915a #111b2e }
#growth-win .gr-back { display:none }
.gr-head { gap:14px }
.gr-detail .gr-head { background:linear-gradient(100deg,#345274,#263550); margin:-14px -14px 12px; padding:16px; border-bottom:1px solid #5c7293 }
#growth-win .gr-head h3 { font-size:20px }
.gr-row { justify-content:space-between; padding:9px 0; border-bottom:1px solid var(--line) }
.gr-row:first-child { padding-top:0 }
.gr-row:last-child { padding-bottom:0; border-bottom:0 }
.gr-step { flex-shrink:0; text-align:center; line-height:1.25 }
.gr-step > div { width:68px; color:var(--dim) }
#growth-win .gr-step button { font:bold 22px/1 system-ui }
.gr-pips { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:2px; height:6px; margin-top:3px }
.gr-pips i { background:#425674 }
.gr-pips .on { background:var(--gold) }
.gr-groups,.gr-gates { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; margin:9px 0 3px }
#growth-win :is(.gr-groups,.gr-gates) button { flex-direction:column; padding:6px 0; gap:0; font-size:15px }
#growth-win :is(.gr-groups,.gr-gates) small { font-size:14px }
#growth-win .gr-groups button[aria-pressed=true] { box-shadow:inset 0 -3px var(--gold); color:var(--gold) }
#growth-win .gr-gates button { color:#d3e2f6; background:#14223a }
#growth-win .gr-gates button.gr-open { color:var(--jade); background:#1b3749; border-color:#519c9d }
.gr-gates span { position:relative; display:flex; margin-bottom:3px }
.gr-gates span svg:last-child { position:absolute; bottom:-1px; right:-6px; background:#111a32; border-radius:4px }
.gr-gates button:not(.gr-open) svg:first-child { filter:saturate(.55) }
.gr-stat { display:grid; grid-template-columns:1fr auto; gap:3px 6px; padding:7px 0; align-items:center; border-bottom:1px solid var(--line) }
.gr-stat > small { grid-column:1/-1 }
#growth-win .gr-stat .gr-tile small { color:#9fc5ef; font-size:14px }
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
.gr-try { flex-direction:column; justify-content:space-between; gap:12px; background:linear-gradient(120deg,#1f3c50,#17253b) }
.gr-try .gr-options { width:100%; flex-wrap:nowrap; flex-shrink:0; margin:0 }
.gr-banner { position:relative; isolation:isolate; margin:-14px -14px 14px; padding:14px 18px; line-height:1.4;
  background:linear-gradient(125deg,#11203c,#23436b); border-bottom:1px solid #778e9f; overflow:hidden }
.gr-banner > svg { position:absolute; width:63%; height:100%; right:-2%; bottom:0; z-index:-1 }
#growth-win .gr-banner h2 { font-size:32px; margin:2px 0; color:#ffdf95 }
#growth-win .gr-banner > b { position:absolute; right:26%; bottom:6px; transform:translateX(50%); background:#07152bea;
  border:1px solid #ccaa71; border-radius:4px; text-shadow:0 2px #0b101c; padding:1px 8px; font-size:17px }
#growth-win .gr-banner small { font:700 17px/1.4 JnTitle,sans-serif; color:#a1f6e3 }
.gr-meter { margin-top:9px; width:50%; height:12px; padding:2px; background:#070f1d; border:1px solid #8298ad }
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
#growth-win .gr-search input { width:100%; user-select:text; -webkit-user-select:text; font:16px JnBody,sans-serif; padding:0 44px 0 40px; background:#101d34; color:#fff; cursor:text; box-shadow:inset 0 2px #060d1c }
.gr-search input::placeholder { color:var(--dim); opacity:1 }
#growth-win [data-do=clear-query] { background:none; box-shadow:none; border:none; margin-left:-52px; position:relative }
#growth-win .gr-tier h4 { display:flex; align-items:center; gap:10px; margin:12px 0 7px; color:#99c8ff; font-size:15px }
.gr-tier h4::after { content:''; flex:1; height:1px; background:linear-gradient(90deg,#49769b,transparent) }
.gr-tier button[aria-pressed=true] { position:relative }
.gr-tier em { font:14px JnBody,sans-serif; flex-shrink:0; color:var(--jade) }
.gr-tier .gr-lock { display:inline-flex; align-items:center }
.gr-tier .gr-lock span { position:absolute; clip-path:inset(50%); width:1px; height:1px }
#growth-win .gr-tier button:has(.gr-lock):not([aria-pressed=true]) { background:#1b2a43; color:#c1cee1; border-color:#455977 }
.gr-metrics { padding:12px; background:#101d34; border:1px solid var(--line) }
.gr-metrics { display:grid; grid-template-columns:repeat(3,1fr); text-align:center }
.gr-metrics div+div { border-left:1px solid var(--line) }
.gr-belt { margin:6px 0 12px }
#growth-win .gr-belt button { padding:8px; text-align:left; justify-content:flex-start }
#growth-win .gr-belt b { flex:none; width:25px; height:25px; color:var(--gold); background:#101d34; font-size:16px; text-align:center; border:1px solid #956f40; border-radius:3px }
.gr-empty { display:grid; justify-items:center; text-align:center; padding:36px 0; gap:14px }
.big-text #growth-win,.big-text #growth-win small,.big-text #growth-win button { font-size:17px }
@media(min-width:701px) {
  .gr-quick { display:none }
  .gr-try { gap:8px; padding-block:12px }
  #growth-win .gr-try > small { font-size:14px }
  #growth-win .gr-try .gr-head h3 { font-size:17px }
  #growth-win .gr-try .gr-head small { font-size:14px }
}
@media(max-width:950px) {
  #growth-win header h2 { display:none }
  .gr-frame { margin:3px; height:calc(100% - 6px) }
  #growth-pages { padding:10px }
  .gr-pair,.gr-home { gap:10px }
  .gr-panel { padding:13px }
  .gr-choices { grid-template-columns:repeat(3,minmax(0,1fr)) }
  .gr-detail .gr-head,.gr-banner { margin:-9px -9px 12px; padding:14px }
  .gr-tile,.gr-stats .gr-tile,.gr-step,.gr-belt,.gr-tier > div,#growth-win nav { gap:6px }
  .gr-step > div { width:56px }
  .gr-quick button svg:last-child { display:none }
  #growth-win .gr-options button,.gr-options select { padding-inline:7px }
  #growth-win .gr-search input { padding-right:34px }
}
@media(max-width:800px) {
  .gr-filters { grid-template-columns:repeat(3,1fr) }
  .gr-fork { grid-template-columns:1fr 18px 1fr }
  #growth-win nav button { gap:4px }
  #growth-win button,.gr-stats .gr-tile { font-size:15px }
  #growth-win small { font-size:14px }
}
@media(max-width:700px),(max-height:570px) {
  .gr-pair { grid-template-columns:1fr; gap:9px }
  .gr-detail { position:static; max-height:none; overflow:visible }
  #growth-win .gr-back { display:flex; width:100%; margin-bottom:12px }
  .gr-detail .gr-head { margin:0 -9px 12px; border-top:1px solid #5c7293 }
  #growth-pages:not(.gr-inspect) .gr-detail,.gr-inspect :is(.gr-tools,.gr-list) { display:none }
}
@media(max-width:700px) {
  #growth-win { width:calc(100vw - 10px); height:calc(100% - 10px) }
  #growth-win header,#growth-win nav,.gr-choices,.gr-filters { gap:4px }
  #growth-win header { padding:4px }
  #growth-win nav button { flex-direction:column; gap:2px; font-size:14px; line-height:1.2; padding:4px 0 }
  #growth-win header button[data-do=close] { flex-basis:44px }
  #growth-win nav .gr-icon { width:24px; height:24px }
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
  #growth-win .gr-tile small { font-size:14px }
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
