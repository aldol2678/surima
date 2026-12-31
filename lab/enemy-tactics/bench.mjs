import fs from 'node:fs';
import os from 'node:os';
import { rules } from './runtime.mjs';
import { roster } from './arena.mjs';
import { game, build } from './game.mjs';
import { measure, tape, aggregate, play } from './experiment.mjs';

const [mode='matrix',...args]=process.argv.slice(2);
const save=(file,data)=>fs.writeFileSync(new URL('evidence/'+file,import.meta.url),data+'\n');
const json=(file,data)=>save(file,JSON.stringify(data,null,2));
const lines=data=>data.map(row=>JSON.stringify(row)).join('\n');
fs.mkdirSync(new URL('evidence/',import.meta.url),{recursive:true});
if(mode==='trace') {
  const [index,style,seed,smart]=args.map(Number);
  const options={index,style,seed,smart:!!smart};
  console.log(JSON.stringify({build,...options}));
  const g=play(rules,{...options,trace:row=>console.log(JSON.stringify(row))},tape(seed,index,style));
  console.log(JSON.stringify({hash:g.hash}));
} else if(mode==='matrix') {
  const rows=[], duels=[];
  for(let index=0;index<3;index++) for(let style=0;style<3;style++) {
    for(let seed=11;seed<=30;seed++) {
      const inputs=tape(seed,index,style);
      for(const smart of [false,true]) rows.push(measure(rules,{index,seed,smart,style},inputs));
    }
    console.log(index,style,rows.length);
  }
  for(const id of roster) for(const smart of [false,true]) for(let style=0;style<3;style++)
    duels.push(measure(rules,{index:0,seed:11,smart,style,ids:[id]},tape(11,0,style)));
  save('matrix.jsonl',lines(rows));save('duels.jsonl',lines(duels));
  json('summary.json',aggregate(rows));
} else if(mode==='load') {
  const perf={build,node:process.version,os:os.platform(),cpu:os.cpus()[0].model};
  for(const n of [1,5,10]) {
    const ids=Array.from({length:n},(_,i)=>roster[i%5]);
    const spawns=[[-2,72],[1,73],[-4,73],[4,71],[0,70],[-6,70],[6,70],[2,71],[-3,70],[8,72]];
    const times=[],counts=[],starts=[],fingerprints=[];
    let cancelled=0;
    const profile=(ms,count)=>{times.push(ms);counts.push(count);};
    for(let i=0;i<11;i++) {
      const g=game(rules,{ids,spawns,profile});
      starts.push([g.tick,g.run.foes.length,g.field.sense.minds.length,g.team.claims.size,
        g.team.signals.size,g.field.shots.length,g.map.ground.cells.size,g.team.cancelled]);
      for(const input of tape(11,0,1).slice(0,900)) {if(g.end) break;g.step(input);}
      fingerprints.push(g.hash);
      if(i===0) times.length=counts.length=0;
      else cancelled+=g.team.cancelled;
    }
    const stats=a=>{
      a.sort((x,y)=>x-y);
      return {p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)};
    };
    perf[n]={samples:times.length,ms:stats(times),candidates:stats(counts),cancelled,
      starts:[...new Set(starts.map(String))],runs:fingerprints.length,hashes:[...new Set(fingerprints)]};
  }
  json('load.json',perf);console.log(perf);
} else throw Error(mode);
