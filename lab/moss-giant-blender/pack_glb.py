"""블렌더가 내보낸 GLB를 폰에 맞게 줄인다. 풀 때 따로 받을 해독기가 없도록 glTF 표준 양자화(KHR_mesh_quantization)만 쓴다.

꼭짓점 하나 20 B: 자리 int16×3 (+2) · 법선 int8×3 (+1) · 색과 가려짐 uint8×4 · 잎과 빛 uint8×2 (+2)
자리는 ±SPAN m를 int16으로 나눠 적는다(0.12 mm 단위). 되돌리는 배율은 부위 노드의 scale에 있고, 노드의 translation은 선 자세의 기준점 그대로다.
"""
import json, struct
import numpy as np

SPAN = 4.0
KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(path):
    b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; doc = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    def get(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; t = KIND[a['componentType']]; k = SIZE[a['type']]; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); step = v.get('byteStride') or k * t().itemsize
        x = np.stack([np.frombuffer(bin_, t, k, at + r * step) for r in range(a['count'])]) if step != k * t().itemsize else np.frombuffer(bin_, t, a['count'] * k, at).reshape(-1, k)
        return x.astype(np.float64) / np.iinfo(t).max if a.get('normalized') else x
    return doc, get


def order(tri):
    """앞 삼각형과 꼭짓점을 나누도록 다시 줄 세운다. 폰의 그래픽 칩이 방금 계산한 꼭짓점을 다시 쓴다"""
    tri = [tuple(t) for t in tri]; near = {}
    for i, t in enumerate(tri):
        for v in t: near.setdefault(v, []).append(i)
    left, out, recent = set(range(len(tri))), [], []
    while left:
        near_by = {i for v in recent for i in near[v] if i in left}
        i = max(near_by, key=lambda i: (sum(v in recent for v in tri[i]), -i)) if near_by else min(left)
        left.remove(i); out.append(tri[i]); recent = ([v for v in recent if v not in tri[i]] + list(tri[i]))[-24:]
    return np.array(out)


def pack(src, dst):
    doc, get = read(src); views, accs, meshes, blob = [], [], [], bytearray()
    def add(arr, kind, comp, target, stride=None, **more):
        while len(blob) % 4: blob.append(0)
        raw = arr.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), 'target': target, **({'byteStride': stride} if stride else {})}); blob.extend(raw)
        accs.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': kind, **more}); return len(accs) - 1
    for m in doc['meshes']:
        assert len(m['primitives']) == 1, '재질은 하나여야 한다'
        a = m['primitives'][0]; at = a['attributes']; P, N, C, T = (get(at[k]) for k in ('POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0')); assert abs(P).max() < SPAN
        full = np.zeros(len(P), [('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('t', 'u1', 4)])
        full['p'][:, :3] = np.round(P / SPAN * 32767); full['n'][:, :3] = np.round(N * 127); full['c'] = np.round(np.clip(C, 0, 1) * 255); full['t'][:, :2] = np.round(np.clip(T, 0, 1) * 255)
        one, back = np.unique(full, return_inverse=True); tri = back.reshape(-1)[get(a['indices']).reshape(-1)].reshape(-1, 3)
        q = one['p'][:, :3].astype(np.int64)[tri]; tri = order(tri[np.any(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) != 0, axis=1)])   # 반올림하며 넓이가 없어진 삼각형은 뺀다
        seen, first = np.unique(tri.reshape(-1), return_index=True)
        rank = seen[np.argsort(first)]; to = np.zeros(len(one), int); to[rank] = np.arange(len(rank)); one = one[rank]; tri = to[tri]
        box = {'min': one['p'][:, :3].min(0).tolist(), 'max': one['p'][:, :3].max(0).tolist()}
        meshes.append({'name': m['name'], 'primitives': [{'attributes': {
            'POSITION': add(one['p'], 'VEC3', 5122, 34962, 8, normalized=True, **box), 'NORMAL': add(one['n'], 'VEC3', 5120, 34962, 4, normalized=True),
            'COLOR_0': add(one['c'], 'VEC4', 5121, 34962, 4, normalized=True), 'TEXCOORD_0': add(one['t'], 'VEC2', 5121, 34962, 4, normalized=True)},
            'indices': add(tri.astype('<u2').reshape(-1), 'SCALAR', 5123, 34963), 'material': 0}]})
    nodes = [{k: v for k, v in n.items() if k in ('name', 'mesh', 'translation', 'children')} | ({'scale': [SPAN] * 3} if 'mesh' in n else {}) for n in doc['nodes']]
    for n in nodes:
        if 'translation' in n: n['translation'] = [round(x, 5) for x in n['translation']]
    out = {'asset': {'version': '2.0', 'generator': 'Blender + pack_glb.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': doc['scenes'][0]['nodes']}], 'nodes': nodes, 'meshes': meshes,
           'materials': [{'name': 'moss-giant', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    while len(blob) % 4: blob.append(0)
    out['buffers'][0]['byteLength'] = len(blob); j = json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4)
    with open(dst, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    tris = {m['name']: accs[m['primitives'][0]['indices']]['count'] // 3 for m in meshes}; verts = sum(accs[m['primitives'][0]['attributes']['POSITION']]['count'] for m in meshes)
    print(f'{dst.name}: {28 + len(j) + len(blob):,} B, 모양 {len(meshes)}개의 삼각형 {sum(tris.values()):,}, 꼭짓점 {verts:,}, 그려지는 삼각형 {sum(tris[doc["meshes"][n["mesh"]]["name"]] for n in doc["nodes"] if "mesh" in n):,}')
