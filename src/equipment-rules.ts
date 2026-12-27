/* 장비 소유·거래·전투 규칙. 호출자가 재료와 캐릭터를 한 번에 저장한다. */
import type { Growth } from './growth-rules.ts';
type Table = typeof import('./equipment.json');
type Model = Table['items'][number];
type Counts = Record<string, number>;
type Attributes = (typeof import('./growth.json'))['attributes'];
export type Inventory = {
  grade: Record<string, string>; option: Record<string,'A'|'B'>;
  dry: number; bossWins: Counts; pending: {boss:string;win:number}[];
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
function empty(): Inventory {
  return {grade:{},option:{},dry:0,bossWins:{},pending:[],cooldown:{},awakeProgress:{}};
}
const record = (o:any) => !!o && typeof o === 'object' && !Array.isArray(o);
const int = (n:number,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n>=0 && n<=max;
// 0..9999 중 누적 확률 구간을 찾는다. 나머지 구간은 미획득.
function roll(weights:number[], random:()=>number) {
  let r = Math.floor(random()*10000);
  return weights.findIndex(w => (r -= w) < 0);
}

function create(data:Table, attrs:Attributes) {
  const {items,grades,forge,ordinary,boss,economy,passive}=data;
  const byId = new Map(items.map(i=>[i.id,i]));
  const steps = new Map(attrs.map(a=>[a.key,a.step]));
  const standard = items.filter(i=>i.family==='standard').map(i=>i.id);
  const magic = items.filter(i=>i.family==='magic').map(i=>i.id);
  const effects = new Map(Object.entries(passive.effects));
  const bosses = new Map(boss.monsters.map(b=>[b.id,b]));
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
  function valid(g:Growth, level:number) {
    if (![g.grade,g.option,g.bossWins,g.cooldown,g.awakeProgress].every(record) ||
        !int(g.dry,ordinary.guarantee-1) || !Array.isArray(g.pending)) return false;
    const ids=Object.keys(g.gear);
    if (ids.length!==Object.keys(g.grade).length || ids.length!==Object.keys(g.option).length) return false;
    for (const id of ids) {
      const i=byId.get(id), t=gradeOf(g.grade[id]);
      if (!i || !int(g.gear[id],forge.length) || t<minGrade(i) ||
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
    return true;
  }

  // 장비 수치와 발동 효과는 같은 16Q 한도 안에서 계산한다.
  function bonus(g:Growth,level:number,active:Counts={}) {
    const q:Counts={};
    const add=(key:string,n:number)=>{q[key]=Math.min(data.gearCapQ,(q[key]||0)+n);};
    for (const [slot,id] of Object.entries(g.equipped)) {
      const t=tier(g,id,level), i=byId.get(id);
      if (t<0 || !i) continue;
      const rank=forge.filter(f=>f.to<=g.gear[id] && level>=f.level).reduce((n,f)=>n+f.addMainQ,0);
      add(i.main,grades[t].mainQ+rank);
      add(i.options[t>=2 && g.option[id]==='B' ? 1 : 0],grades[t].optionQ);
      if (t>=3 && active[slot]>0) add(effects.get(i.family==='relic'?id:slot)!.stat,passive.addQ);
    }
    for (const key in q) q[key]=q[key]*steps.get(key)!/4;
    return q;
  }
  function activate(g:Growth,level:number,active:Counts,type:string) {
    const slot=byId.get(type)?.slot ?? type, id=g.equipped[slot];
    if (!effects.has(type) || !id || g.cooldown[slot] || tier(g,id,level)<3 ||
        (byId.get(id)?.family==='relic'?id:slot)!==type) return '';
    g.cooldown[slot]=passive.cooldown;
    active[slot]=passive.duration;
    return effects.get(type)!.name;
  }
  function progress(g:Growth,type:string,n:number) {
    if (g.awake!==type || !int(n) || !n) return false;
    const goal=goals[type];
    if (!goal || g.learned.includes(goal.second)) return false;
    g.awakeProgress[type]=Math.min(goal.target,(g.awakeProgress[type]||0)+n);
    if (g.awakeProgress[type]===goal.target) g.learned.push(goal.second);
    return true;
  }
  function grant(g:Growth,mats:Counts,id:string,t:number) {
    const item=byId.get(id)!, grade=grades[t], old=gradeOf(g.grade[id]);
    if (old>=t) {
      mats.stone=(mats.stone||0)+grade.duplicate;
      return item.name+' 중복 · 석재 +'+grade.duplicate;
    }
    g.grade[id]=grade.id;
    if (old<0) {g.gear[id]=0;g.option[id]='A';}
    return grade.name+' · '+item.name+(old<0?' 획득':' 등급 상승 · +'+g.gear[id]+' 유지');
  }
  function loot(g:Growth,mats:Counts,kind:string,zone:string,random:()=>number=Math.random) {
    const b=bosses.get(kind);
    const pick=(ids:string[])=>ids[Math.floor(random()*ids.length)];
    if (b) {
      const win=(g.bossWins[kind]||0)+1;
      g.bossWins[kind]=win;
      if ((win-1)%boss.guarantee===0) {
        g.pending.push({boss:kind,win});
        return b.name+' · 마탑 장비에서 '+(win===1?'희귀':'전설')+' 선택';
      }
      const t=roll(b.gradeBP,random);
      const group=Object.keys(boss.groupBP)[roll(Object.values(boss.groupBP),random)];
      return grant(g,mats,pick(group==='relic'?b.items:group==='magic'?magic:standard),t);
    }
    const m=ordinary.monsters.find(m=>m.id===kind), z=ordinary.zones.find(z=>z.id===zone);
    if (!m || !z) return null;
    let t=roll(z.gradeBP,random);
    if (t<0 && ++g.dry<ordinary.guarantee) return '';
    g.dry=0;
    return grant(g,mats,pick(m.items),Math.max(0,t));
  }
  function pay(mats:Counts, selection:Counts, price:number) {
    if (!record(selection) || !int(price) || !price) return false;
    let sum=0;
    for (const [k,n] of Object.entries(selection)) {
      if (!economy.materials.includes(k) || !int(n,mats[k]||0)) return false;
      sum+=n;
    }
    if (sum!==price) return false;
    for (const [k,n] of Object.entries(selection)) if (n) mats[k]-=n;
    return true;
  }
  function trade(g:Growth,mats:Counts,level:number,action:string,a:any) {
    const item=byId.get(a?.id);
    if (!item) return '장비를 선택하세요';
    const {id,slot,family}=item;
    if (action==='claim') {
      const index=g.pending.findIndex(r=>r.boss===a.boss && r.win===a.win), b=bosses.get(a.boss);
      if (!b || index<0 || ((a.win===1 || family==='relic') && !b.items.includes(id)))
        return '이 보상에서 선택할 수 없는 장비예요';
      g.pending.splice(index,1);
      grant(g,mats,id,gradeOf(a.win===1 ? boss.first : boss.choice));
      return '';
    }
    const changed='보유 장비나 재료가 바뀌었어요. 다시 확인하세요';
    if (action==='buy') {
      const t=gradeOf(a.grade), from=gradeOf(g.grade[id]);
      if (family==='relic' || t<=from || t<minGrade(item) || t>=economy.standardPrice.length ||
          level<Math.max(economy.shopLevel,grades[t].level) || (family==='magic' && g.circle<economy.magicCircle))
        return '이 등급은 지금 구매할 수 없어요';
      const price=family==='magic'?economy.magicPrice:economy.standardPrice[t]-(economy.standardPrice[from]||0);
      if (a.from!==g.grade[id] || !pay(mats,a.pay,price)) return changed;
      grant(g,mats,id,t);
      return '';
    }
    const t=tier(g,id,level);
    if (t<0) return '보유 여부와 착용 레벨을 확인하세요';
    switch (action) {
      case 'forge': {
        const f=forge[g.gear[id]];
        if (!f || f.level>level) return '강화 단계를 확인하세요';
        if (g.gear[id]!==a.rank || !pay(mats,a.pay,f.materials)) return changed;
        g.gear[id]=f.to;
        break;
      }
      case 'option':
        if (t<2 || !['A','B'].includes(a.option)) return '희귀부터 옵션을 선택할 수 있어요';
        g.option[id]=a.option;
        break;
      case 'equip':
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
    for (const i of items) {
      if (['bolt-staff','stone-robe','scribe-gloves','ash-boots','ledger','brace-charm'].includes(i.id)) continue;
      grant(g,{},i.id,i.family==='standard'?2:4);
      if (g.circle===9 && i.family==='magic') {
        const goal=goals[i.id];
        g.learned.push(goal.first,goal.second);
        g.awakeProgress[i.id]=goal.target;
      }
    }
    for (const b of boss.monsters) {
      g.bossWins[b.id]=boss.guarantee+1;
      g.pending.push({boss:b.id,win:g.bossWins[b.id]});
    }
  }
  return {data,goals,empty,migrate,valid,tier,bonus,activate,progress,trade,loot,sample};
}
export default {create};
