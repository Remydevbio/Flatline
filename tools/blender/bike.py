"""The flatland BMX, part by part. blender -b --factory-startup -P tools/blender/bike.py [-- frame-classic wheel-48 ...]  ->  public/assets/models/bike/<slot>-<shape>.glb, the same in bike_lite/, and src/data/bike.json
Real sizes: 19" top tube, 13.25" chainstay, 75 degree head, zero-offset fork, 20 x 1.75 tyres, 25/9 gearing, four pegs, no brakes.
Hands and feet hold on to fixed places (grips, pegs, seat, pedals), so every shape of a part ends at the same points. tools/blender/bike.sh runs the parts side by side."""
import bpy, sys, os, math, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); sys.path.insert(0, HERE)
from shapes import *
import shapes
bpy.ops.wm.read_factory_settings(use_empty=True)
#   `main` takes the colour that was picked in the shop, `anod` the one for the small parts.   colour, roughness, metal, coat
shapes.MATS.update(main=((.5, .5, .5), .32, .75, 1), hub=((.62, .62, .64), .28, 1, 0), black=((.012, .012, .013), .38, .6, .4), steel=((.55, .55, .56), .3, 1, 0), tyre=((.02, .02, .02), .8, 0, 0), stitch=((.4, .2, .08), .8, 0, 0), plastic=((.02, .02, .022), .5, 0, 0),
    decal=((.86, .8, .66), .4, 0, .6), anod=((.55, .2, .035), .3, 1, 0), dark=((.004, .004, .004), .9, 0, 0))
R = .246; HEAD = math.radians(75); SEAT = math.radians(71); WB = .893; BBY = .293; BB = V(0, BBY, math.sqrt(.337 ** 2 - (BBY - R) ** 2)); RA = V(0, R, 0); FA = V(0, R, WB)
S = V(0, math.sin(HEAD), -math.cos(HEAD)); SF = V(0, math.cos(HEAD), math.sin(HEAD)); st = lambda u, f=0, x=0: FA + S * u + SF * f + V(x, 0, 0)  # along the steering axis, ahead of it
ST = V(0, math.sin(SEAT), -math.cos(SEAT)); X = V(1, 0, 0); X_ = V(-1, 0, 0)
FONT = None
for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
    if os.path.exists(p): FONT = bpy.data.fonts.load(p)
bez = lambda P, n=40: [sum(math.comb(len(P) - 1, k) * (1 - t) ** (len(P) - 1 - k) * t ** k * np.asarray(P[k], float) for k in range(len(P))) for t in np.linspace(0, 1, n)]

# ---------------------------------------------------------------- frame
H0, H1, HR = .327, .437, .0222; stt = BB + ST * .205; tt0, tt1 = st(H1 - .031), BB + ST * .172; dt0, dt1 = st(H0 + .031), BB.copy(); TR, DR, SR = .0159, .0191, .0143
def frame(kind):
    f = Part('frame'); weld2 = lambda a, d, ra, b, e, rb: weld(f, np.asarray(a) - unit(d) * .06, d, ra, b, e, rb, 'main'); tubeto = lambda path, r, **k: tube(f, path, r, 'main', 28, caps=False, **k)
    lathe(f, [(H0, HR + .0022), (H0 + .002, HR + .003), (H0 + .012, HR + .003), (H0 + .016, HR + .0004), (H0 + .02, HR), (H1 - .02, HR), (H1 - .016, HR + .0004), (H1 - .012, HR + .003), (H1 - .002, HR + .003), (H1, HR + .0022)], FA, S, 'main', 56)
    tube(f, line(BB, stt), lambda t: SR + (.0022 if t > .9 else 0) * min(1, (t - .9) * 30), 'main', 28); weld2(BB, ST * -1, SR, BB, X, .0238)
    lathe(f, [(-.034, .0205), (-.034, .0238), (-.031, .0242), (.031, .0242), (.034, .0238), (.034, .0205)], BB, X, 'main', 48)
    for s in (1, -1): lathe(f, [(.034, .0236, 'black'), (.0375, .0236, 'black'), (.039, .022, 'black'), (.039, .0135, 'black'), (.0375, .012, 'steel'), (.0375, .0111)], BB, V(s, 0, 0), 'steel', 40)
    def joint(a, d, r, head): weld(f, a, d, r, FA, S, HR, 'main') if head else None
    low = dict(classic=line(dt0, dt1), twin=line(dt0, dt1), truss=line(dt0, dt1), swing=bez([dt0, dt0 + (dt1 - dt0) * .3 + V(0, .034, .0), dt0 + (dt1 - dt0) * .62 + V(0, -.052, 0), dt1]))[kind]; tubeto(low, DR); d = unit(low[1] - low[0]); weld(f, low[0], -d, DR, FA, S, HR, 'main'); weld2(low[-1], unit(low[-1] - low[-2]), DR, BB, X, .0238)
    if kind in ('classic', 'truss', 'swing'):
        top = line(tt0, tt1) if kind != 'swing' else bez([tt0, tt0 + (tt1 - tt0) * .34 + V(0, .012, 0), tt0 + (tt1 - tt0) * .66 + V(0, -.084, 0), tt1]); tubeto(top, TR); weld(f, top[0], unit(top[0] - top[1]), TR, FA, S, HR, 'main'); weld2(top[-1], unit(top[-1] - top[-2]), TR, BB, ST, SR)
    if kind == 'truss':  # a small lattice between both tubes
        a, b = (lambda t: tt0 + (tt1 - tt0) * t), (lambda t: dt0 + (dt1 - dt0) * t); zig = [(a(.16), b(.13)), (b(.13), a(.34)), (a(.34), b(.33)), (b(.33), a(.54)), (a(.54), b(.55)), (b(.55), a(.76))]
        for p, q in zig: tube(f, line(p, q), .0052, 'main', 14, caps=False); d = unit(q - p); top_first = p[1] > q[1]; weld(f, (p + q) / 2, -d, .0052, tt0 if top_first else dt0, unit(tt1 - tt0) if top_first else unit(dt1 - dt0), TR if top_first else DR, 'main', .0013, 36); weld(f, (p + q) / 2, d, .0052, dt0 if top_first else tt0, unit(dt1 - dt0) if top_first else unit(tt1 - tt0), DR if top_first else TR, 'main', .0013, 36)
    # stays: oval near the bottom bracket, bent round the tyre
    for s in (1, -1):
        cs = fillet([BB + V(s * .0205, -.003, -.012), V(s * .030, .283, .262), V(s * .0345, .27, .16), V(s * .0585, R + .004, .03)], [.12, .16]); tube(f, cs, lambda t: .0102 - .0024 * t, 'main', 20, oval=lambda t: 1 + .28 * math.sin(math.pi * min(1, t * 1.4)) * -.6, up=(1, 0, 0))
        if kind == 'twin':  # two slim top tubes that run past the seat tube down to the axle
            h = st(H1 - .030, 0, s * .0135); ss = fillet([h, tt0 + (tt1 - tt0) * .55 + V(s * .024, 0, 0), BB + ST * .176 + V(s * .0252, 0, -.002), V(s * .0355, .372, .135), V(s * .0585, R + .016, .018)], [.3, .12, .2]); tube(f, ss, .0089, 'main', 20); weld(f, ss[3], unit(ss[0] - ss[3]), .0089, FA, S, HR, 'main', .0016); block(f, BB + ST * .176 + V(s * .0165, 0, 0), X, ST, np.cross(X, ST), (.014, .016, .012), 'main', .003, 2)
        else:
            lift = dict(swing=.168).get(kind, .158); ss = fillet([BB + ST * lift + V(s * .008, 0, 0), BB + ST * lift + V(s * .026, -.022, -.034), V(s * .0355, .37, .135), V(s * .0585, R + .016, .018)], [.03, .2]) if kind != 'swing' else bez([BB + ST * lift + V(s * .012, 0, -.004), BB + ST * .15 + V(s * .034, -.012, -.05), V(s * .034, .41, .135), V(s * .04, .33, .09), V(s * .0585, R + .016, .018)]); tube(f, ss, lambda t: .0082 - .0009 * t, 'main', 18)
        out = hull2((0, 0), .0165, (.036, .0045), .0115); extrude(f, out, [rrect(.004, 0, .034, .0145, .0072, 6), circle(.036, .006, .0045, 18)], V(s * .0585, R, 0), (0, 0, 1), (0, 1, 0), .0062, 'main', .0011, 2)
        w = V(s * .0585, R + .004, .03); lathe(f, [(-.004, .0072), (0, .0102), (.004, .0072)], w, unit(cs[-1] - cs[-3]), 'main', 20)
    if kind == 'twin': tube(f, line(V(-.0345, .385, .160), V(.0345, .385, .160)), .0062, 'main', 16)
    tube(f, line(V(-.030, .2835, .262), V(.030, .2835, .262)), .0062, 'main', 16)  # bridge behind the bottom bracket; the seat stays meet at the seat tube
    if kind != 'swing':
        for a, s in ((66, 1), (-66, -1)): text_on_tube(f, 'FLATLINE', BB + (dt0 - BB) * .2, BB + (dt0 - BB) * .86, DR, a, .034, 'decal', FONT, mirror=s > 0)
    else:
        m = np.asarray(low[20]); d = unit(low[24] - low[16])
        for a, s in ((66, 1), (-66, -1)): text_on_tube(f, 'FLATLINE', m - d * .05, m + d * .05, DR, a, .022, 'decal', FONT, lift=.0016, mirror=(s > 0) ^ True)
    lathe(f, [(0, .0001), (0, .0115), (.0012, .0125), (.0022, .0118), (.0024, .0001)], st(.388, HR - .0006), SF, 'anod', 36); return dict(frame=f.build())

# ---------------------------------------------------------------- seat clamp, post and seat
post = BB + ST * .325; seatC = post + ST * .026; Z0, ZL = -.125, .262
def seat(kind):
    f = Part('seat'); lathe(f, [(.196, .0170), (.1965, .0196), (.198, .0202), (.212, .0202), (.2135, .0196), (.2137, .0135)], BB, ST, 'black', 40); block(f, BB + ST * .205 + V(0, -.006, -.0225), X, ST, np.cross(X, ST), (.02, .0145, .009), 'black', .0022, 3); bolt(f, BB + ST * .205 + V(.0098, -.006, -.0235), X, .0032, .003); tube(f, line(BB + ST * .20, post, .01), .0127, 'black', 28)
    fat = dict(slim=1, pad=1.62, grab=1.1)[kind]; wide = dict(slim=[.052, .063, .0665, .058, .038, .0245, .0195, .0165], pad=[.056, .069, .074, .068, .049, .033, .026, .021], grab=[.05, .060, .063, .056, .038, .0255, .0205, .0175])[kind]; NS = 60; rows = []
    def at(t):
        """half width, middle height, half thickness at t (0 tail, 1 nose)"""
        w = np.interp(t, [0, .06, .16, .28, .42, .56, .75, 1], wide); e = min(1, math.sqrt(max(0, 1 - max(0, 1 - t / .085) ** 2)) + 1e-3) * min(1, math.sqrt(max(0, 1 - max(0, 1 - (1 - t) / .06) ** 2)) + 1e-3); th = np.interp(t, [0, .3, .6, 1], [.0135, .0145, .0155, .0135])
        return w * e, .0045 + .021 * max(0, .36 - t) ** 1.35 * 2.6 - .02 * max(0, t - .74) ** 1.5 - th * (fat - 1), th * fat * (e ** .55)  # the top stays where the hands expect it
    for i in range(NS):
        t = .5 - .5 * math.cos(math.pi * i / (NS - 1)); w, y, h = at(t); r = []
        for j in range(40):
            a = TAU * j / 40; cx, cy = math.cos(a), math.sin(a); sx = math.copysign(abs(cx) ** .7, cx); sy = math.copysign(abs(cy) ** .75, cy); top = cy > .3; groove = (.0022 * math.exp(-(sx * w / .005) ** 2) if top and .15 < t < .8 and kind != 'pad' else 0) + (sum(.0021 * math.exp(-((t - k) / .0075) ** 2) for k in (.2, .29, .38, .47, .56, .65)) if kind == 'pad' and top and abs(sx) < .9 else 0); r.append(seatC + V(w * sx, y + h * sy - .30 * w * abs(sx) ** 2.4 * (.4 if cy < 0 else 1) - groove, Z0 + ZL * t))
        rows.append(r)
    f.grid(rows, 'main', lambda i, j: (i / NS * 2.6, j / 40 * 1.6)); f.cap(rows[0], 'main', True, False); f.cap(rows[-1], 'main', False, False)
    for j in (6, 14): tube(f, [np.array(r[j]) + V(0, .0002, 0) for r in rows[6:-5]], .0008, 'stitch', 6)  # piping follows the skin
    if kind == 'grab':  # a bow under the tail, to take the bike by; it must not stick out, because shins pass close behind the seat
        h = [V(.036, -.006, Z0 + .070), V(.041, -.016, Z0 + .024), V(.030, -.019, Z0 + .002), V(0, -.020, Z0 - .002), V(-.030, -.019, Z0 + .002), V(-.041, -.016, Z0 + .024), V(-.036, -.006, Z0 + .070)]; tube(f, [seatC + p for p in fillet(h, [.05, .014, .2, .014, .05])], .0052, 'anod', 18)
    low = -.0155 * (fat - 1) * 1.3; lathe(f, [(-.004, .0127), (.0, .016), (.02 + low * .3, .017), (.027, .0155)], post, ST, 'black', 32); block(f, seatC + V(0, -.004 + low, .0), X, V(0, 1, 0), V(0, 0, 1), (.04, .012, .05), 'plastic', .004, 3); return dict(seat=f.build())

# ---------------------------------------------------------------- fork, stem, bars, grips: everything that turns
def fork(kind):
    k = Part('fork'); lathe(k, [(.298, .001), (.298, .019), (.301, .0215), (.318, .0222), (.3225, .0245), (.3265, .0245), (.3268, .0205)], FA, S, 'main', 48); lathe(k, [(.3266, .0205), (.3266, .0246), (.3275, .0246), (.3275, .0205)], FA, S, 'steel', 48)
    for s in (1, -1):
        if kind == 'bow': leg = bez([st(.313, 0, s * .006), st(.311, 0, s * .052), st(.235, .016, s * .0485), st(.10, .018, s * .0485), st(.012, 0, s * .0575)], 54)
        else: leg = fillet([st(.312, 0, s * .008), st(.309, 0, s * .036), st(.262, 0, s * .0455), st(.012, 0, s * .0575)], [.014, .06])
        tube(k, leg, lambda t: .0158 - .0046 * max(0, t - .15) / .85, 'main', 26); extrude(k, hull2((0, 0), .0155, (0, .034), .0105), [rrect(0, -.002, .0145, .02, .0071, 6)], FA + V(s * .0575, 0, 0), SF, S, .0062, 'main', .0011, 2)
        if kind == 'deck':  # a small plate beside the crown to stand on, as in the eighties
            o = st(.300, .0, s * .0535); extrude(k, rrect(0, 0, .032, .046, .009, 6), [circle(s * .006, w * .012, .0034, 14) for w in (-1, 0, 1)], o, X, SF, .0044, 'main', .0009, 2); tube(k, line(st(.258, 0, s * .050), st(.298, 0, s * .0625)), .0042, 'main', 14)
            for u in (-1, 1):
                for w in (-1, 1): lathe(k, [(0, .0018), (.0025, .0016), (.0028, .0001)], o + V(u * .0115, 0, 0) + SF * (w * .0185) + S * .0022, S, 'steel', 8)
    return dict(fork=k.build())
SB, SH = .4577, .034; mid = SB + SH / 2; RE = .031; C = st(mid, RE); BR = .01115
def stem(kind):
    k = Part('stem'); lathe(k, [(.4372, .0205), (.4372, .0247), (.4385, .0252), (.445, .0238), (.4485, .0195), (.4485, .0147)], FA, S, 'black', 48); lathe(k, [(.4485, .0148), (.4485, .0186), (.4495, .0191), (.4565, .0191), (.4575, .0186), (.4575, .0148)], FA, S, 'anod', 48)
    lathe(k, [(SB, .0143), (SB, .0178), (SB + .0015, .0193), (SB + SH - .0015, .0193), (SB + SH, .0178), (SB + SH, .0143)], FA, S, 'main', 48); lathe(k, [(SB + SH, .0165), (SB + SH + .004, .0165), (SB + SH + .0055, .0145), (SB + SH + .0055, .006), (SB + SH + .002, .005), (SB + SH + .002, .0005)], FA, S, 'black', 40); block(k, st(mid, .012), X, S, SF, (.036, SH - .001, .026), 'main', .003, 3)
    if kind == 'front':
        block(k, st(mid, RE - .004), X, S, SF, (.05, SH, .017), 'main', .003, 3); block(k, st(mid, RE + .0095), X, S, SF, (.05, SH, .0085), 'main', .0032, 3)
        for sx in (1, -1):
            for su in (1, -1): bolt(k, st(mid + su * .0122, RE + .0136, sx * .0175), SF, .0037, .0032, 'anod')
    else:
        block(k, st(mid - .0065, RE), X, S, SF, (.052, SH - .013, .036), 'main', .0045, 3); block(k, st(mid + .0112, RE), X, S, SF, (.052, .0125, .036), 'main', .004, 3)
        for sx in (1, -1):
            for sf in (1, -1): bolt(k, st(mid + .0172, RE + sf * .0138, sx * .0185), S, .0037, .0032, 'anod')
    for sx in (1, -1): lathe(k, [(0, .0112), (.0006, .0142), (.004, .0142), (.004, .0112)], st(mid, RE, sx * .0242), V(sx, 0, 0), 'main', 32)
    for su in (1, -1): block(k, st(mid + su * .008, -.0215), X, S, SF, (.022, .011, .008), 'main', .002, 2); bolt(k, st(mid + su * .008, -.0215, .0108), X, .003, .0026)
    return dict(stem=k.build())
tilt = math.radians(-1.5); UP = S * math.cos(tilt) + SF * math.sin(tilt); BK = np.cross(X, UP); BK = BK if BK[2] < 0 else -BK; bar = lambda x, up, back=0: C + V(x, 0, 0) + UP * up + BK * back; rise, hw = .222, .343
def bars(kind):
    k = Part('bars'); end = lambda s: [bar(s * .168, rise, .004), bar(s * hw, rise + .0045, .036)]  # where the grips sit: the same for all bars
    if kind == 'hoop':
        half = bez([bar(.02, 0), bar(.092, -.004), bar(.122, .040), bar(.126, .150), bar(.122, rise + .004, .001), bar(.190, rise + .0015, .006)], 64); path = [p * V(-1, 1, 1) for p in half[::-1]] + half + [bar(hw, rise + .0045, .036)]; path = [bar(-hw, rise + .0045, .036)] + path; tube(k, path, BR, 'main', 26)
        q = half[34]; arc = bez([q * V(-1, 1, 1), bar(-.05, .152, .002), bar(.05, .152, .002), q], 30); tube(k, arc, .0090, 'main', 22, caps=False)
    else:
        low = .052 if kind == 'two' else .088; top = .168 if kind == 'two' else .150; rad = [.05, .04, .04, .05] if kind == 'two' else [.034, .034, .034, .034]; pts = [bar(-hw, rise + .0045, .036), bar(-top, rise, .004), bar(-low, 0), bar(low, 0), bar(top, rise, .004), bar(hw, rise + .0045, .036)]
        if kind == 'box': pts = [bar(-hw, rise + .0045, .036), bar(-.168, rise, .004), bar(-.138, rise - .001, .002), bar(-.076, 0), bar(.076, 0), bar(.138, rise - .001, .002), bar(.168, rise, .004), bar(hw, rise + .0045, .036)]; rad = [.3, .018, .026, .026, .018, .3]
        tube(k, fillet(pts, rad), BR, 'main', 26); a, b = (.052, .168) if kind == 'two' else (.076, .138)
        for h in ((.152,) if kind == 'two' else (.082, .164)):
            cx = a + (b - a) * h / rise; c0, c1 = bar(-cx, h, .003), bar(cx, h, .003); tube(k, line(c0, c1), .0095 if kind == 'two' else .0083, 'main', 22, caps=False)
            for s, p in ((1, c1), (-1, c0)): weld(k, p - V(s * .05, 0, 0), V(s, 0, 0), .0095 if kind == 'two' else .0083, p, unit(bar(s * b, rise, .004) - bar(s * a, 0)), BR, 'main', .0017)
    return dict(bars=k.build())
GRIP = {}
def grips(kind):
    k = Part('grips')
    for s in (1, -1):
        e0, e1 = np.array(bar(s * hw, rise + .0045, .036)), np.array(bar(s * .168, rise, .004)); d = unit(e1 - e0)
        if kind == 'rib':
            prof = [(-.0015, .0125), (-.0015, .0165), (.003, .0172), (.006, .0166)]
            for i in range(46): z = .008 + i * .003; prof += [(z, .0148), (z + .0004, .0163), (z + .0016, .0163), (z + .002, .0148)]
            prof += [(.1475, .0150), (.149, .0172), (.153, .0172), (.1545, .0155), (.1545, .0112)]; lathe(k, prof, e0, d, 'main', 36)
        if kind == 'mushroom':  # round rings and a big flange on the inside
            prof = [(-.0015, .0125), (-.0015, .0160), (.0, .0176), (.005, .0176), (.0065, .0158)]
            for i in range(26): z = .008 + i * .0051; prof += [(z, .0142), (z + .0008, .0160), (z + .0018, .0169), (z + .0028, .0169), (z + .0038, .0160), (z + .0046, .0142)]
            prof += [(.1425, .0150), (.1450, .0170), (.1462, .0216), (.1475, .0228), (.1492, .0228), (.1503, .0216), (.1518, .0160), (.1545, .0150), (.1545, .0112)]; lathe(k, prof, e0, d, 'main', 40)
        if kind == 'tape':  # cotton tape wound round the bar
            u = unit(np.cross(d, (0, 1, .1))); w = np.cross(d, u); N, M = 300, 30; rows = []
            for i in range(N):
                z = -.001 + .1555 * i / (N - 1); rows.append([e0 + d * z + (u * math.cos(TAU * j / M) + w * math.sin(TAU * j / M)) * (.0133 + .0011 * (((z / .0118 - j / M) % 1) ** .8) - (.0016 if i < 3 or i > N - 4 else 0)) for j in range(M)])
            k.grid(rows, 'main', lambda i, j: (i / N * 1.55, j / M)); k.cap(rows[0], 'main', True); lathe(k, [(.1535, .0112), (.1535, .0150), (.1585, .0150), (.1585, .0112)], e0, d, 'anod', 28)
        lathe(k, [(-.0045, .0002), (-.0045, .0105), (-.0035, .0135), (-.001, .014), (-.001, .011)], e0, d, 'anod', 32)
        if s == 1: GRIP.update(p=(e0 + d * .072).tolist(), d=(-d).tolist())
    return dict(grips=k.build())

# ---------------------------------------------------------------- wheels
def tyre(_):
    w = Part('tyre'); a = np.linspace(-108, 108, 31); prof = []  # tread and sidewalls in one ring, the picture runs six times round
    for t in a: t = math.radians(t); prof.append((math.sin(t) * .0222 * (1 - .10 * (abs(math.sin(t)) > .96)), .2236 + math.cos(t) * (R - .2236)))
    prof = [(-.0125, .2035)] + prof + [(.0125, .2035)]; n = 144; L = np.concatenate([[0], np.cumsum([math.dist(p, q) for p, q in zip(prof, prof[1:])])]); L /= L[-1]; rows = [ring(V(p[0], 0, 0), V(0, 1, 0), V(0, 0, 1), p[1], p[1], n) for p in prof]
    for i in range(len(prof) - 1): w.grid([rows[i], rows[i + 1]], 'tyre', lambda r, j, i=i: (j / n * 6, L[i + r]))
    return dict(tyre=w.build())
def onewheel(name, rear, kind):
    w = Part(name); spoked = kind in ('36', '48'); mag = not spoked; polar = lambda r, t: (r * math.cos(t), r * math.sin(t))
    if spoked: lathe(w, [(-.0166, .2085), (-.0172, .2075), (-.0172, .2005), (-.016, .1985), (-.0145, .193), (-.0055, .1868), (.0055, .1868), (.0145, .193), (.016, .1985), (.0172, .2005), (.0172, .2075), (.0166, .2085), (.0152, .208), (.0148, .2035), (-.0148, .2035), (-.0152, .208)], (0, 0, 0), X, 'main', 144, closed=True)
    else: lathe(w, [(-.0166, .2085), (-.0175, .2072), (-.0175, .1960), (-.0160, .1915), (-.0120, .1835), (-.0090, .1800), (.0090, .1800), (.0120, .1835), (.0160, .1915), (.0175, .1960), (.0175, .2072), (.0166, .2085), (.0152, .208), (.0148, .2035), (-.0148, .2035), (-.0152, .208)], (0, 0, 0), X, 'main', 144, closed=True)
    fx = (.0275, -.0275) if not rear else (.029, -.0215); fr = (.0285, .0285) if not rear else (.033, .033); body = .0165 if not rear else .0262
    if spoked:
        lathe(w, [(-.05, .0085), (-.05, .0135), (-.046, .0145), (-.0445, body * .95), (fx[1] - .0042, body), (fx[1] - .002, fr[1] - .002), (fx[1] - .0012, fr[1]), (fx[1] + .0012, fr[1]), (fx[1] + .002, fr[1] - .002), (fx[1] + .0045, body), (fx[0] - .0045, body), (fx[0] - .002, fr[0] - .002), (fx[0] - .0012, fr[0]), (fx[0] + .0012, fr[0]), (fx[0] + .002, fr[0] - .002), (fx[0] + .0042, body), (.0445, body * .95), (.046, .0145), (.05, .0135), (.05, .0085)], (0, 0, 0), X, 'hub', 48); N = int(kind); cross = 3.05 / 18 if N == 36 else 4.05 / 24
        for i in range(N):
            s = 0 if i % 2 == 0 else 1; lead = 1 if (i // 2) % 2 == 0 else -1; th = TAU * i / N; hb = th + lead * TAU * cross; hr = fr[s] - .0042; elbow = (.0016 if (i // 2) % 2 == 0 else -.0016); p0 = V(fx[s] + elbow, math.cos(hb) * hr, math.sin(hb) * hr); p1 = V((.003 if s == 0 else -.003), math.cos(th) * .1885, math.sin(th) * .1885); tube(w, [p0, p0 + (p1 - p0) * .5, p1], .00105 if N == 36 else .0010, 'steel', 6, caps=False); d = unit(p1 - p0); tube(w, [p1 - d * .012, p1 - d * .001], .0021, 'anod', 8); lathe(w, [(0, .0001), (0, .0018), (.001, .0014), (.0014, .0001)], V(fx[s] + math.copysign(.0012, elbow), p0[1], p0[2]), V(math.copysign(1, elbow), 0, 0), 'steel', 8)
    else:
        lathe(w, [(-.05, .0085), (-.05, .0135), (-.046, .0145), (-.0445, .022), (-.030, .027), (-.020, .034), (.020, .034), (.030, .027), (.0445, .022), (.046, .0145), (.05, .0135), (.05, .0085)], (0, 0, 0), X, 'hub', 48)
        if kind in ('five', 'tri'):  # cast spokes: an edge that widens to the hub and to the rim, thicker along the middle
            n = 5 if kind == 'five' else 3
            for i in range(n):
                th = TAU * (i + .25) / n; u = V(0, math.cos(th), math.sin(th)); v = V(0, -math.sin(th), math.cos(th)); rows = []
                for q in np.linspace(0, 1, 26):
                    r = .027 + (.1835 - .027) * q; wide = (.0125 + .011 * (1 - q) ** 3 + .020 * q ** 7) if kind == 'five' else (.021 + .008 * (1 - q) ** 3 + .034 * q ** 5); deep = .0125 - .0045 * q + .004 * (1 - q) ** 4; bend = .0 if kind == 'five' else .030 * math.sin(math.pi * q); c = u * r + v * bend; prof = [(1, 0), (.9, .42), (.62, .62), (.42, 1), (-.42, 1), (-.62, .62), (-.9, .42), (-1, 0), (-.9, -.42), (-.62, -.62), (-.42, -1), (.42, -1), (.62, -.62), (.9, -.42)]; rows.append([c + v * (a * wide) + X * (b * deep) for a, b in prof])
                w.grid(rows, 'main')
        else:  # a dished disc with a ring of cut-outs
            holes = [[polar(.0345, TAU * k / 60) for k in range(60)]]
            for i in range(9):
                m = TAU * i / 9; holes.append([polar(.168, m + t + .0) for t in np.linspace(-.20, .20, 10)] + [polar(.168 - .052 * math.sin(math.pi * u), m + .20 - .40 * u - .10 * math.sin(math.pi * u)) for u in np.linspace(.06, .94, 12)])
            for s in (1, -1): extrude(w, [polar(.1835, TAU * k / 120) for k in range(120)], holes, V(s * .0068, 0, 0), (0, 1, 0), (0, 0, 1), .0022, 'main', .0006, 1)
            for i in range(9): m = TAU * (i + .5) / 9; lathe(w, [(-.0079, .0052), (-.0079, .0001)], V(0, *polar(.060, m)), X, 'anod', 14); lathe(w, [(.0079, .0052), (.0079, .0001)], V(0, *polar(.060, m)), X, 'anod', 14)
    v = V(0, math.cos(TAU * .5 / 36), math.sin(TAU * .5 / 36)); lathe(w, [(0, .0032), (.022, .0032), (.0225, .0036), (.031, .0036), (.032, .002), (.032, .0001)], v * (.188 if spoked else .182), -v, 'black', 14)
    if rear:  # nine teeth
        r9 = .0127 / (2 * math.sin(math.pi / 9)); out = []
        for i in range(9 * 12): t = (i % 12) / 12; e = .5 + .5 * math.cos(TAU * t); q = r9 - .0042 + .0086 * e ** 1.6; out.append((q * math.cos(TAU * i / 108), q * math.sin(TAU * i / 108)))
        extrude(w, out, [circle(0, 0, .0095, 24)], V(-.0425, 0, 0), (0, 1, 0), (0, 0, 1), .003, 'steel', .0005)
    return w.build()
def wheel(kind): return dict(wheelF=onewheel('wheelF', False, kind), wheelR=onewheel('wheelR', True, kind))

# ---------------------------------------------------------------- pegs: one piece, turned round for the other side
def peg(kind):
    p = Part('peg'); rod = lambda a, b, r: lathe(p, [(a, r), (b, r)], (0, 0, 0), X, 'steel', 16); O = (0, 0, 0)
    if kind == 'knurl':
        prof = [(.0635, .0075), (.0635, .0185), (.0645, .0196), (.069, .0196)]
        for i in range(24): z = .071 + i * .0042; prof += [(z, .0196), (z + .0004, .0187), (z + .0013, .0187), (z + .0017, .0196)]
        lathe(p, prof + [(.1735, .0196), (.1755, .0188), (.176, .0172), (.176, .0158), (.112, .0155), (.112, .009)], O, X, 'main', 44)
    if kind == 'flute':  # grooves along the peg
        M = 96; rows = []; zs = [(.0635, .40), (.0635, .93), (.0650, .99), (.0665, 1), (.0665, 1), (.0725, 1), (.0740, .2), (.0755, 0), (.1640, 0), (.1655, .2), (.1670, 1), (.1735, 1), (.1755, .96), (.176, .88), (.176, .80), (.112, .79), (.112, .46)]
        for i, (z, k) in enumerate(zs):
            cut = 5 < i < 10; rows.append([V(z, 0, 0) + (V(0, 1, 0) * math.cos(TAU * j / M) + V(0, 0, 1) * math.sin(TAU * j / M)) * (.0196 - .0017 * (1 - k) * (.5 + .5 * math.cos(TAU * j / M * 16)) ** 1.5 if cut else .0196 * k) for j in range(M)])
        p.grid(rows, 'main')
    if kind == 'drill':  # drilled for weight: dark pits with a bright edge
        lathe(p, [(.0635, .0075), (.0635, .0180), (.0650, .0194), (.0665, .0196), (.1735, .0196), (.1755, .0188), (.176, .0172), (.176, .0158), (.112, .0155), (.112, .009)], O, X, 'main', 64)
        for i in range(6):
            for j in range(6): a = TAU * (j + (i % 2) * .5) / 6; d = V(0, math.cos(a), math.sin(a)); o = V(.0765 + i * .0172, 0, 0) + d * .0186; lathe(p, [(.0009, .0062), (.00135, .0058), (.00125, .0050), (.0004, .0046)], o, d, 'main', 18); lathe(p, [(.00102, .0047), (.00102, .0001)], o, d, 'dark', 18)
    if kind == 'tape':  # wrapped in grip tape, bare metal at both ends
        lathe(p, [(.0635, .0075), (.0635, .0180), (.0650, .0192), (.0700, .0192), (.0700, .0180)], O, X, 'anod', 48); lathe(p, [(.1690, .0180), (.1690, .0192), (.1745, .0192), (.176, .0180), (.176, .0158), (.112, .0155), (.112, .009)], O, X, 'anod', 48); M, N = 60, 20; rows = []
        for i in range(N): z = .0695 + (.1700 - .0695) * i / (N - 1); rows.append([V(z, 0, 0) + (V(0, 1, 0) * math.cos(TAU * j / M) + V(0, 0, 1) * math.sin(TAU * j / M)) * (.0190 + .0007 * (j / M) - (.0008 if i in (0, N - 1) else 0)) for j in range(M)])
        p.grid(rows, 'main', lambda i, j: (i / N * 1.1, j / M * 1.25))
    if kind == 'sleeve':  # a plastic tube over a steel core
        lathe(p, [(.0635, .0075), (.0635, .0150), (.0655, .0158), (.0680, .0158)], O, X, 'steel', 40); lathe(p, [(.0668, .0150), (.0668, .0186), (.0690, .0198), (.1700, .0198), (.1722, .0186), (.1722, .0150)], O, X, 'main', 52); lathe(p, [(.1716, .0152), (.1716, .0172), (.1752, .0172), (.176, .0162), (.176, .0125), (.112, .0120), (.112, .009)], O, X, 'steel', 40)
    lathe(p, [(.112, .0122), (.121, .0122), (.122, .0108), (.122, .007), (.128, .0068), (.128, .0002)], O, X, 'steel', 6, flat=True); rod(0, .0635, .0068); lathe(p, [(.0545, .007), (.0545, .0125), (.0555, .013), (.0562, .0125)], O, X, 'steel', 24); return dict(peg=p.build())

# ---------------------------------------------------------------- cranks, sprocket, pedals (left crank ahead)
CL = .160; r25 = .0127 / (2 * math.sin(math.pi / 25))
def crank(kind):
    c = Part('crank'); lathe(c, [(-.074, .0002), (-.074, .0105), (.074, .0105), (.074, .0002)], BB, X, 'steel', 28)
    for s in (1, -1):
        z = V(0, 0, s); a0 = BB + V(s * .0605, 0, 0); a1 = BB + z * CL + V(s * .0745, 0, 0); d = unit(a1 - a0)
        if kind == 'tube': tube(c, line(a0 + d * .012, a1 - d * .012), lambda t: .0122 - .0014 * t, 'main', 26, caps=False); weld(c, a0 + d * .05, -d, .0122, a0, X, .0184, 'main', .0016); weld(c, a1 - d * .05, d, .0108, a1, X, .0136, 'main', .0014)
        else:  # milled from one block, with a long pocket
            ey = V(0, 1, 0); n = unit(np.cross(d, ey)) * s; L = np.linalg.norm(a1 - a0); mm = (a0 + a1) / 2; extrude(c, hull2((-L / 2, 0), .0178, (L / 2, 0), .0138, 16), [hull2((-L / 2 + .036, 0), .0078, (L / 2 - .034, 0), .0056, 10)], mm, d, ey, .0165, 'main', .0022, 3); extrude(c, hull2((-L / 2 + .03, 0), .0100, (L / 2 - .03, 0), .0078, 10), [], mm, d, ey, .0070, 'main', .0005, 1); void = n
        lathe(c, [(-.013, .011), (-.013, .0172), (-.0118, .0184), (.0118, .0184), (.013, .0172), (.013, .011)], a0, X, 'main', 40); lathe(c, [(-.0085, .005), (-.0085, .0125), (-.0075, .0136), (.0075, .0136), (.0085, .0125), (.0085, .005)], a1, X, 'main', 32); bolt(c, a0 + V(s * .0128, 0, 0), V(s, 0, 0), .0095, .004, 'anod', 30)
    return dict(crank=c.build())
def sprocket(kind):
    c = Part('sprocket'); out = []; o = BB + V(-.0425, 0, 0); E = ((0, 1, 0), (0, 0, 1)); pol = lambda r, t: (r * math.cos(t), r * math.sin(t))
    for i in range(25 * 10): t = (i % 10) / 10; e = .5 + .5 * math.cos(TAU * t); q = r25 - .0036 + .0068 * e ** 1.3; out.append((q * math.cos(TAU * i / 250), q * math.sin(TAU * i / 250)))
    holes = [circle(0, 0, .0118, 32)]
    for i in range(5 if kind != 'wave' else 7):
        m = TAU * i / (5 if kind != 'wave' else 7)
        if kind == 'spider': holes.append([pol(.0385, m + u) for u in np.linspace(-.47, .47, 12)] + [pol(.0225, m + u) for u in np.linspace(.3, -.3, 8)])
        if kind == 'wave': holes.append([pol(.0405 - .020 * u, m + .75 * u - .24 * (1 - u) * (1 if k else -1) - .10 * u * (1 if k else -1)) for k in (0, 1) for u in (np.linspace(0, 1, 10) if not k else np.linspace(1, 0, 10))][::-1])
    extrude(c, out, holes, o, *E, .0046 if kind != 'guard' else .0036, 'main', .0008, 2)
    if kind == 'guard':  # a plate a little larger than the teeth keeps the chain and the trousers apart
        rr = r25 + .0075
        extrude(c, [pol(rr, TAU * k / 96) for k in range(96)], [circle(0, 0, .0118, 32)] + [circle(*pol(.036, TAU * (k + .5) / 6), .0082, 20) for k in range(6)], o + V(-.0052, 0, 0), *E, .0030, 'main', .0007, 2)
        for k in range(6): bolt(c, o + V(-.0066, *pol(.036, TAU * k / 6)), X_, .0038, .0026, 'anod')
    lathe(c, [(-.004, .0115), (-.004, .0165), (.004, .0165), (.004, .0115)], o, X, 'anod', 32); bolt(c, BB + V(-.049, 0, -.03), X_, .004, .003); return dict(sprocket=c.build())
def onepedal(name, s, kind):
    p = Part(name); W, D = .098, .096; o = V(s * (.0085 + W / 2 + .006), 0, 0); hw, hd = W / 2, D / 2; flip = lambda l: [(s * a, b) for a, b in l][::s]
    if kind == 'plastic':
        out = [(-hw, -hd + .02), (-hw + .012, -hd), (hw - .02, -hd), (hw, -hd + .024), (hw, hd - .024), (hw - .02, hd), (-hw + .012, hd), (-hw, hd - .02)]; holes = [rrect(sx * .0225, sy * .0275, .032, .025, .005, 4) for sx in (1, -1) for sy in (1, -1)]; extrude(p, flip(out), [flip(h) for h in holes], o, X, V(0, 0, 1), .0145, 'main', .0017, 3); pins, m = [(x, y) for x in (-.036, -.012, .012, .036) for y in (-.041, .041)], 'main'; lathe(p, [(-hw + .002, .006), (-hw + .002, .0105), (hw - .001, .0098), (hw - .001, .0002)], o, V(s, 0, 0), 'main', 24)
    else:  # thin metal plate, open in the middle, steel pins
        out = [(-hw, -hd + .028), (-hw + .018, -hd), (hw - .024, -hd), (hw, -hd + .030), (hw, hd - .030), (hw - .024, hd), (-hw + .018, hd), (-hw, hd - .028)]; holes = [[(-.034, sy * .0125), (.034, sy * .0125), (.034, sy * .024), (.019, sy * .038), (-.024, sy * .038), (-.034, sy * .030)][::sy] for sy in (1, -1)]; extrude(p, flip(out), [flip(h) for h in holes], o, X, V(0, 0, 1), .0105, 'main', .0018, 3); lathe(p, [(-hw + .001, .006), (-hw + .001, .0085), (-hw + .014, .0085), (-hw + .020, .0066), (hw - .014, .0062), (hw - .006, .0075), (hw - .001, .0075), (hw - .001, .0002)], o, V(s, 0, 0), 'main', 24); pins, m = [(x, y) for x in (-.030, -.004, .022) for y in (-.0435, .0435)] + [(.0445, -.012), (.0445, .012)], 'steel'
    lathe(p, [(-.0005, .0068), (.017, .0068)], (0, 0, 0), V(s, 0, 0), 'steel', 16)
    for x, y in pins:
        for t in (1, -1): lathe(p, [(0, .0021), (.0032, .0019), (.0036, .0012), (.0036, .0001)] if m == 'main' else [(0, .0017), (.0042, .0016), (.0046, .0010), (.0046, .0001)], o + V(x * .98 * s, t * (.0072 if m == 'main' else .0050), y), V(0, t, 0), m, 8)
    return p.build()
def pedal(kind): return dict(pedalL=onepedal('pedalL', 1, kind), pedalR=onepedal('pedalR', -1, kind))
def link(_):  # one pair of chain links (outer and inner, 25.4 mm), laid along the chain line by the game
    l = Part('link'); P = .0127
    for x in (.0036, -.0036): extrude(l, hull2((-P / 2, 0), .0044, (P / 2, 0), .0044, 6), [], V(x, 0, 0), (0, 0, 1), (0, 1, 0), .0011, 'main', .0003, 1)
    for x in (.0024, -.0024): extrude(l, hull2((P / 2, 0), .0043, (3 * P / 2, 0), .0043, 6), [], V(x, 0, 0), (0, 0, 1), (0, 1, 0), .0011, 'main', .0003, 1)
    for z in (-P / 2, P / 2): lathe(l, [(-.0052, .0001), (-.0052, .0016), (.0052, .0016), (.0052, .0001)], V(0, 0, z), X, 'steel', 8); lathe(l, [(-.002, .0038), (.002, .0038)], V(0, 0, z), X, 'main', 10)
    return dict(link=l.build())

# ---------------------------------------------------------------- which shapes there are, the first one is the standard; how much of the triangles the phone version keeps
SHAPES = dict(frame=(frame, ['classic', 'swing', 'twin', 'truss'], .36), seat=(seat, ['slim', 'pad', 'grab'], .36), fork=(fork, ['straight', 'bow', 'deck'], .22), stem=(stem, ['front', 'top'], .30), bars=(bars, ['two', 'box', 'hoop'], .16), grips=(grips, ['rib', 'mushroom', 'tape'], .24), wheel=(wheel, ['36', '48', 'five', 'tri', 'disc'], .42), tyre=(tyre, ['street'], .30), peg=(peg, ['knurl', 'flute', 'drill', 'tape', 'sleeve'], .18), crank=(crank, ['tube', 'milled'], .30), sprocket=(sprocket, ['spider', 'guard', 'wave'], .34), pedal=(pedal, ['plastic', 'cage'], .30), link=(link, ['chain'], .12))
PLACE = dict(wheelF=FA, wheelR=RA, peg=RA, pedalL=BB + V(.0745, 0, CL), pedalR=BB + V(-.0745, 0, -CL), link=V(0, -.2, 0)); PIVOT = dict(crank=BB, sprocket=BB, fork=FA, stem=FA, bars=FA, grips=FA)
from mathutils import Vector; from mathutils.bvhtree import BVHTree
B = lambda p: Vector((p[0], -p[2], p[1]))
def bake(obs, around, rays=32, reach=.16):
    """How much sky every point sees, with the rest of the bike in place, kept in the vertex colours."""
    vs, fs, n = [], [], 0; rng = np.random.default_rng(3); dirs = rng.normal(size=(rays, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    for o, off in list(obs) + list(around): vs += [v.co + off for v in o.data.vertices]; fs += [[i + n for i in p.vertices] for p in o.data.polygons]; n = len(vs)
    tree = BVHTree.FromPolygons(vs, fs)
    for o, off in obs:
        me = o.data; at = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        for v in me.vertices:
            p = v.co + off + v.normal * .0007; hit = tot = 0
            for d in dirs:
                w = v.normal.x * d[0] + v.normal.y * d[1] + v.normal.z * d[2]; e = d if w > 0 else -d; w = abs(w); tot += w; q = tree.ray_cast(p, Vector(e), reach)
                if q[0] is not None: hit += w * (1 - q[3] / reach) ** .5
            x = 1 - hit / tot; at.data[v.index].color = (x, x, x, 1)
def export(obs, path):
    for o in obs: m = o.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 80  # flat plates stay flat up to their rounded edges
    os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_animations=False); [o.modifiers.remove(o.modifiers['n']) for o in obs]
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; fast = '--fast' in args; want = [a for a in args if a[0] != '-'] or ([] if '--json' in args else [f'{s}-{k}' for s, (_, l, _) in SHAPES.items() for k in l])
rest = {s: list(f(l[0]).items()) for s, (f, l, _) in SHAPES.items() if s != 'link'}  # the standard bike, as surroundings
for w in want:
    slot, kind = w.split('-', 1); f, _, keep = SHAPES[slot]; obs = f(kind); tris = lambda: sum(len(p.vertices) - 2 for o in obs.values() for p in o.data.polygons); full = tris()
    for o in obs.values():
        if o.data.users > 1: o.data = o.data.copy()  # left and right start as one mesh: each is moved and thinned out on its own
    if not fast: bake([(o, B(PLACE.get(n, V(0, 0, 0)))) for n, o in obs.items()], [(o, B(PLACE.get(n, V(0, 0, 0)))) for s, l in rest.items() if s != slot for n, o in l])
    for n, o in obs.items():
        o.name = n
        if slot in PIVOT:
            for v in o.data.vertices: v.co -= B(PIVOT[slot])
    M = os.path.join(ROOT, 'public/assets/models'); export(list(obs.values()), f'{M}/bike/{w}.glb')
    # thinned out on a copy, because the exporter keeps hold of the mesh it wrote
    for o in obs.values(): o.data = o.data.copy(); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = keep; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    export(list(obs.values()), f'{M}/bike_lite/{w}.glb'); print('PART', w, full, tris()); [bpy.data.objects.remove(o) for o in obs.values()]
if not args or '--json' in args: json.dump(dict(R=R, WB=WB, BB=BB.tolist(), S=S.tolist(), crank=CL, q=.0745, chainX=-.0425, r25=r25, r9=.0127 / (2 * math.sin(math.pi / 9)), grip=GRIP, seat=(seatC + V(0, .018, -.03)).tolist(), seatRear=(seatC + V(0, .008, Z0)).tolist(), bars=C.tolist(), peg=[.0635, .176, .0196], stem=st(SB + SH).tolist()), open(os.path.join(ROOT, 'src/data/bike.json'), 'w'), indent=1)
