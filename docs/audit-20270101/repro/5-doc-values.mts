// 문서의 수치와 게임 표 비교. node docs/audit-20270101/repro/5-doc-values.mts
(globalThis as any).document = { querySelector: () => ({ content: 'forest-f06' }) };
import { readFileSync } from 'node:fs';
const F: any = (await import('../../../src/field-rules.ts')).default, B: any = (await import('../../../src/bestiary.ts')).default;
const t = JSON.parse(readFileSync(new URL('../../../src/equipment.json', import.meta.url), 'utf8'));
const doc = readFileSync(new URL('../../BESTIARY_25.md', import.meta.url), 'utf8'); let bad = 0, seen = 0;
for (const m of doc.matchAll(/^\| (\d{3}) \| ([^|]+) \| (\d+) \| (\d+) \| (\d+) \| (\d+)(?:×(\d))? \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$/gm)) {
  const k = B.byKind['isle-' + m[1]], f = F.KINDS['isle-' + m[1]]; seen++; if (!k) { console.log('도감에 없음', m[1], m[2]); bad++; continue; }
  const want = { hp: +m[5], damage: +m[6], speed: +m[8], windup: +m[9], rest: +m[10] } as any;
  for (const key in want) { const got = (f || k)[key] ?? k[key]; if (got !== want[key]) { bad++; console.log(m[1], m[2], key, '문서', want[key], '게임', got); } }
}
console.log('생물 표', seen, '종, 다른 값', bad);
for (const k of ['fox', 'horn', 'spore', 'giant']) { const f = F.KINDS[k]; console.log(k, '체력', f.hp, '피해', f.damage, '예고', f.windup, '걸음', f.speed); }
console.log('우두머리 골드', JSON.stringify(t.boss?.bosses || t.bosses || Object.keys(t)).slice(0, 700));
console.log('일반 골드', JSON.stringify((t.ordinary?.monsters || []).map((m: any) => [m.id, m.gold])), '구역', JSON.stringify(t.ordinary?.zones), '보장', t.ordinary?.guarantee);
