/* 장소별 간판과 초상화. 선택색과 실행 버튼은 마탑의 공통 규칙을 쓴다. */
export default `
#growth-win[data-place] { --shop-color:var(--jade); --store:#173749; --trim:#4c9a95 }
#growth-win[data-place=merchant] { --shop-color:var(--gold); --store:#213d42; --trim:var(--rpg-brass) }
#growth-win[data-place=smith] { --shop-color:#ffbf93; --store:#44303b; --trim:#bc8267 }
#growth-win[data-place] header {
  background:linear-gradient(105deg,var(--store),var(--rpg-panel) 78%); padding:12px 18px; gap:14px
}
#growth-win[data-place] header h2 { display:block; margin:0; font-size:22px; color:var(--shop-color); white-space:nowrap }
#growth-win[data-place] header small { font-size:14px; white-space:nowrap }
.eq-welcome,.eq-routes,.eq-money,.eq-read,.eq-hint { display:flex; align-items:center; gap:9px }
.eq-welcome { flex:none; gap:13px }
.eq-portrait { width:60px; height:60px; border-radius:50%; background:radial-gradient(#ffe095,#dc8e50 70%); box-shadow:0 0 0 2px var(--rpg-brass) }
[data-place=smith] .eq-portrait { background:radial-gradient(#ffcd69,#c75932 70%) }
.eq-money {
  margin-left:auto; padding:6px 12px; flex:none; color:var(--gold); background:var(--rpg-inset);
  border-radius:8px; font-weight:700; font-size:17px; white-space:nowrap
}
.eq-voice { color:#e6e4db; padding-left:18px; border-left:1px solid var(--line) }
#growth-win .eq-hello { display:none }
.eq-routes { margin-left:12px }
#growth-win header .eq-routes button { flex:none; padding-inline:14px; gap:6px; background:#102539af }
.eq-hint { padding:10px; border-radius:8px; background:var(--rpg-inset) }
.eq-empty { display:grid; max-width:520px; margin:6vh auto; justify-items:center; gap:14px }
#growth-win .eq-empty p { margin:0 0 10px }
.eq-read { background:var(--rpg-inset); color:var(--rpg-text); border-radius:8px; padding:8px 4px; justify-content:center; text-align:center }
.eq-balance { padding:15px; border-radius:8px; background:var(--rpg-inset) }
.eq-balance .eq-row { padding-block:6px }
.eq-balance .eq-row:last-child { margin-top:7px; padding-top:11px; border-top:1px solid var(--line) }
#growth-win .eq-balance strong { font-size:21px }
.eq-complete,#growth-win [data-do=eq-allocation][aria-pressed=true] { color:var(--jade); border-color:currentColor }
.eq-balance .gr-meter { margin:6px 0 }
.eq-relic { display:grid; gap:9px; padding:12px; background:var(--rpg-inset); border-radius:10px; border:1px solid #665287 }
.eq-relic strong,.eq-relic h4 { color:#dbbeff }
#growth-win .eq-relic button[aria-pressed=true] { color:var(--jade); opacity:1; border-color:currentColor }
#growth-win .eq-relic button { display:block; white-space:normal; line-height:1.4; height:auto; min-height:42px }
.eq-anvil { display:grid; grid-template-columns:repeat(3,1fr); gap:6px }
.eq-anvil>span { text-align:center; background:var(--rpg-inset); border:1px solid var(--edge); border-radius:8px; padding:8px 0; font-weight:700 }
.eq-anvil .next { border-color:var(--trim); color:var(--shop-color); background:var(--store) }
.eq-anvil .done { color:var(--jade) }
#growth-win .eq-anvil small { font-size:13px }
#growth-win [data-do=eq-buy].gr-gold:enabled :is(.eq-grade,.eq-price,small) { color:inherit }
.eq-price { display:block; color:var(--gold); font-weight:600 }
[data-do=eq-buy]:disabled .eq-price { color:var(--dim) }
#growth-win:not([data-place=gear]) .eq-modes { grid-template-columns:repeat(3,minmax(0,1fr)) }
.eq-row,.eq-row>span,.eq-flex { display:flex; align-items:center; gap:6px }
.eq-row { justify-content:space-between }
.eq-row>span:last-child { flex-shrink:0 }
.eq-flex>* { flex:1 }
.eq-slots,.eq-modes,.eq-items,.eq-pair,.eq-deal,.eq-track { display:grid; gap:8px }
.eq-modes { grid-template-columns:repeat(4,minmax(0,1fr)); gap:4px }
.eq-slots { grid-template-columns:repeat(6,minmax(0,1fr)) }
.eq-slots button { flex-direction:column }
.eq-pair,.eq-items { grid-template-columns:repeat(2,minmax(0,1fr)) }
.eq-count { padding-left:6px; font-size:15px; color:var(--jade) }
.eq-catalog,.eq-body { display:flex; flex-direction:column; gap:12px }
#growth-win .eq-catalog select { width:100%; font-size:14px; border-color:var(--edge) }
#growth-win .eq-slots button,#growth-win .eq-modes button { padding:5px 1px; gap:4px; font-size:15px }
#growth-win .eq-slots button:not([aria-pressed=true]) { background:var(--rpg-inset); border-color:transparent; color:var(--dim) }
#growth-win .eq-slots button.eq-filled:not([aria-pressed=true]) { background:#142f3d; color:var(--jade); border-color:#336565 }
.eq-slots .gr-icon { filter:saturate(.7); opacity:.86 }
#growth-win .eq-summary [data-do=eq-clear] { padding:0 8px; min-height:36px; font-size:14px; color:var(--jade); border-color:transparent }
#growth-win .eq-items button { justify-content:flex-start; padding:9px; min-height:67px; text-align:left; gap:11px }
#growth-win .eq-items button:not([aria-pressed=true]) { border-color:transparent }
.eq-items .eq-icon {
  position:relative; display:flex; align-items:center; justify-content:center; flex-shrink:0; border-radius:8px;
  background:radial-gradient(ellipse at bottom,#294866,#0e1c2e); border-bottom:2px solid var(--tier,var(--line))
}
#growth-win .eq-items .eq-missing:not([aria-pressed=true]) { color:var(--dim); background:#122134 }
.eq-items .eq-missing:not([aria-pressed=true]) .eq-icon { filter:grayscale(.5); opacity:.73 }
.eq-items em {
  position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); padding:0 5px; white-space:nowrap;
  font:700 11px/1.55 var(--rpg-font); color:#e1fff7; background:#155653; border-radius:4px
}
.eq-grade { white-space:nowrap; font-weight:600; color:var(--tone) }
.eq-grade i { margin-left:4px; font:10px/1 sans-serif; letter-spacing:-1px }
#growth-win .eq-items small { margin-top:3px; font-size:14px }
#growth-win .eq-hero {
  position:relative; isolation:isolate; padding:15px 17px; gap:16px; margin:0; border-radius:9px;
  background:linear-gradient(108deg,#284359,#1e3349); border-left:3px solid var(--tone)
}
#growth-win .eq-hero h3 { font-size:22px; padding-block:3px }
.eq-hero>div:first-child {
  display:grid; place-items:center; width:82px; height:82px; flex:none; position:relative;
  border-radius:50%; background:radial-gradient(#719fc5aa,#7cb9ea14 67%,transparent 72%)
}
.eq-hero>div:first-child::before {
  content:""; position:absolute; z-index:-1; inset:1px; border-radius:50%; border:1px solid var(--tone); opacity:.55
}
.eq-hero svg { filter:drop-shadow(0 3px 2px #09132f7a) }
#growth-win .eq-main strong { font-size:22px }
#growth-win .eq-body h4,#growth-win .eq-deal h4 { margin:0 }
.eq-compare,.eq-awake,.eq-track { background:var(--rpg-inset); border-radius:8px; padding:12px }
.eq-compare .eq-row { margin-top:8px; flex-wrap:wrap }
.eq-compare .eq-values { color:var(--dim); margin-left:auto; flex-wrap:wrap }
.eq-values strong { display:flex; align-items:center; gap:8px }
.eq-delta { background:#265e574d; border-radius:5px; padding:2px 6px; font-size:13px }
.eq-alert .eq-delta { background:#a9574638 }
#growth-win .eq-alert { color:#ffb7a0 }
#growth-win .eq-body button { padding-inline:6px }
#growth-win .eq-body button[data-do=eq-option][aria-pressed=true] small { color:var(--jade) }
.eq-shop .eq-flex,.eq-awake .eq-pair,.eq-effect small,.eq-odds { margin-block:7px }
.eq-loot { padding-top:8px; border-top:1px solid var(--edge) }
.eq-body summary,.eq-journey summary {
  cursor:pointer; padding:11px 12px; min-height:44px; font-size:14px; font-weight:600;
  background:var(--rpg-inset); border-radius:8px
}
.eq-body details[open] summary { color:var(--gold); margin-bottom:6px }
.eq-body table { width:100%; border-collapse:collapse; font-size:14px; text-align:center; margin-block:6px; font-variant-numeric:tabular-nums }
.eq-body th,.eq-body td { padding-block:5px; border-bottom:1px solid var(--line) }
.eq-body thead th { color:var(--dim); background:#13243e }
.eq-body td { color:var(--jade) }
.eq-track { gap:12px }
.eq-track .gr-meter,.eq-awake .gr-meter { margin-block:4px; width:100%; height:9px }
.eq-deal { grid-template-columns:1fr 1.05fr; align-items:start; gap:24px; max-width:900px; margin:auto }
.eq-deal>div>*+* { margin-top:10px }
.eq-submit { padding-block:6px }
@media(max-width:950px) {
  .eq-layout .gr-panel,.eq-deal { padding:10px }
  #growth-win .eq-hero { padding:12px; gap:10px }
  #growth-win .eq-hero h3 { font-size:19px }
  .eq-hero>div:first-child { width:74px; height:74px }
  .eq-hero svg { width:68px; height:68px }
  #growth-win .eq-items button { padding:5px; gap:5px; font-size:15px }
  .eq-items .eq-grade i { font-size:8px }
  .eq-catalog,.eq-body { gap:8px }
  .eq-modes,.eq-slots,.eq-items,.eq-pair { gap:4px }
  #growth-win .eq-slots button { font-size:14px; white-space:nowrap; min-width:0 }
  .eq-deal { gap:14px }
  #growth-win .eq-pair button { padding-inline:4px }
}
@media(max-width:700px),(max-height:570px) {
  .eq-deal { grid-template-columns:1fr }
}
@media(max-width:420px),(min-width:701px) and (max-width:790px) {
  #growth-win .eq-items button { padding:5px; gap:5px; font-size:14px }
  #growth-win .eq-items small { font-size:13px }
  #growth-win .eq-flex button { font-size:14px }
  .eq-items svg { width:36px; height:36px }
  .eq-items .eq-grade i { font-size:7px; margin-left:2px }
  .eq-compare,.eq-awake,.eq-track { padding:8px }
  .eq-row { gap:3px; font-size:14px }
  #growth-win .eq-main strong { font-size:19px }
  #growth-win .eq-flex button { padding:4px 1px }
  #growth-win .eq-shop .eq-flex small { font-size:13px }
  .eq-flex { gap:4px }
}
@media(min-width:600px) and (max-height:570px) {
  .eq-catalog { display:grid; grid-template-columns:1.06fr 1fr; align-items:center; gap:6px }
  .eq-catalog > :not(.eq-modes,.eq-slots,.eq-pair,:first-child) { grid-column:1/-1 }
  .eq-slots { gap:3px }
  #growth-win .eq-slots button { min-height:46px; font-size:13px; gap:1px; padding-block:1px }
  .eq-slots svg { width:24px; height:24px }
  .eq-items { grid-template-columns:repeat(3,minmax(0,1fr)) }
  .eq-deal { grid-template-columns:minmax(0,1fr) minmax(300px,1.18fr); gap:15px }
  .eq-deal>div:first-child { position:sticky; top:0; align-self:start }
  .eq-deal .eq-row { font-size:14px }
  .eq-deal .eq-row>span { flex-shrink:1 }
  #growth-win .eq-hero { padding:8px; gap:9px }
  .eq-hero>div:first-child,.eq-hero svg { width:54px; height:54px }
  .eq-deal .eq-hero>div:first-child,.eq-deal .eq-hero svg { width:48px; height:48px }
  #growth-win .eq-deal .eq-hero h3 { font-size:16px }
  .eq-submit { padding-block:4px }
  .eq-compare { padding:6px }
  .eq-deal>div>*+* { margin-top:6px }
  #growth-win .eq-layout .gr-back { position:absolute; right:12px; top:17px; z-index:1; width:auto; padding-inline:9px }
  .eq-layout .gr-detail { position:relative }
  #growth-win .eq-layout .gr-detail .eq-hero { padding-right:130px }
  .eq-body { gap:5px }
}
@media(max-width:950px) {
  #growth-win[data-place] header { gap:8px; padding:8px }
  #growth-win[data-place] header h2 { font-size:20px }
  .eq-portrait { width:56px; height:56px }
  .eq-welcome { gap:9px }
  .eq-money { font-size:16px; gap:5px }
  .eq-voice { font-size:15px; padding-left:9px }
  #growth-win header .eq-routes button { font-size:15px; padding-inline:7px }
  .eq-routes { gap:5px; margin:0 }
}
@media(max-width:700px) {
  #growth-win[data-place] header { padding:6px 8px }
  .eq-voice { display:none }
  #growth-win .eq-hello { display:block; font-size:13px; color:var(--shop-color) }
  #growth-win[data-place] header h2 { font-size:18px }
  #growth-win[data-place] header small { font-size:13px }
  .eq-welcome svg { width:46px; height:46px }
  .eq-money { font-size:15px; padding:6px }
  .eq-money svg { width:22px; height:22px }
  #growth-win header .eq-routes button { font-size:14px; padding-inline:5px }
}
@media(max-width:599px) {
  #growth-win[data-place=gear] header { flex-wrap:wrap }
  .eq-routes { order:5; flex:1 0 100% }
  #growth-win header .eq-routes button { flex:1; min-height:44px }
  #growth-win .eq-anvil small { font-size:13px }
}
@media(max-width:380px) {
  #growth-win[data-place] header { gap:5px; padding:6px }
  .eq-money { font-size:14px; padding:6px 4px; gap:3px }
  .eq-welcome { gap:7px }
  .eq-welcome svg { width:42px; height:42px }
}
@media(max-height:570px) {
  #growth-win[data-place] header { padding:4px 8px }
  .eq-welcome svg { width:42px; height:42px }
  #growth-win[data-place] header h2 { font-size:17px }
  .eq-balance { padding:6px }
  .eq-balance .eq-row { padding-block:2px }
  .eq-balance .eq-row:last-child { padding-top:4px; margin-top:4px }
  .eq-submit { padding:0 }
  #growth-win .eq-anvil>span { padding-block:2px }
}
`;
