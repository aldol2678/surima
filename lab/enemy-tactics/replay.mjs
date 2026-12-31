// Re-run every archived row at two virtual display rates; inspect whether
// dangerous hop landings were hot at lock time or changed after the warning.
import fs from 'node:fs';
import { rules } from './runtime.mjs';
import { play, tape, styles } from './experiment.mjs';
import { build, xyz } from './game.mjs';
const file=name=>new URL('evidence/'+name,import.meta.url);
const rows=fs.readFileSync(file('matrix.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
const report={build,rows:rows.length,hz:[30,60,120],matches:0,failed:[],hot:[]};
for(const row of rows) {
  const {index,seed,smart,style,hash}=row, inputs=tape(seed,index,styles.indexOf(style));
  let pad, airborne=false;
  const reruns=[30,120].map(hz=>play(rules,{index,seed,smart},inputs,hz,g=>{
    if(hz!==30) return;
    const f=g.foes[1];
    if(g.events.some(e=>e.type==='windup' && e.id===f.id)) {
      const p={x:f.ax,z:f.az};
      pad={warn:g.tick,aim:xyz(p),atLock:g.map.surface(p)||'dry'};
    }
    if(f.act==='leap') airborne=true;
    else if(airborne) {
      if(f.act==='rest' && g.map.surface(f)==='fire') {
        report.hot.push({index,style,seed,smart,...pad,land:g.tick,actual:xyz(f)});
      }
      airborne=false;
    }
  }).hash);
  if(reruns.every(h=>h===hash)) report.matches++;
  else report.failed.push({index,seed,smart,style,hash,reruns});
}
fs.writeFileSync(file('replay.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.matches,'/',rows.length,'hot',report.hot.length);
if(report.failed.length || report.matches!==360) process.exitCode=1;
