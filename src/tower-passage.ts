/* 마탑 안의 이동. 출발 장면을 한 장 남겨 목적지 위에 잠시 그린다.
   이동 판정과 조작은 즉시 새 방을 따르며, 효과가 끝날 때 실행할 예약 작업은 없다. */
import Tower from './mage-tower-rules.ts';
import Hall from './tower-hall.ts';
import Icons from './growth-icons.ts';
import ascent from './shaders/tower-ascent.glsl';
import portal from './shaders/tower-portal.glsl';

type Room = ReturnType<typeof Tower.rooms>[number];
const skin = `
  #tower-passage {
    position:fixed; left:50%; top:50%; z-index:14; pointer-events:none; user-select:none;
    display:grid; justify-items:center; gap:clamp(4px,1.35vmin,12px);
    color:#fff4d5; white-space:nowrap; line-height:1.15; font-family:var(--rpg-font);
    text-shadow:0 2px 4px #020611,0 0 13px #07101c;
  }
  body:not(.tower-hall.playing) #tower-passage,#tower-passage[hidden] {display:none}
  #tower-passage svg { width:clamp(34px,9vmin,74px); height:auto; filter:drop-shadow(0 0 10px color-mix(in srgb,var(--accent) 55%,transparent)) }
  #tower-passage small { display:flex;align-items:center;gap:.65em; color:var(--accent); font-size:clamp(12px,2.6vmin,20px); font-weight:700 }
  #tower-passage strong { font-size:clamp(19px,5.3vmin,44px);letter-spacing:.06em }
  #tower-passage i { display:flex;align-items:center;gap:clamp(5px,1.45vmin,14px); margin-top:1vmin }
  #tower-passage b { width:clamp(5px,1.3vmin,10px); aspect-ratio:1; transform:rotate(45deg);
    border:1px solid #a4977e; background:#12203c; box-sizing:border-box }
  #tower-passage b.passed { background:var(--accent); border-color:var(--accent); box-shadow:0 0 5px var(--accent) }
  #tower-passage b.target { outline:1px solid #ffe9b0; outline-offset:2px; }
  #tower-passage em { width:.58em; height:.58em; border:solid #ffdb8b; border-width:2px 2px 0 0; transform:translateY(.14em) rotate(-45deg) }
  #tower-passage[data-kind=down] em { transform:translateY(-.14em) rotate(135deg) }
  #tower-passage.quiet { top:calc(env(safe-area-inset-top) + 94px); transform:translate(-50%,-50%);
    padding:9px 16px; background:#091530f2; border:1px solid var(--accent); border-radius:8px; }
  #tower-passage.quiet strong { font-size:16px; letter-spacing:0 }
  body.tower-travel #hall-ui :is(.hall-label,.hall-tip,aside) { visibility:hidden }
  body.tower-travel #hall-ui button,body.tower-travel #field-act { opacity:var(--hall-opacity,0) }
`;

// 모든 층이 한 장의 출발 장면과 화면을 덮는 삼각형을 공유한다.
function makeLayer() {
  const target = new THREE.WebGLRenderTarget(1,1,{generateMipmaps:false});
  const u = {
    uFrom:{value:target.texture},uT:{value:0},uDir:{value:0},uSpin:{value:1},uAspect:{value:1},
    uTint:{value:new THREE.Color()},uGlow:{value:1},uCover:{value:0}
  };
  const material = new THREE.ShaderMaterial({
    uniforms:u,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D uFrom;
      uniform float uT,uDir,uSpin,uAspect,uGlow,uCover;
      uniform vec3 uTint;
      const float TAU=6.28318530718;
      float hash(vec2 p) { return fract(52.982*fract(dot(p,vec2(.06711,.005837)))); }
      float lineAt(float d,float w) {
        float aa=clamp(fwidth(d)*.68,.00042,.064);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      ${ascent}
      ${portal}
      void main() {
        vec2 p=(vUv-.5)*vec2(uAspect,1.);
        vec4 ink=uDir==0. ? portal(p,uT,uSpin) : ascent(p,uT,uDir);
        // 두 효과 모두 중앙에서 완전히 닫힌 동안에만 배경을 바꾼다.
        if (uT<.5) {
          vec2 uv=vUv;
          if(uDir==0.) uv=.5+(uv-.5)*(1.-uSpin*.09*smoothstep(0.,.35,uT));
          else uv.y+=uDir*.052*smoothstep(0.,.35,uT);
          ink=vec4(mix(texture2D(uFrom,uv).rgb,ink.rgb,ink.a),1.);
        }
        gl_FragColor=ink;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  const mesh=new THREE.Mesh(triangle,material);
  mesh.name='tower-passage';
  mesh.frustumCulled=false;
  mesh.renderOrder=10000;
  function capture(scene:any) {
    const {width,height}=renderer.domElement;
    const k=Math.min(1,(IS_TOUCH?896:1280)/Math.max(width,height));
    target.setSize(Math.max(1,Math.round(width*k)),Math.max(1,Math.round(height*k)));
    const before=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
    } finally { renderer.setRenderTarget(before); }
  }
  return {mesh,u,capture};
}

function create() {
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const badge=document.createElement('div');
  badge.id='tower-passage';
  badge.setAttribute('role','status');
  badge.hidden=true;
  const style=document.createElement('style');
  style.textContent=skin;
  document.head.appendChild(style);
  document.body.appendChild(badge);
  let layer:ReturnType<typeof makeLayer> | undefined;
  let elapsed=0, duration=0, quiet=false, from=0, to=0;
  let diamonds:NodeListOf<HTMLElement>;
  const ease=(x:number)=>{
    x=Math.max(0,Math.min(1,x));
    return x*x*(3-2*x);
  };
  function stop() {
    if (!duration) return;
    duration=0;
    badge.hidden=true;
    layer?.mesh.removeFromParent();
    document.body.classList.remove('tower-travel');
    document.body.style.removeProperty('--hall-opacity');
  }
  function start(a:Room,b:Room,source:any,destination:any,fast=false) {
    stop();
    from=a.level; to=b.level;
    const dir=Math.sign(to-from);
    const back=b.id==='hall';
    quiet=fast || media.matches;
    elapsed=0;
    duration=quiet ? .65 : dir ? 1.05 : .8;
    badge.dataset.kind=dir>0?'up':dir<0?'down':back?'return':'room';
    badge.className=quiet?'quiet':'';
    badge.style.setProperty('--accent',b.accent);
    badge.hidden=false;
    if (quiet) {
      badge.style.opacity='1';
      badge.style.transform='';
      badge.innerHTML=`<strong>${to}층 · ${b.name}</strong>`;
      return;
    }
    const caption=dir ? `${from}층 <em></em> ${to}층` : `${to}층 · ${b.title}`;
    badge.innerHTML=Icons.icon(b.icon,64)+`<small>${caption}</small><strong>${b.name}</strong>`+
      (dir?'<i aria-hidden="true">'+'<b></b>'.repeat(Tower.floors.length)+'</i>':'');
    diamonds=badge.querySelectorAll('b');
    if (dir) diamonds[to-1].className='target';
    badge.style.opacity='0';
    document.body.classList.add('tower-travel');
    layer ??= Hall.withSeed(0,makeLayer);
    layer.capture(source);
    const {u,mesh}=layer;
    u.uDir.value=dir;
    u.uSpin.value=back?-1:1;
    u.uT.value=0;
    u.uCover.value=0;
    u.uAspect.value=camera.aspect;
    u.uTint.value.set(b.accent);
    u.uGlow.value=Settings.get('eyes.flash') ? .45 : 1;
    destination.add(mesh);
  }
  function step(dt:number) {
    if (!duration) return;
    if (!playing) {
      // PC에서 이동 창을 닫고 포인터를 다시 잡기 전의 프레임은 기다린다.
      if (elapsed || !pauseOverlay.classList.contains('hidden')) stop();
      return;
    }
    elapsed+=dt;
    const t=elapsed/duration;
    if (t>=1 || (!quiet && media.matches)) { stop(); return; }
    if (quiet || !layer) return;
    const {u}=layer;
    u.uAspect.value=camera.aspect;
    u.uT.value=t;
    // 출발 장면이 완전히 가려진 동안만 목적지 문장을 띄운다.
    const closed=.20, reveal=.72;
    u.uCover.value=ease(t/closed)*(1-ease((t-reveal)/(1-reveal)));
    const appear=ease((t-closed)/.12), depart=ease((t-reveal+.12)/.12);
    const visible=appear*(1-depart);
    const dir=u.uDir.value;
    badge.style.opacity=String(visible);
    badge.style.transform=`translate(-50%,-50%) translateY(${dir*(1-appear-depart)*34}px) scale(${.91+.09*visible})`;
    // 장소 정보는 이동 즉시 갱신되므로 도착한 곳이 보일 때까지 감춘다.
    document.body.style.setProperty('--hall-opacity',String(ease((t-.78)/.2)));
    if (dir) {
      const level=Math.round(from+(to-from)*ease((t-.18)/.48));
      diamonds.forEach((dot,i)=>dot.classList.toggle('passed',i<level));
    }
    if (t>.5 && Settings.get('eyes.shake')) {
      const arrival=1-ease((t-.5)*2);
      if (dir) camera.position.y-=dir*arrival*1.15;
      else {
        const travel=u.uSpin.value*arrival*1.85;
        camera.position.x+=Math.sin(player.yaw)*travel;
        camera.position.z+=Math.cos(player.yaw)*travel;
      }
    }
  }
  return {start,step,stop};
}
export default {create};
