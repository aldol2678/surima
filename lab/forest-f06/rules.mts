/* F06 rules-only candidate. Not imported by the game or build; no persistent state. */
import B from '../../src/bestiary.ts';

export const REGION = 'forest';
export const PROVISIONAL_TRAIL = [[62,130],[82,130],[99,130],[105,130]] as const; // M0.5 experiment, not canonical world coordinates
export const SPECIES = [
  ...['025','026','049','028'].map(id => {
    const f = B.forestByKind['isle-'+id]; if (!f || f.region !== REGION) throw new Error('missing existing forest species: '+id);
    return { id, key:f.key, name:f.name, level:f.level!, circle:f.circle!, hp:f.hp, damage:f.damage, windup:f.windup, rest:f.rest,
      hostile:id!=='049', implemented:true, source:'existing practice rules' };
  }),
  { id:'027', key:'isle-027', name:'열매왕관박쥐', level:24, circle:3, hp:112, damage:14, windup:1.15, rest:1.85, hostile:true, implemented:false, source:'candidate; falling seed obstacles' }
] as const;
export const PACKS = [
  { id:'forest.h01.a', species:['025','026'] },
  { id:'forest.h01.b', species:['025','025'] },
  { id:'forest.h02.observe', species:['049'] },
  { id:'forest.h02.edge', species:['028','025'] },
  { id:'forest.h03.pending', species:['027','028'] }, // disabled until the new bat runtime is ready
] as const;
export function availablePack(id:string) {
  const p=PACKS.find(p=>p.id===id);
  return !!p && p.species.every(id=>SPECIES.some(s=>s.id===id && s.implemented));
}
export const BOSS = { id:'108', key:'isle-108', name:'나이테 기어가는 고목', hp:540, enrageAt:0.45, guardFactor:0.3, rootHP:45,
  telegraph:1.4, exposed:3.2, recover:1.8, maxHitPerPulse:18 } as const;
type Phase='guard'|'windup'|'exposed'|'recover'|'defeated';
export type Encounter={hp:number, roots:number[], phase:Phase, remaining:number, pulse:number, rewardPending:boolean, rewardClaimed:boolean};
export function fresh():Encounter{return {hp:BOSS.hp,roots:[BOSS.rootHP,BOSS.rootHP,BOSS.rootHP],phase:'guard',remaining:2.2,pulse:0,rewardPending:false,rewardClaimed:false}}
const finite=(x:number)=>Number.isFinite(x)&&x>0?x:0;
function finish(s:Encounter){s.hp=0;s.phase='defeated';s.remaining=0;s.rewardPending=!s.rewardClaimed;}
function expose(s:Encounter){s.phase='exposed';s.remaining=BOSS.exposed;}
export function rootHit(s:Encounter,slot:number,power:number) {
  if((s.phase!=='guard'&&s.phase!=='windup')||!Number.isInteger(slot)||slot<0||slot>=s.roots.length||!s.roots[slot]||!finite(power))return false;
  s.roots[slot]=Math.max(0,s.roots[slot]-finite(power)); // ordinary spell or terrain damage can reach this same root
  if(s.roots.filter(x=>x===0).length>=2)expose(s);
  return true;
}
export function hit(s:Encounter,power:number) {
  if(s.phase==='defeated')return 0;
  const damage=Math.min(s.hp,finite(power)*(s.phase==='exposed'?1:BOSS.guardFactor));
  s.hp-=damage;if(s.hp<=0)finish(s);return damage;
}
/* Returns the one telegraphed pulse to the caller. A safe lane always receives zero.
 * Do not run from wall clock; the caller supplies accepted simulation dt. */
export function advance(s:Encounter,dt:number,inDanger:boolean) {
  let damage=0,rest=finite(dt); if(s.phase==='defeated')return damage;
  for(let steps=0;rest>0 && steps<64;steps++) {
    const take=Math.min(rest,s.remaining); s.remaining-=take;rest-=take;
    if(s.remaining>1e-9)break;
    if(s.phase==='guard'){s.phase='windup';s.remaining=BOSS.telegraph;}
    else if(s.phase==='windup'){s.pulse++;damage+=inDanger?BOSS.maxHitPerPulse:0;expose(s);}
    else if(s.phase==='exposed'){s.phase='recover';s.remaining=BOSS.recover;}
    else{s.roots=s.roots.map(()=>BOSS.rootHP);s.phase='guard';s.remaining=s.hp<=BOSS.hp*BOSS.enrageAt?1.3:2.2;}
  }
  return damage;
}
/* A single stable first-clear receipt across encounters. Caller must persist this ledger
 * and existing materials together in one save transaction; this is still pure rules. */
export const RECEIPT = 'forest.108.first-clear' as const;
export type Receipts = Record<string,true>;
export function claim(s:Encounter, receipts:Receipts){
  if(s.phase!=='defeated'||!s.rewardPending||s.rewardClaimed)return null;
  s.rewardClaimed=true;s.rewardPending=false;
  if(receipts[RECEIPT])return null;
  receipts[RECEIPT]=true;return {wood:3,moss:1};
}
