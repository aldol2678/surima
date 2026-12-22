'use strict';
/* 회귀 기준값 저장소: <이름>.json(시나리오·출처·누적 해시) + <이름>.f64.br(체크포인트 원본 f64, brotli).
   - 체크포인트: 모든 조각 × 모든 필드의 f64 값. 허용 오차 1e-6으로 비교한다(합격 기준).
   - 누적 해시: 매 스텝의 상태를 이어 붙인 해시. 체크포인트 사이 스텝까지 비트가 같은지 알려 준다(참고 보고). */
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');

const TOL = 1e-6; // 기존 Rust ↔ JS 패리티 허용 오차. 느슨하게 바꾸지 말 것

// 페이지 안에서도 그대로 쓰도록 바깥 변수를 참조하지 않는다
function hashStep(h, f64) {
  const u = new Uint32Array(f64.buffer, f64.byteOffset, f64.length * 2);
  let a = h[0], b = h[1];
  for (let i = 0; i < u.length; i++) {
    a = Math.imul(a ^ u[i], 0x01000193); a = (a << 5) | (a >>> 27);
    b = Math.imul(b ^ u[i], 0x85ebca6b); b ^= b >>> 13;
  }
  h[0] = a; h[1] = b;
}
const hex = (h) => h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');

function save(name, meta, scenarios) {
  const all = [];
  let off = 0;
  const out = scenarios.map(s => ({
    ...s, points: s.points.map(p => {
      const { data, ...rest } = p;
      if (!data) return rest;
      all.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
      const r = { ...rest, off, len: data.length }; off += data.length;
      return r;
    }),
  }));
  const raw = Buffer.concat(all);
  const br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
  fs.writeFileSync(path.join(__dirname, name + '.f64.br'), br);
  fs.writeFileSync(path.join(__dirname, name + '.json'),
    '{"meta":' + JSON.stringify(meta) + ',\n"scenarios":[\n' + out.map(s => JSON.stringify(s)).join(',\n') + '\n]}\n');
  return { raw: raw.length, br: br.length };
}
function load(name) {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, name + '.json'), 'utf8'));
  const raw = zlib.brotliDecompressSync(fs.readFileSync(path.join(__dirname, name + '.f64.br')));
  const all = new Float64Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  for (const s of j.scenarios) for (const p of s.points) if (p.len) p.data = all.subarray(p.off, p.off + p.len);
  return j;
}
/* 기준값과 새 결과를 견준다. 반환: { fails, worst, values, same, total }
   fails가 비어 있어야 합격이다. same/total은 누적 해시까지 비트가 같은 지점의 수(참고). */
function compare(base, now, tol = TOL) {
  const r = { fails: [], worst: 0, values: 0, same: 0, total: 0 };
  if (base.points.length !== now.points.length) { r.fails.push(`지점 수 ${now.points.length} != 기준 ${base.points.length}`); return r; }
  base.points.forEach((b, k) => {
    const n = now.points[k], at = `${base.name} @${b.at}`;
    if (b.at !== n.at) { r.fails.push(`${at}: 지점이 다름 (${n.at})`); return; }
    if (b.hash) { r.total++; if (b.hash === n.hash) r.same++; }
    for (const [key, v] of Object.entries(b.info || {})) if (JSON.stringify(n.info[key]) !== JSON.stringify(v)) r.fails.push(`${at}: ${key} ${JSON.stringify(n.info[key])} != 기준 ${JSON.stringify(v)}`);
    if (!b.data) return;
    if (!n.data || n.data.length !== b.data.length) { r.fails.push(`${at}: 값 개수 ${n.data && n.data.length} != 기준 ${b.data.length}`); return; }
    let bad = 0, first = '';
    for (let i = 0; i < b.data.length; i++) {
      const d = Math.abs(n.data[i] - b.data[i]);
      if (d > r.worst) r.worst = d;
      if (!(d <= tol)) { if (!bad++) first = `값 ${i} (행 ${Math.floor(i / base.cols)}, 열 ${i % base.cols}): ${n.data[i]} != 기준 ${b.data[i]}`; } // NaN도 여기서 걸린다
    }
    r.values += b.data.length;
    if (bad) r.fails.push(`${at}: 1e-6 초과 ${bad}개, 처음 ${first}`);
  });
  return r;
}
module.exports = { TOL, hashStep, hex, save, load, compare };
