"""An old hangar: arched roof on lattice trusses, a sliding door that stands open towards the evening sun, a biplane, a workshop. Read by rooms.py."""
W, D, E, C = 29., 19., 4.6, 12.6; FLOOR = (-W, W, -D, D); SUNNY = True; TOP = 3.; FLOORTONE = (.36, .33, .29); rr = (W * W + (C - E) ** 2) / (2 * (C - E)); cy = C - rr; th = math.asin(W / rr); sky(2.)  # twice the real sky: the eye gets used to a dim hall, a picture does not
arc = lambda t, z, d=0: V((rr - d) * math.sin(t * th), cy + (rr - d) * math.cos(t * th), z); roof = lambda x: cy + math.sqrt(rr * rr - x * x); BAY = [-D + i * 2 * D / 6 for i in range(7)]
DOOR = (-9., 7., 0., 6.2); WIN = [(c - .5, c + .5, 3.3, 4.7) for k in range(-2, 3) for c in (-13 + 1.4 * k, 11 + 1.4 * k)]  # src/render/indoor.js knows these openings too: they decide where the sun falls

# roof: sheet metal, and two strips of glass on either side
for t0, t1, n in ((-1, -.42, 12), (-.28, .28, 12), (.42, 1, 12)): sheet('corr', [[arc(t, z) for t in np.linspace(t0, t1, n)] for z in np.linspace(-D, D, 7)], 'map', True)
for s in (1, -1):
    a, b = sorted((s * .28, s * .42))
    for z0, z1 in zip(BAY, BAY[1:]):
        sheet('glass', [[arc(t, z) for t in np.linspace(a, b, 4)] for z in (z0, z1)], 'x')
        for t in np.linspace(a, b, 4): beam('white', arc(t, z0, .05), arc(t, z1, .05), .06, .07, cut=9)
        for z in np.linspace(z0, z1, 5)[1:-1]: beam('white', arc(a, z, .05), arc(b, z, .05), .05, .05, cut=9)
for z in BAY:  # trusses
    z = max(-D + .22, min(D - .22, z)); N = 26; o = [arc(t, z, .22) for t in np.linspace(-.985, .985, N + 1)]; q = [arc(t, z, 1.15) for t in np.linspace(-.97, .97, N + 1)]
    for i in range(N):
        for l in (o, q): beam('truss', l[i], l[i + 1], .10, .09, cut=9)
        a, b = (o[i], q[i + 1]) if i % 2 else (q[i], o[i + 1]); rod('truss', a, b, .026, 6, cut=9, caps=False); rod('truss', o[i], q[i], .02, 6, cut=9, caps=False) if i else None
    for s in (1, -1):
        x = s * (W - .28); u = s * (W - .95)
        for xx in (x, u): beam('truss', (xx, 0, z), (xx, roof(abs(xx)) - .3, z), .11, .11, cut=1.2)
        for i in range(6): y = .3 + i * .68; rod('truss', (x, y, z), (u, y + .34, z), .02, 6, cut=9, caps=False); rod('truss', (u, y + .34, z), (x, y + .68, z), .02, 6, cut=9, caps=False)
        box('conc', s * (W - .6), .09, z, 1.1, .18, .5)
for t in [s * q for q in (.07, .2, .5, .62, .74, .86, .96) for s in (1, -1)]: beam('truss', arc(t, -D, .12), arc(t, D, .12), .07, .15, cut=3.2)

# walls
bayw = [(z0 + 1.1, z1 - 1.1, 2.1, 3.7) for z0, z1 in zip(BAY, BAY[1:])]; lows = lambda a, y: 'conc' if y < 1.1 else 'corr'
for s in (1, -1):
    w = (lambda a, y, s=s: V(s * W, y, a * s)); hs = [tuple(sorted((a * s, b * s))) + (c, d) for a, b, c, d in bayw]; grid(w, np.linspace(-D, D, 7), (0, 1.1, E), lows, hs); g = lambda a, y, s=s: V(s * (W - .03), y, a * s)
    for h in hs: pane(g, *h, 6, 3)
grid(lambda a, y: V(a, y, -D), np.linspace(-W, W, 30), (0, 1.1, 3.2, E, C), lambda a, y: 'conc' if y < 1.1 else 'paint' if y < 3.2 else 'corr', [(-20, -16, 3.9, 6.1), (16, 20, 3.9, 6.1)], roof)
for a in (-20, 16): pane(lambda a, y: V(a, y, -D + .03), a, a + 4, 3.9, 6.1, 5, 3)
front = lambda a, y: V(-a, y, D); flat = [(-b, -a, c, d) for a, b, c, d in [DOOR] + WIN]
grid(front, np.linspace(-W, W, 30), (0, 1.1, E, 6.4, C), lambda a, y: 'paint' if -15 < a < 17 and y < 6.4 else 'conc' if y < 1.1 else 'corr', flat, roof)
for h in flat[1:]: pane(lambda a, y: V(-a, y, D - .04), *h, 2, 2, 'paint')
for x0, x1 in ((-17, -9), (7, 15)):  # the leaves of the door
    for x in np.linspace(x0, x1, 5): box('paint', x, 3.15, D - .07, .11, 6.3, .09)
    for y in (.08, 1.55, 3.15, 4.85, 6.25): box('paint', (x0 + x1) / 2, y, D - .06, 8.1, .11, .07)
    for x in np.linspace(x0, x1, 5)[:-1]: rod('truss', (x + .1, 1.6, D - .07), (x + 1.9, 3.1, D - .07), .014, 6, caps=False)
    for x in (x0 + 1.2, x1 - 1.2): spin('dark', [(-.05, .001), (-.05, .13), (.05, .13), (.05, .001)], (x, 6.42, D - .12), (0, 0, 1), 16)
beam('truss', (-18, 6.5, D - .14), (16, 6.5, D - .14), .1, .2); box('steel', -1, .004, D - .1, 34, .012, .07); [box('truss', x, 3.1, D + .02, .16, 6.2, .22) for x in (-9.05, 7.05)]; box('truss', -1, 6.28, D + .02, 16.2, .16, .22)
for x in (-9.3, 7.3): box('yellow', x, .55, D - .22, .09, 1.1, .09)
text('cream', 'HANGAR 3', 0, 5.1, -D + .06, 1.9); box('cream', 0, 3.75, -D + .04, 13.2, .09, .02)

# outside: the apron, grass, a line of trees
sheet('apron', [[(x, -.03, z) for x in np.linspace(70, -70, 15)] for z in np.linspace(D, 62, 8)]); sheet('field', [[(x, -.06, z) for x in np.linspace(600, -600, 13)] for z in np.linspace(62, 520, 8)]); sheet('apron', [[(x, -.05, z) for x in np.linspace(600, -600, 9)] for z in (120, 142)])
rng = np.random.default_rng(3); xs = np.linspace(560, -560, 170); hh = 9 + 7 * np.abs(np.sin(xs * .013 + 1)) + rng.random(170) * 5; sheet('tree', [[(x, -1, 500 + 12 * math.sin(i * .3)) for i, x in enumerate(xs)], [(x, h * .7, 502 + 12 * math.sin(i * .3)) for i, (x, h) in enumerate(zip(xs, hh))], [(x, h, 506 + 12 * math.sin(i * .3)) for i, (x, h) in enumerate(zip(xs, hh))]])
rod('white', (-15, 0, 47), (-15, 7, 47), .06, 8); loft('clay', [[V(-15 + .1 + q * 2.2, 6.9 - q * .5 + math.sin(a) * (.32 - .17 * q), 47 + math.cos(a) * (.32 - .17 * q)) for a in np.linspace(0, TAU, 11)[:-1]] for q in np.linspace(0, 1, 6)], caps=False)
for x in range(-45, 46, 9): spin('yellow', [(0, .09), (.25, .07), (.33, .001)], (x, 0, 63), n=10)

# lamps over the floor
for x in (-12, 0, 12):
    for z in (-6.33, 6.33):
        y = 6.9; rod('black', (x, y + .35, z), (x, roof(abs(x)) - 1.1, z), .008, 5, cut=9); spin('paint', [(0, .30), (.05, .295), (.16, .2), (.24, .09), (.34, .06), (.36, .001)], (x, y, z), n=22); spin('cream', [(.355, .001), (.23, .07), (.15, .185), (.045, .28), (.004, .296)], (x, y, z), n=22); spin('lampface', [(.10, .001), (.1, .09), (.16, .07), (.19, .001)][::-1], (x, y, z), n=14, kind='x'); lamp(x, y + .03, z, .42, .42, 620, (1, .84, .62), round_=True)

def plane():
    """A small biplane on its tail wheel, nose along +z."""
    ell = lambda z, w, h, y, n=22, p=2.3: [V(w * math.copysign(abs(math.cos(a)) ** (2 / p), math.cos(a)), y + h * math.copysign(abs(math.sin(a)) ** (2 / p), math.sin(a)), z) for a in np.linspace(0, TAU, n + 1)[:-1]]
    body = [(-3.35, .025, .15, .12), (-2.9, .09, .18, .1), (-2.1, .19, .26, .07), (-1.2, .30, .36, .04), (-.3, .385, .45, .02), (.5, .42, .49, 0), (1.2, .43, .47, 0), (1.62, .43, .45, 0)]; loft('clay', [ell(z, w, h, y) for z, w, h, y in body]); loft('cream', [ell(z, w * 1.03, h * 1.03, y, p=2) for z, w, h, y in ((1.5, .44, .47, 0), (1.72, .5, .5, 0), (2.05, .5, .5, 0), (2.22, .43, .43, 0))], caps=False); loft('dark', [ell(z, .36, .36, 0, p=2) for z in (2.0, 2.04)])
    for i in range(7): a = TAU * i / 7; d = V(math.cos(a), math.sin(a), 0); rod('steel', V(0, 0, 2.08) + d * .1, V(0, 0, 2.08) + d * .40, .075, 10); [spin('steel', [(q, .096), (q + .012, .096)], V(0, 0, 2.08), d, 10) for q in np.linspace(.2, .36, 5)]
    spin('black', [(0, .13), (.18, .12), (.26, .06), (.28, .001)], (0, 0, 2.1), (0, 0, 1), 20); spin('steel', [(0, .09), (.1, .075), (.16, .001)], (0, 0, 2.36), (0, 0, 1), 18)
    for s in (1, -1):
        with at(0, 0, 2.36, rz=.5 + (math.pi if s < 0 else 0)): loft('wood', [[V(math.cos(a) * w * math.cos(t) - math.sin(a) * .018 * k * math.sin(t), y, math.cos(a) * w * math.sin(t) + math.sin(a) * .018 * k * math.cos(t)) for a in np.linspace(0, TAU, 11)[:-1]] for y, w, t, k in ((.04, .05, .9, 1.6), (.2, .065, .75, 1.3), (.5, .085, .5, 1), (.8, .08, .35, .8), (1.0, .06, .28, .6), (1.08, .02, .25, .4))])
    foil = [(0, 0), (.02, .035), (.08, .062), (.22, .085), (.42, .082), (.7, .05), (1, .004), (.7, -.004), (.4, -.012), (.15, -.022), (.03, -.02)]
    def wing(x0, x1, y, z, c, lift, mat='cream', back=0): n = 10; xs = np.linspace(x0, x1, n); loft(mat, [[V(x, y + abs(x) * lift + b * c * k, z - (a - .3) * c * k - (1 - k) * c * .1) for a, b in foil] for x in xs for k in [1 if abs(x) < max(abs(x0), abs(x1)) - .35 else .62 + .38 * math.sqrt(max(0, 1 - ((abs(x) - (max(abs(x0), abs(x1)) - .35)) / .36) ** 2))]])
    for s in (1, -1): wing(s * .05, s * 4.05, .98, .95, 1.36, .012); wing(s * .36, s * 3.7, -.42, .45, 1.28, .035)
    for s in (1, -1):
        for dz in (.28, -.55): beam('wood', (s * 2.75, -.28, .45 + dz), (s * 2.75, 1.0, .95 + dz), .035, .07, up=(0, 0, 1)); beam('wood', (s * .30, .42, .75 + dz), (s * .42, .97, .95 + dz), .03, .06, up=(0, 0, 1))
        for a, b in (((.42, .97, 1.1), (2.75, -.27, .6)), ((.36, -.38, .6), (2.75, 1.0, 1.1))): rod('steel', V(s, 1, 1) * V(*a), V(s, 1, 1) * V(*b), .006, 5, caps=False, cut=9)
        flat3 = lambda P, w, m: loft(m, [[V(x + w * q, y, z) if w else V(x, y, z) for x, y, z in P] for q in (-1, 1)], smooth=False); loft('cream', [[V(s * (.06 + q * 1.25), .17 + k * .02, -2.55 - (a * .78) + q * -.12 * (1 - a)) for a, k in ((0, 0), (.3, 1), (1, 0), (.3, -1))] for q in (0, .5, .9, 1)], smooth=False)
        beam('truss', (s * .25, -.4, 1.2), (s * .78, -.98, 1.28), .035, .07, up=(0, 0, 1)); beam('truss', (s * .25, -.4, .6), (s * .78, -.98, 1.26), .03, .05, up=(0, 0, 1)); spin('rubber', [(-.07, .2), (-.075, .28), (-.04, .325), (0, .335), (.04, .325), (.075, .28), (.07, .2)], (s * .84, -.99, 1.27), (1, 0, 0), 26); spin('clay', [(-.05, .001), (-.07, .06), (-.066, .205), (.066, .205), (.07, .06), (.05, .001)], (s * .84, -.99, 1.27), (1, 0, 0), 26)
    beam('truss', (-.8, -.99, 1.27), (.8, -.99, 1.27), .035, .035)
    fin = [(-2.45, .22), (-2.9, .62), (-3.15, .98), (-3.4, 1.06), (-3.66, .92), (-3.74, .5), (-3.66, .1), (-3.3, .02)]; loft('cream', [[V(q * .025, y, z) for z, y in fin] for q in (-1, 1)], smooth=False); beam('truss', (0, .0, -3.2), (0, -.16, -3.36), .03, .04); spin('rubber', [(-.025, .03), (-.03, .08), (0, .095), (.03, .08), (.025, .03)], (0, -.22, -3.4), (1, 0, 0), 16)
    for z in (-.35, .42): spin('dark', [(0, .25), (.02, .25)], (0, .44, z), n=22); sheet('dark', [[V(.25 * math.cos(a) * k, .462 - (1 - k) * .05, z + .28 * math.sin(a) * k) for a in np.linspace(TAU, 0, 23)] for k in (1, .01)]); [rod('leather', V(.25 * math.cos(a), .465, z + .28 * math.sin(a)), V(.25 * math.cos(b), .465, z + .28 * math.sin(b)), .022, 6, caps=False) for a, b in zip(np.linspace(0, TAU, 17), np.linspace(0, TAU, 17)[1:])]; sheet('glass', [[V(.2 * math.sin(a), .47, z + .30 + .05 * math.cos(a)) for a in np.linspace(-1.2, 1.2, 9)], [V(.17 * math.sin(a), .66, z + .22 + .05 * math.cos(a)) for a in np.linspace(-1.2, 1.2, 9)]], 'x')
    for s in (1, -1): text('cream', 'FL-26', s * .345, .03, -1.15, .34, s * math.pi / 2 + s * .11)
TONE['leather'] = (.12, .05, .02)
with at(23.2, 1.42, -3.2, -.42, .145): plane()
for z in (-2.45,): box('wood', 22.4, .07, z, .5, .14, .12, -.42)

# the workshop along the back wall
def bench(x, z, w, ry=0):
    with at(x, 0, z, ry):
        box('wood', 0, .88, 0, w, .07, .75); box('wood', 0, .28, 0, w - .2, .03, .6)
        for a in (-1, 1): [box('truss', a * (w / 2 - .12), .42, b * .3, .07, .85, .07) for b in (-1, 1)]
def shelf(x, z, w, h, ry=0, n=4):
    with at(x, 0, z, ry):
        for a in (-w / 2, w / 2): [box('truss', a, h / 2, b, .045, h, .045) for b in (-.24, .24)]
        for i in range(n): box('ply', 0, .12 + i * (h - .2) / (n - 1), 0, w, .03, .5)
bench(-10.4, -18.3, 3.6); bench(-14.4, -18.3, 3.2); shelf(-18.6, -18.4, 2.6, 2.3); shelf(12.2, -18.4, 2.8, 2.3)
box('ply', -12.4, 1.75, -18.86, 7.2, 1.3, .04)
for i, x in enumerate(np.linspace(-15.6, -9.2, 15)): r = .028 + .012 * (i % 3); rod('steel', (x, 1.35 + .1 * (i % 4), -18.8), (x, 2.1, -18.8), .009, 6); spin('steel', [(-.008, r * .5), (-.008, r), (.008, r), (.008, r * .5)], (x, 2.12, -18.8), (0, 0, 1), 12)
for x, y, c in ((-19.3, .2, 'red'), (-18.9, .2, 'teal'), (-18.3, .2, 'cream'), (-17.9, .87, 'yellow'), (-18.5, .87, 'teal'), (-19.2, .87, 'steel'), (11.3, .2, 'teal'), (11.9, .2, 'teal'), (12.9, .87, 'red'), (12.4, .87, 'cream'), (11.5, .87, 'yellow')): spin(c, [(0, .001), (0, .14), (.02, .15), (.3, .15), (.32, .14), (.32, .001)], (x, y - .05, -18.4), n=18)
prop('bench_vice_01', -9.2, .915, -18.1, 0); prop('metal_tool_chest', -7.4, 0, -18.25, 0); prop('metal_toolbox', -14.6, .915, -18.3, .3); prop('sofa_02', 4.6, 0, -15.8, .12); prop('boombox', -11.0, .915, -18.25, .25); prop('wooden_crate_02', 8.2, 0, -17.6, .1); prop('wooden_crate_02', 9.5, 0, -17.8, -.15); prop('wooden_crate_02', 8.8, .0, -16.4, .5)
for x, z in ((15.2, -17.8), (16.0, -18.1), (15.7, -17.1), (-27.2, 15.5), (-26.4, 15.9), (-26.9, 14.7), (-27.0, 16.6)): prop('Barrel_01', x, 0, z, x)
prop('ladder_sectioned_01', -21.4, 0, -18.1, 0); prop('korean_fire_extinguisher_01', -6.1, 0, -18.5, 0); prop('cardboard_box_01', 12.6, 1.58, -18.4, .1); prop('cardboard_box_01', -18.4, 1.58, -18.4, -.2); prop('tire_pump', -12.3, 0, -17.5, .4)
spin('cream', [(0, .5), (.03, .5), (.035, .001)], (2.6, .38, -15.0), n=26); [rod('black', (2.6 + .3 * math.cos(a), 0, -15.0 + .3 * math.sin(a)), (2.6 + .2 * math.cos(a), .39, -15.0 + .2 * math.sin(a)), .012, 6) for a in (.3, 2.4, 4.5)]

# an office of wood and glass in the corner, with its light on
ox, oz, ow, od, oh = -25.2, -13.6, 6.4, 7.2, 2.9; X1, Z1 = ox + ow / 2, oz + od / 2
grid(lambda a, y: V(X1, y, -a), np.linspace(-Z1, -(oz - od / 2), 7), (0, 1.0, oh), lambda a, y: 'ply', [(-Z1 + .5, -Z1 + 3.1, 1.0, 2.3), (-Z1 + 3.6, -Z1 + 6.2, 1.0, 2.3)]); grid(lambda a, y: V(a, y, Z1), np.linspace(ox - ow / 2, X1, 7), (0, 1.0, oh), lambda a, y: 'ply', [(ox - ow / 2 + .5, ox + .3, 1.0, 2.3), (ox + 1.2, ox + 2.2, 0, 2.15)])
pane(lambda a, y: V(X1 + .02, y, -a), -Z1 + .5, -Z1 + 3.1, 1.0, 2.3, 3, 1, 'paint', .06); pane(lambda a, y: V(X1 + .02, y, -a), -Z1 + 3.6, -Z1 + 6.2, 1.0, 2.3, 3, 1, 'paint', .06); pane(lambda a, y: V(a, y, Z1 + .02), ox - ow / 2 + .5, ox + .3, 1.0, 2.3, 3, 1, 'paint', .06); pane(lambda a, y: V(a, y, Z1 + .02), ox + 1.2, ox + 2.2, .02, 2.15, 1, 1, 'paint', .08, None)
sheet('ply', [[(ox - ow / 2, oh - .1, oz - od / 2), (X1, oh - .1, oz - od / 2)], [(ox - ow / 2, oh - .1, Z1), (X1, oh - .1, Z1)]], 'map'); box('ply', ox, oh + .05, oz, ow + .1, .12, od + .1, cut=2, skip='y'); bench(ox - 1.2, oz - 1.6, 2.2, math.pi / 2); shelf(ox + .6, oz - 3.2, 2.4, 2.1)
for x in (-1.6, 1.4): box('white', ox + x, oh - .16, oz, .14, .05, 1.3); box('lampface', ox + x, oh - .19, oz, .11, .012, 1.22, kind='x', skip='xXzZY'); lamp(ox + x, oh - .21, oz, .12, 1.2, 46, (1, .83, .6))
for i in range(16): a = (i * 37 % 100) / 100; box(('ply', 'cream', 'ply', 'teal')[i % 4], ox - 2.2 + (i % 5) * 1.02, oh + .11 + .22 + (.44 if i > 9 else 0), oz - 2.6 + (i // 5 % 2) * 1.0, .62 + .2 * a, .44, .6, a * .5)
# things that lie about on the other side
for i, (x, z, ry) in enumerate(((-24.2, 9.2, .1), (-25.5, 9.6, .4), (-24.6, 10.8, -.2))): prop('wooden_crate_02', x, 0, z, ry)
prop('wooden_crate_02', -24.9, .0, 7.6, .8); [box('wood', -22.0 - .9 * i, .5, 3.0, .08, 1.0, 1.1) for i in (0, 4)]; loft('cream', [[V(-25.9 + 4.2 * q, 1.05 + b * 1.3, 3.0 + (a - .4) * 1.3) for a, b in ((0, 0), (.05, .05), (.3, .085), (.7, .05), (1, 0), (.5, -.012), (.1, -.02))] for q in np.linspace(0, 1, 8)])
for i, (x, z) in enumerate(((20.2, 14.6), (20.9, 15.3), (21.6, 14.5))): spin('rubber', [(0, .28), (-.0, .4), (.06, .47), (.14, .47), (.2, .4), (.2, .28), (.14, .26), (.06, .26), (0, .28)], (x, .0 + (.2 if i == 1 else 0), z), n=28); spin('rubber', [(0, .28), (-.0, .4), (.06, .47), (.14, .47), (.2, .4), (.2, .28), (.14, .26), (.06, .26), (0, .28)], (x + .03, .21 + (.2 if i == 1 else 0), z), n=28)
