/* 화염술사. 불꽃의 무늬·빛·재·적의 예고는 본편과 공유한다. 굽은 띠, 잎, 불혀, 표식을
   하나의 인스턴스 버퍼에 다시 그린다. 주문 판정은 이 그림의 생사나 개수와 무관하다. */
import Vfx from './vfx.ts';
import type { Motif, Paint, Point } from './flame-rules.ts';
import vertexShader from './shaders/flame.vert.glsl';
import fire from './shaders/flame.frag.glsl';
import warn from './shaders/fx-warn.glsl';

type Engine = NonNullable<typeof Vfx.fx>;
type Picture = { name: Motif; p: Point; q: Point; k: number; age: number; life: number };
const TAU = Math.PI * 2, { sin, cos } = Math;
const LIMIT = 768, STRIDE = 12;
const duration: Partial<Record<Motif, number>> = {
  spark: 7, fan: 54, ash: 26, brazier: 51, collect: 24, jump: 17, reeds: 34, season: 47,
  push: 20, twins: 48, pull: 48, collapse: 29, bind: 19, pop: 30, ignite: 33, clash: 38,
  compress: 45, early: 48, open: 68,
};
const copy = ({ x, z }: Point) => ({ x, z });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// 좌표는 이번 그림 안에서만 빌려 쓴다. 궤적 한 마디의 끝과 다음 마디의 시작은 같은 지면 표본을 공유한다.
class Sample { x = 0; z = 0; floorY: number | undefined; }
const scratch: Sample[] = [];
let taken = 0;
function point(x: number, z: number): Sample {
  const p = scratch[taken] ??= new Sample();
  taken++;
  p.x = x; p.z = z; p.floorY = undefined;
  return p;
}
const arc = (p: Point, r: number, angle: number) => point(p.x + r * sin(angle), p.z + r * cos(angle));
const along = (p: Point, q: Point, t: number) => point(mix(p.x, q.x, t), mix(p.z, q.z, t));
const offset = (p: Point, v: Point, f: number, s: number) => point(p.x + f*v.x - s*v.z, p.z + f*v.z + s*v.x);

function batch(engine: Engine) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  geo.setIndex([0,1,2, 0,2,3]);
  const data = new Float32Array(LIMIT * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE, 1);
  buffer.setUsage(THREE.DynamicDrawUsage);
  ['iA', 'iB', 'iC'].forEach((key, i) => geo.setAttribute(key, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  const prefix = 'precision highp float;\n#define KEEP ' + Vfx.P.KEEP + '\nuniform vec3 cameraPosition;\n';
  const material = new THREE.RawShaderMaterial({
    uniforms: engine.u, glslVersion: THREE.GLSL3, vertexShader, fragmentShader: prefix + warn + '\n' + fire,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, material);
  material.forceSinglePass = true;
  mesh.name = 'flame'; mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
  mesh.renderOrder = 4;
  // compile()만 호출하면 첫 폭발을 그릴 때 속성·유니폼 조회가 몰린다.
  // 새 버퍼의 첫 인스턴스는 폭과 길이가 모두 0이다. 한 번만 제출하고 바로 숨긴다.
  // 그리기 전에 시전했거나 취소했다면 flush()가 실제 상태를 우선한다.
  let priming = true;
  geo.instanceCount = 1;
  mesh.visible = true;
  mesh.onAfterRender = () => {
    if (!priming) return;
    priming = false;
    geo.instanceCount = 0;
    mesh.visible = false;
  };
  engine.group.add(mesh);
  let n = 0;
  function add(p: Point, y: number, mode: number, u: number, v: number, w: number, width: number,
               heat: number, alpha: number, seed = 0, soot = 0) {
    if (n === LIMIT || alpha < 0.01) return;
    let i = STRIDE * n++;
    data[i++] = p.x; data[i++] = y; data[i++] = p.z; data[i++] = mode;
    data[i++] = u; data[i++] = v; data[i++] = w; data[i++] = width;
    data[i++] = heat; data[i++] = alpha; data[i++] = seed; data[i] = soot;
  }
  function ground(p: Point) {
    if (!(p instanceof Sample)) return engine.ground(p.x, p.z);
    return p.floorY ??= engine.ground(p.x, p.z);
  }
  function sprite(mode: number, p: Point, height: number, rx: number, ry: number, heat: number, alpha = 1, rotation = 0, seed = 0, soot = 0) {
    add(p, ground(p) + height, mode, rx, ry, rotation, 0, heat, alpha, seed, soot);
  }
  function stroke(a: Point, b: Point, ya: number, yb: number, width: number, heat: number, alpha = 1) {
    add(a, ground(a) + ya, 0, b.x, ground(b) + yb, b.z, width, heat, alpha);
  }
  function ring(p: Point, radius: number, h: number, width: number, heat: number, alpha: number,
                sweep = TAU, start = 0, dashed = false) {
    const count = dashed ? 24 : radius > 1.5 ? 42 : 24;
    let a = arc(p, radius, start);
    for (let i = 1; i <= count; i++) {
      const b = arc(p, radius, start + sweep * i/count);
      if (!dashed || i % 2) stroke(a, b, h, h, width, heat, alpha);
      a = b;
    }
  }
  const glow = (p: Point, y: number, s: number, k: number) => sprite(2, p, y, s, s, 0.52, k * (engine.opts.flash ? 1 : 0.45));
  const tongue = (p: Point, h: number, w: number, k: number, seed: number, base = 0, turn = 0) =>
    sprite(1, p, base + h * 0.5, w, h * 0.5, 1.14, k, turn, seed);
  const leaf = (p: Point, y: number, s: number, rot: number, k: number, hot = 0.38) =>
    sprite(3, p, y, s * 0.52, s, hot, k, rot);
  function spray(p: Point, r: number, leaves = false) {
    const center = { ...p, y: ground(p) + 0.54 };
    engine.puffs([
      { at: 'up', art: leaves ? 'leaf' : 'spark', row: leaves ? 'fire' : 'spark', n: 24, size: [0.07,0.24],
        v: [0.34,1.3], life: [0.32,0.85], g: -11, drag: 1.6, heat: [1,0.36], stretch: leaves ? 0 : 0.4 },
      { at: 'low', art: 'smoke', row: 'soot', n: 6, size: [0.39,0.75], grow: 1.6, v: [0.44,0.86],
        life: [0.38,0.95], g: 0.8, drag: 2, heat: [0.51,0.18], alpha: 0.38 },
    ], center, r);
    engine.stamp('scorch', 'fire', p.x, p.z, r * 0.78, r * 0.78, 0, 1.55, 0.7);
    if (engine.opts.flash && engine.tierAt > 0) engine.lamp(center, 0.5, r*1.5, [1,0.21,0.045], 1.5, 0.42, 0.06);
  }
  // 칩 조각과 그을음은 시뮬레이션에서 딱 한 번 남긴다. 건너뛴 화면만큼 덧그리지 않는다.
  function advance({ name, p, q, age }: Picture) {
    if (name === 'fan' && age % 9 === 4 && age < 41) {
      const r = (age + 1) / 3;
      engine.stamp('scorch','fire',p.x + q.x*r,p.z + q.z*r,1.22,Math.max(1.22,r*0.57),Math.atan2(q.x,q.z)+Math.PI/2,1.42,0.59);
    }
    if (age) return;
    switch (name) {
      case 'twins': spray(p, 3); spray(q, 3); break;
      case 'reeds': spray(p, 1.35); break;
      case 'season': spray(p, 2.4, true); break;
      case 'pop': case 'ignite': spray(p, 2.5); break;
      case 'compress': case 'clash': spray(p, 3); break;
      case 'open': case 'early': spray(p, 5); break;
    }
  }
  function blast(p: Point, r: number, t: number, full = false, spin = 1) {
    const k = 1 - t, u = 1 - k**4, low = engine.tierAt < 2;
    ring(p, r * (0.14 + 0.86*u), 0.22, 0.06 + k*0.2, 0.98, Math.min(1,k*2));
    // 폭발의 바깥쪽은 원, 안쪽은 서로 엇갈려 말리는 불꽃잎이다.
    const count = full ? (low ? 12 : 20) : low ? 7 : 11;
    for (let i = 0; i < count; i++) {
      const a = i * TAU/count + spin * u * 0.58;
      const z = i % 2 ? 0.75 : 0.5, d = r * u * z;
      const b = arc(p, d, a), c = arc(p, d*0.48, a - spin*0.39);
      const h = r * (0.5 + 0.21*sin(i*4.1)) * Math.max(0.04, sin(Math.PI*(0.14 + t*0.86)));
      stroke(c, b, 0.18, 0.24 + h*0.4, 0.25*k, 0.86, k);
      tongue(b, h*1.5, r*0.25*k, k, i*0.37, 0.1 + t*0.63, cos(a)*0.4);
      leaf(arc(p, r*u, a+0.03), 0.35 + h*(0.8+t), r*0.061*k, a+u*spin, k, 0.78);
    }
    glow(p, 0.7, r * 1.45, k*k);
    tongue(p, r * k * (full ? 1.45 : 1), r * 0.47*k, k, 0.23);
  }
  function paint({ name, p, q, k, age, life }: Picture) {
    taken = 0;
    const t = age/life, fade = 1-t, time = engine.time, low = engine.tierAt < 2;
    switch (name) {
      case 'stock':
      case 'ember':
      case 'fuse': {
        const stock = name === 'stock', fuse = name === 'fuse';
        const a = stock ? wandTipWorld() : p;
        const foe = p as {h?: number; kind?: string};
        const h = stock ? a.y - ground(a) + 0.25 :
          (foe.h || (foe.kind && InvasionRules.KINDS[foe.kind]?.height) || 1.78) + 0.35;
        const r = stock ? 0.094 : 0.14;
        const pulse = 0.86 + 0.14*sin(time * (fuse ? 17 : 6));
        sprite(5, a, h, r*1.4, r*1.4, 0, 1);
        sprite(5, a, h, r*pulse, r*pulse, fuse ? 0.78 : 0.55);
        glow(a, h, r*3.4, 0.67);
        if (fuse) {
          ring(a, 0.78, 0.58, 0.115, k < 0.23 ? 1 : 0.74, 1, TAU*k, Math.PI, true);
          tongue(a, 0.48, 0.22, 1, 0.3, h);
        }
        break;
      }
      case 'line': {
        for (let i = -5; i < 5; i++) {
          const a = offset(p,q,0,i+0.08), b = offset(p,q,0,i+0.92), m = along(a,b,0.5);
          stroke(a,b,0.47,0.47,0.17,0.48);
          stroke(a,m,0.53,0.79,0.067,0.96);
          stroke(m,b,0.79,0.53,0.067,0.96);
          const c = offset(p,q,-4,i+0.2), d = offset(p,q,-4,i+0.8);
          stroke(c,d,0.4,0.4,0.06,0.66,0.74);
        }
        for (const s of [-5,5]) {
          for (let i = 0; i < 4; i++) stroke(offset(p,q,-i,s),offset(p,q,-i-0.62,s),0.4,0.4,0.075,0.68,0.8);
        }
        break;
      }
      case 'spark':
        sprite(5,p,1.1,0.13*fade,0.13*fade,0.85,fade);
        glow(p,1.1,0.58,fade);
        stroke(p,offset(p,q,-0.59,0),1.1,1.1,0.075*fade,0.91,fade);
        break;
      case 'ash':
        for (let i = 0; i < 12; i++) {
          const u = i / 12, v = offset(p,q,3*u,0.39*sin(Math.PI*u));
          if (age >= u*12) {
            sprite(5,v,0.28+t*0.6,0.16*fade,0.24*fade,0.18,0.8*fade,i+t,0,1);
            leaf(v,0.56+t*0.72,0.078,i+t*5,fade,0.65);
          }
        }
        break;
      case 'brazier':
      case 'bind':
        ring(p,0.62 + (name === 'bind' ? fade : 0),0.21,0.14,0.92,fade);
        if (name === 'brazier') for (let i=0; i<7; i++) tongue(arc(p,0.62,i*TAU/7 + t),1.17,0.45,fade,i);
        else glow(p,0.67,1.2,fade);
        break;
      case 'fan': {
        const heading = Math.atan2(q.x,q.z), half = Math.PI*35/180;
        const r = (age+1)/3, n = low ? 16 : 26;
        // 전진하는 흰 가장자리 뒤로 두 줄이 휘어져 식는다. 각 줄의 물결은 속도가 다르다.
        for (let row = 0; row < 3; row++) {
          const radius = r - row * 1.45;
          if (radius < 0 || radius > 14) continue;
          const alpha = [1,0.69,0.4][row], segments = row ? Math.ceil(n*0.65) : n;
          let a = arc(p,radius,heading-half);
          for (let i=1; i<=segments; i++) {
            const u = i / segments, angle = heading + half*(2*u-1);
            const b = arc(p,radius,angle), c = along(a,b,0.5);
            const j = i + row * 7, wave = sin(19*u + row - 11*time);
            const h = (1.2 + 0.44*wave + 0.42*sin(5*j+18*time)) * (0.63+0.77*sin(u*Math.PI));
            const width = Math.min(1.2,0.28+1.23*radius/segments);
            stroke(a,b,0.24,0.24,0.24,0.99-row*0.2,alpha);
            tongue(c,h+0.52,width,alpha,j*0.17,0.12,0.1*wave);
            if (!row && i%2) {
              glow(c,0.74,width*1.2,0.61);
              leaf(c,h+0.39,0.125,j-2*time,0.87,0.83);
            }
            a = b;
          }
        }
        break;
      }
      case 'jump':
      case 'collect':
      case 'collapse':
      case 'pull': {
        const to = name === 'collect' ? wandTipWorld() : q, sign = name === 'collapse' ? -1 : 1;
        const tail = (u: number) => {
          const v = along(p,to,u), sway = sin(u*Math.PI)*0.58*sign;
          v.x += sway; v.z -= sway;
          return v;
        };
        const h = (u: number) => 1.15 + 1.11*sin(u*Math.PI);
        for (let i=0; i<7; i++) {
          const u = Math.max(0,t-i*0.048), v = Math.max(0,u-0.05);
          stroke(tail(u),tail(v),h(u),h(v),0.22-i*0.026,0.99-i*0.08,1-i*0.11);
        }
        const v = tail(t);
        tongue(v,0.86,0.47,1,0.81,h(t)-0.31);
        glow(v,h(t),0.97,0.72);
        if (name === 'pull') sprite(5,q,1.16,0.51*fade+0.15,0.51*fade+0.15,1);
        break;
      }
      case 'reedPath':
      case 'leafPath':
      case 'cross': {
        const season = name === 'leafPath', clash = name === 'cross';
        const head = along(p,q,k), n = season ? 5 : 9;
        stroke(p,q,0.68,0.68,0.09,season ? 0.36 : 0.82,0.73);
        for (let i=0; i<n; i++) {
          const u = i/n, b = along(p,q,u);
          const h = 0.73 + sin(Math.PI*u)*(season ? 0.31 : 0.82);
          const s = 1-Math.abs(k-u)*3;
          if (season) leaf(b,h,0.23 + 0.094*sin(i+time*7),i%2 ? 0.95 : -0.95,0.98);
          if (s>0) tongue(b,(clash ? 2.8 : 1.25)*s,0.49,s,0.79+i,clash ? 0.03 : h-0.36);
        }
        if (k>0) glow(head,0.61,1.03,0.79);
        break;
      }
      case 'season':
      case 'reeds': {
        const season = name === 'season';
        const n = low ? 8 : 14;
        const h = (season ? 4.95 : 2.16) * Math.min(1,0.2+t*8)*fade;
        for (let i=0; i<n; i++) {
          const a = i*TAU/n + t*2.2, r = 0.61+0.48*sin(i*7.1);
          const b = arc(p,r*0.62,a), c = arc(p,r*(1+t),a+t*2);
          const y = h*(0.64+0.44*sin(i*9.2));
          stroke(b,c,0.12,y,season ? 0.13 : 0.061,0.79,fade);
          if (!low || i%2) tongue(b,y,season ? 0.59 : 0.27,fade,i*0.3,0.18,sin(a)*0.24);
          leaf(c,y+0.29+t,season ? 0.29 : 0.18,a+3.3*t,fade,season ? 0.36 : 0.68);
        }
        if (season) tongue(p,h*1.44,1.34*fade,fade,1.45);
        glow(p,0.78,1.54,fade);
        break;
      }
      case 'push': {
        const c = offset(p,q,t*12,0);
        ring(offset(c,q,-1.4,0),2,0.71,0.23,0.91,fade,1.64,Math.atan2(q.x,q.z)-0.82);
        for (let i=-3; i<=3; i++) leaf(offset(c,q,-0.7,i/2),0.76,0.23*fade,i,fade);
        break;
      }
      case 'twins':
        blast(p,3,t,false,1);
        blast(q,3,t,false,-1);
        stroke(p,q,0.39+fade,0.39+fade,0.29*fade,1,fade);
        break;
      case 'heart': {
        const beat = 0.5+0.5*cos(9*Math.PI*k*k);
        const r = (1.42 - k*0.88) * (0.93+0.13*beat), y = 1.74+beat*0.11;
        ring(p,5,0.23,0.14,0.61+0.3*k,0.95);
        // 끌려드는 홍염. 세 가닥이 서로 다른 높이로 중심을 지난다.
        for (let i=0; i<3; i++) {
          const n = low ? 12 : 20, start = i*TAU/3 + 4*k*k;
          let a = arc(p,4.78,start), h = 0.21;
          for (let j=1; j<=n; j++) {
            const u = j/n, angle = start + 2.88*u;
            const b = arc(p,mix(4.78,r*0.44,u),angle), z = mix(0.21,y,u) + sin(Math.PI*u)*0.53;
            stroke(a,b,h,z,0.035+0.18*u,0.24+0.49*u,0.97);
            if (j%4 === 1) leaf(b,z+0.14,0.2,angle,0.97);
            a=b; h=z;
          }
        }
        glow(p,y,r*2.64,1);
        sprite(4,p,y,r,r,0.9+0.16*beat);
        break;
      }
      case 'pop': case 'ignite': blast(p,2.5,t); break;
      case 'compress': case 'clash': blast(p,3,t); break;
      case 'open': case 'early': blast(p,5,t,name==='open'); break;
    }
  }
  function flush() {
    priming = false;
    geo.instanceCount = n;
    mesh.visible = n > 0;
    if (n) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, n * STRIDE);
      buffer.needsUpdate = true;
    }
    n = 0;
  }
  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    material.dispose(); // uFlow, uKeep 등 공용 엔진 소유 자원은 그대로 둔다.
  }
  return { advance, paint, flush, dispose, mesh };
}

let layer: ReturnType<typeof batch> | undefined;
const active: Picture[] = [], free: Picture[] = [];
const empty = { x: 0, z: 0 };
let dirty = false;
function prepare() {
  const engine = Vfx.fx;
  if (!layer && engine) {
    layer = Vfx.quiet(() => batch(engine));
    renderer.compile(layer.mesh, camera, scene);
  }
}
const fx: Paint = (name, p, q = p, k = 1) => {
  const life = duration[name] ?? 1;
  // 한 프레임짜리 표식은 개체를 따라가고, 폭발과 지나간 꼬리는 자리를 고정한다.
  const fixed = life > 1 && name !== 'brazier' && name !== 'bind';
  const frame = free.pop() || { name, p, q, k, age: -1, life };
  frame.name = name; frame.k = k; frame.age = -1; frame.life = life;
  frame.p = fixed ? copy(p) : p;
  frame.q = fixed ? copy(q) : q;
  active.push(frame);
};

function tick() {
  if (!active.length) return;
  prepare();
  if (!layer) { active.length = 0; return; }
  let kept = 0;
  for (const frame of active) {
    if (++frame.age >= frame.life) {
      frame.p = frame.q = empty; // 재사용 목록이 이전 교전의 적을 붙들지 않는다.
      free.push(frame);
      continue;
    }
    layer.advance(frame);
    active[kept++] = frame;
  }
  active.length = kept;
  dirty = true;
}

function draw() {
  if (!dirty || !layer) return;
  for (const frame of active) if (frame.age >= 0) layer.paint(frame);
  layer.flush();
  dirty = false;
}
function reset() {
  active.length = 0;
  dirty = false;
  layer?.flush();
}
function dispose() {
  reset();
  layer?.dispose();
  layer = undefined;
  free.length = scratch.length = taken = 0;
}
export default { fx, tick, draw, prepare, reset, dispose };
