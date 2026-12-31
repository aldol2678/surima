/* node docs/flame.test.mts — 실제 주문표의 피해, 같은 60 Hz 전투 규칙. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fire, { type Foe, type Point, type Cast } from '../src/flame-rules.ts';
import growth from '../src/growth.json' with { type: 'json' };

const foe = (id: number, x = 0, z = -6): Foe => ({ id, x, z, wet: 0 });
const aim = (id: number, target: Foe | null, at: Point = target || {x:0,z:-6}): Cast => ({
  id, from: {x:0,z:0}, at, dir: {x:0,z:-1}, target, side: 1,
  damage: growth.spells.find(s => s.id === 's'+id)!.damage
});
function fight(...foes: Foe[]) {
  let clock = 0;
  const hits: number[][] = [], steps: number[][] = [], burns: Foe[] = [], fx: string[] = [], casts = new Set<Cast>();
  const env = {
    foes: () => foes.filter(f => !f.dead),
    hit(f: Foe,n: number,id: number,a: Cast) { hits.push([clock,id,f.id,n]); casts.add(a); },
    clear: (_: Point, __: Point) => true, water: (_: Point, __: Point) => false,
    boss: (f: Foe) => f.id === 99, step: (x: number,z: number) => steps.push([x,z]),
    push(f: Foe, x: number,z: number) { f.x += x; f.z += z; },
    burn: (f: Foe) => burns.push(f), fx: (what: string) => fx.push(what),
  };
  const rule = Fire.create(env);
  const tick = (n: number) => { while(n-- > 0) { clock++; rule.tick(); } };
  function cast(id: number, target: Foe | null = null, at?: Point) {
    const action = aim(id,target,at);
    assert.equal(rule.check(action),'','시전 전 '+id);
    assert.ok(rule.cast(action), '시전 확정 '+id);
  }
  const fuse = (f: Foe) => { rule.seed(f); cast(192,f); };
  const reject = (id: number, f: Foe | null = null, at?: Point) => {
    assert.ok(rule.check(aim(id,f,at)), '거절 사유 '+id);
    assert.equal(rule.cast(aim(id,f,at)),false);
  };
  return { ...rule, cast, tick, reject, fuse, foes, env, hits, steps, burns, fx, casts };
}

test('181 · 186 — 직선 첫 충돌, 물기와 보관분, 직접타와 연소 없음', () => {
  const a = foe(1), b = foe(2,0,-7), f = fight(b,a);
  a.wet = 1;
  f.cast(181); f.tick(36);
  assert.equal(a.wet,0); assert.equal(f.mark(a),null); assert.equal(f.mark(b),null);
  f.cast(181); f.tick(36); assert.equal(f.mark(a),'ember');
  f.cast(186,a); assert.equal(f.mark(a),null);
  f.cast(181); f.tick(36); f.reject(186,a); // 마른 적은 보관분 유지
  a.wet = 2; f.tick(1); assert.equal(f.mark(a),null);
  f.cast(181); f.tick(36);
  assert.equal(a.wet,0); assert.equal(f.mark(a),'ember');
  f.cast(186,a); f.fuse(b); f.reject(186,b);
  assert.equal(f.mark(b),'fuse');
  assert.deepEqual(f.hits,[]); assert.deepEqual(f.burns,[]);
  assert.ok(f.fx.includes('stock') && f.fx.includes('spark'));
});
test('181 — 시야, 갱신 후 8초, 시전자와 개체 세대 격리', () => {
  const a = foe(1), f = fight(a);
  f.env.clear = (_,b) => b.z > -4;
  f.cast(181); f.tick(36); assert.equal(f.mark(a),null);
  f.seed(a); f.tick(479); f.seed(a); f.tick(479);
  assert.equal(f.mark(a),'ember'); assert.equal(fight(a).mark(a),null);
  f.tick(1); assert.equal(f.mark(a),null);
  f.seed(a); const fresh = f.foes[0] = foe(1); f.tick(1);
  assert.equal(f.mark(fresh),null); assert.equal(f.mark(a),null);
});
test('182 · 184 — 불씨 소모, 폭발 상한, 화롯불만 연소', () => {
  const a = foe(1), f = fight(a,foe(2,1),foe(3,-1),foe(4,1.2),foe(5,-2),foe(6,3));
  f.reject(182,a); f.reject(184,a);
  f.seed(a); f.cast(182,a);
  assert.equal(f.mark(a),null); assert.deepEqual(f.hits,[1,2,3,4].map(i=>[0,182,i,42]));
  assert.deepEqual(f.burns,[]);
  f.seed(a); f.cast(184,a); f.reject(184,a);
  assert.equal(f.mark(a),null); assert.deepEqual(f.hits.at(-1),[0,184,1,24]);
  assert.deepEqual(f.burns,[a]); assert.ok(f.fx.includes('pop') && f.fx.includes('brazier'));
});
test('183 — 기본 오른쪽, 왼쪽 입력 우선, 피해 없음', () => {
  const f = fight(); f.cast(183);
  Fire.create(f.env).cast({...aim(183,null),side:-1});
  assert.equal(f.steps[0][0],3); assert.equal(f.steps[1][0],-3);
  assert.equal(f.hits.length,0); assert.ok(f.fx.includes('ash'));
});
test('185 — 42틱에 부채 끝 도달, 범위 밖·가림 제외, 건조와 표식 분리', () => {
  const a = foe(1), b = foe(2,0,-14), c = foe(3,6), d = foe(4,0,-4), f = fight(a,b,c,d);
  d.wet = 1;
  f.env.clear = (_,q) => q !== a;
  f.cast(185); f.tick(41);
  assert.deepEqual(f.hits,[[12,185,4,48]]); assert.equal(f.mark(d),null); assert.equal(d.wet,0);
  f.tick(1); assert.deepEqual(f.hits[1],[42,185,2,48]); assert.equal(f.mark(b),'ember'); assert.equal(f.casts.size,1);
  assert.equal(f.burns.length,0); assert.ok(f.fx.includes('fan'));
});
test('185 — 이동 중 앞면 통과, 한 시전 6명과 한 명당 1회', () => {
  const a = foe(1,0,-4.4), f = fight(a,...Array.from({length:8},(_,i)=>foe(i+2,0,-5-i)));
  f.cast(185); f.tick(13); a.z = -4.2; f.tick(1); a.z = -6; f.tick(28);
  assert.deepEqual(f.hits.map(h=>h[2]),[1,2,3,4,5,6]);
});
test('187 · 188 — 동거리, 닿은 선분, 물길, 교체와 만료', () => {
  const a = foe(1), b = foe(2,0,-7), c = foe(3,1), f = fight(a,c,b);
  f.seed(a); f.cast(187,a); assert.equal(f.mark(b),'ember');
  f.wet(b); f.seed(a);
  f.cast(188,null,{x:0,z:-6.5});
  f.cast(187,a); assert.deepEqual(f.hits,[[0,187,2,26],[0,187,3,26]]);
  f.seed(a); f.reject(187,a); assert.equal(f.mark(a),'ember');
  f.cast(188,null,{x:0,z:-11});
  f.env.water = (_,q) => q === b; f.reject(187,a); f.env.water = () => false;
  f.cast(187,a); assert.equal(f.mark(b),'ember');
  f.cast(188,null,{x:0,z:-6.5}); f.tick(600);
  f.seed(a); f.cast(187,a); assert.equal(f.mark(b),'ember');
  assert.ok(f.fx.includes('line') && f.fx.includes('jump'));
});
test('189 — 순환 배치에서 중복 없는 18틱 전파, 경로 단절과 선점', () => {
  const a = foe(1), b = foe(2,1), c = foe(3,1,-5), d = foe(4,0,-5);
  const f = fight(a,d,b,c);
  f.reject(189); f.seed(a); f.cast(189); f.tick(90);
  assert.deepEqual(f.hits,[1,2,3,4].map((id,i)=>[i*18,189,id,38]));
  assert.equal(f.mark(d),'ember'); assert.equal(f.mark(a),null);
  const g = fight(a,b,c);
  g.seed(a); g.cast(189); g.tick(17); g.seed(b); g.tick(60);
  assert.equal(g.hits.length,1); assert.equal(g.mark(a),'ember');
  g.wet(b); g.cast(189); g.tick(1); g.env.clear=()=>false; g.tick(30);
  assert.equal(g.hits.length,2);
  assert.ok(f.fx.includes('reedPath') && f.fx.includes('reeds'));
});
test('190 — 좌우 각각 한 불씨, 한쪽 차단이면 중앙 폭발 취소', () => {
  const a = foe(1,-2), b = foe(2,2), f = fight(a,b);
  f.seed(a); f.reject(190); assert.equal(f.mark(a),'ember');
  f.seed(b); f.cast(190); f.tick(35); assert.equal(f.hits.length,0);
  f.tick(1); assert.deepEqual(f.hits,[[36,190,1,104],[36,190,2,104]]);
  for(const side of [-1,1]) {
    const g = fight(a,b); g.seed(a); g.seed(b); g.cast(190); g.tick(18);
    g.env.water=p=>p.x*side>0; g.tick(18);
    assert.equal(g.hits.length,0); assert.equal(g.mark(a),null); assert.equal(g.mark(b),null);
  }
  assert.ok(f.fx.includes('cross') && f.fx.includes('clash'));
});
test('191 — 방화선의 시전자 쪽 폭 10·깊이 4 경계와 옆을 구분, 예고 뒤 젖으면 종료', () => {
  const a = foe(1,0,-4), b = foe(2,0,-9), c = foe(3,1,-9), d = foe(4,2,-9);
  const f = fight(a,b,c,d);
  f.cast(188,null,{x:0,z:-8}); f.seed(a); f.reject(191);
  f.seed(b); f.cast(191); f.tick(35);
  assert.equal(f.hits.length,0); f.tick(16); d.wet=1; f.tick(30);
  assert.deepEqual(f.hits,[[36,191,2,245],[51,191,3,245]]); assert.equal(f.mark(a),'ember');
  assert.ok(f.fx.includes('leafPath') && f.fx.includes('season'));
  a.x=5; f.reject(191); a.x=5.01; f.cast(191); f.tick(36);
  assert.deepEqual(f.hits.at(-1),[117,191,1,245]);
});
test('192 — 수동 기폭과 자동 만료의 단일 토큰, 죽음·물·교전 종료', () => {
  for(const mode of ['early','expiry','wet','death','leave']) {
    const a = foe(1), f = fight(a);
    f.reject(192,a); f.fuse(a); f.seed(a); f.reject(192,a);
    assert.equal(f.mark(a),'fuse'); f.tick(359); assert.equal(f.hits.length,0);
    if(mode==='early') f.cast(182,a);
    if(mode==='expiry') f.reject(182,foe(2));
    if(mode==='wet') a.wet=0.1;
    if(mode==='death') a.dead=true;
    if(mode==='leave') f.foes.length=0;
    f.tick(60); f.reject(182,a);
    assert.deepEqual(f.hits,mode==='early'?[[359,192,1,64]]:mode==='expiry'?[[360,192,1,64]]:[]);
    assert.equal(f.mark(a),null);
  }
});
test('193 — 표식 없는 적과 보스는 그대로, 심지 만료 시 이동한 위치에서 폭발', () => {
  const a = foe(1), b = foe(99), c = foe(3,0,-10), f = fight(a,b,c);
  f.seed(b); f.fuse(a); f.tick(180); f.cast(193);
  assert.equal(a.z,-9); assert.equal(b.z,-6); assert.equal(c.z,-10);
  f.tick(180); assert.deepEqual(f.hits,[[180,193,1,28],[360,192,1,64],[360,192,3,64]]);
  assert.ok(f.fx.includes('push'));
});
test('194 — 한쪽이 없으면 미소비, 교집합은 한 번만 맞고 자동 폭발 소멸', () => {
  const a = foe(1,-1.5), b = foe(2,1.5), c = foe(3), f = fight(a,b,c);
  f.fuse(a); f.reject(194,a); assert.equal(f.mark(a),'fuse');
  f.fuse(b); assert.equal(f.check(aim(194,a)),'');
  b.wet=1; f.reject(194,a); assert.equal(f.mark(a),'fuse');
  f.tick(1); b.wet=0; f.fuse(b);
  f.cast(194,a); f.tick(400);
  assert.deepEqual(f.hits,[1,2,3].map(id=>[1,194,id,105]));
  assert.equal(f.fx.filter(k=>k==='twins').length,1);
});
test('195 — 거리순 1~3개, 심지 제외, 떠나도 48틱에 고정점 폭발', () => {
  for(let n=1;n<=4;n++) {
    const a=foe(1), b=foe(2), c=foe(3), d=foe(4), f=fight(a,b,c,d,foe(5));
    f.fuse(f.foes[4]); f.reject(195);
    f.foes.slice(0,n).forEach(f.seed); f.cast(195); a.x=5; f.tick(48);
    assert.deepEqual(f.hits,[2,3,4,5].map(id=>[48,195,id,[0,65,100,135,135][n]]));
    assert.equal(f.mark(a),null); assert.equal(f.mark(f.foes[4]),'fuse');
    assert.equal(f.mark(d),n===4?'ember':null);
  }
});
test('196 — 18틱 전 재입력 무시, 조기와 120틱 자동, 원래 표적 사망과 반복 입력', () => {
  for(const early of [true,false]) {
    const a=foe(1), b=foe(2,0,-14), c=foe(3), f=fight(a,b,c);
    f.reject(196); f.fuse(a); f.fuse(b); f.cast(196); f.reject(196);
    assert.ok(f.heart()); assert.equal(f.mark(b),null);
    a.dead=true; f.tick(17); f.trigger(); assert.equal(f.hits.length,0);
    f.tick(early?1:103); f.trigger(); f.trigger(); f.tick(420);
    assert.equal(f.heart(),false);
    assert.deepEqual(f.hits,[[early?18:120,196,3,early?220:360]]);
    assert.ok(f.fx.includes(early?'early':'open'));
  }
});
