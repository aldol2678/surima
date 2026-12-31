import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import Rules from '../../src/growth-rules.ts'
import F from '../../src/field-rules.ts'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)))
export const data = read('../../src/growth.json')
export const equipment = read('../../src/equipment.json')
export const rules = Rules.create(data, equipment, F.forestEnabled)
export const revision = 'eb9a249440356c4f880b0a59553211d069336623'
export const spells = Object.fromEntries(data.spells.map(s => [s.id, s]))
export const sid = n => 's'+String(n).padStart(3,'0')
export const circles = Array.from({length:9},(_,i)=>i+1)
const gearFor = s => data.gear.find(x=>x.element===s.elements[0])?.id
const cache = new Map()

// Synthetic XP, gold and completed item goals. Never load or save a player.
export function profile(ids, circle=9, gear='', reaction=0, path='') {
  assert.ok(ids.length>=1 && ids.length<=4 && new Set(ids).size===ids.length)
  const list = ids.map(id=>spells[id])
  const forced = data.branches.find(b=>b.id===path)
  if(path) assert.ok(forced || path==='origin','직업 경로 '+path)
  const job = forced?.class || path || list.find(s=>s.class)?.class || (circle>=6 ? 'origin' : null)
  const branch = forced?.id || list.find(s=>s.branch)?.branch || (job==='flame-mage'?'detonation':data.branches.find(b=>b.class===job)?.id)
  const item = list.find(s=>s.access==='item')
  if(item) {
    if(gear && gear!==gearFor(item)) throw Error('각성 해제')
    gear = gearFor(item)
  }
  const key = [job,branch,circle,gear,reaction].join('/')
  if(!cache.has(key)) {
    const g = rules.fresh()
    g.xp10 = data.levels[data.circles[circle-1].minLevel-1]*10
    const act = (type,arg) => assert.equal(rules.apply(g,type,arg),'')
    while(g.circle<circle) {
      act('promote',g.circle===5 ? branch || job : undefined)
      if(g.circle===3 && job && job!=='origin') act('job',job)
    }
    for(const s of data.spells) {
      if(s.access==='mentor' && rules.allowed(g,s)) act('learn',s.id)
    }
    for(let i=0;i<reaction;i++) act('stat',{key:'reaction',delta:1})
    if(gear) {
      g.gold=1000
      const trade = action => assert.equal(rules.eq.trade(g,rules.level(g).level,action,{id:gear,grade:'rare'}),'')
      trade('buy')
      trade('equip')
      if(data.gear.some(x=>x.id===gear)) {
        trade('awake')
        rules.eq.progress(g,gear,rules.eq.goals[gear].target)
      }
      rules.refresh(g)
    }
    assert.ok(rules.clean(g),key)
    cache.set(key,g)
  }
  const g = structuredClone(cache.get(key))
  for(const [slot,id] of ids.entries()) {
    const err = rules.apply(g,'slot',{slot,id})
    if(err) throw Error(id+' '+err)
  }
  assert.ok(rules.clean(g) && ids.every((id,i)=>g.bookSlots[i]===id && rules.allowed(g,spells[id])))
  if(path) {
    assert.equal(g.branch || g.job,path)
    assert.ok(ids.every(id=>rules.available(g).includes(spells[id])))
  }
  return g
}

export function first(s) {
  for(const circle of circles.slice(s.circle-1)) {
    if(circle===1 && !rules.available(rules.fresh()).includes(s)) continue
    return profile([s.id],circle).circle
  }
  throw Error(s.id)
}
export const special = ['s006','s008','s009','s020','s030','s036']
export function role(s) {
  const n=Number(s.id.slice(1))
  if([75,105,113,114,134,145,156].includes(n)) return '회복'
  if(n===36) return '모드 전환'
  if(s.access==='weather'||[29,30,127,188].includes(n)) return '환경'
  if([65,167,183].includes(n)) return '이동'
  if([60,64,67,168].includes(n)) return '방어'
  if(s.damage) return '공격'
  if([181,186,176,178,172].includes(n)) return '표식·연계'
  return '제어'
}
