import BIKE from '../data/bike.json' with { type: 'json' };
import RIG from '../data/rider.json' with { type: 'json' };

/**
 * How much room bike and rider take up, so that neither goes into the other. Tubes, bars, saddle, arms, legs and trunk are rounded cones with the
 * radius they have in the models; wheels are solid discs with a round tyre. Shared by the body (sim/pose.js), the clothes (sim/cloth.js) and the tests.
 */
const { min, max, abs, hypot, sqrt } = Math, { R, WB, BB, S, grip: G } = BIKE, J = RIG.joints, clamp = (x, a, b) => min(b, max(a, x));
const SF = [0, -S[2], S[1]], st = (u, f = 0, x = 0) => [x, S[1] * u + SF[1] * f, S[2] * u + SF[2] * f], up = (k) => [0, BB[1] + (BIKE.seat[1] - 0.018 - BB[1]) * k, BB[2] + (BIKE.seat[2] + 0.03 - BB[2]) * k]; // along the steering axis, from the front axle; along the seat tube, from the bottom bracket
const world = (p) => [p[0], p[1] + R, p[2] + WB], mid = st(0.4747, 0.031), tilt = -0.02618, U = [0, S[1] * Math.cos(tilt) + SF[1] * Math.sin(tilt), S[2] * Math.cos(tilt) + SF[2] * Math.sin(tilt)], K = [0, U[2], -U[1]], bar = (x, h, b = 0) => [x, mid[1] + U[1] * h + K[1] * b, mid[2] + U[2] * h + K[2] * b], rise = 0.222;
const both = (f) => [1, -1].flatMap((s) => f(s, s > 0 ? 'L' : 'R')), seat = (x, z) => [x, BIKE.seat[1] - 0.016, BIKE.seat[2] + 0.03 + z];

/** Parts of the bike: name, what it moves with, then both ends with their radius, in the space of that part of the pose. */
export const BIKE_PARTS = [
  ['head tube', 'frame', world(st(0.327)), 0.025, world(st(0.437)), 0.025], ['top tube', 'frame', world(st(0.406)), 0.016, up(0.5), 0.016], ['down tube', 'frame', world(st(0.358)), 0.019, BB, 0.019], ['seat tube', 'frame', BB, 0.0165, up(0.93), 0.0135], ['bottom bracket', 'frame', [-0.036, BB[1], BB[2]], 0.0238, [0.036, BB[1], BB[2]], 0.0238], ['saddle M', 'frame', seat(0, -0.095), 0.0165, seat(0, 0.1), 0.0155],
  ['chain top', 'frame', [BIKE.chainX, BB[1] + BIKE.r25, BB[2]], 0.0065, [BIKE.chainX, R + BIKE.r9, 0], 0.0065], ['chain low', 'frame', [BIKE.chainX, BB[1] - BIKE.r25, BB[2]], 0.0065, [BIKE.chainX, R - BIKE.r9, 0], 0.0065], ...[0, 1, 2].map((k) => { const y = 0.046 * Math.sin(k * 1.047), z = 0.046 * Math.cos(k * 1.047); return [`sprocket ${k}`, 'crank', [BIKE.chainX, y, z], 0.009, [BIKE.chainX, -y, -z], 0.009]; }),
  ...both((s, n) => [[`chain stay ${n}`, 'frame', [s * 0.026, BB[1] - 0.006, BB[2] - 0.04], 0.0105, [s * 0.0585, R + 0.004, 0.02], 0.010], [`seat stay ${n}`, 'frame', [s * 0.022, up(0.45)[1], up(0.45)[2] - 0.02], 0.009, [s * 0.0585, R + 0.016, 0.018], 0.0085], [`saddle ${n}`, 'frame', seat(s * 0.044, -0.085), 0.017, seat(s * 0.006, 0.118), 0.0145], [`back peg ${n}`, 'frame', [s * 0.052, R, 0], 0.0165, [s * 0.158, R, 0], 0.0196]]),
  ...both((s, n) => [[`fork ${n}`, 'steer', st(0.300, 0, s * 0.036), 0.0158, st(0.0, 0, s * 0.0575), 0.013], [`front peg ${n}`, 'steer', [s * 0.052, 0, 0], 0.0165, [s * 0.158, 0, 0], 0.0196], [`bar ${n}`, 'steer', bar(s * 0.045, -0.002), 0.0115, bar(s * 0.164, rise - 0.006, 0.004), 0.0115], [`grip ${n}`, 'steer', bar(s * 0.172, rise, 0.005), 0.0125, bar(s * 0.327, rise + 0.004, 0.033), 0.0168]]),
  ['stem', 'steer', st(0.310), 0.0245, st(0.478), 0.0215], ['bar clamp', 'steer', bar(-0.04, 0), 0.021, bar(0.04, 0), 0.021], ['fork crown', 'steer', st(0.307, 0, -0.032), 0.0165, st(0.307, 0, 0.032), 0.0165], ['cross bar', 'steer', bar(-0.13, 0.152, 0.003), 0.0095, bar(0.13, 0.152, 0.003), 0.0095],
  ...both((s, n) => [[`crank ${n}`, 'crank', [s * 0.060, 0, 0], 0.0175, [s * 0.0745, 0, s * BIKE.crank], 0.0135], ...[1, -1].map((k) => [`pedal ${n}${k > 0 ? '' : ' back'}`, `pedal${n}`, [s * 0.022, 0, k * 0.032], 0.0125, [s * 0.096, 0, k * 0.027], 0.0125])]),
  ['front wheel', 'wheelF'], ['back wheel', 'wheelR'],
];
/** Distance from a wheel for a point `h` beside its middle plane and `r` from the axle: tyre, or spokes between hub and rim. */
const TYRE = R - 0.0222, wheel = (h, r) => { const t = hypot(r - TYRE, h) - 0.0222, half = r < 0.19 ? 0.03 - 0.0225 * (r / 0.19) : 0.0165; return r < 0.21 ? min(t, abs(h) - half) : t; };

const mir = (v) => [-v[0], v[1], v[2]], right = (n) => n.replace(/L$/, 'R');
/** Parts of the body, with the cloth that follows it at hips, chest and shoulders (loose cloth is pushed aside by sim/cloth.js): name, then for both ends the bone, the place in the rest position and the radius. */
export const BODY_PARTS = (() => {
  const P = { pelL: ['hips', [0.0976, 0.716, 0.034], 0.101, 'hips', [0.0547, 0.851, 0.016], 0.109], belL: ['belly', [0.050, 0.93, 0.014], 0.096, 'chest', [0.050, 1.08, 0.024], 0.100], ribL: ['chest', [0.0532, 1.1465, 0.043], 0.123, 'chest', [0.0648, 1.263, 0.022], 0.099], shoulderL: ['chest', [0.0484, 1.263, 0.0215], 0.105, 'clavL', [0.125, 1.2626, 0.021], 0.086], thighL: ['thighL', J.thighL, 0.082, 'shinL', J.shinL, 0.058], shinL: ['shinL', J.shinL, 0.060, 'footL', J.footL, 0.046], shoeL: ['footL', [0.170, 0.032, 0.012], 0.051, 'footL', [0.172, 0.018, 0.186], 0.047], ankleL: ['footL', [0.169, 0.104, 0.022], 0.049, 'footL', [0.170, 0.045, 0.012], 0.051], armL: ['armL', J.armL, 0.055, 'foreL', J.foreL, 0.043], foreL: ['foreL', J.foreL, 0.042, 'foreL', J.foreL.map((v, i) => v + (J.handL[i] - v) * 0.8), 0.034], handL: ['handL', J.handL, 0.030, 'handL', J.m2L, 0.024] };
  for (const [k, [a, x, r, b, y, q]] of Object.entries(P)) { const m = (n) => (/(thigh|shin|foot|arm|fore|hand|clav)L$/.test(n) ? right(n) : n); P[right(k)] = [m(a), mir(x), r, m(b), mir(y), q]; }
  P.neck = ['neck', [0, 1.33, 0.0], 0.062, 'neck2', [0, 1.45, 0.02], 0.056]; P.head = ['head', [0, 1.50, 0.045], 0.075, 'head', [0, 1.555, 0.022], 0.092]; P.chin = ['head', [0, 1.455, 0.085], 0.040, 'head', [0, 1.50, 0.095], 0.045]; P.peak = ['head', [0, 1.560, 0.110], 0.040, 'head', [0, 1.542, 0.185], 0.022]; return P;
})();

/** What a hand or foot touches when it holds on there (names of `tricks.js`). */
const HOLDS = { PL: ['pedal L', 'pedal L back', 'crank L'], PR: ['pedal R', 'pedal R back', 'crank R', 'sprocket 0', 'sprocket 1', 'sprocket 2', 'chain top', 'chain low'], TF: ['front wheel'], TR: ['back wheel'], WF: ['front wheel'], WR: ['back wheel'], SE: ['saddle L', 'saddle R', 'saddle M'] }; HOLDS.SN = HOLDS.SR = HOLDS.SE; for (const n of 'LR') Object.assign(HOLDS, { [`F${n}`]: [`front peg ${n}`], [`R${n}`]: [`back peg ${n}`], [`G${n}`]: [`grip ${n}`, `bar ${n}`], [`FK${n}`]: [`fork ${n}`], [`AF${n}`]: [`front peg ${n}`, `fork ${n}`] });
const NB = Object.keys(BODY_PARTS).length, NK = BIKE_PARTS.length, BODY = Object.entries(BODY_PARTS).map(([k, [a, x, ra, b, y, rb]]) => ({ name: k, a, b, x: x.map((v, i) => v - J[a][i]), y: y.map((v, i) => v - J[b][i]), ra, rb, limb: /thigh|shin|arm|fore|shoe|ankle|hand/.test(k) ? k.slice(-1) : '', fist: k.startsWith('hand'), leg: /thigh|shin|shoe|ankle/.test(k), end: /shoe|ankle/.test(k) ? 'foot' : /fore|hand/.test(k) ? 'hand' : '' })), BIKES = BIKE_PARTS.map(([name, on, x, ra, y, rb]) => ({ name, on, x, y, ra, rb, half: x ? hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 2 + max(ra, rb) : R, wheel: !x, loose: /pedal|crank/.test(name) }));
const put = ({ p, q }, v, out, k) => { const [x, y, z] = v, tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); out[k] = p.x + x + q.w * tx + q.y * tz - q.z * ty; out[k + 1] = p.y + y + q.w * ty + q.z * tx - q.x * tz; out[k + 2] = p.z + z + q.w * tz + q.x * ty - q.y * tx; };

/** Where all of it is in one pose, and how close two parts are. */
export class Solid {
  constructor() { this.body = BODY; this.bike = BIKES; this.B = Float64Array.from({ length: NB * 8 }, () => 0); this.K = new Float64Array(NK * 8); BODY.forEach((c, i) => { this.B[i * 8 + 6] = c.ra; this.B[i * 8 + 7] = c.rb; }); BIKES.forEach((c, i) => { if (c.wheel) return; this.K[i * 8 + 6] = c.ra; this.K[i * 8 + 7] = c.rb; }); this.n = [0, 0, 0]; this.at = 0; this.on = 0; }
  set(pose) { this.setBike(pose); this.setBody(pose); return this; }
  setBike(pose) { const { K } = this; for (let i = 0; i < NK; i++) { const c = BIKES[i], e = pose.part[c.on]; if (c.wheel) { const { p, q } = e; K[i * 8] = p.x; K[i * 8 + 1] = p.y; K[i * 8 + 2] = p.z; K[i * 8 + 3] = 1 - 2 * (q.y * q.y + q.z * q.z); K[i * 8 + 4] = 2 * (q.x * q.y + q.w * q.z); K[i * 8 + 5] = 2 * (q.x * q.z - q.w * q.y); } else { put(e, c.x, K, i * 8); put(e, c.y, K, i * 8 + 3); } } }
  setBody(pose) { for (let i = 0; i < NB; i++) this.setPart(pose, i); }
  setPart(pose, i) { const c = BODY[i]; put(pose.bone[c.a], c.x, this.B, i * 8); put(pose.bone[c.b], c.y, this.B, i * 8 + 3); }
  /** Free room in metres between body part `i` and bike part `k`, below 0 when one is in the other. `n` is then the way out for the body, `at` the place along the body part from 0 to 1. */
  gap(i, k) {
    const { B, K, n } = this, a = i * 8, c = k * 8, ux = B[a + 3] - B[a], uy = B[a + 4] - B[a + 1], uz = B[a + 5] - B[a + 2], r0 = B[a + 6], dr = B[a + 7] - r0;
    if (BIKES[k].wheel) { // the nearest point of the body part is searched in steps, then between the two best ones
      const px = B[a] - K[c], py = B[a + 1] - K[c + 1], pz = B[a + 2] - K[c + 2], X = K[c + 3], Y = K[c + 4], Z = K[c + 5], h0 = px * X + py * Y + pz * Z, hu = ux * X + uy * Y + uz * Z, f = (t) => { const h = h0 + hu * t, x = px + ux * t, y = py + uy * t, z = pz + uz * t; return wheel(h, sqrt(max(0, x * x + y * y + z * z - h * h))) - r0 - dr * t; };
      let best = 9, at = 0; for (let j = 0; j <= 8; j++) { const v = f(j / 8); if (v < best) { best = v; at = j / 8; } } for (let w = 1 / 16; w > 0.01; w /= 2) for (const t of [at - w, at + w]) if (t >= 0 && t <= 1) { const v = f(t); if (v < best) { best = v; at = t; } }
      const h = h0 + hu * at, x = px + ux * at - h * X, y = py + uy * at - h * Y, z = pz + uz * at - h * Z, r = sqrt(x * x + y * y + z * z) || 1e-9, e = 1e-4, v = wheel(h, r), gh = (wheel(h + e, r) - v) / e, gr = (wheel(h, r + e) - v) / e, l = hypot(gh, gr) || 1; n[0] = (gh * X + (gr * x) / r) / l; n[1] = (gh * Y + (gr * y) / r) / l; n[2] = (gh * Z + (gr * z) / r) / l; this.at = at; this.on = r; return best;
    }
    const vx = K[c + 3] - K[c], vy = K[c + 4] - K[c + 1], vz = K[c + 5] - K[c + 2], wx = B[a] - K[c], wy = B[a + 1] - K[c + 1], wz = B[a + 2] - K[c + 2], A = ux * ux + uy * uy + uz * uz, D = vx * vx + vy * vy + vz * vz, e = ux * vx + uy * vy + uz * vz, p = ux * wx + uy * wy + uz * wz, q = vx * wx + vy * wy + vz * wz, den = A * D - e * e;
    let s = den > 1e-12 ? clamp((e * q - p * D) / den, 0, 1) : 0, t = (e * s + q) / D; if (t < 0) { t = 0; s = clamp(-p / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((e - p) / A, 0, 1); }
    const x = wx + ux * s - vx * t, y = wy + uy * s - vy * t, z = wz + uz * s - vz * t, d = sqrt(x * x + y * y + z * z); if (d > 1e-9) { n[0] = x / d; n[1] = y / d; n[2] = z / d; } else { n[0] = 0; n[1] = 1; n[2] = 0; } this.at = s; this.on = t; return d - r0 - dr * s - K[c + 6] - (K[c + 7] - K[c + 6]) * t;
  }
  /** Parts that are meant to touch: a hand or foot and what it holds on to, lets go of or reaches for. */
  meets(i, k, want) { const b = BODY[i], w = b.end && want?.[b.end + b.limb]; if (!w) return false; const n = BIKES[k].name; if (w.A && w.B) return b.fist ? !!(HOLDS[w.A.on]?.includes(n) || HOLDS[w.B.on]?.includes(n)) : !!HOLDS[w.w < 0.3 ? w.A.on : w.w > 0.7 ? w.B.on : '']?.includes(n); return (b.end === 'hand' || w.free < 0.6) && !!HOLDS[w.on]?.includes(n); }
  /** All pairs that could touch when nothing moves further than `far`, as [body part, bike part, ...]. */
  pairs(far, want, out = []) { const { B, K } = this; out.length = 0; for (let i = 0; i < NB; i++) { const a = i * 8, x = (B[a] + B[a + 3]) / 2, y = (B[a + 1] + B[a + 4]) / 2, z = (B[a + 2] + B[a + 5]) / 2, r = hypot(B[a + 3] - B[a], B[a + 4] - B[a + 1], B[a + 5] - B[a + 2]) / 2 + max(B[a + 6], B[a + 7]) + far; for (let k = 0; k < NK; k++) { const c = k * 8, w = BIKES[k].wheel, u = w ? K[c] - x : (K[c] + K[c + 3]) / 2 - x, v = w ? K[c + 1] - y : (K[c + 1] + K[c + 4]) / 2 - y, q = w ? K[c + 2] - z : (K[c + 2] + K[c + 5]) / 2 - z, l = r + BIKES[k].half; if (u * u + v * v + q * q < l * l && !this.meets(i, k, want)) out.push(i, k); } } return out; }
  /** Least free room of body part `i` when it lies between two given points; only what is nearer than `far` to the first point is looked at, see `near`. */
  probe(i, a, b, list, want) { const { B } = this, o = i * 8; B[o] = a.x; B[o + 1] = a.y; B[o + 2] = a.z; B[o + 3] = b.x; B[o + 4] = b.y; B[o + 5] = b.z; let m = 9; for (const k of list) if (!this.meets(i, k, want)) m = min(m, this.gap(i, k)); return m; }
  /** Is body part `i` within `far` of a point? */
  probeNear(i, p, far) { const { B } = this, o = i * 8, x = B[o + 3] - B[o], y = B[o + 4] - B[o + 1], z = B[o + 5] - B[o + 2], t = clamp(((p.x - B[o]) * x + (p.y - B[o + 1]) * y + (p.z - B[o + 2]) * z) / (x * x + y * y + z * z), 0, 1); return hypot(p.x - B[o] - x * t, p.y - B[o + 1] - y * t, p.z - B[o + 2] - z * t) < far; }
  /** Bike parts within `far` of a point. */
  near(p, far) { const { K } = this, out = []; for (let k = 0; k < NK; k++) { const c = k * 8; let d; if (BIKES[k].wheel) d = hypot(p.x - K[c], p.y - K[c + 1], p.z - K[c + 2]) - R; else { const vx = K[c + 3] - K[c], vy = K[c + 4] - K[c + 1], vz = K[c + 5] - K[c + 2], wx = p.x - K[c], wy = p.y - K[c + 1], wz = p.z - K[c + 2], t = clamp((wx * vx + wy * vy + wz * vz) / (vx * vx + vy * vy + vz * vz), 0, 1); d = hypot(wx - vx * t, wy - vy * t, wz - vz * t) - max(K[c + 6], K[c + 7]); } if (d < far) out.push(k); } return out; }
}
