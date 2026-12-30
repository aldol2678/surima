// 로컬 비교용. 저장소나 임의 경로를 열어 주지 않고 빌드별 배포 파일만 제공한다.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { constants, gzipSync, zstdCompressSync } from 'node:zlib';
import assert from 'node:assert/strict';

export const sha = data => createHash('sha256').update(data).digest('hex');
export const types = {
  html: 'text/html; charset=utf-8', json: 'application/json', wasm: 'application/wasm',
  webp: 'image/webp', ogg: 'audio/ogg', m4a: 'audio/mp4', mp3: 'audio/mpeg'
};

export function entry(name, raw, encoding = 'gzip') {
  const ext = name.split('.').pop();
  const zip = ['html', 'wasm', 'json'].includes(ext);
  assert(['gzip','zstd'].includes(encoding));
  const body = !zip ? raw : encoding === 'gzip' ? gzipSync(raw, {level: 6})
    : zstdCompressSync(raw,{params:{[constants.ZSTD_c_compressionLevel]:3}});
  const headers = {
    'Content-Type': types[ext],
    'Content-Length': body.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': name.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'ETag': '"' + sha(body) + '"',
    ...(zip && {'Content-Encoding': encoding})
  };
  return {raw, headers, body};
}

export function release(root, encoding = 'gzip') {
  const web = existsSync(join(root, 'manifest.json'));
  const files = new Map();
  function add(name) {
    files.set(name,entry(name,readFileSync(join(root,name)),encoding));
  }
  add('index.html');
  if (web) {
    add('manifest.json');
    const manifest = JSON.parse(files.get('manifest.json').raw);
    assert.equal(manifest.html.sha256, sha(files.get('index.html').raw));
    for (const [name, file] of Object.entries(manifest.files)) {
      assert.match(name, /^assets\/[a-z]+\/[a-f0-9]{64}\.(?:wasm|webp|ogg|m4a|mp3)$/);
      add(name);
      assert.equal(file.sha256, sha(files.get(name).raw));
    }
  } else {
    for (const song of ['field', 'workshop', 'battle'])
      for (const suffix of ['64.ogg', '96.m4a']) add('music/' + song + '-loop-' + suffix);
  }
  return {web, files, html: sha(files.get('index.html').raw)};
}

export async function serve(build, {fault, noStore = false} = {}) {
  const log = [], responses = [];
  const use = next => { build = next; };
  const server = createServer((req, res) => {
    const name = req.url.split('?')[0].slice(1) || 'index.html';
    const file = build.files.get(name);
    log.push(name);
    // 로딩 비교에서는 브라우저가 보고한 본문 길이를 서버 전송 기록과도 대조한다.
    res.once('finish', () => responses.push([name,res.statusCode,res.statusCode===200 && file ? file.body.length : 0]));
    if (!file) { res.writeHead(404); res.end(); return; }
    if (fault?.({req, res, name, file})) return;
    const {headers, body} = file;
    if (noStore && name === 'index.html') {
      res.writeHead(200, {...headers, 'Cache-Control': 'no-store'});
    } else if (req.headers['if-none-match'] === headers.ETag) {
      res.writeHead(304, {'Cache-Control': headers['Cache-Control'], ETag: headers.ETag});
      res.end();
      return;
    } else res.writeHead(200, headers);
    res.end(body);
  });
  await new Promise((resolve, reject) => server.on('error', reject).listen(0, '127.0.0.1', resolve));
  return {url: 'http://127.0.0.1:' + server.address().port + '/', log, responses, use,
    close() { server.close(); server.closeAllConnections(); }};
}
