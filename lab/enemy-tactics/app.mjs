import rules from 'lab/rules';
import { game, clock } from './game.mjs';
import { painter } from './view.mjs';
import { clamp } from './arena.mjs';

const $=s=>document.querySelector(s);
const canvas=$('canvas'), draw=painter(canvas), stick=$('#stick'), keys=new Set();
const names={idle:'관찰',notice:'경계',chase:'추격',windup:'공격 예고',rest:'휴식',back:'귀환',
  leap:'도약',dash:'돌진',stun:'기절'};
const modes=['기존','개선'];
let g, paused=true, replay=false, smart=true, debug=true, spell='fire';
let tape=[], saved='', pending={}, aim, pointer, owner, move, cursor, advance;
function release() {
  keys.clear();aim=pointer=owner=move=null;pending={};
  stick.firstElementChild.style.transform='';
}
function newRound(playback=false,run=false) {
  release();
  const seed=clamp(Math.round(Number($('#seed').value)||11),1,999999);
  $('#seed').value=seed;
  g=game(rules,{index:$('#map').selectedIndex,seed,smart});
  replay=playback; paused=!run;cursor={x:0,z:76};
  if(!playback) {tape=[];saved='';}
  advance=clock(tick);
  $('#gate').hidden=g.index!==2;
  $('#gate').disabled=replay;
  $('#hint').textContent=g.map.spec.hint;
  $('#list').innerHTML=g.foes.map(f=>{
    const k=g.kind(f);
    return '<div class="foe"><em style="color:'+k.trim+'">'+k.id+'</em><strong>'+k.name+'<b></b></strong><span></span></div>';
  }).join('');
  display();
}
function summary() {
  return modes[+smart]+' '+(g.tick/60).toFixed(1)+'초 · '+g.field.stats.hits+'회 피격 · '+g.run.stats.kills+'처치';
}
function tick() {
  if(g.end || (replay && g.tick===tape.length)) {paused=true;return;}
  if(replay) g.step(tape[g.tick]);
  else {
    const input={x:move?.x??(+keys.has('KeyD')-keys.has('KeyA')),
      z:move?.z??(+keys.has('KeyS')-keys.has('KeyW')),...pending};
    pending={};tape.push(input);g.step(input);
  }
  if(g.end || (replay && g.tick===tape.length)) {paused=true;release();}
}
function display() {
  const done=g.end || (replay && g.tick===tape.length);
  const label={down:'쓰러짐',clear:'전투 승리',timeout:'60초 종료'}[g.end];
  $('#banner').textContent=label || (done?'재생 완료':paused?(g.tick?'일시정지':'시작을 눌러 전투를 여세요'):'');
  $('#pause').textContent=done?'↻ 새 전투':paused?'▶ 시작':'Ⅱ 일시정지';
  $('#step').disabled=!!done;
  $('#base').classList.toggle('on',!smart);$('#smart').classList.toggle('on',smart);
  $('#compare').textContent=modes[+!smart]+'과 비교';
  $('#play').disabled=$('#compare').disabled=!tape.length;
  $('#status').textContent=(replay?'재생':'자동 녹화')+' '+g.tick+(replay?' / '+tape.length:'')+'틱 · '+g.field.stats.hits+'회 피격';
  $('#score').textContent=saved?saved+'  /  '+summary():'';
  $('#hp').textContent='HP '+Math.ceil(g.field.hp);
  $('meter').value=g.field.hp;
  $('#time').textContent=(g.tick/60).toFixed(1)+' / 60초';
  $('#sense').textContent=g.field.hidden?'풀숲 은신':g.casting?'시전 중':g.cooldown?'회복 중':'노출';
  $('#gate').textContent=['통로 열림','왼쪽 닫힘','전체 닫힘'][g.map.gate];
  if(g.map.gate && g.map.walls.length-g.map.spec.walls.length<(g.map.gate===2?3:1)) $('#gate').textContent='폐쇄 대기';
  $('#remove').disabled=!g.map.debris.length || replay;
  $('#dodge').disabled=g.field.dodgeRest>0 || replay;
  $('#digest').textContent='전투 지문 '+g.hash;
  const data=canvas.dataset;
  Object.assign(data,{tick:g.tick,hash:g.hash,x:g.me.x,z:g.me.z,paused,smart,replay,
    shots:g.field.shots.length,casts:g.casting?.spell || '',hits:g.field.stats.hits,dodges:g.field.stats.steps,
    gate:g.map.gate,ground:g.map.ground.cells.size,warnings:g.foes.filter(f=>f.act==='windup').length});
  g.foes.forEach((f,i)=>{
    const item=$('#list').children[i], m=g.field.sense.of(f);
    let reason=f.plan?.reason || (m?.state==='search'?'수색':names[f.act]);
    if(f.act==='windup') reason='! 예고 '+Math.max(0,g.kind(f).windup-f.t).toFixed(1)+'초';
    if(f.covered) reason+=' ◇ 엄폐';
    if(f.exposed>0) reason+=' · 노출';
    item.querySelector('b').textContent=Math.max(0,Math.ceil(f.hp));
    item.querySelector('span').textContent=f.dead?'처치':reason;
    item.classList.toggle('warn',!f.dead && f.act==='windup');
  });
  draw(g,debug,aim);
}
function toggle() {
  if(g.end || replay && g.tick===tape.length) return newRound(false,true);
  if(!paused) release();
  paused=!paused;display();
}
function play(other) {
  if(!tape.length) return;
  if(!replay) saved=summary();
  if(other) smart=!smart;
  newRound(true,true);
}
$('#pause').onclick=toggle;
$('#step').onclick=()=>{paused=true;tick();display();};
$('#map').onchange=$('#seed').onchange=$('#reset').onclick=()=>newRound();
$('#base').onclick=$('#smart').onclick=e=>{
  smart=e.currentTarget.id==='smart';newRound();
};
$('#play').onclick=()=>play(false);
$('#compare').onclick=()=>play(true);
$('#overlay').onclick=e=>{
  debug=!debug;e.currentTarget.classList.toggle('on',debug);
  e.currentTarget.setAttribute('aria-pressed',String(debug));display();
};
$('#dodge').onclick=()=>pending.dodge=true;
$('#cancel').onclick=()=>{aim=pointer=null;pending.cancel=true;};
$('#gate').onclick=()=>pending.gate=(g.map.gate+1)%3;
$('#remove').onclick=()=>pending.clear={...cursor};
const spells=[...document.querySelectorAll('.spell')];
spells.forEach(button=>button.onclick=()=>{
  spell=button.dataset.prop;spells.forEach(el=>el.classList.toggle('on',el===button));
});
window.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')) return;
  keys.add(e.code);
  if(e.code==='Space') e.preventDefault();
  if(e.repeat) return;
  if(e.code==='Space') toggle();
  if(e.key==='Shift') pending.dodge=true;
  if(e.code==='KeyQ' || e.key==='Escape') $('#cancel').click();
  if(['1','2','3'].includes(e.key)) spells[+e.key-1].click();
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function project(e) {
  const r=canvas.getBoundingClientRect();
  return {x:clamp((e.clientX-r.left)/r.width*26-13,-13,13),
    z:clamp((e.clientY-r.top)/r.height*16+68,68,84),spell};
}
canvas.onpointerdown=e=>{
  if(pointer!=null || replay || e.button!==0) return;
  pointer=e.pointerId;canvas.setPointerCapture(pointer);aim=cursor=project(e);display();
};
canvas.onpointermove=e=>{
  cursor=project(e);
  if(e.pointerId===pointer) {aim=cursor;if(paused)display();}
};
canvas.onpointerup=e=>{
  if(e.pointerId!==pointer) return;
  pending.cast=cursor=project(e);aim=pointer=null;
};
function steer(e) {
  if(e.pointerId!==owner) return;
  const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2;
  const max=r.width*.31,d=Math.max(Math.hypot(dx,dz),max);
  move={x:dx/d,z:dz/d};
  stick.firstElementChild.style.transform='translate('+move.x*max+'px,'+move.z*max+'px)';
}
stick.onpointerdown=e=>{
  if(owner!=null || replay) return;
  owner=e.pointerId;stick.setPointerCapture(owner);steer(e);
};
stick.onpointermove=steer;
stick.onpointerup=e=>{if(e.pointerId===owner){owner=move=null;stick.firstElementChild.style.transform='';}};
stick.onlostpointercapture=stick.onpointerup;
canvas.onlostpointercapture=e=>{if(e.pointerId===pointer) aim=pointer=null;};
window.addEventListener('pointercancel',release);
window.addEventListener('resize',()=>{release();display();});
window.addEventListener('orientationchange',release);
window.addEventListener('blur',()=>{release();paused=true;display();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();paused=true;display();}});
newRound();
let last=performance.now();
function frame(now) {
  if(!paused) {advance(Math.min(.2,(now-last)/1000));display();}
  last=now;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
