import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {revision,spells} from './profiles.mjs'

const read=f=>JSON.parse(readFileSync(f))
const best=b=>b.dash.controls.slice(1).toSorted((a,b)=>a.delta-b.delta)[0]
const names=ids=>ids.map(id=>spells[id].name).join(' → ')
const paid=r=>r.casts.filter(c=>c.ok).length

export function reportSynergy(root,save,csv) {
  const dir=join(root,'..','synergy')
  const data=read(join(dir,'summary.json'))
  const field=read(join(import.meta.dirname,'evidence','synergy-field.json'))
  const {sample,paths,coverage,meta}=data
  assert.equal(field.sha256,meta.sha256)
  assert.equal(meta.revision,revision)
  assert.equal(field.revision,revision)
  assert.equal(field.rows.length,paths.length)
  const leaders=sample.filter(b=>b.rank)
  const dropped=b=>{
    const {anchors}=coverage.find(c=>c.path===b.path)
    return b.dash.controls.slice(1).find(c=>!c.slots.some(id=>anchors.includes(id)))
  }
  const withoutAnchor=leaders.map(dropped).filter(Boolean)
  const stats={
    ...meta,
    eligibleSets:coverage.reduce((s,c)=>s+c.space,0),
    equipped:field.checks.reduce((s,c)=>s+c.size,0),
    modelSpells:new Set(sample.flatMap(b=>b.slots)).size,
    fieldSpells:new Set(field.checks.flatMap(c=>c.ids)).size,
    ranked:sample.filter(b=>b.test.gain!==null).length,
    incomplete:sample.filter(b=>b.test.casts<4).length,
    positiveDash:leaders.filter(b=>b.dash.gain>0).length,
    swapWins:leaders.filter(b=>best(b).delta<0).length,
    swapWinsComplete:leaders.filter(b=>best(b).matchedDelta<0).length,
    noAnchorControls:withoutAnchor.length,
    noAnchorWins:withoutAnchor.filter(c=>c.delta<0).length,
    fieldTrials:field.rows.reduce((s,r)=>s+3+r.singles.length,0),
    fieldPositive:field.rows.filter(r=>r.gain>0).length,
    fieldValid:field.rows.filter(r=>r.gain!==null).length,
    results:paths.map((p,i)=>{
      const pool=sample.filter(b=>b.path===p.path)
      const winners=pool.filter(b=>b.rank).sort((a,b)=>a.rank-b.rank)
      const obs=field.rows.find(r=>r.id===winners[0].id)
      return {...p,space:coverage[i].space,equipped:field.checks[i].size,
        sampled:pool.length,ranked:pool.filter(b=>b.test.gain!==null).length,
        top:winners.map(b=>b.id),fieldGain:obs.gain,
        swapWins:winners.filter(b=>best(b).delta<0).length}
    })
  }
  const flat=sample.map(b=>{
    const p=paths.find(p=>p.path===b.path)
    const c=b.rank?best(b):null
    const obs=field.rows.find(r=>r.id===b.id)
    return {id:b.id,job:p.jobName,path:p.name,slots:b.slots.join('/'),names:names(b.slots),
      gear:b.gear,stratum:b.stratum,rank:b.rank,casts:b.test.casts,mp:b.test.mp,controlSec:b.test.control,
      damage:b.test.damage,solo:b.test.solo,gain:b.test.gain,excluded:b.test.reason,
      reverse:b.test.reverse.damage,randomOrder:b.random.join('/'),random:b.test.random.damage,
      moveValid:b.move?.valid,moveGain:b.move?.gain,dashValid:b.dash?.valid,dashGain:b.dash?.gain,
      dashPositive:b.dash?.positive,dashDamage:b.dash?.damage,dashMP:b.dash?.mp,
      reverseDelta:b.dash?.controls[0].delta,bestSwap:c?.variant,changed:c&&names(c.slots),
      swapMP:c?.mp,originalMinusSwap:c?.delta,wins:c?.wins,ties:c?.ties,
      bothComplete:c?.matched,completeDelta:c?.matchedDelta,
      noAnchorSlot:b.rank&&dropped(b)?.variant,noAnchorDelta:b.rank&&dropped(b)?.delta,
      fieldCasts:obs&&paid(obs.primary),fieldDamage:obs?.primary.damage,fieldGain:obs?.gain,
      fieldReverseCasts:obs&&paid(obs.reverse),fieldReverse:obs?.reverse.damage,
      fieldSwapCasts:obs&&paid(obs.swap),fieldSwap:obs?.swap.damage}
  })
  save('synergy.json',stats)
  save('leaders.csv',csv(flat.filter(r=>r.rank).sort((a,b)=>a.path.localeCompare(b.path,'ko')||a.rank-b.rank)))
  writeFileSync(join(dir,'books.csv'),'\ufeff'+csv(flat))
  return {...data,field}
}
