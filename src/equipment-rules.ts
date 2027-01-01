/* 장비 소유·거래·전투 규칙. 골드 잔액은 장비와 같은 성장 기록에 저장한다. */
import type { Growth } from './growth-rules.ts';
type Table = typeof import('./equipment.json');
type Model = Table['items'][number];
type Counts = Record<string, number>;
type Attributes = (typeof import('./growth.json'))['attributes'];
export type Inventory = {
  grade: Record<string, string>; option: Record<string,'A'|'B'>;
  dry: number; bossWins: Counts; pending: {boss:string;win:number}[];
  slotRank: Counts; stones:number; killRemainder:number;
  promotion:'locked'|'pending'|'claimed';
  allocation:Record<string,'main'|'option'>; style:Record<string,'focus'|'sustain'>;
  millMain:'reaction'|'weather'; evoCount:Counts; evoChoice:Record<string,'A'|'B'>;
  activeRelic:string|null; evoCooldown:number;
  cooldown: Counts; awakeProgress: Counts;
};
const goals: Record<string, {first:string;second:string;target:number}> = {
  'needle-staff': {first:'s057',second:'s058',target:3},
  'folding-book': {first:'s059',second:'s060',target:10},
  'top-charm': {first:'s061',second:'s062',target:5},
  'spring-boots': {first:'s063',second:'s064',target:1},
  'whetstone-gloves': {first:'s065',second:'s066',target:1},
  'hand-mirror': {first:'s067',second:'s068',target:10}
};
function growthFields(slots:Table['slots']) {
  return {slotRank:Object.fromEntries(Object.keys(slots).map(k=>[k,0])),
    stones:0,killRemainder:0,promotion:'locked' as const,allocation:{},style:{},
    millMain:'reaction' as const,evoCount:{},evoChoice:{},activeRelic:null,evoCooldown:0};
}
function inventory(slots:Table['slots']): Inventory {
  return {...growthFields(slots),grade:{},option:{},dry:0,bossWins:{},pending:[],cooldown:{},awakeProgress:{}};
}
const record = (o:any) => !!o && typeof o === 'object' && !Array.isArray(o);
const int = (n:number,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n>=0 && n<=max;
// 0..9999 중 누적 확률 구간을 찾는다. 나머지 구간은 미획득.
function roll(weights:number[], random:()=>number) {
  let r = Math.floor(random()*10000);
  return weights.findIndex(w => (r -= w) < 0);
}

function create(table:Table, attrs:Attributes, forestEnabled=false) {
  // 숲 전용판과 일반판은 같은 입력 표를 사용한다. 숲을 열어도 기존 세 보스의 추첨 풀은 그대로 둔다.
  const forest=table.forest;
  const data = forestEnabled ? {
    ...table,
    ordinary: {...table.ordinary, zones:[...table.ordinary.zones,forest.zone],
      monsters:[...table.ordinary.monsters,...forest.monsters]},
    boss: {...table.boss, monsters:[...table.boss.monsters,forest.boss]}
  } : table;
  const {items,grades,forge,ordinary,boss,economy,passive,evolution}=data;
  const empty=()=>inventory(data.slots);
  const fields=()=>growthFields(data.slots);
  const byId = new Map(items.map(i=>[i.id,i]));
  const steps = new Map(attrs.map(a=>[a.key,a.step]));
  const standard = items.filter(i=>i.family==='standard').map(i=>i.id);
  const relics=items.filter(i=>i.family==='relic').map(i=>i.id);
  const magic = items.filter(i=>i.family==='magic').map(i=>i.id);
  const effects = new Map(Object.entries(passive.effects));
  const bosses = new Map(boss.monsters.map(b=>[b.id,b]));
  const forestKinds = new Set([...forest.monsters,forest.boss].map(m=>m.id));
  const forestMatch = (kind:string,zone:string) => forestKinds.has(kind) === (zone===forest.zone.id);
  const gradeOf = (name:string) => grades.findIndex(g=>g.id===name);
  const minGrade = (i:Model) => i.family==='standard' ? 0 : 2;
  const wearable = (level:number) => grades.filter(g=>g.level<=level).length-1;
  function tier(g:Growth,id:string,level:number) {
    const i=byId.get(id);
    const rank=Math.min(gradeOf(g.grade[id]),wearable(level));
    return i && rank>=minGrade(i) ? rank : -1;
  }
  function migrate(g:Growth) {
    Object.assign(g,empty());
    for (const id of Object.keys(g.gear)) {
      g.grade[id]=grades[minGrade(byId.get(id)!)].id;
      g.option[id]='A';
    }
  }
  const eligible = (g:Growth) => {
    const wins=Object.values(g.bossWins).filter(n=>n>0);
    return wins.length>=economy.heroDistinct || wins.some(n=>n>=economy.heroSame);
  };
  function defaults(g:Growth,id:string) {
    g.allocation[id]='main';
    g.style[id]='focus';
    if (byId.get(id)?.family==='relic') {
      g.evoCount[id]=0;
      g.evoChoice[id]='A';
    }
  }
  // v4 이전 투자액은 당시의 고정 비용으로만 계산한다.
  function upgrade(g:Growth) {
    const paid=[0,30,90,210];
    Object.assign(g,fields());
    let refund=0;
    for (const [id,n] of Object.entries(g.gear)) {
      const slot=byId.get(id)!.slot, kept=g.slotRank[slot];
      refund+=paid[Math.min(n,kept)];
      g.slotRank[slot]=Math.max(n,kept);
      g.gear[id]=0;
      defaults(g,id);
    }
    if (g.v===4) g.gold+=refund;
    else g.gold=economy.initialGold;
    if (eligible(g)) g.promotion='pending';
    if (g.circle>=7 && g.grade['mill-book']) g.millMain='weather';
    g.v=5;
  }
  const effective=(rank:number,level:number)=>Math.min(rank,forge.filter(r=>r.level<=level).length-1);
  function ready(g:Growth,id:string,level:number) {
    const i=byId.get(id);
    return i?.family==='relic' && tier(g,id,level)>=gradeOf(evolution.minGrade) && g.equipped[i.slot]===id &&
      effective(g.slotRank[i.slot],level)>=evolution.stages[0].rank;
  }
  function validFields(g:Growth,level:number) {
    const ids=Object.keys(g.gear), relics=ids.filter(id=>byId.get(id)?.family==='relic');
    const exact=(map:object,keys:string[])=>record(map) && Object.keys(map).length===keys.length && keys.every(k=>Object.hasOwn(map,k));
    return exact(g.slotRank,Object.keys(data.slots)) && Object.values(g.slotRank).every(n=>int(n,20)) &&
      int(g.stones) && int(g.killRemainder,economy.normalKillsPerStone-1) &&
      (eligible(g) ? ['pending','claimed'].includes(g.promotion) : g.promotion==='locked') &&
      exact(g.allocation,ids) && exact(g.style,ids) &&
      ids.every(id=>['main','option'].includes(g.allocation[id]) && ['focus','sustain'].includes(g.style[id])) &&
      (g.millMain==='reaction' || (g.millMain==='weather' && !!g.grade['mill-book'])) &&
      exact(g.evoCount,relics) && exact(g.evoChoice,relics) &&
      relics.every(id=>int(g.evoCount[id],10) && ['A','B'].includes(g.evoChoice[id])) &&
      (g.activeRelic===null || ready(g,g.activeRelic,level)) &&
      Number.isFinite(g.evoCooldown) && g.evoCooldown>=0 && g.evoCooldown<=evolution.sharedCooldownSec;
  }
  function valid(g:Growth, level:number) {
    if (![g.grade,g.option,g.bossWins,g.cooldown,g.awakeProgress].every(record) ||
        !int(g.dry,ordinary.guarantee-1) || !Array.isArray(g.pending)) return false;
    const ids=Object.keys(g.gear);
    if (ids.length!==Object.keys(g.grade).length || ids.length!==Object.keys(g.option).length) return false;
    for (const id of ids) {
      const i=byId.get(id), t=gradeOf(g.grade[id]);
      if (!i || !int(g.gear[id],g.v===5 ? 0 : 3) || t<minGrade(i) ||
        (g.option[id]!=='A' && !(g.option[id]==='B' && t>=2))) return false;
    }
    for (const [slot,id] of Object.entries(g.equipped))
      if (byId.get(id)?.slot!==slot || tier(g,id,level)<0) return false;
    if (g.awake!==null && (g.circle<economy.magicCircle || !magic.includes(g.awake) ||
        !Object.values(g.equipped).includes(g.awake))) return false;
    for (const [slot,t] of Object.entries(g.cooldown))
      if (!Object.hasOwn(data.slots,slot) || !Number.isFinite(t) || t<0 || t>passive.cooldown) return false;
    for (const [id,n] of Object.entries(g.awakeProgress))
      if (!magic.includes(id) || !ids.includes(id) || !int(n,goals[id].target) || g.circle<economy.magicCircle) return false;
    for (const [id,n] of Object.entries(g.bossWins)) if (!bosses.has(id) || !int(n)) return false;
    const seen=new Set<string>();
    for (const ticket of g.pending) {
      if (!record(ticket) || !bosses.has(ticket.boss) || !int(ticket.win,g.bossWins[ticket.boss] || 0) ||
          (ticket.win-1)%boss.guarantee!==0) return false;
      const key=ticket.boss+'/'+ticket.win;
      if (seen.has(key)) return false;
      seen.add(key);
    }
    return g.v!==5 || validFields(g,level);
  }

  // 4단위 = 1Q. 부위별 반올림 없이 합산한 후 한 번만 상한을 적용한다.
  function parts(g:Growth,i:Model,level:number,t=tier(g,i.id,level),rank=g.slotRank[i.slot]) {
    const r=effective(rank,level), units=forge[r].units;
    const option=i.options[t>=2 && g.option[i.id]==='B' ? 1 : 0];
    const moved=t>=2 && r>=5 && g.allocation[i.id]==='option' ? units-forge[3].units : 0;
    const main=i.id==='mill-book' && (g.circle<7 || g.millMain==='reaction') ? 'reaction' : i.main;
    return {main,option,primary:grades[t].mainQ*4+units-moved,secondary:grades[t].optionQ*4+moved};
  }
  function totals(g:Growth,level:number,active:Counts={}) {
    const q:Counts={};
    const add=(key:string,n:number)=>{q[key]=(q[key]||0)+n;};
    for (const [slot,id] of Object.entries(g.equipped)) {
      const t=tier(g,id,level), i=byId.get(id);
      if (t<0 || !i) continue;
      const p=parts(g,i,level,t);
      add(p.main,p.primary);
      add(p.option,p.secondary);
      if (active[slot]>0 && (t>=3 || i.family==='relic'))
        add(effects.get(i.family==='relic'?id:slot)!.stat,profile(g,id,level).q*4);
    }
    if (active.stagger>0) add('stagger',evolution.bossStaggerUnits);
    return q;
  }
  function bonus(g:Growth,level:number,active:Counts={}) {
    const q=totals(g,level,active);
    for (const key in q) q[key]=Math.min(data.gearCapQ*4,q[key])*steps.get(key)!/16;
    return q;
  }
  // 지정품을 착용한 경우의 실효 증가. 기본 스탯 상한도 함께 본다.
  function preview(g:Growth,i:Model,level:number,allocation=g.allocation[i.id]) {
    const rank=g.slotRank[i.slot], next=forge[rank+1], t=tier(g,i.id,level);
    const base={...g,equipped:{...g.equipped,[i.slot]:i.id},allocation:{...g.allocation,[i.id]:allocation}};
    const useful=(n:number)=>{
      const lv=Math.max(level,forge[n].level);
      const units=(r:number)=>totals({...base,slotRank:{...g.slotRank,[i.slot]:r}},lv);
      const before=units(n-1), after=units(n);
      return attrs.some(({key,cap})=>(before[key]||0)<Math.min(data.gearCapQ*4,(cap-g.stats[key])*16) &&
        (after[key]||0)>(before[key]||0) && (key!=='weather' || g.circle>=7));
    };
    const unlock=(n:number)=>{
      const grade=tier(g,i.id,Math.max(level,forge[n].level));
      if (n===5 && grade>=2) return '보조 배분';
      if (i.family!=='relic' || grade<3) return '';
      if (n===3) return '지속 선택';
      const idx=evolution.stages.findIndex(s=>s.rank===n);
      return idx<0 ? '' : '진화 '+['I','II','III'][idx]+' 조건 · 누적 '+evolution.stages[idx].events+'회';
    };
    const gain=next && (useful(next.rank) || !!unlock(next.rank));
    const future=!gain && forge.find(r=>r.rank>rank+1 && (useful(r.rank)||unlock(r.rank)));
    return {next,gain,unlock:next ? unlock(next.rank) : '',future};
  }
  function profile(g:Growth,id:string,level:number) {
    const i=byId.get(id)!, t=tier(g,id,level);
    const sustain=i.family==='relic' && t>=3 && effective(g.slotRank[i.slot],level)>=3 && g.style[id]==='sustain';
    return {q:i.family==='relic' && (sustain || t<3) ? 1 : passive.addQ,duration:passive.duration*(sustain?2:1)};
  }
  function activate(g:Growth,level:number,active:Counts,type:string) {
    const slot=byId.get(type)?.slot ?? type, id=g.equipped[slot];
    if (!effects.has(type) || !id || g.cooldown[slot] || tier(g,id,level)<(relics.includes(id)?2:3) ||
        (byId.get(id)?.family==='relic'?id:slot)!==type) return '';
    g.cooldown[slot]=passive.cooldown;
    active[slot]=profile(g,id,level).duration;
    return effects.get(type)!.name;
  }
  function stage(g:Growth,id:string,level:number) {
    const i=byId.get(id);
    if (i?.family!=='relic' || tier(g,id,level)<3) return 0;
    const rank=effective(g.slotRank[i.slot],level);
    return evolution.stages.filter(s=>s.rank<=rank && g.evoCount[id]>=s.events).length;
  }
  // 캐릭터별 저장에는 진도·공통 대기만 남긴다. 예약과 대상은 전투 세션 안에서만 유효하다.
  function combat(active:Counts,enabled:boolean) {
    const seen=new WeakMap<object,Set<string>>();
    let pending:{kind:string;value:number;source:object;left:number}|null=null;
    let slowed:{target:object;left:number}|null=null;
    function clear() {
      pending=slowed=null;
      for (const key in active) delete active[key];
    }
    function tick(dt:number) {
      if (pending && (pending.left-=dt)<=1e-9) pending=null;
      if (slowed && (slowed.left-=dt)<=1e-9) slowed=null;
    }
    function trigger(g:Growth,kit:Growth,level:number,id:string,source:object,restore:(n:number)=>void) {
      if (!source || typeof source!=='object' || !relics.includes(id)) return '';
      const used=seen.get(source) || new Set<string>();
      if (used.has(id)) return '';
      used.add(id); seen.set(source,used);
      const name=activate(kit,level,active,id);
      if (!name || kit.activeRelic!==id || !ready(kit,id,level) || g.evoCooldown>0) return name;
      const before=stage({...kit,evoCount:g.evoCount},id,level);
      g.evoCooldown=evolution.sharedCooldownSec;
      g.evoCount[id]=Math.min(10,g.evoCount[id]+1);
      const effect=effects.get(id)!;
      if (!enabled || !before || !('A' in effect)) return name;
      const {kind,name:trait}=effect[kit.evoChoice[id]];
      const value=evolution.values[kind as keyof typeof evolution.values][before-1];
      if (kind==='mana') restore(value);
      else pending={kind,value,source,left:evolution.effectWindowSec};
      return trait;
    }
    function hit(source:object,target:object,boss:boolean) {
      if (!pending || source===pending.source || pending.kind==='guard') return 0;
      const {kind,value}=pending;
      pending=null;
      if (kind==='hit') return value;
      if (boss) active.stagger=value;
      else slowed={target,left:value};
      return 0;
    }
    function absorb(damage:number) {
      if (pending?.kind!=='guard' || damage<=0) return damage;
      const used=Math.min(damage,pending.value);
      if ((pending.value-=used)<=0) pending=null;
      return damage-used;
    }
    return {trigger,hit,absorb,tick,clear,slow:(target:object)=>slowed?.target===target ? 1-evolution.slowPercent/100 : 1};
  }
  function progress(g:Growth,type:string,n:number) {
    if (g.awake!==type || !int(n) || !n) return false;
    const goal=goals[type];
    if (!goal || g.learned.includes(goal.second)) return false;
    g.awakeProgress[type]=Math.min(goal.target,(g.awakeProgress[type]||0)+n);
    if (g.awakeProgress[type]===goal.target) g.learned.push(goal.second);
    return true;
  }
  function grant(g:Growth,id:string,t:number) {
    const item=byId.get(id)!, grade=grades[t], old=gradeOf(g.grade[id]);
    if (old>=t) {
      return item.name+' 중복 · +'+credit(g,grade.duplicate)+' 골드';
    }
    g.grade[id]=grade.id;
    if (old<0) {g.gear[id]=0;g.option[id]='A';defaults(g,id);}
    return grade.name+' · '+item.name+(old<0?' 획득':' 등급 상승')+' · 부위 +'+g.slotRank[item.slot];
  }
  function credit(g:Growth,amount:number) {
    const old=g.gold;
    g.gold=Math.min(Number.MAX_SAFE_INTEGER,old+amount);
    return g.gold-old;
  }
  // 처치 골드는 장비 추첨과 독립이다. 선택권이 나오는 회차에도 지급한다.
  function loot(g:Growth,kind:string,zone:string,random:()=>number=Math.random) {
    if (!forestMatch(kind,zone) || !ordinary.zones.some(z=>z.id===zone)) return null;
    const b=bosses.get(kind);
    const pick=(ids:string[])=>ids[Math.floor(random()*ids.length)];
    if (b) {
      const win=(g.bossWins[kind]||0)+1;
      if (!int(win)) return null;
      credit(g,b.gold);
      g.stones=Math.min(Number.MAX_SAFE_INTEGER,g.stones+economy.stonesPerBoss);
      g.bossWins[kind]=win;
      if (g.promotion==='locked' && eligible(g)) g.promotion='pending';
      if ((win-1)%boss.guarantee===0) {
        g.pending.push({boss:kind,win});
        return b.name+' · 장비창에서 '+(win===1?'희귀':'전설')+' 선택';
      }
      const t=roll(b.gradeBP,random);
      const group=Object.keys(boss.groupBP)[roll(Object.values(boss.groupBP),random)];
      return grant(g,pick(group==='relic'?b.items:group==='magic'?magic:standard),t);
    }
    const m=ordinary.monsters.find(m=>m.id===kind), z=ordinary.zones.find(z=>z.id===zone);
    if (!m || !z) return null;
    credit(g,m.gold);
    if (++g.killRemainder===economy.normalKillsPerStone) {
      g.killRemainder=0;
      g.stones=Math.min(Number.MAX_SAFE_INTEGER,g.stones+1);
    }
    let t=roll(z.gradeBP,random);
    if (t<0 && ++g.dry<ordinary.guarantee) return '';
    g.dry=0;
    return grant(g,pick(m.items),Math.max(0,t));
  }
  function pay(g:Growth,price:number) {
    if (!int(price) || price===0 || !int(g.gold) || g.gold<price) return false;
    g.gold-=price;
    return true;
  }
  // 수령 순서에 따라 후보가 바뀐다. 화면과 결제 시점 모두 같은 함수를 사용한다.
  function choices(g:Growth,r:{boss:string;win:number}) {
    const none={ids:[] as string[],cash:0};
    if (r.boss==='promotion' && r.win===0) {
      if (g.promotion!=='pending' || !eligible(g)) return none;
      return {ids:relics.filter(id=>g.grade[id]==='rare'),
        cash:relics.every(id=>gradeOf(g.grade[id])>=3) ? economy.heroFallbackGold : 0};
    }
    const b=bosses.get(r.boss);
    if (!b || !(g.bossWins[r.boss]>=r.win) || !g.pending.some(p=>p.boss===r.boss && p.win===r.win)) return none;
    if (r.win!==1) return {ids:[...b.items,...magic,...standard],cash:0};
    const missing=(id:string)=>!g.grade[id];
    let ids=b.items.filter(missing);
    if (!ids.length) ids=[...new Set(boss.monsters.filter(m=>g.bossWins[m.id]).flatMap(m=>m.items.filter(missing)))];
    return {ids,cash:ids.length ? 0 : economy.firstFallbackGold};
  }
  function trade(g:Growth,level:number,action:string,a:any) {
    if (action==='claim' && a) {
      const {ids,cash}=choices(g,a);
      const hero=a.boss==='promotion';
      if (cash && a.id==='gold') {
        if (!int(g.gold+cash)) return '골드 보유 한도를 확인하세요';
        g.gold+=cash;
      } else {
        if (!ids.includes(a.id)) return '이 보상에서 선택할 수 없는 장비예요';
        grant(g,a.id,gradeOf(hero ? 'hero' : a.win===1 ? boss.first : boss.choice));
      }
      if (hero) g.promotion='claimed';
      else g.pending.splice(g.pending.findIndex(r=>r.boss===a.boss && r.win===a.win),1);
      return '';
    }
    const item=byId.get(a?.id);
    if (!item) return '장비를 선택하세요';
    const {id,slot,family}=item;
    const changed='보유 장비가 바뀌었어요. 다시 확인하세요';
    if (action==='buy') {
      const t=gradeOf(a.grade), from=gradeOf(g.grade[id]);
      if (family==='relic' || t<=from || t<minGrade(item) || t>=economy.standardPrice.length ||
          level<Math.max(economy.shopLevel,grades[t].level) || (family==='magic' && g.circle<economy.magicCircle))
        return '이 등급은 지금 구매할 수 없어요';
      const price=family==='magic'?economy.magicPrice:economy.standardPrice[t]-(economy.standardPrice[from]||0);
      if (a.from!==g.grade[id]) return changed;
      if (!pay(g,price)) return '골드가 부족해요';
      grant(g,id,t);
      return '';
    }
    const t=tier(g,id,level);
    if (t<0) return '보유 여부와 착용 레벨을 확인하세요';
    switch (action) {
      case 'forge': {
        if (g.slotRank[slot]!==a.rank) return changed;
        const {next:f,gain}=preview(g,item,level);
        if (!f || f.level>level) return '강화 단계를 확인하세요';
        if (!gain && a.override!==true) return '상한에 도달했어요. 배분이나 다른 장비를 확인하세요';
        if (!int(g.stones) || g.stones<f.stones) return '단련석이 부족해요';
        if (!pay(g,f.gold)) return '골드가 부족해요';
        g.stones-=f.stones;
        g.slotRank[slot]=f.rank;
        break;
      }
      case 'style':
        if (family!=='relic' || t<3 || effective(g.slotRank[slot],level)<3 || !['focus','sustain'].includes(a.option))
          return '영웅 +3부터 선택할 수 있어요';
        g.style[id]=a.option;
        break;
      case 'millMain':
        if (id!=='mill-book' || g.circle<7 || !['reaction','weather'].includes(a.option)) return '7서클부터 선택할 수 있어요';
        g.millMain=a.option;
        break;
      case 'evolve':
        if (!ready(g,id,level) || !['A','B','off'].includes(a.option)) return '착용한 영웅 유물 +10부터 지정할 수 있어요';
        if (a.option==='off') {
          if (g.activeRelic!==id) return '활성 유물을 확인하세요';
          g.activeRelic=null;
        } else {
          g.activeRelic=id;
          g.evoChoice[id]=a.option;
        }
        break;
      case 'allocation':
        if (t<2 || effective(g.slotRank[slot],level)<5 || !['main','option'].includes(a.option))
          return '희귀 이상 부위 +5부터 배분할 수 있어요';
        g.allocation[id]=a.option;
        break;
      case 'option':
        if (t<2 || !['A','B'].includes(a.option)) return '희귀부터 옵션을 선택할 수 있어요';
        g.option[id]=a.option;
        break;
      case 'equip':
        if (g.activeRelic===g.equipped[slot]) g.activeRelic=null;
        if (g.awake===g.equipped[slot]) g.awake=null;
        if (g.equipped[slot]===id) delete g.equipped[slot];
        else g.equipped[slot]=id;
        break;
      case 'awake':
        if (family!=='magic' || g.equipped[slot]!==id || g.circle<economy.magicCircle)
          return '4서클부터 착용한 깃든 장비를 각성할 수 있어요';
        g.awake=g.awake===id?null:id;
        if (g.awake && !g.learned.includes(goals[id].first)) g.learned.push(goals[id].first);
        break;
      default: return '알 수 없는 장비 동작이에요';
    }
    return '';
  }
  // 체험에서는 상점에서 살 품목을 남겨 두고 선택권을 한 장씩 준다. 실제 저장에는 들어가지 않는다.
  function sample(g:Growth) {
    g.gold=economy.previewGold;
    g.stones=396;
    for (const i of items) {
      if (['bolt-staff','stone-robe','scribe-gloves','ash-boots','ledger','brace-charm'].includes(i.id)) continue;
      grant(g,i.id,i.family==='standard'?2:4);
      if (g.circle===9 && i.family==='magic') {
        const goal=goals[i.id];
        g.learned.push(goal.first,goal.second);
        g.awakeProgress[i.id]=goal.target;
      }
    }
    g.promotion='pending';
    for (const b of boss.monsters) {
      g.bossWins[b.id]=boss.guarantee+1;
      g.pending.push({boss:b.id,win:g.bossWins[b.id]});
    }
  }
  return {data,goals,empty,choices,fields,upgrade,effective,parts,totals,preview,ready,profile,stage,combat,migrate,valid,tier,bonus,activate,progress,trade,loot,sample,forestMatch};
}
export default {create};
