"""The flatland BMX. blender -b --factory-startup -P tools/blender/bike.py  ->  public/assets/models/bike.glb and src/data/bike.json
Real sizes: 19" top tube, 13.25" chainstay, 75 degree head, zero-offset fork, 20 x 1.75 tyres, 25/9 gearing, four pegs, no brakes."""
import bpy, sys, os, math, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); sys.path.insert(0, HERE)
from shapes import *
import shapes
bpy.ops.wm.read_factory_settings(use_empty=True)
#            colour, roughness, metal, coat
shapes.MATS.update(paint=((.012, .115, .125), .32, .75, 1), black=((.012, .012, .013), .38, .6, .4), chrome=((.78, .78, .8), .08, 1, 0), alu=((.62, .62, .64), .28, 1, 0), steel=((.55, .55, .56), .3, 1, 0),
    peg=((.6, .57, .52), .34, 1, 0), rubber=((.016, .016, .016), .78, 0, 0), tyre=((.02, .02, .02), .8, 0, 0), skin=((.42, .235, .1), .72, 0, 0), grip=((.02, .02, .021), .7, 0, 0), plastic=((.02, .02, .022), .5, 0, 0),
    seat=((.025, .025, .027), .74, 0, 0), stitch=((.4, .2, .08), .8, 0, 0), chain=((.3, .3, .31), .35, 1, 0), decal=((.86, .8, .66), .4, 0, .6), anod=((.55, .2, .035), .3, 1, 0), dark=((.004, .004, .004), .9, 0, 0))
R = .246; HEAD = math.radians(75); SEAT = math.radians(71); WB = .893; BBY = .293; BB = V(0, BBY, math.sqrt(.337 ** 2 - (BBY - R) ** 2)); RA = V(0, R, 0); FA = V(0, R, WB)
S = V(0, math.sin(HEAD), -math.cos(HEAD)); SF = V(0, math.cos(HEAD), math.sin(HEAD)); st = lambda u, f=0, x=0: FA + S * u + SF * f + V(x, 0, 0)  # along the steering axis, ahead of it
ST = V(0, math.sin(SEAT), -math.cos(SEAT)); X = V(1, 0, 0); X_ = V(-1, 0, 0)
FONT = None
for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
    if os.path.exists(p): FONT = bpy.data.fonts.load(p)

# ---------------------------------------------------------------- frame
f = Part('frame'); H0, H1 = .327, .437; HR = .0222
lathe(f, [(H0, HR + .0022), (H0 + .002, HR + .003), (H0 + .012, HR + .003), (H0 + .016, HR + .0004), (H0 + .02, HR), (H1 - .02, HR), (H1 - .016, HR + .0004), (H1 - .012, HR + .003), (H1 - .002, HR + .003), (H1, HR + .0022)], FA, S, 'paint', 56)
stt = BB + ST * .205; tt0, tt1 = st(H1 - .031), BB + ST * .172; dt0, dt1 = st(H0 + .031), BB.copy()
TR, DR, SR = .0159, .0191, .0143
def tubeto(p, a, b, r, **k): return tube(p, line(a, b), r, 'paint', 28, caps=False, **k)
tubeto(f, tt0, tt1, TR); tubeto(f, dt0, dt1, DR); tube(f, line(BB, stt), lambda t: SR + (.0022 if t > .9 else 0) * min(1, (t - .9) * 30), 'paint', 28)
d_tt, d_dt = unit(tt1 - tt0), unit(dt1 - dt0)
weld(f, tt0, d_tt * -1, TR, FA, S, HR, 'paint'); weld(f, dt0, d_dt * -1, DR, FA, S, HR, 'paint')
def weld2(a, d, ra, b, e, rb): weld(f, np.asarray(a) - unit(d) * .06, d, ra, b, e, rb, 'paint')
weld2(tt1, d_tt, TR, BB, ST, SR); weld2(dt1, d_dt, DR, BB, X, .0238); weld2(BB, ST * -1, SR, BB, X, .0238)
lathe(f, [(-.034, .0205), (-.034, .0238), (-.031, .0242), (.031, .0242), (.034, .0238), (.034, .0205)], BB, X, 'paint', 48)
for s in (1, -1):
    lathe(f, [(.034, .0236, 'black'), (.0375, .0236, 'black'), (.039, .022, 'black'), (.039, .0135, 'black'), (.0375, .012, 'steel'), (.0375, .0111)], BB, V(s, 0, 0), 'steel', 40)
# stays: oval near the bottom bracket, bent round the tyre
for s in (1, -1):
    cs = fillet([BB + V(s * .0205, -.003, -.012), V(s * .030, .283, .262), V(s * .0345, .27, .16), V(s * .0585, R + .004, .03)], [.12, .16]); tube(f, cs, lambda t: .0102 - .0024 * t, 'paint', 20, oval=lambda t: 1 + .28 * math.sin(math.pi * min(1, t * 1.4)) * -.6, up=(1, 0, 0))
    ss = fillet([BB + ST * .158 + V(s * .008, 0, 0), BB + ST * .158 + V(s * .026, -.022, -.034), V(s * .0355, .37, .135), V(s * .0585, R + .016, .018)], [.03, .2]); tube(f, ss, lambda t: .0082 - .0009 * t, 'paint', 18)
    out = hull2((0, 0), .0165, (.036, .0045), .0115); extrude(f, out, [rrect(.004, 0, .034, .0145, .0072, 6), circle(.036, .006, .0045, 18)], V(s * .0585, R, 0), (0, 0, 1), (0, 1, 0), .0062, 'paint', .0011, 2)
    w = V(s * .0585, R + .004, .03); lathe(f, [(-.004, .0072), (0, .0102), (.004, .0072)], w, unit(cs[-1] - cs[-3]), 'paint', 20)
tube(f, line(V(-.030, .2835, .262), V(.030, .2835, .262)), .0062, 'paint', 16)  # bridge behind the bottom bracket; the seat stays meet at the seat tube
# seat clamp, post and slim seat
lathe(f, [(.196, .0170), (.1965, .0196), (.198, .0202), (.212, .0202), (.2135, .0196), (.2137, .0135)], BB, ST, 'black', 40); block(f, BB + ST * .205 + V(0, -.006, -.0225), X, ST, np.cross(X, ST), (.02, .0145, .009), 'black', .0022, 3); bolt(f, BB + ST * .205 + V(.0098, -.006, -.0235), X, .0032, .003)
post = BB + ST * .325; tube(f, line(BB + ST * .20, post, .01), .0127, 'black', 28)
seatC = post + ST * .026; Z0, ZL = -.125, .262; NS = 60
def seat_at(t):
    """half width, middle height, half thickness at t (0 tail, 1 nose)"""
    w = np.interp(t, [0, .06, .16, .28, .42, .56, .75, 1], [.052, .063, .0665, .058, .038, .0245, .0195, .0165]); e = min(1, math.sqrt(max(0, 1 - max(0, 1 - t / .085) ** 2)) + 1e-3) * min(1, math.sqrt(max(0, 1 - max(0, 1 - (1 - t) / .06) ** 2)) + 1e-3)
    y = .0045 + .021 * max(0, .36 - t) ** 1.35 * 2.6 - .02 * max(0, t - .74) ** 1.5; return w * e, y, (np.interp(t, [0, .3, .6, 1], [.0135, .0145, .0155, .0135])) * (e ** .55)
rows = []
for i in range(NS):
    t = .5 - .5 * math.cos(math.pi * i / (NS - 1)); w, y, h = seat_at(t); r = []
    for j in range(40):
        a = TAU * j / 40; cx, cy = math.cos(a), math.sin(a); sx = math.copysign(abs(cx) ** .7, cx); sy = math.copysign(abs(cy) ** .75, cy); r.append(seatC + V(w * sx, y + h * sy - .30 * w * abs(sx) ** 2.4 * (.4 if cy < 0 else 1) - (.0022 * math.exp(-(sx * w / .005) ** 2) if cy > .3 and .15 < t < .8 else 0), Z0 + ZL * t))
    rows.append(r)
f.grid(rows, 'seat', lambda i, j: (i / NS * 2.6, j / 40 * 1.6)); f.cap(rows[0], 'seat', True, False); f.cap(rows[-1], 'seat', False, False)
for j in (6, 14):  # piping follows the skin
    tube(f, [np.array(r[j]) + V(0, .0002, 0) for r in rows[6:-5]], .0008, 'stitch', 6)
lathe(f, [(-.004, .0127), (.0, .016), (.02, .017), (.027, .0155)], post, ST, 'black', 32); block(f, seatC + V(0, -.004, .0), X, V(0, 1, 0), V(0, 0, 1), (.04, .012, .05), 'plastic', .004, 3)
for a, s in ((66, 1), (-66, -1)): text_on_tube(f, 'FLATLINE', BB + (dt0 - BB) * .2, BB + (dt0 - BB) * .86, DR, a, .034, 'decal', FONT, mirror=s > 0)
lathe(f, [(0, .0001), (0, .0115), (.0012, .0125), (.0022, .0118), (.0024, .0001)], st(.388, HR - .0006), SF, 'anod', 36)
ob_frame = f.build()

# ---------------------------------------------------------------- fork, bars, stem: everything that turns
k = Part('steer')
lathe(k, [(.298, .001), (.298, .019), (.301, .0215), (.318, .0222), (.3225, .0245), (.3265, .0245), (.3268, .0205)], FA, S, 'paint', 48); lathe(k, [(.3266, .0205), (.3266, .0246), (.3275, .0246), (.3275, .0205)], FA, S, 'steel', 48)
for s in (1, -1):
    leg = fillet([st(.312, 0, s * .008), st(.309, 0, s * .036), st(.262, 0, s * .0455), st(.012, 0, s * .0575)], [.014, .06]); tube(k, leg, lambda t: .0158 - .0046 * max(0, t - .15) / .85, 'paint', 26)
    extrude(k, hull2((0, 0), .0155, (0, .034), .0105), [rrect(0, -.002, .0145, .02, .0071, 6)], FA + V(s * .0575, 0, 0), SF, S, .0062, 'paint', .0011, 2)
lathe(k, [(.4372, .0205), (.4372, .0247), (.4385, .0252), (.445, .0238), (.4485, .0195), (.4485, .0147)], FA, S, 'black', 48); lathe(k, [(.4485, .0148), (.4485, .0186), (.4495, .0191), (.4565, .0191), (.4575, .0186), (.4575, .0148)], FA, S, 'anod', 48)
SB, SH = .4577, .034; mid = SB + SH / 2; RE = .031  # stem
lathe(k, [(SB, .0143), (SB, .0178), (SB + .0015, .0193), (SB + SH - .0015, .0193), (SB + SH, .0178), (SB + SH, .0143)], FA, S, 'black', 48); lathe(k, [(SB + SH, .0165), (SB + SH + .004, .0165), (SB + SH + .0055, .0145), (SB + SH + .0055, .006), (SB + SH + .002, .005), (SB + SH + .002, .0005)], FA, S, 'black', 40)
block(k, st(mid, .012), X, S, SF, (.036, SH - .001, .026), 'black', .003, 3); block(k, st(mid, RE - .004), X, S, SF, (.05, SH, .017), 'black', .003, 3); block(k, st(mid, RE + .0095), X, S, SF, (.05, SH, .0085), 'black', .0032, 3)
for sx in (1, -1):
    for su in (1, -1): bolt(k, st(mid + su * .0122, RE + .0136, sx * .0175), SF, .0037, .0032)
    lathe(k, [(0, .0112), (.0006, .0142), (.004, .0142), (.004, .0112)], st(mid, RE, sx * .0242), V(sx, 0, 0), 'black', 32)
for su in (1, -1): block(k, st(mid + su * .008, -.0215), X, S, SF, (.022, .011, .008), 'black', .002, 2); bolt(k, st(mid + su * .008, -.0215, .0108), X, .003, .0026)
C = st(mid, RE); BR = .01115; tilt = math.radians(-1.5); UP = S * math.cos(tilt) + SF * math.sin(tilt); BK = np.cross(X, UP); BK = BK if BK[2] < 0 else -BK; bar = lambda x, up, back=0: C + V(x, 0, 0) + UP * up + BK * back; rise = .222; hw = .343
pts = [bar(-hw, rise + .0045, .036), bar(-.168, rise, .004), bar(-.052, 0), bar(.052, 0), bar(.168, rise, .004), bar(hw, rise + .0045, .036)]
barp = fillet(pts, [.05, .04, .04, .05]); tube(k, barp, BR, 'chrome', 26); cx = lambda u: .052 + (.168 - .052) * u / rise
cb0, cb1 = bar(-cx(.152), .152, .003), bar(cx(.152), .152, .003); tube(k, line(cb0, cb1), .0095, 'chrome', 22, caps=False)
for s, p in ((1, cb1), (-1, cb0)):
    dirv = unit(bar(s * .168, rise, .004) - bar(s * .052, 0)); weld(k, p - V(s * .05, 0, 0), V(s, 0, 0), .0095, p, dirv, BR, 'chrome', .0017)
for s in (1, -1):  # ribbed grips with a plug
    e0, e1 = np.array(bar(s * hw, rise + .0045, .036)), np.array(bar(s * .168, rise, .004)); d = unit(e1 - e0); prof = [(-.0015, .0125), (-.0015, .0165), (.003, .0172), (.006, .0166)]
    for i in range(46): z = .008 + i * .003; prof += [(z, .0148), (z + .0004, .0163), (z + .0016, .0163), (z + .002, .0148)]
    prof += [(.1475, .0150), (.149, .0172), (.153, .0172), (.1545, .0155), (.1545, .0112)]; lathe(k, prof, e0, d, 'grip', 36); lathe(k, [(-.0045, .0002), (-.0045, .0105), (-.0035, .0135), (-.001, .014), (-.001, .011)], e0, d, 'anod', 32)
    if s == 1: GRIP = dict(p=(e0 + d * .072).tolist(), d=(-d).tolist())
ob_steer = k.build()

# ---------------------------------------------------------------- wheels
def wheel(name, rear):
    w = Part(name); rimR = .2045
    # tyre: tread and sidewalls in one ring, the picture runs six times round
    a = np.linspace(-108, 108, 31); prof = []
    for t in a:
        t = math.radians(t); prof.append((math.sin(t) * .0222 * (1 - .10 * (abs(math.sin(t)) > .96)), .2236 + math.cos(t) * (R - .2236)))
    prof = [(-.0125, .2035)] + prof + [(.0125, .2035)]; n = 144; L = np.concatenate([[0], np.cumsum([math.dist(p, q) for p, q in zip(prof, prof[1:])])]); L /= L[-1]
    rows = [ring(V(p[0], 0, 0), V(0, 1, 0), V(0, 0, 1), p[1], p[1], n) for p in prof]
    for i in range(len(prof) - 1): w.grid([rows[i], rows[i + 1]], 'tyre', lambda r, j, i=i: (j / n * 6, L[i + r]))
    lathe(w, [(-.0166, .2085), (-.0172, .2075), (-.0172, .2005), (-.016, .1985), (-.0145, .193), (-.0055, .1868), (.0055, .1868), (.0145, .193), (.016, .1985), (.0172, .2005), (.0172, .2075), (.0166, .2085), (.0152, .208), (.0148, .2035), (-.0148, .2035), (-.0152, .208)], (0, 0, 0), X, 'black', 144, closed=True)
    # hub
    fx = (.0275, -.0275) if not rear else (.029, -.0215); fr = (.0285, .0285) if not rear else (.033, .033); body = .0165 if not rear else .0262
    m = 'alu'; lathe(w, [(-.05, .0085), (-.05, .0135), (-.046, .0145), (-.0445, body * .95), (fx[1] - .0042, body), (fx[1] - .002, fr[1] - .002), (fx[1] - .0012, fr[1]), (fx[1] + .0012, fr[1]), (fx[1] + .002, fr[1] - .002), (fx[1] + .0045, body), (fx[0] - .0045, body), (fx[0] - .002, fr[0] - .002), (fx[0] - .0012, fr[0]), (fx[0] + .0012, fr[0]), (fx[0] + .002, fr[0] - .002), (fx[0] + .0042, body), (.0445, body * .95), (.046, .0145), (.05, .0135), (.05, .0085)], (0, 0, 0), X, m, 48)
    for i in range(36):  # 36 spokes, three-cross
        s = 0 if i % 2 == 0 else 1; lead = 1 if (i // 2) % 2 == 0 else -1; th = TAU * i / 36; hb = th + lead * TAU * 3.05 / 18 + (0 if lead > 0 else 0); hr = fr[s] - .0042; elbow = (.0016 if (i // 2) % 2 == 0 else -.0016)
        p0 = V(fx[s] + elbow, math.cos(hb) * hr, math.sin(hb) * hr); p1 = V((.003 if s == 0 else -.003), math.cos(th) * .1885, math.sin(th) * .1885); tube(w, [p0, p0 + (p1 - p0) * .5, p1], .00105, 'steel', 6, caps=False); d = unit(p1 - p0); tube(w, [p1 - d * .012, p1 - d * .001], .0021, 'anod', 8)
        lathe(w, [(0, .0001), (0, .0018), (.001, .0014), (.0014, .0001)], V(fx[s] + math.copysign(.0012, elbow) , p0[1], p0[2]), V(math.copysign(1, elbow), 0, 0), 'steel', 8)
    v = V(0, math.cos(TAU * .5 / 36), math.sin(TAU * .5 / 36)); lathe(w, [(0, .0032), (.022, .0032), (.0225, .0036), (.031, .0036), (.032, .002), (.032, .0001)], v * .188, -v, 'black', 14)
    if rear:  # nine teeth
        r9 = .0127 / (2 * math.sin(math.pi / 9)); out = []
        for i in range(9 * 12): t = (i % 12) / 12; e = .5 + .5 * math.cos(TAU * t); q = r9 - .0042 + .0086 * e ** 1.6; out.append((q * math.cos(TAU * i / 108), q * math.sin(TAU * i / 108)))
        extrude(w, out, [circle(0, 0, .0095, 24)], V(-.0425, 0, 0), (0, 1, 0), (0, 0, 1), .003, 'chain', .0005)
    return w.build()
ob_wr, ob_wf = wheel('wheelR', True), wheel('wheelF', False)

# ---------------------------------------------------------------- pegs, nuts, axles: four pieces, so that they can shine one by one
def peg(name, c, s):
    p = Part(name); prof = [(.0635, .0075), (.0635, .0185), (.0645, .0196), (.069, .0196)]
    for i in range(24): z = .071 + i * .0042; prof += [(z, .0196), (z + .0004, .0187), (z + .0013, .0187), (z + .0017, .0196)]
    prof += [(.1735, .0196), (.1755, .0188), (.176, .0172), (.176, .0158), (.112, .0155), (.112, .009)]; lathe(p, prof, c, V(s, 0, 0), 'peg', 44); lathe(p, [(.112, .0122), (.121, .0122), (.122, .0108), (.122, .007), (.128, .0068), (.128, .0002)], c, V(s, 0, 0), 'steel', 6, flat=True)
    lathe(p, [(.0, .0068), (.0635, .0068)], c, V(s, 0, 0), 'steel', 16); lathe(p, [(.0545, .007), (.0545, .0125), (.0555, .013), (.0562, .0125)], c, V(s, 0, 0), 'steel', 24); return p.build()
pegs = [peg('peg' + n, c, s) for n, c, s in (('FL', FA, 1), ('FR', FA, -1), ('RL', RA, 1), ('RR', RA, -1))]

# ---------------------------------------------------------------- cranks and pedals (left crank ahead)
c = Part('crank'); CL = .160; lathe(c, [(-.074, .0002), (-.074, .0105), (.074, .0105), (.074, .0002)], BB, X, 'steel', 28)
for s in (1, -1):
    z = V(0, 0, s); a0 = BB + V(s * .0605, 0, 0); a1 = BB + z * CL + V(s * .0745, 0, 0); tube(c, line(a0 + unit(a1 - a0) * .012, a1 - unit(a1 - a0) * .012), lambda t: .0122 - .0014 * t, 'black', 26, caps=False); d = unit(a1 - a0)
    lathe(c, [(-.013, .011), (-.013, .0172), (-.0118, .0184), (.0118, .0184), (.013, .0172), (.013, .011)], a0, X, 'black', 40); lathe(c, [(-.0085, .005), (-.0085, .0125), (-.0075, .0136), (.0075, .0136), (.0085, .0125), (.0085, .005)], a1, X, 'black', 32); weld(c, a0 + d * .05, -d, .0122, a0, X, .0184, 'black', .0016); weld(c, a1 - d * .05, d, .0108, a1, X, .0136, 'black', .0014); bolt(c, a0 + V(s * .0128, 0, 0), V(s, 0, 0), .0095, .004, 'anod', 30)
r25 = .0127 / (2 * math.sin(math.pi / 25)); out = []
for i in range(25 * 10): t = (i % 10) / 10; e = .5 + .5 * math.cos(TAU * t); q = r25 - .0036 + .0068 * e ** 1.3; out.append((q * math.cos(TAU * i / 250), q * math.sin(TAU * i / 250)))
holes = [circle(0, 0, .0118, 32)]
for i in range(5):
    m = TAU * i / 5; arc = [(.0385 * math.cos(m + u), .0385 * math.sin(m + u)) for u in np.linspace(-.47, .47, 12)] + [(.0225 * math.cos(m + u), .0225 * math.sin(m + u)) for u in np.linspace(.3, -.3, 8)]; holes.append(arc)
extrude(c, out, holes, BB + V(-.0425, 0, 0), (0, 1, 0), (0, 0, 1), .0046, 'black', .0008, 2); lathe(c, [(-.004, .0115), (-.004, .0165), (.004, .0165), (.004, .0115)], BB + V(-.0425, 0, 0), X, 'anod', 32); bolt(c, BB + V(-.049, 0, -.03) , X_, .004, .003)
ob_crank = c.build()
def pedal(name, s):
    p = Part(name); W, D = .098, .096; o = V(s * (.0085 + W / 2 + .006), 0, 0); hw, hd = W / 2, D / 2
    out = [(-hw, -hd + .02), (-hw + .012, -hd), (hw - .02, -hd), (hw, -hd + .024), (hw, hd - .024), (hw - .02, hd), (-hw + .012, hd), (-hw, hd - .02)]; holes = [rrect(sx * .0225, sy * .0275, .032, .025, .005, 4) for sx in (1, -1) for sy in (1, -1)]
    extrude(p, [(s * a, b) for a, b in out][::s], [[(s * a, b) for a, b in h][::s] for h in holes], o, X, V(0, 0, 1), .0145, 'plastic', .0024, 3); lathe(p, [(-hw + .002, .006), (-hw + .002, .0105), (hw - .001, .0098), (hw - .001, .0002)], o, V(s, 0, 0), 'plastic', 24); lathe(p, [(-.0005, .0068), (.017, .0068)], (0, 0, 0), V(s, 0, 0), 'steel', 16)
    for x in (-.036, -.012, .012, .036):
        for y in (-.041, .041):
            for t in (1, -1): lathe(p, [(0, .0021), (.0032, .0019), (.0036, .0012), (.0036, .0001)], o + V(x * .98, t * .0072, y), V(0, t, 0), 'plastic', 8)
    return p.build()
ob_pl, ob_pr = pedal('pedalL', 1), pedal('pedalR', -1)

# ---------------------------------------------------------------- one chain link (outer and inner pair, 25.4 mm), laid along the chain line by the game
l = Part('link'); P = .0127
for x in (.0036, -.0036): extrude(l, hull2((-P / 2, 0), .0044, (P / 2, 0), .0044, 6), [], V(x, 0, 0), (0, 0, 1), (0, 1, 0), .0011, 'chain', .0003, 1)
for x in (.0024, -.0024): extrude(l, hull2((P / 2, 0), .0043, (3 * P / 2, 0), .0043, 6), [], V(x, 0, 0), (0, 0, 1), (0, 1, 0), .0011, 'chain', .0003, 1)
for z in (-P / 2, P / 2): lathe(l, [(-.0052, .0001), (-.0052, .0016), (.0052, .0016), (.0052, .0001)], V(0, 0, z), X, 'steel', 8); lathe(l, [(-.002, .0038), (.002, .0038)], V(0, 0, z), X, 'chain', 10)
ob_link = l.build()

# ---------------------------------------------------------------- how much sky every point sees, baked into vertex colours
from mathutils import Vector; from mathutils.bvhtree import BVHTree
def bake_ao(obs, place, rays=48, reach=.16):
    vs, fs, n = [], [], 0; rng = np.random.default_rng(3); dirs = rng.normal(size=(rays, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    for o in obs: off = place.get(o.name, Vector((0, 0, 0))); vs += [v.co + off for v in o.data.vertices]; fs += [[i + n for i in p.vertices] for p in o.data.polygons]; n = len(vs)
    tree = BVHTree.FromPolygons(vs, fs)
    for o in obs:
        off = place.get(o.name, Vector((0, 0, 0))); me = o.data; at = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); val = np.ones(len(me.vertices))
        for v in me.vertices:
            p = v.co + off + v.normal * .0007; hit = tot = 0
            for d in dirs:
                w = v.normal.x * d[0] + v.normal.y * d[1] + v.normal.z * d[2]; e = d if w > 0 else -d; w = abs(w); tot += w; q = tree.ray_cast(p, Vector(e), reach)
                if q[0] is not None: hit += w * (1 - q[3] / reach) ** .5
            val[v.index] = 1 - hit / tot
        for i, x in enumerate(val): at.data[i].color = (x, x, x, 1)
B = lambda p: Vector((p[0], -p[2], p[1])); BBp = {'wheelR': B(RA), 'wheelF': B(FA)}
if '--fast' not in sys.argv: bake_ao([ob_frame, ob_steer, ob_wr, ob_wf, *pegs, ob_crank, ob_link], BBp, 32)

# ---------------------------------------------------------------- pivots: every moving piece gets its origin where it turns
def origin(ob, p):
    d = B(p)
    for v in ob.data.vertices: v.co -= d
    ob.location = d
origin(ob_crank, BB); origin(ob_steer, FA)
for p, c in zip(pegs, (FA, FA, RA, RA)): origin(p, c)
ob_wr.location = B(RA); ob_wf.location = B(FA); ob_pl.location = B(BB + V(.0745, 0, CL)); ob_pr.location = B(BB + V(-.0745, 0, -CL)); ob_link.location = B(V(0, -.2, 0))
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}; print('TRIANGLES', tri, sum(tri.values()))
os.makedirs(os.path.join(ROOT, 'public/assets/models'), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'public/assets/models/bike.glb'), export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_animations=False)
json.dump(dict(R=R, WB=WB, BB=BB.tolist(), S=S.tolist(), crank=CL, q=.0745, chainX=-.0425, r25=r25, r9=.0127 / (2 * math.sin(math.pi / 9)), grip=GRIP, seat=(seatC + V(0, .018, -.03)).tolist(), seatRear=(seatC + V(0, .008, Z0)).tolist(), bars=C.tolist(), peg=[.0635, .176, .0196], stem=st(SB + SH).tolist()), open(os.path.join(ROOT, 'src/data/bike.json'), 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, '.cache/bike.blend'))
