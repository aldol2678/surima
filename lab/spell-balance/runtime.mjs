import F from '../../src/field-rules.ts'
import I from '../../invasion-rules.js'
import CR from '../../workshop-rules.js'
import Weather from '../../src/weather-rules.ts'
import {data,rules} from './profiles.mjs'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// GrowthMagic expects browser globals. One isolated case at a time in the CLI process.
// Reuse the game's vendored Three.js for the item draw calls, without DOM or WebGL.
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8')
const lib=html.match(/<script src="data:application\/javascript;base64,([^"]+)"/)[1]
const context={}
runInNewContext(Buffer.from(lib,'base64').toString(),context)
Object.assign(globalThis,{CR,InvasionRules:I,THREE:context.THREE,ffMode:'glacier',rule:{field:true}})
export const magic=(await import('../../src/growth-magic.ts')).default
export const hooks=magic.hooks
const noop=()=>{}
export function setup(g,seed,count,boss,hp,spread,terrain) {
  const rng=F.rng(seed)
  const a=rules.stats(g)
  const pos={x:0,y:0,z:123}
  const air=Weather.createWeather({zone:'meadow',random:rng})
  air.hold(terrain==='gale'?'gale':'clear')
  const field=F.createField(), run=I.createRun(seed,{range:true})
  field.io.bonuses=()=>a
  field.io.air=()=>air
  field.packs.length=0
  field.fill(run)
  const types=Array.from({length:count},(_,i)=>boss?'giant':i===3||i===4?'spore':'horn')
  const targets=field.previewPack(run,types,0,132)
  targets.forEach((f,i)=>{
    const x=([0,-2,2,-3.6,3.6,0,2,-2,4,-4][i])*(spread?3:1)
    const z=132+(i<3?0:i<5?2:i<8?-2:4)*(spread?3:1)
    Object.assign(f,{x,z,hx:x,hz:z,y:0,hp,max:hp,previewPost:true})
  })
  field.step(0,run,pos)
  Object.assign(field,{hp:57,calm:0,inVillage:false})
  const available=rules.available(g)
  const Growth={data,state:()=>g,stats:()=>a,available:()=>available,
    known:s=>available.includes(s),sandbox:()=>false,eq:rules.eq,
    required:rules.required,castCircle:rules.castCircle,proc:noop,
    event:key=>{if(key==='castClass') g.usedClass=true}}
  const FieldView={field,air,atHome:()=>false,fighting:()=>true,cast:noop,
    rain:{pillars:[]},low:()=>0,set:{group:new THREE.Group()},watch:(_,go)=>go(),
    weak:()=>1, tell:noop, wildState:()=>({rest:0}),spot:()=>targets[0]}
  Object.assign(globalThis,{Growth,FieldView,run,player:{pos,yaw:Math.PI},// Same property resolver as frost-flame.ts. Its view imports require the GLSL bundler.
    FrostFlame:{reset:noop,radius:{},property:s=>CR.mixOf(s.elements)??s.elements[0]}})
  // Quick mode only changes bootstrap storage. Use the normal timers, including fieldRest.
  magic.reset()
  magic.tick(181)
  const plans=g.bookSlots.filter(Boolean).map((_,i)=>hooks.compile(i))
  return {a,pos,air,run,field,targets,plans,rng,view:FieldView}
}
