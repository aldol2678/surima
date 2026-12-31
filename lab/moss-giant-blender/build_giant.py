"""이끼거인을 블렌더로 짓는다. 밖에서 가져온 모델이나 그림은 없다. 모든 모양이 이 파일에서 나온다.

    python3.13 -m venv .venv && .venv/bin/pip install bpy==5.3.1 numpy
    .venv/bin/python lab/moss-giant-blender/build_giant.py

만드는 것: moss-giant.blend (고칠 수 있는 원본), moss-giant.glb (게임용. pack_glb.py가 줄인다)

좌표는 게임과 같다: x 옆, y 위, z 앞. 블렌더(z가 위)로 옮기는 일은 to_bl 하나가 맡는다.
부위마다 원점이 기준점이다. src/field-view.ts의 RIG.giant, src/giant-view.ts의 자세가 그 점을 돌리고 옮긴다.
같은 씨앗에서 늘 같은 모양이 나온다.
"""
import math, random, sys
from pathlib import Path
import bpy, bmesh   # bpy가 먼저다: bmesh와 mathutils는 bpy가 실어 준다
from mathutils import Euler, Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import pack_glb

# ---------------------------------------------------------------- 게임에서 그대로 옮긴 값
# 선 자세의 자리와 회전 (giant-view.ts의 STAND, SIT, HEAP). 차례: 몸, 머리, 왼팔, 오른팔(주먹), 두 다리
PARTS = ['giantBody', 'giantHead', 'giantArm', 'giantFist', 'giantLeg', 'giantLeg']
POSES = {
    'STAND': [(0, 2.95, 0, 0, 0, 0), (0, 4.5, .55, 0, 0, 0), (-1.75, 3.85, 0, 0, 0, 0), (1.75, 3.85, 0, 0, 0, 0), (-.68, 1.62, 0, 0, 0, 0), (.68, 1.62, 0, 0, 0, 0)],
    'SIT': [(0, 1.62, 0, .12, 0, 0), (0, 3.05, .6, .3, 0, 0), (-1.6, 2.45, .2, -.62, 0, .06), (1.6, 2.45, .2, -.62, 0, -.06), (-.85, .72, .45, -1.36, -.5, 0), (.85, .72, .45, -1.36, .5, 0)],
    'HEAP': [(0, 1.12, 0, .5, 0, 0), (.1, .78, 1.28, 1.3, .2, 0), (-1.35, 1.5, .5, -.4, 0, -.3), (1.35, 1.5, .5, -.45, 0, .3), (-.95, .72, -.1, -1.4, -.4, 0), (.95, .72, -.1, -1.4, .4, 0)],
}
# 새와 꽃이 앉는 자리 [부위, x, y, z] (giant-view.ts의 PERCH, BLOOMS)
PERCH = [(0, -1.05, 1.84, .05), (0, 1.05, 1.84, 0), (1, .05, .92, -.1), (0, -.5, 1.88, -.35), (0, .4, 1.88, .12), (0, 1.4, 1.66, .15), (0, -1.42, 1.66, -.2), (1, .36, .8, -.1)]
BLOOMS = [(0, -.75, 1.66, .45), (0, .7, 1.68, .4), (0, -1.35, 1.58, .35), (0, 1.4, 1.56, .38), (0, .05, 1.76, .42), (0, -.3, 1.82, .1), (0, 1.0, 1.78, .42), (1, -.28, .73, .28), (1, .2, .79, .26), (2, -.2, .1, .36), (2, .18, 0, .42), (3, .05, .12, .42), (4, 0, -.62, .62), (5, .1, -.62, .62)]
HAND = (0, -1.6, .3)  # 던질 바위를 쥐는 자리 (오른팔)
# 색 (field-land.ts의 C와 거인의 바위색. 선형)
STONE, MOSS, TIP = (.2, .185, .165), (.14, .2, .05), (.3, .34, .07)
WORN, DUST = (.43, .37, .29), (.34, .235, .135)          # 닳은 모서리, 발에 묻은 흙
BLUE, EYE, DARK = (.18, .62, 1.0), (1.0, .72, .16), (.055, .05, .05)
BARK, GOLD, GOLDTIP = (.15, .09, .055), (.62, .33, .045), (1.0, .66, .13)

FLAT, EDGE, SOFT, CUT = 0, 1, 2, 3   # 면의 일: 바위의 평평한 면, 닳은 모서리, 부드러운 것(이끼·잎), 파낸 자리
mix = lambda a, b, t: a + (b - a) * t
mix3 = lambda a, b, t: tuple(mix(x, y, t) for x, y in zip(a, b))
clamp = lambda x, a=0., b=1.: max(a, min(b, x))
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clamp((x - a) / (b - a)))
to_bl = lambda p: V((p[0], -p[2], p[1]))
BASIS = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()   # 게임 → 블렌더


class Part:
    """부위 하나. 바위를 먼저 쌓고(stones), 그 위에 이끼와 잎을 얹는다"""
    def __init__(self, name, seed):
        self.name, self.rnd, self.bm = name, random.Random(seed), bmesh.new()
        f, l = self.bm.faces.layers, self.bm.loops.layers
        self.role, self.lg, self.col, self.nrm = f.int.new('role'), f.float_vector.new('lg'), l.float_vector.new('col'), l.float_vector.new('nrm')
        self.tree = None

    def rr(self, a, b): return self.rnd.uniform(a, b)
    def tone(self, c, j=.09):
        k, w = 1 + self.rr(-j, j), self.rr(-.04, .04)
        return (c[0] * (k + w), c[1] * k, c[2] * (k - w))

    def face(self, pts, col, role=SOFT, leaf=0., glow=0., nrm=None, verts=None):
        f = self.bm.faces.new(verts or [self.bm.verts.new(p) for p in pts]); f.normal_update()
        f[self.role], f[self.lg] = role, V((leaf, glow, 0))
        for i, lp in enumerate(f.loops): lp[self.nrm] = nrm[i] if nrm else f.normal; lp[self.col] = V(col[i] if isinstance(col, list) else col)
        return f

    # ---- 바위: 흩은 점의 볼록 껍질 → 거의 한 평면인 면을 합침 → 모서리를 깎음. 끌로 쪼아 낸 듯한 넓은 면이 남는다
    def stone(self, c, r, n=22, boxy=2.8, rot=(0, 0, 0), clip=(), bevel=.055, flat=17, tone=1., cutters=(), shape=None, jitter=.1):
        bm, pts = bmesh.new(), []
        turn = self.rr(0, 6.28)
        for i in range(n):
            y = 1 - 2 * (i + .5) / n; a = turn + i * 2.39996 + self.rr(-.25, .25); s = math.sqrt(1 - y * y); d = (math.sin(a) * s, y, math.cos(a) * s)
            k = sum(abs(q) ** boxy for q in d) ** (-1 / boxy) * (1 + self.rr(-jitter, jitter * .4))
            p = V(q * k for q in d)
            if shape: p = shape(p)
            pts.append(bm.verts.new((p.x * r[0], p.y * r[1], p.z * r[2])))
        h = bmesh.ops.convex_hull(bm, input=pts); bmesh.ops.delete(bm, geom=list({g for k in ('geom_interior', 'geom_unused') for g in h[k] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
        for co, no in clip:   # 끌로 한 번에 쳐 낸 면
            g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
            bmesh.ops.contextual_create(bm, geom=[e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(flat), verts=bm.verts[:], edges=bm.edges[:])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        role = bm.faces.layers.int.new('role')
        if bevel:
            out = bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, offset_type='OFFSET', segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
            for f in out['faces']: f[role] = EDGE
        bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4(), verts=bm.verts[:])
        if cutters: bm = carve(bm, cutters)
        self.take(bm, tone)

    def take(self, bm, tone=1.):
        """바위 하나를 부위에 옮긴다. 평평한 면은 제 법선, 모서리는 이웃한 넓은 면의 법선을 받아 둥글게 이어진다"""
        role = bm.faces.layers.int['role']; bm.normal_update(); base = tuple(q * tone for q in self.tone(STONE)); at = {v: self.bm.verts.new(v.co) for v in bm.verts}; area = {f: f.calc_area() for f in bm.faces}
        col = {f: tuple(q * .5 for q in base) if f[role] == CUT else self.tone(base, .08) for f in bm.faces}
        for f in bm.faces:
            if area[f] < 1e-6: continue
            by = [max((g for g in v.link_faces if g[role] != EDGE), key=area.get, default=f) for v in f.verts] if f[role] == EDGE else [f] * len(f.verts)
            worn = self.rr(.18, .5) if f[role] == EDGE and self.rnd.random() < .42 else 0   # 몇 군데만 닳았다. 나머지 모서리는 이웃 면과 꼭짓점을 나눠 써서 값이 싸다
            try: self.face(None, [mix3(col[g], WORN, worn) for g in by], f[role], nrm=[g.normal.copy() for g in by], verts=[at[v] for v in f.verts])
            except ValueError: pass
        bm.free(); self.tree = None

    def solid(self):
        """지금까지 쌓은 바위의 겉. 이끼를 얹고 빛이 가려지는 정도를 재는 데 쓴다"""
        if not self.tree: self.bm.normal_update(); self.tree = BVHTree.FromBMesh(self.bm)
        return self.tree

    # ---- 이끼: 위에서 내려 본 바위의 겉에 덮은 천. 가장자리는 들쭉날쭉 흘러내린다
    def moss(self, c, r, thick=.13, step=.24, drip=(.08, .34), tufts=26, size=.23, front=0., keep=None, col=MOSS, tip=TIP, top=9.):
        tree, pts, ring = self.solid(), [], []; n = max(9, round(2 * math.pi * math.sqrt((r[0] ** 2 + r[1] ** 2) / 2) / (step * 1.05)))
        rows = int(1 / (step / max(r))) + 1
        for i in range(-rows, rows + 1):
            for j in range(-rows, rows + 1):
                x, z = (i + (j % 2) * .5) * step + self.rr(-.05, .05), j * step * .87 + self.rr(-.05, .05)
                if (x / r[0]) ** 2 + (z / r[1]) ** 2 < .74: pts.append((x + c[0], z + c[1]))
        inner = len(pts)
        for i in range(n):
            a = i / n * 2 * math.pi; w = 1 + self.rr(-.1, .06); pts.append((c[0] + math.sin(a) * r[0] * w, c[1] + math.cos(a) * r[1] * w)); ring.append(a)
        def drop(x, z, y0=None):
            h = tree.ray_cast(V((x, top, z)), V((0, -1, 0))); return h[0].y if h[0] else None
        mid = drop(*c); mid = mid if mid is not None else 0
        co = []
        for i, (x, z) in enumerate(pts):
            y = drop(x, z); q = clamp(((x - c[0]) / r[0]) ** 2 + ((z - c[1]) / r[1]) ** 2)
            if y is None or y < mid - .75: near = tree.find_nearest(V((x, mid - .12, z))); p = near[0] + near[1] * .03; y = max(p.y, mid - .6); x, z = p.x, p.z
            fat = thick * math.sqrt(max(0, 1 - q * .92)) * (1 + .7 * noise.noise(V((x * 2.1, z * 2.1, c[0] + c[1])))) if i < inner else .035
            co.append(V((x, y + fat, z)))
        # 가장자리에서 흘러내린 끝
        for k, a in enumerate(ring):
            p = co[inner + k]; long = self.rr(*drip) * (1.35 if k % 2 else .55) * (1 + front * max(0, math.cos(a))); q = p + V((math.sin(a) * .07, -long, math.cos(a) * .07))
            near = tree.find_nearest(q)
            if near[0] and ((q - near[0]).dot(near[1]) < .045): q = near[0] + near[1] * .045
            co.append(q)
        tri = delaunay_2d_cdt([V((x, z)) for x, z in pts], [], [], 0, 1e-5)[2]; tri = [list(reversed(t)) if (co[t[1]] - co[t[0]]).cross(co[t[2]] - co[t[0]]).y < 0 else list(t) for t in tri]
        for k in range(n):
            a, b = inner + k, inner + (k + 1) % n; tri += [[a, n + a, b], [b, n + a, inner + n + (k + 1) % n]]
        tri = [t for t in tri if not keep or keep(sum((co[i] for i in t), V()) / 3)]
        nv = [V() for _ in co]
        for t in tri:
            m = (co[t[1]] - co[t[0]]).cross(co[t[2]] - co[t[0]])
            for i in t: nv[i] += m
        nv = [m.normalized() if m.length > 1e-9 else V((0, 1, 0)) for m in nv]; vs = {}; hue = [self.tone(mix3(col, tip, smooth(.2, 1, m.y) * self.rr(.2, 1)), .2) for m in nv]
        for t in tri:
            self.face(None, [hue[i] for i in t], SOFT, .12, verts=[vs.setdefault(i, self.bm.verts.new(co[i])) for i in t], nrm=[nv[i] for i in t])
        for _ in range(tufts):   # 솟은 잎
            t = self.rnd.choice(tri); u, w = sorted((self.rnd.random(), self.rnd.random())); p = co[t[0]] * u + co[t[1]] * (w - u) + co[t[2]] * (1 - w); m = (nv[t[0]] * u + nv[t[1]] * (w - u) + nv[t[2]] * (1 - w)).normalized()
            self.blade(p, m, size * self.rr(.7, 1.35), self.tone(tip if m.y > .3 else mix3(col, tip, .4), .2), .12)
        return co[:inner]

    def blade(self, p, n, s, col, leaf, lean=.75):
        """잎 하나: 앞뒤 두 장. 게임의 나무와 덤불이 쓰는 잎과 같은 생김새다"""
        a = n.cross(V((self.rr(-1, 1), self.rr(-1, 1), self.rr(-1, 1)))).normalized(); b = n.cross(a)
        q = [p - a * .62 * s - b * .35 * s - n * .1 * s, p + a * .62 * s - b * .35 * s - n * .1 * s, p + b * .8 * s + n * lean * s]
        self.face(q, col, SOFT, leaf, nrm=[n] * 3); self.face([q[1], q[0], q[2]], col, SOFT, leaf, nrm=[n] * 3)

    def clump(self, c, r, col, tip, leaf, blades, size, sub=1, rough=.16):
        """잎 뭉치 (금빛 나무)"""
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); c = V(c); seed = V((self.rr(0, 99),) * 3)
        def at(d): k = 1 + noise.noise(d * 1.6 + seed) * 2 * rough; return c + V((d.x * r[0] * k, d.y * r[1] * k, d.z * r[2] * k))
        vs = {v: self.bm.verts.new(at(v.co)) for v in bm.verts}
        for f in bm.faces: d = f.calc_center_median(); self.face(None, self.tone(mix3(col, tip, smooth(-.3, .9, d.y)), .12), SOFT, leaf, verts=[vs[v] for v in f.verts], nrm=[v.co.normalized() for v in f.verts])
        bm.free()
        for _ in range(blades): d = V((self.rr(-1, 1), self.rr(-.7, 1), self.rr(-1, 1))).normalized(); self.blade(at(d), d, size * self.rr(.7, 1.35), self.tone(tip if d.y > 0 else col, .18), leaf)

    def limb(self, path, col, sides=5, leaf=0.):
        """굵기가 바뀌며 굽는 가지 [(x, y, z, 굵기)]"""
        rings = []
        for i, (x, y, z, r) in enumerate(path):
            p = V((x, y, z)); d = (V(path[min(i + 1, len(path) - 1)][:3]) - V(path[max(i - 1, 0)][:3])).normalized(); u = d.cross(V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))).normalized(); w = d.cross(u)
            rings.append([(p + (u * math.cos(k / sides * 6.2832) + w * math.sin(k / sides * 6.2832)) * r, u * math.cos(k / sides * 6.2832) + w * math.sin(k / sides * 6.2832)) for k in range(sides)])
        vs = [[self.bm.verts.new(p) for p, _ in r] for r in rings]
        for i in range(len(rings) - 1):
            for k in range(sides): j = (k + 1) % sides; self.face(None, self.tone(col, .16), SOFT, leaf, verts=[vs[i][k], vs[i][j], vs[i + 1][j], vs[i + 1][k]], nrm=[rings[i][k][1], rings[i][j][1], rings[i + 1][j][1], rings[i + 1][k][1]])

    def gem(self, pts, faces, col, glow):
        for f in faces:   # 스스로 빛나는 면은 해를 받지 않는다. 깎인 면이 읽히게 면마다 밝기를 다르게 적는다
            q = [V(pts[i]) for i in f]; n = (q[1] - q[0]).cross(q[2] - q[0]).normalized(); k = .62 + .5 * clamp(n.dot(V((-.45, .6, .66))) * .9 + .1); self.face(q, tuple(c * k for c in col), SOFT, 0, glow)

    def bar(self, a, b, w, normal, col, glow, lift=.0, point=.0):
        """새겨진 자리에 깔린 빛줄기. a에서 b까지, 너비 w. point: 끝이 뾰족한 정도"""
        a, b, n = V(a), V(b), V(normal).normalized(); d = (b - a).normalized(); s = d.cross(n).normalized() * w / 2; e = d * point; a, b = a + n * lift, b + n * lift
        q = [a - s, b - s - e, b, b + s - e, a + s] if point else [a - s, b - s, b + s, a + s]
        f = self.face(q, col, SOFT, 0, glow)
        if f.normal.dot(n) < 0: f.normal_flip()
        for lp in f.loops: lp[self.nrm] = n


def carve(bm, cutters):
    """볼록한 틀로 바위를 파낸다 (블렌더의 불리언). 파낸 면은 CUT"""
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob); extra = []
    for pts in cutters:
        b = bmesh.new(); bmesh.ops.convex_hull(b, input=[b.verts.new(p) for p in pts]); bmesh.ops.dissolve_limit(b, angle_limit=.02, verts=b.verts[:], edges=b.edges[:]); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); role = b.faces.layers.int.new('role')
        for f in b.faces: f[role] = CUT
        m = bpy.data.meshes.new('c'); b.to_mesh(m); b.free(); o = bpy.data.objects.new('c', m); bpy.context.collection.objects.link(o); extra.append(o); mod = ob.modifiers.new('cut', 'BOOLEAN'); mod.operation, mod.object, mod.solver = 'DIFFERENCE', o, 'EXACT'
    bpy.context.view_layer.update(); out = bmesh.new(); out.from_object(ob, bpy.context.evaluated_depsgraph_get())
    bmesh.ops.triangulate(out, faces=[f for f in out.faces if len(f.verts) > 4])   # 구멍 난 다각형이 남으면 광선 검사가 틀린다
    for o in [ob, *extra]: m = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    return out


def prism(c, r, z0, z1, n=6, turn=0., grow=1.):
    """앞(z)을 향한 n각 기둥의 꼭짓점. grow: 앞쪽이 벌어지는 정도"""
    return [(c[0] + math.sin(turn + k / n * 6.2832) * r[0] * g, c[1] + math.cos(turn + k / n * 6.2832) * r[1] * g, z) for z, g in ((z0, 1.), (z1, grow)) for k in range(n)]


def groove(a, b, w, z0, z1):
    """a에서 b까지 앞에서 파는 홈"""
    a, b = V((*a, 0)), V((*b, 0)); d = (b - a).normalized(); s = V((-d.y, d.x, 0)) * w / 2; return [(*(p + q)[:2], z) for z in (z0, z1) for p, q in ((a, s), (a, -s), (b, s), (b, -s))]


# ================================================================ 부위 여섯 (모양은 다섯. 두 다리가 한 모양을 쓴다)
def body():
    P = Part('giantBody', 11)
    heart = (0, .15); rays = [((math.sin(a) * .5, .15 + math.cos(a) * .54), (math.sin(a) * .84, .15 + math.cos(a) * .86)) for a in (i * math.pi / 3 for i in range(6))]
    cut = [prism((*heart, 0), (.33, .38), .7, 1.4, 6, 0, 1.28)] + [groove(a, b, .15, .885, 1.5) for a, b in rays]
    chest = lambda p: V((p.x * (1 + .1 * p.y), p.y, p.z * (1 - .06 * p.y)))
    P.stone((0, .1, 0), (1.42, 1.3, 1.08), n=34, boxy=2.7, clip=[((0, .1, .97), (0, .02, 1)), ((-1.1, -.55, .4), (-.8, -.7, .35)), ((1.1, -.6, .4), (.8, -.72, .35))], bevel=.07, cutters=cut, shape=chest, flat=20)
    P.stone((0, -1.17, .02), (.95, .62, .8), n=22, bevel=.06, tone=.92)                       # 골반
    P.stone((0, -1.0, .2), (.74, .32, .6), n=16, bevel=.045, tone=1.1)                          # 배
    for s in (-1, 1):
        P.stone((s * 1.0, .84, -.07), (.82, .7, .84), n=24, bevel=.065, rot=(0, 0, -s * .14), tone=1.1)   # 어깨
        P.stone((s * 1.02, -.42, .02), (.42, .52, .66), n=16, bevel=.05, rot=(0, 0, s * .3), tone=.95)     # 옆구리
    P.stone((0, .82, -.52), (.95, .74, .72), n=20, bevel=.06)                                   # 등
    P.gem(*crystal((0, .15, .72), (.31, .36), .34, .1), BLUE, .9)
    for a, b in rays: P.bar((*a, .893), (*b, .893), .15, (0, 0, 1), BLUE, .6)
    P.moss((0, -.12), (1.05, .9), thick=.42, step=.32, tufts=52, size=.27, front=.4)
    for s in (-1, 1): P.moss((s * 1.1, -.06), (.82, .8), thick=.24, step=.32, tufts=46, size=.27, front=.1)
    P.limb([(.42, 1.42, -.36, .16), (.5, 1.75, -.32, .1), (.6, 2.12, -.33, .075), (.78, 2.62, -.3, .05)], BARK, 6); P.limb([(.58, 2.08, -.33, .05), (.36, 2.42, -.24, .025)], BARK, 4)
    for x, z in ((.12, -.1), (.86, -.02), (.62, -.86)): P.limb([(.46, 1.74, -.33, .07), (mix(.46, x, .6), 1.76, mix(-.33, z, .6), .055), (x, 1.52, z, .025)], BARK, 4)  # 뿌리
    P.clump((.86, 2.88, -.3), (.46, .38, .46), GOLD, GOLDTIP, .5, 18, .3); P.clump((.52, 2.62, -.12), (.27, .22, .27), GOLD, GOLDTIP, .5, 9, .24); P.clump((1.1, 2.62, -.42), (.27, .22, .28), GOLD, GOLDTIP, .5, 9, .24)
    return P


def crystal(c, r, tall, low):
    """가슴에 박힌 푸른 심장: 여섯 모로 깎은 돌"""
    x, y, z = c; ring = lambda k, h, t: [(x + math.sin(t + i * math.pi / 3) * r[0] * k, y + math.cos(t + i * math.pi / 3) * r[1] * k, z + h) for i in range(6)]
    p = ring(1, 0, 0) + ring(1, low, 0) + ring(.5, tall * .85, .2); f = [tuple(range(12, 18))[::-1]]
    for i in range(6): j = (i + 1) % 6; f += [(i, 6 + i, 6 + j, j), (6 + i, 12 + i, 6 + j), (12 + i, 12 + j, 6 + j)]
    return p, f


def head():
    P = Part('giantHead', 23)
    slot = [(x, y, z) for x in (-.4, .4) for y in (0, .21) for z in (.41, 1.)]   # 눈구멍
    P.stone((0, .1, -.03), (.56, .5, .53), n=30, boxy=4.5, clip=[((0, 0, .5), (0, -.02, 1)), ((-.47, 0, .4), (-.8, 0, .45)), ((.47, 0, .4), (.8, 0, .45))], bevel=.045, cutters=[slot], jitter=.05)
    P.stone((0, .29, .4), (.52, .125, .26), n=20, boxy=7, rot=(.16, 0, 0), bevel=.035, tone=1.25, jitter=.05, clip=[((0, 0, .22), (0, 0, 1))])   # 눈두덩
    P.stone((0, -.24, .2), (.37, .17, .38), n=24, boxy=7, bevel=.04, tone=1.18, jitter=.03, shape=lambda p: V((p.x * (1 + .14 * p.y), p.y, p.z)))   # 턱
    for s in (-1, 1): P.face([(x, y, .47) for x, y in [(s * .1, .035), (s * .29, .05), (s * .29, .155), (s * .1, .15)][::s]], EYE, SOFT, 0, 1.)
    P.moss((0, -.1), (.62, .6), thick=.16, step=.24, drip=(.05, .2), tufts=44, size=.24, keep=lambda p: not (p.z > .4 and p.y < .42))
    return P


def fingers(P, xs, y, z, r, tone=1.):
    for i, x in enumerate(xs): P.stone((x, y + abs(i - (len(xs) - 1) / 2) * .035, z), r, n=16, boxy=4.5, jitter=.05, bevel=.035, rot=(.12, 0, (x) * .12), tone=tone)


def arm():
    P = Part('giantArm', 31)
    P.stone((0, -.42, 0), (.43, .66, .44), n=22, bevel=.055)
    P.stone((0, -1.16, .06), (.45, .4, .46), n=20, bevel=.05, tone=1.06)
    fingers(P, (-.2, .2), -1.45, .2, (.21, .22, .27)); P.stone((.4, -1.2, .3), (.13, .22, .17), n=10, bevel=.03)   # 뭉툭한 두 손가락과 엄지
    P.moss((0, 0), (.47, .47), thick=.12, step=.2, drip=(.08, .3), tufts=20, size=.21, front=.4)
    return P


def fist():
    P = Part('giantFist', 43)
    P.stone((0, -.4, .0), (.47, .66, .46), n=24, bevel=.055, boxy=3, clip=[((0, -.5, .4), (0, 0, 1))], cutters=[groove((0, -.24), (0, -.82), .12, .335, .7), groove((0, -.42), (.2, -.27), .1, .335, .7), groove((0, -.62), (-.2, -.47), .1, .335, .7)])
    for a, b, w in (((0, -.24), (0, -.82), .12), ((.03, -.4), (.2, -.27), .1), ((-.03, -.6), (-.2, -.47), .1)): P.bar((*a, .342), (*b, .342), w, (0, 0, 1), BLUE, .6)
    P.stone((0, -1.22, .02), (.64, .48, .6), n=24, bevel=.06, boxy=3, tone=1.04)
    fingers(P, (-.42, 0, .42), -1.4, .48, (.215, .3, .24), 1.08); P.stone((-.52, -1.08, .4), (.17, .24, .22), n=10, bevel=.03)
    P.moss((0, .05), (.5, .54), thick=.12, step=.21, drip=(.05, .2), tufts=14, size=.18)
    return P


def leg():
    P = Part('giantLeg', 57); sole = ((0, -1.6, 0), (0, -1, 0))
    P.stone((0, -.4, 0), (.5, .62, .5), n=22, bevel=.05)
    P.stone((0, -1.15, .13), (.58, .5, .7), n=26, bevel=.06, clip=[sole], tone=1.05, shape=lambda p: V((p.x * (1 - .1 * p.y), p.y - .1 * max(0, p.z), p.z * (1 - .06 * p.y))))
    P.moss((0, .14), (.52, .62), thick=.22, step=.21, drip=(.03, .1), tufts=34, size=.23, top=-.55, keep=lambda p: (p.x / .4) ** 2 + (p.z / .4) ** 2 > 1)
    return P


# ================================================================ 마무리: 안 보이는 면 버리기, 가려짐 굽기, 색
def rays(n):
    out = []
    for i in range(n): z = 1 - (i + .5) / n; a = i * 2.39996; s = math.sqrt(1 - z * z); out.append((math.cos(a) * s, math.sin(a) * s, z))
    return out
def dome(n, k): u = n.orthogonal().normalized(); w = n.cross(u); return [(u * a + w * b + n * c).normalized() for a, b, c in RAYS[k]]
RAYS = {28: rays(28), 48: rays(48)}

def finish(P):
    bm = P.bm; bm.normal_update()
    mossy = [v.co for f in bm.faces if .1 < f[P.lg].x < .2 for v in f.verts]
    hull = bmesh.new(); at = {}   # 빛을 가리는 것: 바위와 이끼 깔개. 솟은 잎은 뺀다
    for f in bm.faces:
        if f[P.role] == SOFT and len(f.verts[0].link_faces) < 2: continue
        for v in f.verts:
            if v not in at: at[v] = hull.verts.new(v.co)
        hull.faces.new([at[v] for v in f.verts])
    tree = BVHTree.FromBMesh(hull); before = sum(len(f.verts) - 2 for f in bm.faces); dead = []
    for f in bm.faces:   # 다른 바위 속에 묻힌 면
        if f[P.role] == SOFT and not .1 < f[P.lg].x < .2: continue
        c, n = f.calc_center_median(), f.normal; spots = [c] + [c.lerp(v.co, .88) for v in f.verts]
        if all(tree.ray_cast(p + n * .004, d, 7)[0] for p in spots for d in dome(n, 28)): dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    lit = bm.loops.layers.float_color.new('Color'); uv = bm.loops.layers.uv.new('LeafGlow'); done = {}
    from mathutils.kdtree import KDTree
    kd = KDTree(len(mossy)); [kd.insert(p, i) for i, p in enumerate(mossy)]; kd.balance()
    for f in bm.faces:
        k, lg = f[P.role], f[P.lg]
        for lp in f.loops:
            p, n = lp.vert.co, lp[P.nrm].normalized(); key = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(n.x, 2), round(n.y, 2), round(n.z, 2))
            if key not in done:
                s = p.lerp(f.calc_center_median(), .06) + (n + f.normal).normalized() * .02; hit = 0
                for d in dome(n, 48): h = tree.ray_cast(s, d, 1.1); hit += (1 - h[3] / 1.1) ** .6 if h[0] else 0
                done[key] = 1 - hit / 48
            ao = clamp(done[key] ** 1.25 * mix(.72, 1, smooth(-.9, .5, n.y))); c = tuple(lp[P.col])
            if k in (FLAT, EDGE):
                d = kd.find(p)[2] if mossy else 9; c = mix3(c, tuple(q * .8 for q in MOSS), smooth(.24, .03, d) * (.3 + .35 * max(0, n.y)))   # 이끼 둘레에 번진 푸른 물
                if P.name == 'giantLeg': c = mix3(c, DUST, smooth(-1.2, -1.6, p.y) * .45)
            if lg.y > 0: ao = 1
            lp[lit] = (*[clamp(q) for q in c], ao); lp[uv].uv = (lg.x, 1 - lg.y)   # glTF는 v를 뒤집어 적는다
    hull.free(); return before, sum(len(f.verts) - 2 for f in bm.faces)


def to_object(P, mat):
    bm = P.bm; normals = []
    for f in bm.faces: normals += [to_bl(lp[P.nrm]).normalized() for lp in f.loops]
    for v in bm.verts: v.co = to_bl(v.co)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new(P.name); bm.to_mesh(me); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set(normals)
    for a in ('col', 'lg', 'nrm', 'role'): me.attributes.remove(me.attributes[a])
    me.color_attributes.active_color = me.color_attributes['Color']; me.color_attributes.render_color_index = me.color_attributes.find('Color'); return me


def material():
    """재질 하나. 색은 꼭짓점 색에서 온다. 블렌더에서 볼 때 빛나는 곳은 UV의 v(빛)로 켠다"""
    m = bpy.data.materials.new('moss-giant'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Metallic'].default_value = 0
    c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; t.links.new(c.outputs['Color'], b.inputs['Base Color']); m.use_backface_culling = True; return m


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; mat = material(); meshes = {}
    for make in (body, head, arm, fist, leg):
        P = make(); a, b = finish(P); meshes[P.name] = to_object(P, mat); print(f'{P.name:10} 삼각형 {a} → {b} (묻힌 면 {a - b}개를 버림)')
    root = bpy.data.objects.new('mossGiant', None); sc.collection.objects.link(root); obs = []
    for i, n in enumerate(PARTS):
        o = bpy.data.objects.new(n + ('L' if i == 4 else 'R' if i == 5 else ''), meshes[n]); o.parent = root; o.rotation_mode = 'QUATERNION'; sc.collection.objects.link(o); obs.append(o)
    # 자세 셋을 1·2·3번 장면에 적어 둔다. 블렌더에서 시간 눈금을 옮기면 바로 보인다. 게임의 자세는 giant-view.ts의 표가 정하므로 GLB에는 담지 않는다
    for fr, (name, pose) in enumerate(POSES.items(), 1):
        sc.timeline_markers.new(name, frame=fr)
        for o, (x, y, z, rx, ry, rz) in zip(obs, pose):
            r = Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rz, 3, 'Z')   # three.js의 'XYZ'
            o.location = to_bl((x, y, z)); o.rotation_quaternion = (BASIS.to_3x3() @ r @ BASIS.to_3x3().inverted()).to_quaternion(); o.keyframe_insert('location', frame=fr); o.keyframe_insert('rotation_quaternion', frame=fr)
    sc.frame_start, sc.frame_end = 1, len(POSES); sc.frame_set(1)
    # 새·꽃·손의 자리. 이끼를 고칠 때 이 점들이 겉에서 벗어나지 않는지 본다
    spots = bpy.data.collections.new('자리 (GLB에 담지 않음)'); sc.collection.children.link(spots)
    for kind, table in (('perch', PERCH), ('bloom', BLOOMS), ('hand', [(3, *HAND)])):
        for i, (k, *p) in enumerate(table): e = bpy.data.objects.new(f'{kind}{i}', None); e.empty_display_size, e.empty_display_type = .08, 'SPHERE'; e.parent = obs[k]; e.location = to_bl(p); spots.objects.link(e)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'moss-giant.blend'), compress=True)
    b1 = HERE / 'moss-giant.blend1'; b1.unlink(missing_ok=True)
    for o in spots.objects: o.select_set(False)
    for o in [root, *obs]: o.select_set(True)
    raw = Path(bpy.app.tempdir) / 'raw.glb'
    bpy.ops.export_scene.gltf(filepath=str(raw), export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_attributes=False, export_materials='EXPORT', export_apply=False)
    pack_glb.pack(raw, HERE / 'moss-giant.glb')

if __name__ == '__main__': main()
