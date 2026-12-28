// Coordinates stay in metres. Projection follows the measured canvas, including rotation.
globalThis.TrialMap = (() => {
  'use strict';
  const R=RuneRules, tau=Math.PI*2;
  function view(canvas) {
    const {width:w,height:h}=canvas.getBoundingClientRect();
    const scale=Math.min(w/24,h/11);
    return {w,h,scale,ox:w/2-5*scale,oy:h/2};
  }
  function aim(canvas,event) {
    const {ox,oy,scale}=view(canvas), box=canvas.getBoundingClientRect();
    return RuneTrials.aimAt([(event.clientX-box.left-ox)/scale,(event.clientY-box.top-oy)/scale]);
  }
  function draw(canvas,c,state,slot) {
    const {w,h,scale:u,ox,oy}=view(canvas);
    if (!w || !h) return;
    const dpi=Math.min(2,window.devicePixelRatio||1);
    if (canvas.width!==Math.round(w*dpi)) canvas.width=Math.round(w*dpi);
    if (canvas.height!==Math.round(h*dpi)) canvas.height=Math.round(h*dpi);
    const ctx=canvas.getContext('2d'), X=x=>ox+u*x, Y=z=>oy+u*z;
    ctx.setTransform(dpi,0,0,dpi,0,0);
    ctx.lineJoin='round';ctx.lineCap='round';
    const gold='#ffdc89', mint='#88f9de', coral='#ff987e', paper='#fff7dc', ink='#081927';
    const grad=ctx.createRadialGradient(w*.5,oy,1,w*.5,oy,w*.65);
    grad.addColorStop(0,'#1b404c');grad.addColorStop(1,'#061521');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    function line(x,y,a,b,color,width=1) {
      ctx.strokeStyle=color;ctx.lineWidth=width;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
    }
    function ring(x,y,r,color,width=1,fill=false) {
      ctx.beginPath();ctx.arc(x,y,r,0,tau);
      if (fill) {ctx.fillStyle=color;ctx.fill();}
      else {ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
    }
    function poly(points,fill,edge,width=1.4) {
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
    }
    function text(s,x,y,color=paper) {
      ctx.font='bold '+(w<400?12:14)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const margin=ctx.measureText(s).width/2+5;
      x=Math.max(margin,Math.min(w-margin,x));y=Math.max(10,Math.min(h-10,y));
      ctx.lineWidth=4;ctx.strokeStyle=ink;ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
    }
    function arrow(x,y,theta,color) {
      for(const a of [-.56,.56]) line(x,y,x-7*Math.cos(theta+a),y-7*Math.sin(theta+a),color,2);
    }
    for(let x=ox%u;x<w;x+=u) line(x,0,x,h,'#97dcd610');
    for(let y=oy%u;y<h;y+=u) line(0,y,w,y,'#97dcd610');
    const cx=c.scene==='surround'?ox:X(9);
    for(const r of [2.6,4,4.5,4.7]) ring(cx,oy,r*u,'#92dac623');
    for(let i=0;i<48;i++){
      const a=tau*i/48, dx=Math.cos(a)*u,dy=Math.sin(a)*u, end=i%4?4.7:5;
      line(cx+dx*4.5,oy+dy*4.5,cx+dx*end,oy+dy*end,'#a2ead63d');
    }
    if(c.scene==='surround'){
      ctx.beginPath();ctx.moveTo(ox,oy);ctx.arc(ox,oy,4.5*u,Math.PI*.625,Math.PI*1.375);
      ctx.closePath();ctx.fillStyle='#ed846425';ctx.fill();ctx.strokeStyle='#ffaf8788';ctx.stroke();
      text('후방',X(-4.9),Y(-3.2),coral);
    }
    if(c.scene==='chase'){
      ctx.fillStyle='#5ee9d11c';ctx.fillRect(0,0,X(2),h);line(X(2),0,X(2),h,mint,2);
      text('방어선',X(2),15,mint);
      for(const i of [-1,0,1]) arrow(X(5),Y(1.2*i),Math.PI,'#ffce9190');
    }
    function mine(x,y) {
      ctx.setLineDash([4,4]);ring(x,y,u*R.mine.blast,'#c2effa',1.5);ctx.setLineDash([]);
      ring(x,y,u*R.mine.sensor,'#ffba4530',1,true);ring(x,y,u*R.mine.sensor,gold,2);
      poly([[x-6,y],[x,y-6],[x+6,y],[x,y+6]],gold,ink);
    }
    const preview=!!state.paths && !state.world;
    if (preview) {
      for(const path of state.paths){
        ctx.globalAlpha=c.b && path.ref!==slot ? .45 : 1;
        ctx.setLineDash([4,5]);ctx.beginPath();ctx.strokeStyle=R.colors[path.e];ctx.lineWidth=2;
        for(const p of path.points)ctx.lineTo(X(p.x),Y(p.z));
        ctx.stroke();ctx.setLineDash([]);
        for(const part of [.34,.78]){
          const i=Math.ceil(part*(path.points.length-1)), a=path.points[i-1], b=path.points[i];
          if(a&&R.dist(a,b)>.01)arrow(X(b.x),Y(b.z),Math.atan2(b.z-a.z,b.x-a.x),gold);
        }
      }
      ctx.globalAlpha=1;
      for(const p of state.points){
        const x=X(p.x),y=Y(p.z),a=Math.atan2(p.dz,p.dx);
        if(p.h===3) mine(x,y);
        else {
          ring(x,y,10,gold,2);
          if(p.h<2) {
            line(x,y,x+p.dx*2*u,y+p.dz*2*u,gold,2);
            arrow(x+p.dx*2*u,y+p.dz*2*u,a,gold);
          } else {ctx.setLineDash([5,5]);ring(x,y,u*[0,0,3.2,4,3.6,4][p.h],gold+'a0');ctx.setLineDash([]);}
        }
      }
    } else {
      for(const p of state.world.marks) {
        ring(X(p.x),Y(p.z),1.1*u,R.colors[p.e]+'40',1,true);
        ring(X(p.x),Y(p.z),1.1*u,R.colors[p.e],1.4);
      }
      for(const a of state.world.areas) if(a.h===3)mine(X(a.x),Y(a.z));
      for(const p of state.fx){
        const x=X(p.x),y=Y(p.z),r=u*p.r,a=Math.atan2(p.dz,p.dx);
        const age=(state.tick-p.tick)/31, color=p.h===-1?paper:R.colors[p.e];
        ctx.globalAlpha=1-age;
        if(p.h===0){
          line(x,y,x+r*p.dx,y+r*p.dz,color+'55',2.4*u);
          line(x,y,x+r*p.dx,y+r*p.dz,color,4);
        } else if(p.h===1) {
          ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,a-.96,a+.96);ctx.closePath();
          ctx.fillStyle=color+'88';ctx.fill();ctx.strokeStyle=color;ctx.stroke();
        } else if(p.h===5) {
          let last=p;
          for(const t of p.targets){line(X(last.x),Y(last.z),X(t.x),Y(t.z),color,4);last=t;}
        } else {
          ring(x,y,r,color+'40',1,true);ring(x,y,r,color,2);ring(x,y,r*age,color,1.5);
          if(p.h===2) for(let i=0;i<8;i++){
            const sx=x+r*.75*Math.sin(i*2),sy=y+r*(age-.6+.3*Math.cos(i*3));
            line(sx,sy,sx-5,sy+12,color,2);
          }
        }
      }
      ctx.globalAlpha=1;
    }
    if(preview && c.env.mark>=0)ring(X(c.aim[0]),Y(c.aim[1]),1.1*u,R.colors[c.env.mark],2);
    if(!preview && !state.done){
      line(1,h-3,(w-2)*(1-state.tick/state.limit),h-3,mint,3);
      if(c.b) {
        const x=w*c.gap/state.limit;
        line(w-x,h-8,w-x,h,gold,2);
        text(state.tick<=c.gap?'B까지 '+((c.gap-state.tick)/60).toFixed(1)+'초':'B 시전',w-49,16,gold);
      }
    }
    for(const f of state.foes) {
      const x=X(f.x),y=Y(f.z),r=Math.max(6,Math.min(17,u*f.rad));
      const color=f.leaked?coral:f.flash>state.tick?paper:f.damage?mint:f.rear?coral:'#ffcc91';
      if(f.slow>0)ring(x,y,r+3,'#6ed9ff',2);
      if(c.scene==='free' && f.rad>1)ring(x,y,u*f.rad,'#fac37166');
      ctx.save();ctx.translate(x,y);ctx.scale(r/10,r/10);
      if(c.scene==='free' && c.env.profile==='spore')ring(0,0,10,'#423858',2,true);
      else poly([[-10,-11],[-4,-7],[4,-7],[10,-11],[9,4],[0,10],[-9,4]],f.damage?'#164846':'#553430',color,1.6);
      line(-5,-1,-3,1,color,2.5);line(5,-1,3,1,color,2.5);
      ctx.restore();
      if(f.flag) {
        line(x,y-r,x,y-r-22,gold,2);
        poly([[x,y-r-22],[x+18,y-r-17],[x,y-r-11]],gold);
        text('깃발',x,y-r-34,gold);
      }
      if(f.rear)poly([[x-4,y+r+3],[x+4,y+r+3],[x,y+r+8]],coral);
      if(f.dead)text(f.leaked?'×':'✓',x,y,color);
      else if(c.scene==='chase' && f.damage)line(x-r,y+r+3,x-r+2*r*f.damage/18,y+r+3,gold,2);
    }
    for(const a of state.world?.shots||[]) {
      ring(X(a.x),Y(a.z),11,R.colors[a.e]+'65',1,true);ring(X(a.x),Y(a.z),5,R.colors[a.e],1,true);
    }
    // Caster and the independent crosshairs are always above the footprints.
    ring(ox,oy,13,ink,1,true);ring(ox,oy,13,mint,1.5);
    poly([[ox-9,oy+4],[ox-5,oy+1],[ox+2,oy-10],[ox+6,oy+1],[ox+9,oy+4]],'#497d85',mint);
    text('나',ox-(c.scene==='surround'?24:0),oy+21,mint);
    for(const [ref,xy] of [['A',c.aim],['B',c.aimB]]) if(xy){
      const x=X(xy[0]),y=Y(xy[1]),col=ref===slot?paper:'#a0c8f5';
      ring(x,y,14,col,1.3);
      for(let i=0;i<4;i++){
        const dx=Math.cos(i*tau/4),dy=Math.sin(i*tau/4);
        line(x+dx*10,y+dy*10,x+dx*18,y+dy*18,col,2);
      }
      if(c.b)text(ref,x+(ref==='B'?14:-14),y-21,col);
    }
    if(c.scene==='free')text(FieldRules.KINDS[c.env.profile].name+' × '+state.foes.length,65,15);
    line(w-12-u*2,h-14,w-12,h-14,'#aac4cf',2);
    text('2m',w-12-u,h-26,'#b4cfda');
  }
  return {draw,aim};
})();
