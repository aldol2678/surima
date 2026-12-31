// 숲길 바로 체험은 별도 프로필이다. 도입부를 마친 마법사를 한 번만 준비한다.
// 이 코드는 일반 필드의 index.html에 포함되지 않는다.
function expedition() {
  if (!document.documentElement.hasAttribute('data-expedition')) return;
  const J=JourneyRules, E=EvidenceRules, q=Journey.data.quests.find(q=>q.id===J.FOREST_QUEST);
  const start=document.getElementById('field-btn'), go=document.getElementById('trail-start');
  const status=document.getElementById('trail-status');
  function refresh(){
    const s=Journey.save();
    const state=J.phase(s,q);
    const g=Growth.state();
    const fresh=!s.quests[q.id] && !Evidence.book.save.solved;
    const level=fresh?'Lv.10 · 3서클':'Lv.'+Growth.level().level+' · '+g.circle+'서클';
    status.textContent=level+'　|　체험 전용 저장';
    go.disabled=start.disabled;
    go.querySelector('span').textContent=state==='ready'?'마을에서 보상 받기':state==='done'?'숲 다시 찾기':state==='on'?'숲길 이어가기':'숲길에서 시작';
    const tips=['꽃가루뒤영벌을 공격하지 말고 가까이 다가가 관찰하세요.',
      '솔방울꼬리다람쥐 두 마리를 찾으세요. 씨앗은 옆으로 피하세요.',
      '잎날사마귀가 두 번 베고 쉬는 틈을 노리세요.',
      '빈터에서 고목을 깨우세요. 뿌리 두 쌍을 무너뜨리면 단면이 드러납니다.'];
    document.getElementById('trail-tip').textContent=state==='ready'?'의뢰 창에서 보상을 받고 장비창에서 고목의 전리품을 고르세요.':
      state==='done'?'새소리가 돌아왔습니다. 빈터에서 고목과 다시 겨룰 수 있습니다.':tips[state==='on'?J.goalOf(s,q):0];
  }
  function prepare(){
    const s=Journey.save();
    if(!Evidence.book.save.solved){
      const notes=Object.fromEntries(E.IDS.map(id=>[id,{...E.TABLE[id],got:true,
        seen:id===E.W?E.MARKS:id===E.E?['fox']:[]}]));
      Evidence.book.save=E.clean({v:1,notes,solved:true});
      Evidence.keep();
    }
    document.documentElement.toggleAttribute('data-forest-entry',J.phase(s,q)!=='ready');
    if(!s.quests[q.id]){
      const g=Growth.state();
      if(g.circle===1 && !g.xp10) {
        g.circle=3;g.xp10=Growth.data.levels[9]*10;
        Growth.hydrate(shopSave(),false);
      }
      s.foes.giant=Math.max(1,s.foes.giant||0);
      J.skip(s);J.accept(s,q);
      try {J.keep(Journey.book,localStorage)} catch {}
    }
  }
  start.addEventListener('click',prepare,true);
  go.addEventListener('click',()=>start.click());
  // 본편의 로딩이 끝나고 타이틀이 닫힌 뒤에만 지도를 열 수 있다.
  function guide(){
    if(!FieldView.on)return;
    const state=J.phase(Journey.save(),q);
    if(state==='ready'){
      FieldView.tell('마을에 도착했습니다. 의뢰 창에서 금빛 숲 보상을 받으세요.',5);
      return;
    }
    const boss=FieldRules.FOREST_BOSS;
    const goal=state==='done'?{id:'',name:'고목 빈터',x:boss.x,z:boss.z,near:9}:Journey.wayTo(q);
    if(goal)FieldView.map.go(goal);
    FieldView.tell(document.getElementById('trail-tip').textContent,5);
  }
  refresh();
  new MutationObserver(refresh).observe(start,{attributes:true,attributeFilter:['disabled']});
  new MutationObserver(()=>{
    if(document.getElementById('start-overlay').classList.contains('hidden'))guide();
    else refresh();
  }).observe(document.getElementById('start-overlay'),{attributes:true,attributeFilter:['class']});
}

// 화면 가장자리의 겹친 숲과 먼 능선. 같은 크기의 기기에서 같은 장면이 나온다.
function forestArt(){
  let seed=714;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const parts=[];
  for(let i=0;i<145;i++){
    const x=Math.floor(rand()*1440),y=Math.floor(rand()*475),r=.5+rand()*1.55;
    parts.push(`<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#fdeaae" opacity="${(.25+.68*rand()).toFixed(2)}"/>`);
  }
  for(let j=0;j<4;j++){
    const color=['#997550','#635341','#344235','#142e2a'][j];
    const pts=[],trees=[];
    for(let x=-24;x<1480;x+=9+j*3){
      const f=Math.pow(Math.abs(x-720)/720,1.6);
      const y=Math.floor(524+j*87-f*(155+45*j)+31*Math.sin(x*.015+j*1.8)+12*Math.sin(x*.035)-rand()*7);
      pts.push(x+','+y);
      const h=Math.floor((.32+rand()*.74)*(30+j*17));
      trees.push(`<use href="#pine" transform="translate(${x} ${y+10}) scale(${(h/100).toFixed(2)})"/>`);
    }
    parts.push(`<g fill="${color}"><polygon points="-40,930 ${pts.join(' ')} 1480,930"/>${trees.join('')}</g>`);
  }
  for(let j=0;j<2;j++){
    const side=[];
    for(let i=0;i<68;i++){
      const x=Math.floor(rand()*470),y=Math.floor(95-.00095*x*x+rand()*125),r=Math.floor(30+rand()*75);
      side.push(`<use href="#canopy" transform="translate(${x} ${y}) scale(${(r/100).toFixed(2)})" fill="${['#5e351f','#914520','#ae5a1d','#ca7619','#eea52e'][Math.floor(rand()*5)]}"/>`);
    }
    for(let i=0;i<90;i++){
      const x=Math.floor(rand()*590),y=Math.floor(rand()*730),s=rand()*.9+.22;
      side.push(`<path transform="translate(${x} ${y}) rotate(${Math.floor(rand()*360)}) scale(${s.toFixed(2)})" d="M-8 0L-2 -4 9 0 1 5Z" fill="${i%2?'#ef992b':'#ffe2a0'}"/>`);
    }
    parts.push(`<g transform="${j?'translate(1440 0) scale(-1 1)':''}"><path fill="#122924" d="M0 0H185L158 287L288 162 411 115 281 202 164 357 113 652 172 710 277 681 374 759 555 810 613 900H0Z"/>${side.join('')}</g>`);
  }
  return parts.join('');
}
export {expedition,forestArt};
