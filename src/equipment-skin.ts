/* 독립 장비 창과 마을의 두 가게. 공통 프레임 위에 장소별 색과 인물을 올린다. */
export default `
#growth-win[data-place] { --shop-color:#94f3df; --store:#14354a; --trim:#5ac7b4; --light:#225663 }
#growth-win[data-place=merchant] { --shop-color:#ffde88; --store:#263b42; --trim:#daa15a; --light:#385d59 }
#growth-win[data-place=smith] { --shop-color:#ffba88; --store:#452836; --trim:#d58863; --light:#723d32 }
#growth-win[data-place] header {
  background:linear-gradient(110deg,var(--light),var(--store) 77%,#152238); border-color:var(--trim);
  padding:8px 12px; gap:14px; min-height:fit-content
}
#growth-win[data-place] header h2 { display:block; margin:0; font-size:23px; color:var(--shop-color); white-space:nowrap }
#growth-win[data-place] header small { color:#ffeed9; font-size:15px; white-space:nowrap }
#growth-win[data-place] header button { background:#0b162e73; border-color:var(--trim) }
.eq-welcome,.eq-routes,.eq-money,.eq-read,.eq-hint { display:flex; align-items:center; gap:9px }
.eq-welcome { flex:none; gap:13px }
.eq-portrait { border-radius:50%; background:radial-gradient(#ffe095,#dc8e50 70%); box-shadow:0 0 0 2px #241c28,0 0 0 3px #ffcc86 }
[data-place=smith] .eq-portrait { background:radial-gradient(#ffcd69,#c75932 70%) }
.eq-money {
  margin-left:auto; padding:7px 11px; flex:none; color:#ffdf85; background:#221e28c9; border:1px solid #b98853;
  border-radius:4px; font:700 18px JnTitle,sans-serif; font-variant-numeric:tabular-nums; white-space:nowrap
}
.eq-voice { color:#fff0d4; font-size:16px; padding-left:16px; border-left:1px solid #efe1b35c }
#growth-win .eq-hello { display:none }
.eq-routes { margin-left:12px }
#growth-win header .eq-routes button { flex:none; padding-inline:12px; gap:5px }
.eq-hint { padding:9px; border-radius:4px; background:#112339; border:1px solid var(--line) }
.eq-empty { display:grid; max-width:560px; margin:4vh auto; justify-items:center; gap:10px }
#growth-win .eq-empty p { margin:0 0 10px }
.eq-layout .gr-detail { border-color:var(--trim) }
.eq-read { background:#14253d; color:#dfecfa; border:1px solid var(--line); border-radius:4px; padding:7px 4px; justify-content:center; text-align:center }
.eq-balance { padding:12px; border:1px solid var(--line); border-radius:4px; background:#101e33 }
.eq-balance .eq-row { padding-block:5px; font-variant-numeric:tabular-nums }
.eq-balance .eq-row:last-child { margin-top:7px; padding-top:11px; border-top:1px solid var(--line) }
#growth-win .eq-balance strong { font-size:21px }
.eq-anvil { display:grid; grid-template-columns:repeat(3,1fr); gap:5px }
.eq-anvil>span { text-align:center; background:#152439; color:#e4effa; border:1px solid var(--line); border-radius:4px; padding-block:6px; font:16px JnTitle,sans-serif }
.eq-anvil .next { border-color:var(--trim); color:var(--shop-color); background:var(--store) }
.eq-anvil .done { border-color:#58b5a4; color:var(--jade) }
#growth-win .eq-anvil small { font-size:14px }
#growth-win [data-do=eq-buy]:enabled { border-color:var(--trim); background:linear-gradient(var(--light),var(--store)); color:#fff5de }
#growth-win [data-do=eq-buy].gr-gold:enabled { color:#3b2113; background:linear-gradient(#ffecb4,#e8ac50); border-color:#ffebad }
#growth-win [data-do=eq-buy].gr-gold:enabled :is(.eq-grade,.eq-price,small) { color:#3b2113!important; text-shadow:none }
.eq-price { display:block; color:#ffde84; font-family:JnTitle,sans-serif }
[data-do=eq-buy]:disabled .eq-price { color:var(--dim) }
#growth-win:not([data-place=gear]) .eq-modes { grid-template-columns:repeat(3,minmax(0,1fr)) }
.eq-row,.eq-row>span,.eq-flex { display:flex; align-items:center; gap:6px }
.eq-row { justify-content:space-between }
.eq-row>span:last-child { flex-shrink:0 }
.eq-flex>* { flex:1 }
.eq-slots,.eq-modes,.eq-items,.eq-pair,.eq-deal,.eq-track { display:grid; gap:7px }
.eq-modes { grid-template-columns:repeat(4,1fr) }
.eq-slots { grid-template-columns:repeat(6,1fr) }
.eq-slots button { flex-direction:column }
.eq-pair,.eq-items { grid-template-columns:repeat(2,minmax(0,1fr)) }
.eq-layout .gr-panel { padding:15px }
.eq-catalog,.eq-body { display:flex; flex-direction:column; gap:11px }
#growth-win .eq-catalog select { width:100% }
#growth-win .eq-slots button,#growth-win .eq-modes button { padding:5px 1px; gap:3px; font-size:15px }
#growth-win .eq-modes [aria-pressed=true] {
  background:linear-gradient(#ffeaaf,#dea34d); color:#352011; box-shadow:inset 0 2px #fff3cb,0 2px #7c461e
}
#growth-win .eq-slots button:not([aria-pressed=true]) { background:#13233e; border-color:#445a78 }
#growth-win .eq-slots button.eq-filled:not([aria-pressed=true]) { background:#1d454e; border-color:#53978f; color:var(--jade) }
.eq-slots .gr-icon { filter:saturate(.5); opacity:.7 }
#growth-win .eq-items button { justify-content:flex-start; padding:8px; min-height:69px; text-align:left; gap:9px }
.eq-items button>span:first-child { position:relative; display:flex; flex-shrink:0 }
.eq-items em {
  position:absolute; bottom:-5px; left:50%; transform:translateX(-50%); padding:1px 5px; white-space:nowrap;
  font:13px JnTitle,sans-serif; color:var(--jade); background:#092739; border:1px solid #5fbbb8; border-radius:3px
}
.eq-grade { white-space:nowrap; font-family:JnTitle,sans-serif; text-shadow:0 1px #0c1a31 }
.eq-grade i { margin-left:4px; font:10px/1 sans-serif; letter-spacing:-1px }
#growth-win .eq-items small { margin-top:3px; font-size:14px }
#growth-win .eq-hero {
  overflow:hidden; position:relative; isolation:isolate; padding:15px; gap:13px; margin:-11px -11px 0;
  border-bottom:1px solid #607d9c; background:linear-gradient(120deg,#173354,#2b4565 65%,#182945)
}
#growth-win .eq-hero h3 { font-size:22px; color:#fff2cf; padding-block:3px }
.eq-hero>div:first-child {
  display:grid; place-items:center; width:88px; height:88px; flex:none; position:relative;
  border-radius:50%; background:radial-gradient(#719fc5aa,#7cb9ea14 67%,transparent 72%)
}
.eq-hero>div:first-child::before,.eq-hero>div:first-child::after {
  content:""; position:absolute; z-index:-1; inset:2px; border-radius:50%; border:1px solid var(--tone); opacity:.7
}
.eq-hero>div:first-child::after { inset:-4px; border:2px dotted var(--tone); opacity:.5 }
.eq-hero svg { filter:drop-shadow(0 3px 2px #09132f7a) }
#growth-win .eq-main strong { font-size:22px }
#growth-win .eq-body h4,#growth-win .eq-deal h4 { margin:0 }
.eq-compare,.eq-awake,.eq-track { background:#112039; border:1px solid var(--line); border-radius:4px; padding:10px }
.eq-compare .eq-row { margin-top:5px; font-variant-numeric:tabular-nums }
#growth-win .eq-alert { color:#ffbf9b }
#growth-win .eq-body button { padding-inline:6px }
#growth-win .eq-body button[data-do=eq-option][aria-pressed=true] {
  border-color:#72c5b7; color:var(--jade); background:#193e49; box-shadow:inset 0 -2px #72c5b7
}
#growth-win .eq-body button[data-do=eq-option][aria-pressed=true] small { color:var(--jade) }
#growth-win .eq-body button[data-do=eq-option]:disabled:not([aria-pressed=true]) { color:#c6d1df }
.eq-shop .eq-flex,.eq-awake .eq-pair,.eq-effect small,.eq-odds { margin-block:6px }
.eq-shop .eq-flex button { background:#263d61 }
.eq-loot { padding-top:8px; border-top:1px solid var(--line) }
.eq-body summary,.eq-journey summary {
  cursor:pointer; padding:10px 7px; color:#dcecff; min-height:44px; font:15px/1.5 JnTitle,sans-serif;
  background:#12233d; border:1px solid var(--line); border-radius:3px
}
.eq-body details[open] summary { color:var(--gold); margin-bottom:6px }
.eq-body table { width:100%; border-collapse:collapse; font-size:14px; text-align:center; margin-block:6px; font-variant-numeric:tabular-nums }
.eq-body th,.eq-body td { padding-block:5px; border-bottom:1px solid var(--line) }
.eq-body thead th { color:var(--dim); background:#13243e }
.eq-body td { color:var(--jade) }
.eq-track { gap:12px }
.eq-track .gr-meter,.eq-awake .gr-meter { margin-block:4px; width:100%; height:9px }
.eq-deal { grid-template-columns:1fr 1.12fr; align-items:start; gap:22px }
.eq-deal>div>*+* { margin-top:10px }
.eq-submit { padding-block:6px }
@media(max-width:950px) {
  .eq-layout .gr-panel,.eq-deal { padding:10px }
  #growth-win .eq-hero { padding:12px; margin:-6px -6px 0; gap:10px }
  #growth-win .eq-hero h3 { font-size:19px }
  .eq-hero>div:first-child { width:74px; height:74px }
  .eq-hero svg { width:68px; height:68px }
  #growth-win .eq-items button { padding:5px; gap:5px; font-size:15px }
  .eq-items .eq-grade i { font-size:8px }
  .eq-catalog,.eq-body { gap:8px }
  .eq-modes,.eq-slots,.eq-items,.eq-pair { gap:4px }
  #growth-win .eq-slots button { font-size:14px; white-space:nowrap }
  .eq-deal { gap:14px }
  #growth-win .eq-pair button { padding-inline:4px }
}
@media(max-width:700px),(max-height:570px) {
  #growth-win .gr-detail .eq-hero { margin-top:0 }
  .eq-deal { grid-template-columns:1fr }
}
@media(max-width:420px),(min-width:701px) and (max-width:790px) {
  #growth-win .eq-items button { padding:4px; gap:3px; font-size:14px }
  #growth-win .eq-items small { font-size:13px }
  .eq-items svg { width:38px; height:38px }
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
  #growth-win .eq-hello { display:block; font-size:14px; color:#ffe2b3 }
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
