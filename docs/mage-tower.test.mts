/* 마탑의 치수와 자리(src/mage-tower-rules.ts) 단위 시험. 브라우저 없이: node docs/mage-tower.test.mts
   설계는 docs/PLAN_TOWER.md. 들판의 규칙(field-rules.ts)과 맞물리는 곳도 여기서 본다. */
import assert from 'node:assert';
import R from '../src/mage-tower-rules.ts';
import F from '../src/field-rules.ts';
import growth from '../src/growth.json' with { type: 'json' };
let n = 0; const test = (name: string, f: () => void) => { f(); n++; console.log('확인  ' + name); };

test('아홉 단이 24 m에서 220 m까지 이어지고, 위로 갈수록 낮고 좁다', () => {
  assert.equal(R.TIERS.length, 9); assert.equal(R.TIERS[0].y0, 24); assert.deepEqual(R.TIERS.map(t => t.y1), [52.6, 79.2, 103.9, 126.9, 148.3, 168.2, 186.7, 203.9, 219.9]);
  R.TIERS.forEach((t, i) => { if (!i) return; const b = R.TIERS[i - 1]; assert.equal(t.y0, b.y1); assert.ok(t.y1 - t.y0 < b.y1 - b.y0 && t.half < b.half); });
  assert.equal(R.TIERS[0].half * 2, 36); assert.ok(Math.abs(R.TIERS[8].half * 2 - 23.2) < 1e-9);
});
test('목은 가늘고 관은 다시 벌어지며, 꼭대기가 300 m다', () => {
  assert.ok(R.NECK.r < R.TIERS[8].half && R.CROWN.r > R.TIERS[8].half); assert.equal(R.NECK.y1, R.CROWN.y0); assert.equal(R.CROWN.y1, 270); assert.equal(R.HIGH, 300);
  assert.ok(R.ORB.y + R.ORB.r * 1.5 <= R.HIGH && R.ORB.y - R.ORB.r * 1.5 >= R.CROWN.y1); assert.ok(R.CLOUD.y0 >= R.TIERS[8].y1 && R.CLOUD.y1 <= R.CROWN.y0, '구름 띠는 고리 위, 관 아래');
});
test('탑은 걷는 땅 밖에 서고, 층계 문은 걷는 땅 안에 선다', () => {
  for (const [dx, dz] of [[0, 0], [-26, 26], [26, 26], [0, 26]]) assert.ok(F.edge(R.AT.x + dx, R.AT.z + dz) > 0);
  for (const [x, z] of R.posts()) assert.ok(F.edge(x, z) < -1, `기둥 (${x}, ${z})`);
  assert.ok(F.edge(R.GATE.x, R.STAIRS.z0) > -0.5, '큰 층계는 걷는 땅의 끝에서 시작한다');
});
test('큰 층계는 걷는 땅이 끝난 곳에서 솟고, 어디서나 산자락의 땅보다 높다. 몸이 디딤돌 속으로 들어가지 못한다', () => {
  let low = 99, near = 99; const S = R.STAIRS, feet: number[] = [];
  for (let a = R.GATE.x - S.half; a < R.GATE.x + S.half - 0.01; a += S.strip) { const start = R.foot(a, a + S.strip, F.edge); feet.push(start); assert.ok(start <= S.z0);
    for (let x = a; x <= a + S.strip; x += 0.5) { for (let z = start; z >= S.z1; z -= 0.25) low = Math.min(low, R.stairY(z) - F.groundY(x, z));
      let z = R.GATE.z; for (let i = 0; i < 400; i++) { const s = F.slide(x, z - 0.05, 0.4); if (s.z >= z - 1e-6 || Math.abs(s.x - x) > 1e-3) break; z = s.z; } near = Math.min(near, z - 0.4 - start); } }
  console.log('      띠마다 시작하는 z ' + feet.join(' ') + ', 땅과의 가장 좁은 틈 ' + low.toFixed(2) + ' m, 몸과 밑동의 가장 좁은 틈 ' + near.toFixed(2) + ' m');
  assert.ok(low > 0.25, '땅과의 틈 ' + low.toFixed(2)); assert.ok(near > 0.15, '몸과의 틈 ' + near.toFixed(2)); assert.equal(R.stairY(S.z1), R.PLINTH[2][2]); assert.equal(R.stairY(S.z0), S.flights[0][1]);
});
test('몸이 닿는 것은 층계 문의 기둥 둘뿐이다', () => {
  const posts = R.posts(); assert.equal(posts.length, 2); const list = F.solids().list;
  for (const p of posts) assert.ok(list.some((c: number[]) => c[0] === p[0] && c[1] === p[1] && c[2] === p[2]));
  assert.ok(!list.some((c: number[]) => c[1] < R.STAIRS.z0 - 1 && Math.abs(c[0] - R.GATE.x) < 30 && c[1] > R.AT.z - 30 && R.covers(c[0], c[1])), '탑과 층계에는 부딪히는 것이 없다');
  const s = F.slide(R.GATE.x - R.GATE.half + 0.2, R.GATE.z, 0.4); assert.ok(Math.hypot(s.x - posts[0][0], s.z - posts[0][1]) >= R.GATE.post + 0.39, '기둥 속에 서지 못한다');
  const mid = F.slide(R.GATE.x, R.GATE.z, 0.4); assert.ok(Math.abs(mid.x - R.GATE.x) < 1e-6 && Math.abs(mid.z - R.GATE.z) < 1e-6, '기둥 사이는 지나간다');
});
test('문기둥 사이를 마을 쪽에서 건널 때만 들어간다. 긴 블링크도 교차점을 본다', () => {
  const { x, z, half } = R.GATE, { r } = F.BODY;
  assert.ok(R.crossesGate(x,z+1,x,z,r));
  assert.ok(R.crossesGate(x-half,z+5,x+half,z-5,r));
  assert.ok(!R.crossesGate(x-half,z+1,x-half,z-1,r));
  assert.ok(!R.crossesGate(x,z-1,x,z+1,r));
  assert.ok(!R.crossesGate(x,z,x,z-1,r));
  assert.ok(!R.crossesGate(x,z+3,x,z+1,r));
  const on = R.state.on;
  try {
    R.state.on = false;
    assert.ok(!R.crossesGate(x,z+1,x,z-1,r));
  } finally { R.state.on = on; }
});
const places = R.floors.flatMap(f => R.rooms(f.level));
const sideRooms = places.filter(room => room.id !== 'hall');
test('아홉 서클마다 현재 층까지의 홀과 방만 열린다. 전체 80곳', () => {
  const levels = growth.circles.map(c => c.id);
  assert.deepEqual(levels, [1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(R.floors.map(f => f.level), levels);
  assert.deepEqual(levels.map(l => R.rooms(l).filter(r=>r.theme<=10).length), [3,3,8,8,8,9,9,9,9]);
  assert.equal(places.filter(r=>r.theme<=10).length,66);
  assert.deepEqual(levels.map(l => R.rooms(l).length), [3,3,10,10,10,11,11,11,11]);
  assert.equal(places.length, 80);
  assert.equal(new Set(places.map(p => p.level+'-'+p.id)).size, 80);
  for (const circle of levels) for (const level of levels) {
    const open = level <= circle;
    assert.equal(R.canEnter(circle,level), open);
    for (const id of ['hall','study','trial']) assert.equal(R.canEnter(circle,level,id), open);
    for (const job of growth.classes) {
      assert.equal(R.canEnter(circle,level,job.id), open && level >= job.circle,
        circle+'서클에서 '+level+'층 '+job.name);
    }
    assert.ok(!R.canEnter(circle,level,'missing'));
  }
  for (const bad of [-1,0,1.5,10,Infinity,NaN]) {
    assert.ok(!R.canEnter(bad,1) && !R.canEnter(9,bad));
    assert.deepEqual(R.rooms(bad), []);
    assert.deepEqual(R.portals(bad), []);
    assert.equal(R.roomAt(bad), undefined);
  }
});
test('층마다 홀, 수업, 시험이 따로 있고 직업의 방은 해당 서클의 마법 표와 맞는다', () => {
  assert.equal(new Set(R.floors.map(f => f.study)).size, 9);
  assert.equal(new Set(R.floors.map(f => f.name)).size, 9);
  for (const {level,name,study,spell} of R.floors) {
    const [hall,lesson,trial,...jobs] = R.rooms(level);
    assert.equal(R.roomAt(level), hall);
    assert.deepEqual([hall.id,hall.theme,hall.name], ['hall',1,name]);
    assert.deepEqual([lesson.id,lesson.theme,lesson.name,lesson.spell], ['study',10,study,spell]);
    assert.deepEqual([trial.id,trial.theme], ['trial',level===9 ? 9 : 2]);
    for (const room of R.rooms(level)) {
      assert.equal(room.level, level);
      assert.equal(R.roomAt(level,room.id), room);
      assert.ok(room.name && room.title && room.icon && room.accent);
    }
    const classes = growth.classes.filter(c => c.circle <= level);
    const spells = growth.spells.filter(s => s.class && s.circle===level);
    assert.deepEqual(jobs.map(j => j.id), classes.map(c => c.id));
    assert.deepEqual(new Set(jobs.map(j => j.job)), new Set(spells.map(s => s.class)));
    assert.deepEqual(jobs.map(j => j.title), classes.map(c => c.name));
  }
});
test('모든 주문은 해당 층 수업실 또는 직업 방에서만 강화 후보가 된다', () => {
  for (const s of growth.spells) {
    const actual=places.filter(r=>R.inLesson(r,s)).map(r=>[r.level,r.id]);
    const ids=s.class ? (s.circle>=8 ? ['study',s.class] : [s.class]) : ['study'];
    assert.deepEqual(actual,ids.map(id=>[s.circle,id]),s.name);
  }
});
test('스승의 직업 방은 전직 서클에, 두 갈래와 새 주문 전수는 6서클에 열린다', () => {
  const paths = [['meteor','tide'], ['recall','fate'], ['double','giant'], ['dreamer','abyss'], ['genesis','inkwork'], [], ['glacier','rime-seal'], ['wildfire','detonation']];
  assert.equal(R.firstRoom(''), undefined);
  assert.equal(R.firstRoom('master'), undefined);
  growth.classes.forEach(({id,circle},i) => {
    const first = R.firstRoom(id);
    assert.ok(first);
    assert.equal(first, R.roomAt(circle,id));
    assert.equal(first.theme, [3,4,5,6,7,8,11,12][i]);
    const lessons = growth.spells.filter(s => s.class===id && s.access==='mentor');
    assert.deepEqual(lessons.map(s => s.circle), [i<6 ? circle : 6]);
    const branches = growth.branches.filter(b => b.class===id);
    assert.deepEqual(branches.map(b => b.id), paths[i]);
    for (const room of places.filter(r => r.job===id)) {
      assert.equal(room.theme, first.theme);
      const available = branches.filter(b => b.circle<=room.level);
      assert.equal(R.forks(room.theme,room.level), available.length===2);
    }
  });
});
test('홀 중앙은 승급, 시험은 별도 문이다. 스승과 두 기록의 벽, 각 방의 문이 겹치지 않는다', () => {
  const { start, master, seal, door } = R.HALL, { r } = F.BODY;
  assert.equal(R.hallSpot(start.x,start.z), '');
  assert.equal(R.hallSpot(0,seal), 'promotion');
  assert.equal(R.hallSpot(0,13), 'exit');
  assert.equal(R.hallSpot(door+1,13), '');
  assert.deepEqual(R.hallMove(master.x,master.z,r), R.hallMove(master.x,master.z,r,R.roomAt(1)));
  for (const hall of places.filter(p => p.id==='hall')) {
    const {level} = hall, portals = R.portals(level);
    assert.equal(R.hallSpot(0,0,hall), 'promotion');
    assert.equal(R.hallSpot(master.x,master.z+1,hall), 'master');
    const m = R.hallMove(master.x,master.z,r,hall);
    assert.ok(Math.hypot(m.x-master.x,m.z-master.z) > r+.5);
    assert.equal(R.hallSpot(m.x,m.z,hall), 'master');
    for (const x of [-10,10]) assert.equal(R.hallSpot(x,10,hall), 'records');
    assert.deepEqual(portals.map(p => p.id), R.rooms(level).slice(1).map(p => p.id));
    for (const p of portals) {
      assert.equal(R.hallSpot(p.x,p.z,hall), p.id);
      assert.deepEqual(R.hallMove(p.x,p.z,r,hall), {x:p.x,z:p.z,door:false});
      assert.equal(R.roomAt(level,p.id)?.theme, p.theme);
      if (p.id==='flame-mage') {
        // 새 문과 오른쪽 기록의 벽을 잇는 선상의 각 상호작용 반경 끝을 검사한다.
        const dx=10.25-p.x, dz=10.25-p.z, length=Math.hypot(dx,dz);
        const spot=(d:number)=>R.hallSpot(p.x+dx*d/length,p.z+dz*d/length,hall);
        assert.equal(spot(2.779),p.id);
        assert.equal(spot(2.82),'');
        assert.equal(spot(length-2.79),'records');
      }
      for (const q of portals) if (p!==q) assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>2*2.78);
    }
    for (const p of R.portals(9)) {
      if (!R.roomAt(level,p.id)) assert.equal(R.hallSpot(p.x,p.z,hall), '');
    }
  }
});
test('모든 출발점은 비어 있고 원형 벽을 따라 걸을 때 남쪽 문에서만 나간다', () => {
  const { r } = F.BODY;
  assert.deepEqual(Array.from({length:12},(_,i)=>R.radius(i+1)), [16,16,13,13,13,13,13,13,15,13,13,13]);
  for (const room of places) {
    const {x,z} = room.id==='hall' ? R.HALL.start : R.upstairs, limit = R.radius(room.theme);
    assert.deepEqual(R.hallMove(x,z,r,room), {x,z,door:false});
    assert.equal(R.hallSpot(x,z,room), '');
    assert.equal(R.hallSpot(0,limit-2,room), 'exit');
    assert.equal(R.hallMove(0,limit-2,r,room).door, false);
    for (let i=0; i<32; i++) {
      const a = i*Math.PI/16;
      const b = R.hallMove(limit*Math.sin(a),limit*Math.cos(a),r,room);
      assert.equal(b.door, i===0);
      assert.ok(Math.abs(Math.hypot(b.x,b.z)-(limit-r-.5))<1e-6);
    }
    for (const s of [-1,1]) {
      const edge = Math.sqrt((limit-.5-r)**2-R.HALL.door**2);
      assert.equal(R.hallMove(s*R.HALL.door,edge,r,room).door, true);
      const x = s*(R.HALL.door+.1);
      assert.equal(R.hallSpot(x,limit-2,room), '');
      assert.equal(R.hallMove(x,limit,r,room).door, false);
    }
  }
});
test('직업 방의 스승 여덟 명은 이름과 대사가 있고 가까이서 말을 걸 수 있지만 몸은 통과하지 못한다', () => {
  const {x,z,reach} = R.mentor, {r} = F.BODY;
  assert.deepEqual(Object.keys(R.mentors).map(Number), [3,4,5,6,7,8,11,12]);
  assert.equal(new Set(Object.values(R.mentors).map(m => m.name)).size, 8);
  for (const room of sideRooms) {
    if (!room.job) {
      assert.equal(R.hallSpot(x,z,room), '');
      assert.deepEqual(R.hallMove(x,z,r,room), {x,z,door:false});
      continue;
    }
    const {name,greeting,advice,lesson} = R.mentors[room.theme];
    for (const text of [name,greeting,advice,lesson]) assert.ok(text.trim());
    assert.equal(R.hallSpot(x,z+reach-.01,room), 'mentor');
    assert.equal(R.hallSpot(x,z+reach+.01,room), '');
    const stop = R.hallMove(x,z,r,room);
    assert.ok(Math.hypot(stop.x-x,stop.z-z) >= r+.54-1e-6);
    assert.equal(R.hallSpot(stop.x,stop.z,room), 'mentor');
  }
});
test('홀에서 들어간 각 방의 중앙 마법진과 전시물까지 곧장 걸을 수 있다', () => {
  for (const room of sideRooms) {
    const spots = new Set<string>();
    for (let z=R.upstairs.z; z>=-4; z-=.25) {
      assert.deepEqual(R.hallMove(0,z,F.BODY.r,room), {x:0,z,door:false});
      spots.add(R.hallSpot(0,z,room));
    }
    assert.deepEqual([...spots], ['', 'center', 'relic']);
  }
});
test('각 방의 중앙 마법진과 전시물, 갈래 제단을 구분하고 받침과 화로는 뚫지 않는다', () => {
  const { r } = F.BODY;
  for (const room of sideRooms) {
    assert.ok(room.spell);
    assert.equal(R.hallSpot(0,0,room), 'center');
    assert.equal(R.hallSpot(0,-4,room), 'relic');
    const {x,z} = R.hallMove(R.relic.x,R.relic.z,r,room);
    assert.ok(Math.hypot(x-R.relic.x,z-R.relic.z) >= 2.25+r-1e-6);
    assert.equal(R.hallSpot(x,z,room), 'relic');
    for (const s of [-1,1]) {
      const sx = R.shrine.x*s, sz = R.shrine.z;
      const p = R.hallMove(sx,sz,r,room);
      if (R.forks(room.theme,room.level)) {
        assert.ok(Math.hypot(p.x-sx,p.z-sz) > 1);
        assert.equal(R.hallSpot(p.x,p.z,room), s<0 ? 'left' : 'right');
      } else {
        assert.deepEqual(p,{x:sx,z:sz,door:false});
        assert.equal(R.hallSpot(sx,sz,room), '');
      }
      if (room.theme===2) for (const [dx,dz] of [[4.9,-10.7],[4.8,-7.5]]) {
        const b = R.hallMove(s*dx,dz,r,room);
        assert.ok(Math.hypot(b.x-s*dx,b.z-dz) > .9);
      }
    }
  }
});
test('나무 목록은 그대로이고, 탑·층계·문이 덮는 자리의 나무만 그리지도 부딪히지도 않는다', () => {
  const { trees, rocks } = F.scenery(); assert.equal(trees.length, 1571); /* 첫 들판 859그루에 골짜기가 더해졌다 */ const hid = trees.filter((t: { x: number; z: number }) => R.covers(t.x, t.z));
  console.log('      가리는 나무 ' + hid.length + '그루, 그 가운데 부딪히던 것 ' + hid.filter((t: { solid?: boolean }) => t.solid).length + '그루, 바위 ' + rocks.filter((r: { x: number; z: number }) => R.covers(r.x, r.z)).length);
  assert.ok(hid.length >= 28 && hid.length < 60); assert.equal(rocks.filter((r: { x: number; z: number }) => R.covers(r.x, r.z)).length, 0);
  for (const t of hid) assert.ok(!F.solids().list.some((c: number[]) => c[0] === t.x && c[1] === t.z));
  for (const m of Object.values(F.MARKS) as { x: number; z: number }[]) assert.ok(!R.covers(m.x, m.z)); assert.ok(!R.covers(F.STALL.x, F.STALL.z) && !R.covers(F.TOWER.x, F.TOWER.z) && !R.covers(F.START.x, F.START.z));
});
test('깊이: 그리는 거리의 85%까지는 다른 물체와 같고, 그 뒤로는 끝없이 멀어져도 잘리지 않으며 차례가 지켜진다', () => {
  const near = 0.1, far = 400, plain = (d: number) => (far + near) / (far - near) - 2 * far * near / (far - near) / d;
  for (const d of [1, 30, 200, 339]) assert.ok(Math.abs(R.depth(d, near, far) - plain(d)) < 1e-12);
  let last = -2; for (const d of [0.5, 5, 100, 339, 340, 341, 399, 400, 401, 800, 2000, 20000, 1e7]) { const z = R.depth(d, near, far); assert.ok(z > last && z < 1, d + ' m → ' + z); last = z; }
  // 깊이 24비트(폰)에서 가를 수 있는 두 면의 틈: 지금 들판에서 꼭대기까지 가장 먼 곳(490 m)과 그 너머 700 m까지 5 m, 1.3 km에서 25 m
  const split = (d: number, gap: number) => (R.depth(d + gap, near, far) - R.depth(d, near, far)) / (2 / 2 ** 24);
  for (const d of [400, 490, 700]) assert.ok(split(d, 5) > 1.5, d + ' m: ' + split(d, 5).toFixed(2)); assert.ok(split(1300, 25) > 1.5, '1300 m: ' + split(1300, 25).toFixed(2));
});
test('흐림은 밑에서 60%, 꼭대기에서 35%로 멈춘다', () => { assert.equal(R.hazeCap(0), 0.6); assert.ok(Math.abs(R.hazeCap(300) - 0.35) < 1e-9); assert.ok(R.hazeCap(150) < 0.6 && R.hazeCap(150) > 0.35); assert.ok(Math.abs(R.hazeCap(900) - 0.35) < 1e-9); });
console.log(n + '가지 확인');
