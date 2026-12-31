

const tau=Math.PI*2, ink='#101e23';
const palettes=[['#325950','#1a3836','#425d46'],['#495451','#233638','#384342'],['#294957','#122f40','#28514f']];
export function painter(canvas) {
  const c=canvas.getContext('2d');
  const circle=(x,z,r,fill,edge,width=.06)=>{
    c.beginPath();c.arc(x,z,r,0,tau);
    if(fill) {c.fillStyle=fill;c.fill();}
    if(edge) {c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  };
  function line(x,z,u,v,col,w=.07) {
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.stroke();
  }
  function box(x,z,w,h,col) {c.fillStyle=col;c.fillRect(x,z,w,h);}
  function shape(vertices,fill,edge=ink,width=.065) {
    c.beginPath();vertices.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.closePath();
    c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=width;c.stroke();
  }
  function label(s,x,z,color,size=.39) {
    size=Math.max(size,9*26/canvas.clientWidth);
    c.font='700 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#091b20';c.lineWidth=.11;c.strokeText(s,x,z);
    c.fillStyle=color;c.fillText(s,x,z);
  }
  function arrow(p,a,d,color,w=.07) {
    c.save();c.translate(p.x,p.z);c.rotate(-a);
    line(0,0,0,d,color,w);
    for(const side of [-1,1]) line(side*.24,d-.42,0,d,color,w*1.4);
    c.restore();
  }
  function scenery(g,debug) {
    const {map,index,tick}=g;
    const [a,b,tint]=palettes[index], grad=c.createRadialGradient(0,76,2,0,76,15);
    grad.addColorStop(0,a);grad.addColorStop(1,b);box(-13,68,26,16,grad);
    for(let i=0;i<26;i++) for(let j=0;j<16;j++) {
      const x=i-13,z=68+j, f=Math.sin(i*377+j*379);
      box(x+.018,z+.018,.965,.965,f>0?'#e0ffdd07':'#000a1310');
      if(f>.64) {
        line(x+.3,z+.55,x+.62,z+.55,'#a7d6ac26',.045);
        line(x+.2,z+.68,x+.35,z+.68,'#c4eace30',.04);
      }
      if(f<-.63) circle(x+.58,z+.6,.083,tint,'#ffffff10',.03);
    }
    for(const t of g.field.trails) circle(t.x,t.z,t.r,t.type==='mud'?'#94704e55':'#67deda22');
    for(const p of map.grass) {
      circle(p.x,p.z,1.9,'#325932','#839d59',.045);
      for(let i=0;i<66;i++) {
        const r=Math.sqrt(i/66)*1.67,x=p.x+r*Math.cos(i*2.4),z=p.z+r*Math.sin(i*2.4);
        line(x-.08,z+.18,x+.08,z-.18,i%2?'#689357':'#93b76b',.1);
      }
      label('풀숲',p.x,p.z,'#e0eec7');
    }
    for(const w of map.walls) {
      const [l,t,h,b]=w, gate=map.spec.gates?.includes(w);
      box(l,t+.2,h-l,b-t,'#071c20a0');box(l,t,h-l,b-t,'#14272a');
      box(l+.04,t+.05,h-l-.08,b-t-.39,gate?'#934737':'#657578');
      box(l+.04,t+.05,h-l-.08,.08,gate?'#f69971':'#acbbb5');
      for(let x=l+.25;x<h-.26;x+=.6) line(x,b-.45,x+.27,t+.16,'#132c355a',.18);
      if(debug) label(gate?'폐쇄':'실험 벽',(l+h)/2,(b+t)/2-.1,'#d2dfdf',.34);
    }
    for(const p of map.debris) {
      c.save();c.translate(p.x,p.z);
      circle(0,0,1.1,'#b08d4338','#e3c67c',.035);
      for(const [x,z] of [[-.55,.18],[.46,.14],[0,-.25]]) {
        shape([[x-.48,z+.22],[x-.31,z-.29],[x+.15,z-.42],[x+.48,z],[x+.31,z+.27]],'#927857');
        line(x-.28,z-.27,x+.14,z-.4,'#ead4a0',.1);
      }
      if(debug) label('잔해',0,.55,'#f5dda6',.34);
      c.restore();
    }
    for(const p of map.ground.cells.values()) {
      const fire=p.kind==='fire',ice=p.kind==='ice',col=fire?'#ffae60':ice?'#b6f4ff':'#75c8ff';
      box(p.x-1,p.z-1,2,2,fire?'#c34a22bd':ice?'#489cadb8':'#3878a2ad');
      c.strokeStyle=col;c.lineWidth=.045;c.strokeRect(p.x-.97,p.z-.97,1.94,1.94);
      if(fire) {
        c.save();c.translate(p.x,p.z);
        shape([[-.5,.2],[-.38,-.35],[-.17,-.16],[.04,-.77+.12*Math.sin(tick*.2)],[.32,-.24],[.48,-.34],[.48,.23],[0,.55]],'#ff9145','#ffdd85');
        circle(.04,.17,.22,'#ffe5a5');c.restore();
      } else label(ice?'❄':'≈',p.x,p.z-.12,col,.9);
      if(debug) label(((p.until-tick)/60).toFixed(1),p.x,p.z+.67,col,.32);
    }
  }
  function sprite(f,k,t) {
    const col=f.flash>0?'#fff':k.coat,trim=k.trim;
    c.save();c.translate(f.x,f.z);circle(0,.15,k.radius+.08,'#07141680');
    c.translate(0,-f.y*.35);c.rotate(-f.face);c.scale(k.radius,k.radius);
    if(k.skill==='weave') {
      const s=Math.sin(t*.16)*.48;
      shape([[-.62,.15],[-.42,-.83],[s,-1.92],[.35,-.86],[.6,.22]],trim);
      for(const i of [-1,1]) for(const z of [-.56,.36]) line(i*.55,z,i*1.05,z-.26,trim,.22);
    }
    if(k.skill==='veil') for(const i of [-1,1]) {
      shape([[0,.6],[i*1.46,.95],[i*1.25,-.25],[i*.74,-.32],[i*.85,-.87],[0,-1.1]],trim);
      line(i*.52,.57,i*1.06,.44,col,.17);circle(i*.8,.16,.18,col);
    }
    if(k.skill==='hop') for(const i of [-1,1])
      shape([[i*.4,.53],[i*1.3,-.1],[i*.5,-.66],[i*.25,-1.25]],trim);
    if(k.skill==='cover') for(const i of [-1,1]) {
      line(i*.4,.33,i*1,.95,col,.38);circle(i*1,.93,.37,trim,ink,.1);
      line(i*.2,.68,i*.45,1.54,trim,.07);
    }
    if(k.skill==='jet') for(let i=0;i<8;i++) circle(Math.sin(i*tau/8)*.74,Math.cos(i*tau/8)*.74,.36,col,ink);
    circle(0,0,k.skill==='veil'?.52:.87,col,ink,.13);
    if(k.skill==='jet') {
      circle(0,0,.63,ink,trim,.2);
      for(const i of [-1,0,1]) circle(i*.43,.88-Math.abs(i)*.15,.17,trim,ink,.06);
    } else {
      line(-.36,-.36,.36,-.36,trim,.14);
      for(const x of [-.34,.34]) {circle(x,.37,.2,'#f4f9ce');circle(x,.43,.115,ink);}
    }
    c.restore();
    const y=Math.max(68.55,f.z-(canvas.clientWidth<490?1.34:1.14)-f.y*.35);
    box(f.x-.56,y+.27,1.12,.11,ink);box(f.x-.56,y+.27,1.12*f.hp/k.hp,.11,trim);
    label(k.id+(f.covered?' ◇':''),f.x,y,'#f5f0d8',.4);
  }
  function warning(f,k) {
    const p=Math.min(1,Math.max(0,f.t/k.windup)),color='#ffce81';
    if(k.skill==='hop') {
      circle(f.ax,f.az,1.9,'#ff604438',color,.1);
      circle(f.ax,f.az,1.9*(1-p),null,'#ff8156',.1);
      line(f.ax-.42,f.az,f.ax+.42,f.az,color);line(f.ax,f.az-.42,f.ax,f.az+.42,color);
    } else if(k.skill==='cover') {
      c.beginPath();c.moveTo(f.x,f.z);c.arc(f.x,f.z,2.85,Math.PI/2-f.face-1.26,Math.PI/2-f.face+1.26);
      c.closePath();c.fillStyle='#ff65483d';c.fill();c.strokeStyle=color;c.lineWidth=.08;c.stroke();
    } else for(const v of k.skill==='jet'?[-.4,0,.4]:[0]) {
      const angle=f.face+v;
      arrow(f,angle,f.len,'#ff633a42',k.skill==='weave'?1.4:.74);
      arrow(f,angle,f.len,color,.085);
      arrow(f,angle,2.5+p,'#fff2c1',.12);
    }
    circle(f.x,f.z,1.05,null,color,.09);
    label('!',f.x+.85,f.z-.88,'#ffe7ac',.68);
  }
  return (g,debug,aim)=>{
    const width=Math.round(canvas.clientWidth*Math.max(2,devicePixelRatio));
    if(canvas.width!==width) {canvas.width=width;canvas.height=Math.round(width*16/26);}
    const scale=width/26;
    c.setTransform(scale,0,0,scale,13*scale,-68*scale);
    c.lineJoin='round';c.lineCap='round';
    scenery(g,debug);
    if(debug) for(const f of g.run.foes) {
      const m=g.field.sense.of(f), k=g.kind(f), half=g.field.sense.rules.kinds[f.kind].view*Math.PI/360;
      const r=k.sight*(g.field.hidden?.5:1);
      c.beginPath();c.moveTo(f.x,f.z);
      for(let i=-16;i<=16;i++) {
        const a=f.face+i*half/16,dx=r*Math.sin(a),dz=r*Math.cos(a);
        const u=g.map.cover.reach(f.x,1,f.z,f.x+dx,1,f.z+dz);
        c.lineTo(f.x+dx*u,f.z+dz*u);
      }
      c.closePath();c.fillStyle=m.sees?'#e9db8420':'#91dcda0c';c.fill();
      c.strokeStyle='#e3f2c025';c.lineWidth=.03;c.stroke();
      const goal=f.plan?.go || m.go || (f.act==='chase' && !g.smart?m.spot:null);
      if(goal) {
        c.setLineDash([.15,.16]);line(f.x,f.z,goal.x,goal.z,k.trim,.055);c.setLineDash([]);
        circle(goal.x,goal.z,.19,null,k.trim,.065);
      }
    }
    for(const f of g.run.foes) if(f.act==='windup' || f.act==='leap') warning(f,g.kind(f));
    for(const f of g.run.foes) sprite(f,g.kind(f),g.tick);
    for(const s of g.field.shots) circle(s.x,s.z,s.r,'#ff8b51','#fff1b4',.09);
    const p=g.me;
    c.save();c.translate(p.x,p.z);
    circle(0,0,.83,'#1631399e',g.field.safe?'#fff':'#8fead8',.068);
    shape([[-.52,.56],[0,-.58],[.54,.56],[0,.73]],'#60c9bf');
    circle(0,.02,.34,'#ffc694',ink);
    shape([[-.72,-.1],[.1,-1.04],[.35,-.48],[.71,-.08],[0,.05]],'#9981ef');
    line(.48,.48,.65,-.52,'#eac17d',.11);circle(.65,-.52,.17,'#cdffff');
    if(g.casting) circle(0,0,1.08,null,'#e9caff',.085);
    c.restore();
    for(const target of [g.casting,g.flash,aim]) if(target) {
      const col=target.spell==='fire'?'#ffb475':'#a7e8ff';
      circle(target.x,target.z,1.55,target===g.flash?col+'88':null,col,.065);
      if(target===aim) line(p.x,p.z,target.x,target.z,col,.045);
    }
  };
}
