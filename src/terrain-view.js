// A single ground-level mesh for all temporary cells, warnings and dotted forecasts.
// This layer is drawn by RuneField's existing frame, including on low effects settings.
globalThis.TerrainView = (() => {
  'use strict';
  const T = TerrainRules;
  const boss = f => !!f.mill || f.kind === 'giant' || f.kind === 'isle-101' || f.kind === 'isle-108';
  function status(f) {
    const kind = InvasionRules.KINDS[f.kind];
    let held = Math.max(f.frozen || 0, f.root || 0, f.daze || 0);
    for (const zone of run.zones || [])
      if (zone.slow <= .5 && Math.hypot(zone.x-f.x,zone.z-f.z) < zone.r + (kind?.radius || 0))
        held = Math.max(held, zone.life);
    return { boss: boss(f), immune: kind?.firm === 0 || f.immune || f.y > (f.floor || 0) + .2,
      slowTicks: held * 60 };
  }
  const ground = T.create((x,z,active) => FieldView.terrainBase(x,z,active), status);
  function valid(x,z) {
    return !FieldView.terrainBase(x,z).blocked && !FieldView.terrainBase(T.snap(x),T.snap(z)).blocked &&
      FieldView.terrainAim(x,z);
  }
  const step = tick => ground.step(tick,run.foes);
  let mesh, xyz, colors, count = 0, discharge, warning = '';
  const ink = [.014,.04,.06], white = [.92,1,1], danger = [1,.28,.05], electric = [.9,.57,1];
  const tint = { wet:[.09,.65,1], fire:[1,.18,.028], earth:[1,.65,.16], ice:[.48,.97,1] };
  // Three uploads an entire attribute on first use, including unused capacity.
  // The usual single cell and its dotted preview fit in 64 strokes.
  function ensureMesh(strokes) {
    if (mesh && xyz.array.length >= strokes*6*3) return;
    let capacity = 64;
    while (capacity < strokes) capacity *= 2;
    const size = capacity*6*3;
    const geometry = new THREE.BufferGeometry();
    xyz = new THREE.BufferAttribute(new Float32Array(size),3);
    colors = new THREE.BufferAttribute(new Float32Array(size),3);
    geometry.setAttribute('position',xyz.setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color',colors.setUsage(THREE.DynamicDrawUsage));
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
      return;
    }
    const material = new THREE.MeshBasicMaterial({transparent:true,opacity:.84,depthWrite:false,
      // Tall grass and water cover the actual ground projection. Draw these thin
      // indicators like the existing HUD, below targeting and boss warnings.
      depthTest:false,
      vertexColors:true,side:THREE.DoubleSide});
    material.forceSinglePass = true;
    mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'RuneTerrain';
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    scene.add(mesh);
  }
  function clear() {
    ground.clear();
    marks.length = 0;
    used = previous = 0;
    warning = '';
    discharge = undefined;
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh = xyz = colors = null;
  }
  // Keep the rendered marks, never gameplay state. Re-evaluate projection,
  // visibility, forecasts, warnings and discharge every time. A dug slope can
  // change under a stationary spell, even if its kind and position are unchanged.
  const marks = [];
  let used = 0, previous = 0, dirty, strokes, cx, cz, y, sx, sz;
  function mark(kind,x,z,u=0,v=0) {
    const low = FieldView.low;
    const h = low(x,z)+.10, dx=(low(x+.9,z)-low(x-.9,z))/1.8, dz=(low(x,z+.9)-low(x,z-.9))/1.8;
    let m = marks[used];
    if (!m || m.kind!==kind || m.x!==x || m.z!==z || m.u!==u || m.v!==v ||
        m.h!==h || m.dx!==dx || m.dz!==dz) {
      if (!m) m = marks[used] = {};
      m.kind=kind; m.x=x; m.z=z; m.u=u; m.v=v; m.h=h; m.dx=dx; m.dz=dz;
      dirty=true;
    }
    used++;
    // Upper bounds include the dark backing of each border stroke.
    strokes += kind==='forecast' ? 32 : kind==='arc'||kind==='wind'||kind==='block' ? 4 : 17;
  }
  function vertex(x,z,c) {
    xyz.setXYZ(count,cx+x,y+sx*x+sz*z,cz+z);
    colors.setXYZ(count++,c[0],c[1],c[2]);
  }
  function line(x,z,u,v,c,width=.13) {
    const d = width * .5 / (Math.hypot(x-u,z-v) || 1), a = d*(z-v), b = d*(u-x);
    vertex(x-a,z-b,c); vertex(x+a,z+b,c); vertex(u-a,v-b,c);
    vertex(u-a,v-b,c); vertex(u+a,v+b,c); vertex(x+a,z+b,c);
  }
  function border(c,dotted=false) {
    const r = dotted ? .96 : .88;
    for (const sign of [-1,1]) {
      for (let i=-r; i<r-.01; i+=dotted ? .48 : 2*r) {
        const end = dotted ? i+.28 : r;
        line(sign*r,i,sign*r,end,ink,.19);
        line(i,sign*r,end,sign*r,ink,.19);
        line(sign*r,i,sign*r,end,c,.105);
        line(i,sign*r,end,sign*r,c,.105);
      }
    }
  }
  function paint(m) {
    cx=m.x; cz=m.z; y=m.h; sx=m.dx; sz=m.dz;
    const {kind,u,v}=m;
    if (kind==='forecast') return border(white,true);
    if (kind==='block') {
      line(-.45,-.45,.45,.45,danger); line(.45,-.45,-.45,.45,danger);
      return;
    }
    if (kind==='wind') {
      line(-u,-v,u,v,white);
      line(u,v,u*.4+v*.5,v*.4-u*.5,white);
      line(u,v,u*.4-v*.5,v*.4+u*.5,white);
      return;
    }
    if (kind==='arc') {
      if (u || v) line(0,0,u,v,electric,.14);
      line(-.37,.1,.18,-.42,white); line(-.18,.42,.37,-.1,white);
      line(-.37,.1,.37,-.1,electric);
      return;
    }
    const cracking=kind==='cracking', c=cracking?tint.ice:tint[kind];
    border(cracking ? danger : c);
    if (kind === 'wet') {
      for (const k of [-.23,.23])
        for (let i=0; i<4; i++) {
          const h = i%2 ? -.14 : .14;
          line(-.64+.32*i,k+h,-.32+.32*i,k-h,c);
        }
    } else if (kind === 'earth') {
      for (const i of [-.46,0,.46]) for (const j of [-.46,0,.46])
        line(i-.075,j,i+.075,j,c,.15);
    } else if (kind === 'fire') {
      line(-.49,.5,-.65,-.29,c,.14); line(-.65,-.29,-.23,.04,c,.14);
      line(-.23,.04,0,-.71,c,.14); line(0,-.71,.3,.07,c,.14);
      line(.3,.07,.59,-.22,c,.14); line(.59,-.22,.44,.5,c,.14);
      line(.44,.5,-.49,.5,c,.14);
      line(0,.36,0,.06,white,.18);
    } else {
      for (const i of [-.84,-.42,0,.42,.84])
        line(Math.max(-.65,i-.65),Math.min(.65,.65+i),Math.min(.65,i+.65),Math.max(-.65,i-.65),c);
      if (cracking) {
        line(.12,-.84,-.23,-.06,danger,.12); line(-.23,-.06,.21,.15,danger,.12);
        line(.21,.15,-.1,.84,danger,.12);
      }
    }
  }
  function conduct(cells) { discharge = {cells, until:ground.tick+24}; }
  function draw(e,p) {
    warning = '';
    if (discharge && ground.tick >= discharge.until) discharge = undefined;
    const result = p && e >= 0 ? ground.preview(e,p,run.foes) : null;
    used=strokes=0;
    dirty=false;
    for (const c of ground.cells.values()) {
      const distance=Math.hypot(c.x-player.pos.x,c.z-player.pos.z);
      if (distance > 22) continue;
      const cracking=c.kind==='ice' && c.until-ground.tick<=60;
      if (cracking && distance<=16) warning='얼음길 · 1초';
      mark(cracking?'cracking':c.kind,c.x,c.z);
    }
    if (discharge) {
      const path=discharge.cells;
      for (let i=0;i<path.length;i++) {
        const c=path[i];
        let dx=0,dz=0;
        for(let j=0;j<i;j++) {
          const a=path[j];
          if (Math.abs(c.x-a.x)+Math.abs(c.z-a.z)===2) {
            dx=a.x-c.x; dz=a.z-c.z; break;
          }
        }
        mark('arc',c.x,c.z,dx,dz);
      }
    }
    if (result) {
      for (const c of result.cells) mark('forecast',c.x,c.z);
      if (e===2) {
        const [a,b]=T.axis(p);
        mark('wind',T.snap(p.x),T.snap(p.z),a*.35,b*.35);
      }
      if (result.blocked) mark('block',result.blocked.x,result.blocked.z);
    }
    if (!used) {
      if (mesh) mesh.visible=false;
      return result;
    }
    if (!dirty && used===previous) {
      mesh.visible=true;
      return result;
    }
    ensureMesh(strokes);
    count=0;
    for(let i=0;i<used;i++) paint(marks[i]);
    previous=used;
    mesh.visible=true;
    mesh.geometry.setDrawRange(0,count);
    for (const attr of [xyz,colors]) {
      if (attr.clearUpdateRanges) {attr.clearUpdateRanges();attr.addUpdateRange(0,count*3);}
      attr.needsUpdate=true;
    }
    return result;
  }
  return {ground, step, valid, draw, clear, conduct, get warning(){return warning;}};
})();
