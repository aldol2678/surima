/* node docs/audit-20270101/repro/3-paths.mts
   주문 164종이 승급·전직·대마법·스승·각성의 정식 행동만으로 배워지고 칸에 장착되는지 본다 (화면 없이 규칙만). */
import Rules from '../../../src/growth-rules.ts';
import data from '../../../src/growth.json' with { type: 'json' };
import table from '../../../src/equipment.json' with { type: 'json' };
const R = Rules.create(data as any, table as any, true), got = new Map<string, string>(), bad: string[] = [];
const ok = (e: string) => { if (e) throw Error(e); };
function look(g: any, why: string) {
  for (const s of R.available(g)) {
    if (got.has(s.id)) continue;
    const c = structuredClone(g), e = R.apply(c, 'slot', { slot: 1, id: s.id });
    if (e || c.bookSlots[1] !== s.id || !R.clean(c)) bad.push(s.id + ' ' + s.name + ' 장착 또는 저장 검사 실패: ' + (e || 'clean'));
    got.set(s.id, why);
  }
}
function up(to: number, job: string | null, used: boolean) {
  const g: any = R.fresh(); g.xp10 = 160000; look(g, '1서클');
  for (let c = 2; c <= to; c++) {
    ok(R.apply(g, 'promote')); look(g, c + '서클 승급');
    if (c === 3 && job) { ok(R.apply(g, 'job', job)); look(g, job + ' 전직'); if (used) R.apply(g, 'event', { type: 'castClass' }); }
  }
  return g;
}
for (const k of data.classes) {
  const hidden = k.id === 'origin', g = up(9, hidden ? null : k.id, !hidden);
  if (hidden) { ok(g.job === 'origin' ? '' : R.apply(g, 'job', 'origin')); R.apply(g, 'master'); }
  for (const b of hidden ? [null] : data.branches.filter(b => b.class === k.id)) {
    if (b) { ok(R.apply(g, 'job', b.id)); ok(R.apply(g, 'master')); }
    look(g, (b || k).id);
  }
  for (const s of data.spells) if (s.access === 'mentor' && s.class === k.id) { ok(R.apply(g, 'learn', s.id)); look(g, '스승 전수'); }
}
const g: any = up(4, 'gravity-mage', true); R.eq.sample(g);
for (const [id, goal] of Object.entries(R.eq.goals) as any) {
  for (const a of ['equip', 'awake']) ok(R.eq.trade(g, 20, a, { id })); R.refresh(g); look(g, id + ' 각성');
  R.eq.progress(g, id, goal.target); R.refresh(g); look(g, id + ' 과제');
}
const miss = data.spells.filter(s => !got.has(s.id));
console.log('배우고 장착됨 ' + got.size + ' / ' + data.spells.length);
if (miss.length) console.log('못 배움: ' + miss.map(s => s.id + ' ' + s.name).join(', '));
for (const b of bad) console.log(b);
