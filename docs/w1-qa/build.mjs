// 실제 입력으로 연속 생성. 생성 코드와 독립적으로 HTML, 매니페스트, 파일을 다시 읽는다.
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { build } from '../../tools/build-web.mjs';
import { stage } from '../../tools/stage-web.mjs';
import { sha } from './http.mjs';
import sourceSounds from '../../src/spell-sounds.ts';

const original = fs.readFileSync('index.html','utf8');
const packet = html => JSON.parse(html.match(/id="sheet-data">([^<]+)</)[1]);
const source = packet(original);
fs.mkdirSync('dist',{recursive:true});
const root = fs.mkdtempSync('dist/w1-test-');
const dir = join(root,'site'), read = name => fs.readFileSync(join(dir,name));
const hashes = () => Object.fromEntries(fs.readdirSync(dir,{recursive:true}).sort()
  .filter(name => fs.statSync(join(dir,name)).isFile()).map(name => [name,sha(read(name))]));
try {
  await assert.rejects(build('.'));
  await assert.rejects(build('index.html'));
  await assert.rejects(build('src'));
  fs.symlinkSync(process.cwd(),join(root,'src'),'dir');
  await assert.rejects(build(join(root,'src','dist','other')));
  await build(dir);
  const first = hashes();
  const m = JSON.parse(read('manifest.json'));
  assert.equal(sha(original),m.source.sha256);
  assert.equal(m.html.sha256,first['index.html']);
  const html = read('index.html').toString();
  const config=JSON.parse(html.match(/id="web-assets">([^<]+)</)[1]);
  assert.deepEqual(config,{version:m.version,music:m.music});
  assert(html.includes('@license') && html.includes('SPDX-License-Identifier'));
  assert(!html.includes('data:application/octet-stream;base64,'));
  assert(!html.includes('data:image/png;base64,'));
  const urls = packet(html);
  assert.deepEqual(urls,m.sheets);
  assert.equal(Object.keys(source).length,234);
  assert.deepEqual(Object.keys(source),Object.keys(urls));
  for (const [key,[ms, encoded]] of Object.entries(source)) {
    const [duration, url] = urls[key];
    assert.equal(duration,ms,key);
    assert(read(url).equals(Buffer.from(encoded,'base64')),key);
    await sharp(read(url)).raw().toBuffer(); // 헤더와 실제 픽셀 디코딩을 따로 검증한다
  }
  assert.equal(Object.keys(m.icons).length,7);
  for (const [key,path] of Object.entries(m.icons)) {
    const {width,height,format} = await sharp(read(path)).metadata();
    assert.deepEqual([width,height,format],[160,160,'webp'],key);
  }
  assert.deepEqual(Object.keys(m.sounds),Object.keys(sourceSounds));
  for (const [key,url] of Object.entries(m.sounds)) {
    assert(read(url).equals(Buffer.from(sourceSounds[key],'base64')),key);
    assert(!html.includes(sourceSounds[key]));
  }
  for (const [path,url] of Object.entries(m.music)) assert(read(url).equals(fs.readFileSync(path)),path);
  assert.equal(Object.keys(m.music).length,6);
  assert(read(m.wasm).equals(fs.readFileSync('house.wasm')));
  for (const [name,file] of Object.entries(m.files)) {
    assert.equal(first[name],file.sha256,name);
    assert(name.includes('/'+file.sha256+'.') && html.includes(name), name);
    assert.equal(read(name).length,file.bytes);
  }
  assert.deepEqual(Object.keys(first).sort(),['index.html','manifest.json','_headers',...Object.keys(m.files)].sort());
  const headers = read('_headers').toString();
  assert.match(headers,/index\.html\s+Cache-Control: no-cache/);
  assert.match(headers,/assets\/\*\s+Cache-Control: public, max-age=31536000, immutable/);
  fs.writeFileSync(join(dir,'keep.txt'),'unrelated');
  await assert.rejects(build(dir),/다른 파일/);
  assert.equal(read('keep.txt').toString(),'unrelated');
  fs.unlinkSync(join(dir,'keep.txt'));
  await build(dir);
  assert.equal(sha(fs.readFileSync('index.html')),sha(original));
  assert.deepEqual(hashes(),first);
  const restored = join(root,'rollback'), next = join(root,'next');
  assert.throws(()=>stage({current:dir,out:dir}));
  assert.throws(()=>stage({current:dir,out:join(dir,'nested')}));
  assert.equal(stage({current:dir,keep:[dir],out:next}).size,Object.keys(m.files).length);
  assert.equal(sha(fs.readFileSync(join(next,'index.html'))),first['index.html']);
  stage({current:dir,out:restored,rollback:true});
  assert.equal(sha(fs.readFileSync(join(restored,'index.html'))),sha(original));
  assert(!fs.existsSync(join(restored,'manifest.json')));
  for(const path of Object.keys(m.music)) {
    for(const root of [next,restored]) assert(fs.readFileSync(join(root,path)).equals(fs.readFileSync(path)));
  }
  const bad = join(root,'broken');
  const raw = read('manifest.json');
  for (const [change, failure] of [
    [m => { delete m.files[m.wasm]; }, /복사할 파일 목록/],
    [m => { m.sheets['fire-charge'][0]++; }, /시트 키 또는 재생 시간/],
    [m => { m.version = 'wrong'; }, /HTML 버전/],
    [m => { m.source.sha256 = 'wrong'; }, /같은 빌드/]
  ]) {
    const edited = structuredClone(m);
    change(edited);
    fs.writeFileSync(join(dir,'manifest.json'), JSON.stringify(edited));
    assert.throws(()=>stage({current:dir,out:bad,rollback:true}),failure);
    assert(!fs.existsSync(bad));
    fs.writeFileSync(join(dir,'manifest.json'), raw);
  }
  fs.writeFileSync(join(dir,m.wasm),'corrupt');
  assert.throws(()=>stage({current:dir,out:bad}),/자산 불일치/);
  assert(!fs.existsSync(bad));
  console.log(JSON.stringify({source:m.source,web:m.html,version:m.version,manifest:first['manifest.json'],
    sourceGzip:gzipSync(original).length,webGzip:gzipSync(html).length,
    files:Object.keys(first).length,sheets:Object.keys(source).length,decoded:true,identical:true,stage:true,rollback:true,
    rejectedCorrupt:true,rejectedOmission:true,rejectedVersion:true,rejectedDuration:true,rejectedWrongSource:true},null,2));
} finally { fs.rmSync(root,{recursive:true,force:true}); }
