// node docs/w1-qa/report.mjs --write  결과표 생성
// node docs/w1-qa/report.mjs          보관한 원시 행과 결과표의 일치 여부만 확인
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { lines, percent, validate } from './stats.mjs';

const dir=process.env.REPORT_DIR||import.meta.dirname;
const data=name=>join(dir,'evidence',name+'.jsonl.gz');
const write=process.argv.includes('--write');
const base='0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad';
const original='86431fc66ec9ec2170f377f4d54df47bc71b826a022edc1e2781b5388f72b62b';
const proof=JSON.parse(readFileSync(join(dir,'evidence/build-web.log'),'utf8'));
const output=[];
const fmt=(x,n=0)=>Number.isFinite(x)?x.toLocaleString('en-US',{maximumFractionDigits:n,minimumFractionDigits:n}):'—';
const pct=(a,b)=>{const v=percent(a,b);return v==null?'—':(v>0?'+':'')+fmt(v,1)+'%';};
const labels={pc:'PC',touch:'터치',new:'새 모험',resume:'이어하기',cold:'첫 방문',warm:'재방문'};
const label=key=>key.split('.').map(k=>labels[k]).join(' · ');
function table(headers,rows) {
  const make=cols=>'| '+cols.join(' | ')+' |';
  output.push(make(headers),make(headers.map((_,i)=>i?'---:':'---')),...rows.map(make),'');
}
function report(name,policy,route=false) {
  const rows=lines(data(name));
  const r=validate(rows,{full:true,route});
  assert.equal(r.revisions.A,base+' '+original);
  assert.equal(r.revisions.B.split(' ')[1],proof.web.sha256);
  assert.equal(new Set(rows.map(row=>row.chromium)).size,1);
  assert.equal(new Set(rows.map(row=>row.node)).size,1);
  const gpu=new Set();
  for (const row of rows) {
    assert.deepEqual(row.bandwidth,{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:375000});
    assert.equal(row.seed,11);
    if (row.status==='PASS') {
      const env=route?row.setup:row.measure;
      gpu.add(env.gpu);
      assert.equal(env.preset,route?'low':row.device==='pc'?'high':'medium');
      assert.equal(env.dpr,1);
      assert.deepEqual(env.size,row.device==='pc'?[1280,720]:[390,844]);
    }
    if (!route) {
      assert.equal(row.policy,policy);
      assert.equal(row.encoding,policy==='matched'?'gzip':'zstd');
      if(row.status==='PASS') {
        assert.equal(row.requests[0].encoding,row.encoding);
        assert.equal(row.requests[0].policy,policy==='matched'?'no-cache':'no-store');
        if (row.adventure==='resume') assert.equal(row.measure.save,42);
      }
    }
  }
  assert.equal(gpu.size,1);
  const groups=Object.entries(r.results);
  output.push('['+r.rows+'개 원시 행](evidence/'+name+'.jsonl.gz) · Chromium '+rows[0].chromium+
    ' · 검수 커밋 `'+r.revisions.B.slice(0,40)+'`','',
    '렌더러 `'+[...gpu][0]+'`','');
  const failures=rows.filter(r=>r.status==='FAIL');
  if(failures.length) table(['기기','조건','회차','빌드','실패 사유'],failures.map(r=>[
    labels[r.device],route?'왕복':label(r.adventure+'.'+r.cache),r.round,r.build,
    (r.reason||'').replace(/[\n|]/g,' ').slice(0,140)]));
  return groups;
}
const single=(m,n=0)=>fmt(m?.median,n);
const both=(m,n=0)=>[m?.median,m?.p95].map(v=>fmt(v,n)).join(' / ');
function comparison(groups,fields) {
  const names=Object.keys(fields);
  table(['구간',...Object.values(fields)],groups.map(([key,c])=>[label(key),...names.map(field=>
    single(c.A.metrics[field])+' → '+single(c.B.metrics[field]))]));
}
function primary(groups) {
  const times=[],bytes=[];
  for(const [key,c] of groups) {
    const [a,b]=[c.A.metrics,c.B.metrics];
    const n=[c.A,c.B].map(r=>r.ok+'/'+r.n).join(' · ');
    times.push([label(key),n,both(a.move),both(b.move),pct(a.move?.median,b.move?.median),
      pct(a.move?.p95,b.move?.p95),c.decision]);
    bytes.push([label(key),both(a.body),both(b.body),pct(a.body?.median,b.body?.median),
      single(a.wire)+' → '+single(b.wire)]);
  }
  table(['구간','성공/시도 A · B','A 중앙값 / p95 (ms)','B 중앙값 / p95 (ms)','중앙값 변화','p95 변화','판정'],times);
  table(['구간','A 본문 중앙값 / p95 (B)','B 본문 중앙값 / p95 (B)','중앙값 변화','헤더 포함 중앙값 (B)'],bytes);
  output.push('조작 가능 시점에 포인터 잠금을 확인한 PC 회차 수다. 잠금 거부 후 자유 마우스로 이동한 경우도 이동 성공에 포함했다.','');
  table(['PC 조건','A 잠금/성공','B 잠금/성공'],groups.filter(([key])=>key.startsWith('pc.')).map(([key,{A,B}])=>
    [label(key),A.locked+'/'+A.ok,B.locked+'/'+B.ok]));
}

output.push('# 필드 로딩과 반복 이동 실측','',
  'A는 #81 필드, B는 W1 웹 사본이다. 모든 화살표는 A → B 순서다. 기준 시각은 탐색 시작이며 첫 이동은 실제 입력으로 위치가 바뀐 첫 필드 렌더가 끝난 시점이다. 수치는 반올림하기 전 값으로 판정한다.','',
  '## 첫 이동','',
  '본문 중앙값 25% 이상 절감, 시간 중앙값 감소, 시간 p95 악화 5% 이내를 모두 확인한다. 재방문에서 양쪽 본문이 모두 0인 구간만 시간 두 조건으로 판정한다. 실패가 있는 구간은 실패로 표시한다. 시간·용량 통계에는 완료된 관측값을 쓰며 성공 건수 옆에 전체 시도 수를 기록한다.','');
const loading=report('load','matched');
primary(loading);
output.push('## 시작 단계별 중앙값 (ms)','',
  '다운로드는 HTML 응답 시작부터 끝까지, 스크립트는 버튼 활성 직후 CDP ScriptDuration 누적값이다. 필드 생성은 enter 전체이고 그 안의 renderer.compile 호출 시간을 따로 표시한다. 서로 겹치는 구간을 더하지 않는다.','');
comparison(loading,{fcp:'첫 표시',html:'다운로드',script:'스크립트',physics:'물리 준비',button:'단추 활성',scene:'필드 생성',shader:'셰이더'});
comparison(loading,{activation:'단추 활성→클릭',begin:'beginPlay',first:'필드 첫 렌더',afterEnter:'필드 생성 완료→조작 가능',playing:'조작 가능',firstInput:'이동 입력',applied:'좌표 변경',delay:'입력→렌더'});
output.push('## 첫 시전과 공방','',
  '누름부터는 버튼·마우스를 실제로 누른 시점, 해제부터는 게임의 release 호출, 공방 지연은 openShop 호출부터 각각 첫 렌더까지다. 최장 작업은 첫 이동 후 10초 안에 시작한 50ms 초과 작업 중 가장 긴 값이다. 시간 단위는 ms다.','');
table(['구간','누름부터 중앙값 / p95','해제부터 중앙값 / p95','공방 지연 중앙값 / p95','최장 작업 중앙값'],loading.map(([key,c])=>
  [label(key),...['castDown','castRelease','shopDelay'].map(k=>both(c.A.metrics[k])+' → '+both(c.B.metrics[k])),
  single(c.A.metrics.longest)+' → '+single(c.B.metrics.longest)]));
comparison(loading,{cast:'시전 렌더',shop:'공방 렌더',shopMusic:'공방 음악 지연',stalls:'긴 작업 수',gaps:'10초 내 프레임 간격 p95의 중앙값'});
output.push('필드 곡은 공방으로 전환하기 전에 재생을 확인한 회차만 지연을 집계한다. 재생을 관찰하지 못한 경우 0ms로 간주하지 않는다. 공방 곡 재생은 성공 조건에 포함된다.','');
table(['구간','A 필드 곡 관찰/성공','B 필드 곡 관찰/성공','beginPlay 이후 중앙값 / p95 (ms)'],
  loading.map(([key,{A,B}])=>[label(key),A.fieldPlayed+'/'+A.ok,B.fieldPlayed+'/'+B.ok,
    both(A.metrics.music)+' → '+both(B.metrics.music)]));
output.push('## 요청과 전송량 중앙값','',
  '각 시점까지 시작한 모든 요청의 압축 본문 합계다. 첫 시전이 이동 후 10초보다 늦으면 시전 시점 합계가 더 클 수 있다. 최종 합계는 공방 음악 재생 뒤 마지막 요청까지 포함한다.','');
comparison(loading,{body:'첫 이동 (B)',castBody:'첫 주문 (B)',tenBody:'이동 후 10초 (B)',shopBody:'첫 공방 (B)',allBody:'최종 (B)'});
comparison(loading,{n:'이동 전 요청',cached:'캐시·304',late:'늦은 완료',lateBody:'늦은 완료 (B)',retries:'전체 재시도',errors:'전체 오류'});

if (existsSync(data('no-store'))) {
  output.push('## 운영 응답 조건에 맞춘 보조 비교','',
    '운영 HTML에서 확인한 no-store와 zstd를 두 빌드 모두에 적용했다. 로컬 zstd 레벨은 3으로 고정했다. 운영 서버의 압축 레벨과 통신 경로는 알 수 없다. 해시 자산은 캐시를 유지한다. 위의 gzip 재검증 표본과 합산하지 않는다.','');
  primary(report('no-store','no-store'));
}

output.push('## 저화질 60초 반복 이동','',
  '기본 화질의 로딩 시험과 분리했다. 같은 시드로 마을 4m 구간을 열 번 왕복한다. 프레임 간격은 모든 완료 구간을 합산한 분포다. 긴 작업 수와 메모리, 마지막 자원 수는 회차별 중앙값이다. 힙 전후에는 각각 한 번씩 GC를 요청한다.','');
const route=report('route',null,true);
const values=route.flatMap(([key,c])=>['A','B'].map(k=>[label(key)+' '+k,c[k]]));
table(['기기','성공/시도','렌더 간격 수','중앙값 / p95 (ms)','50ms 초과 작업','힙 전 / 후 (MiB)','힙 변화 (MiB)'],
  values.map(([name,r])=>[name,r.ok+'/'+r.n,r.intervals.n,both(r.intervals,1),single(r.metrics.tasks,1),
    [r.metrics.heapBefore,r.metrics.heapAfter].map(v=>fmt(v?.median/1048576,1)).join(' / '),fmt(r.metrics.increase?.median/1048576,2)]));
table(['기기','텍스처','기하','셰이더 프로그램','지면 메시','시트 캐시','시트 요청 대기','미표시 효과'],
  values.map(([name,r])=>[name,...['textures','geometries','programs','tiles','sheets','loading','pending'].map(k=>single(r.metrics[k],1))]));
output.push('지속 증가는 마지막 네 번의 귀환에 걸쳐 해당 값이 매번 증가한 회차의 수다. 힙은 GC 후끼리 비교하며 지형 스트리밍 대기열은 두 버전 모두 없다.','');
table(['기기','왕복 시간 (ms)','최소 이동 폭 (m)','텍스처 변화','기하 변화','텍스처 지속 증가','기하 지속 증가'],
  values.map(([name,r])=>[name,single(r.metrics.duration),fmt(r.metrics.distance?.min,2),
    single(r.metrics.dTextures,1),single(r.metrics.dGeometries,1),
    ...['growingTextures','growingGeometries'].map(k=>r.metrics[k]?.sum??'—')]));
const markdown=output.join('\n');
const path=join(dir,'METRICS.md');
if(write) writeFileSync(path,markdown);
else assert(readFileSync(path,'utf8')===markdown,'집계와 METRICS.md가 다릅니다.');
console.log('PASS raw rows and totals',loading.map(([name,c])=>name+' '+c.decision).join(', '));
