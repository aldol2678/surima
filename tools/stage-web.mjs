// 정적 호스트가 디렉터리 전체를 교체할 때 쓸 로컬 준비 도구. 서버에 접속하지 않는다.
// build:web은 매번 독립 출력이다. 여기서는 명시한 버전들의 해시 파일만 추가로 보존한다.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from '../rust-core/scripts.mts';
import { validateOutput } from './build-web.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
function read(root, name) {
  const file = join(root,name);
  assert(fs.lstatSync(file).isFile() && fs.realpathSync(file) === file, '일반 파일만 읽습니다. '+name);
  return fs.readFileSync(file);
}

function release(root) {
  const raw = read(root,'manifest.json'), m = JSON.parse(raw);
  assert.equal(m.format,'surima-web-v1');
  const html = read(root,'index.html'), headers = read(root,'_headers');
  assert.equal(hash(html),m.html.sha256);
  assert.equal(html.length,m.html.bytes);
  const tag = '<script type="application/json" id="web-assets">'+JSON.stringify({version:m.version,music:m.music})+'</script>\n  ';
  const text = html.toString();
  assert(text.includes(tag),'HTML 버전 또는 음악 경로 불일치');
  assert.equal(hash(text.replace(tag,'')+JSON.stringify(m.music)+headers),m.version,'버전 불일치');
  // 목록에서 한 줄만 사라져도 열린 탭이 이후에 요청할 파일이 빠진다.
  // 새 버전과 보관할 모든 버전에서 HTML · 키 목록 · 복사 대상을 각각 대조한다.
  const refs = new Set(text.match(/assets\/[a-z]+\/[a-f0-9]{64}\.\w+/g));
  const keys = new Set([m.wasm, ...Object.values(m.icons), ...Object.values(m.sounds),
    ...Object.values(m.music), ...Object.values(m.sheets).map(([,url])=>url)]);
  assert.deepEqual(refs, keys, 'HTML과 자산 경로 불일치');
  assert.deepEqual(refs, new Set(Object.keys(m.files)), '복사할 파일 목록 불일치');
  const sheets = JSON.parse(text.match(/id="sheet-data">([^<]+)</)?.[1] ?? 'null');
  assert.deepEqual(sheets, m.sheets, '시트 키 또는 재생 시간 불일치');
  return {root, raw, m, html, headers};
}

export function stage({current, keep=[], out, rollback=false}) {
  const dir = resolve(out);
  assert(!fs.existsSync(dir),'새 출력 경로가 필요합니다');
  validateOutput(dir);
  const releases = [current,...keep].map(name => release(resolve(name)));
  assert(!releases.some(r=>dir.startsWith(r.root+sep)),'기존 빌드 안에 출력할 수 없습니다');
  const {raw,m,html,headers} = releases[0];
  fs.mkdirSync(dirname(dir),{recursive:true});
  const temp = fs.mkdtempSync(dir+'.stage-'), paths = new Set();
  function put(name,data) {
    const path = join(temp,name);
    fs.mkdirSync(dirname(path),{recursive:true});
    fs.writeFileSync(path,data,{flag:'wx'});
  }
  try {
    for (const r of releases) for (const [name,file] of Object.entries(r.m.files)) {
      const digest = /^assets\/(?:physics|music|sounds|sheets|icons)\/([a-f0-9]{64})\.(?:wasm|m4a|ogg|mp3|webp)$/.exec(name)?.[1];
      assert(digest && digest === file.sha256, '잘못된 자산 경로 '+name);
      const data = read(r.root,name);
      assert(data.length===file.bytes && hash(data)===digest, '자산 불일치 '+name);
      if (!paths.has(name)) put(name,data);
      paths.add(name);
    }
    // 기존 단일 HTML을 열어 둔 탭도 공방 등에서 나중에 음악을 요청한다.
    for (const key of ['field','battle','workshop']) for (const suffix of ['64.ogg','96.m4a']) {
      const name = 'music/'+key+'-loop-'+suffix;
      assert(paths.has(m.music[name]));
      put(name,read(temp,m.music[name]));
    }
    put('_headers',headers);
    if (rollback) {
      const single = read(ROOT,'index.html');
      assert.equal(hash(single),m.source.sha256,'같은 빌드의 단일 HTML이 필요합니다');
      put('index.html',single);
    } else {
      put('manifest.json',raw);
      put('index.html',html);
    }
    fs.renameSync(temp,dir);
    return paths;
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
}

if (import.meta.main) {
  const {values} = parseArgs({options:{
    current:{type:'string',default:'dist/web'}, keep:{type:'string',multiple:true},
    out:{type:'string'}, rollback:{type:'boolean'}
  }});
  assert(values.out,'node tools/stage-web.mjs --out dist/staged [--keep dist/previous] [--rollback]');
  console.log('로컬 출력',values.out,stage(values).size,'개 해시 자산');
}
