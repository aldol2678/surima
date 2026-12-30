// 단일 HTML을 입력으로 쓰는 독립 후처리. 원본이나 이미 서비스 중인 경로에 덧쓰지 않는다.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { minify_sync } from 'terser';
import { ROOT, SCRIPTS } from '../rust-core/scripts.mts';

const hash = b => createHash('sha256').update(b).digest('hex');
const info = b => ({bytes: Buffer.byteLength(b), sha256: hash(b)});
const format = 'surima-web-v1';
const paths = {icons:'webp', sheets:'webp', sounds:'mp3', physics:'wasm'};
const headers = `/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/manifest.json
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff
`;

function one(text, pattern) {
  const [found, extra] = text.matchAll(pattern);
  assert(found && !extra, '정확히 한 곳이어야 합니다. ' + pattern);
  return found;
}
function base64(text) {
  const b = Buffer.from(text,'base64');
  assert(b.length && b.toString('base64') === text, '손상된 base64');
  return b;
}

async function generate(dir) {
  const original = fs.readFileSync(join(ROOT, 'index.html'),'utf8');
  const files = {}, sheets = {}, sounds = {}, music = {}, icons = {};
  function put(name, data) {
    const path = join(dir,name);
    fs.mkdirSync(dirname(path),{recursive:true});
    fs.writeFileSync(path,data,{flag:'wx'});
  }
  function asset(kind, data, ext = paths[kind]) {
    const file = info(data);
    const url = 'assets/' + kind + '/' + file.sha256 + '.' + ext;
    if (!files[url]) {
      put(url,data);
      files[url] = file;
    }
    return url;
  }

  const block = one(original, /<script type="application\/json" id="sheet-data">([^<]+)<\/script>/g);
  const source = JSON.parse(block[1]);
  assert.equal(Object.keys(source).length,234);
  for (const [key, entry] of Object.entries(source)) {
    const [ms, text] = entry;
    assert(/^[\w-]+$/.test(key) && entry.length === 2 && Number.isSafeInteger(ms) && ms > 0, key);
    const image = base64(text);
    const {format, width, height} = await sharp(image).metadata();
    assert(format === 'webp' && width === 2*height && height > 0, key);
    sheets[key] = [ms, asset('sheets', image)];
  }
  let html = original.replace(block[1], () => JSON.stringify(sheets));

  // PC 44px·터치 32~34px의 3배와 도트 단추에 여유가 있는 160px 웹 사본.
  const png = /\{ id:'([a-z]+)',[^\n]+?icon:'(data:image\/png;base64,([\w+/=]+))'/g;
  for (const [,id,uri,text] of html.matchAll(png)) {
    const image = sharp(base64(text));
    const meta = await image.metadata();
    assert(meta.format === 'png' && meta.width === 512 && meta.height === 512);
    icons[id] = asset('icons', await image.resize(160,160).webp({lossless:true}).toBuffer());
    html = html.replace(uri, icons[id]);
  }
  assert.equal(Object.keys(icons).length,7);

  const core = one(html, /HouseWasmCore\.load\('data:application\/octet-stream;base64,([\w+/=]+)'\)/g);
  const bytes = base64(core[1]);
  assert(bytes.equals(fs.readFileSync(join(ROOT, 'house.wasm'))));
  const wasm = asset('physics', bytes);
  html = html.replace(core[0], () => `HouseWasmCore.load('${wasm}', WebAssets.physics)`);
  for (const key of ['field','battle','workshop']) {
    for (const suffix of ['64.ogg','96.m4a']) {
      const path = 'music/' + key + '-loop-' + suffix;
      music[path] = asset('music', fs.readFileSync(join(ROOT,path)),suffix.split('.')[1]);
    }
  }

  // script별 실행 순서와 전역 범위를 지킨다. base64 중첩은 웹에서 해제해 전송량과 파싱 비용을 줄인다.
  let slot = -1;
  html = html.replace(/<script src="data:application\/javascript;base64,([\w+/=]+)"><\/script>/g, (_,text) => {
    const file = slot < 0 ? 'three' : SCRIPTS[slot].file;
    slot++;
    let js = base64(text).toString('utf8');
    if (file.endsWith('.ts')) assert(js.startsWith('/* 원본은 '+file+'.'), file+' 내장 순서 오류');
    else if (file !== 'three') assert(js === fs.readFileSync(join(ROOT,file),'utf8'),file+' 내장본 불일치');
    if (file === 'src/spell-sounds.ts') {
      js = js.replace(/(\w+): '([\w+/=]+)'/g, (_,name,encoded) => {
        const mp3 = base64(encoded);
        assert.equal(mp3.toString('ascii',0,3),'ID3');
        sounds[name] = asset('sounds',mp3);
        return name + ": '" + sounds[name] + "'";
      });
      assert.equal(Object.keys(sounds).length,12);
    }
    assert(!/<\/script[\s/>]/i.test(js),file);
    return '<script>\n' + js + '\n</script>';
  });
  // 전역 이름, 실행 순서와 라이선스를 보존한다. 인라이닝, 상수 접기 등은 하지 않는다.
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (_,code) => {
    const {code: js} = minify_sync(code, {compress:false, mangle:{toplevel:false},
      format:{comments:'some', inline_script:true}});
    assert(!/<\/script[\s/>]/i.test(js));
    return '<script>' + js + '</script>';
  });
  assert.equal(slot,SCRIPTS.length);
  assert(!html.includes('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAIA'));
  const version = hash(html + JSON.stringify(music) + headers);
  const config = '<script type="application/json" id="web-assets">' + JSON.stringify({version,music}) + '</script>';
  html = html.replace('</head>', () => config + '\n  </head>');
  assert(html.includes(config));
  const manifest = {format,version,source:info(original),html:info(html),wasm,icons,sounds,music,sheets,files};
  put('index.html',html);
  put('manifest.json',JSON.stringify(manifest,null,2)+'\n');
  put('_headers',headers);
  assert.equal(hash(fs.readFileSync(join(ROOT,'index.html'))),manifest.source.sha256);
  return manifest;
}

export function validateOutput(dir) {
  const rel = relative(ROOT, dir);
  assert(rel && !rel.startsWith('..') && rel.startsWith('dist'+sep),
    '출력은 저장소의 dist/ 아래에 별도 폴더로 지정하세요');
  for (let path = dir; path !== ROOT; path = dirname(path)) {
    const stat = fs.lstatSync(path,{throwIfNoEntry:false});
    assert(!stat || stat.isDirectory(), '링크와 파일을 출력으로 쓸 수 없습니다. '+path);
  }
  if (!fs.existsSync(dir) || !fs.readdirSync(dir).length) return;
  const manifest = JSON.parse(fs.readFileSync(join(dir,'manifest.json'),'utf8'));
  assert.equal(manifest.format,format,'이 도구로 만든 출력만 교체할 수 있습니다');
  const known = new Set(['index.html','manifest.json','_headers',...Object.keys(manifest.files)]);
  for (const file of fs.readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (file.isDirectory()) continue;
    const name = relative(dir, join(file.parentPath,file.name)).split(sep).join('/');
    assert(file.isFile() && known.has(name),'출력에 다른 파일이 있습니다. '+name);
  }
}

export async function build(out) {
  const dir = resolve(out);
  validateOutput(dir);
  fs.mkdirSync(dirname(dir),{recursive:true});
  const temp = fs.mkdtempSync(dir+'.build-');
  try {
    const result = await generate(temp);
    validateOutput(dir); // 생성 도중 다른 파일이 생겼어도 덮어쓰지 않는다.
    const old = temp+'.old', replace = fs.existsSync(dir);
    if (replace) fs.renameSync(dir,old);
    try { fs.renameSync(temp,dir); }
    catch (e) { if (replace) fs.renameSync(old,dir); throw e; }
    if (replace) fs.rmSync(old,{recursive:true});
    return result;
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
}
if (import.meta.main) {
  const {values} = parseArgs({options:{out:{type:'string'}}});
  assert(values.out,'node tools/build-web.mjs --out dist/web');
  const m = await build(values.out);
  console.log(m.version, m.html.bytes+' B HTML',Object.keys(m.files).length+' assets');
}
