/* 본편(index.html)을 그대로 열고, 그 안의 이끼거인 자리에 GLB의 거인을 바꿔 넣는다. 본편 파일은 고치지 않는다.
   두 거인은 같은 셰이더, 같은 재질, 같은 빛, 같은 행렬로 그려진다. 다른 것은 모양뿐이다 */
import fs from 'node:fs';
import path from 'node:path';
import B from '../../../docs/invasion.bot.js';
/* 본편 페이지 안에만 있는 이름들 */
declare const __T: any, __frame: any, __seed: any, enterField: any, canvas: any, startOverlay: any;
declare let locked: boolean;

export const LAB = path.join(import.meta.dirname, '..'), GLB = path.join(LAB, 'moss-giant.glb');
/** GLB → 게임의 부위 모양. 본편에 넣는다면 이만큼의 코드가 는다 (measure.mts가 이 글자를 잰다) */
export const READ = `(b) => {
  const v = new DataView(b), n = v.getUint32(12, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array }, out = {};
  const get = (i, k) => { const a = d.accessors[i], w = d.bufferViews[a.bufferView], A = T[a.componentType], s = (w.byteStride || k * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT, q = new A(b, 28 + n + w.byteOffset, s * a.count); if (s === k) return q; const r = new A(a.count * k); for (let j = 0; j < a.count; j++) for (let c = 0; c < k; c++) r[j * k + c] = q[j * s + c]; return r; };
  for (const o of d.nodes) { if (o.mesh === undefined) continue; const m = d.meshes[o.mesh], p = m.primitives[0], a = p.attributes, g = new THREE.BufferGeometry(), f = (k, x, c, u) => g.setAttribute(k, new THREE.BufferAttribute(x, c, u)), e = o.scale[0] / 32767;
    f('position', Float32Array.from(get(a.POSITION, 3), x => x * e), 3); f('normal', Float32Array.from(get(a.NORMAL, 3), x => x / 127), 3);
    f('aC', get(a.COLOR_0, 4).map((x, i) => i % 4 === 3 ? x : Math.sqrt(x / 255) * 255 + 0.5), 4, true); f('aK', get(a.TEXCOORD_0, 2), 2, true); g.setIndex([...get(p.indices, 1)]); out[m.name] = g; }
  return out;
}`;

export type Look = { yaw: number; far: number; y: number; at: number; fov?: number };
export async function stage(vp = { width: 900, height: 900 }, more: any = {}) {
  const s = await B.serve({ fieldOnly: true }), b = await B.launch(), p: any = await B.open(b, s.url, { vp, gfx: { v: 1, preset: 'custom', shadows: false, particles: 0.7, resolution: 1, fpsCap: 60 }, fieldOnly: true, ...more });
  await p.evaluate(([glb, read]: any) => {
    const w = window as any; canvas.requestPointerLock = () => {}; __seed(11); enterField(); locked = playing = started = true; document.body.classList.add('playing'); startOverlay.classList.add('hidden'); pauseOverlay.classList.add('hidden'); __T.frames(5);
    const V = FieldView, S = V.set, F = FieldRules, old = S.beasts;
    for (const q of V.field.packs) if (q.i !== 7) { q.foes = []; q.gone = 0; } for (const f of run.foes) if (f.kind !== 'giant') V.dropFoe(f.id); run.foes = run.foes.filter((f: any) => f.kind === 'giant');
    const f = V.field.boss; f.face = Math.PI; player.pos.set(f.hx, F.groundY(f.hx, f.hz - 11) + 1.7, f.hz - 11); __T.aim(f.x, 2, f.z); __T.frames(3);
    const raw = Uint8Array.from(atob(glb), c => c.charCodeAt(0)).buffer; w.made = (0, eval)('(' + read + ')')(raw); // GLB에서 읽은 다섯 모양
    /* 새 거인: 같은 재질의 묶음 하나. 색의 얼룩은 묶음 속 번호(gl_DrawID)에서 나오므로 번호까지 같게 맞춘다 */
    const NAMES = ['giantBody', 'giantHead', 'giantArm', 'giantFist', 'giantLeg', 'giantLeg'], view: any = [...V.views.values()].find((v: any) => v.f === f), slots: number[] = view.slot, geos = Object.values(w.made) as any[];
    const nb = new THREE.BatchedMesh(old.maxInstanceCount, geos.reduce((n, g) => n + g.attributes.position.count, 0), geos.reduce((n, g) => n + g.index.count, 0), old.material); nb.perObjectFrustumCulled = nb.sortObjects = nb.frustumCulled = false; const ids: any = {}; for (const k in w.made) ids[k] = nb.addGeometry(w.made[k]);
    for (let i = 0; i < old.maxInstanceCount; i++) { const k = slots.indexOf(i), id = nb.addInstance(ids[k < 0 ? 'giantLeg' : NAMES[k]]); if (id !== i) throw Error('번호가 어긋났다'); nb.setColorAt(id, new THREE.Color(0, 0, 0)); nb.setVisibleAt(id, false); } S.group.add(nb);
    const M = new THREE.Matrix4(), E = new THREE.Euler(), C = new THREE.Color(), base = new THREE.Matrix4();
    w.G = { f, slots, nb, old };
    /** 자세표 하나를 그대로 놓는다 (giant-view.ts의 STAND·HEAP·SIT) */
    w.place = (pose: number[][]) => { V.stage.hide(); base.makeRotationY(f.face).setPosition(f.x, f.floor || 0, f.z); pose.forEach((q, i) => { M.makeRotationFromEuler(E.set(q[3], q[4], q[5], 'XYZ')).setPosition(q[0], q[1], q[2]).premultiply(base); old.setMatrixAt(slots[i], M); old.setColorAt(slots[i], C.setRGB(w.heat || 0, 0, 0)); }); };
    w.wear = (now: boolean) => { for (const i of slots) { old.getMatrixAt(i, M); nb.setMatrixAt(i, M); old.getColorAt(i, C); nb.setColorAt(i, C); old.setVisibleAt(i, !now); nb.setVisibleAt(i, now); } };
    /** yaw 0이 앞모습. far: 거리, y: 눈높이, at: 바라보는 높이 */
    w.shoot = (o: any) => { const g = f.floor || 0, a = f.face + o.yaw, c = camera, was = [c.fov, c.position.clone(), c.quaternion.clone()] as any, hero = S.hero.group.visible; S.hero.group.visible = !!o.hero; c.fov = o.fov || 34; c.updateProjectionMatrix(); c.position.set(f.x + Math.sin(a) * o.far, g + o.y, f.z + Math.cos(a) * o.far); c.lookAt(f.x, g + o.at, f.z); c.updateMatrixWorld(true);
      renderer.render(scene, c); const info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }, png = o.blind ? '' : canvas.toDataURL('image/png'); c.fov = was[0]; c.position.copy(was[1]); c.quaternion.copy(was[2]); c.updateProjectionMatrix(); S.hero.group.visible = hero; return { ...info, png }; };
    /** 이긴 뒤 앉아 쉬는 거인. 게임이 스스로 여기까지 온다: 새와 꽃도 게임이 앉힌다 */
    w.rest = () => { const go = (n: number, g: () => any) => { for (let i = 0; i < n && !g(); i++) { V.field.hp = 100; __frame(); } if (!g()) throw Error('장면이 오지 않았다'); }; go(400, () => { if (f.act === 'idle') V.field.sense.hit(f, player.pos); return V.field.scene; }); V.field.scene.t = 1; V.field.skip(); __T.frames(3); Object.assign(f, { act: 'chase', t: 0, hold: false, hp: 1 }); run.wound(f, 9, 'spell', 0, 0, 0); __T.frames(60); V.field.skip(); __T.frames(3); V.field.drops.length = 0; go(900, () => V.field.rested === f && !V.field.scene); __T.frames(400); };
  }, [fs.readFileSync(GLB).toString('base64'), READ]);
  return { p, close: async () => { await b.close(); s.close(); } };
}
/** 그림 여러 장을 한 장으로: [[위 왼쪽, 위 오른쪽], ...]. 글자는 칸의 위쪽에 */
export async function sheet(p: any, rows: { png: string; name: string }[][], file: string, w = 640, q = 0.9) {
  const url: string = await p.evaluate(async ([rows, w, q]: any) => { const im = await Promise.all(rows.map((r: any) => Promise.all(r.map((c: any) => new Promise<any>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = c.png; }))))), h = rows.map((_: any, k: number) => Math.round(w * im[k][0].height / im[k][0].width)), c = document.createElement('canvas'), n = Math.max(...rows.map((r: any) => r.length)), g = 6; c.width = n * w + (n - 1) * g; c.height = h.reduce((a: number, b: number) => a + b + g, -g); const x = c.getContext('2d')!; x.fillStyle = '#17130f'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; let y = 0;
    rows.forEach((r: any, k: number) => { r.forEach((cell: any, j: number) => { x.drawImage(im[k][j], j * (w + g), y, w, h[k]); if (cell.name) { x.font = '600 ' + Math.round(w / 26) + 'px "Noto Sans CJK KR","Noto Sans KR",sans-serif'; const t = x.measureText(cell.name).width; x.fillStyle = 'rgba(20,14,10,.78)'; x.fillRect(j * (w + g) + 10, y + 10, t + 20, w / 26 + 16); x.fillStyle = '#fff3d6'; x.fillText(cell.name, j * (w + g) + 20, y + 14 + w / 26); } }); y += h[k] + g; }); return c.toDataURL(q > 0 ? 'image/jpeg' : 'image/png', q); }, [rows, w, q]);
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}
