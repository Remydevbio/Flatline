"""Step 2 of the rider: skate shoes, cap, and a loose tee and wide trousers draped with a cloth simulation.
Three runs at the same time, each writing a part to .cache:  blender -b .cache/rider_body.blend -P tools/blender/rider_clothes.py -- rest | trousers | tee
then  ... -- join  ->  .cache/rider_dressed.blend"""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); sys.path.insert(0, HERE)
from shapes import *
import shapes
shapes.MATS.update(tee=((.62, .57, .47), .85, 0, 0), jeans=((.03, .034, .042), .85, 0, 0), suede=((.028, .03, .034), .85, 0, 0), sole=((.72, .68, .6), .6, 0, 0), gum=((.36, .17, .06), .6, 0, 0), lace=((.72, .69, .62), .8, 0, 0), sock=((.75, .73, .68), .9, 0, 0), cap=((.2, .07, .03), .85, 0, 0), capline=((.55, .5, .4), .8, 0, 0), lining=((.02, .02, .022), .9, 0, 0))
WHAT = sys.argv[sys.argv.index('--') + 1]; CACHE = os.path.join(ROOT, '.cache')
scene = bpy.context.scene; body = bpy.data.objects['body']; rig = bpy.data.objects['rig']; dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(body.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); names = [g.name for g in body.vertex_groups]; N = len(me.vertices)
co = np.array([v.co for v in me.vertices]); arm = np.zeros(N); neckw = np.zeros(N)
for v in me.vertices:
    for g in v.groups:
        n = names[g.group]
        if n.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')): arm[v.index] += g.weight
        if n.startswith(('neck', 'head', 'jaw')): neckw[v.index] += g.weight
faces = [list(p.vertices) for p in me.polygons]
coll = bpy.data.meshes.new('bodyc'); coll.from_pydata([tuple(c) for c in co], [], faces); bodyc = bpy.data.objects.new('bodyc', coll); scene.collection.objects.link(bodyc)
W = lambda p: V(p[0], p[2], -p[1])  # blender to game space

# ---------------------------------------------------------------- shoes (left one, then mirrored)
def shoe(s):
    p = Part('shoe' + ('L' if s > 0 else 'R')); X0, Z0, L, Y0 = .1685, -.036, .268, -.024
    T = [0, .02, .06, .15, .3, .45, .6, .72, .84, .93, .98, 1]; IN = [0, .0165, .0265, .0325, .0315, .0295, .0385, .0465, .0435, .030, .0155, 0]; OUT = [0, .0165, .0265, .034, .0375, .0425, .0495, .0515, .0435, .0275, .0135, 0]
    n = 96; tt = np.array([.5 - .5 * math.cos(math.pi * i / (n // 2)) for i in range(n // 2 + 1)]); from numpy import interp
    lat = [(interp(t, T, OUT), t) for t in tt]; med = [(-interp(t, T, IN), t) for t in tt[::-1][1:-1]]; out = np.array(lat + med); K = np.ones(5) / 5
    for _ in range(3): out = np.array([[np.mean([out[(i + k) % n][d] for k in (-1, 0, 1)]) for d in (0, 1)] for i in range(n)])
    P = lambda x, t, y: V(s * (X0 + x), Y0 + y, Z0 + L * t); spring = lambda t: .009 * max(0, (t - .72) / .28) ** 2 + .003 * max(0, (.08 - t) / .08) ** 2
    def ringof(scale_mm, y, mat=None): 
        r = []
        for i in range(n):
            a, b = out[i - 1], out[(i + 1) % n]; tx, tz = b[0] - a[0], (b[1] - a[1]) * L; q = math.hypot(tx, tz) or 1; nx, nz = tz / q, -tx / q; x, t = out[i]; r.append(P(x + nx * scale_mm, t + nz * scale_mm / L, y + spring(t)))
        return r
    rows = [ringof(-.004, 0), ringof(-.0012, .0004), ringof(0, .002), ringof(.0004, .0065), ringof(-.0002, .0068)]; p.grid(rows, 'gum')
    rows = [ringof(-.0002, .0068), ringof(.0006, .0076), ringof(.0008, .0165)]; p.grid(rows, 'sole'); p.grid([ringof(.0008, .0165), ringof(.0011, .0168), ringof(.0011, .0188), ringof(.0008, .0191)], 'suede'); p.grid([ringof(.0008, .0191), ringof(.0006, .0285), ringof(-.0004, .0300), ringof(-.0032, .0302)], 'sole')
    p.cap(ringof(-.004, 0), 'gum', True)
    # upper: from the sole up and over to the collar
    cz, ax, az = .245, .0355, .062; up = []
    for i in range(n):
        x, t = out[i]; ang = math.atan2(x, (t - .30) * L * .72); cx, ct = ax * math.sin(ang), cz + az / L * math.cos(ang); f = .5 + .5 * math.cos(ang); hy = .098 + .012 * f ** 2 - .013 * math.sin(ang) ** 2 + .002 * (1 - f)
        up.append((P(x * .97, t, .0296 + spring(t)), P(cx, ct, hy), t, ang, f))
    V_ = 22; grid = [[] for _ in range(V_)]
    for i in range(n):
        a, c, t, ang, f = up[i]; h1 = np.interp(t, [0, .1, .4, .7, .88, 1], [.036, .036, .040, .034, .026, .020]); d = c - a; toe = max(0, (t - .42) / .58)
        b1 = a + V(s * (.0035 if out[i][0] > 0 else -.0035), h1, 0) + (V(0, 0, .006) * toe); b2 = c - V(d[0] * .35, .012 + .020 * toe, d[2] * (.35 + .14 * toe))
        for k in range(V_): u = k / (V_ - 1); q = (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b1 + 3 * (1 - u) * u * u * b2 + u ** 3 * c; grid[k].append(q)
    G = np.array(grid); p.grid(grid, 'suede', lambda i, j: (j / n * 5.6, i / V_ * 1.2)); inner = [[q - V(0, .018, 0) + (np.mean(grid[-1], 0) - q) * V(.10, 0, .10) for q in grid[-1]]]; p.grid([grid[-1]] + inner, 'lining')
    rim = grid[-1] + [grid[-1][0], grid[-1][1]]; tube(p, rim, .0037, 'suede', 10, caps=False)  # padded collar
    def on(j, u): k = min(V_ - 2, int(u * (V_ - 1))); w = u * (V_ - 1) - k; j0 = int(math.floor(j)) % n; e = j - math.floor(j); a = G[k][j0] * (1 - e) + G[k][(j0 + 1) % n] * e; b = G[k + 1][j0] * (1 - e) + G[k + 1][(j0 + 1) % n] * e; return a * (1 - w) + b * w
    cen = np.mean(G.reshape(-1, 3), 0); toej = n // 2
    def seam(pts, r=.00055, mat='lace', lift=.0004):
        q = [on(j, u) for j, u in pts]; q = [a + unit(a - cen) * lift for a in q]; tube(p, q, r, mat, 6, caps=False)
    for off in (0, .03): seam([(toej + a, .47 + off + .10 * (abs(a) / 15) ** 2) for a in np.linspace(-15, 15, 40)])  # toe cap
    for sg in (1, -1):
        for off in (0, .8): seam([(toej + sg * (3.1 + off + u * 3.4), .56 + .42 * u) for u in np.linspace(0, 1, 24)])  # eyelet rows
        seam([(toej + sg * (15 + 19 * u), .40 + .42 * math.sin(u * 2.4) * u + .1 * u) for u in np.linspace(0, 1, 40)])  # quarter
        w = [[on(toej + sg * (19 + 21 * u), v_) + unit(on(toej + sg * (19 + 21 * u), v_) - cen) * .0008 for v_ in (.10 + .5 * u + .10 * math.sin(math.pi * u), .10 + .5 * u - .085 * math.sin(math.pi * u) ** .7)] for u in np.linspace(0, 1, 30)]  # side stripe
        vs = [q for r in w for q in r]; p.add(vs, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(29)], 'sole')
    for k in range(6):  # laces
        u = .60 + k * .068; a, b = on(toej - 4.6 - k * .52, u), on(toej + 4.6 + k * .52, u); m = on(toej, u - .012) + V(0, .0042, 0); path = [a, a + (m - a) * .3 + V(0, .0032, 0), m, b + (m - b) * .3 + V(0, .0032, 0), b]; path = [np.array([np.interp(x, np.linspace(0, 1, 5), [q[d] for q in path]) for d in range(3)]) for x in np.linspace(0, 1, 18)]
        for _ in range(3): path = [path[0]] + [(path[i - 1] + path[i] * 2 + path[i + 1]) / 4 for i in range(1, 17)] + [path[-1]]
        tube(p, path, .0031, 'lace', 8, oval=.42, up=(0, 0, 1)); [lathe(p, [(0, .0001), (.0006, .0016), (.0010, .0026), (.0002, .0031)], q, unit(q - cen), 'steel', 12) for q in (a, b)]
    top = on(toej + 5, .97) + V(0, .007, 0); mid = on(toej, .97) + V(0, .008, .002)
    for sg in (1, -1):
        loop = [mid + V(sg * .028 * math.sin(a) * (1 - .15 * a), .004 + .010 * math.sin(a * 2) - .010 * a, .004 + .012 * math.sin(a)) for a in np.linspace(0, 2.7, 22)]; tube(p, loop, .0021, 'lace', 8); tube(p, [mid + V(sg * (.004 + .022 * u), .004 - .022 * u * u, .008 + .012 * u) for u in np.linspace(0, 1, 12)], .0021, 'lace', 8)
    tongue = []
    for i in range(14):  # tongue, a pad that looks out of the collar
        u = i / 13; c = on(toej, .55 + .43 * min(1, u / .7)) + V(0, -.002 + .024 * max(0, u - .7) / .3, .001 - .010 * max(0, u - .7) / .3 ); wd = .0165 + .0085 * u; th = .003 + .0022 * u; tongue.append([c + V(math.cos(TAU * j / 16) * wd, math.sin(TAU * j / 16) * th - .9 * wd * abs(math.cos(TAU * j / 16)) ** 2 * .45, 0) for j in range(16)])
    p.grid(tongue, 'suede'); p.cap(tongue[-1], 'suede'); return p.build(angle=50)
shoes = [shoe(1), shoe(-1)]

# ---------------------------------------------------------------- cap
# It is built on the head itself: how far skin and hair reach at every angle, a little air, then a dome.
def headsize(n):  # loose strands that hang far down belong to the tail and do not count
    o = bpy.data.objects[n].evaluated_get(bpy.context.evaluated_depsgraph_get()); m = o.to_mesh(); q = [o.matrix_world @ v.co for v in m.vertices]; up = list(range(len(q)))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for e in m.edges: up[root(e.vertices[0])] = root(e.vertices[1])
    lo, fr = {}, {}
    for i, v in enumerate(q): k = root(i); lo[k] = min(lo.get(k, 9), v.z); fr[k] = min(fr.get(k, 9), v.y)
    t = BVHTree.FromPolygons(q, [tuple(f.vertices) for f in m.polygons if q[f.vertices[0]].z > 1.4 and not (lo[root(f.vertices[0])] < 1.40 and fr[root(f.vertices[0])] > .02)]); o.to_mesh_clear(); return t
CZ, TOP = .048, 1.641; HEADT = [headsize('body'), headsize('hair')]
rimh = lambda phi: 1.541 + .014 * max(0, math.cos(phi)) ** 1.5 - .018 * max(0, -math.cos(phi)) ** 1.5  # high on the forehead, just above the ears, low at the back; phi 0 is the front
def reach(phi, y):
    d = Vector((math.sin(phi), -math.cos(phi), 0)); o = Vector((0, -CZ, y)) + d * .3; h = [t.ray_cast(o, -d, .3) for t in HEADT]; return max([.3 - q[3] for q in h if q[0] is not None] + [0])
ring = np.array([max(max(reach(k * f, rimh(f) + z) for k in (1, -1)) for z in np.linspace(.002, .03, 6)) for f in np.radians(np.arange(360))]); ring = np.median([np.roll(ring, k) for k in range(-17, 18)], 0); wide = np.exp(-(np.arange(-30, 31) / 11.) ** 2); ring = np.convolve(np.r_[ring[-30:], ring, ring[:30]], wide / wide.sum(), 'valid') + .0032
size = lambda phi: float(np.interp(math.degrees(phi) % 360, np.arange(361), np.r_[ring, ring[:1]])); high = lambda phi, th: (TOP - rimh(phi)) * max(0, math.sin(th)) ** .95; upto = lambda phi, h: math.asin(min(1, (h / (TOP - rimh(phi))) ** (1 / .95)))
print('CAP front %.1f side %.1f back %.1f mm, rim %.3f %.3f %.3f' % (*(size(f) * 1000 for f in (0, math.pi / 2, math.pi)), rimh(0), rimh(math.pi / 2), rimh(math.pi)))
c = Part('cap'); C0 = V(0, 1.541, CZ)
def crown(phi, th, lift=0.):
    seamd = abs((math.degrees(phi) + 30) % 60 - 30); groove = -.0008 * math.exp(-(seamd / 1.3) ** 2) * (1 if th < 1.5 else 0); puff = .0016 * math.sin(math.radians(seamd * 3)) * math.sin(th * 2); dent = .0013 * math.sin(phi * 3 + 1.2) * math.sin(th * 3) + .0009 * math.sin(phi * 7 + th * 6) * math.sin(th * 2)
    more = groove + puff + dent + lift; r = size(phi) * max(0, math.cos(th)) ** (.80 - .10 * max(0, math.cos(phi))) + more * max(.15, math.cos(th)); return V(r * math.sin(phi), rimh(phi) + high(phi, th) + more * math.sin(th), CZ + r * math.cos(phi))
room = min((math.hypot(q[0], q[2] - CZ) - reach(f, q[1]), round(math.degrees(f)), round(float(q[1]), 3)) for f in np.radians(np.arange(-150, 151, 10)) for q in (crown(f, t) for t in np.linspace(.02, 1.3, 20))); print('CAP least room over head and hair %.1f mm at %d degrees, height %.3f' % (room[0] * 1000, *room[1:]))
NP, NT = 120, 26; gap = lambda phi, th: (abs((math.degrees(phi) % 360) - 180) / 33) ** 2 + (max(0, high(phi, th) - .013) / .046) ** 2 < 1
ths = np.linspace(0, math.pi / 2 - .02, NT); pts = [[crown(TAU * j / NP, t) for j in range(NP)] for t in ths]; vs = [q for r in pts for q in r]; fs, uv = [], []
for i in range(NT - 1):
    for j in range(NP):
        if gap(TAU * (j + .5) / NP, (ths[i] + ths[i + 1]) / 2): continue
        j2 = (j + 1) % NP; fs.append([i * NP + j, i * NP + j2, (i + 1) * NP + j2, (i + 1) * NP + j]); uv.append([(j / NP * 5.6, ths[i] * .95), ((j + 1) / NP * 5.6, ths[i] * .95), ((j + 1) / NP * 5.6, ths[i + 1] * .95), (j / NP * 5.6, ths[i + 1] * .95)])
c.add(vs, fs, 'cap', uv); c.add([C0 + (q - C0) * .975 for q in vs], [f[::-1] for f in fs], 'lining'); c.cap(pts[-1], 'cap')
arch = [crown(math.pi + math.radians(33.5 * math.cos(a)), upto(math.pi, .013 + .0465 * math.sin(a))) for a in np.linspace(0, math.pi, 40)]; tube(c, arch, .0021, 'cap', 8); band = [[crown(math.pi + math.radians(a), t, .0012 if k in (1, 2) else 0) for a in np.linspace(-35, 35, 30)] for k, t in enumerate((.0, .012, .118, .13))]
for r1, r2 in zip(band, band[1:]): c.add(r1 + r2, [[i, i + 1, i + 31, i + 30] for i in range(29)], 'cap')
tube(c, [crown(TAU * j / NP, 0) for j in range(-41, 42)], .0016, 'cap', 8)
for k in range(6):
    ph = math.radians(60 * k + 30)
    for d in (-1.9, 1.9): tube(c, [crown(ph + math.radians(d / max(.12, math.cos(t))), t, .0003) for t in np.linspace(.02 if abs(k - 2.5) > 1 else .62, 1.42, 30)], .00045, 'capline', 5, caps=False)
    ph = math.radians(60 * k); q = crown(ph, 1.02, .0002)
    if k != 3: lathe(c, [(0, .0012), (.0009, .0019), (.0003, .0032)], q, unit(q - C0), 'capline', 14)
lathe(c, [(-.001, .0068), (.0015, .0068), (.0032, .0048), (.0038, .0001)], V(0, TOP, CZ), V(0, 1, 0), 'cap', 24)
def brim(a, r, under=0):  # a: -1..1 across, r: 0..1 outward. It starts on the rim, bends down to the sides and runs out to nothing at the temples
    ph = a * math.radians(62); q = crown(ph, 0); k = max(0, 1 - abs(a) ** 2.4) ** .62; e = q + unit(V(math.sin(ph) * .30, 0, 1)) * .069 * k * r; e[1] -= k * (.0085 * r + .0045 * r * r + r * 1.7 * e[0] ** 2) + under * .0030 * k ** .5 * (1 - .5 * r ** 8) - .0006; return e
NB, NR = 60, 14; topb = [[brim(-1 + 2 * i / NB, r / NR) for i in range(NB + 1)] for r in range(NR + 1)]; botb = [[brim(-1 + 2 * i / NB, r / NR, 1) for i in range(NB + 1)] for r in range(NR + 1)]; fl = lambda g: [q for r in g for q in r]; m = NB + 1
c.add(fl(topb), [[r * m + i, r * m + i + 1, (r + 1) * m + i + 1, (r + 1) * m + i] for r in range(NR) for i in range(NB)], 'cap'); c.add(fl(botb), [[r * m + i, (r + 1) * m + i, (r + 1) * m + i + 1, r * m + i + 1] for r in range(NR) for i in range(NB)], 'cap'); tube(c, [(a + b) / 2 for a, b in zip(topb[-1], botb[-1])], .0019, 'cap', 8)
for r in (.18, .34, .5, .66, .82, .94): tube(c, [brim(a, r) + V(0, .0002, 0) for a in np.linspace(-.96, .96, 50)], .0004, 'capline', 5, caps=False)
for k in range(3): tube(c, [crown(math.radians(x * 15), .46 + .085 * (1 - k) + .035 * math.sin(x * 7.5 + k * .6), .0008) for x in np.linspace(-1, 1, 50)], .0015, 'capline', 7)  # three stitched waves
cap = c.build(angle=45)

# ---------------------------------------------------------------- cloth
def cut(bm, sel, p, n): return bmesh.ops.bisect_plane(bm, geom=[g for g in bm.verts[:] + bm.edges[:] + bm.faces[:] if sel(g)], plane_co=p, plane_no=n, clear_outer=True)
def sub(keep):
    bm = bmesh.new(); bm.from_mesh(coll); bm.verts.ensure_lookup_table(); lay = bm.verts.layers.float.new('arm'); nk = bm.verts.layers.float.new('neck')
    for v in bm.verts: v[lay] = arm[v.index]; v[nk] = neckw[v.index]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v, v[lay], v[nk])], context='VERTS'); return bm, lay
def center(g): return g.co if isinstance(g, bmesh.types.BMVert) else (sum((v.co for v in g.verts), Vector()) / len(g.verts))
def loops(bm):
    es = {e for e in bm.edges if e.is_boundary}; out = []
    while es:
        e = es.pop(); l = [e.verts[0], e.verts[1]]
        while True:
            nx = next((x for x in l[-1].link_edges if x in es), None)
            if not nx: break
            es.discard(nx); w = nx.other_vert(l[-1])
            if w is l[0]: break
            l.append(w)
        out.append(l)
    return out
def extend(bm, loop, rows, place):
    prev = loop; L = len(loop)
    for r in range(1, rows + 1):
        new = [bm.verts.new(place(v0.co, r / rows)) for v0 in loop]
        for i in range(L):
            try: bm.faces.new([prev[i], prev[(i + 1) % L], new[(i + 1) % L], new[i]])
            except ValueError: pass
        prev = new
    return prev
def remesh(o, size=.0082):
    """Even quads of about 8 mm, so that folds can form anywhere."""
    area = sum(p.area for p in o.data.polygons); [x.select_set(False) for x in bpy.context.view_layer.objects]; o.select_set(True); bpy.context.view_layer.objects.active = o
    r = bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=False, use_preserve_sharp=False, use_preserve_boundary=True, mode='FACES', target_faces=int(area / size ** 2), seed=1); print('remesh', o.name, r, len(o.data.vertices))
    for p in o.data.polygons: p.use_smooth = True
    return o
def finish(bm, name, mat, levels=1, even=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o); m.materials.append(material(mat)); bpy.context.view_layer.objects.active = o
    if not levels: return remesh(o) if even else o
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = levels; s.render_levels = levels; mm = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = mm; mm.name = name
    for p in mm.polygons: p.use_smooth = True
    return o
def keepout(o, tree, gap, groups=None):
    for v in o.data.vertices:
        q, n, i, d = tree.find_nearest(v.co)
        if q is not None and (v.co - q).dot(n) < gap: v.co = q + n * gap
def smooth(bm, k, f=.5, sel=None):
    vs = [v for v in bm.verts if not v.is_boundary and (sel is None or sel(v))]
    for _ in range(k): bmesh.ops.smooth_vert(bm, verts=vs, factor=f, use_axis_x=True, use_axis_y=True, use_axis_z=True)
tree = BVHTree.FromPolygons([tuple(x) for x in co], faces)

# trousers: wide legs round the leg's own axis
bm, _ = sub(lambda v, a, n: a < .3 and v.co.z < 1.02); cut(bm, lambda g: True, (0, -.02, .945), (0, -.10, 1)); cut(bm, lambda g: True, (0, 0, .11), (0, 0, -1))
AXIS = np.array([[.092, -.030, .84], [.112, -.043, .65], [.134, -.045, .466], [.149, -.030, .264], [.163, -.022, .10], [.166, -.030, .0]]); RAD = np.array([.108, .102, .094, .0885, .086, .087])
def leg(z): return [np.interp(-z, -AXIS[:, 2], AXIS[:, k]) for k in (0, 1)], np.interp(-z, -AXIS[:, 2], RAD)
def widen(p):
    s = 1 if p.x > 0 else -1; (lx, ly), R = leg(p.z); d = np.array([p.x - s * lx, p.y - ly]); r = np.linalg.norm(d) or 1e-6; k = min(1, max(0, (.86 - p.z) / .16)); k = k * k * (3 - 2 * k); r2 = r + (max(r + .012, R) - r) * k; q = np.array([s * lx, ly]) + d / r * r2; q[0] = s * max(.0045, s * q[0]); return Vector((q[0], q[1], p.z))
bm.normal_update()
for v in bm.verts: v.co += v.normal * (.005 + .010 * min(1, max(0, (.93 - v.co.z) / .10)))
smooth(bm, 8, .5, lambda v: v.co.z > .70)
for v in bm.verts:
    if abs(v.co.x) < .05 and .70 < v.co.z < .86: v.co.z -= .022 * (1 - abs(v.co.x) / .05)
    v.co = widen(v.co)
for l in loops(bm):
    if np.mean([v.co.z for v in l]) < .3: extend(bm, l, 5, lambda p, u: widen(Vector((p.x, p.y, p.z + (.030 + .066 * min(1, max(0, (-.02 - p.y) / .07)) - p.z) * u))))
trousers = finish(bm, 'trousers', 'jeans', 0, WHAT == 'trousers')

# tee: torso and the top of the arms, then longer sleeves and hem
S0, E0 = np.array([.157, -.026, 1.283]), np.array([.318, -.031, 1.11]); ad = (E0 - S0); al = np.linalg.norm(ad); ad /= al
bm, lay = sub(lambda v, a, n: v.co.z > .84 and n < .97)
cut(bm, lambda g: True, (0, -.02, 1.352), (0, -.38, 1))
for s in (1, -1):
    d = Vector((s * ad[0], ad[1], ad[2])); p0 = Vector((s * S0[0], S0[1], S0[2])) + d * al * .34; cut(bm, lambda g: s * center(g).x > .13 and center(g).z > .7 and (center(g).z > 1.13 or s * center(g).x > .2), p0, d)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .235 or (abs(v.co.x) > .20 and v.co.z < 1.14)], context='VERTS'); cut(bm, lambda g: True, (0, 0, .90), (0, 0, -1)); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.normal_update()
for v in bm.verts: v.co += v.normal * .016
smooth(bm, 26, .5); print('TEE LOOPS', [(len(l), np.round(np.mean([v.co for v in l], 0), 3)) for l in loops(bm)])
def boxy(p):
    k = min(1, max(0, (1.285 - p.z) / .15)); k = k * k * (3 - 2 * k); a = math.atan2(p.y + .02, p.x); R = 1 / ((abs(math.cos(a)) / .192) ** 2.6 + (abs(math.sin(a)) / .152) ** 2.6) ** (1 / 2.6); r = math.hypot(p.x, p.y + .02); r2 = r + (max(R, r + .01) - r) * k; return Vector((r2 * math.cos(a), r2 * math.sin(a) - .02, p.z))
for v in bm.verts:
    if abs(v.co.x) < .215 or v.co.z < 1.1: v.co = boxy(v.co)
for l in loops(bm):
    m = np.mean([v.co for v in l], 0)
    if m[2] < .95: extend(bm, l, 6, lambda p, u: boxy(Vector((p.x, p.y, p.z + (.80 - p.z) * u))))
    elif abs(m[0]) > .12:
        s = 1 if m[0] > 0 else -1; d = np.array([s * ad[0], ad[1], ad[2]]); o0 = np.array([s * S0[0], S0[1], S0[2]])
        def sleeve(p, u):
            q = np.array(p) - o0; t = q @ d; r = q - d * t; rl = np.linalg.norm(r); rr = rl + (max(rl + .004, .076) - rl) * u; return Vector(o0 + d * (t + (al * .98 - t) * u) + r / rl * rr)
        extend(bm, l, 7, sleeve)
smooth(bm, 10, .5, lambda v: v.co.z > 1.05); tee = finish(bm, 'tee', 'tee', 0, WHAT == 'tee'); print('CLOTH', len(trousers.data.vertices), len(tee.data.vertices))
keepout(trousers, tree, .004); keepout(tee, tree, .006)

def collide(o, th=.003): m = o.modifiers.new('col', 'COLLISION'); o.collision.thickness_outer = th; o.collision.cloth_friction = 12; return m
def drape(o, frames, pin=None, grow=0., **k):
    if pin: g = o.vertex_groups.new(name='pin'); [g.add([v.index], pin(v.co), 'REPLACE') for v in o.data.vertices if pin(v.co) > 0]
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .22; s.tension_stiffness = s.compression_stiffness = k.get('stiff', 18); s.shear_stiffness = 6; s.bending_stiffness = k.get('bend', .35); s.tension_damping = s.compression_damping = 8; s.air_damping = 2; s.shrink_min = s.shrink_max = -grow
    if pin: s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = .0035; c.use_self_collision = True; c.self_distance_min = .0025; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; scene.frame_start = 1; scene.frame_end = frames; t = time.time()
    for f in range(1, frames + 1): scene.frame_set(f); o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mm = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = mm; mm.name = o.name; print(o.name, 'draped in', round(time.time() - t, 1), 's', 'z', round(min(v.co.z for v in mm.vertices), 3), round(max(v.co.z for v in mm.vertices), 3), flush=True); scene.frame_set(1)
F = int(os.environ.get('FRAMES', 40))
def store(o): np.savez(os.path.join(CACHE, f'cloth_{o.name}.npz'), v=np.array([v.co for v in o.data.vertices]), f=np.array([list(p.vertices) if len(p.vertices) == 4 else [*p.vertices, -1] for p in o.data.polygons]), b=np.array(BEFORE[o.name]))
BEFORE = {o.name: [tuple(v.co) for v in o.data.vertices] for o in (trousers, tee)}
if WHAT == 'trousers': collide(bodyc); hard = [i for i in range(len(shoes))]
if WHAT == 'trousers':  # shoes without laces and bows, which would catch the hem
    for o in shoes:
        m = o.data.copy(); q = bpy.data.objects.new('hard', m); scene.collection.objects.link(q); b2 = bmesh.new(); b2.from_mesh(m); ok = {i for i, x in enumerate(m.materials) if x.name in ('suede', 'sole', 'gum')}; bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.material_index not in ok], context='FACES'); b2.to_mesh(m); b2.free(); collide(q, .003)
    drape(trousers, F, pin=lambda p: 1 if p.z > .915 else (max(0, (p.z - .895) / .02)), grow=.022, bend=2.5, stiff=22); store(trousers)
if WHAT == 'tee': collide(bodyc); collide(trousers, .002); drape(tee, F, grow=.012, bend=3.0, stiff=22); store(tee)
if WHAT == 'join':
    for o in (trousers, tee):
        z = np.load(os.path.join(CACHE, f'cloth_{o.name}.npz')); m = bpy.data.meshes.new(o.name); m.from_pydata(z['v'].tolist(), [], [[i for i in f if i >= 0] for f in z['f'].tolist()]); m.materials.append(o.data.materials[0]); o.data = m; at = m.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
        for i, b in enumerate(z['b']): at.data[i].vector = b
        for p in m.polygons: p.use_smooth = True
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(CACHE, 'rider_dressed.blend'))
