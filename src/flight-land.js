// Static island surfaces are batched by light response; the updraft tracers share one draw.
const FlightLand=(()=>{
  function create(root){
    const R=FlightRules,T=THREE,group=new T.Group(),parts=[],dummy=new T.Object3D();
    const solid=new T.MeshStandardMaterial({roughness:.88,flatShading:true});
    const light=new T.MeshBasicMaterial({side:T.DoubleSide});
    const tmp=new T.Color();
    function add(geo,x,y,z,tint,angle=0,tilt=0,lit=false){
      geo.rotateZ(tilt);geo.rotateY(angle);geo.translate(x,y,z);
      const g=geo.index?geo.toNonIndexed():geo;
      parts.push({g,tint,lit});
    }
    const ring=(x,y,z,r,c,w=.08)=>add(new T.RingGeometry(r-w,r,48).rotateX(-Math.PI/2),x,y,z,c,0,0,true);
    const rock=(x,y,z,w,h,c,angle=0,tilt=0)=>add(new T.DodecahedronGeometry(1).scale(w,h,w*.8),x,y,z,c,angle,tilt);
    const cyl=(x,y,z,r,b,h,c,n=10)=>add(new T.CylinderGeometry(r,b,h,n),x,y,z,c);
    const box=(x,y,z,w,h,d,c,a=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,a);
    for(const [i,p] of R.islands.entries()){
      const {x,y,z,r}=p;
      const col=[0x8affd1,0xffc370,0xace3ff,0xbaf5ce][i];
      cyl(x,y-1,z,r-.12,r*.76,1.7,0x695763,24);
      cyl(x,y-2.8,z,r*.79,r*.3,2.4,0x514961,14);
      cyl(x,y-.19,z,r,r+.04,.38,[0x84b662,0xc69867,0x87a5a6,0x80bb83][i],48);
      for(let j=0;j<21;j++){
        const a=j*2.39996, sn=Math.sin(a),cs=Math.cos(a);
        rock(x+r*.74*cs,y-1.6,z+r*.74*sn,r*.23,1.2+j%4*.41,[0x73606b,0x8e776f,0x61546a][j%3],a,.25);
        if(j%3===0)rock(x+cs*r*1.25,y-2-j%4,z+sn*r*1.25,.38,.67,0x937977,a,.45);
        if(i===0 || i===3){
          rock(x+r*.87*cs,y+.13,z+r*.87*sn,.65,.41,j%2?0x5f914b:0xa0c05b,a);
          if(j%2) rock(x+r*.84*cs,y+.56,z+r*.84*sn,.23,.24,j%3?0xffde8d:0xffafa4);
        }
      }
      ring(x,y+.04,z,2.95,col,.12);ring(x,y+.05,z,2.6,col,.035);
      for(let j=0;j<8;j++)box(x+2.77*Math.sin(j*.7854),y+.06,z+2.77*Math.cos(j*.7854),.25,.035,.25,0xffcd77,.785);
      if(i===0){
        for(const [dx,dz,h] of [[-4,3,4],[4,4,3],[6,0,2]]){
          cyl(x+dx,y+h*.43,z+dz,.14,.35,h,0x6e4032);
          for(let j=0;j<5;j++) rock(x+dx+Math.cos(j*4)*1.1,y+h+j*.29,z+dz+Math.sin(j*4),1.8,1.4,[0xf68877,0xffb889,0xd85470][j%3],j);
        }
        cyl(x+2.4,y+2,z-3,.055,.085,4.1,0xa06c32);
        for(let j=0;j<5;j++)box(x,y+.05,z-3.8-.8*j,1.7-j*.25,.04,.36,0xffed9a);
      }
      if(i===1)for(let j=0;j<16;j++){
        const a=j*2.4,h=1+j%5*.65;
        add(new T.OctahedronGeometry(1).scale(.77,h,.77),x+Math.cos(a)*7,y+h*.48,z+Math.sin(a)*7,[0x70e8cf,0x639bd7,0xffcc8d][j%3],a,.37);
      }
      if(i===2){
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,h=j>4&&j<8?1:3+j%4;
          cyl(x+Math.sin(a)*8,y+h*.5,z+Math.cos(a)*8,.43,.56,h,0xddd7b9);
          box(x+Math.sin(a)*8,y+h,z+Math.cos(a)*8,1.25,.5,1.25,0xa9814f,a);
        }
        for(let j=0;j<3;j++)add(new T.TorusGeometry(3,.095,6,40),x,y+4,z+4,0xffd67c,j*1,0,true);
        rock(x,y+4,z+4,1.15,1.35,0x81efff);
      }
    }
    ring(R.origin.x,.08,R.origin.z,2.95,0xffeaa3,.16);
    for(const w of R.columns)for(let i=0;i<3;i++)ring(w.x,i===0?w.base+.16:i===1?w.base+1:w.end,w.z,3.35-i*.18,0x8bffed);
    for(const lit of [false,true]){
      const pos=[],colors=[];
      for(const item of parts.filter(o=>o.lit===lit)){
        const arr=item.g.attributes.position.array;
        tmp.setHex(item.tint);pos.push(...arr);
        for(let i=0;i<arr.length;i+=3)colors.push(tmp.r,tmp.g,tmp.b);
        item.g.dispose();
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      const mat=lit?light:solid;mat.vertexColors=true;
      group.add(new T.Mesh(geo,mat));
    }
    const streams=new T.InstancedMesh(new T.OctahedronGeometry(.085),new T.MeshBasicMaterial({color:0x93fff4}),R.columns.length*34);
    streams.frustumCulled=false;group.add(streams);
    const halo=new T.Group(),aura=new T.MeshBasicMaterial({color:0x95fdec,side:T.DoubleSide});
    for(const radius of [.74,.91]){
      const band=new T.Mesh(new T.RingGeometry(radius-.025,radius,42),aura);
      band.rotation.x=-Math.PI/2;halo.add(band);
    }
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const feather=new T.Mesh(new T.OctahedronGeometry(1),aura);
      feather.position.set(side*(.53+.13*j),.65+j*.21,.32);
      feather.scale.set(.15,.56,.06);feather.rotation.z=-side*(1.2-j*.17);halo.add(feather);
    }
    const ribbon=new T.Mesh(new T.PlaneGeometry(.4,2.8,1,14),new T.MeshBasicMaterial({color:0xffbb55,side:T.DoubleSide}));
    const garden=R.islands[0];ribbon.position.set(garden.x+2.4,garden.y+2.6,garden.z-3);group.add(ribbon);
    const pad=new T.Mesh(new T.CircleGeometry(.4,24),new T.MeshBasicMaterial({color:0x8dffd3,side:T.DoubleSide}));
    pad.rotation.x=-Math.PI/2;group.add(pad);
    const guide=new T.Mesh(new T.RingGeometry(.44,.5,24),new T.MeshBasicMaterial({color:0xffdd88,side:T.DoubleSide}));
    guide.rotation.x=-Math.PI/2;group.add(guide,halo);root.add(group);
    function update(t,p,yaw,floor,color,on,safe,reduced){
      if(reduced)t=0;
      for(let j=0;j<streams.count;j++){
        const w=R.columns[j%R.columns.length],a=t*1.5+j*3.87;
        const h=(t*.14+j*.217)%1;
        dummy.position.set(w.x+Math.sin(a)*2.85,w.base+h*(w.end-w.base),w.z+Math.cos(a)*2.85);
        dummy.scale.set(.7,2.7,.7);dummy.updateMatrix();streams.setMatrixAt(j,dummy.matrix);
      }
      streams.instanceMatrix.needsUpdate=true;
      const cloth=ribbon.geometry.attributes.position;
      for(let i=0;i<cloth.count;i++){
        const f=(1.4-cloth.getY(i))/2.8;
        cloth.setZ(i,-2.5*f+.18*f*Math.cos(4*t+10*f));
      }
      cloth.needsUpdate=true;
      pad.visible=on&&safe;
      halo.visible=guide.visible=on;
      guide.material.color.setHex(safe?0x8dffd3:0xffdd88);
      if(pad.visible)pad.position.set(p.x,floor+.1,p.z);
      if(on){halo.position.set(p.x,p.y+.08,p.z);halo.rotation.y=yaw; aura.color.setHex(color);
        guide.position.set(p.x,floor+.09,p.z);}
    }
    return {group,update};
  }
  return {create};
})();
