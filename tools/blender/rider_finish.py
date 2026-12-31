"""Step 3 of the rider: skeleton, weights, clean cloth, shading, export.
blender -b .cache/rider_dressed.blend -P tools/blender/rider_finish.py [-- lite]  ->  public/assets/models/rider[_lite].glb, src/data/rider.json"""
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); LITE = 'lite' in sys.argv; D = bpy.data; scene = bpy.context.scene
body, rig = D.objects['body'], D.objects['rig']; dg = bpy.context.evaluated_depsgraph_get()

# ---------------------------------------------------------------- skeleton: which bones of the base become which of ours
SIDE = lambda s: {f'clav{s}': [f'clavicle.{s}', f'shoulder01.{s}'], f'arm{s}': [f'upperarm01.{s}'], f'arm2{s}': [f'upperarm02.{s}'], f'fore{s}': [f'lowerarm01.{s}'], f'fore2{s}': [f'lowerarm02.{s}'], f'hand{s}': [f'wrist.{s}'] + [f'metacarpal{i}.{s}' for i in range(1, 5)],
    **{f'{f}{k}{s}': [f'finger{i}-{k}.{s}'] for i, f in enumerate('timrp', 1) for k in (1, 2, 3)}, f'thigh{s}': [f'upperleg01.{s}'], f'thigh2{s}': [f'upperleg02.{s}'], f'shin{s}': [f'lowerleg01.{s}'], f'shin2{s}': [f'lowerleg02.{s}'], f'foot{s}': [f'foot.{s}'], f'toes{s}': [f'toe{i}-{k}.{s}' for i in range(1, 6) for k in (1, 2, 3)], f'eye{s}': [f'eye.{s}'], f'lidU{s}': [f'orbicularis03.{s}'], f'lidL{s}': [f'orbicularis04.{s}']}
MAP = {'hips': ['root', 'pelvis.L', 'pelvis.R', 'spine05'], 'belly': ['spine04', 'spine03'], 'chest': ['spine02', 'spine01', 'breast.L', 'breast.R'], 'neck': ['neck01', 'neck02'], 'neck2': ['neck03'], 'head': ['head'], **SIDE('L'), **SIDE('R')}
PARENT = {'belly': 'hips', 'chest': 'belly', 'neck': 'chest', 'neck2': 'neck', 'head': 'neck2'}
for s in 'LR':
    PARENT.update({f'clav{s}': 'chest', f'arm{s}': f'clav{s}', f'arm2{s}': f'arm{s}', f'fore{s}': f'arm2{s}', f'fore2{s}': f'fore{s}', f'hand{s}': f'fore2{s}', f'thigh{s}': 'hips', f'thigh2{s}': f'thigh{s}', f'shin{s}': f'thigh2{s}', f'shin2{s}': f'shin{s}', f'foot{s}': f'shin2{s}', f'toes{s}': f'foot{s}', f'eye{s}': 'head', f'lidU{s}': 'head', f'lidL{s}': 'head'})
    for f in 'timrp': PARENT.update({f'{f}1{s}': f'hand{s}', f'{f}2{s}': f'{f}1{s}', f'{f}3{s}': f'{f}2{s}'})
head = lambda n: np.array(rig.data.bones[n].head_local); J = {k: head(v[0]) for k, v in MAP.items()}
J['belly'] = head('spine04'); J['chest'] = head('spine02'); J['hips'] = np.array([0, -.020, .862])
for s, k in (('L', 1), ('R', -1)): J[f'toes{s}'] = np.array([k * .168, -.135, .012])
TAIL = np.array([[0, .058, 1.563], [0, .092, 1.520], [0, .100, 1.455], [0, .097, 1.390], [0, .088, 1.325], [0, .078, 1.262]])
for i in range(5): J[f'tail{i + 1}'] = TAIL[i]; PARENT[f'tail{i + 1}'] = f'tail{i}' if i else 'head'
for n, p in (('hemF', (0, -.135, 1.03)), ('hemB', (0, .085, 1.03)), ('hemL', (.150, -.02, 1.03)), ('hemR', (-.150, -.02, 1.03))): J[n] = np.array(p); PARENT[n] = 'belly'
BONES = list(J); IDX = {b: i for i, b in enumerate(BONES)}; NB = len(BONES); print('BONES', NB)

# ---------------------------------------------------------------- weights of the base body
me = D.meshes.new_from_object(body.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); N = len(me.vertices); co = np.array([v.co for v in me.vertices]); faces = [list(p.vertices) for p in me.polygons]
back = {o: k for k, v in MAP.items() for o in v}; gid = {}
for g in body.vertex_groups:
    n = g.name
    if n in back: gid[g.index] = IDX[back[n]]
    elif n in rig.data.bones: gid[g.index] = IDX['head']
WB = np.zeros((N, NB))
for v in me.vertices:
    for g in v.groups:
        if g.group in gid: WB[v.index, gid[g.group]] += g.weight
WB /= np.maximum(WB.sum(1, keepdims=True), 1e-9); tree = BVHTree.FromPolygons([tuple(c) for c in co], faces); trees = [BVHTree.FromPolygons([tuple(c) for c in co], [f for f in faces if np.mean(co[f, 0]) * s > -.001]) for s in (1, -1)]; keepf = [[f for f in faces if np.mean(co[f, 0]) * s > -.001] for s in (1, -1)]
def neighbours(m): e = np.array([x.vertices[:] for x in m.edges]); return np.concatenate([e, e[:, ::-1]])
def blur(A, e, n, k=.5, mask=None):
    cnt = np.bincount(e[:, 0], minlength=len(A)).astype(float); cnt[cnt == 0] = 1
    for _ in range(n): S = np.zeros_like(A); np.add.at(S, e[:, 0], A[e[:, 1]]); q = A * (1 - k) + S / cnt[:, None] * k; A = q if mask is None else A + (q - A) * mask[:, None]
    return A
def take(m, sided=None, it=6):
    W = np.zeros((len(m.vertices), NB))
    for v in m.vertices:
        t, F = tree, faces
        if sided and v.co.z < sided and abs(v.co.x) > .002: i = 0 if v.co.x > 0 else 1; t, F = trees[i], keepf[i]
        q, n, f, d = t.find_nearest(v.co); vs = F[f]; w = 1 / (np.linalg.norm(co[vs] - np.array(q), axis=1) + 1e-5) ** 1.5; W[v.index] = (WB[vs] * (w / w.sum())[:, None]).sum(0)
    return blur(W, neighbours(m), it)
def setw(o, W):
    o.vertex_groups.clear(); gs = [o.vertex_groups.new(name=b) for b in BONES]; W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); top = np.argsort(-W, 1)[:, :4]
    for i, t in enumerate(top):
        q = W[i, t]; q = np.where(q < .012, 0, q); q /= q.sum()
        for b, x in zip(t, q):
            if x > 0: gs[b].add([i], float(x), 'REPLACE')
def rigid(o, b): W = np.zeros((len(o.data.vertices), NB)); W[:, IDX[b]] = 1; return W
def mesh(o): o.parent = None; o.modifiers.clear(); return o
def new(name, m, mat=None): o = D.objects.new(name, m); scene.collection.objects.link(o); return o
def xyz(m): a = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def put(m, a): m.vertices.foreach_set('co', a.ravel()); m.update()

# ---------------------------------------------------------------- cloth: relax pinches, add collar and hems, lay out the pictures
def relax(o, rounds=5):
    m = o.data; e = neighbours(m); ang = np.zeros(len(m.vertices)); bm = bmesh.new(); bm.from_mesh(m)
    for x in bm.edges:
        if len(x.link_faces) == 2: a = x.calc_face_angle(0); ang[x.verts[0].index] = max(ang[x.verts[0].index], a); ang[x.verts[1].index] = max(ang[x.verts[1].index], a)
    bm.free(); k = np.clip((ang - .75) / .5, 0, 1)[:, None]; k = np.clip(blur(k, e, 3) * 2.4, 0, 1)[:, 0]; edge = {v for x in m.edges for v in x.vertices if False}; put(m, blur(xyz(m), e, 26, .6, k)); put(m, blur(xyz(m), e, 1, .35)); print('relaxed', o.name, int((k > .3).sum()))
def outward(o, gap):
    for v in o.data.vertices:
        q, n, i, d = tree.find_nearest(v.co)
        if q is not None and (v.co - q).dot(n) < gap and d < .03: v.co = q + n * gap
tee, trousers, cap, sL, sR = (mesh(D.objects[n]) for n in ('tee', 'trousers', 'cap', 'shoeL', 'shoeR')); relax(tee); relax(trousers); outward(tee, .006); outward(trousers, .003)
for v in trousers.data.vertices:  # what the shirt hides lies flat on the body
    k = min(1, max(0, (v.co.z - .795) / .035))
    if k > 0: q, n, i, d = tree.find_nearest(v.co); v.co = v.co.lerp(q + n * .0015, k)
trousers.data.update(); tt = BVHTree.FromObject(trousers, bpy.context.evaluated_depsgraph_get())
for _ in range(3):
    for v in tee.data.vertices:
        if v.co.z < .93:
            q, n, i, d = tt.find_nearest(v.co, .05)
            if q is not None and (v.co - q).dot(n) < .007: v.co += n * (.007 - (v.co - q).dot(n))
    put(tee.data, blur(xyz(tee.data), neighbours(tee.data), 1, .3))
def rims(m):
    bm = bmesh.new(); bm.from_mesh(m); es = {e for e in bm.edges if e.is_boundary}; out = []
    while es:
        e = es.pop(); l = [e.verts[0], e.verts[1]]
        while True:
            nx = next((x for x in l[-1].link_edges if x in es), None)
            if not nx: break
            es.discard(nx); w = nx.other_vert(l[-1])
            if w is l[0]: break
            l.append(w)
        if len(l) > 20: out.append(np.array([v.co for v in l]))
    bm.free(); return out
sys.path.insert(0, HERE); from shapes import Part, tube, unit, TAU
import shapes
G = lambda p: np.array([p[0], p[2], -p[1]])
def closed(l, n, it=4):
    l = np.array([G(p) for p in l]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([l, l[:1]]), axis=0), axis=1))]); t = np.linspace(0, d[-1], n, endpoint=False); q = np.array([np.interp(t, d, np.append(l[:, k], l[0, k])) for k in range(3)]).T
    for _ in range(it): q = (np.roll(q, 1, 0) + q * 2 + np.roll(q, -1, 0)) / 4
    return q
def ringtube(p, q, r, mat, n=6): q = list(q); shapes.tube(p, q + [q[0], q[1]], r, mat, n, caps=False)
trim = Part('trim')
for l in rims(tee.data):
    c = l.mean(0); q = closed(l, 110 if c[2] < 1.0 else 72)
    if c[2] > 1.3:  # ribbed collar: a band that stands up a little
        cc = q.mean(0); rows = []
        for u, h in ((0, -.004), (0, .0005), (.35, .0012), (.7, .0012), (1, .0004), (1, -.002), (.5, -.0028)): rows.append([a + (np.array([cc[0], a[1], cc[2] - .0]) - a) * .135 * u + np.array([0, .0105 * u, 0]) + unit((a - cc) * np.array([1, 0, 1])) * h for a in q])
        rows = [r + [r[0]] for r in rows]; n = len(rows[0]); vs = [x for r in rows for x in r]; k = len(rows)
        trim.add(vs, [[i * n + j, i * n + j + 1, ((i + 1) % k) * n + j + 1, ((i + 1) % k) * n + j] for i in range(k) for j in range(n - 1)], 'rib', [[(j * .5, i * .2), ((j + 1) * .5, i * .2), ((j + 1) * .5, (i + 1) * .2), (j * .5, (i + 1) * .2)] for i in range(k) for j in range(n - 1)])
    else: ringtube(trim, q, .0012, 'teehem')
for l in rims(trousers.data):
    if l.mean(0)[2] < .3: ringtube(trim, closed(l, 72, 2), .0013, 'jeanshem')
shapes.MATS.update(rib=((.6, .55, .45), .85, 0, 0), teehem=((.6, .55, .45), .85, 0, 0), jeanshem=((.03, .034, .042), .85, 0, 0)); trim = trim.build(angle=60)
bm = bmesh.new(); bm.from_mesh(trousers.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > .885], context='FACES'); bm.to_mesh(trousers.data); bm.free()
AR = np.array([.157, -.026, 1.283]); AD = np.array([.161, -.005, -.173]); AD /= np.linalg.norm(AD)
def cyl(o, kind):
    m = o.data; [m.uv_layers.remove(u) for u in list(m.uv_layers)]; U = m.uv_layers.new(name='UVMap').data; P = m.uv_layers.new(name='print').data; c = xyz(m); lay = np.array([[.092, -.030, .84], [.112, -.043, .65], [.134, -.045, .466], [.149, -.030, .264], [.163, -.022, .10], [.166, -.030, .0]])
    for p in m.polygons:
        q = c[list(p.vertices)]; mid = q.mean(0); s = 1 if mid[0] > 0 else -1; nf = p.normal
        if kind == 'tee' and abs(mid[0]) > .19 and mid[2] > 1.08: d = AD * [s, 1, 1]; o0 = AR * [s, 1, 1]; r = q - o0; v = r @ d; r = r - v[:, None] * d; e1 = np.array([0, 1, 0]); e2 = np.cross(d, e1); a = np.arctan2(r @ e2, r @ e1); R = .07
        elif kind == 'tee': a = np.arctan2(q[:, 0], -(q[:, 1] + .02)); v = q[:, 2]; R = .165
        else: x = np.interp(-q[:, 2], -lay[:, 2], lay[:, 0]) * s; y = np.interp(-q[:, 2], -lay[:, 2], lay[:, 1]); a = np.arctan2(q[:, 0] - x, -(q[:, 1] - y)); v = q[:, 2]; R = .09
        a = np.where(a - a[0] > math.pi, a - TAU, np.where(a - a[0] < -math.pi, a + TAU, a)); arm = kind == 'tee' and abs(mid[0]) > .19 and mid[2] > 1.08
        for l, aa, vv, qq in zip(p.loop_indices, a, v, q):
            U[l].uv = (aa * R * 10, vv * 10); front = nf.y < 0
            P[l].uv = (9, 9) if kind != 'tee' or arm else (((qq[0] + .20) / .40) * .5 if front else .5 + ((.20 - qq[0]) / .40) * .5, (qq[2] - .90) / .45)  # left half: chest, right half: back; right way round for whoever looks at it
cyl(tee, 'tee'); cyl(trousers, 'jeans')

# ---------------------------------------------------------------- skin that shows, socks, eyes, hair
def part(name, keep, src=me):
    m = src.copy(); bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(m); bm.free(); return new(name, m)
skin = part('skin', lambda c: (c.z > 1.285 and abs(c.x) < .115 and not (c.z > 1.574 + .10 * max(0, -c.y - .07)) or abs(c.x) > .19 and c.z > .8)); sock = part('sock', lambda c: .045 < c.z < .25 and c.z < .8)
for v in sock.data.vertices: v.co += v.normal * .0028
def mat(o, *names):
    o.data.materials.clear()
    for n in names: o.data.materials.append(shapes.material(n))
def only(o, n):
    mat(o, n)
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
for o, n in ((skin, 'skin'), (sock, 'sock'), (tee, 'tee'), (trousers, 'jeans')): only(o, n)
W = {}; ev = lambda n: D.meshes.new_from_object(D.objects[n].evaluated_get(dg), depsgraph=dg)
def flat(n, name, lv):
    o = D.objects[n]
    for x in o.modifiers:
        if x.type == 'SUBSURF': x.levels = lv; x.render_levels = lv; x.show_viewport = lv > 0
    dg.update(); m = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); put(m, xyz(m) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)); q = new(name, m); return q
eyes = flat('eyes', 'eyeballs', 0); brows = flat('eyebrows', 'brows', 1); lashes = flat('eyelashes', 'lashes', 1); hair = flat('hair', 'hairs', 0 if LITE else 1)
# pieces of the hair: what reaches far down behind the head is the tail
bm = bmesh.new(); bm.from_mesh(hair.data); bm.verts.ensure_lookup_table(); seen = set(); tailv = set(); gone = []
for v in bm.verts:
    if v.index in seen: continue
    st, comp = [v], []
    seen.add(v.index)
    while st:
        x = st.pop(); comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y.index not in seen: seen.add(y.index); st.append(y)
    c = np.array([x.co for x in comp]); tail = c[:, 2].min() < 1.40 and c[:, 1].min() > .02
    if tail: tailv |= {x.index for x in comp}
tl = bm.verts.layers.float.new('tail')
for v in bm.verts: v[tl] = 1. if v.index in tailv else 0.
inside = lambda c: ((c.x / .0835) ** 2 + ((c.y + .0315) / .1035) ** 2 < 1) and c.z > 1.566 + .010 * (-c.y / .1) and c.y < .045
bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(inside(v.co) and v[tl] < .5 for v in f.verts)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
capw = [((v.co.x / .0835) ** 2 + ((v.co.y + .0315) / .1035) ** 2, v) for v in bm.verts if v[tl] < .5 and v.co.z > 1.545]
for r, v in capw:
    if r > .90: k = math.sqrt(.90 / r); v.co.x *= k; v.co.y = (v.co.y + .0315) * k - .0315
tailflag = np.array([v[tl] for v in bm.verts]); bm.to_mesh(hair.data); bm.free(); only(hair, 'hair'); only(brows, 'brow'); only(lashes, 'lash'); only(eyes, 'eye')

# ---------------------------------------------------------------- weights for every piece
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
W['skin'] = take(skin.data, it=0); W['sock'] = take(sock.data, .8, 2)
w = take(trousers.data, .82, 8); W['trousers'] = w
w = take(tee.data, None, 14); c = xyz(tee.data)
for s in 'LR':  # the shirt follows the legs only a little
    for b in ('thigh', 'thigh2'): m_ = w[:, IDX[b + s]] * .72; w[:, IDX[b + s]] -= m_; w[:, IDX['hips']] += m_
arm = sum(w[:, IDX[b + s]] for s in 'LR' for b in ('arm', 'arm2', 'fore', 'clav')); k = (1 - smoothstep(.80, 1.03, c[:, 2])) * .85 * (1 - np.clip(arm * 1.5, 0, 1)); a = np.arctan2(c[:, 0] / .19, -(c[:, 1] + .02) / .15); f = {'hemF': np.clip(np.cos(a), 0, 1) ** 2, 'hemB': np.clip(-np.cos(a), 0, 1) ** 2, 'hemL': np.clip(np.sin(a), 0, 1) ** 2, 'hemR': np.clip(-np.sin(a), 0, 1) ** 2}; w *= (1 - k)[:, None]
for n, v in f.items(): w[:, IDX[n]] += k * v
W['tee'] = w
ct = xyz(trim.data); T2 = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o in (tee, trousers)]; wt = np.zeros((len(ct), NB))
for i, p in enumerate(ct): j = 0 if p[2] > .5 else 1; o = (tee, trousers)[j]; q, n, fi, d = T2[j].find_nearest(Vector(p)); vs = list(o.data.polygons[fi].vertices); wt[i] = W[('tee', 'trousers')[j]][vs].mean(0)
W['trim'] = wt
for o, s in ((sL, 'L'), (sR, 'R')): c = xyz(o.data); t = smoothstep(.115, .150, -c[:, 1]); q = np.zeros((len(c), NB)); q[:, IDX['toes' + s]] = t * .85; q[:, IDX['foot' + s]] = 1 - t * .85; W[o.name] = q
W['cap'] = rigid(cap, 'head'); W['brows'] = take(brows.data, it=0); W['lashes'] = take(lashes.data, it=0); W['eyeballs'] = np.zeros((len(eyes.data.vertices), NB)); W['eyeballs'][np.arange(len(eyes.data.vertices)), [IDX['eyeL'] if v.co.x > 0 else IDX['eyeR'] for v in eyes.data.vertices]] = 1
c = xyz(hair.data); q = np.zeros((len(c), NB)); u = np.clip((1.563 - c[:, 2]) / (1.563 - 1.262), 0, 1) * 5
for i in range(len(c)):
    if tailflag[i] < .5: q[i, IDX['head']] = 1; continue
    x = u[i] - .5
    if x < 0: q[i, IDX['tail1']] = 1 + x; q[i, IDX['head']] = -x
    else: j = min(4, int(x)); e = min(1, x - j); q[i, IDX[f'tail{j + 1}']] = 1 - e; q[i, IDX[f'tail{min(5, j + 2)}']] += e
W['hairs'] = q
OB = dict(skin=skin, sock=sock, trousers=trousers, tee=tee, trim=trim, shoeL=sL, shoeR=sR, cap=cap, brows=brows, lashes=lashes, eyeballs=eyes, hairs=hair)
for n, o in OB.items(): setw(o, W[n])
if not LITE:  # rounder head and arms
    s = skin.modifiers.new('s', 'SUBSURF'); s.levels = 1; m = D.meshes.new_from_object(skin.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); skin.modifiers.clear(); skin.data = m
else:
    for n, r in dict(tee=.42, trousers=.32, trim=.5, shoeL=.3, shoeR=.3, cap=.24).items():
        o = OB[n]; bpy.context.view_layer.objects.active = o; x = o.modifiers.new('d', 'DECIMATE'); x.ratio = r; m = D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); o.modifiers.clear(); o.data = m
        for p in m.polygons: p.use_smooth = True

# ---------------------------------------------------------------- folds and corners get darker (vertex colours)
vs, fs, n0 = [], [], 0
for n, o in OB.items():
    if n in ('lashes', 'brows'): continue
    vs += [v.co.copy() for v in o.data.vertices]; fs += [[i + n0 for i in p.vertices] for p in o.data.polygons]; n0 = len(vs)
big = BVHTree.FromPolygons(vs, fs); rng = np.random.default_rng(1); dirs = rng.normal(size=(14 if LITE else 26, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
for n, o in OB.items():
    m = o.data; at = m.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); val = np.ones((len(m.vertices), 1))
    if n not in ('lashes', 'brows', 'eyeballs'):
        for v in m.vertices:
            p = v.co + v.normal * .0012; h = t = 0; nn = v.normal
            for d in dirs:
                w = nn.x * d[0] + nn.y * d[1] + nn.z * d[2]; e = d if w > 0 else -d; w = abs(w); t += w; r = big.ray_cast(p, Vector(e), .10)
                if r[0] is not None: h += w * (1 - r[3] / .10) ** .6
            val[v.index] = 1 - h / t
        val = blur(val, neighbours(m), 1, .4)
    for i, x in enumerate(val[:, 0]): at.data[i].color = (x, x, x, 1)

# ---------------------------------------------------------------- armature and export
for o in list(D.objects):
    if o not in OB.values(): D.objects.remove(o)
arm = D.armatures.new('rider'); ao = D.objects.new('rider', arm); scene.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for b in BONES: e = arm.edit_bones.new(b); e.head = J[b]; e.tail = Vector(J[b]) + Vector((0, 0, .04))
for b, p in PARENT.items(): arm.edit_bones[b].parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in OB.values(): o.parent = ao; x = o.modifiers.new('a', 'ARMATURE'); x.object = ao
print('TRIANGLES', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in OB.items()}, sum(len(p.vertices) - 2 for o in OB.values() for p in o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, f'.cache/rider_final{"_lite" if LITE else ""}.blend'), copy=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, f'public/assets/models/rider{"_lite" if LITE else ""}.glb'), export_format='GLB', export_yup=True, export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False, export_skins=True, export_materials='EXPORT', export_image_format='NONE')
if not LITE: json.dump(dict(joints={b: [round(float(x), 5) for x in G(J[b])] for b in BONES}, parent=PARENT, sole=-.024), open(os.path.join(ROOT, 'src/data/rider.json'), 'w'))
