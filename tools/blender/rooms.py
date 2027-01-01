"""The indoor places. blender -b --factory-startup -P tools/blender/rooms.py -- hangar|court|shop [--fast]  ->  public/assets/models/rooms/<name>.glb and .cache/light/<name>_*.npy (tools/assets/light.py packs those)
The light inside is worked out here with Cycles and stored: walls and roof in one picture (`map`), everything with small parts in its corners (`v`), the floor in a picture of its own without the direct sun, which the game adds together with the rider's shadow.
All numbers are in game space: x to the left when looking along +z, y up, metres."""
import bpy, sys, os, math, json, time
import numpy as np
from mathutils import Matrix, Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); MODELS = os.path.join(ROOT, 'public/assets/models'); PH = os.path.join(ROOT, '.cache/ph'); LIGHT = os.path.join(ROOT, '.cache/light'); os.makedirs(LIGHT, exist_ok=True); os.makedirs(MODELS + '/rooms', exist_ok=True)
args = sys.argv[sys.argv.index('--') + 1:]; NAME = args[0]; FAST = '--fast' in args; bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; TAU = math.tau; V = lambda *p: np.array(p, float); unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
#   how much light each surface gives back while the light is worked out; the game has its own, finer materials under the same names
TONE = dict(conc=(.38, .36, .33), corr=(.42, .44, .44), paint=(.50, .52, .49), truss=(.16, .22, .22), dark=(.03, .03, .032), black=(.03, .03, .03), cream=(.72, .64, .50), white=(.78, .78, .76), teal=(.03, .17, .18), clay=(.55, .17, .06), wood=(.42, .29, .17), glulam=(.50, .33, .18), ply=(.48, .36, .23), steel=(.45, .45, .46), rubber=(.03, .03, .03), ball=(.52, .17, .05), mat=(.05, .13, .30), net=(.7, .7, .7), sign=(.45, .40, .32), banner=(.25, .22, .18), field=(.10, .11, .05), apron=(.34, .32, .29), tree=(.03, .035, .025), red=(.45, .05, .04), yellow=(.60, .38, .06), brass=(.5, .36, .15), paper=(.7, .66, .58))
CLOCK = time.time(); tick = lambda *a: print(f'{time.time() - CLOCK:6.0f} s', *a, flush=True)
class Pile:
    """Collects faces of many small things and turns them into one mesh."""
    def __init__(self, kind): self.kind, self.v, self.f, self.m, self.uv, self.s = kind, [], [], [], [], []
K = {k: Pile(k) for k in ('map', 'v', 'x')}; T = [np.eye(4)]
class at:
    """with at(x, y, z, ry, rx, scale): things inside are placed there."""
    def __init__(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1): c = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4); self.m = np.array(c)
    def __enter__(self): T.append(T[-1] @ self.m)
    def __exit__(self, *a): T.pop()
def sheet(mat, P, kind='v', smooth=False, flip=False, uv=None):
    """Surface through a table of points. Looked at from outside, rows run up and columns to the right."""
    P = np.asarray(P, float); I, J = P.shape[:2]; Q = (np.c_[P.reshape(-1, 3), np.ones(I * J)] @ T[-1].T)[:, :3]; k = K[kind]; n = len(k.v); k.v += [tuple(p) for p in Q]
    if uv is None: du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[I // 2], axis=0), axis=1))]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, J // 2], axis=0), axis=1))]; uv = lambda i, j: (du[j], dv[i])
    for i in range(I - 1):
        for j in range(J - 1):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; q = q[::-1] if flip else q; k.f.append([n + a * J + b for a, b in q]); k.m.append(mat); k.uv.append([uv(a, b) for a, b in q]); k.s.append(smooth)
def box(mat, x, y, z, w, h, d, ry=0, kind='v', cut=.8, skip=''):
    """Box by its middle and size. skip: sides that nobody sees, out of `xXyYzZ` (capital: the plus side)."""
    with at(x, y, z, ry):
        H = (w / 2, h / 2, d / 2)
        for a in range(3):
            for s in (1, -1):
                if 'xyz'[a].upper() * (s > 0) + 'xyz'[a] * (s < 0) in skip: continue
                u, v = [(2, 1), (0, 2), (0, 1)][a]; fl = [(s > 0), (s > 0), (s < 0)][a]; nu, nv = [max(1, math.ceil(2 * H[q] / cut - .01)) if kind == 'v' else 1 for q in (u, v)]; P = np.zeros((nv + 1, nu + 1, 3)); P[..., a] = s * H[a]; P[..., u] = np.linspace(-H[u], H[u], nu + 1)[None]; P[..., v] = np.linspace(-H[v], H[v], nv + 1)[:, None]; off = T[-1][:3, 3]; sheet(mat, P, kind, flip=fl, uv=lambda i, j, P=P, u=u, v=v: (P[i, j, u] + off[u], P[i, j, v] + off[v]))
def beam(mat, a, b, w, h, kind='v', cut=.9, up=(0, 1, 0)):
    """Square bar from a to b."""
    a, b = V(*a), V(*b); d = unit(b - a); s = np.cross(d, up); s = unit(s if np.linalg.norm(s) > 1e-3 else np.cross(d, (1, 0, 0))); u = np.cross(s, d); n = max(1, math.ceil(np.linalg.norm(b - a) / cut)) if kind == 'v' else 1; c = [s * i * w / 2 + u * j * h / 2 for i, j in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    for q in range(4): sheet(mat, [[a + c[q] + (b - a) * t for t in np.linspace(0, 1, n + 1)], [a + c[(q + 1) % 4] + (b - a) * t for t in np.linspace(0, 1, n + 1)]], kind)
    sheet(mat, [[a + c[0], a + c[3]], [a + c[1], a + c[2]]], kind); sheet(mat, [[b + c[0], b + c[1]], [b + c[3], b + c[2]]], kind)
def rod(mat, a, b, r, n=8, kind='v', cut=.9, r2=None, caps=True):
    a, b = V(*a), V(*b); d = unit(b - a); u = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (0, 0, 1))); w = np.cross(d, u); m = max(1, math.ceil(np.linalg.norm(b - a) / cut)); r2 = r if r2 is None else r2; ring = lambda c, q: [c + (u * math.cos(TAU * j / n) + w * math.sin(TAU * j / n)) * q for j in range(n + 1)]
    sheet(mat, [ring(a + (b - a) * t, r + (r2 - r) * t) for t in np.linspace(0, 1, m + 1)], kind, True)
    if caps: sheet(mat, [ring(a, 1e-4), ring(a, r)], kind); sheet(mat, [ring(b, r2), ring(b, 1e-4)], kind)
def path(mat, pts, r, n=8, kind='v'):
    for a, b in zip(pts, pts[1:]): rod(mat, a, b, r, n, kind, caps=False)
def spin(mat, prof, o=(0, 0, 0), ax=(0, 1, 0), n=24, kind='v', smooth=True):
    """Turned shape. prof: (along, radius), outside to the left of the way."""
    ax = unit(ax); u = unit(np.cross(ax, (0, 0, 1) if abs(ax[2]) < .9 else (0, 1, 0))); w = np.cross(ax, u); o = V(*o); sheet(mat, [[o + ax * a + (u * math.cos(TAU * j / n) + w * math.sin(TAU * j / n)) * max(r, 1e-4) for j in range(n + 1)] for a, r in prof], kind, smooth)
def loft(mat, rings, kind='v', smooth=True, caps=True):
    """Skin over closed outlines. Finds out by itself which side is outside."""
    R = [np.asarray(r, float) for r in rings]; P = np.stack([np.vstack([r, r[:1]]) for r in R]); mid = P[:, :-1].mean(1); a = P[:-1, :-1]; n = np.cross(P[:-1, 1:] - a, P[1:, :-1] - a); out = (n * (a - mid[:-1, None])).sum() > 0; sheet(mat, P, kind, smooth, flip=not out)
    if caps:
        for q, c, o in ((P[0], mid[0], not out), (P[-1], mid[-1], out)): sheet(mat, [q, np.repeat(c[None], len(q), 0) + (q - c) * 1e-3], kind, flip=not o)
def grid(wall, a, y, mat, holes=(), top=None, kind='map'):
    """Wall with openings. wall(a, y) gives the place, a running to the right as seen from the room; a, y: cuts; mat(a, y): what a field is made of; holes: (a0, a1, y0, y1); top(a): the wall ends there."""
    A = sorted({round(float(q), 4) for q in list(a) + [e for h in holes for e in h[:2]]}); Y = sorted({round(float(q), 4) for q in list(y) + [e for h in holes for e in h[2:]]})
    for a0, a1 in zip(A, A[1:]):
        for y0, y1 in zip(Y, Y[1:]):
            m, n = (a0 + a1) / 2, (y0 + y1) / 2
            if any(h[0] < m < h[1] and h[2] < n < h[3] for h in holes): continue
            lim = (lambda q: min(y1, top(q))) if top else (lambda q: y1)
            if top and y1 == Y[-1]: lim = top
            if lim(a0) <= y0 and lim(a1) <= y0: continue
            sheet(mat(m, n), [[wall(a0, y0), wall(a1, y0)], [wall(a0, max(y0, lim(a0))), wall(a1, max(y0, lim(a1)))]], kind)
def pane(wall, a0, a1, y0, y1, na, ny, mat='white', w=.05, glass='glass', off=0):
    """Window: bars in an opening and the glass, which the baked light passes."""
    for i in range(na + 1): a = a0 + (a1 - a0) * i / na; beam(mat, wall(a, y0), wall(a, y1), w, w, cut=9)
    for j in range(ny + 1): y = y0 + (y1 - y0) * j / ny; beam(mat, wall(a0, y), wall(a1, y), w, w, cut=9)
    if glass: sheet(glass, [[wall(a0, y0), wall(a1, y0)], [wall(a0, y1), wall(a1, y1)]], 'x')
def text(mat, s, x, y, z, size, ry=0, kind='v', deep=.0):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3; cu.extrude = deep; cu.font = FONT; ob = bpy.data.objects.new('t', cu); scene.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); k = K[kind]
    with at(x, y, z, ry): n = len(k.v); k.v += [tuple((T[-1] @ np.array([*v.co, 1]))[:3]) for v in me.vertices]; k.f += [[n + i for i in p.vertices] for p in me.polygons]; k.m += [mat] * len(me.polygons); k.uv += [[(me.vertices[i].co.x, me.vertices[i].co.y) for i in p.vertices] for p in me.polygons]; k.s += [False] * len(me.polygons)
    bpy.data.objects.remove(ob)
FONT = bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'); LAMPS, PROPS = [], []
def lamp(x, y, z, w, d, watt, color=(1, .86, .68), aim=(0, -1, 0), round_=False, glow=True, spot=None):
    """An area light, and the bright face that is seen in its place."""
    LAMPS.append((x, y, z, w, d, watt, color, aim, round_, spot))
def prop(name, x, y, z, ry=0, s=1, keep=None, only=None): PROPS.append((name, x, y, z, ry, s, keep, only))
def obj(name, k):
    me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in k.v], [], k.f); names = list(dict.fromkeys(k.m)); uv = me.uv_layers.new(name='UVMap').data
    for n in names:
        m = bpy.data.materials.get(n) or bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*TONE.get(n, (.5, .5, .5)), 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; me.materials.append(m)
    for p, m, t, s in zip(me.polygons, k.m, k.uv, k.s):
        p.material_index = names.index(m); p.use_smooth = s
        for l, q in zip(p.loop_indices, t): uv[l].uv = q
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o
def sky(power=1):
    """The sky of the plaza as surroundings, decoded as src/render/sky.js does it."""
    im = bpy.data.images.load(os.path.join(ROOT, 'public/assets/tex/sky.webp')); im.colorspace_settings.name = 'sRGB'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; e = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) if im.is_float is False else a
    raw = e / np.maximum(1.012 - e, .012) * .86; l = raw @ np.array([.25, .6, .15]); s = np.clip((l - .35) / 1.85, 0, 1); s = (s * s * (3 - 2 * s))[..., None]; c = np.minimum((raw / .42) ** 1.2 * .38 * (np.array([.98, .93, 1.05]) * (1 - s) + np.array([1.18, .78, .44]) * s), 7)
    W, Hh = 1024, 512; az0 = -26 * math.pi / 180; out = np.zeros((Hh, W, 4), np.float32); out[..., 3] = 1; u = (np.arange(W) + .5) / W; phi = -(u - .5) * TAU; bx, by = np.cos(phi), np.sin(phi); az = np.arctan2(bx, -by); su = (.5 - (az - az0) / TAU) % 1; el = np.clip(((np.arange(Hh) + .5) / Hh - .5) * 180, 0, 90) / 90; out[:, :, :3] = c[(el * (h - 1)).astype(int)][:, (su * w).astype(int) % w]; out[:Hh // 2, :, :3] = np.array([.10, .085, .07]); im2 = bpy.data.images.new('w', W, Hh, float_buffer=True); im2.pixels.foreach_set(out.ravel())
    wd = bpy.data.worlds.new('w'); scene.world = wd; wd.use_nodes = True; nt = wd.node_tree; t = nt.nodes.new('ShaderNodeTexEnvironment'); t.image = im2; nt.links.new(t.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = power
def plain(c, power=1): wd = bpy.data.worlds.new('w'); scene.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = power
SUN = (-26 * math.pi / 180, 10.5 * math.pi / 180); SD = V(math.sin(SUN[0]) * math.cos(SUN[1]), math.sin(SUN[1]), math.cos(SUN[0]) * math.cos(SUN[1])); B = lambda p: Vector((p[0], -p[2], p[1]))
exec(compile(open(os.path.join(ROOT, 'tools/blender/rooms_' + NAME + '.py')).read(), 'rooms_' + NAME + '.py', 'exec'))  # builds the place and sets FLOOR, SUNNY, TOP

# ---------------------------------------------------------------- props from Poly Haven: small pictures, light in the corners like the rest
MOST = 2600  # triangles for one thing
def bring(name, x, y, z, ry, s, keep, only):
    bpy.ops.object.select_all(action='DESELECT'); bpy.ops.import_scene.gltf(filepath=f'{PH}/{name}/{name}.gltf'); new = list(bpy.context.selected_objects); obs = [o for o in new if o.type == 'MESH' and (not only or any(o.name.startswith(q) for q in only))]
    M = Matrix.Translation(B((x, y, z))) @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Scale(s, 4)
    keep = keep or min(1, MOST / sum(len(f.vertices) - 2 for o in obs for f in o.data.polygons))
    for o in obs:
        o.data = o.data.copy(); o.data.transform(M @ o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4)
        if keep < 1: bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = keep; bpy.ops.object.modifier_apply(modifier='d')
        for sl in o.material_slots:
            m = sl.material; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); m.name = 'ph_' + name
            for i in ('Metallic', 'Roughness', 'Normal', 'Alpha'):
                for l in list(b.inputs[i].links): nt.links.remove(l)
            b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 1
    for o in new:
        if o not in obs: bpy.data.objects.remove(o)
    return obs
tick('built', {k: len(p.f) for k, p in K.items()})
extra = [o for p in PROPS for o in bring(*p)]
for i in bpy.data.images:
    if i.size[0] > 512 and i.users and i.name != 'w' and 'sky' not in i.name: i.scale(512, 512)
obs = {k: obj('room_' + k, p) for k, p in K.items() if p.f}; fl = bpy.data.meshes.new('floor'); x0, x1, z0, z1 = FLOOR; fl.from_pydata([(x0, -z1, 0), (x1, -z1, 0), (x1, -z0, 0), (x0, -z0, 0)], [], [(0, 1, 2, 3)]); uv = fl.uv_layers.new(name='UVMap').data
for l, q in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))): uv[l].uv = q
fo = bpy.data.objects.new('floor', fl); scene.collection.objects.link(fo); fm = bpy.data.materials.new('floor'); fm.use_nodes = True; b = fm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*FLOORTONE, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; fl.materials.append(fm)
if extra:  # one mesh for all props
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in extra]; bpy.context.view_layer.objects.active = extra[0]; bpy.ops.object.join(); extra = [bpy.context.view_layer.objects.active]; extra[0].name = 'props'; [extra[0].data.uv_layers.remove(u) for u in list(extra[0].data.uv_layers)[1:]]
if 'x' in obs: obs['x'].hide_render = True
tick('props in')

# ---------------------------------------------------------------- light
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]
scene.render.engine = 'CYCLES'; C = scene.cycles; C.device = 'GPU'; C.max_bounces = 8; C.diffuse_bounces = 8; C.sample_clamp_indirect = 8; C.use_denoising = False; C.use_adaptive_sampling = False; scene.render.bake.margin = 6; scene.render.bake.use_pass_color = False; sun = None
for i, (x, y, z, w, d, watt, col, aim, rnd, spot) in enumerate(LAMPS):
    a = bpy.data.lights.new(f'l{i}', 'AREA'); a.shape = 'ELLIPSE' if rnd else 'RECTANGLE'; a.size, a.size_y = w, d; a.energy = watt; a.color = col; o = bpy.data.objects.new(f'l{i}', a); scene.collection.objects.link(o); o.location = B((x, y, z)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = B(aim).to_track_quat('-Z', 'Y')
    if spot: a.spread = math.radians(spot)
if SUNNY: s = bpy.data.lights.new('sun', 'SUN'); s.energy = 7.6; s.color = (1, .57, .27); s.angle = math.radians(.6); sun = bpy.data.objects.new('sun', s); scene.collection.objects.link(sun); sun.rotation_mode = 'QUATERNION'; sun.rotation_quaternion = B(SD).to_track_quat('Z', 'Y')
def bake(o, parts, spp, target='IMAGE_TEXTURES', image=None):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; C.samples = max(8, spp // 16) if FAST else spp; scene.render.bake.target = target
    tick('light on', o.name, *parts, C.samples)
    if image:
        for s in o.material_slots: nt = s.material.node_tree; n = nt.nodes.get('bake') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'bake'; n.image = image; nt.nodes.active = n
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=set(parts), target=target)
def pixels(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3].copy()
img = lambda n, w, h: bpy.data.images.new(n, w, h, float_buffer=True, alpha=False)
F = img('floor', 1024, max(64, round(1024 * (z1 - z0) / (x1 - x0)))); bake(fo, ['INDIRECT'], 3072, image=F); light = pixels(F)
if sun: sun.hide_render = True
bake(fo, ['DIRECT'], 1024, image=F); np.save(f'{LIGHT}/{NAME}_f.npy', light + pixels(F))
if sun: sun.hide_render = False
if 'map' in obs:
    o = obs['map']; u = o.data.uv_layers.new(name='Light'); o.data.uv_layers.active = u; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.004, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); W = img('map', 2048, 2048); bake(o, ['DIRECT', 'INDIRECT'], 2048, image=W); np.save(f'{LIGHT}/{NAME}_l.npy', pixels(W)); o.data.uv_layers.active = o.data.uv_layers[0]
    for a in o.data.uv_layers: a.active_render = a.name == 'UVMap'
for o in [obs.get('v')] + extra:
    if o is None: continue
    c = o.data.color_attributes.new('light', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = c; o.data.color_attributes.render_color_index = 0; bake(o, ['DIRECT', 'INDIRECT'], 2048, 'VERTEX_COLORS'); a = np.empty(len(c.data) * 4, np.float32); c.data.foreach_get('color', a); a = a.reshape(-1, 4); idx = np.empty(len(c.data), np.int32); o.data.loops.foreach_get('vertex_index', idx)
    # corners that share a place and a direction share their light, otherwise grain shows
    nor = np.empty(len(c.data) * 3, np.float32); o.data.corner_normals.foreach_get('vector', nor); key = np.c_[idx, np.round(nor.reshape(-1, 3) * 20)].astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv); m = np.stack([np.bincount(inv, a[:, q]) / cnt for q in range(3)], 1)
    # a corner that sits inside another thing is black, and would draw a dark wedge over its whole face: it takes the light of its lit neighbours
    lc = np.repeat(np.arange(len(o.data.polygons)), [p.loop_total for p in o.data.polygons])
    for _ in range(2): lum = m.sum(1); best = np.zeros(len(o.data.polygons)); np.maximum.at(best, lc, lum[inv]); near = np.zeros(len(m)); np.maximum.at(near, inv, best[lc]); ok = lum > .14 * near; w = ok[inv].astype(float); fn = np.maximum(np.bincount(lc, w), 1e-9); fm = np.stack([np.bincount(lc, w * m[inv, q]) / fn for q in range(3)], 1); has = (fn > .5).astype(float)[lc]; gn = np.bincount(inv, has); g = np.stack([np.bincount(inv, has * fm[lc, q]) / np.maximum(gn, 1e-9) for q in range(3)], 1); m = np.where((~ok & (gn > 0))[:, None], g * .7, m)
    m = m[inv]; a[:, :3] = np.clip(m / TOP, 0, 1); a[:, 3] = 1; c.data.foreach_set('color', a.ravel()); print('LIGHT', o.name, m.mean(0).round(3), np.percentile(m, 99).round(2))
print('LIGHT floor', np.load(f'{LIGHT}/{NAME}_f.npy').mean((0, 1)).round(3)); json.dump(dict(top=TOP, floor=FLOOR), open(f'{LIGHT}/{NAME}.json', 'w'))
tick('light done')
for m in bpy.data.materials:
    n = m.node_tree and m.node_tree.nodes.get('bake')
    if n: m.node_tree.nodes.remove(n)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in list(obs.values()) + extra]; [setattr(o, 'hide_render', False) for o in obs.values()]
bpy.ops.export_scene.gltf(filepath=f'{MODELS}/rooms/{NAME}.glb', export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_image_format='WEBP', export_image_quality=82, export_animations=False)
print('ROOM', NAME, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in list(obs.values()) + extra}, os.path.getsize(f'{MODELS}/rooms/{NAME}.glb') // 1024, 'KB')
