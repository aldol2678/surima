export const roster = ['001','029','057','031','058'];
export const point = (x,z) => ({x,z});
export const pos = p => point(p.x,p.z);
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
export const bounds = [-13,68,13,84];
export const arenas = [
  { name:'갈림길', hint:'불길을 피해 어느 쪽으로 도는지 보세요.',
    walls:[[-8,74,-5,76],[5,74,8,76]], debris:[[-3,78],[7,72]],
    grass:[[-9,80],[9,80]], spawn:[[-2,72],[1,73],[-4,73],[4,71],[0,70]] },
  { name:'부서진 축대', hint:'기둥 뒤에서 시야를 끊고 물로 새우를 노출하세요.',
    walls:[[-7,76,-4,78],[3,75,5,78],[-1,72,1,74]], debris:[[-2,76],[2,80],[7,77]],
    grass:[[-6,81],[7,81]], spawn:[[-4,72],[2,73],[-2,73],[6,72],[-3,70]] },
  { name:'수문 앞', hint:'통로를 닫았다가 열고 삼연사 옆으로 피하세요.',
    walls:[[-13,75,-8,77],[-4.5,75,-2,77],[2,75,4.5,77],[8,75,13,77]],
    gates:[[-8,75,-4.5,77],[-2,75,2,77],[4.5,75,8,77]],
    debris:[[-6,74],[6,79]], grass:[[-9,81],[9,81]],
    spawn:[[-6,72],[0,73],[6,72],[1,71],[-1,70]] },
];

const inside = (x,z,r,[l,t,h,b]) => x>l-r && x<h+r && z>t-r && z<b+r;
export function arena(rules, index) {
  const spec = arenas[index], walls = [...spec.walls];
  const debris = spec.debris.map(([x,z])=>point(x,z));
  const grass = spec.grass.map(([x,z])=>point(x,z));
  const [left,top,right,bottom] = bounds;
  const blocked = (x,z,r=0) => x<left+r || x>right-r || z<top+r || z>bottom-r ||
    walls.some(w=>inside(x,z,r,w));
  const ground = rules.TerrainRules.create((x,z)=>({blocked:blocked(x,z),brush:true}));
  const surface = p => ground.at(p.x,p.z)?.kind;
  // hop uses full 1/60 s steps for a .58 s flight. Include a small
  // overshoot and separation allowance near the edge of a burning cell.
  const hotPad = p => {
    for(const c of ground.cells.values()) if(c.kind==='fire' &&
      Math.abs(c.x-p.x)<1.28 && Math.abs(c.z-p.z)<1.28) return true;
    return false;
  };
  const cover = rules.EnemySense.createCover();
  const shapes = new Map();
  function add(w) { shapes.set(w,cover.add([w[0],-1,w[1],w[2],5,w[3]])); }
  walls.forEach(add);
  const clear = (a,b) => !cover.blocked(a.x,1,a.z,b.x,1,b.z);
  const rubble = (x,z) => debris.some(p=>Math.hypot(x-p.x,z-p.z)<1.12);
  const hidden = p => grass.some(g=>dist(g,p)<1.9);
  // No displacement on closing. Leave an occupied opening pending.
  let gate = 0;
  function close(n, bodies) {
    if (!spec.gates) return;
    gate = n;
    spec.gates.forEach((w,i)=>{
      const shut = n===2 || (n===1 && i===0);
      if (shut && !shapes.has(w) && !bodies.some(b=>inside(b.x,b.z,b.radius,w))) {
        walls.push(w); add(w);
      } else if (!shut && shapes.has(w)) {
        cover.remove(shapes.get(w)); shapes.delete(w); walls.splice(walls.indexOf(w),1);
      }
    });
  }
  // Axis-separated substeps for both the shared field.io.walk and hero.
  function move(x,z,dx,dz,r) {
    const n = Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.13);
    let bump = false;
    for (let i=0;i<n;i++) {
      if (!blocked(x+dx/n,z,r)) x+=dx/n; else bump=true;
      if (!blocked(x,z+dz/n,r)) z+=dz/n; else bump=true;
    }
    return {x,z,bump,floor:0,land:true};
  }
  function ignite() {
    for (let x=-2;x<=2;x+=2) ground.apply(0,point(x,76));
    ground.apply(1,point(4,78)); ground.apply(5,point(4,78));
  }
  function environment(tick, foes, bodies) {
    ground.step(tick,foes);
    if (index===0 && tick%600===82) ignite();
    if (gate) close(gate,bodies);
  }
  return {spec, walls, debris, grass, ground, blocked, clear, hotPad, surface, rubble, hidden,
    cover, close, move, environment, get gate(){return gate;}};
}
