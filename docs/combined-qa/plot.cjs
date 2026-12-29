// Render the timed samples in acquisition order. No external fonts, JS or data.
'use strict';
const fs=require('node:fs');
const report=require('./evidence/paired.json');
const font='Noto Sans CJK KR, Malgun Gothic, sans-serif';
const colors=['#4d6583','#bd5820','#007763'];
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="742" viewBox="0 0 1120 742" font-family="${font}">
<title>M4·M5 동시 활성화 시 전체 프레임 시간</title>
<desc>각 조건을 60회 측정한 원자료. 왼쪽은 재시작, 오른쪽은 연속 플레이. 위는 PC, 아래는 터치 모의 환경. 기기마다 세로축 범위가 다름.</desc>
<rect width="1120" height="742" rx="14" fill="#fff"/>`];
function text(x,y,label,size=14,fill='#192e42',weight=400,anchor='start'){
 parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${label}</text>`);
}
function line(x,y,u,v,color,width=1){
 parts.push(`<path d="M${x} ${y} L${u} ${v}" stroke="${color}" stroke-width="${width}"/>`);
}
text(34,40,'프레임 시간 추이',24,'#162a40',700);
text(34,67,'예열 제외 · 조건별 60회 · 낮을수록 빠름',15,'#54677b');
const names=['#79','최적화 전','최적화 후'];
names.forEach((s,i)=>{
 const x=694+i*130;
 line(x,41,x+21,41,colors[i],3);text(x+29,46,s,15,colors[i],600);
});
for(const [index,device] of ['pc','touch'].entries()){
 const d=report.devices[device],scenes=['restart','continuous'];
 const top=Math.max(...scenes.flatMap(mode=>Object.values(d[mode].summary).map(v=>v.frame.max)));
 const step=Math.ceil(top/400)*100,high=4*step;
 for(const [col,mode] of scenes.entries()){
  const m=d[mode],left=83+col*546,y=162+index*307,w=451,h=174;
  const xAt=i=>left+w*i/(report.repeats-1);
  const yAt=t=>y+h*(1-t/high);
  text(left-49,y-52,(index?'모바일 터치':'PC')+' · '+(col?'연속 플레이':'재시작'),18,'#142c44',700);
  text(left-49,y-23,'p95',14,'#53657c',500);
  for(let j=0;j<=4;j++){
    const ty=yAt(j*step);
    text(left-9,ty+4,String(j*step),12,'#52677c',400,'end');
    line(left,ty,left+w,ty,'#dce4ec');
  }
  for(const n of [1,10,20,30,40,50,60]){
    const tx=xAt(n-1);
    text(tx,y+h+20,n,12,'#52677c',400,'middle');
  }
  for(const [i,key] of ['base','before','after'].entries()){
    const values=m.raw[key].map(s=>s.frameMs),color=colors[i];
    text(left+9+i*151,y-23,names[i]+'  '+m.summary[key].frame.p95.toFixed(1),14,color,600);
    const points=values.map((t,j)=>[xAt(j).toFixed(1),yAt(t).toFixed(1)]);
    parts.push(`<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-opacity="0.79" stroke-width="1.5"/>`);
    for(const [x,cy] of points)parts.push(`<circle cx="${x}" cy="${cy}" r="1.8" fill="${color}"/>`);
  }
 }
}
text(34,717,'가로축은 회차, 세로축은 밀리초(ms)입니다. PC와 터치의 세로축 범위가 다릅니다.',14,'#52677c');
text(1086,717,'Chromium · SwiftShader',14,'#52677c',500,'end');
parts.push('</svg>');
fs.writeFileSync(__dirname+'/frames.svg',parts.join('\n')+'\n');
