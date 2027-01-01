"""A basketball hall in the evening: parquet, wooden roof beams, bright lamps, benches in steps, a scoreboard. Read by rooms.py."""
X0, X1, Z0, Z1, H = -19.5, 19.5, -17.5, 13.5, 9.; FLOOR = (X0, X1, Z0, Z1); SUNNY = False; TOP = 3.; FLOORTONE = (.36, .22, .10); plain((.035, .05, .09), 1)
back = lambda a, y: V(a, y, Z0); front = lambda a, y: V(-a, y, Z1); left = lambda a, y: V(X1, y, a); right = lambda a, y: V(X0, y, -a)   # left: +x
wood = lambda top: (lambda a, y: 'ply' if y < top else 'white')

# walls: padded behind the baskets, wood below, plaster above, a band of windows in front
grid(back, np.linspace(X0, X1, 14), (0, 3.0, H), wood(3.0), [(-16.5, -13.9, 0, 2.3), (13.9, 16.5, 0, 2.3)])
WINS = [(-17.5 + i * 5, -13.0 + i * 5, 5.2, 7.9) for i in range(7)]; WINS = [w for w in WINS if w[1] < 18]; grid(front, np.linspace(-X1, -X0, 14), (0, 3.0, H), wood(3.0), WINS)
for w in WINS: pane(front, *w, 4, 2, 'dark', .07, 'glass', 0); sheet('dusk', [[front(w[0], w[2]) + V(0, 0, .25), front(w[1], w[2]) + V(0, 0, .25)], [front(w[0], w[3]) + V(0, 0, .25), front(w[1], w[3]) + V(0, 0, .25)]], 'x', uv=lambda i, j: (j, i))
for w, n in ((left, (Z0, Z1)), (right, (-Z1, -Z0))): grid(w, np.linspace(*n, 12), (0, 3.0, H), wood(3.0))
for s in (1, -1):
    for z in np.arange(-5, 5.1, 1.25): box('mat', s * (X1 - .05), 1.15, z, .1, 2.1, 1.21, cut=.6)
    for z in (-13.5, 9.5): box('teal', s * (X1 - .02), 3.6, z, .04, 1.1, 5.2, cut=2);
for a in np.arange(X0 + .6, X1, 1.2): box('wood', a, 3.06, Z0 + .04, 1.2, .1, .08); box('wood', a, 3.06, Z1 - .04, 1.2, .1, .08)
for y in np.arange(.2, 3.0, .2):  # battens on the long walls keep the sound down
    box('wood', 0, y, Z1 - .025, X1 - X0, .11, .05, cut=1.5, skip='zxX');
for a in (-15.2, 15.2):  # doors
    box('teal', a, 1.13, Z0 - .05, 2.5, 2.24, .05, cut=.6); box('steel', a, 1.05, Z0 + .03, 2.2, .05, .05); box('white', a - 1.3, 1.15, Z0 + .02, .09, 2.3, .1); box('white', a + 1.3, 1.15, Z0 + .02, .09, 2.3, .1); box('white', a, 2.32, Z0 + .02, 2.7, .09, .1)
    box('dark', a, 2.68, Z0 + .05, .62, .24, .07); box('exit', a, 2.68, Z0 + .09, .54, .17, .01, kind='x')

# roof: boards on glued beams, ducts
sheet('ply', [[(x, H + .02, z) for x in np.linspace(X0, X1, 9)] for z in np.linspace(Z0, Z1, 8)], 'map')
for x in np.linspace(X0 + 1.95, X1 - 1.95, 7):
    for z0, z1 in zip(np.linspace(Z0, Z1, 13), np.linspace(Z0, Z1, 13)[1:]): a = lambda z: .62 + .42 * (1 - ((z - (Z0 + Z1) / 2) / 15.5) ** 2); [sheet('glulam', P, 'v') for P in ([[(x + .12, H - a(z0), z0), (x + .12, H - a(z1), z1)][::-1], [(x + .12, H, z0), (x + .12, H, z1)][::-1]], [[(x - .12, H - a(z0), z0), (x - .12, H - a(z1), z1)], [(x - .12, H, z0), (x - .12, H, z1)]], [[(x - .12, H - a(z0), z0), (x + .12, H - a(z0), z0)], [(x - .12, H - a(z1), z1), (x + .12, H - a(z1), z1)]])]
for z in np.linspace(Z0 + 1.6, Z1 - 1.6, 9): beam('glulam', (X0, H - .12, z), (X1, H - .12, z), .1, .2, cut=3.3)
for z in (-12.6, 9.6):
    for x0, x1 in zip(np.linspace(X0, X1, 14), np.linspace(X0, X1, 14)[1:]): rod('steel', (x0, 7.35, z), (x1, 7.35, z), .34, 18, caps=False, cut=1.6); spin('steel', [(-.03, .34), (-.02, .365), (.02, .365), (.03, .34)], (x1, 7.35, z), (1, 0, 0), 18)
    for x in np.linspace(X0 + 3, X1 - 3, 8): box('dark', x, 7.35, z + (.33 if z < 0 else -.33), .7, .16, .06); rod('black', (x + 1, 7.7, z), (x + 1, H, z), .008, 4, cut=9)

# lamps: flat panels in rows between the beams
for x in np.linspace(-13.3, 13.3, 6) + .0:
    for z in (-9.0, -3.1, 2.8, 8.0):
        box('dark', x, 7.72, z, .62, .09, 1.5, cut=2); box('lampface', x, 7.668, z, .52, .012, 1.4, kind='x', skip='xXzZY'); lamp(x, 7.64, z, .5, 1.38, 250, (1, .95, .88)); [rod('black', (x, 7.75, z + q), (x, H - .1, z + q), .006, 4, cut=9) for q in (-.55, .55)]

def basket(s):
    """Board and ring hang from the roof, so nothing stands on the floor."""
    with at(s * 12.8, 0, 0, 0 if s > 0 else math.pi):   # the court lies towards -x here
        box('pane', .02, 3.425, 0, .03, 1.05, 1.8, kind='x'); [box('white', .0, 3.425 + a, 0, .055, .05, 1.84) for a in (-.525, .525)]; [box('white', .0, 3.425, a, .055, 1.05, .05) for a in (-.9, .9)]; box('mat', .0, 2.90, 0, .075, .09, 1.84)
        for a in (-.295, .295): box('white', -.012, 3.36, a, .012, .5, .05)
        for a in (.2, -.205): box('white', -.012, 3.36 - .045 + a * 1.12, 0, .012, .05, .59)
        spin('clay', [(-.009, .2275), (0, .2365), (.009, .2275), (0, .2185), (-.009, .2275)], (-.375, 3.05, 0), n=34); box('clay', -.075, 3.05, 0, .15, .05, .16); [beam('clay', (-.02, 2.96, a), (-.19, 3.045, a * 1.9), .014, .03) for a in (-.07, .07)]
        for i in range(12):   # net
            a = TAU * i / 12; p = lambda k, q: V(-.375 + math.cos(a + TAU / 24 * q) * (.226 - .105 * min(1, k * 1.25) + .012 * (k > .8)), 3.045 - .42 * k, math.sin(a + TAU / 24 * q) * (.226 - .105 * min(1, k * 1.25) + .012 * (k > .8)))
            for k in range(5): [rod('net', p(k / 5, k % 2), p((k + 1) / 5, k % 2 + d), .0032, 4, caps=False, cut=9) for d in (1, -1)]
        for a in (-.55, .55): beam('steel', (.09, 2.98, a), (.09, 3.9, a), .05, .05); beam('steel', (.12, 3.85, a), (.55, H - .7, a * 1.9), .07, .07); beam('steel', (.12, 3.1, a), (3.2, H - .7, a * 1.9), .05, .05)
        for y in (3.0, 3.85): beam('steel', (.09, y, -.6), (.09, y, .6), .05, .05)
        beam('steel', (.34, 6.0, -.85), (.34, 6.0, .85), .05, .05); beam('steel', (1.7, 5.75, -.85), (1.7, 5.75, .85), .04, .04)
basket(1); basket(-1)

# benches in steps behind the judges
for i in range(4):
    y, z = .42 * (i + 1), Z0 + 3.55 - i * .86; box('ply', 0, y - .03, z, 25.6, .06, .86, cut=1.2); box('dark', 0, (y - .06) / 2, z + .40, 25.6, y - .06, .04, cut=1.6, skip='xXz'); box('teal', 0, y + .40, z - .12, 25.6, .05, .34, cut=1.2); box('teal', 0, y + .19, z - .12, 25.4, .38, .05, cut=1.2)
    for x in np.arange(-12.4, 12.5, 2.48): box('dark', x, y + .19, z - .12, .07, .38, .3)
for x in (-12.82, 12.82):
    for i in range(4): y, z = .42 * (i + 1), Z0 + 3.55 - i * .86; rod('steel', (x, y, z + .3), (x, y + 1.0, z + .3), .018, 7)
    beam('steel', (x, 1.42, Z0 + 3.85), (x, 2.68, Z0 + 1.27), .035, .035); box('ply', x, .84, Z0 + 1.1, .05, 1.68, 1.9, cut=1);
for x in (-4.3, 4.3):
    for i in range(7): box('wood', x, .21 * (i + 1) - .02, Z0 + 3.98 - i * .43, 1.1, .05, .43)

# scoreboard over the benches, clock, banners, ladder wall, balls, bench, trolley
box('dark', 0, 5.75, Z0 + .16, 6.0, 2.0, .3, cut=1); box('board', 0, 5.75, Z0 + .32, 5.7, 1.72, .01, kind='x'); prop('wall_clock', 6.2, 5.9, Z0 + .03, 0, 2.6)
for x, c in ((-8.6, 'clay'), (-10.3, 'teal'), (-12.0, 'cream'), (8.6, 'cream'), (10.3, 'clay'), (12.0, 'teal')): box(c, x, 5.9, Z0 + .09, 1.25, 2.3, .012, cut=.5); rod('steel', (x - .68, 7.07, Z0 + .09), (x + .68, 7.07, Z0 + .09), .014, 7); text('cream' if c != 'cream' else 'teal', str(2026 - int(abs(x) * 1.3) % 9), x, 6.25, Z0 + .11, .42); box('cream' if c != 'cream' else 'teal', x, 5.6, Z0 + .105, .7, .05, .004)
for z in (7.9, 8.85, 9.8):
    with at(X1 - .1, 0, z, math.pi / 2):
        [box('wood', a, 1.35, 0, .05, 2.7, .12) for a in (-.45, .45)]; [rod('wood', (-.45, y, .02), (.45, y, .02), .017, 7, caps=False) for y in np.arange(.15, 2.65, .14)]
ball = lambda x, y, z, r=.12: (spin('ball', [(r * math.sin(t), r * math.cos(t)) for t in np.linspace(-1.56, 1.56, 15)], (x, y, z), unit((math.sin(x * 9), 1, math.cos(z * 7))), 22), [spin('black', [(-.0016, r * .996), (-.0012, r * 1.004), (.0012, r * 1.004), (.0016, r * .996)], (x, y, z), unit(d), 30) for d in ((math.sin(x * 9), .5, math.cos(z * 7)), (1, math.sin(x * 5), .2))])
with at(-15.4, 0, 12.2, .15):
    for y in (.35, .75, 1.15): [beam('steel', (-.7, y, a), (.7, y, a), .025, .025) for a in (-.11, .11)]; [ball(-.52 + .26 * i, y + .11, 0) for i in range(5) if (i + int(y * 10)) % 6]
    for a in (-.72, .72): [beam('steel', (a, .08, b), (a, 1.3, b), .03, .03) for b in (-.2, .2)]; beam('steel', (a, 1.3, -.2), (a, 1.3, .2), .03, .03); [spin('rubber', [(-.02, .001), (-.02, .045), (.02, .045), (.02, .001)], (a, .05, b), (1, 0, 0), 14) for b in (-.2, .2)]
ball(-13.9, .12, 12.4); ball(-17.2, .12, 11.6); ball(14.8, .12, 12.1)
for x in (6.5, 10.2):
    box('wood', x, .44, 12.75, 3.0, .045, .34, cut=.8); [box('dark', x + a, .21, 12.75, .05, .42, .3) for a in (-1.3, 0, 1.3)]
for x, c in ((5.5, 'clay'), (6.1, 'teal'), (9.6, 'cream')): box(c, x, .50, 12.72, .34, .08, .26, .2)
box('teal', 10.8, .17, 12.35, .62, .34, .3, .1); rod('white', (6.9, .0, 12.45), (6.9, .22, 12.45), .035, 12); rod('white', (7.1, .0, 12.5), (7.1, .22, 12.5), .035, 12)
prop('korean_fire_extinguisher_01', -12.9, 0, 13.25, math.pi); prop('boombox', -3.1, .0, 12.95, math.pi + .2)
TONE['exit'] = (.03, .4, .15); TONE['pane'] = (.5, .5, .5)
