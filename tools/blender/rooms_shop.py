"""The bike shop: one bike in the middle, parts on all walls, a counter, a workbench, a window to the evening street. Read by rooms.py. The parts are those of tools/blender/bike.py."""
X, Z, H = 4.6, 3.6, 3.4; FLOOR = (-X, X, -Z, Z); SUNNY = False; TOP = 4.; FLOORTONE = (.24, .22, .19); plain((.03, .05, .1), 1)
back = lambda a, y: V(a, y, -Z); front = lambda a, y: V(-a, y, Z); left = lambda a, y: V(X, y, a); right = lambda a, y: V(-X, y, -a)
grid(back, np.linspace(-X, X, 6), (0, .5, H), lambda a, y: 'plaster'); grid(left, np.linspace(-Z, Z, 5), (0, H), lambda a, y: 'plaster'); grid(right, np.linspace(-Z, Z, 5), (0, H), lambda a, y: 'night')
W = (-.9, 4.0, .75, 2.75); DO = (-3.3, -2.1, 0, 2.35); grid(front, np.linspace(-X, X, 6), (0, H), lambda a, y: 'night', [W, DO]); sheet('night', [[(x, H, z) for x in np.linspace(-X, X, 6)] for z in np.linspace(-Z, Z, 5)], 'map')
pane(front, *W, 4, 1, 'black', .06); pane(front, *DO, 1, 1, 'black', .09); box('black', 2.7, .18, Z, 1.2, .36, .07); rod('brass', (2.25, .9, Z - .08), (2.25, 1.35, Z - .08), .014, 9)
sheet('dusk', [[front(-X, 0) + V(0, 0, 2.5), front(X, 0) + V(0, 0, 2.5)], [front(-X, 3.4) + V(0, 0, 2.5), front(X, 3.4) + V(0, 0, 2.5)]], 'x', uv=lambda i, j: (j, i))
box('wood', -1.55, .70, Z - .18, 5.0, .05, .36, cut=.5); [box('wood', -1.55 + a, .34, Z - .18, .05, .68, .32) for a in (-2.4, -.8, .8, 2.4)]
for a in np.arange(-X, X, 1.0): box('black', a + .5, .05, -Z + .012, 1.0, .1, .024);
for z in np.arange(-Z, Z, .9): box('black', X - .012, .05, z + .45, .024, .1, .9)

def part(name, main, x, y, z, ry=0, rx=0, rz=0, s=1, o=(0, 0, 0), most=3000):
    """One of the game's own bike parts. o: the point of it that is put at x, y, z."""
    bpy.ops.object.select_all(action='DESELECT'); bpy.ops.import_scene.gltf(filepath=f'{MODELS}/bike_lite/{name}.glb'); new = [q for q in bpy.context.selected_objects if q.type == 'MESH']; names = dict(main=main, anod='anod', black='black', steel='steel', hub='steel', tyre='rubber', plastic='black', decal='cream', dark='dark', stitch='wood'); total = sum(len(f.vertices) - 2 for q in new for f in q.data.polygons); k = K['v']
    for q in new:
        if most < total: bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = most / total; bpy.ops.object.modifier_apply(modifier='d')
        with at(x, y, z, ry, rx, rz, s):
            M = T[-1]; n = len(k.v); P = np.array([tuple(q.matrix_world @ v.co) for v in q.data.vertices]); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1) - np.array(o); k.v += [tuple(p) for p in (np.c_[P, np.ones(len(P))] @ M.T)[:, :3]]
            for f in q.data.polygons: k.f.append([n + i for i in f.vertices]); k.m.append(names.get(q.material_slots[f.material_index].material.name.split('.')[0], 'black')); k.uv.append([(0, 0)] * len(f.vertices)); k.s.append(f.use_smooth)
        bpy.data.objects.remove(q)
side = math.pi / 2; mid = (0, .44, .42)
# back wall: frames on a board of slats, bars above them, forks between
for i in range(13): box('ply', 0, .98 + i * .165, -Z + .03, 7.6, .15, .035, cut=.45)
for x in (-3.82, 3.82): box('wood', x, 1.97, -Z + .035, .05, 2.2, .07, cut=.5)
for i, (kind, c) in enumerate((('classic', 'clay'), ('swing', 'cream'), ('twin', 'teal'), ('truss', 'yellow'), ('classic', 'white'))): x = -3.0 + i * 1.5; part('frame-' + kind, c, x, 1.58, -Z + .17, side, 0, 0, 1, mid); rod('steel', (x - .1, 1.80, -Z + .05), (x - .1, 1.80, -Z + .22), .009, 7); rod('steel', (x + .22, 1.78, -Z + .05), (x + .22, 1.78, -Z + .22), .009, 7)
for i, (kind, c) in enumerate((('two', 'steel'), ('box', 'black'), ('hoop', 'steel'), ('two', 'clay'), ('box', 'steel'))): x = -3.0 + i * 1.5; part('bars-' + kind, c, x, 2.42, -Z + .16, 0, .1, 0, 1, (0, .44, -.11)); rod('steel', (x, 2.45, -Z + .05), (x, 2.45, -Z + .2), .009, 7)
# left wall: wheels in two rows, tyres under them
for i, (kind, c) in enumerate((('36', 'steel'), ('48', 'black'), ('five', 'clay'), ('tri', 'cream'), ('disc', 'teal'), ('48', 'yellow'), ('36', 'anod'), ('five', 'steel'))):
    z, y = -1.2 + (i % 4) * .72, 1.28 + (i // 4) * .78; part('wheel-' + kind, c, X - .17, y, z, 0, .2 * i, 0, 1, (0, 0, 0), 2600); rod('steel', (X, y, z), (X - .12, y, z), .012, 8)
box('wood', X - .05, 1.28, .0 - .12, .05, .09, 3.3, cut=.5); box('wood', X - .05, 2.06, -.12, .05, .09, 3.3, cut=.5)
for i in range(7): part('tyre-street', 'black', X - .30, .262, -1.15 + i * .34, 0, .5 * i, .09 + .02 * (i % 3), 1, (0, 0, 0), 900)
box('steel', X - .3, .03, -.1, .5, .02, 2.6, cut=.5)
# workbench in the corner with a fork in the vice
box('wood', 3.55, .92, -2.95, 1.9, .07, .7, cut=.4); [box('black', 3.55 + a, .44, -2.95 + b, .07, .88, .07) for a in (-.85, .85) for b in (-.28, .28)]; box('wood', 3.55, .2, -2.95, 1.7, .03, .55, cut=.5)
prop('bench_vice_01', 2.95, .955, -2.75, .4); prop('metal_toolbox', 3.9, .955, -3.05, -.3); prop('metal_tool_chest', 3.5, .215, -3.0, 0); part('fork-straight', 'teal', 3.4, .99, -2.8, .7, side, 0, 1, (0, 0, 0)); part('seat-slim', 'black', 4.25, .96, -2.75, 1.2, 0, 0, 1, (0, .60, .08))
# right wall: shelves with boxes and small parts, the counter before it
for y in (.42, .92, 1.42, 1.92, 2.42): box('ply', -X + .19, y, -.2, .36, .03, 4.6, cut=.45); box('glow', -X + .34, y - .022, -.2, .012, .01, 4.5, kind='x') if y > 1 else None
for z in (-2.5, -.97, .57, 2.1): box('black', -X + .19, 1.3, z, .34, 2.5, .03, cut=.5)
for y in (1.395, 1.895, 2.395): lamp(-X + .33, y, -.2, .03, 4.4, 9, (1, .88, .7), (-.35, -1, 0))
r = np.random.default_rng(5)
for row, y in enumerate((.435, .935, 2.435)):
    for i in range(15): z = -2.36 + i * .305 + r.random() * .04; h = .12 + r.random() * .17; box(('cream', 'teal', 'clay', 'paper', 'paper', 'black')[int(r.random() * 6)], -X + .19, y + h / 2, z, .24 + r.random() * .06, h, .2 + r.random() * .07, (r.random() - .5) * .2, cut=.3) if r.random() < .86 else None
for i, (k, c) in enumerate((('knurl', 'steel'), ('flute', 'anod'), ('drill', 'clay'), ('tape', 'black'), ('sleeve', 'teal'), ('knurl', 'black'), ('flute', 'steel'), ('drill', 'yellow'), ('sleeve', 'cream'))): z = -2.3 + i * .15; part('peg-' + k, c, -X + .22, 1.435, z, 0, 0, side, 1, (.064, 0, 0), 1300)
for i, (k, c) in enumerate((('spider', 'steel'), ('guard', 'clay'), ('wave', 'anod'), ('spider', 'teal'))): part('sprocket-' + k, c, -X + .24, 1.51, -.72 + i * .33, 0, -.0, .22, 1, (-.04, 0, 0), 1500)
for i, (k, c) in enumerate((('plastic', 'clay'), ('cage', 'steel'), ('plastic', 'teal'), ('plastic', 'cream'))): part('pedal-' + k, c, -X + .24, 1.46, .8 + i * .33, .4, 0, 0, 1, (0, 0, 0), 1000)
for i, (k, c) in enumerate((('slim', 'black'), ('pad', 'clay'), ('grab', 'teal'), ('pad', 'cream'), ('slim', 'wood'))): part('seat-' + k, c, -X + .25, 1.955, -2.2 + i * .36, side, 0, 0, 1, (0, .56, .1), 1300)
for i, (k, c) in enumerate((('front', 'steel'), ('top', 'clay'), ('front', 'black'), ('top', 'teal'))): part('stem-' + k, c, -X + .24, 1.95, -.2 + i * .2, side, 0, 0, 1, (0, .44, -.1), 1100)
for i, (k, c) in enumerate((('rib', 'black'), ('mushroom', 'clay'), ('tape', 'cream'), ('rib', 'teal'))): part('grips-' + k, c, -X + .24, 1.96, .75 + i * .36, side, 0, 0, .55, (0, .68, -.17), 1100)
box('teal', -3.45, .5, .75, .6, 1.0, 1.9, cut=.35); box('wood', -3.45, 1.02, .75, .72, .05, 2.02, cut=.35); box('black', -3.14, .05, .75, .03, .1, 1.9); [box('cream', -3.145, .55 + math.sin(i * .9) * .05 - j * .16, -.1 + i * .1, .006, .035, .105) for i in range(18) for j in range(3)]
prop('CashRegister_01', -3.5, 1.045, .25, side * .98, .62); prop('metal_stool_01', -4.0, 0, 1.0, .4, .9); prop('cardboard_box_01', -4.1, 0, -2.6, .2); prop('cardboard_box_01', -4.0, .33, -2.65, -.3); prop('cardboard_box_01', -3.75, 0, -3.15, .5); prop('tire_pump', 2.35, 0, -3.25, .5); prop('wall_clock', -4.2, 2.9, -Z + .02, 0, 1.3); prop('boombox', -.2, .725, Z - .18, math.pi); prop('korean_fire_extinguisher_01', 3.7, 0, Z - .2, math.pi)
# pictures and the name on the wall, a mat at the door
text('cream', 'FLATLINE', 0, 3.17, -Z + .045, .27, deep=.012); text('paper', 'BIKES  PARTS  REPAIRS', -X + .03, 3.05, -.2, .22, side)
for z, c, d in ((1.75, 'clay', 'cream'), (2.65, 'teal', 'clay')): box('black', X - .015, 1.75, z, .03, 1.1, .78); box(c, X - .034, 1.75, z, .01, 1.02, .70); spin(d, [(0, .001), (0, .2)], (X - .042, 1.9, z), (-1, 0, 0), 40); [box('cream' if d != 'cream' else 'teal', X - .046, 1.55 - j * .09 + math.sin(i * .8 + j) * .016, z - .28 + i * .04, .004, .022, .042) for i in range(15) for j in range(3)]
box('rubber', 2.7, .008, Z - .5, 1.3, .016, .8, cut=.4); part('wheel-48', 'steel', 2.2, .262, 3.15, .5, 0, .16, 1); part('tyre-street', 'black', 2.2, .262, 3.15, .5, 0, .16, 1, (0, 0, 0), 900)
# stand that holds the back wheel by its pegs
for s in (1, -1): [rod('black', (s * .125, .224, -.4465), (s * (.125 + a), .009, -.4465 + b), .008, 9) for a, b in ((.03, .17), (.03, -.17))]; rod('black', (s * .155, .009, -.62), (s * .155, .009, -.275), .008, 9); rod('black', (s * .125, .224, -.475), (s * .125, .224, -.418), .010, 9)
rod('black', (-.155, .009, -.62), (.155, .009, -.62), .008, 9)
# spots on rails
for z in (-1.5, 1.5): box('black', 0, H - .05, z, 7.4, .035, .04, cut=.8)
for x, z, tx, ty, tz, w in ((-1.9, 1.5, 0, .5, .1, 95), (1.7, 1.5, 0, .5, .1, 120), (.1, -1.5, 0, .4, 0, 60), (-3.0, -1.5, -3.0, 1.8, -3.6, 42), (-1.5, -1.5, -1.5, 1.8, -3.6, 42), (1.5, -1.5, 1.5, 1.8, -3.6, 42), (3.0, -1.5, 3.1, 1.2, -3.4, 46), (3.3, 1.5, 4.6, 1.6, 1.9, 34), (3.2, -1.5, 4.6, 1.6, -.9, 40), (3.3, 1.5, 4.6, 1.7, .2, 44), (-3.2, 1.5, -3.5, .9, .8, 46), (-2.6, 1.5, -1.6, .7, 3.5, 26)):
    d = unit(V(tx - x, ty - (H - .2), tz - z)); p = V(x, H - .2, z); rod('black', p - d * .09, p + d * .07, .042, 14); rod('black', (x, H - .05, z), p, .01, 6); lamp(*(p + d * .085), .07, .07, w, (1, .86, .7), d, True, spot=95); spin('lampface', [(0, .033), (.001, .001)], p + d * .0715, d, 14, 'x')
lamp(0, H - .03, 0, 6.5, 4.6, 60, (1, .9, .78)); TONE.update(plaster=(.62, .58, .51), night=(.035, .075, .08), anod=(.55, .2, .035), glow=(1, 1, 1))
