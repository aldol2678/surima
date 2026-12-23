/* 고른 효과음 묶음을 src/spell-sounds.ts로 적는다: node docs/sfx/import.mts <wizard-sfx-v1.zip>   (Node 22.18 이상, unzip)
   소리 파일은 한 바이트도 바꾸지 않는다. 크기와 시작점은 src/spell-sfx.ts의 MIX가 정한다. 적은 뒤에는 node rust-core/build.mts --scripts */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const SHA = 'a867d1739edc23fca892974efba7bdaa350528b2ac31fe024ff1e17318bc8e5c'; // 알돌이 고른 묶음
const NAMES = ['impact_fire', 'impact_water', 'impact_wind', 'impact_earth', 'impact_steam', 'impact_firestorm', 'impact_lava', 'cast_projectile', 'cast_blade', 'cast_whirlwind', 'cast_burst', 'cleave'];
const zip = process.argv[2]; if (!zip) { console.error('쓰는 법: node docs/sfx/import.mts <wizard-sfx-v1.zip>'); process.exit(2); }
const got = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
if (got !== SHA) { console.error('고른 묶음이 아니다: ' + got); process.exit(1); }
const rows = NAMES.map(n => `  ${n}: '${execFileSync('unzip', ['-p', zip, n + '.mp3']).toString('base64')}',`);
fs.writeFileSync(path.join(import.meta.dirname, '../../src/spell-sounds.ts'), `/* 고른 마법 효과음 12개, mp3 그대로 (만들어진 파일: docs/sfx/import.mts로 다시 만든다. 손으로 고치지 않는다)
   원본 묶음 wizard-sfx-v1.zip, SHA-256 ${SHA} */
export default {
${rows.join('\n')}
};
`);
console.log(rows.length + '개를 적었다');
