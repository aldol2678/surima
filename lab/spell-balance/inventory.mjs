import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {data,revision,sid} from './profiles.mjs'

export function inventory(){
  const packet=readFileSync(new URL('./evidence/packet.csv',import.meta.url),'utf8').trim().split(/\r?\n/)
  const keys=packet.shift().split(',')
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
  const lines=data.spells.map(s=>keys.map(k=>quote(Array.isArray(s[k])?s[k].join('|'):s[k])).join(','))
  const diffs=[]
  for(let i=0;i<Math.max(packet.length,lines.length);i++)
    if(packet[i]!==lines[i] || data.spells[i]?.id!==sid(i+1))diffs.push({before:packet[i],after:lines[i]})
  if(diffs.length){console.error(diffs);throw Error('패킷과 성장표 차이를 검토하세요')}
  execFileSync('git',['diff','--exit-code',revision,'--','src','index.html','house.wasm','*.js',':!lab'],{stdio:'inherit'})
  return {size:lines.length,zero:data.spells.filter(s=>!s.damage).length}
}
