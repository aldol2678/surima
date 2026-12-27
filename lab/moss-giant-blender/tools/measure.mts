/* 두 거인을 잰다: node lab/moss-giant-blender/tools/measure.mts
   그리기 횟수와 삼각형은 본편을 연 채 renderer.info로, 용량은 본편 index.html을 메모리 안에서 고쳐 본 크기로 센다. 파일은 고치지 않는다 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { stage, LAB, GLB, READ } from './stage.mts';
/* 본편 페이지 안에만 있는 이름들 */
declare const GiantView: any;
const glb = fs.readFileSync(GLB), kb = (n: number) => (n > 0 ? '+' : '') + (n / 1000).toFixed(1) + ' KB';

const { p, close } = await stage({ width: 640, height: 640 });
const r = await p.evaluate(() => {
  const w = window as any, { slots, nb, old } = w.G, NAMES = ['giantBody', 'giantHead', 'giantArm', 'giantFist', 'giantLeg', 'giantLeg'], o = { yaw: 0.42, far: 13.4, y: 2.4, at: 3.15, blind: true };
  const pull = (i: number) => { const q = old.getGeometryRangeAt(old.getGeometryIdAt(slots[i])), g = old.geometry, n = new THREE.BufferGeometry(); n.setAttribute('position', new THREE.BufferAttribute(g.attributes.position.array.slice(q.vertexStart * 3, (q.vertexStart + q.vertexCount) * 3), 3)); n.setIndex([...g.index.array.slice(q.indexStart, q.indexStart + q.indexCount)].map((x: number) => x - q.vertexStart)); return n; };
  const was = NAMES.map((_, i) => pull(i)), now = NAMES.map(n => w.made[n]), f1 = (x: number) => +x.toFixed(2);
  const parts = NAMES.slice(0, 5).map((name, i) => { const a: any = { 부위: name }; for (const [k, g] of [['지금', was[i]], ['블렌더', now[i]]] as any) { g.computeBoundingBox(); const b = g.boundingBox; a[k + ' 삼각형'] = g.index.count / 3; a[k + ' 꼭짓점'] = g.attributes.position.count; a[k + ' x'] = f1(b.min.x) + '~' + f1(b.max.x); a[k + ' y'] = f1(b.min.y) + '~' + f1(b.max.y); a[k + ' z'] = f1(b.min.z) + '~' + f1(b.max.z); } return a; });
  /* 새와 꽃의 자리 바로 위에서 내려다본 겉의 높이. 0이면 딱 붙고, +면 자리가 겉에서 뜬다 */
  const ray = new THREE.Raycaster(), D = new THREE.Vector3(0, -1, 0), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), gap = (g: any, [, x, y, z]: number[]) => { const h = ray.set(new THREE.Vector3(x, y + 0.7, z), D), hit = h ?? ray.intersectObject(new THREE.Mesh(g, mat)); return hit.length ? f1(y - hit[0].point.y) : null; };
  const seat = (list: number[][] | undefined) => list && { 지금: list.map(q => gap(was[q[0]], q)), 블렌더: list.map(q => gap(now[q[0]], q)) };
  w.place(GiantView.STAND); w.wear(false); nb.visible = false; const base = w.shoot(o); for (const i of slots) old.setVisibleAt(i, false); const none = w.shoot(o);
  /* 본편에 넣는 방식 그대로: 사냥감 묶음에 새 모양을 더하고, 같은 여섯 자리가 그것을 가리키게 한다 */
  const G = Object.values(w.made) as any[], g = old.geometry, room = [g.attributes.position.count, g.index.count]; old.setGeometrySize(room[0] + G.reduce((n, q) => n + q.attributes.position.count, 0), room[1] + G.reduce((n, q) => n + q.index.count, 0)); const id: any = {}; for (const k in w.made) id[k] = old.addGeometry(w.made[k]);
  slots.forEach((s: number, i: number) => { old.setGeometryIdAt(s, id[NAMES[i]]); old.setVisibleAt(s, true); }); const merged = w.shoot(o);
  /* 흔히 하는 방식: GLB의 부위를 메시로 그냥 올린다 */
  for (const s of slots) old.setVisibleAt(s, false); const loose = new THREE.Group(); NAMES.forEach((n, i) => { const m = new THREE.Mesh(w.made[n], new THREE.MeshBasicMaterial()), q = GiantView.STAND[i]; m.frustumCulled = false; m.position.set(w.G.f.x + q[0], q[1], w.G.f.z + q[2]); loose.add(m); }); FieldView.set.group.add(loose); const apart = w.shoot(o);
  return { parts, 새: seat(GiantView.PERCH), 꽃: seat(GiantView.BLOOMS), draw: { '거인 없음': none, '지금 거인': base, '블렌더, 사냥감 묶음에': merged, '블렌더, 부위마다 메시': apart }, size: [Object.values(old.geometry.attributes).reduce((n: number, a: any) => n + a.itemSize * a.array.BYTES_PER_ELEMENT, 0), old.geometry.index.array.BYTES_PER_ELEMENT], multi: !!renderer.extensions.has('WEBGL_multi_draw') };
});
/* 본편을 연 시험은 시계를 멈춰 두므로 바깥에서 잰다 */
const read = (n: number) => p.evaluate(([b, s, n]: any) => { const a = Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer, f = (0, eval)('(' + s + ')'); for (let i = 0; i < n; i++) f(a); }, [glb.toString('base64'), READ, n]);
await read(20); const t0 = performance.now(); await read(0); const t1 = performance.now(); await read(100); const readMs = (performance.now() - t1 - (t1 - t0)) / 100;
await close();
console.table(r.parts.map((x: any) => ({ 부위: x.부위, '지금 삼각형': x['지금 삼각형'], '블렌더 삼각형': x['블렌더 삼각형'], '지금 꼭짓점': x['지금 꼭짓점'], '블렌더 꼭짓점': x['블렌더 꼭짓점'] })));
for (const x of r.parts) console.log(x.부위, '| 지금', x['지금 x'], x['지금 y'], x['지금 z'], '| 블렌더', x['블렌더 x'], x['블렌더 y'], x['블렌더 z']);
console.log('자리와 겉의 틈(m) 새', JSON.stringify(r.새), '\n꽃', JSON.stringify(r.꽃));
const none = r.draw['거인 없음']; console.log('multi_draw', r.multi); for (const k in r.draw) console.log(k, '| 화면 전체', r.draw[k].calls, '회', r.draw[k].tris, '삼각형 | 거인 몫', r.draw[k].calls - none.calls, '회', r.draw[k].tris - none.tris, '삼각형');
const mem = (k: string) => r.parts.reduce((n: number, x: any) => n + x[k + ' 꼭짓점'] * r.size[0] + x[k + ' 삼각형'] * 3 * r.size[1], 0); console.log('GPU에 올라가는 모양 (꼭짓점당', r.size[0], 'B, 색인', r.size[1], 'B)', kb(mem('지금')), '→', kb(mem('블렌더')), '| GLB를 푸는 시간(이 컴퓨터)', readMs.toFixed(2), 'ms');

/* index.html에 얼마나 더해지는가 */
const html = fs.readFileSync(path.join(LAB, '../../index.html'), 'utf8'), JS = /(<script src="data:application\/javascript;base64,)([A-Za-z0-9+/=]+)("><\/script>)/g;
const from = "part('giantBody'", to = "part('boulder'"; let cut = 0;
/** 거인의 모양을 그리는 스크립트에 loader를 더하고, drop이면 지금 거인의 모양 코드를 뺀다 */
const swap = (more: string, drop: boolean, tail = '') => { let hit = 0; const out = html.replace(JS, (m, a, b, c) => { let s = Buffer.from(b, 'base64').toString(); const i = s.indexOf(from), j = s.indexOf(to); if (i < 0) return m; if (j < i) throw Error('거인의 코드를 찾지 못했다'); hit++; cut = Buffer.byteLength(s.slice(i, j)); if (drop) s = s.slice(0, i) + s.slice(j); return a + Buffer.from(s + more).toString('base64') + c; }); if (hit !== 1) throw Error('스크립트 ' + hit + '개'); return out + tail; };
const b64 = glb.toString('base64'), load = '\nconst readGiant = ' + READ + ';', br = (s: string) => zlib.brotliCompressSync(s, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_LGWIN]: 22 } }).length, size = (s: string) => [Buffer.byteLength(s), zlib.gzipSync(s).length, br(s)], was = size(html);
const ways: Record<string, string> = { '가. 스크립트 안의 글자로': swap(load + `\nconst giantGlb = "${b64}";`, true), '나. 따로 data 태그로': swap(load, true, `<script type="application/octet-stream" id="giantGlb">${b64}</script>`), '다. GLB를 따로 받기': swap(load, true), '(가, 지금 거인도 남길 때)': swap(load + `\nconst giantGlb = "${b64}";`, false) };
console.log('\nindex.html', was.join(' / '), 'B (원본 / gzip / brotli 5) | 빠지는 지금 거인 코드', cut, 'B | 읽는 코드', READ.length, 'B | GLB', glb.length, 'B, gzip', zlib.gzipSync(glb).length, 'B, brotli', zlib.brotliCompressSync(glb).length, 'B');
for (const k in ways) console.log(k, size(ways[k]).map((n, i) => kb(n - was[i])).join(' / '));
