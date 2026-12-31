/** GLB → 게임의 부위 모양. 본편에 넣는다면 이만큼의 코드가 는다 (measure.mts가 이 글자를 잰다) */
export const READ = `(b) => {
  const v = new DataView(b), n = v.getUint32(12, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array }, out = {};
  const get = (i, k) => { const a = d.accessors[i], w = d.bufferViews[a.bufferView], A = T[a.componentType], s = (w.byteStride || k * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT, q = new A(b, 28 + n + w.byteOffset, s * a.count); if (s === k) return q; const r = new A(a.count * k); for (let j = 0; j < a.count; j++) for (let c = 0; c < k; c++) r[j * k + c] = q[j * s + c]; return r; };
  for (const o of d.nodes) { if (o.mesh === undefined) continue; const m = d.meshes[o.mesh], p = m.primitives[0], a = p.attributes, g = new THREE.BufferGeometry(), f = (k, x, c, u) => g.setAttribute(k, new THREE.BufferAttribute(x, c, u)), e = o.scale[0] / 32767;
    f('position', Float32Array.from(get(a.POSITION, 3), x => x * e), 3); f('normal', Float32Array.from(get(a.NORMAL, 3), x => x / 127), 3);
    f('aC', get(a.COLOR_0, 4).map((x, i) => i % 4 === 3 ? x : Math.sqrt(x / 255) * 255 + 0.5), 4, true); f('aK', get(a.TEXCOORD_0, 2), 2, true); g.setIndex([...get(p.indices, 1)]); out[m.name] = g; }
  return out;
}`;
