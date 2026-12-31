"""Shapes for the bike, written in game space: x to the rider's left, y up, z forward, metres. Blender gets (x, -z, y)."""
import bpy, math
import numpy as np
from mathutils import Vector

TAU = math.tau
def V(x, y, z): return np.array([x, y, z], float)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) or 1)

class Part:
    """Collects vertices, faces, UVs and material names, then becomes one Blender object."""
    def __init__(self, name): self.name, self.v, self.f, self.uv, self.m, self.sharp = name, [], [], [], [], []
    def add(self, verts, faces, mat, uvs=None, flat=False):
        n = len(self.v); self.v += [tuple(p) for p in verts]
        for i, f in enumerate(faces):
            self.f.append([a + n for a in f]); self.m.append(mat); self.sharp.append(flat)
            self.uv.append(uvs[i] if uvs else None)
        return n
    def grid(self, rows, mat, uv=None, close_v=False, flip=False, flat=False):
        """rows: list of rings (each a list of points). Ring points run round, rows run along."""
        R, C = len(rows), len(rows[0]); verts = [p for r in rows for p in r]; faces, uvs = [], []
        for i in range(R - 1 + (1 if close_v else 0)):
            i2 = (i + 1) % R
            for j in range(C):
                j2 = (j + 1) % C; q = [i * C + j, i * C + j2, i2 * C + j2, i2 * C + j]
                if uv:
                    a, b = uv(i, j), uv(i + 1, j + 1); t = [(a[0], a[1]), (a[0], b[1]), (b[0], b[1]), (b[0], a[1])]
                else: t = [(i / R, j / C), (i / R, (j + 1) / C), ((i + 1) / R, (j + 1) / C), ((i + 1) / R, j / C)]
                if flip: q.reverse(); t.reverse()
                faces.append(q); uvs.append(t)
        return self.add(verts, faces, mat, uvs, flat)
    def cap(self, ring, mat, flip=False, flat=True):
        c = np.mean(ring, axis=0); n = len(ring); f = [[n, i, (i + 1) % n] for i in range(n)]
        if flip: f = [x[::-1] for x in f]
        self.add(list(ring) + [c], f, mat, None, flat)
    def build(self, coll=None, angle=38):
        me = bpy.data.meshes.new(self.name); me.from_pydata([(x, -z, y) for x, y, z in self.v], [], self.f)
        names = list(dict.fromkeys(self.m))
        for n in names: me.materials.append(material(n))
        uvl = me.uv_layers.new(name='UVMap').data
        co = np.array(self.v)
        for p, m, uv, fl in zip(me.polygons, self.m, self.uv, self.sharp):
            p.material_index = names.index(m); p.use_smooth = not fl
            if uv:
                for l, t in zip(p.loop_indices, uv): uvl[l].uv = t
            else:  # box projection, 10 cm to the unit
                pts = co[list(p.vertices)]; nrm = np.cross(pts[1] - pts[0], pts[2] - pts[0]); k = int(np.argmax(np.abs(nrm))); a, b = [i for i in range(3) if i != k]
                for l, q in zip(p.loop_indices, pts): uvl[l].uv = (q[a] * 10, q[b] * 10)
        ob = bpy.data.objects.new(self.name, me); (coll or bpy.context.scene.collection).objects.link(ob)
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        with bpy.context.temp_override(active_object=ob, object=ob, selected_editable_objects=[ob], selected_objects=[ob]):
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        ob.select_set(False); return ob

MATS = {}
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); col, rough, metal, coat = MATS.get(name, ((.5, .5, .5), .5, 0, 0))
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04
    return m

def frames(path, up=None):
    """Tangents and turning-free side vectors along a path."""
    P = np.array(path, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    u = np.array(up if up is not None else ((0, 1, 0) if abs(T[0][1]) < .9 else (0, 0, 1)), float); u = unit(u - T[0] * (u @ T[0])); U = [u]
    for i in range(1, len(P)): u = U[-1] - T[i] * (U[-1] @ T[i]); U.append(unit(u))
    U = np.array(U); return P, T, U, np.cross(T, U)

def ring(c, u, w, ru, rw, n): return [c + u * (ru * math.cos(TAU * j / n)) + w * (rw * math.sin(TAU * j / n)) for j in range(n)]

def tube(part, path, r, mat, n=20, oval=None, up=None, caps=True, uvk=10):
    P, T, U, W = frames(path, up); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); K = len(P)
    rr = [r(i / (K - 1)) if callable(r) else r for i in range(K)]; ov = [oval(i / (K - 1)) if callable(oval) else (oval or 1) for i in range(K)]
    rows = [ring(P[i], U[i], W[i], rr[i], rr[i] * ov[i], n) for i in range(K)]
    part.grid(rows, mat, lambda i, j: (L[min(i, K - 1)] * uvk, j / n))
    if caps: part.cap(rows[0], mat, True); part.cap(rows[-1], mat)
    return rows

def line(a, b, step=.012):
    a, b = np.asarray(a, float), np.asarray(b, float); k = max(2, int(np.linalg.norm(b - a) / step) + 1); return [a + (b - a) * t for t in np.linspace(0, 1, k)]

def fillet(pts, rad, step=.006):
    """Polyline with rounded corners. rad: one radius or one per inner corner."""
    pts = [np.asarray(p, float) for p in pts]; rad = rad if isinstance(rad, (list, tuple)) else [rad] * (len(pts) - 2); out = []; last = pts[0]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]; d1, d2 = unit(a - b), unit(c - b); ang = math.acos(np.clip(d1 @ d2, -1, 1)); R = rad[i - 1]; t = R / math.tan(ang / 2)
        p1, p2 = b + d1 * t, b + d2 * t; m = b + unit(d1 + d2) * (R / math.sin(ang / 2)); out += line(last, p1, step)[:-1]
        k = max(4, int((math.pi - ang) * R / step) + 1); e1 = unit(p1 - m); e2 = unit(p2 - m); om = math.acos(np.clip(e1 @ e2, -1, 1))
        out += [m + R * (math.sin((1 - s) * om) * e1 + math.sin(s * om) * e2) / math.sin(om) for s in np.linspace(0, 1, k)][:-1]; last = p2
    return out + line(last, pts[-1], step)

def lathe(part, prof, origin, axis, mat, n=48, up=None, uvk=None, closed=False, flat=False):
    """prof: (along, radius) pairs, or (along, radius, material)."""
    ax = unit(axis); u = np.array(up if up is not None else ((0, 1, 0) if abs(ax[1]) < .9 else (0, 0, 1)), float); u = unit(u - ax * (u @ ax)); w = np.cross(ax, u); o = np.asarray(origin, float)
    rows = [ring(o + ax * p[0], u, w, max(p[1], 1e-5), max(p[1], 1e-5), n) for p in prof]; mats = [p[2] if len(p) > 2 else mat for p in prof]; L = np.concatenate([[0], np.cumsum([math.dist(a[:2], b[:2]) for a, b in zip(prof, prof[1:])])])
    seg = list(range(len(prof) - 1)) + ([len(prof) - 1] if closed else [])
    for i in seg:
        i2 = (i + 1) % len(prof); a, b = L[i], L[i2] if i2 else L[-1] + math.dist(prof[-1][:2], prof[0][:2]); k = uvk or 10
        part.grid([rows[i], rows[i2]], mats[i], lambda r, j, a=a, b=b: ((a if r == 0 else b) * k, j / n), flat=flat)

def extrude(part, outline, holes, origin, ex, ey, thick, mat, bevel=.0006, res=1):
    """Flat plate with holes, from a filled curve. outline: 2D points along ex and ey."""
    cu = bpy.data.curves.new('tmp', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(0, thick / 2 - bevel); cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel
    for poly in [outline] + holes:
        s = cu.splines.new('POLY'); s.points.add(len(poly) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, poly): p.co = (q[0], q[1], 0, 1)
    ob = bpy.data.objects.new('tmp', cu); bpy.context.scene.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ex, ey = unit(ex), unit(ey); ez = np.cross(ex, ey); o = np.asarray(origin, float)
    part.add([o + ex * v.co.x + ey * v.co.y + ez * v.co.z for v in me.vertices], [list(p.vertices) for p in me.polygons], mat)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.curves.remove(cu)

def circle(cx, cy, r, n=24, a0=0): return [(cx + r * math.cos(a0 + TAU * i / n), cy + r * math.sin(a0 + TAU * i / n)) for i in range(n)]
def rrect(cx, cy, w, h, r, n=5):
    out = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1): t = math.radians(a + 90 * i / n); out.append((cx + sx * (w / 2 - r) + r * math.cos(t), cy + sy * (h / 2 - r) + r * math.sin(t)))
    return out
def hull2(c1, r1, c2, r2, n=10):
    """Outline round two circles (a plate with two round ends)."""
    c1, c2 = np.array(c1, float), np.array(c2, float); d = c2 - c1; a = math.atan2(d[1], d[0]); b = math.acos(np.clip((r1 - r2) / np.linalg.norm(d), -1, 1)); out = []
    for t in np.linspace(a + b, a + TAU - b, n * 2): out.append(tuple(c1 + r1 * np.array([math.cos(t), math.sin(t)])))
    for t in np.linspace(a - b, a + b, n * 2): out.append(tuple(c2 + r2 * np.array([math.cos(t), math.sin(t)])))
    return out

def block(part, c, ex, ey, ez, size, mat, bevel=.002, seg=2):
    """Box with rounded edges."""
    import bmesh; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5); ex, ey, ez, c = unit(ex), unit(ey), unit(ez), np.asarray(c, float); bm.verts.index_update()
    part.add([c + ex * v.co.x + ey * v.co.y + ez * v.co.z for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat); bm.free()

def bolt(part, c, axis, r=.0035, h=.003, mat='steel', n=20):
    """Allen bolt: round head with a six-sided socket."""
    ax = unit(axis); u = unit(np.cross(ax, (0.3, 1, .2))); w = np.cross(ax, u); c = np.asarray(c, float); R = lambda rad, k, hh, m=n: [c + ax * hh + (u * math.cos(TAU * j / m) + w * math.sin(TAU * j / m)) * rad for j in range(m)]
    hexr = lambda j: r * .55 / math.cos((TAU * j / n + math.pi / 6) % (math.pi / 3) - math.pi / 6); H = lambda hh: [c + ax * hh + (u * math.cos(TAU * j / n) + w * math.sin(TAU * j / n)) * hexr(j) for j in range(n)]
    part.grid([R(r, 0, 0), R(r, 0, h * .75), R(r * .9, 0, h), H(h), H(h * .3)], mat); part.cap(H(h * .3), mat)

def weld(part, a, d, ra, b, e, rb, mat, bead=.0021, n=72, oval=1, up=None):
    """TIG bead where a tube (through a, along d, radius ra) meets the outside of another (through b, along e, radius rb)."""
    a, b, d, e = np.asarray(a, float), np.asarray(b, float), unit(d), unit(e); u = np.array(up if up is not None else ((0, 1, 0) if abs(d[1]) < .9 else (0, 0, 1)), float); u = unit(u - d * (u @ d)); w = np.cross(d, u); pts = []
    for j in range(n):
        t = TAU * j / n; p = a + u * ra * math.cos(t) + w * ra * oval * math.sin(t); q = p - b; q = q - e * (q @ e); f = d - e * (d @ e); A, B, C = f @ f, 2 * (q @ f), q @ q - rb * rb; disc = B * B - 4 * A * C
        s = (-B - math.sqrt(disc)) / (2 * A) if disc > 0 else -B / (2 * A); pts.append(p + d * s)
    P = np.array(pts); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; rows = []
    for j in range(n):
        out = unit(pts[j] - (a + d * ((pts[j] - a) @ d))); o2 = np.cross(T[j], out); r = bead * (1 + .16 * math.sin(j * TAU / 3.0)); rows.append(ring(P[j], out, o2, r, r, 8))
    part.grid(rows, mat, close_v=True)

def text_on_tube(part, text, a, b, r, angle, size, mat, font=None, lift=.00025, squeeze=1.0, mirror=False):
    """Lettering wrapped round a straight tube from a to b, centred, facing `angle` (0 up, 90 to the left side)."""
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = text; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 4
    if font: cu.font = font
    ob = bpy.data.objects.new('txt', cu); bpy.context.scene.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    for k in range(24):  # cut across, so that it can bend
        y = (k / 23 - .5) * size * 1.4; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0))
    bm.verts.index_update(); a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); m = (a + b) / 2; up = unit(np.array([0, 1, 0]) - d * d[1]); side = np.cross(up, d); side = side if side[0] > 0 else -side; s = -1 if mirror else 1; pts = []
    for v in bm.verts:
        t = math.radians(angle) - s * 0 - (v.co.y / r) * (1 if angle > 0 else -1); pts.append(m + d * (v.co.x * squeeze * s) + (up * math.cos(t) + side * math.sin(t)) * (r + lift))
    part.add(pts, [[v.index for v in f.verts] for f in bm.faces], mat); bm.free(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.curves.remove(cu)
