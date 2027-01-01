// Consolidate measured checks. Run verify.mjs and browser.mjs first.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { page } from './serve.mjs';
const file=name=>new URL('evidence/'+name,import.meta.url);
const read=name=>JSON.parse(fs.readFileSync(file(name),'utf8'));
const tests=read('tests.json'), web=read('browser.json');
assert.equal(web.sha256,createHash('sha256').update(page()).digest('hex'),'HTML 변경 후 브라우저 재검 필요');
assert.ok(web.pass && web.offline && !web.errors.length && !web.external.length);
assert.equal(new Set(web.sessions.filter(s=>s.original && s.original.hash===s.again)
  .map(s=>s.index+'-'+s.smart)).size,6);
assert.deepEqual(web.sessions.filter(s=>s.touch).map(s=>[s.width,s.height]),[[390,844],[844,390]]);
const logs=fs.readFileSync(file('regression.txt'),'utf8');
for(const test of ['ci','embedded','check','enemy-sense','bestiary','bestiary-packs','field','terrain','diff','probe'])
  assert.equal(logs.split('\n').filter(s=>s===test+'=0').length,2,test);
const notes=[
  '원본 TS와 내장 규칙의 개선 OFF 전장·전술 9쌍 지문 및 종료 틱 일치',
  '인계 기준 5종과 감지·공격·휴식·추격·무리 상수 일치',
  '측면 예약 후 1회 이탈과 복귀, 오래된 이동 추정 폐기, 양 모드 돌진 예고 48틱 고정과 회피',
  '진행선 옆 착지·화염 회피, 예고 뒤 고정·횡이동 회피·수문 폐쇄 확인',
  '잔해 방어 0.32, 물 노출 1.35, 철거·근접 대기 해제와 수문 16·28·37·47 통과',
  '시야 차단·화면 밖 예고 시작 0회, 시전 취소와 횡이동으로 견제 회피',
  '좌표 고정과 재목격 확인, 예고 기준 3발·옆 통로 회피·추격 한계 취소',
  '전 종에 대해 벽 뒤 x만 바꾼 관찰 및 판단 19쌍씩 일치',
  '공격 최대 2, 첫 타 간격·단일 예약·회수와 신호 소멸 확인',
  '화재·결빙 소멸, 미끄러짐, 폐쇄 후 재개와 수색 종료 확인',
  '로컬 HTTP 3전장 양쪽 조작 6회, 동일 입력 재생 및 반대 모드 비교',
  '전 360행의 가상 30·60·120Hz 논리 지문 일치',
  '360행과 1대1 30행, 개선판 정체 0건과 시야 끊기·횡이동 무피격 비율 비교',
  '1·5·10마리 표본, 동일 입력 10회 재시작 후 초기 상태와 지문 일치',
  'Chrome PC와 세로·가로 터치 모의, 동시 조작·취소·회전·예고 화면 확인. 실기기 미검증',
  '기준판과 후보판 회귀·내장 일치, 본편 변경 없음. 브라우저 저장소·외부 요청 0'
];
const rows=notes.map((note,i)=>{
  const id='C'+String(i+1).padStart(2,'0');
  const evidence=i===15?'regression.txt':[10,14].includes(i)?'browser.json':
    i===11?'replay.json':i===12?'matrix.jsonl':i===13?'load.json':'tests.json';
  if(![10,14,15].includes(i)) assert.ok(tests[id]?.pass,id);
  return {id,status:'PASS',evidence:'lab/enemy-tactics/evidence/'+evidence,note};
});
fs.writeFileSync(file('result.json'),JSON.stringify(rows,null,2)+'\n');
