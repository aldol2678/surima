/* 장비 그림과 등급 색을 강조하고 상세·목록 전환은 마탑의 공통 규칙을 따른다. */
export default `
.eq-row,.eq-row>span,.eq-flex,.eq-material>span { display:flex; align-items:center; gap:6px }
.eq-row { justify-content:space-between }
.eq-row>span:last-child { flex-shrink:0 }
.eq-flex>* { flex:1 }
.eq-slots,.eq-modes,.eq-items,.eq-pair,.eq-deal,.eq-material,.eq-track { display:grid; gap:7px }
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
.eq-material { grid-template-columns:1fr 44px 54px 44px 54px; margin-top:6px; align-items:center; padding-top:6px; border-top:1px solid var(--line) }
#growth-win .eq-material button,#growth-win .eq-material input { padding-inline:0; text-align:center }
#growth-win .eq-material input {
  appearance:textfield; background:#0f1d34; cursor:text; font:16px JnBody,sans-serif;
  color:var(--jade); user-select:text; -webkit-user-select:text
}
#growth-win .eq-material input:disabled { color:var(--dim); border-color:#384f71 }
.eq-material input::-webkit-inner-spin-button,.eq-material input::-webkit-outer-spin-button { appearance:none; margin:0 }
#growth-win .eq-material button[data-do=eq-add],#growth-win .eq-material button[data-do=eq-minus] { font:22px/1 sans-serif }
#growth-win .eq-material button[data-do=eq-keep][aria-pressed=true] { color:#302414; background:var(--gold) }
.eq-checkout .eq-pair { margin-block:6px }
.eq-submit { position:sticky; bottom:-6px; padding-block:8px; background:#192a44; box-shadow:0 -5px 10px #192a44 }
@media(max-width:950px) {
  .eq-layout .gr-panel,.eq-deal { padding:10px }
  #growth-win .eq-hero { padding:12px; margin:-6px -6px 0; gap:10px }
  #growth-win .eq-hero h3 { font-size:19px }
  .eq-hero>div:first-child { width:74px; height:74px }
  .eq-hero svg { width:68px; height:68px }
  #growth-win .eq-items button { padding:5px; gap:5px; font-size:15px }
  .eq-items .eq-grade i { font-size:8px }
  .eq-catalog,.eq-body { gap:8px }
  .eq-modes,.eq-slots,.eq-items,.eq-pair,.eq-material { gap:4px }
  #growth-win .eq-slots button { font-size:14px; white-space:nowrap }
  .eq-deal { gap:14px }
  #growth-win .eq-pair button { padding-inline:4px }
  .eq-material { grid-template-columns:1fr 44px 48px 44px 48px }
}
@media(max-width:700px),(max-height:570px) {
  #growth-win .gr-detail .eq-hero { margin-top:0 }
  .eq-deal { grid-template-columns:1fr }
  .eq-submit { bottom:0 }
}
@media(max-width:420px),(min-width:701px) and (max-width:790px) {
  .eq-material>span>:first-child:not(span) { display:none }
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
  .eq-material>span>:first-child { display:none }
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
@media(min-width:701px) and (min-height:571px) {
  .eq-checkout { max-height:calc(100cqh - 120px); overflow:auto; padding-right:6px; scrollbar-color:#b2915a #111b2e }
}
`;
