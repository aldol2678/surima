/* 장비 도감·루미의 상점·단우의 대장간. 품목과 가격표는 공유하되 화면별 동작은 분리한다.
   결제 전에 가격과 골드를 보여 주고 실제 지급·저장·차감은 act를 한 번만 호출한다. */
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
  gold:number; reward?:Reward; stones:number; owner:Growth; snapshot:string; override:boolean;
};
type Host = {
  btn: (type:string,id:string,text:string,disabled?:boolean,extra?:string) => string;
  split: (list:string,body:string) => string;
  list: () => void; inspect: () => void; draw: (top?:boolean) => void;
  tell: (message:string,error?:boolean) => void;
};
type Api = {
  evolutionEnabled:boolean; canProgress:(id:string)=>boolean;
  data:Progression; state:() => Growth; level:() => {level:number}; editable:() => boolean; sandbox:() => boolean;
  navigate:(target:'merchant'|'smith') => void; open:(page:'book'|'gear',id:string) => void;
  act:(type:string,args:object) => string; previewStats:(g:Growth) => Counts;
  eq: ReturnType<typeof import('./equipment-rules.ts').default.create>;
};

const { icon } = Icons;
const fmt = (x:number) => x.toLocaleString('ko-KR',{maximumFractionDigits:5});
const picture = (id:string,size:number) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 64 64"><use href="#eq-${id}"/></svg>`;
const opt = (key:string,text:string,chosen:string) => `<option value="${key}"${key === chosen ? ' selected' : ''}>${text}</option>`;
const meter = (n:number,max:number) => `<div class="gr-meter" aria-hidden="true"><i style="width:${Math.min(100,n/max*100)}%"></i></div>`;
const tone = ['#cfe3f9','#91f6b9','#7ecfff','#dcb5ff','#ffcf71'];

const titles = {gear:'장비', merchant:'장비 상점', smith:'대장간'};
type Place = keyof typeof titles;

// 마을에서 만나는 두 사람과 같은 차림. 루미의 깃털 베레모와 단우의 머리띠를 크게 그린다.
function portrait(place:Place) {
  if (place === 'gear') return picture('brace-charm',57);
  const rumi = place === 'merchant';
  const face = rumi ? `
    <path d="M10 50Q7 15 32 15T54 51L44 55 13 54Z" fill="#a8532d"/>
    <path d="M7 63Q8 47 25 44H39Q56 47 57 63" fill="#24948c"/>
    <path d="M17 48 25 43H39L47 48 37 59 32 55 27 59Z" fill="#fff1c4"/>
    <path d="M17 29Q10 27 14 36L19 37Q22 49 32 49T46 37Q55 36 50 29L45 32V17H17Z" fill="#ffce96"/>
    <path d="M12 37Q10 12 28 14L49 16 53 36Q43 32 40 22L30 31 31 24Q25 32 12 37Z" fill="#ee9a42"/>
    <path d="M9 35 19 27 17 33 11 39ZM21 27 31 19 26 26Z" fill="#ffdc70" stroke="none"/>
    <path d="M7 24Q0 12 17 9Q40-5 51 10Q58 15 52 21L32 19Z" fill="#28ada4"/>
    <path d="M7 22Q25 11 53 17L52 23Q32 17 10 28Z" fill="url(#eq-gold)"/>
    <path d="M49 23Q43 10 62 2L60 10 56 11 59 13Z" fill="#fb5342"/>
    <path d="M48 22 55 11" stroke="#fff2b5" stroke-width="1.4"/>
    <path d="M41 22 48 16 54 22 48 28Z" fill="url(#eq-gold)"/>
    <path d="M9 38 17 36 20 43 15 46 19 50 14 55 7 49 10 45ZM55 38 47 36 44 43 49 46 45 50 50 55 57 49 54 45Z" fill="#f4a248"/>
    <path d="M9 41 15 46 18 41M47 41 49 46 55 41" stroke="#9e4b29" stroke-width="1.6"/>
    <path d="M22 36Q25 31 28 35M36 35Q39 31 42 36" stroke-linecap="round" fill="none"/>
    <path d="M28 40Q32 42 36 40Q32 48 28 40" fill="#b83735" stroke="#8d3336" stroke-width="1.4"/>
    <path d="M20 39H24M40 39H44" stroke="#fa8a76" stroke-width="3" stroke-linecap="round"/>
    <path d="M25 55 32 50 39 55 32 63Z" fill="url(#eq-gold)"/>
    <path d="M29 55 32 53 35 55 32 59Z" fill="#17666f" stroke="none"/>
    ` : `
    <path d="M3 60V50Q9 42 22 42H42Q55 42 61 50V63H3Z" fill="#ffdfb2"/>
    <path d="M11 62 15 44 20 42 20 49H44L45 42 50 44 54 62" fill="#844334"/>
    <path d="M23 13Q18 1 32 1Q45 1 42 13Z" fill="#253153"/>
    <path d="M11 31Q5 10 29 8Q58 6 52 32Z" fill="#222847"/>
    <path d="M14 25Q6 23 10 34L16 37Q19 53 32 53T48 37L54 34Q58 23 50 25L42 14 22 16Z" fill="#e59661"/>
    <path d="M9 18Q30 11 55 18L52 25Q32 20 12 25Z" fill="#ed5031"/>
    <path d="M51 20 59 15 57 25 63 31 51 28Z" fill="#ff6c36"/>
    <path d="M14 19Q32 15 48 19" fill="none" stroke="#ffa556" stroke-width="1.6"/>
    <path d="M14 31 22 40 31 35 42 40 50 31 49 46 39 55 32 59 22 54 15 46Z" fill="#202238"/>
    <path d="M32 35Q23 35 18 44Q28 47 32 42Q36 47 46 44Q41 35 32 35Z" fill="#383958"/>
    <path d="M20 27 28 29M36 29 44 27M25 31V33M39 31V33" stroke="#19192c" stroke-width="3.1" stroke-linecap="round"/>
    <path d="M28 45Q32 49 36 45" stroke="#fff4bc" stroke-width="1.8" fill="none"/>
    <path d="M28 34 31 31 35 35 32 37Z" fill="#ffb981" stroke="none"/>
    <g transform="rotate(25 53 51)"><path d="M51 47V65H56V47Z" fill="#b96c32"/><path d="M41 41H64V51H41Z" fill="url(#eq-silver)"/><path d="M51 40H56V52H51Z" fill="#ba743e"/></g>
    `;
  return `<svg class="eq-portrait" aria-hidden="true" width="72" height="72" viewBox="0 0 64 64" stroke="#1b1930" stroke-width="2.1" stroke-linejoin="round">${face}</svg>`;
}

function create(api:Api,ui:Host,place:Place|null) {
  const { btn } = ui;
  const { items, grades, slots, forge, economy, boss, ordinary, passive } = api.eq.data;
  const slotName:Record<string,string> = slots;
  const effects:Record<string,{name:string;stat:string;trigger:string}> = passive.effects;
  const merchant = place === 'merchant', smith = place === 'smith', gear = place === 'gear';
  const attrs = Object.fromEntries(api.data.attributes.map(a => [a.key,a]));
  const spells = Object.fromEntries(api.data.spells.map(s => [s.id,s]));
  const byId = Object.fromEntries(items.map(i => [i.id,i]));
  const bosses = Object.fromEntries(boss.monsters.map(b => [b.id,b]));
  const forest = api.eq.data.forest;
  const sharedRelics = !!bosses[forest.boss.id];
  const index = (id:string) => grades.findIndex(gr => gr.id === id);
  const first = (i:Item) => i.family === 'standard' ? 0 : 2;
  const on = (g:Growth,i:Item) => g.equipped[i.slot] === i.id;
  const worn = (g:Growth,i:Item) => byId[g.equipped[i.slot]];
  const amount = (key:string,q:number) => '+' + fmt(attrs[key].step*q/4) + attrs[key].unit;
  const level = () => api.level().level;
  const rankAt = (n:number) => api.eq.effective(n,level());
  const pendingKey = (r:Reward) => r.boss + '/' + r.win;
  const tickets=(g:Growth)=>g.promotion==='pending' ? [...g.pending,{boss:'promotion',win:0}] : g.pending;
  const rewardName=(r:Reward)=>r.boss==='promotion' ? '영웅 승급권' : bosses[r.boss].name+' '+r.win+'승';
  const rewardGrade = (r:Reward) => r.boss==='promotion' ? 'hero' : r.win === 1 ? boss.first : boss.choice;
  const tag = (n:number) => `<span class="eq-grade" style="--tone:${tone[n]}">${grades[n].name}<i aria-hidden="true">${'◆'.repeat(n+1)}</i></span>`;
  const switcher = (type:string,id:string,label:string,chosen:boolean,extra='') =>
    btn('eq-'+type,id,label,false,`aria-pressed="${chosen}" ${extra}`);
  const action = (type:string,id:string,label:string,disabled=false,primary=false) =>
    btn('eq-'+type,id,label,disabled || !api.editable(),primary ? 'class="gr-gold"' : '');
  let selected = '', mode = 'all', slot = '', source = '', stat = '', ticket = '';
  let deal:Deal | null = null;
  const gold = (n:number) => fmt(n)+' 골드';
  const npc = merchant ? '상인 루미' : '대장장이 단우';
  const greeting = merchant ? '어서 와요! 같은 장비는 차액만 내면 돼요.' : '아끼는 장비를 골라 봐. 강화는 꼭 성공하니까.';
  function header() {
    if (!place) return '';
    const route = (id:string,label:string) => btn('eq-nav',id,icon('arrow',20)+label+' 길찾기');
    return `<div class="eq-welcome">${portrait(place)}
        <div><h2>${titles[place]}</h2><small>${gear ? '도감 · 장착 · 보상' : npc}</small></div></div>
      ${gear ? `<div class="eq-routes">${route('merchant','상점')}${route('smith','대장간')}</div>` : `<span class="eq-voice">“${greeting}”</span>`}
      <div class="eq-money">${icon('gold',27)}<span id="eq-wallet"></span></div>`;
  }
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
      const text = `${Icons.spell(s,25)}<span>${s.name}<small>${known ? awake ? '사용 가능' : '습득 · 잠김' : s === second ? '과제 완료 시' : '각성 시'}</small></span>`;
      return gear ? btn('eq-spell',s.id,text) : `<span class="eq-read">${text}</span>`;
    }).join('');
    return `<div class="eq-awake">
      <div class="eq-row"><h4>각성 주문</h4>${action('awake',id,awake ? '각성 해제' : '각성하기',!ready,!awake)}</div>
      <small>${ready ? '한 번에 한 장비만 각성할 수 있습니다.' : g.circle < economy.magicCircle ? '4서클부터 장착한 깃든 장비를 각성합니다.' : '장비 창에서 먼저 장착하세요.'}</small>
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
    return {...g, equipped, grade:{...g.grade,[id]:grades[n].id}, slotRank:{...g.slotRank,[i.slot]:rank},
      option:{...g.option,[id]:g.option[id] || 'A'}};
  }
  function contribution(g:Growth) {
    const units=api.eq.totals(g,level());
    for (const key in units) units[key]/=4;
    return units;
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
      const change = then-before;
      const delta = Math.abs(change) > 1e-6 ? `<span class="eq-delta">${change > 0 ? '+' : '−'}${fmt(Math.abs(change))}${unit}</span>` : '';
      return `<div class="eq-row"><span>${icon(art,21)}${name}</span>
        <span class="eq-values">${fmt(before)}${unit} → <strong class="${change < 0 ? 'eq-alert' : ''}">${fmt(then)}${unit}${delta}</strong></span></div>${note ? `<small class="eq-alert">${note}</small>` : ''}`;
    }).join('');
    const other = worn(g,i);
    const name = remove ? '해제' : on(g,i) ? '변경' : '장착';
    return `<div class="eq-compare"><small>${name} 시 변화 · 현재 ${other?.name || '빈 칸'}</small>${rows || '<small>상시 스탯 변화 없음</small>'}</div>`;
  }

  function price(g:Growth,i:Item,n:number) {
    if (i.family === 'magic') return economy.magicPrice;
    return economy.standardPrice[n] - (economy.standardPrice[index(g.grade[i.id])] || 0);
  }
  function offer(g:Growth,i:Item,n:number) {
    const cost = price(g,i,n), min = Math.max(grades[n].level,economy.shopLevel);
    const gate = i.family === 'magic' && g.circle < economy.magicCircle ?
      economy.magicCircle + '서클부터' : level() < min ? 'Lv.'+min+'부터' : '';
    const available = !gate && g.gold >= cost;
    return {cost,gate,available};
  }
  function nextPurchase(g:Growth,i:Item) {
    return Math.max(first(i),index(g.grade[i.id])+1);
  }
  function shop(g:Growth,i:Item) {
    const held = index(g.grade[i.id]), next = nextPurchase(g,i);
    if (held >= 2) return '<small>이미 상점 최고 등급 이상입니다. 영웅은 사냥, 전설은 보스 재전에서 얻습니다.</small>';
    const choices = grades.slice(0,economy.standardPrice.length).map((gr,n) => {
      if (n < next) return '';
      const {cost,gate,available} = offer(g,i,n);
      const hint = gate || (available ? '구매' : fmt(cost-g.gold)+'G 부족');
      return action('buy',gr.id,`<span>${tag(n)}<span class="eq-price">${gold(cost)}</span><small>${hint}</small></span>`,!available,available && n === next);
    }).join('');
    return `<div class="eq-shop"><h4>${held >= 0 ? grades[held].name+' 보유 · 차액 구매' : '구매할 등급 선택'}</h4>
      <div class="eq-flex">${choices}</div><small>${i.family === 'magic' ? '4서클부터 장착하고 각성하면 주문을 배웁니다.' :
        '상위 등급으로 바꿀 땐 차액만 내면 됩니다.'}</small></div>`;
  }
  function allocation(g:Growth,i:Item,n:number,rank:number) {
    const open=n>=2 && rankAt(rank)>=5;
    if (!open) return '<small>희귀 이상 · 부위 +5부터 추가분을 보조 옵션에 옮길 수 있어요.</small>';
    const buttons=['main','option'].map((key,j)=>btn('eq-allocation',key,j?'보조 옵션':'주 능력치',
      !api.editable() || g.allocation[i.id]===key,'aria-pressed="'+(g.allocation[i.id]===key)+'"')).join('');
    return '<small>+4 이후 '+fmt((forge[rankAt(rank)].units-forge[3].units)/4)+'Q 배분 · 무료</small><div class="eq-pair">'+buttons+'</div>';
  }
  function smithy(g:Growth,i:Item,rank:number,n:number) {
    const {next,gain,future,unlock}=api.eq.preview(g,i,level());
    if (!next) return '<strong class="eq-complete">✦ 부위 +20 · 최대 강화 완료</strong>';
    const reason = n<0 ? '장착 가능 레벨 필요' : level() < next.level ? 'Lv.'+next.level+'부터' :
      g.gold < next.gold ? gold(next.gold-g.gold)+' 부족' : g.stones<next.stones ? '단련석 부족' : '';
    const other=g.allocation[i.id]==='main'?'option':'main';
    const swap=!gain && n>=2 && rankAt(rank)>=5 && api.eq.preview(g,i,level(),other).gain;
    const later=future ? '다음 변화 +'+future.rank+'까지 '+gold(future.totalGold-forge[rank].totalGold)+' · 단련석 '+(future.totalStones-forge[rank].totalStones)+'개' : '현재 배분으로는 다음 상승이 없습니다.';
    const label=gain ? '+'+next.rank+' 강화' : '다른 장비를 위해 강화';
    return `<div class="eq-balance"><div class="eq-row"><strong>${slotName[i.slot]} 부위 +${rank} → +${next.rank}</strong><small>Lv.${next.level}</small></div>
      ${meter(rank,20)}
      <div class="eq-row"><small>골드 · 보유 / 필요</small><b>${fmt(g.gold)} / ${fmt(next.gold)}</b></div>
      <div class="eq-row"><small>단련석 · 보유 / 필요</small><b>${fmt(g.stones)} / ${next.stones}</b></div>
      ${unlock ? '<strong>'+unlock+'</strong>' : ''}</div>
      ${!gain ? '<small class="eq-alert">상한 도달 · '+(swap ? '먼저 '+(other==='option'?'보조':'주')+' 배분으로 바꿔 보세요.' : later)+'</small>' : ''}
      ${swap ? '' : action('forge',i.id,label+' · '+gold(next.gold)+(reason?' · '+reason:''),!!reason,!!gain)}
      <small>성공률 100% · 같은 부위의 모든 장비에 적용됩니다.</small>`;
  }
  function wornChange(g:Growth,i:Item,rank:number) {
    if (on(g,i)) return '';
    const other=worn(g,i);
    return '<small>현재 착용 · '+(other ? other.name : '빈 부위 · 능력치 변화 없음')+'</small>'+
      (other ? compare(g,other,index(g.grade[other.id]),rank) : '')+'<small>지정품 장착 시 · '+i.name+'</small>';
  }

  function progression(g:Growth) {
    const max = ordinary.guarantee, dry = g.dry;
    const hunt = `<div><div class="eq-row"><span>일반 몬스터 · 연속 미획득</span><strong>${dry}회</strong></div>
      ${meter(dry,max)}<small>${max-dry}회 내 장비 확정 · 중복 포함</small></div>`;
    const wins = boss.monsters.map(b => {
      const count = g.bossWins[b.id] || 0, current = (count-1)%boss.guarantee;
      const text = count ? `재전 ${boss.guarantee-current}승 뒤 전설 선택` :
        sharedRelics ? '첫 승리 시 희귀 유물 선택' : '첫 승리 시 전용 희귀 선택';
      return `<div><div class="eq-row"><span>${b.name}</span><strong>${count}승</strong></div>
        ${meter(count ? current : 0,boss.guarantee)}<small>${text}</small></div>`;
    }).join('');
    const stone='<div><strong>단련석 '+fmt(g.stones)+'개</strong><small>일반 '+g.killRemainder+'/5 · 보스 승리 +2</small>'+meter(g.killRemainder,5)+'</div>';
    const promo=g.promotion==='claimed'?'수령 완료':g.promotion==='pending'?'보상에서 수령':'보스 3종 또는 같은 보스 5승';
    return `<div class="eq-track">${stone}<div>영웅 승급권<small>${promo}</small></div>${hunt}${wins}</div>`;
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
      if (!api.eq.forestMatch(m.id,zone.id)) return '';
      if (m.id.startsWith('isle-') && zone.id === 'meadow') return '';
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
      <small>${i.family === 'relic' ? '첫 승리 시 희귀 유물 한 개를 고릅니다. ' : ''}재전 ${boss.guarantee}승마다 전설 한 개를 고릅니다.</small>
      ${hunts}${prizes}</div>`;
  }

  function gradeTable(i:Item,main:string) {
    const rows = grades.slice(first(i)).map(gr =>
      `<tr><th>${gr.name}<small>Lv.${gr.level}</small></th><td>${amount(main,gr.mainQ)}<br>${amount(main,gr.mainQ+forge[20].units/4)}</td>
       <td>${gr.optionQ ? amount(i.options[0],gr.optionQ) : '—'}<br>${gr.optionQ >= 2 ? amount(i.options[1],gr.optionQ) : '—'}</td><td>${gold(gr.duplicate)}</td></tr>`).join('');
    return `<details><summary>등급별 수치 · 중복 보상</summary><table>
      <thead><tr><th>등급</th><th>주 +0<br>주 +20</th><th>옵션 A<br>옵션 B</th><th>중복</th></tr></thead>
      <tbody>${rows}</tbody></table><small>같은 품목은 최고 등급을 남기고 강화 단계를 유지합니다. 같은 등급 이하는 골드로 바뀝니다.</small></details>`;
  }
  function hero(i:Item,n:number,rank:number,sub:string) {
    return `<div class="gr-head eq-hero" style="--tone:${tone[n]}">
      <div>${picture(i.id,78)}</div><div><small>${slotName[i.slot]} · ${tag(n)}</small>
      <h3>${i.name} +${rank}</h3><small>${sub}</small></div></div>`;
  }
  function relicView(g:Growth,i:Item,t:number,rank:number) {
    const id=i.id, passive=api.eq.data.passive.effects;
    const fx=passive[id as keyof typeof passive];
    if (!('A' in fx)) return '';
    const isActive=g.activeRelic===id, n=g.evoCount[id]||0, stage=api.eq.stage(g,id,level());
    const controls=(type:string,options:string[],labels:string[],chosen:string,disabled:boolean)=>
      '<div class="eq-pair">'+options.map((key,j)=>btn('eq-'+type,key,labels[j],disabled || !api.editable() || chosen===key,
        'aria-pressed="'+(chosen===key)+'"')).join('')+'</div>';
    const main=id==='mill-book' ? controls('millMain',['reaction','weather'],['원소 반응','날씨 지배 · 7서클'],g.circle<7?'reaction':g.millMain,t<2 || g.circle<7) : '';
    const style=controls('style',['focus','sustain'],['집중 · 2Q × 4초','지속 · 1Q × 8초'],t<3 || rank<3 ? 'focus' : g.style[id],t<3 || rank<3);
    const labels:Record<string,string>={hit:'다음 직접 명중 +6/9/12',guard:'피해 4/6/8 흡수',mana:'즉시 마력 +3/4/5',slow:'다음 명중 둔화 20% · 0.6/0.9/1.2초'};
    const choose=controls('evolve',['A','B'],[fx.A,fx.B].map(a=>a.name+'<small>'+labels[a.kind]+'</small>'),
      isActive?g.evoChoice[id]:'',!api.eq.ready(g,id,level()));
    const stop=isActive?action('evolve','off','활성 해제',false):'';
    const status=isActive ? '활성 · '+fx[g.evoChoice[id]].name : g.activeRelic ? '지정하면 '+byId[g.activeRelic].name+' 비활성' : '한 점만 지정 가능';
    const place=!api.canProgress(id) ? '여기서는 진행되지 않아요 · ' : '';
    return `<section class="eq-relic">${main}<small>영웅 +3부터 발동 방식 선택</small>${style}
      <div class="eq-row"><h4>진화 ${['준비','Ⅰ','Ⅱ','Ⅲ'][stage]} · ${n}/10</h4><span>${isActive?'◆ ':''}${Math.ceil(g.evoCooldown)}초</span></div>
      ${meter(n,10)}<small>${fx.trigger} · ${place}${fx.where}</small>
      <small>영웅 장착 · +10/15/20과 누적 3/6/10회 · 공통 대기 12초</small>
      <strong>${status}</strong>${choose}${stop}
      <small>예약 4초 · 보스 둔화 대신 자세 +1Q · 강화와 별개</small>
      ${api.evolutionEnabled?'':'<small class="eq-alert">추가 특성 효과는 검수 중입니다. 진도와 선택은 저장됩니다.</small>'}
    </section>`;
  }
  function detail(g:Growth,i:Item,reward?:Reward) {
    const {id,slot} = i, held = index(g.grade[id]), rank = g.slotRank[slot];
    const claim = reward ? index(rewardGrade(reward)) : -1;
    const t = api.eq.tier(g,id,level()), equipped = on(g,i);
    const n = reward ? claim : t < 0 ? first(i) : t;
    const gr = grades[n], effective = rankAt(rank);
    let sub = held < 0 ? '미보유 · 수치 미리보기' : (equipped ? '장착 중' : '보유') + (held > t ? ' · '+grades[held].name : '');
    if (reward) sub = claim <= held ? `중복 · ${gold(gr.duplicate)}` : held < 0 ? '새 품목 선택' : '등급 상승 · 강화 유지';
    else if (held > t && t >= 0) sub += ` · Lv.${grades[t+1].level}부터 ${grades[t+1].name} 적용`;
    else if (t < 0 && first(i)) sub += ' · Lv.5부터 장착';
    if (!reward && rank > effective) sub += ` · 부위 +${rank} 보존`;
    const {main,primary,secondary}=api.eq.parts(g,i,level(),n);
    const key = attrs[main];
    const base = `<div class="eq-row eq-main"><span>${icon(key.icon,25)}${key.name}</span><strong>${amount(main,primary/4)}</strong></div>`;
    const options = i.options.map((name,k) => {
      const open = n > k, letter = k ? 'B' : 'A', chosen = !reward && open && (k ? g.option[id] === 'B' : t < 2 || g.option[id] !== 'B');
      const text = open ? amount(name,chosen ? secondary/4 : gr.optionQ) : grades[k+1].name + '부터';
      if (!gear || reward) return `<div class="eq-read"><span>${letter} · ${attrs[name].name}<small>${text}</small></span></div>`;
      return btn('eq-option',letter,`<span>${letter} · ${attrs[name].name}<small>${text}</small></span>`,
        !api.editable() || t < 2 || chosen,`aria-pressed="${chosen}"`);
    }).join('');
    const effect = effects[i.family === 'relic' ? id : slot];
    const time = g.cooldown[slot];
    const relic=i.family==='relic', profile=api.eq.profile(reward ? candidate(g,i,n,rank) : g,id,level());
    const special = `<div class="eq-effect"><div class="eq-row"><h4>${effect.name}</h4><small>${n < 3 && !relic ? '영웅부터' : !reward && equipped ? time ? '대기 '+Math.ceil(time)+'초' : '발동 대기 중' : '장착 시'}</small></div>
      <small>${effect.trigger} → ${relic?profile.duration:passive.duration}초간 ${attrs[effect.stat].name} ${amount(effect.stat,relic?profile.q:passive.addQ)} · 대기 ${passive.cooldown}초</small></div>`;
    const forgeNext = smith && !!forge[rank+1] && level() >= forge[rank+1].level && t >= 0;
    const controls = reward ? action('claim',id,reward.boss==='promotion'?'영웅으로 무료 승급':'이 장비 선택',false,true) :
      merchant ? shop(g,i) : smith ? smithy(g,i,rank,t) :
      held < 0 ? '' : action('equip',id,equipped ? '장착 해제' : worn(g,i) ? '교체 장착' : '장착',t < 0,!equipped);
    const link = !gear && held >= 0 ? btn('eq-gear',id,icon('gear',22)+'장비창에서 보기'+icon('next',16)) : '';
    const prices = i.family === 'magic' ? '희귀 '+gold(economy.magicPrice)+' · 4서클' :
      economy.standardPrice.map((v,k) => grades[k].name+' '+fmt(v)+'G').join(' / ');
    const outcome = reward && held >= claim || smith && !forgeNext || merchant && equipped ? '' :
      compare(g,i,reward ? claim : Math.max(held,n),rank+(forgeNext ? 1 : 0),gear && equipped && !reward);
    return `<div class="eq-body">
      ${hero(i,n,effective,sub)}
      ${gear && held>=0 && !reward && forge[rank+1] ? `<small>${slotName[slot]} 부위 +${rank} → +${rank+1} · Lv.${forge[rank+1].level}<br>보유 / 필요 · ${fmt(g.gold)} / ${fmt(forge[rank+1].gold)}G · 단련석 ${g.stones} / ${forge[rank+1].stones}개</small>` : ''}
      ${smith && forge[rank+1] ? '' : base}
      ${[main,...i.options].includes('weather') && g.circle < 7 ? '<small class="eq-alert">날씨 지배는 7서클부터 적용됩니다.</small>' : ''}
      ${merchant ? link : ''}${controls}${smith ? link : ''}
      ${gear && !reward && g.activeRelic && g.activeRelic===g.equipped[slot] ? '<small class="eq-alert">교체·해제 시 '+byId[g.activeRelic].name+' 진화 비활성 · 과제와 선택 유지</small>' : ''}
      ${gear && !reward && g.awake && g.awake === g.equipped[slot] ? lostMagic(g) : ''}
      ${!merchant && !reward && i.family === 'magic' ? awakening(g,i) : ''}
      ${!smith ? `<div class="eq-pair">${options}</div>` : ''}
      ${!merchant && !reward && held>=0 ? allocation(g,i,t,rank) : ''}
      ${forgeNext ? wornChange(g,i,rank+1) : ''}${outcome}
      ${gear && !reward && i.family !== 'relic' && held < 2 ? `<small>루미의 상점 · ${prices}</small>` : ''}
      ${!smith ? special : ''}
      ${gear && !reward && relic ? relicView(g,i,t,effective) : ''}
      ${!smith ? gradeTable(i,main) : ''}
      ${gear ? drops(g,i) : ''}
    </div>`;
  }

  function page(g:Growth) {
    if (deal) return checkout(g,deal);
    const reward = gear && mode === 'rewards' ? tickets(g).find(r => pendingKey(r) === ticket) || tickets(g)[0] : undefined;
    const pool=reward && api.eq.choices(g,reward);
    const sourceNames = [['',merchant ? '모든 종류' : '모든 출처'],['standard',merchant ? '일반품' : '일반 몬스터'],['magic','깃든 장비'],
      ...boss.monsters.map(b => [b.id,b.name+(sharedRelics ? ' 유물' : ' 전용')])];
    const list = items.filter(i => {
      if (slot && i.slot !== slot) return false;
      if ((smith || mode === 'owned') && !g.grade[i.id]) return false;
      if (merchant && i.family === 'relic') return false;
      if (mode === 'worn' && !on(g,i)) return false;
      if (mode === 'magic' && i.family !== 'magic') return false;
      if (mode === 'buyable') {
        const next = nextPurchase(g,i);
        if (next >= economy.standardPrice.length || !offer(g,i,next).available) return false;
      }
      if (pool && !pool.ids.includes(i.id)) return false;
      if (source && i.family !== source && !bosses[source]?.items.includes(i.id)) return false;
      return !stat || i.main === stat || i.options.includes(stat);
    });
    // 도감에서 가진 장비를 먼저 보여 준다. 같은 등급 안의 원래 부위 순서는 유지한다.
    if (gear && !reward) list.sort((a,b)=>index(g.grade[b.id])-index(g.grade[a.id]));
    const current = list.find(i => i.id === selected) || list[0];
    selected = current?.id || '';
    const slotsBar = Object.entries(slots).map(([key,name]) => {
      const id = !merchant && g.equipped[key];
      return switcher('slot',key,(id ? picture(id,34) : icon(key,32)) + `<span>${key === 'offhand' ? '보조' : name}</span>`,slot === key,
        `class="${id ? 'eq-filled' : ''}" aria-label="${name}${merchant ? '' : id ? ' · '+byId[id].name+' 장착 중' : ' · 빈 칸'}"`);
    }).join('');
    const tabs = merchant ? [['all','전체 상품'],['buyable','구매 가능'],['magic','깃든 장비']] :
      smith ? [['all','보유 장비'],['worn','장착 중'],['magic','각성 장비']] :
      [['all','도감'],['owned','보유'],['worn','장착 중'],['rewards','보상'+(tickets(g).length ? ' '+tickets(g).length : '')]];
    const modes = tabs.map(([id,label]) => switcher('mode',id,label,mode === id)).join('');
    const chooser = reward ? `<select id="eq-ticket" aria-label="보상 선택권">${tickets(g).map(r =>
      opt(pendingKey(r),`${rewardName(r)} · ${grades[index(rewardGrade(r))].name} 선택`,pendingKey(reward))).join('')}</select>` : '';
    const filters = `<div class="eq-pair"><select id="eq-source" aria-label="장비 출처">
       ${sourceNames.filter(([id]) => !merchant || !bosses[id]).map(([id,label]) => opt(id,label,source)).join('')}</select>
       <select id="eq-stat" aria-label="장비 스탯"><option value="">모든 스탯</option>
       ${api.data.attributes.map(a => opt(a.key,a.name,stat)).join('')}</select></div>`;
    const tiles = list.map(i => {
      const n = index(g.grade[i.id]), active = on(g,i), rank = g.slotRank[i.slot];
      let desc = n < 0 ? '미보유' : tag(n) + (rankAt(rank) ? ' +' + rankAt(rank) : '');
      if (merchant) {
        const next = nextPurchase(g,i);
        desc = next >= economy.standardPrice.length ? '보유 · '+grades[n].name :
          `<span class="eq-price">${n >= 0 ? '차액 ' : ''}${fmt(price(g,i,next))}G${next < 2 ? '부터' : ''}</span>`;
      }
      if (smith) desc = forge[rank+1] ? `+${rank} → +${forge[rank+1].rank} · ${fmt(forge[rank+1].gold)}G` : '최대 강화';
      const extra = (active && rankAt(rank)===20 ? '✦ ' : '')+(g.awake === i.id ? '각성' : active ? '장착' : '');
      const missing = gear && !reward && n < 0;
      const band = missing ? '' : `style="--tier:${tone[reward ? index(rewardGrade(reward)) : Math.max(0,n)]}"`;
      return switcher('item',i.id,`<span class="eq-icon">${picture(i.id,44)}${extra ? '<em>'+extra+'</em>' : ''}</span>
        <span>${i.name}<small>${desc}</small></span>`,selected === i.id,`class="${missing ? 'eq-missing' : ''}" ${band}`);
    }).join('');
    const owned = Object.keys(g.gear).length;
    const empty = `<div class="gr-empty">${icon('gear',44)}<h3>조건에 맞는 장비가 없습니다.</h3>
      ${btn('eq-mode','all','필터 초기화')}</div>`;
    const title = merchant ? '루미의 진열대' : smith ? '강화 · 각성' :
      `장비 도감 <span class="eq-count">${owned} / ${items.length}</span>`;
    const header = `<div class="eq-catalog">
      <div class="eq-row"><h3>${title}</h3><small>Lv.${level()} · ${g.circle}서클</small></div>
      <div class="eq-modes">${modes}</div>
      ${gear ? '' : `<small class="eq-hello">${npc}　“${greeting}”</small>`}`;
    if (gear && mode === 'rewards' && !reward)
      return `<section class="gr-panel">${header}<p>받을 보상이 없습니다. 보스 첫 승리와 재전 ${boss.guarantee}승마다 장비를 고를 수 있습니다.</p>${progression(g)}</div></section>`;
    const hint = `<div class="eq-hint">${icon('gold',28)}<small>루미의 장비는 ${gold(economy.standardPrice[0])}부터예요. 사냥으로 골드를 모을 수 있어요.</small></div>`;
    if (smith && !owned)
      return `<section class="gr-panel eq-empty">${portrait('smith')}<h3>대장장이 단우</h3><p>“아직 장비가 없구나. 루미에게 첫 장비를 사 오면 내가 강화해 줄게.”</p>${hint}</section>`;
    if (pool && !pool.ids.length) {
      const empty=pool.cash ? action('claim','gold',gold(pool.cash)+' 대체 수령',false,true) :
        '<p>희귀 유물을 얻을 때까지 승급권을 보관합니다.</p>';
      return '<section class="gr-panel">'+header+chooser+empty+progression(g)+'</div></section>';
    }
    const heading = header + chooser +
      `${gear && !owned && !reward ? hint : ''}<div class="eq-slots">${slotsBar}</div>${filters}
      <div class="eq-row eq-summary"><small>${slotName[slot] || '모든 부위'} · ${list.length}종</small>${slot || source || stat ? btn('eq-clear','','필터 초기화') :
        merchant ? '<small>구매 후 장비창에서 장착</small>' : '<small>장착 '+Object.keys(g.equipped).length+' / 6</small>'}</div>
      ${reward ? '<details class="eq-journey"><summary>사냥 진행도 · 연속 미획득 '+g.dry+'회</summary>'+progression(g)+'</details>' : ''}
      ${current ? '<div class="eq-items">'+tiles+'</div>' : empty}${gear && !reward ? progression(g) : ''}</div>`;
    if (!current) return `<section class="gr-panel">${heading}</section>`;
    return `<div class="eq-layout">${ui.split(heading,detail(g,current,reward))}</div>`;
  }

  function begin(kind:Deal['kind'],value:string) {
    const g = api.state(), i = byId[selected];
    if (deal) return;
    const reward = kind === 'claim' ? tickets(g).find(r => pendingKey(r) === ticket) || tickets(g)[0] : undefined;
    if (kind === 'claim' && !reward) return;
    if (reward && value==='gold') {
      const cost=-api.eq.choices(g,reward).cash;
      if (!cost) return;
      deal={kind,id:value,grade:'',rank:0,from:'',reward,cost,gold:g.gold,stones:g.stones,owner:g,snapshot:JSON.stringify(g),override:false};
      ui.draw(true); return;
    }
    if (!i) return;
    const {id} = i, rank = g.slotRank[i.slot], from = g.grade[id];
    const grade = reward ? rewardGrade(reward) : kind === 'buy' ? value : from;
    const cost = kind === 'forge' ? forge[rank+1]?.gold : kind === 'buy' ? price(g,i,index(grade)) : 0;
    if (!Number.isSafeInteger(cost) || cost < 0 || g.gold < cost) return;
    const override=kind==='forge' && !api.eq.preview(g,i,level()).gain;
    deal = {kind,id,grade,rank,from,reward,cost,gold:g.gold,stones:g.stones,owner:g,snapshot:JSON.stringify(g),override};
    ui.draw(true);
  }
  function checkout(g:Growth,d:Deal) {
    if (d.id==='gold') return '<section class="gr-panel eq-deal"><div><h3>'+rewardName(d.reward!)+'</h3><p>선택권을 사용해 '+gold(-d.cost)+'를 받습니다.</p></div><div class="eq-pair eq-submit">'+
      btn('eq-cancel','','취소')+action('confirm',d.id,'수령 확정',false,true)+'</div></section>';
    const i = byId[d.id], n = index(d.grade), rank = d.rank || 0;
    const duplicate = d.kind === 'claim' && index(d.from) >= n;
    const delta = duplicate ? grades[n].duplicate : -d.cost;
    const after = d.kind === 'forge' ? rank+1 : rank;
    const name = d.kind === 'forge' ? '강화' : d.kind === 'buy' ? '구매' : '보상 수령';
    const sub = d.reward ? rewardName(d.reward)+' 보상' :
      d.kind === 'forge' ? `강화 +${rank} → +${after} · 성공 100%` : d.from ? '등급 상승 · 강화 유지' : '신규 구매';
    const old = api.eq.tier(g,i.id,level());
    const next = api.eq.tier(candidate(g,i,n,after),i.id,level());
    const part=(n:number,r:number)=>api.eq.parts(g,i,level(),n,r);
    const main = (n:number,r:number) => n < 0 ? '—' : amount(part(n,r).main,part(n,r).primary/4);
    const diff = duplicate ? `<p class="eq-alert">같은 등급 이상을 보유하여 ${gold(grades[n].duplicate)}를 받습니다.</p>` :
      `<div class="eq-row"><span>${attrs[part(n,rank).main].name}</span><strong>${old < 0 ? '' : main(old,rank)+' → '}${main(next,after)}</strong></div>${d.kind==='forge'?wornChange(g,i,after):''}${compare(g,i,n,after)}
        ${!on(g,i) ? '<small>거래 후 장비창에서 직접 장착하세요.</small>' : ''}`;
    const invoice = `<div class="eq-balance"><div class="eq-row"><span>보유 골드</span><span>${gold(d.gold)}</span></div>
      <div class="eq-row"><span>${duplicate ? '중복 보상' : name+' 비용'}</span><b>${delta < 0 ? '−' : delta > 0 ? '+' : ''}${gold(Math.abs(delta))}</b></div>
      <div class="eq-row"><span>${name} 후 잔액</span><strong>${gold(d.gold+delta)}</strong></div></div>`;
    return `<section class="gr-panel eq-deal">
      <div>${hero(i,n,after,sub)}${diff}</div>
      <div><h3>${name} 확인</h3>${invoice}
        ${d.kind==='forge' ? '<p>단련석 '+d.stones+' − '+forge[after].stones+' → '+(d.stones-forge[after].stones)+'개</p>' : ''}
        ${d.override ? '<p class="eq-alert">이 장비는 이득이 없습니다. 다른 장비를 위해 부위 한 단계만 결제합니다.</p>' : ''}
        ${d.reward ? '<small>확정하면 이번 선택권이 사라집니다.</small>' : ''}
        <div class="eq-pair eq-submit">${btn('eq-cancel','','취소')}
          ${action('confirm',i.id,name+' 확정',false,true)}</div>
      </div>
    </section>`;
  }
  function confirm(d:Deal) {
    const g = api.state();
    if (d!==deal || d.owner!==g || d.snapshot!==JSON.stringify(g) || (d.kind==='forge' && forge[d.rank+1]?.gold!==d.cost)) {
      cancel(); ui.draw(true); ui.tell('보유 장비나 골드가 바뀌었습니다. 다시 선택하세요.',true); return;
    }
    const {id,grade,from,rank,reward} = d;
    const err = api.act(d.kind,{...reward,id,grade,from,rank,override:d.override});
    if (err) { ui.tell(err,true); return; }
    const duplicate = reward && index(from) >= index(grade);
    const message = id==='gold' ? '+'+gold(-d.cost) : duplicate ? '중복 · +'+gold(grades[index(grade)].duplicate) :
      byId[id].name + (d.kind === 'forge' ? ' +'+(rank+1)+' 강화 완료' : ' · '+grades[index(grade)].name+(merchant ? ' 구매 완료' : ' 획득'));
    cancel();
    if (reward || mode === 'buyable') { reset(id); ui.list(); }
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
    if (deal) {
      if (type === 'eq-confirm') confirm(deal);
      else if (type === 'eq-cancel') { cancel(); ui.draw(true); }
      return;
    }
    const g = api.state(), i = byId[selected];
    switch (type) {
      case 'eq-nav':
        if (gear && (value === 'merchant' || value === 'smith')) api.navigate(value);
        return;
      case 'eq-gear':
        if ((merchant || smith) && i?.id === value && g.grade[value]) api.open('gear',value);
        return;
      case 'eq-spell':
        if (gear && spells[value]?.access === 'item') api.open('book',value);
        return;
      case 'eq-clear': slot = source = stat = ''; ui.list(); return;
      case 'eq-mode': slot = source = stat = ''; mode = value; ui.list(); return;
      case 'eq-slot': slot = slot === value ? '' : value; selected = g.equipped[slot] || ''; ui.list(); return;
      case 'eq-item': selected = value; ui.inspect(); return;
      case 'eq-buy': if (merchant) begin('buy',value); return;
      case 'eq-forge': if (smith) begin('forge',value); return;
      case 'eq-claim': if (gear && mode === 'rewards') begin('claim',value); return;
      case 'eq-style': case 'eq-millMain': case 'eq-evolve': case 'eq-equip': case 'eq-allocation': case 'eq-option': case 'eq-awake': {
        if (!i || (!gear && !(smith && (type === 'eq-awake' || type === 'eq-allocation')))) return;
        const err = api.act(type.slice(3),{id:i.id,option:value});
        const message = ['eq-style','eq-millMain','eq-evolve'].includes(type) ? '유물 설정 변경' : type === 'eq-allocation' ? '추가 강화량 배분 완료' : type === 'eq-option' ? '옵션 '+value+' 적용' :
          type === 'eq-equip' ? on(g,i) ? '장착 해제' : '장착 완료' : g.awake === i.id ? '각성 해제' : '각성 완료';
        if (type === 'eq-equip' && mode === 'worn' && !err) ui.list(); else ui.draw();
        ui.tell(err || i.name+' · '+message,!!err); return;
      }
    }
  }
  return {header,page,press,select,spellLock,reset,cancel};
}

export default {create,css,sprite,titles};
