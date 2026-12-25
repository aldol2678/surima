/* 섬의 첫 25종. 기획 번호는 문자열로 두고 저장 키는 바꾸지 않는다.
 * 원형(rig)은 자세와 부품만 공유하고 공격은 skill이 결정한다. */
const beast = (id: string, name: string, region: string, habitat: string, rig: string, skill: string,
  hp: number, speed: number, radius: number, height: number, damage: number, windup: number, rest: number,
  coat: string, trim: string, loot: 'A' | 'B' | 'C' | '0') => ({
  id, key: 'isle-' + id, name, region, habitat, rig, skill, hp, speed, radius, height, damage, windup, rest,
  coat, trim, loot, sight: id === '034' ? 9 : id === '101' ? 21 : 14, notice: .8, leash: id === '101' ? 25 : 19,
  gauge: .12, firm: id === '101' ? 0 : hp > 110 ? .45 : .9,
});
const list = [
  beast('002', '축대갑충', 'valley', 'valley.h01', 'shell', 'guard', 146, 2.8, .85, 1.45, 17, 1.05, 1.9, '#445b48', '#e6af51', 'B'),
  beast('001', '물꼬리 도롱뇽', 'valley', 'valley.h02', 'newt', 'weave', 78, 4.6, .58, 1, 10, .8, 1.4, '#187f85', '#8ce4cf', 'A'),
  beast('013', '진흙달팽이', 'valley', 'valley.h05', 'snail', 'hide', 98, 1.8, .72, 1.3, 12, 1.15, 1.6, '#846138', '#b4ce70', 'B'),
  beast('003', '갈대망령', 'valley', 'valley.h02', 'reed', 'ambush', 64, 3.9, .52, 1.8, 14, .85, 1.5, '#506928', '#d3c57b', 'C'),
  beast('014', '여울왜가리', 'valley', 'valley.h04', 'wader', 'stab', 85, 3.8, .51, 2.2, 15, .96, 1.45, '#35557b', '#f2b63a', 'A'),
  beast('015', '빗등해파리', 'valley', 'valley.h05', 'bell', 'soak', 70, 2.5, .61, 1.95, 8, 1.22, 2.1, '#289bab', '#b0ffe4', 'C'),
  beast('025', '솔방울꼬리다람쥐', 'forest', 'forest.h01', 'squirrel', 'fan', 72, 4.2, .49, 1.24, 9, .95, 1.6, '#a24721', '#f4bd61', 'A'),
  beast('026', '나이테딱따구리', 'forest', 'forest.h01', 'pecker', 'volley', 70, 2.5, .5, 1.8, 13, 1.32, 1.6, '#543322', '#e24a26', 'C'),
  beast('049', '꽃가루뒤영벌', 'forest', 'forest.h02', 'bee', 'pollen', 58, 3.2, .46, 1.52, 8, .95, 1.7, '#d9971b', '#ffe882', '0'),
  beast('028', '잎날사마귀', 'forest', 'forest.h02', 'mantis', 'twin', 127, 4.1, .66, 1.8, 14, .85, 2.1, '#3c872d', '#c5ed65', 'A'),
  beast('029', '수렁망둑', 'wetland', 'wetland.h01', 'goby', 'hop', 80, 3.9, .63, 1.05, 14, .8, 1.3, '#806343', '#c6bb75', 'A'),
  beast('057', '이끼빗새우', 'wetland', 'wetland.h02', 'shrimp', 'cover', 102, 3.3, .64, 1.22, 13, .93, 1.5, '#546b43', '#e67d55', 'B'),
  beast('031', '서판물나방', 'wetland', 'wetland.h04', 'moth', 'veil', 66, 3.2, .66, 1.83, 11, 1.22, 1.8, '#32576a', '#a5dbbc', 'C'),
  beast('058', '석환멍게', 'wetland', 'wetland.h02', 'siphon', 'jet', 156, 0, .92, 1.75, 13, 1.34, 2.1, '#916951', '#fddc8b', 'C'),
  beast('018', '볕무리정령', 'canyon', 'canyon.h02', 'halo', 'mirage', 80, 3.2, .66, 1.92, 13, 1.15, 1.65, '#d98c26', '#ffe891', 'C'),
  beast('034', '금맥박쥐', 'canyon', 'canyon.h02', 'bat', 'echo', 91, 3.5, .58, 1.82, 16, 1.1, 1.75, '#43303c', '#f3b834', 'A'),
  beast('064', '석굴망치새', 'canyon', 'canyon.h03', 'pecker', 'fall', 94, 2.8, .58, 1.93, 17, 1.24, 1.85, '#65574d', '#f07842', 'C'),
  beast('066', '녹동사마귀', 'canyon', 'canyon.h03', 'mantis', 'parry', 140, 3.2, .72, 1.85, 19, 1, 1.85, '#22615a', '#d59053', 'B'),
  beast('022', '풍차뿔산양', 'wind', 'wind.h02', 'goat', 'bound', 139, 4.2, .78, 1.85, 19, 1.13, 1.8, '#55778d', '#e5cf96', 'B'),
  beast('044', '별먼지박쥐', 'wind', 'wind.h05', 'bat', 'comet', 88, 4, .58, 1.81, 17, 1.08, 1.7, '#39335c', '#9be6ff', 'A'),
  beast('070', '얼음썰매물범', 'frost', 'frost.h04', 'seal', 'skid', 122, 3.6, .74, 1.16, 18, 1.12, 1.95, '#5c8cac', '#b9ebfa', 'A'),
  beast('074', '서리거울나방', 'frost', 'frost.h03', 'moth', 'mirror', 91, 3.9, .74, 1.98, 15, 1.18, 1.8, '#4870ae', '#bfeffe', 'C'),
  beast('045', '재망토나방', 'volcanic', 'volcanic.h01', 'moth', 'ash', 90, 4.1, .73, 1.84, 17, 1.02, 1.66, '#554543', '#f48a47', 'C'),
  beast('087', '탄뿔사슴', 'volcanic', 'volcanic.h01', 'stag', 'ember', 148, 4.35, .85, 2.15, 21, 1.28, 1.86, '#543224', '#ffa24d', 'B'),
  beast('101', '제방의 늪왕', 'valley', 'valley.h01', 'toad', 'breach', 690, 3.25, 1.48, 2.9, 26, 1.5, 2.45, '#436353', '#f2c65d', '0'),
];
export type Species = typeof list[number];
const byKind: Record<string, Species> = Object.fromEntries(list.map(b => [b.key, b]));
const eyes = Object.fromEntries(list.map(b => [b.key, { sight: b.sight, view: b.skill === 'echo' ? 240 : 130, eye: b.height * .7 }]));
const lootKind = { A: 'fox', B: 'horn', C: 'spore', '0': '' };
// 무리의 순서가 바뀌어도 좌표와 원래 재료가 일치하는 자리만 바꾼다.
const swaps: [number, number, number, string][] = [
  [-29,386,0,'002'], [26,408,0,'003'], [26,408,2,'001'],
  [-8,530,0,'013'],
];
function valley(x: number, z: number, original: string[], rain: boolean) {
  const kinds = original.slice();
  for (const [px,pz,slot,id] of swaps) {
    if (x !== px || z !== pz) continue;
    const b = byKind['isle-' + id];
    if (original[slot] === lootKind[b.loot]) kinds[slot] = b.key;
  }
  // 다리 물가의 C 한 자리와 못가의 A 한 자리를 교환한다. 두 무리 합계는 같다.
  if (x === 24 && z === 503 && original[1] === 'spore') kinds[1] = 'isle-014';
  if (x === -8 && z === 530 && original[2] === 'fox') kinds[2] = rain ? 'isle-015' : 'spore';
  return kinds;
}
// 분신은 대상 목록에 넣지 않는다. 엄폐·정면 방어는 직접 공격에도 최소 피해가 남는다.
function power(f: { kind: string; x: number; z: number; face: number; act: string; shell?: number; exposed?: number; covered?: boolean }, x: number, z: number, prop?: string) {
  const b = byKind[f.kind]; if (!b) return 1;
  const a = b.skill, front = Math.cos(Math.atan2(x - f.x, z - f.z) - f.face) > .42;
  if (f.act === 'stun') return 1.55;
  if (a === 'hide' && (f.shell || 0) > 0) return .28;
  if (a === 'cover' && !f.covered) return 1.35;
  if (a === 'guard' || a === 'parry' || a === 'cover' || a === 'breach') {
    if (f.act === 'rest' || !front || (f.exposed || 0) > 0) return 1.35;
    return a === 'breach' ? .76 : .32;
  }
  if (prop === 'wind' && ['ambush','veil','ash'].includes(a) || prop === 'water' && ['mirage','mirror','ember'].includes(a)) return 1.4;
  return 1;
}
function center(b: Species) {
  return b.height * (['bee','pecker','bell','bat','halo','reed','moth'].includes(b.rig) ? .63 :
    ['snail','shell','toad','goby','seal','shrimp','newt'].includes(b.rig) ? .34 : .46);
}
const arena = { x:0, z:76, distance:8, radius:19 };
export default { arena, center, list, byKind, eyes, lootKind, valley, power };
