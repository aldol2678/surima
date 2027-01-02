/* node docs/audit-20270101/repro/2-walk.mts — 1서클부터 9서클까지 모든 직업×갈래를 실제 규칙 함수로 밟고, 무작위 순서로도 흔든다. */
import { isDeepStrictEqual as same } from 'node:util';
import Rules from '../../../src/growth-rules.ts';
import equipment from '../../../src/equipment.json' with { type: 'json' };
import data from '../../../src/growth.json' with { type: 'json' };
const R = Rules.create(data, equipment, true);
const bad: string[] = [];
const need = (ok: unknown, text: string) => { if (!ok && !bad.includes(text)) bad.push(text); };
type G = ReturnType<typeof R.fresh>;
const keep = (g: G, where: string) => {
  const back = R.clean(JSON.parse(JSON.stringify(g)));
  need(back, '저장 검사에서 거절됨: ' + where);
  if (back) need(same(back, g), '저장했다 읽으면 달라짐: ' + where);
};
const act = (g: G, a: string, arg: any, where: string) => { const e = R.apply(g, a, arg); need(!e, where + ' → ' + e); keep(g, where); return !e; };
const grow = (g: G, level: number) => { while (R.level(g).level < level) R.apply(g, 'event', { type: 'kill', id: 'fox', n: 45 }); };
const ids = (g: G) => new Set(R.available(g).map(s => s.id));
const openTo = (job: string, branch: string | null) => data.spells.filter(s => s.access !== 'item' && (!s.class || s.class === job && (!s.branch || s.branch === branch))).map(s => s.id);

let ways = 0;
const routes: [string, string | null][] = [...data.branches.map(b => [b.class, b.id] as [string, string]), ['origin', null]];
for (const [job, branch] of routes) for (const when of job === 'origin' ? [0, 3] : [3, 4, 5]) {
  const g = R.fresh(); let w = job + '/' + branch + '@' + when;
  for (let c = 1; c < 9; c++) {
    grow(g, data.circles[c].minLevel - 1);
    need(R.apply(structuredClone(g), 'promote', branch || job), w + ' 레벨이 모자란데 승급됨 ' + (c + 1));
    grow(g, data.circles[c].minLevel);
    act(g, 'promote', c === 5 ? branch || job : undefined, w + ' ' + (c + 1) + '서클 승급');
    // 원소의 길은 다른 직업을 골라 배우기만 하고 시전하지 않은 경우도 본다
    if (g.circle === when) act(g, 'job', job === 'origin' ? 'time-mage' : job, w + ' 전직');
  }
  need(g.circle === 9 && g.job === job && g.branch === branch, w + ' 끝 상태가 다름');
  const mentor = data.spells.find(s => s.class === job && s.access === 'mentor')!;
  act(g, 'learn', mentor.id, w + ' 스승 주문');
  const a = ids(g), want = openTo(job, branch);
  need(want.every(id => a.has(id)) && a.size === want.length, w + ' 열린 주문이 다름: 모자람 ' + want.filter(id => !a.has(id)));
  grow(g, 45); need(R.level(g).left === 44, w + ' 점수 총합 ' + R.level(g).left);
  ways++;
}
console.log('끝까지 밟은 길', ways, '가지');

// 점수·상한
{ const g = R.fresh(); grow(g, 45); const s0 = R.stats(g); let n = 0;
  for (const a of data.attributes) { const h = structuredClone(g); let k = 0; while (!R.apply(h, 'stat', { key: a.key, delta: 1 })) k++; n += a.cap;
    need(k === a.cap, a.key + ' 상한 ' + k); need(Math.abs(R.stats(h)[a.key] - s0[a.key] - a.cap * a.step) < 1e-9, a.key + ' 수치'); need(R.apply(h, 'stat', { key: a.key, delta: -1 }) === '' && R.level(h).left === 44 - k + 1, a.key + ' 회수'); }
  console.log('스탯', data.attributes.length, '종, 상한 합계', n, '점 / 얻는 점수 44점'); }

// 무작위: 전직·갈래·장착·배우기·스승·승급·처치를 아무 순서로나
let seed = 7; const rnd = (n: number) => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 0) % n; };
let steps = 0, closed = 0;
for (let run = 0; run < 300; run++) {
  const g = R.fresh(); let learned = new Set<string>();
  for (let i = 0; i < 120; i++, steps++) {
    const k = rnd(10), paths = [...data.classes, ...data.branches];
    const before = JSON.stringify(g); let e = '';
    if (k < 2) grow(g, Math.min(45, R.level(g).level + 1 + rnd(5)));
    else if (k < 4) { const t = [undefined, 'origin', ...data.branches.filter(b => b.class === g.job).map(b => b.id)]; e = R.apply(g, 'promote', t[rnd(t.length)]); }
    else if (k < 6) e = R.apply(g, 'job', paths[rnd(paths.length)].id);
    else if (k === 6) { const m = data.spells.filter(s => s.access === 'mentor'); e = R.apply(g, 'learn', m[rnd(m.length)].id); }
    else if (k === 7) { const a = R.available(g); e = R.apply(g, 'slot', { slot: rnd(4), id: rnd(4) ? a[rnd(a.length)].id : null }); }
    else if (k === 8) e = R.apply(g, 'master');
    else if (!rnd(4) && g.job) { const own = R.available(g).some(s => s.class && s.class !== 'origin'); if (own) R.apply(g, 'event', { type: 'castClass' }); }
    if (e) need(JSON.stringify(g) === before, '거절된 선택이 상태를 바꿈: ' + k + ' ' + e);
    keep(g, '무작위 ' + k); for (const id of learned) need(g.learned.includes(id), '배운 마법을 잊음'); learned = new Set(g.learned);
    const a = ids(g); for (const id of g.bookSlots) need(!id || a.has(id), '잠긴 주문이 칸에 남음');
  }
  if (g.circle === 9) closed++;
}
console.log('무작위', steps, '걸음, 9서클 도달', closed, '판');
console.log(bad.length ? '문제 ' + bad.length + '\n' + bad.slice(0, 20).join('\n') : '문제 없음');
