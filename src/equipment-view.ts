/* 장비 창에서 고른 품목과 아직 확정하지 않은 거래는 이 창 안에서만 유지한다.
   실제 지급·저장·차감은 마탑의 공통 act를 한 번만 호출한다. */
import type { Growth } from './growth-rules.ts';
import Icons from './growth-icons.ts';
import sprite from './equipment-icons.ts';
import css from './equipment-skin.ts';

type Data = typeof import('./equipment.json');
type Progression = typeof import('./growth.json');
type Spell = Progression['spells'][number];
type Item = Data['items'][number];
type Reward = { boss:string; win:number };
type Counts = Record<string,number>;
type Deal = {
  id:string; kind:'buy'|'forge'|'claim'; grade:string; from:string; rank:number; cost:number;
  mats:Counts; pay:Counts; reward?:Reward; review:boolean;
};
type Host = {
  btn: (type:string,id:string,text:string,disabled?:boolean,extra?:string) => string;
  split: (list:string,body:string) => string;
  list: () => void; inspect: () => void; draw: (top?:boolean) => void;
  tell: (message:string,error?:boolean) => void;
};
type Api = {
  data:Progression; state:() => Growth; level:() => {level:number}; editable:() => boolean; sandbox:() => boolean;
  mats:() => Counts; act:(type:string,args:object) => string; previewStats:(g:Growth) => Counts;
  eq:{
    data:Data; tier:(g:Growth,id:string,level:number) => number;
    goals:Record<string,{first:string;second:string;target:number}>;
  };
};

const { icon } = Icons;
const fmt = (x:number) => x.toLocaleString('ko-KR',{maximumFractionDigits:4});
const picture = (id:string,size:number) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 64 64"><use href="#eq-${id}"/></svg>`;
const opt = (key:string,text:string,chosen:string) => `<option value="${key}"${key === chosen ? ' selected' : ''}>${text}</option>`;
const meter = (n:number,max:number) => `<div class="gr-meter" aria-hidden="true"><i style="width:${Math.min(100,n/max*100)}%"></i></div>`;
const tone = ['#cfe3f9','#91f6b9','#7ecfff','#dcb5ff','#ffcf71'];

function create(api:Api,ui:Host) {
  const { btn } = ui;
  const { items, grades, slots, forge, economy, boss, ordinary, passive } = api.eq.data;
  const slotName:Record<string,string> = slots;
  const effects:Record<string,{name:string;stat:string;trigger:string}> = passive.effects;
  const { materials } = economy;
  const attrs = Object.fromEntries(api.data.attributes.map(a => [a.key,a]));
  const spells = Object.fromEntries(api.data.spells.map(s => [s.id,s]));
  const byId = Object.fromEntries(items.map(i => [i.id,i]));
  const bosses = Object.fromEntries(boss.monsters.map(b => [b.id,b]));
  const index = (id:string) => grades.findIndex(gr => gr.id === id);
  const first = (i:Item) => i.family === 'standard' ? 0 : 2;
  const on = (g:Growth,i:Item) => g.equipped[i.slot] === i.id;
  const worn = (g:Growth,i:Item) => byId[g.equipped[i.slot]];
  const amount = (key:string,q:number) => '+' + fmt(attrs[key].step*q/4) + attrs[key].unit;
  const material = (k:string):string => WorkshopRules.CATS[k].name;
  const sum = (m:Counts) => materials.reduce((n,k) => n+(m[k] || 0),0);
  const level = () => api.level().level;
  const rankAt = (n:number) => Math.min(n,forge.filter(f => f.level <= level()).length);
  const pendingKey = (r:Reward) => r.boss + '/' + r.win;
  const rewardGrade = (r:Reward) => r.win === 1 ? boss.first : boss.choice;
  const tag = (n:number) => `<span class="eq-grade" style="color:${tone[n]}">${grades[n].name}<i aria-hidden="true">${'◆'.repeat(n+1)}</i></span>`;
  const switcher = (type:string,id:string,label:string,chosen:boolean,extra='') =>
    btn('eq-'+type,id,label,false,`aria-pressed="${chosen}" ${extra}`);
  const action = (type:string,id:string,label:string,disabled=false,primary=false) =>
    btn('eq-'+type,id,label,disabled || !api.editable(),primary ? 'class="gr-gold"' : '');
  let selected = '', mode = 'all', slot = '', source = '', stat = '', ticket = '';
  let deal:Deal | null = null;
  const keep = new Set(['moss','char']);
  function reset(id='') {
    selected = id; mode = 'all'; slot = source = stat = ticket = ''; deal = null;
  }
  function cancel() {
    const active = !!deal;
    deal = null;
    return active;
  }

  function taskHint(g:Growth,id:string) {
    return api.sandbox() && g.awake === id ? '9서클 체험에서는 두 주문 모두 습득합니다. 과제는 본편에서 진행합니다.' : '';
  }
  function spellLock(g:Growth,id:string,s:Spell) {
    const goal = api.eq.goals[id];
    const missing = goal.second === s.id && !g.learned.includes(s.id);
    const condition = g.awake !== id ? byId[id].name + ' 장착 후 각성' : '';
    return [condition, missing && `${s.learn} (${g.awakeProgress[id] || 0}/${goal.target})`, missing && taskHint(g,id)].filter(Boolean).join(' · ');
  }
  function awakening(g:Growth,i:Item) {
    const { id } = i, goal = api.eq.goals[id];
    const awake = g.awake === id, ready = on(g,i) && g.circle >= economy.magicCircle;
    const second = spells[goal.second], learned = g.learned.includes(goal.second);
    const progress = learned ? goal.target : g.awakeProgress[id] || 0;
    const line = [spells[goal.first],second].map(s => {
      const known = g.learned.includes(s.id);
      return btn('gate',s.id,`${Icons.spell(s,25)}<span>${s.name}<small>${known ? awake ? '사용 가능' : '습득 · 잠김' : s === second ? '과제 완료 시' : '각성 시'}</small></span>`);
    }).join('');
    return `<div class="eq-awake">
      <div class="eq-row"><h4>각성 주문</h4>${action('awake',id,awake ? '각성 해제' : '각성하기',!ready,!awake)}</div>
      <small>${ready ? '한 번에 한 장비만 각성할 수 있습니다.' : '4서클부터 장착한 깃든 장비 한 개를 각성합니다.'}</small>
      ${!awake && ready && g.awake ? lostMagic(g) : ''}
      <div class="eq-pair">${line}</div>
      <div class="eq-row"><span>${second.learn}</span><strong>${progress} / ${goal.target}</strong></div>
      ${meter(progress,goal.target)}
      <small>${learned ? '과제 완료' : taskHint(g,id) || (awake ? '각성 중 과제 진행' : '각성한 동안만 과제가 진행됩니다.')}</small>
    </div>`;
  }
  function lostMagic(g:Growth) {
    const {first,second} = api.eq.goals[g.awake!];
    const affected = [first,second].filter(id => g.learned.includes(id)).map(id => {
      const idx = g.bookSlots.indexOf(id);
      return spells[id].name + (idx >= 0 ? ` (${idx+1}번 칸 해제)` : '');
    });
    return `<small class="eq-alert">${byId[g.awake!].name} 각성을 해제하거나 교체하면 잠길 주문 · ${affected.join(', ')}</small>`;
  }

  // 장비의 등급·강화와 부위만 복제해 현재 배분과 같은 스탯 함수로 비교한다.
  function candidate(g:Growth,i:Item,n:number,rank:number,remove=false):Growth {
    const {id} = i;
    const equipped = {...g.equipped};
    if (remove) delete equipped[i.slot]; else equipped[i.slot] = id;
    return {...g, equipped, grade:{...g.grade,[id]:grades[n].id}, gear:{...g.gear,[id]:rank},
      option:{...g.option,[id]:g.option[id] || 'A'}};
  }
  function contribution(g:Growth) {
    const result:Counts = {};
    for (const id of Object.values(g.equipped)) {
      const i = byId[id], n = api.eq.tier(g,id,level());
      if (n < 0) continue;
      const grade = grades[n], key = i.options[n >= 2 && g.option[id] === 'B' ? 1 : 0];
      result[i.main] = (result[i.main] || 0) + grade.mainQ + rankAt(g.gear[id]);
      if (grade.optionQ) result[key] = (result[key] || 0) + grade.optionQ;
    }
    return result;
  }
  function compare(g:Growth,i:Item,n:number,rank:number,remove=false) {
    const after = candidate(g,i,n,rank,remove);
    if (!remove && api.eq.tier(after,i.id,level()) < 0)
      return `<small>Lv.${grades[first(i)].level}부터 장착할 수 있습니다.</small>`;
    const beforeStats = api.previewStats(g), afterStats = api.previewStats(after);
    const a = contribution(g), b = contribution(after);
    const rows = api.data.attributes.map(({key,name,unit,step,icon:art}) => {
      if ((a[key] || 0) === (b[key] || 0)) return '';
      const before = beforeStats[key], then = afterStats[key];
      const total = ((remove ? a : b)[key] || 0) * step/4;
      const blocked = key === 'weather' && g.circle < 7;
      const base = g.stats[key]*step + (key === 'hp' || key === 'mana' ? 100 : 0);
      const applied = (remove ? before : then) - base, excess = total-applied;
      const note = blocked ? '7서클부터 적용' : excess > 1e-6 ?
        `${remove ? '현재' : '변경 후'} 장비 +${fmt(total)}${unit} 중 +${fmt(applied)}${unit} 적용 · 상한 초과 ${fmt(excess)}${unit}` : '';
      return `<div class="eq-row"><span>${icon(art,21)}${name}</span><span>${fmt(before)}${unit} → <strong class="${then < before ? 'eq-alert' : ''}">${fmt(then)}${unit}</strong></span></div>${note ? `<small class="eq-alert">${note}</small>` : ''}`;
    }).join('');
    const other = worn(g,i);
    const name = remove ? '해제' : on(g,i) ? '변경' : '장착';
    return `<div class="eq-compare"><small>${name} 전 → 후 · 현재 ${other?.name || '빈 칸'}</small>${rows || '<small>상시 스탯 변화 없음</small>'}</div>`;
  }

  function price(g:Growth,i:Item,n:number) {
    if (i.family === 'magic') return economy.magicPrice;
    return economy.standardPrice[n] - (economy.standardPrice[index(g.grade[i.id])] || 0);
  }
  function shop(g:Growth,i:Item) {
    if (i.family === 'relic') return '';
    const held = index(g.grade[i.id]);
    if (held >= 2) return '<small>상점 최고 등급 이상 보유 · 영웅과 전설은 사냥에서 획득합니다.</small>';
    const choices = grades.slice(0,3).map((gr,n) => {
      if (n < first(i) || n <= held) return '';
      const cost = price(g,i,n), magic = i.family === 'magic', min = Math.max(gr.level,economy.shopLevel);
      const lock = level() < min || (magic && g.circle < economy.magicCircle);
      const gate = magic && g.circle < economy.magicCircle ? economy.magicCircle + '서클' : 'Lv.' + min;
      return action('buy',gr.id,`<span>${tag(n)}<small>${lock ? gate + '부터' : '구매'} · ${cost}개</small></span>`,lock);
    }).join('');
    return `<div class="eq-shop"><div class="eq-row"><h4>상점${held >= 0 ? ' · 차액 구매' : ''}</h4><small>재료 ${fmt(sum(api.mats()))}개 보유</small></div>
      <div class="eq-flex">${choices}</div>${i.family === 'magic' ? '<small>각성으로 두 가지 주문을 배울 수 있습니다.</small>' : ''}</div>`;
  }

  function progression(g:Growth) {
    const max = ordinary.guarantee, dry = g.dry;
    const hunt = `<div><div class="eq-row"><span>일반 몬스터 · 연속 미획득</span><strong>${dry}회</strong></div>
      ${meter(dry,max)}<small>${max-dry}회 내 장비 확정 · 중복 포함</small></div>`;
    const wins = boss.monsters.map(b => {
      const count = g.bossWins[b.id] || 0, current = (count-1)%boss.guarantee;
      const text = count ? `재전 ${boss.guarantee-current}승 뒤 전설 선택` : '첫 승리 시 전용 희귀 선택';
      return `<div><div class="eq-row"><span>${b.name}</span><strong>${count}승</strong></div>
        ${meter(count ? current : 0,boss.guarantee)}<small>${text}</small></div>`;
    }).join('');
    return `<div class="eq-track">${hunt}${wins}</div>`;
  }

  function drops(g:Growth,i:Item) {
    const pct = (bp:number) => fmt(bp/100) + '%';
    const rows = (rates:number[],share:number) => grades.map((grade,n) =>
      `<tr><th>${grade.name}</th><td>${pct(rates[n])}</td><td>${pct(rates[n]*share)}</td></tr>`).join('');
    const table = (name:string,rate:number[],share:number,hint:string) =>
      `<details class="eq-odds"><summary>${name}</summary><small>${hint}</small>
        <table><thead><tr><th>등급</th><th>등급 전체</th><th>이 품목</th></tr></thead>
        <tbody>${rows(rate,share)}</tbody></table></details>`;
    const mobs = ordinary.monsters.filter(m => m.items.includes(i.id));
    // 들녘의 세 종은 골짜기에도 나타난다. 개체의 출생 지역별 확률을 따로 보여 준다.
    const hunts = mobs.flatMap(m => ordinary.zones.map(zone => {
      if (m.id.startsWith('isle-') && zone.id !== 'valley') return '';
      const rates = [...zone.gradeBP], none = 10000-rates.reduce((a,b) => a+b,0);
      const guarantee = g.dry === ordinary.guarantee-1;
      if (guarantee) rates[0] += none;
      return table(m.name + ' · ' + zone.name,rates,1/m.items.length,
        `다음 처치 시 ${m.items.length}종 중 하나 · ${guarantee ? '최소 일반 확정' : '미획득 '+pct(none)}`);
    })).join('');
    const prizes = boss.monsters.filter(b => i.family !== 'relic' || b.items.includes(i.id)).map(b => {
      const count = i.family === 'relic' ? b.items.length : items.filter(j => j.family === i.family).length;
      const group = boss.groupBP[i.family as keyof typeof boss.groupBP];
      return table(b.name + ' · 재전',b.gradeBP,group/10000/count,
        `선택 회차 제외 · 이 품목군 ${pct(group)}, ${count}종 균등 추첨`);
    }).join('');
    return `<div class="eq-loot"><h4>획득처별 확률</h4>
      <small>${i.family === 'relic' ? '첫 승리 시 전용 희귀 한 개를 고릅니다. ' : ''}재전 ${boss.guarantee}승마다 전설 한 개를 고릅니다.</small>
      ${hunts}${prizes}</div>`;
  }

  function gradeTable(i:Item) {
    const rows = grades.slice(first(i)).map(gr =>
      `<tr><th>${gr.name}<small>Lv.${gr.level}</small></th><td>${amount(i.main,gr.mainQ)}<br>${amount(i.main,gr.mainQ+forge.length)}</td>
       <td>${gr.optionQ ? amount(i.options[0],gr.optionQ) : '—'}<br>${gr.optionQ >= 2 ? amount(i.options[1],gr.optionQ) : '—'}</td><td>${gr.duplicate}개</td></tr>`).join('');
    return `<details><summary>등급별 수치 · 중복 보상</summary><table>
      <thead><tr><th>등급</th><th>주 +0<br>주 +3</th><th>옵션 A<br>옵션 B</th><th>석재</th></tr></thead>
      <tbody>${rows}</tbody></table><small>같은 품목은 최고 등급을 남기고 강화 단계를 유지합니다. 같은 등급 이하는 석재로 바뀝니다.</small></details>`;
  }
  function hero(i:Item,n:number,rank:number,sub:string) {
    return `<div class="gr-head eq-hero" style="--tone:${tone[n]}">
      <div>${picture(i.id,78)}</div><div><small>${slotName[i.slot]} · ${tag(n)}</small>
      <h3>${i.name} +${rank}</h3><small>${sub}</small></div></div>`;
  }
  function detail(g:Growth,i:Item,reward?:Reward) {
    const {id,main,slot} = i, held = index(g.grade[id]), rank = g.gear[id] || 0;
    const claim = reward ? index(rewardGrade(reward)) : -1;
    const t = api.eq.tier(g,id,level()), equipped = on(g,i);
    const n = reward ? claim : t < 0 ? first(i) : t;
    const gr = grades[n], effective = rankAt(rank);
    let sub = held < 0 ? '미보유 · 수치 미리보기' : (equipped ? '장착 중' : '보유') + ' · ' + grades[held].name;
    if (reward) sub = claim <= held ? `중복 · 석재 ${gr.duplicate}개` : held < 0 ? '새 품목 선택' : '등급 상승 · 강화 유지';
    else if (held > t && t >= 0) sub += ` · Lv.${grades[t+1].level}부터 ${grades[t+1].name} 적용`;
    else if (t < 0 && first(i)) sub += ' · Lv.5부터 장착';
    if (!reward && rank > effective) sub += ` · 현재 +${effective} 적용`;
    const key = attrs[main];
    const base = `<div class="eq-row eq-main"><span>${icon(key.icon,25)}${key.name}</span><strong>${amount(main,gr.mainQ+effective)}</strong></div>`;
    const options = i.options.map((name,k) => {
      const open = n > k, letter = k ? 'B' : 'A', chosen = !reward && open && (k ? g.option[id] === 'B' : t < 2 || g.option[id] !== 'B');
      const text = open ? amount(name,gr.optionQ) : grades[k+1].name + '부터';
      return btn('eq-option',letter,`<span>${letter} · ${attrs[name].name}<small>${text}</small></span>`,
        !api.editable() || !!reward || t < 2 || chosen,`aria-pressed="${chosen}"`);
    }).join('');
    const effect = effects[i.family === 'relic' ? id : slot];
    const time = g.cooldown[slot];
    const special = `<div class="eq-effect"><div class="eq-row"><h4>${effect.name}</h4><small>${n < 3 ? '영웅부터' : !reward && equipped ? time ? '대기 '+Math.ceil(time)+'초' : '발동 대기 중' : '장착 시'}</small></div>
      <small>${effect.trigger} → ${passive.duration}초간 ${attrs[effect.stat].name} ${amount(effect.stat,passive.addQ)} · 대기 ${passive.cooldown}초</small></div>`;
    const next = forge[rank], locked = next && level() < next.level;
    const controls = reward ? action('claim',id,'이 장비 선택',false,true) : held < 0 ? '' :
      `<div class="eq-pair">
        ${action('equip',id,equipped ? '장착 해제' : worn(g,i) ? '교체 장착' : '장착',t < 0,!equipped)}
        ${action('forge',id,!next ? '최대 강화' : `+${next.to} 강화 · ${locked ? 'Lv.'+next.level : next.materials+'개'}`,!next || locked || t < 0,equipped)}</div>`;
    const shopInfo = !reward && (held < 2 || mode === 'shop') ? shop(g,i) : '';
    return `<div class="eq-body">
      ${hero(i,n,rank,sub)}
      ${base}
      ${[main,...i.options].includes('weather') && g.circle < 7 ? '<small class="eq-alert">날씨 지배는 7서클부터 적용됩니다.</small>' : ''}
      ${!reward && (held < 0 || mode === 'shop') ? shopInfo : ''}
      ${controls}
      ${!reward && g.awake && g.awake === g.equipped[slot] ? lostMagic(g) : ''}
      <div class="eq-pair">${options}</div>
      ${reward && held >= claim ? '' : compare(g,i,reward ? claim : Math.max(held,n),rank,equipped && !reward)}
      ${!reward && i.family === 'magic' ? awakening(g,i) : ''}
      ${!reward && held >= 0 && mode !== 'shop' ? shopInfo : ''}
      ${special}${gradeTable(i)}${drops(g,i)}
    </div>`;
  }

  function page(g:Growth) {
    if (deal) return checkout(g,deal);
    const reward = mode === 'rewards' ? g.pending.find(r => pendingKey(r) === ticket) || g.pending[0] : undefined;
    const sourceNames = [['','모든 출처'],['standard','일반 몬스터'],['magic','깃든 장비'],
      ...boss.monsters.map(b => [b.id,b.name+' 전용'])];
    const list = items.filter(i => {
      if (slot && i.slot !== slot) return false;
      if (mode === 'owned' && !g.grade[i.id]) return false;
      if (mode === 'shop' && i.family === 'relic') return false;
      if (reward && (reward.win === 1 || i.family === 'relic') && !bosses[reward.boss].items.includes(i.id)) return false;
      if (source && i.family !== source && !bosses[source]?.items.includes(i.id)) return false;
      return !stat || i.main === stat || i.options.includes(stat);
    });
    const current = list.find(i => i.id === selected) || list[0];
    selected = current?.id || '';
    const gear = Object.entries(slots).map(([key,name]) => {
      const id = g.equipped[key];
      return switcher('slot',key,(id ? picture(id,34) : icon(key,32)) + `<span>${key === 'offhand' ? '보조' : name}</span>`,slot === key,
        `class="${id ? 'eq-filled' : ''}" aria-label="${name} · ${id ? byId[id].name+' 장착 중' : '빈 칸'}"`);
    }).join('');
    const modes = [['all','도감'],['owned','보유'],['shop','상점'],['rewards','보상'+(g.pending.length ? ' '+g.pending.length : '')]]
      .map(([id,label]) => switcher('mode',id,label,mode === id)).join('');
    const chooser = reward ? `<select id="eq-ticket" aria-label="보상 선택권">${g.pending.map(r =>
      opt(pendingKey(r),`${bosses[r.boss].name} ${r.win}승 · ${grades[index(rewardGrade(r))].name} 선택`,pendingKey(reward))).join('')}</select>` : '';
    const filters = `<div class="eq-pair"><select id="eq-source" aria-label="장비 출처">
       ${sourceNames.filter(([id]) => mode !== 'shop' || !bosses[id]).map(([id,label]) => opt(id,label,source)).join('')}</select>
       <select id="eq-stat" aria-label="장비 스탯"><option value="">모든 스탯</option>
       ${api.data.attributes.map(a => opt(a.key,a.name,stat)).join('')}</select></div>`;
    const tiles = list.map(i => {
      const n = index(g.grade[i.id]), active = on(g,i);
      const desc = n < 0 ? '미보유' : tag(n) + ' +' + g.gear[i.id];
      const extra = g.awake === i.id ? '각성' : active ? '장착' : '';
      return switcher('item',i.id,`<span>${picture(i.id,44)}${extra ? '<em>'+extra+'</em>' : ''}</span>
        <span>${i.name}<small>${desc}</small></span>`,selected === i.id);
    }).join('');
    const empty = `<div class="gr-empty">${icon('gear',44)}<h3>조건에 맞는 장비가 없습니다.</h3>
      ${btn('eq-mode','all','전체 도감 보기')}</div>`;
    const header = `<div class="eq-catalog">
      <div class="eq-row"><h3>장비 도감 · ${Object.keys(g.gear).length} / ${items.length}</h3><small>Lv.${level()} · ${g.circle}서클</small></div>
      <div class="eq-modes">${modes}</div>`;
    if (mode === 'rewards' && !reward)
      return `<section class="gr-panel">${header}<p>받을 보상이 없습니다. 보스 첫 승리와 재전 ${boss.guarantee}승마다 장비를 고를 수 있습니다.</p>${progression(g)}</div></section>`;
    const heading = header + chooser +
      `<div class="eq-slots">${gear}</div>${filters}
      <div class="eq-row"><small>${slotName[slot] || '모든 부위'} · ${list.length}종</small>${slot || source || stat ? btn('eq-mode',mode,'필터 초기화') : '<small>장착 '+Object.keys(g.equipped).length+' / 6</small>'}</div>
      ${reward ? '<details class="eq-journey"><summary>사냥 진행도 · 연속 미획득 '+g.dry+'회</summary>'+progression(g)+'</details>' : ''}
      ${current ? '<div class="eq-items">'+tiles+'</div>' : empty}${reward ? '' : progression(g)}</div>`;
    if (!current) return `<section class="gr-panel">${heading}</section>`;
    return `<div class="eq-layout">${ui.split(heading,detail(g,current,reward))}</div>`;
  }


  // 결제 직전 보유량으로 장부를 시작한다. 보관한 종류는 자동 채우기와 수동 변경 모두 막는다.
  function begin(kind:Deal['kind'],value:string) {
    const g = api.state(), i = byId[selected], id = i.id, rank = g.gear[id], from = g.grade[id];
    const reward = kind === 'claim' ? g.pending.find(r => pendingKey(r) === ticket) || g.pending[0] : undefined;
    const grade = reward ? rewardGrade(reward) : kind === 'buy' ? value : from;
    const cost = kind === 'forge' ? forge[rank].materials : kind === 'buy' ? price(g,i,index(grade)) : 0;
    deal = {kind,id,grade,rank,from,reward,cost,mats:{...api.mats()},pay:{},review:kind === 'claim'};
    ui.draw(true);
  }
  function selectedMats(d:Deal) {
    return materials.filter(k => d.pay[k]).map(k =>
      `<div class="eq-row"><span>${material(k)} · ${d.pay[k]}개</span><span>${d.mats[k]} → <strong>${d.mats[k]-d.pay[k]}</strong></span></div>`).join('');
  }
  function payment(d:Deal) {
    const count = sum(d.pay), short = d.cost-sum(d.mats);
    const rows = materials.map(k => {
      const available = d.mats[k] || 0, picked = d.pay[k] || 0, locked = keep.has(k);
      const more = (inc:boolean) => btn(inc ? 'eq-add' : 'eq-minus',k,inc ? '+' : '−',
        locked || !available || (inc ? picked >= available || count >= d.cost : !picked),
        `aria-label="${material(k)} 1개 ${inc ? '추가' : '빼기'}"`);
      const art = Journey.art?.(k) ? Journey.px(k,1.25) : '';
      return `<div class="eq-material">
        <span>${art}<span>${material(k)}<small>${available} → <span data-left="${k}">${available-picked}</span></small></span></span>
        ${more(false)}
        <input type="number" inputmode="numeric" aria-label="${material(k)} 지불 수량" value="${picked}" data-mat="${k}" min="0" max="${Math.min(available,d.cost)}"${locked || !available ? ' disabled' : ''}>
        ${more(true)}${switcher('keep',k,'보관',locked,`aria-label="${material(k)} 보관"`)}
      </div>`;
    }).join('');
    return `<div class="eq-checkout">
      <div class="eq-row"><h4>지불할 재료</h4><strong id="eq-count">${count} / ${d.cost}개</strong></div>
      <div class="eq-pair">${btn('eq-fill','','남는 순으로 채우기')}${btn('eq-clear','','수량 초기화')}</div>
      <small>보관을 켜면 해당 재료를 사용하지 않습니다.</small>
      ${short > 0 ? `<small class="eq-alert">전체 재료가 ${short}개 부족합니다.</small>` : ''}
      ${rows}
    </div>`;
  }
  function checkout(g:Growth,d:Deal) {
    const i = byId[d.id], n = index(d.grade), rank = d.rank || 0;
    const duplicate = d.kind === 'claim' && index(d.from) >= n;
    const after = d.kind === 'forge' ? rank+1 : rank;
    const name = d.kind === 'forge' ? '강화' : d.kind === 'buy' ? '구매' : '보상 수령';
    const sub = d.reward ? bosses[d.reward.boss].name + ' · ' + d.reward.win+'승 보상' :
      d.kind === 'forge' ? `강화 +${rank} → +${after} · 성공 100%` :
      (d.from ? '차액 구매' : '신규 구매') + ' · 재료 ' + d.cost + '개';
    const verb = d.review ? name+' 확정' : '지불 내역 확인';
    const old = api.eq.tier(g,i.id,level());
    const next = api.eq.tier(candidate(g,i,n,after),i.id,level());
    const main = (n:number,r:number) => n < 0 ? '—' : amount(i.main,grades[n].mainQ+rankAt(r));
    const diff = duplicate ? `<p class="eq-alert">같은 등급 이상을 보유하여 석재 ${grades[n].duplicate}개로 바뀝니다.</p>` :
      `<div class="eq-row"><span>${attrs[i.main].name}</span><strong>${main(old,rank)} → ${main(next,after)}</strong></div>${compare(g,i,n,after)}
        ${!on(g,i) ? '<small>장착한 경우의 수치입니다. 자동 장착되지 않습니다.</small>' : ''}`;
    const review = d.reward ? '<small>확정하면 이번 선택권이 사라집니다.</small>' :
      `<h4>재료 ${d.cost}개 지불 · 남은 수량</h4>${selectedMats(d)}${btn('eq-edit','','수량 다시 고르기')}`;
    return `<section class="gr-panel eq-deal">
      <div>${hero(i,n,after,sub)}${diff}</div>
      <div>${d.review ? review : payment(d)}
        <div class="eq-pair eq-submit">${btn('eq-cancel','','취소')}
          ${action(d.review ? 'confirm' : 'review',i.id,verb,!d.review && sum(d.pay) !== d.cost,true)}</div>
      </div>
    </section>`;
  }
  function input(el:HTMLInputElement,root:HTMLElement) {
    const d = deal, k = el.dataset.mat;
    if (!d || d.review || !k || keep.has(k)) return;
    const max = Math.min(d.mats[k],d.cost-sum(d.pay)+(d.pay[k] || 0));
    const n = Math.max(0,Math.min(max,Math.trunc(el.valueAsNumber || 0)));
    d.pay[k] = n;
    if (el.value && el.valueAsNumber !== n) el.value = String(n);
    root.querySelector(`[data-left="${k}"]`)!.textContent = String(d.mats[k]-n);
    const count = sum(d.pay);
    root.querySelector('#eq-count')!.textContent = `${count} / ${d.cost}개`;
    root.querySelector<HTMLButtonElement>('[data-do=eq-review]')!.disabled = count !== d.cost;
    root.querySelector<HTMLButtonElement>(`[data-do=eq-minus][data-val="${k}"]`)!.disabled = !n;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-do=eq-add]')) {
      const key = button.dataset.val!;
      button.disabled = keep.has(key) || count === d.cost || (d.pay[key] || 0) >= (d.mats[key] || 0);
    }
  }
  function fill(d:Deal) {
    // 매 단계마다 남은 수량을 다시 비교한다. 동률이면 표 순서를 지킨다.
    for (let left=d.cost-sum(d.pay);left>0;left--) {
      let best = '', most = 0;
      for (const k of materials) {
        const remaining = d.mats[k] - (d.pay[k] || 0);
        if (!keep.has(k) && remaining > most) { best = k; most = remaining; }
      }
      if (!best) break;
      d.pay[best] = (d.pay[best] || 0)+1;
    }
  }
  function confirm(d:Deal) {
    if (!d.review) return;
    const g = api.state(), mats = api.mats();
    if (d.rank !== g.gear[d.id] || d.from !== g.grade[d.id] ||
        materials.some(k => d.mats[k] !== mats[k] || (keep.has(k) && d.pay[k]))) {
      cancel(); ui.draw(true); ui.tell('보유 장비나 재료가 바뀌었습니다. 다시 선택하세요.',true); return;
    }
    const {id,grade,from,rank,pay,reward} = d;
    const err = api.act(d.kind,{id,grade,from,rank,pay,...reward});
    if (err) { ui.tell(err,true); return; }
    const duplicate = reward && index(from) >= index(grade);
    const message = duplicate ? '중복 · 석재 +' + grades[index(grade)].duplicate :
      byId[id].name + (d.kind === 'forge' ? ' +'+(rank+1)+' 강화 완료' : ' · '+grades[index(grade)].name+' 획득');
    cancel();
    if (reward) { reset(id); ui.list(); }
    ui.inspect();
    ui.tell(message);
  }
  function select(el:HTMLSelectElement) {
    switch (el.id) {
      case 'eq-ticket': ticket = el.value; slot = stat = source = ''; break;
      case 'eq-stat': stat = el.value; break;
      case 'eq-source': source = el.value; break;
      default: return;
    }
    selected = '';
    ui.list();
    document.getElementById(el.id)?.focus({preventScroll:true});
  }
  function press(type:string,value:string) {
    const g = api.state(), i = byId[selected];
    switch (type) {
      case 'eq-mode': slot = source = stat = ''; mode = value; ui.list(); return;
      case 'eq-slot': slot = slot === value ? '' : value; selected = g.equipped[slot] || ''; ui.list(); return;
      case 'eq-item': selected = value; ui.inspect(); return;
      case 'eq-buy': begin('buy',value); return;
      case 'eq-forge': begin('forge',value); return;
      case 'eq-claim': begin('claim',value); return;
      case 'eq-cancel': cancel(); ui.draw(true); return;
      case 'eq-equip': case 'eq-option': case 'eq-awake': {
        const err = api.act(type.slice(3),{id:i.id,option:value});
        const message = type === 'eq-option' ? '옵션 '+value+' 적용' :
          type === 'eq-equip' ? on(g,i) ? '장착 해제' : '장착 완료' : g.awake === i.id ? '각성 해제' : '각성 완료';
        ui.draw(); ui.tell(err || i.name+' · '+message,!!err); return;
      }
    }
    const d = deal;
    if (!d) return;
    const n = d.pay[value] || 0;
    switch (type) {
      case 'eq-confirm': confirm(d); return;
      case 'eq-review': if (sum(d.pay) === d.cost) d.review = true; break;
      case 'eq-edit': d.review = false; break;
      case 'eq-fill': fill(d); break;
      case 'eq-clear': d.pay = {}; break;
      case 'eq-add': if (!keep.has(value) && n < d.mats[value] && sum(d.pay) < d.cost) d.pay[value] = n+1; break;
      case 'eq-minus': if (n) d.pay[value] = n-1; break;
      case 'eq-keep':
        if (keep.has(value)) keep.delete(value);
        else { keep.add(value); delete d.pay[value]; }
        break;
    }
    ui.draw(type === 'eq-edit' || type === 'eq-review');
    if (type === 'eq-fill' && sum(d.pay) < d.cost) ui.tell('보관 중인 재료를 제외하면 수량이 부족합니다.',true);
  }
  return {page,press,select,input,spellLock,reset,cancel};
}

export default {create,css,sprite};
