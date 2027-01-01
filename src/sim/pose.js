import { Matrix4, Quaternion, Vector3 } from 'three';
import BIKE from '../data/bike.json' with { type: 'json' };
import RIG from '../data/rider.json' with { type: 'json' };
import { STANCES } from '../data/tricks.js';
import { breeze } from './air.js';
import { STROKE } from './rider.js';
import { MOUNT } from './fall.js';

/**
 * From the state of the ride to the place of every part: first the bike (it hangs from the wheel that is on the floor), then hips and chest,
 * then arms and legs that reach for the parts they hold. No drawing here, so the tests can check every position and every move.
 * World space: x left, y up, z forward at heading 0. Bones keep the turn away from their rest position.
 */
const { sin, cos, abs, min, max, PI, exp, sqrt, acos, atan2, hypot } = Math, D2R = PI / 180, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), Q = () => new Quaternion(), clamp = (x, a, b) => min(b, max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1), rot = (axis, a) => Q().setFromAxisAngle(axis, a), bump = (p) => sin(PI * clamp(p, 0, 1));
const { R, WB } = BIKE, S = V(...BIKE.S).normalize(), J = Object.fromEntries(Object.entries(RIG.joints).map(([k, v]) => [k, V(...v)])), off = (a, b) => J[a].clone().sub(J[b]);
export const JOINTS = J, PARENT = RIG.parent;
/** Three directions to a turn: `x` stays exact, `y` as close as it can. */
const m4 = new Matrix4(), bx = V(), by = V(), bz = V(); const basis = (x, y) => { bx.copy(x).normalize(); by.copy(y).addScaledVector(bx, -y.dot(bx)).normalize(); bz.crossVectors(bx, by); return Q().setFromRotationMatrix(m4.makeBasis(bx, by, bz)); };

// ---------------------------------------------------------------- what the rest position says about arms, hands, legs and feet
const SIDES = ['L', 'R'], sx = { L: 1, R: -1 }, ARM = {}, LEG = {}, HAND = {}, FOOT = {};
for (const s of SIDES) {
  const chain = (a, b, c) => { const u = off(b, a), l = off(c, b), n = u.clone().cross(l).normalize(); return { a: u.length(), b: l.length(), ui: basis(u, n).invert(), li: basis(l, n).invert(), ud: u.clone().normalize(), ld: l.clone().normalize() }; };
  ARM[s] = chain(`arm${s}`, `fore${s}`, `hand${s}`); LEG[s] = chain(`thigh${s}`, `shin${s}`, `foot${s}`);
  const dir = off(`m1${s}`, `hand${s}`).normalize(), across = off(`i1${s}`, `p1${s}`); across.addScaledVector(dir, -across.dot(dir)).normalize(); const palm = dir.clone().cross(across).multiplyScalar(sx[s]);
  HAND[s] = { inv: basis(across, dir).invert(), dir, across, palm, bar: dir.clone().multiplyScalar(0.083).addScaledVector(palm, 0.026), flat: dir.clone().multiplyScalar(0.075).addScaledVector(palm, 0.017), curl: across.clone().multiplyScalar(sx[s] * -1) }; // turning about `curl` closes the fingers
  FOOT[s] = { ball: V(J[`foot${s}`].x + sx[s] * 0.002, RIG.sole, 0.082).sub(J[`foot${s}`]), heel: V(J[`foot${s}`].x, RIG.sole, -0.02).sub(J[`foot${s}`]) };
}
const FINGER = { free: { i: [14, 20, 12], m: [18, 24, 14], r: [24, 28, 16], p: [28, 30, 18], t: [6, 10, 8] }, bar: { i: [62, 78, 48], m: [66, 80, 50], r: [68, 80, 50], p: [66, 76, 48], t: [30, 34, 34] }, flat: { i: [18, 26, 16], m: [20, 28, 16], r: [22, 28, 16], p: [22, 26, 16], t: [4, 8, 10] } };

/** The rider who stands beside the bike after a foot went down. */
const BESIDE = { name: 'Beside', sup: 'B', pitch: 0, steer: 6, roll: 1, yaw: 2, hips: [0.34, 0.835, 0.34], torso: [15, -14, -4], look: [16, -12], feet: [{ g: [0.42, 0, 0.44] }, { g: [0.24, 0, 0.14] }], hands: ['GL', 'SE'], turn: 0, v: [0, 1, 2], kick: 'none', diff: 0 };
/** The same position for a rider who turns the other way. */
const SWAP = (a) => (typeof a === 'string' ? a.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L')) : a.g ? { g: [-a.g[0], a.g[1], a.g[2]] } : [-a[0], a[1], a[2]]), KEEP = new Set(['TR', 'TF', 'SR', 'WR', 'WF']), flipAnchor = (a) => (KEEP.has(a) ? a : SWAP(a));
const mirrored = (s) => ({ ...s, steer: -s.steer, yaw: -s.yaw, hips: [-s.hips[0], s.hips[1], s.hips[2]], torso: [s.torso[0], -s.torso[1], -s.torso[2]], look: [s.look[0], -s.look[1]], feet: [flipAnchor(s.feet[1]), flipAnchor(s.feet[0])], hands: [flipAnchor(s.hands[1]), flipAnchor(s.hands[0])], flipped: true });
const ALL = { ...STANCES, beside: BESIDE }, MIRROR = Object.fromEntries(Object.entries(ALL).map(([k, s]) => [k, mirrored(s)]));
export const stanceOf = (id, m = 1) => (m < 0 ? MIRROR : ALL)[id];
const wrapA = (a) => atan2(sin(a), cos(a)), lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), near = (a, b) => a + ((((b - a + 180) % 360) + 360) % 360) - 180, ease = (t) => t * t * (3 - 2 * t);

/** How far hips and back have to give so that a position can be held; worked out once per position. */
const FIX = new Map(); export const forget = () => { FIX.clear(); for (const k in ALL) Object.assign(MIRROR[k], mirrored(ALL[k])); }; let solving = false;
const fixOf = (id, m) => {
  const k = id + m; if (FIX.has(k)) return FIX.get(k); if (solving) return { d: [0, 0, 0], bend: 0 }; solving = true; const s = stanceOf(id, m), r = { mirror: m, id, sup: s.sup === 'F' ? 'F' : 'R', x: 0, z: 0, h: 0, lean: 0, a: 0, b: 0, steer: 0, sway: 0, pitchAdd: 0, tuck: 0, off: [0, 0], crank: 0, roll: { F: 0, R: 0 }, kickT: 9, down: 0, one: s.diff ? 1 : 0, still: true }, p = new Pose(); for (let i = 0; i < 24; i++) p.update(r, 1 / 60); solving = false;
  const f = { d: [p.moved.x, p.moved.y, p.moved.z], bend: p._bend - s.torso[0] }; FIX.set(k, f); return f;
};

export class Pose {
  constructor() {
    this.bone = Object.fromEntries(Object.keys(J).map((k) => [k, { p: J[k].clone(), q: Q() }])); this.part = Object.fromEntries(['frame', 'steer', 'wheelF', 'wheelR', 'crank', 'pedalL', 'pedalR'].map((k) => [k, { p: V(), q: Q() }])); this.miss = {}; this.first = true;
    this.swing = { footL: V(), footR: V(), handL: V(), handR: V() }; this.vel = { footL: V(), footR: V(), handL: V(), handR: V() }; this.step = { L: null, R: null }; this.time = 0; this.tail = null; this.gaze = V(); this.blink = 2; this.last = V();
  }
  /** Which two positions are we between, and how far. */
  _span(r) {
    if (r.down > 0) { const t = r.fall.t, u = r.fall.up; return t < u ? { A: r.downId, B: 'beside', p: smooth(0, 0.62, t), raw: t / 0.62, fall: true, t } : { A: 'beside', B: 'ride', p: smooth(0, 1, (t - u) / MOUNT), raw: (t - u) / MOUNT, fall: true, up: true }; }
    return r.link ? { A: r.link.from, B: r.link.to, L: r.link, p: ease(r.part), raw: r.part } : { A: r.id, B: r.id, p: 0, raw: 0 };
  }
  update(r, dt = 1 / 60) {
    this.time += dt; this.dt = dt; this._spring(r, dt); if (r.fall && !r.fall.soft && r.fall.t < r.fall.up) return this._fall(r, dt); const M = r.fall ? r.fall.side : r.mirror ?? 1, { A: ia, B: ib, L, p, raw, fall, up, t: fallT } = this._span(r), A = stanceOf(ia, M), B = stanceOf(ib, M), F = r.sup === 'F', front = (s) => (s.sup === 'F' ? 1 : 0);
    // ---- bike
    const spin = (L?.spin ?? 0) * 360 * M, whole = (L?.frame ?? 0) * 360 * M; let pitch, steer; const steerB = near(A.steer, B.steer) + spin + whole, change = A.sup !== 'B' && B.sup !== 'B' && A.sup !== B.sup;
    if (change) { const h1 = clamp(raw * 2, 0, 1), h2 = clamp(raw * 2 - 1, 0, 1), k1 = 1 - h1 ** 1.7, k2 = 1 - (1 - h2) ** 1.9; pitch = raw < 0.5 ? A.pitch * k1 : B.pitch * k2; const mid = near(0, A.steer), end = near(0, B.steer); steer = raw < 0.5 ? mid * (1 - ease(h1)) : end * ease(h2); } else { pitch = lerp(A.pitch, B.pitch, L?.tip ? smooth(...L.tip, raw) : p); steer = lerp(A.steer, steerB, L?.round ? smooth(...L.round, raw) : L?.free && !whole ? smooth(0.14, 0.84, raw) : p); if (whole) pitch += 9 * bump(raw); }
    if (L?.decade) steer += L.body * 360 * M * smooth(0.12, 0.9, raw); // the bars turn with the rider, so the hands stay on
    if (fall && !up) { const T = 0.3 + abs(A.pitch) / 360, k = min(1, fallT / T); pitch = A.pitch * (1 - k * k) + 2.5 * bump((fallT - T) / 0.16); } // the wheel drops like a stone and bounces once
    if (L?.free === 'hands' && A.sup === 'B') pitch += 9 * bump((raw - 0.06) / 0.86); // the front wheel is up while the bars go round
    if (L?.hop && !whole) pitch += 3 * bump(raw); if (L?.low) pitch = lerp(pitch, L.low, smooth(0, 0.28, raw) * (1 - smooth(0.74, 1, raw))); // the frame goes round level, or the wheel would hit the floor
    const mid = L ? sin(PI * raw) ** 2 : 0; if (L?.side && !change) steer += L.side * M * mid;
    const one = r.one ?? (A.diff ? 1 : 0), J = this._save(dt, solving || r.calm || L || fall || one < 0.5, r), a = r.a * (fall ? 1 - p : 1) + J.z * 0.4 * (A.save ?? 1), b = r.b * (fall ? 1 - p : 1) + J.x * 0.5 * (A.save ?? 1), pumpTo = (r.stanceKick ?? A.kick) === 'pump' && one > 0.5 && !r.rev ? bump(r.kickT / 0.5) : 0, pump = (this.pumped = (this.pumped ?? 0) + clamp(pumpTo - (this.pumped ?? 0), -9 * dt, 9 * dt)), tilt0 = r.lean * (1 - (L?.low ? 0.8 * bump(raw) : 0)) - (b - J.x * 0.3 * (A.save ?? 1)) * 0.24 + (r.pedal ?? 0) * sin(r.crank) * 0.045, turnBike = (L?.whip ?? 0) * 2 * PI * M * smooth(0.16, 0.84, raw) + (L?.swing ?? 0) * D2R * M * mid, dirF = F ? 1 : -1;
    // nobody stands still on one wheel: hips and shoulders lead, the bike answers a moment later
    const T0 = this.time, nz = (f, k) => (sin(T0 * f + k) + 0.7 * sin(T0 * f * 1.73 + k * 2.1) + 0.5 * sin(T0 * f * 2.9 + k * 3.7)) / 1.6, live = solving || r.calm ? 0 : one * (1 - 0.7 * mid) * (fall ? 1 - p : 1) * (0.8 + 0.7 * min(1, abs(a) + abs(b))); this.live = live; this.turnBike = turnBike;
    const tilt = tilt0 + live * 0.022 * nz(3.7, 3); pitch += dirF * live * 2.4 * nz(4.6, 1); steer += live * 3 * nz(7.1, 2) + J.x * 5 * (A.save ?? 1);
    pitch += dirF * (a * 13) * one + (one > 0.5 ? r.pitchAdd * dirF * -1 + pump * -3.5 * dirF : 0); if (A.sup === 'B' && B.sup === 'B' && !whole) pitch = max(0, pitch);
    steer += (r.steer * 180) / PI + r.sway * one; this.steerNow = steer;
    const G = this.G ?? (this.G = V()); G.set(r.x, 0, r.z); const qh = rot(Y, r.h + turnBike), qg = qh.clone().multiply(rot(Z, -tilt - (L?.lay ?? 0) * D2R * M * mid)), qw = rot(Y, r.h).multiply(rot(Z, -tilt)), axle = V(0, R, 0).applyQuaternion(qg).add(G), P = this.part; axle.y += whole ? 0 : (L?.hop ?? 0) * 0.32 * bump((raw - 0.1) / 0.75) * (L?.whip ? 0 : 0.35);
    const qS = Q(), qF = Q(), oF = V(), oS = V();
    if (F) { qS.copy(qg).multiply(rot(X, pitch * D2R)); qF.copy(qS).multiply(rot(S, -steer * D2R)); oS.copy(axle); oF.copy(axle).sub(V(0, R, WB).applyQuaternion(qF)); } else { qF.copy(qg).multiply(rot(X, -pitch * D2R)); qS.copy(qF).multiply(rot(S, steer * D2R)); oF.copy(axle).sub(V(0, R, 0).applyQuaternion(qF)); oS.copy(oF).add(V(0, R, WB).applyQuaternion(qF)); }
    P.frame.p.copy(oF); P.frame.q.copy(qF); P.steer.p.copy(oS); P.steer.q.copy(qS); P.wheelF.p.copy(oS); P.wheelF.q.copy(qS).multiply(rot(X, r.roll.F)); P.wheelR.p.copy(oF).add(V(0, R, 0).applyQuaternion(qF)); P.wheelR.q.copy(qF).multiply(rot(X, r.roll.R));
    P.crank.p.copy(oF).add(V(...BIKE.BB).applyQuaternion(qF)); P.crank.q.copy(qF).multiply(rot(X, r.crank)); for (const s of SIDES) { const e = P[`pedal${s}`]; e.p.copy(P.crank.p).add(V(sx[s] * BIKE.q, 0, sx[s] * BIKE.crank).applyQuaternion(P.crank.q)); e.q.copy(qF); }

    // ---- hips and chest
    const base = (s, first) => (front(s, first) - (F ? 1 : 0)) * WB, hA = A.hips, hB = B.hips, yB = L ? near(A.yaw, B.yaw) + L.body * 360 * M : near(A.yaw, B.yaw), yaw = lerp(A.yaw, yB, L?.body ? smooth(0.12, 0.9, raw) : p), air = (h) => { const u = 0.5 + ((raw - 0.5) * L.time) / sqrt((8 * h) / 9.8); return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0; }, load = L ? (L.hop ? 0.1 : change ? 0.09 : 0.055) * bump(raw / 0.26) : 0; // a jump lasts as long as gravity says; the knees load before it
    this._pass = L?.grip ? (lx, lz) => { let d = steer - atan2(lx, -lz) / D2R; d = (((d + 180) % 360) + 360) % 360 - 180; d *= Math.sign(L.spin * M); return smooth(-105, -55, d) * (1 - smooth(40, 85, d)) * smooth(0.02, 0.14, raw) * (1 - smooth(0.88, 0.99, raw)); } : null; // how much a foot has to be out of the way of the frame
    const stands = (i) => A.feet[i]?.[0] === 'F' && this._pass ? this._pass(A.feet[i][1] === 'L' ? 0.12 : -0.12, 0) : 0, hop = (L?.hop ? (L.grip ? L.hop * max(stands(0), stands(1)) * (stands(0) && stands(1) ? 0.5 : 1) : air(L.hop)) : 0) + (L?.up ?? 0) * mid - load + this.dip.y;
    const fA = fixOf(ia, M), fB = ia === ib ? fA : fixOf(ib, M), hips = V(lerp(hA[0] + fA.d[0], hB[0] + fB.d[0], p), lerp(hA[1] + fA.d[1], hB[1] + fB.d[1], p), lerp(hA[2] + fA.d[2] + base(A, true), hB[2] + fB.d[2] + base(B, false), p)), tq = mix3(A.torso, B.torso, p), lk = mix3(A.look, B.look, p); if (L?.decade) { // once around the steering axis, close enough for both hands to stay on
      const m = V(0, BIKE.grip.p[1] - R, BIKE.grip.p[2] - WB), c = m.clone().applyQuaternion(rot(S, 180 * D2R)).add(m).multiplyScalar(0.5).applyQuaternion(qS).add(oS).sub(G).applyQuaternion(qw.clone().invert()), d = hips.clone().sub(c).setY(0).applyQuaternion(rot(Y, (yaw - A.yaw) * D2R)), k = smooth(0.06, 0.32, raw) * (1 - smooth(0.68, 0.94, raw)), l = d.length(); d.multiplyScalar(lerp(l, L.near ?? 0.45, k) / l); hips.x = c.x + d.x; hips.z = c.z + d.z; }
    if (L?.vault) hips.y += (L.rise ?? 0.17) * bump((raw - 0.12) / 0.76);
    const idle = sin(this.time * 1.7) * 0.004, tuck = r.tuck * one, pedal = r.pedal ?? 0; hips.y += hop - pump * 0.055 - tuck * 0.05 + idle + (L && !L.hop && !L.free ? -0.085 * bump((raw - 0.04) / 0.92) : 0) + (pedal && !fall ? abs(sin(r.crank)) * 0.02 : 0); hips.x += b * -0.05 * one + (pedal ? sin(r.crank) * 0.022 : 0); hips.z += a * 0.075 * one + (L?.back ?? 0) * -mid; if (L?.sit) hips.z -= L.sit * (load + max(0, -this.dip.y) + max(0, A.pitch - pitch) * D2R * 0.75); hips.z += this.surge.z + this.haul * 0.024; hips.y += pedal * 0.075 - abs(this.haul) * 0.008; hips.x += (L?.out ?? 0) * M * mid + live * 0.014 * nz(3.7, 3.45); hips.y += live * 0.016 * nz(5.2, 4); hips.z += dirF * live * 0.016 * nz(4.6, 1.55); if (fall && !up) hips.y -= 0.09 * bump(raw); // `sit`: the hips go back when the knees bend or the bars come closer
    // before a move the body goes the other way for a moment, then leads
    const toR = L && B.sup === 'R' && A.sup !== 'R', toF = L && B.sup === 'F' && A.sup !== 'F', lead = toR ? 13 * bump(raw / 0.28) - 17 * bump((raw - 0.2) / 0.5) : toF ? -7 * bump(raw / 0.26) + 8 * bump((raw - 0.18) / 0.5) : L ? 5 * bump(raw / 0.3) + (whole ? 12 * mid : 0) : 0, way = L ? (L.whip || L.body ? Math.sign(L.whip || L.body) * M : abs(steerB - A.steer) > 50 ? -Math.sign(steerB - A.steer) : 0) : 0, twist = way * ((L?.free ? -14 : -9) * bump(raw / 0.32) + (L?.free ? 16 : 10) * bump((raw - 0.24) / 0.62));
    const bend = tq[0] + lerp(fA.bend, fB.bend, p) - a * 9 * one + pump * 9 - tuck * 8 + pedal * 7 + sin(this.time * 1.7 + 0.6) * (0.5 + 0.9 * one) - live * 2.2 * nz(4.6, 1.55) - this.dip.y * 110 + this.surge.z * 130 + this.haul * 2.6 * cos(yaw * D2R) + lead + (L?.over ?? 0) * mid, lt = tq[1] + (r.sway * 0.6 + (sin(this.time * 0.9) * 1.8 + sin(this.time * 2.3) * 0.7) * (1 - 0.8 * mid)) * one + twist, ll = tq[2] + b * 16 * one + live * 2.4 * nz(3.7, 3.45); const qb = qw.clone().multiply(rot(Y, yaw * D2R)); this.qb = qb;
    const T = (k, kt = k) => qb.clone().multiply(rot(Y, lt * kt * D2R)).multiply(rot(Z, -ll * k * D2R)).multiply(rot(X, this._bend * k * D2R)); this._bend = bend; const hp = hips.applyQuaternion(qw).add(G), BO = this.bone;
    // where feet and hands want to be; they move one after the other, so that something always holds on
    const wheel = (h) => h === 'WF' || h === 'WR', on = (St, k, i) => typeof St[k][i] === 'string', late = (k, i) => (on(A, k, i) ? 1 : 0) + (on(B, k, i) ? 0 : 1), stays = (k, i) => A[k][i] === B[k][i] || (!on(A, k, i) && !on(B, k, i));
    const window = (i, k) => { // a free limb goes first and one that will be free goes last
      const o = 1 - i, d = late(k, i) - late(k, o), first = d ? d < 0 : (M < 0 ? 1 - i : i) === 0; if (k === 'hands' && wheel(A.hands[i])) return on(B, k, o) && !on(A, k, o) ? [L?.early ? 0 : 0.24, 0.66] : [0, 0.42]; if (k === 'hands' && wheel(B.hands[i])) return on(A, k, o) && !on(B, k, o) ? [0.4, 0.84] : [0.55, 0.98];
      if (k === 'hands' && wheel(A.hands[o])) return on(A, k, i) ? [0.44, 0.9] : [0.06, 0.56]; if (k === 'hands' && wheel(B.hands[o])) return on(B, k, i) ? [0.08, 0.54] : [0.5, 0.92]; if (stays(k, o)) return k === 'feet' ? [0.12, 0.88] : [0.14, 0.84]; return k === 'feet' ? (first ? [0.05, 0.52] : [0.46, 0.94]) : first ? [0.1, 0.52] : [0.46, 0.9];
    }, turned = L && r.rev ? this._turnback(A, B, r.rev) : null, w = (i, k) => (turned && k === 'foot' ? smooth(...turned[i], raw) : L || fall ? (L?.free && ia === ib ? 0 : smooth(...window(i, k === 'foot' ? 'feet' : 'hands'), raw)) : 0), want = {};
    this.G0 = G; this._ctx = { spun: whole || !L?.spin ? 0 : steer - (r.steer * 180) / PI - r.sway * one - lerp(A.steer, steerB - spin, p), r, qg, qw, qb, qF, qS, oF, oS, axle, F, one, a, b, hp, fall, up, tuck };
    const settle = () => this._trunk(hp, T);
    settle();
    const pushes = (s) => (turned && turned.tyre === (s === 'L' ? 0 : 1) ? smooth(turned.touch - 0.1, turned.touch, raw) * (1 - smooth(r.rev.off, r.rev.off + 0.1, raw)) : 0); this.splay = { L: 0, R: 0 }; if (L?.splay) for (const s of SIDES) this.splay[s] = L.splay * pushes(s);
    const detour = (k, name, s) => { const K = L?.[name + (M < 0 === (s === 'L') ? 'R' : 'L')]; if (!K) return; const from = K[3] ?? 0, stay = k === 'foot' ? pushes(s) : 0, u = bump((raw - from) / ((K[4] ?? 1) - from)) * (1 - stay), h = want[k + s]; if (u > 0) want[k + s] = { ...h, p: h.p.clone().add(V(K[0] * M, K[1], K[2]).multiplyScalar(u).applyQuaternion(qb)), free: max(h.free, min(1, u * hypot(K[0], K[1], K[2]) * 6)) }; }; // a foot or hand that swings clear of something on its way; not while the foot brakes or pushes the tyre
    SIDES.forEach((s, i) => { const wf = w(i, 'foot'), wh = w(i, 'hand'); want[`foot${s}`] = turned?.[i].via ? this._via(A.feet[i], B.feet[i], s, A, B, dt, turned[i], L, raw) : this._blend(this._foot(A.feet[i], s, A, dt), B === A ? null : this._foot(B.feet[i], s, B, dt), wf, s, 'foot', L, raw); if (L?.vault) want[`foot${s}`] = this._vault(want[`foot${s}`], A, B, s, i, L, raw, dt); detour('foot', 'kick', s); if (L?.grip) { const g = cos(A.yaw * D2R) < 0 === (s === 'L') ? 'GR' : 'GL', own = A.hands[i] === g; want[`hand${s}`] = own ? this._hand(g, s, dt, i) : raw < 0.5 ? this._blend(this._hand(A.hands[i], s, dt, i), this._hand(g, s, dt, i), smooth(0, 0.24, raw), s, 'hand', L, raw) : this._blend(this._hand(g, s, dt, i), this._hand(B.hands[i], s, dt, i), smooth(0.74, 1, raw), s, 'hand', L, raw); return; } want[`hand${s}`] = this._blend(this._hand(A.hands[i], s, dt, i), B === A ? null : this._hand(B.hands[i], s, dt, i), wh, s, 'hand', L, raw); // a hand that keeps its place lets go for a moment when the body turns right round
      detour('hand', 'reach', s); const round = L?.loose ? smooth(L.early ? 0 : 0.08, L.early ? 0.13 : 0.22, raw) * (1 - smooth(0.74, 0.92, raw)) : L && !L.body && A !== B && A.hands[i] === B.hands[i] && typeof A.hands[i] === 'string' ? smooth(80, 130, abs(yB - A.yaw)) * smooth(0.12, 0.34, raw) * (1 - smooth(0.66, 0.88, raw)) : 0; if (round > 0) { const h = want[`hand${s}`], f = this._hand([sx[s] * 0.3, -0.24, 0.32], s, dt, i); want[`hand${s}`] = { ...h, p: h.p.clone().lerp(f.p, round), free: max(h.free, round), open: round }; } });
    // lean and shift until everything that holds on can be reached
    const hp0 = hp.clone(), bend0 = this._bend, arms = fall ? 0 : 1; this._reach(want, arms, hp, settle);
    if (solving) this.moved = hp.clone().sub(V(...hA)); else { // what is left to correct comes in softly
      const c = (this.give ??= { d: V(), bend: 0 }), k = this.first ? 1 : 1 - exp(-(L ? 34 : fall ? 16 : lerp(90, 16, bump(min(1, (this.since = L || fall ? 0 : (this.since ?? 1) + dt) / 0.3) * 0.5 + 0.5))) * dt); c.d.lerp(hp.clone().sub(hp0), k); c.bend += (this._bend - bend0 - c.bend) * k; hp.copy(hp0).add(c.d); this._bend = bend0 + c.bend; settle(); if (fall) this._reach(want, 0, hp, settle); }
    this._legs(want); this._arms(want, dt); this._head(lk, dt, raw, L); this._soft(dt); this.first = false; this.want = want; if (!solving) this._keep(r, dt, { lt, ll }); return this;
  }
  /** Hips, belly, chest and what hangs on them. T(k, kt): how far a part of the back follows bend and turn. */
  _trunk(hp, T) { const BO = this.bone; BO.hips.p.copy(hp); BO.hips.q.copy(T(0.52, 0.2)); BO.belly.p.copy(hp).add(off('belly', 'hips').applyQuaternion(BO.hips.q)); BO.belly.q.copy(T(0.76, 0.6)); BO.chest.p.copy(BO.belly.p).add(off('chest', 'belly').applyQuaternion(BO.belly.q)); BO.chest.q.copy(T(1)); for (const s of SIDES) { BO[`thigh${s}`].p.copy(hp).add(off(`thigh${s}`, 'hips').applyQuaternion(BO.hips.q)); BO[`clav${s}`].p.copy(BO.chest.p).add(off(`clav${s}`, 'chest').applyQuaternion(BO.chest.q)); BO[`clav${s}`].q.copy(BO.chest.q); BO[`arm${s}`].p.copy(BO[`clav${s}`].p).add(off(`arm${s}`, `clav${s}`).applyQuaternion(BO[`clav${s}`].q)); } }
  /** Moves the hips and bends the back until hands (as far as they count) and feet get to where they hold on. */
  _reach(want, hands, hp, settle) {
    const BO = this.bone, qb = this.qb, legMax = (s) => (LEG[s].a + LEG[s].b) * 0.992, armMax = (s) => (ARM[s].a + ARM[s].b) * 0.985, d = V(), ank = V(), wri = V(); for (let it = 0; it < 9; it++) {
      if (hands) for (const s of SIDES) { const h = want[`hand${s}`], hold = (1 - h.free) ** 2 * hands; if (hold < 0.02) continue; wri.copy(this._wrist(h, s, BO[`arm${s}`].p)); d.copy(wri).sub(BO[`arm${s}`].p); const e = d.length() - armMax(s); if (e > 0) { d.normalize(); hp.addScaledVector(d, e * 0.42 * hold); const f = d.dot(V(0, 0, 1).applyQuaternion(qb)), dn = -d.y; this._bend = clamp(this._bend + e * hold * 80 * (max(0, f) * 0.6 + max(0, dn) * 0.9 - max(0, -f) * 0.8), -12, 84); settle(); } }
      for (const s of SIDES) { const f = want[`foot${s}`], hold = (1 - f.free) ** 2; if (hold < 0.02) continue; ank.copy(f.p).sub(FOOT[s].ball.clone().applyQuaternion(f.q)); d.copy(ank).sub(BO[`thigh${s}`].p); const l = d.length(), e = l - legMax(s); if (e > 0) hp.addScaledVector(d.normalize(), e * hold); else if (l < 0.36) hp.addScaledVector(d.normalize(), (l - 0.36) * 0.6 * hold); } settle();
    }
  }
  /** What was drawn last. A fall goes on from here, with the speed the bike had while it turned. */
  _keep(r, dt, k) {
    const f = this.part.frame, o = this.shown, w = V(); if (o && dt > 1e-3) { const d = f.q.clone().multiply(o.q.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const a = 2 * acos(min(1, d.w)); if (a > 1e-5) w.set(d.x, d.y, d.z).normalize().multiplyScalar(min(9, a / dt)); }
    const fw = V(0, 0, 1).applyQuaternion(this.qb); this.kept = { qb: this.qb.clone(), bend: this._bend, ...k, foot: { L: this.want.footL, R: this.want.footR }, hand: { L: this.want.handL, R: this.want.handR }, hp: this.bone.hips.p.clone() }; this.shown = r.shown = { p: f.p.clone(), q: f.q.clone(), steer: (this.steerNow ?? 0) * D2R, w, hips: this.bone.hips.p.clone(), face: atan2(fw.x, fw.z), feet: { L: this.want.footL.p.clone(), R: this.want.footR.p.clone() } };
  }
  /** Off the bike: it tumbles by itself, the rider runs out, comes back and picks it up. The plan comes from sim/fall.js. */
  _fall(r, dt) {
    const F = r.fall, t = F.t, b = F.bike(t), g = F.body(t), P = this.part; if (this.fell !== F) { this.fell = F; this.old0 = this.kept; this.give = null; }
    const qF = b.q, oF = b.p, qS = qF.clone().multiply(rot(S, b.steer)), oS = V(0, R, WB).applyQuaternion(qF).add(oF); this.steerNow = b.steer / D2R; P.frame.p.copy(oF); P.frame.q.copy(qF); P.steer.p.copy(oS); P.steer.q.copy(qS); P.wheelF.p.copy(oS); P.wheelF.q.copy(qS).multiply(rot(X, r.roll.F + b.F)); P.wheelR.p.copy(oF).add(V(0, R, 0).applyQuaternion(qF)); P.wheelR.q.copy(qF).multiply(rot(X, r.roll.R + b.R)); P.crank.p.copy(oF).add(V(...BIKE.BB).applyQuaternion(qF)); P.crank.q.copy(qF).multiply(rot(X, r.crank)); for (const s of SIDES) { const e = P[`pedal${s}`]; e.p.copy(P.crank.p).add(V(sx[s] * BIKE.q, 0, sx[s] * BIKE.crank).applyQuaternion(P.crank.q)); e.q.copy(qF); }
    // body: comes out of the position it was in within a quarter of a second
    const O = this.old0, k = O ? 1 - smooth(0, 0.26, t) : 0, sd = F.side, run = 1 - smooth(F.run - 0.25, F.run + 0.15, t), grab = smooth(F.at + 0.08, F.lift + 0.01, t), lifting = smooth(F.lift, F.up, t), beat = this._stride(F, t), toward = F.how === 'side' ? 13 * bump(t / 0.75) : 0, qb = rot(Y, g.face); if (k > 0) qb.slerp(O.qb, k); this.qb = qb; this.G = V(r.x, 0, r.z);
    const lt = lerp(-9 * beat * (0.5 + 0.5 * run) - 14 * sd * lifting, O?.lt ?? 0, k), ll = lerp((sin(t * 9.5) * 5 * run - toward * sd) * (1 - grab) - 4 * sd * lifting, O?.ll ?? 0, k); this._bend = lerp(g.bend, O?.bend ?? g.bend, k); const hp = V(g.x, g.y, g.z), T = (q, kt = q) => qb.clone().multiply(rot(Y, lt * kt * D2R)).multiply(rot(Z, -ll * q * D2R)).multiply(rot(X, this._bend * q * D2R)), settle = () => this._trunk(hp, T);
    this.live = 0.6 * run; this.turnBike = 0; const qg = rot(Y, r.h); this._ctx = { spun: 0, r, qg, qw: rot(Y, g.face), qb, qF, qS, oF, oS, axle: P.wheelR.p.clone(), F: false, one: 0, a: 0, b: 0, hp, fall: true, up: false, tuck: 0 }; settle(); const want = {};
    SIDES.forEach((s, i) => {
      const f = F.foot(s, t), q = rot(Y, f.yaw + sx[s] * 0.16).multiply(rot(X, f.heel * D2R)); if (k > 0) q.slerp(O.foot[s].q, k); want[`foot${s}`] = { p: f.p, q, free: f.stands ? 0 : 0.45 + 0.3 * bump(f.u) }; this.step[s] = { at: f.p.clone().setY(0.002), from: f.p.clone(), t: 1 };
      // arms: out for balance while running, swinging while walking, then one takes the bar and the other the saddle
      const e = sx[s], swing = beat * e, turn = t * 9 + (e > 0 ? 0.6 : 0), wild = run * (1 - smooth(0.45, 1.0, t)), out = F.how === 'back' ? [e * 0.46, -0.02 + 0.24 * sin(turn), 0.20 + 0.24 * cos(turn)] : F.how === 'front' ? [e * 0.38, -0.10 + 0.05 * sin(turn), 0.42] : [e * (e === sd ? 0.42 : 0.52), (e === sd ? -0.20 : 0.10) + 0.13 * sin(turn), 0.24 + 0.15 * cos(turn)], jog = [e * 0.30, -0.30 + 0.07 * abs(swing), 0.20 - 0.17 * swing], walk = [e * 0.22, -0.52, 0.10 - 0.13 * swing], mix = (a, c, u) => a.map((v, j) => lerp(v, c[j], u));
      const air = this._hand(mix(mix(jog, out, max(wild, run * 0.35)), walk, 1 - run), s, dt, i); let h = air; if (k > 0 && O) { const u = smooth(0.02, 0.26, t), from = O.hand[s].p.clone().add(hp).sub(O.hp); h = { ...this._blend({ ...O.hand[s], p: from, A: undefined, B: undefined }, air, u, s, 'hand', null, 0), free: 1 }; }
      const down = e === sd ? 0 : smooth(F.at, F.at + 0.34, t) * (1 - smooth(F.lift + 0.05, F.lift + 0.4, t)); if (down > 0) { const kn = this.bone[`shin${s}`].p.clone().add(V(e * 0.03, 0.075, 0.02).applyQuaternion(qb)); h = { ...h, p: h.p.clone().lerp(kn, down) }; } // rests on the knee meanwhile
      const bar = e === sd, w = bar ? grab : smooth(0.30, 0.86, (t - F.lift) / (F.up - F.lift)); if (w > 0) h = this._blend(h, this._hand(bar ? (sd > 0 ? 'GL' : 'GR') : 'SE', s, dt, i), w, s, 'hand', null, 0); want[`hand${s}`] = h; (this.seen ??= {})[s] = h.p.clone().sub(this.bone[`arm${s}`].p).applyQuaternion(qb.clone().invert());
    });
    const hp0 = hp.clone(), bend0 = this._bend; this._reach(want, 1, hp, settle); { const c = (this.give ??= { d: V(), bend: 0 }), q = 1 - exp(-lerp(13, 60, smooth(F.lift - 0.12, F.lift + 0.12, t)) * dt); c.d.lerp(hp.clone().sub(hp0), q); c.bend += (this._bend - bend0 - c.bend) * q; hp.copy(hp0).add(c.d); this._bend = bend0 + c.bend; settle(); this._reach(want, 0, hp, settle); } this._legs(want); this._arms(want, dt);
    const eye = this.bone.chest.p, to = oF.clone().lerp(oS, 0.5).sub(eye), side = wrapA(atan2(to.x, to.z) - g.face) / D2R, look = smooth(0.35, 0.8, t); this._head([lerp(24, clamp(atan2(eye.y + 0.25 - 0.3, hypot(to.x, to.z)) / D2R - 8, 0, 52), look), lerp(0, clamp(side, -62, 62), look * (abs(side) > 150 ? 0 : 1))], dt); this._soft(dt); this.first = false; this.want = want; this.kept = { qb: qb.clone(), bend: this._bend, lt, ll, foot: { L: want.footL, R: want.footR }, hand: { L: want.handL, R: want.handR }, hp: hp.clone() }; return this;
  }
  /** -1 to 1: which leg is in front, for arms and shoulders that swing against it. */
  _stride(F, t) { const a = F.foot('L', t).p, b = F.foot('R', t).p, g = F.body(t), to = clamp(((a.x - b.x) * sin(g.face) + (a.z - b.z) * cos(g.face)) * 2.4, -1, 1); return (this.beat = (this.beat ?? 0) + (to - (this.beat ?? 0)) * (1 - exp(-16 * this.dt))); }

  /** When each foot moves while the bike changes its direction. The one for the tyre is there before the wheel stands and stays until it has pushed. */
  _turnback(A, B, V) {
    const tyre = (a) => a === 'TF' || a === 'TR', k = V.foot, r = 1 - V.off, own = A.feet.findIndex(tyre), at = own >= 0 ? own : B.feet.findIndex(tyre), i = at >= 0 ? at : [...A.feet, ...B.feet].findIndex((f) => typeof f !== 'string') % 2, o = 1 - i, W = [], touch = V.on + 0.62 * (V.stop - V.on);
    if (k === 'in') { const both = A.sup === 'B' && A.diff === 0 && A.feet[0][0] === 'P'; W[i] = both ? [0.2, touch] : [0.02, min(touch, 0.36)]; W[o] = both ? [0.02, 0.26] : [0.27, 0.64]; } else if (k === 'via') { const down = A.sup === 'B'; W[i] = Object.assign([down ? 0.2 : 0.02, touch], { via: V.wheel, off: V.off, end: down ? V.off + 0.9 * r : V.off + 0.55 * r }); W[o] = down ? [0.02, 0.26] : [V.off + 0.4 * r, 0.99]; } else if (k === 'out') { const first = B.sup !== 'B' && A.feet[o] !== B.feet[o] ? o : i; W[first] = [V.off - 0.01, V.off + 0.6 * r]; W[1 - first] = [V.off + 0.4 * r, 0.99]; } else W[0] = W[1] = [0.5, 0.5001]; W.tyre = i; W.touch = k === 'in' || k === 'via' ? touch : -1; return W;
  }
  /** Over the bars: both feet come up on one side, pass above the middle of the bars and go down on the other. `way` 1: from behind the bars to the front. */
  _vault(w, A, B, s, i, L, raw, dt) {
    const way = L.vault, [pz, py] = L.pre ?? [-0.27, -0.16], { qS, oS, qb } = this._ctx, late = i ? 0 : 0.05, u = clamp((raw - (way < 0 ? 0.1 + late : 0.18 - late)) / 0.72, 0, 1); if (u <= 0 || u >= 1) return w; const c = V(0, BIKE.grip.p[1] - R, BIKE.grip.p[2] - WB).applyQuaternion(qS).add(oS), fw = V(0, 0, 1).applyQuaternion(qS).setY(0).normalize(), x = V(sx[s] * 0.11, 0, 0).applyQuaternion(qb), at = (z, y) => c.clone().addScaledVector(fw, z * way).add(x).add(V(0, y, 0));
    const P = [this._foot(A.feet[i], s, A, dt).p, at(pz, py), at(0, 0.13), at(0.27, -0.16), this._foot(B.feet[i], s, B, dt).p], k = min(3, Math.floor(u * 4)), t = u * 4 - k, q = (j) => P[clamp(j, 0, 4)], p = V(); for (const a of 'xyz') { const [p0, p1, p2, p3] = [q(k - 1)[a], q(k)[a], q(k + 1)[a], q(k + 2)[a]]; p[a] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3); }
    const on = bump(u) ** 0.5; return { p, q: w.q.clone().slerp(qb.clone().multiply(rot(X, 0.35)), on), free: max(w.free, on), open: on };
  }
  /** A foot that comes by the tyre on its way, to brake the wheel and push it off. */
  _via(a, b, s, A, B, dt, W, L, raw) { const m = this._foot(W.via, s, { ...B, kick: 'scuff' }, dt); return raw < W.off ? this._blend(this._foot(a, s, A, dt), m, smooth(W[0], W[1], raw), s, 'foot', L, raw) : this._blend(m, this._foot(b, s, B, dt), smooth(W.off, W.end, raw), s, 'foot', L, raw); }
  /** Where a foot goes: the point under its ball, how it is turned and whether it hangs free (1). */
  _foot(an, s, St, dt) {
    const { r, qw, qb, qF, qS, oF, oS, axle, one, a, b, hp, tuck, qg, F } = this._ctx, i = sx[s], toe = (deg, down) => qb.clone().multiply(rot(Y, i * deg * D2R)).multiply(rot(X, down * D2R)), top = (p) => { p.y += 0.0205; return p; };
    if (an.g) { // on the floor: a planted foot stays where it is until the body has moved on, then takes a step
      const p = V(...an.g); if (F) p.z -= WB; // seen from the rear wheel
      p.applyQuaternion(qw).add(this.G); p.y = 0.002; const k = this.step[s] ?? (this.step[s] = { at: p.clone(), from: p.clone(), t: 1 }); if (k.t >= 1 && k.at.distanceTo(p) > 0.2 && this.step[s === 'L' ? 'R' : 'L']?.t !== 0) { k.from.copy(k.at); k.t = 0; } if (k.t < 1) { k.t = min(1, k.t + dt / 0.2); k.at.lerpVectors(k.from, p, ease(k.t)); k.at.y = 0.002 + 0.07 * bump(k.t); } return { p: k.at.clone(), q: toe(12, 14 * bump(k.t)), free: 0 };
    }
    if (typeof an !== 'string') { // hangs and swings against the way the body falls
      const id = `foot${s}`, sw = this.swing[id], ve = this.vel[id], t = this.time, wv = 0.012 + 0.04 * this.live, goal = V(b * 0.16 * one + (sin(t * 3.7 + 0.2) + 0.5 * sin(t * 6.4)) * wv * 0.8, abs(b) * 0.05 + sin(t * 5.2) * wv * 0.7, (sin(t * 4.6 + 2.6) + 0.6 * sin(t * 7.9)) * wv - a * 0.2 * one - bump(r.kickT / 0.55) * 0.10 * (St.kick === 'pump' ? 1 : 0) + cos(t * 1.5) * 0.014); ve.addScaledVector(goal.sub(sw), 70 * dt).multiplyScalar(exp(-9 * dt)); sw.addScaledVector(ve, dt);
      const p = V(an[0], an[1], an[2]).multiplyScalar(1 - 0.16 * tuck).add(sw).applyQuaternion(qb).add(hp); const back = clamp(-(an[2] + sw.z) * 85, -10, 62); return { p, q: toe(9, back), free: 1 };
    }
    const k = an[1]; if (an[0] === 'P') { const e = this.part[`pedal${k}`], p = V(i * 0.052, 0.012, 0).applyQuaternion(qF).add(e.p); return { p, q: qF.clone().multiply(rot(Y, i * 6 * D2R)).multiply(rot(X, (10 + 9 * sin(r.crank + (s === 'L' ? 0 : PI))) * D2R)), free: 0 }; }
    if (an === 'TF' || an === 'TR') { // foot on the tyre: strokes along with the wheel
      const V0 = solving ? null : r.rev, idle = r.kickT > 0.75, t = idle ? (r.kickT - 0.75) % 0.8 : r.kickT, on = St.kick === 'scuff' && one > 0.5 && !solving ? (idle ? 0.85 : 1) : 0, held = V0 && V0.d <= STROKE, stroke = held ? -1 + (2 * V0.d) / STROKE : on && t < 0.62 ? -1 + on * (t < 0.24 ? 2 * ease(t / 0.24) : 2 - 2 * ease((t - 0.24) / 0.38)) : -1, lift = !held && on && t > 0.24 && t < 0.62 ? 0.08 * on * bump((t - 0.24) / 0.38) : 0, fw = (an === 'TF' ? V(0, 0, 1).applyQuaternion(qS) : V(0, 0, 1).applyQuaternion(qF)); fw.y = 0; fw.normalize(); const up = V(0, 1, 0).applyQuaternion(qg), sgn = (V0 ? V0.to : St.roll) < 0 ? -1 : 1, c = an === 'TF' ? this.part.wheelF.p : this.part.wheelR.p, zb = V(0, 0, 1).applyQuaternion(qg), ang = (an === 'TF' ? -34 : -22) + this._rub(s, stroke * sgn, V0, dt) * 19; const p = c.clone().addScaledVector(up, cos(ang * D2R) * (R + 0.008) + lift).addScaledVector(zb, sin(ang * D2R) * (R + 0.008)); return { p, q: toe(4, -ang * 0.55 * cos(St.yaw * D2R) + 4 + lift * 160), free: 0 };
    }
    const f = an[0] === 'F', side = k === 'L' ? 1 : -1, axis = V(side, 0, 0).applyQuaternion(f ? qS : qF), p = top((f ? oS : axle.clone().sub(axle).add(this.part.wheelR.p)).clone().addScaledVector(axis, 0.124)); const lx = V(1, 0, 0).applyQuaternion(qb), along = axis.clone().multiplyScalar(axis.dot(lx) < 0 ? -1 : 1), roll = Math.asin(clamp(along.y, -1, 1)); return { p, q: qb.clone().multiply(rot(Z, clamp(roll, -0.5, 0.5))).multiply(rot(Y, i * 12 * D2R)).multiply(rot(X, 7 * D2R)), free: 0 };
  }
  /** The foot on the tyre goes along with the wheel; when the direction changes it slides over to where the new stroke begins. */
  _rub(s, to, V, dt) { if (solving) return to; const R = (this.rub ??= {}), was = R[s] ?? to; return (R[s] = V ? was + clamp(to - was, -13 * dt, 13 * dt) : to); }
  /** Where a hand goes: a bar to close around (point and direction towards the little finger), a surface to rest on, or free air. */
  _hand(an, s, dt, idx) {
    const { r, qb, qF, qS, oF, oS, one, a, b } = this._ctx, i = sx[s], c = this.bone.chest; const style = this.loose[idx];
    const air = (v) => { const id = `hand${s}`, sw = this.swing[id], ve = this.vel[id], t = this.time, wv = 0.03 + 0.055 * this.live, goal = V(-b * 0.26 * one + (sin(t * 3.7 + 3.2) + 0.7 * sin(t * 6.4 + i * 2)) * wv, abs(a) * 0.14 + (b * i > 0 ? 0.24 : -0.09) * abs(b) + (sin(t * 4.6 + i) + 0.7 * sin(t * 7.9 + i * 2)) * wv * 1.15, -a * 0.16 * one + (cos(t * 4.1 + i) + 0.5 * sin(t * 6.9)) * wv); ve.addScaledVector(goal.sub(sw), 60 * dt).multiplyScalar(exp(-8 * dt)); sw.addScaledVector(ve, dt); const p = V(v[0], v[1] + 0.12, v[2]).add(sw).applyQuaternion(qb.clone().multiply(rot(X, this._bend * 0.35 * D2R))).add(c.p); return { p, free: 1, kind: 'free' }; };
    let h; if (typeof an !== 'string') h = air(an); else if (an[0] === 'G') { const g = an[1] === 'L' ? 1 : -1, p = V(g * BIKE.grip.p[0], BIKE.grip.p[1] - R, BIKE.grip.p[2] - WB).applyQuaternion(qS).add(oS), u = V(g * BIKE.grip.d[0], BIKE.grip.d[1], BIKE.grip.d[2]).applyQuaternion(qS); h = { p, u, kind: 'bar', free: 0, fwd: V(0, 0.25, 1).applyQuaternion(qS), own: an[1] === s }; } else if (an[0] === 'S') { const p = V(...(an === 'SR' ? BIKE.seatRear : BIKE.seat)); p.y += 0.012; p.z += an === 'SE' ? -0.075 : an === 'SN' ? 0.07 : 0; h = { p: p.applyQuaternion(qF).add(oF), n: V(0, 1, 0).applyQuaternion(qF), u: V(1, 0, 0).applyQuaternion(qF), kind: 'flat', free: 0 }; } else if (an[0] === 'W') { const w = an[1] === 'F' ? this.part.wheelF.p : this.part.wheelR.p, ax = V(1, 0, 0).applyQuaternion(an[1] === 'F' ? qS : qF), to = this.bone[`arm${s}`].p.clone().sub(w); to.addScaledVector(ax, -to.dot(ax)); to.normalize(); h = { p: w.clone().addScaledVector(to, R + 0.004), n: to, u: ax, kind: 'flat', free: 0 }; } else if (an === 'FK') h = { p: V(0.052 * 1, 0.12, -0.028).applyQuaternion(qS).add(oS), u: V(0, 1, -0.05).applyQuaternion(qS), kind: 'bar', free: 0, fwd: null }; else { const g = an[2] === 'L' ? 1 : -1, ax = V(g, 0, 0).applyQuaternion(qS); h = { p: oS.clone().addScaledVector(ax, 0.125), u: ax, kind: 'bar', free: 0, fwd: null }; }
    if (style > 0.01 && typeof an === 'string') { const f = air([i * 0.56, 0.16, 0.12]); h.p = h.p.clone().lerp(f.p, ease(style)); h.free = style; h.open = style; }
    return h;
  }
  _blend(A, B, w, s, what, L, raw) {
    const i = sx[s], { qb, hp } = this._ctx, side = V(i, 0, 0).applyQuaternion(qb); let out = A;
    if (B) { if (w >= 1) out = B; else if (w > 0) { const far = min(1, A.p.distanceTo(B.p) / 0.35), arc = bump(w) * far; out = { ...(w < 0.5 ? A : B), p: A.p.clone().lerp(B.p, w), free: max(lerp(A.free, B.free, w), min(1, arc * 1.6)), open: max(A.open ?? 0, B.open ?? 0, arc) }; out.p.addScaledVector(side, arc * (what === 'foot' ? 0.05 : 0.09)); out.p.y += arc * (what === 'foot' ? 0.06 : 0.07); if (what === 'foot') { out.q = A.q.clone().slerp(B.q, w).multiply(rot(X, arc * 0.25)); this._over(A.p, B.p, w, out.p); out.p.y = max(out.p.y, 0.02); } else { out.w = w; out.A = A; out.B = B; // around the body, not through it
      const c = this.bone.chest.p, fwd = V(i * 0.35, 0.05, 1).normalize().applyQuaternion(qb), sh = this.bone[`arm${s}`].p; for (const [o, room] of [[c, 0.36], [sh, 0.3]]) { const v = out.p.clone().sub(o), side2 = v.dot(fwd), across = v.addScaledVector(fwd, -side2).length(); if (across < room) { const need = room * (1 - (across / room) ** 2) ** 2, k = smooth(-0.3, 0.4, need - side2) * min(1, arc * 1.6); out.p.addScaledVector(fwd, max(0, need - side2) * k); } } } } }
    if (what === 'hand') { // a hand on its way moves at most this fast, seen from the shoulder
      const o = this.bone[`arm${s}`].p, inv = qb.clone().invert(), v = out.p.clone().sub(o).applyQuaternion(inv), was = (this.seen ??= {})[s]; if (was && !this.first && out.free > 0.02) { const most = 7.5 * this.dt, dv = v.clone().sub(was), l = dv.length(); if (l > most) { const held = (1 - min(1, out.free)) ** 3; v.copy(was).addScaledVector(dv, lerp(most / l, 1, held)); out = { ...out, p: v.clone().applyQuaternion(qb).add(o) }; } } this.seen[s] = v; }
    if (L?.free && what === 'foot' && L.free !== 'hands') {
      const { qS, oS } = this._ctx; let k, p;
      if (L.grip) { const v = A.p.clone().sub(oS).applyQuaternion(qS.clone().invert()); k = this._pass(v.x, v.z); p = V(i * 0.16, -0.47, A.free > 0.5 ? -0.12 : 0.02).applyQuaternion(qb).add(hp); if (A.free > 0.5) out = { ...out, p: out.p.clone().add(V(i * 0.16, -0.06, 0.24).multiplyScalar(bump((raw - 0.02) / 0.26)).applyQuaternion(qb)) }; } // one foot kicks the frame away, each foot makes room when the frame comes by
      else { k = smooth(0.12, 0.24, raw) * (1 - smooth(0.74, 0.88, raw)); p = V(i * 0.14 + i * 0.16 * bump((raw - 0.12) / 0.3) * (i > 0 ? 0.3 : 1), -0.46 + (i > 0 ? 0.05 : 0), i > 0 ? 0.1 : -0.06).applyQuaternion(qb).add(hp); }
      if (k > 0) out = { ...out, p: out.p.clone().lerp(p, k), free: max(out.free, k), open: k, q: out.q.clone().slerp(qb.clone().multiply(rot(X, 0.45)), k) };
    }
    if (what === 'hand' && (L?.free === 'hands' || L?.free === 'all')) { // one hand throws, the other waits above the place where its grip will come back
      const M = this._ctx.r.mirror ?? 1, first = Math.sign(L.spin || L.whip || 1) * M > 0 === (s === 'L'), k = first ? smooth(0.05, 0.16, raw) * (1 - smooth(0.68, 0.84, raw)) : smooth(0.17, 0.3, raw) * (1 - smooth(0.8, 0.95, raw));
      if (k > 0 && A.kind === 'bar') { const { qS, oS, spun } = this._ctx, rest = A.p.clone(); if (spun) rest.sub(oS).applyQuaternion(qS.clone().multiply(rot(S, -spun * D2R)).multiply(qS.clone().invert())).add(oS); if (this.turnBike) rest.sub(this.G0).applyQuaternion(rot(Y, -this.turnBike)).add(this.G0); const follow = bump((raw - (first ? 0.05 : 0.17)) / 0.4); rest.add(V(i * (0.05 + 0.1 * follow), 0.14 + 0.05 * follow, (first ? -0.1 : 0.12) * follow).applyQuaternion(qb)); out = { ...out, p: out.p.clone().lerp(rest, k), free: max(out.free, k), open: k }; }
    }
    return out;
  }
  /** A foot that changes sides goes over the rear wheel behind the saddle, or over the top tube, and around the wheels. */
  _over(A, B, w, p) {
    const { qF, qS, oF, hp } = this._ctx, inv = qF.clone().invert(), a = A.clone().sub(oF).applyQuaternion(inv), b = B.clone().sub(oF).applyQuaternion(inv), h = hp.clone().sub(oF).applyQuaternion(inv);
    if (a.x * b.x < 0) { // everything fades in, because the bike turns meanwhile
      const tc = abs(a.x) / (abs(a.x) + abs(b.x)), z = lerp(a.z, b.z, tc), y = lerp(a.y, b.y, tc), up = V(0, 1, 0).applyQuaternion(qF), on = smooth(0, 0.09, min(abs(a.x), abs(b.x))) * smooth(-R - 0.2, -R, z) * (1 - smooth(WB + R, WB + R + 0.2, z)) * smooth(0.2, 0.55, up.y), front = smooth(0.3, 0.65, h.z), k = (on * bump(w)) / max(0.55, sin(PI * tc));
      p.addScaledVector(up, clamp(lerp(2 * R + 0.1, 0.72, front) - y, 0, 0.6) * k).addScaledVector(V(0, 0, 1).applyQuaternion(qF), clamp(lerp(min(z, -0.02), clamp(z, 0.6, 0.72), front) - z, -0.5, 0.5) * k);
    }
    const near = min(1, 8 * w * (1 - w)), high = p.y - (hp.y - 0.14); if (high > 0) p.y -= high * 0.85 * near; // no foot goes higher than the hips
    for (const [e, q] of [[this.part.wheelF, qS], [this.part.wheelR, qF]]) { const ax = V(1, 0, 0).applyQuaternion(q), v = p.clone().sub(e.p), side = v.dot(ax); v.addScaledVector(ax, -side); const rad = v.length(), room = R + 0.09; if (rad < room && rad > 0.05) p.addScaledVector(v, ((room - rad) / rad) * (1 - smooth(0.05, 0.13, abs(side))) * near); }
  }
  /** What stays of a move after it has ended: the knees take it up and come back. Also fades the one-hand style. */
  /** Now and then the balance slips for a moment and the rider saves it: a quick jerk of hips, arms and free leg that rings out. */
  _save(dt, calm, r) {
    const J = (this.jolt ??= { x: 0, vx: 0, z: 0, vz: 0, wait: 0.6, n: 0 }), rnd = (k) => { const q = sin((J.n + 1) * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q); };
    if (!calm) { J.wait -= dt; if (J.wait <= 0) { const way = rnd(1) < 0.5 ? -1 : 1, hard = 7 + 6 * rnd(2); J.vx += way * hard; J.vz += (rnd(3) - 0.5) * 1.6 * hard; J.wait = 0.7 + 1.3 * rnd(4); J.n++; } }
    const n = max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) for (const k of ['x', 'z']) { J[`v${k}`] += (-110 * J[k] - 7.5 * J[`v${k}`]) * h; J[k] += J[`v${k}`] * h; }
    return J;
  }
  _spring(r, dt) {
    // the body has weight: it lags when the bike speeds up and carries on when it brakes, until legs and arms catch it
    const g = (this.surge ??= { z: 0, v: 0, was: r.v }), dv = r.v - g.was; g.was = r.v; this.haul = (this.haul ?? 0) + ((r.rev && !r.down && !r.calm ? clamp(dv / max(dt, 1e-3), -6, 6) : 0) - (this.haul ?? 0)) * (1 - exp(-11 * dt)); if (!r.link && !r.down && !r.calm && abs(dv) < 1.2) g.v -= dv * 0.55; g.v += (-70 * g.z - 10 * g.v) * min(dt, 1 / 30); g.z = clamp(g.z + g.v * min(dt, 1 / 30), -0.05, 0.05);
    const d = (this.dip ??= { y: 0, v: 0, link: null, kick: 0 }), L = d.link; if (L && L !== r.link && !r.down) d.v -= 1.5 + (L.hop ? 0.6 : 0) + (stanceOf(L.to).sup === 'B' ? 0.5 : 0); d.link = r.link; if (r.kickT < d.kick && r.one > 0.5) d.v -= 0.18; d.kick = r.kickT; const n = max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { d.v += (-230 * d.y - 14 * d.v) * h; d.y += d.v * h; } d.y = clamp(d.y, -0.13, 0.04);
    this.loose ??= [0, 0]; for (const i of [0, 1]) { const to = (r.one ?? 0) > 0.5 && !r.link && !r.down ? (r.off?.[i] ?? 0) : 0; this.loose[i] += (to - this.loose[i]) * (1 - exp(-9 * dt)); if (this.loose[i] < 0.002) this.loose[i] = 0; }
  }
  /** Turns the hand so that it fits what it holds, with the wrist as straight as that allows. */
  _handTurn(h, s, elbowDir) {
    const H = HAND[s], i = sx[s], { qb } = this._ctx, one = (k) => { const dir = V(), across = V(), fore = elbowDir;
      if (k.kind === 'bar') { across.copy(k.u); const inner = V(-i, 0.15, 0.2).applyQuaternion(qb); if (k.own !== undefined ? !k.own ? across.dot(inner) < 0 : true : across.dot(inner) < 0) across.negate(); dir.copy(fore).addScaledVector(k.fwd ?? V(0, 0, 0), 0.5); } else if (k.kind === 'flat') { dir.copy(fore).addScaledVector(k.n, -fore.dot(k.n)); across.crossVectors(k.n, dir).multiplyScalar(-i).multiplyScalar(-1); if (dir.lengthSq() < 1e-4) dir.copy(k.u); dir.normalize(); across.crossVectors(dir, k.n).multiplyScalar(i); return basis(across, dir).multiply(H.inv.clone()); } else { dir.copy(fore).addScaledVector(V(0, -0.12, 0.18).applyQuaternion(qb), 1); across.copy(V(-i * 0.35, 0.55, 0.75).applyQuaternion(qb)); dir.normalize(); across.addScaledVector(dir, -across.dot(dir)); return basis(across, dir).multiply(H.inv.clone()); }
      across.normalize(); dir.addScaledVector(across, -dir.dot(across)); if (dir.lengthSq() < 1e-3) dir.copy(V(0, 0, 1).applyQuaternion(qb)); return basis(across, dir).multiply(H.inv.clone()); };
    let q = h.A && h.B ? one(h.A).slerp(one(h.B), smooth(0.15, 0.85, h.w)) : one(h); if (h.kind !== 'free' && h.open && !h.A) q = q.slerp(one({ kind: 'free' }), h.open); return q;
  }
  _grab(h, s) { const H = HAND[s], g = (k) => (k.kind === 'bar' ? H.bar : k.kind === 'flat' ? H.flat : H.bar), v = h.A && h.B ? g(h.A).clone().lerp(g(h.B), h.w) : g(h).clone(); return h.kind === 'free' ? v.multiplyScalar(0) : v; }
  _wrist(h, s, shoulder) { const q = this._handTurn(h, s, h.p.clone().sub(shoulder).normalize()); return h.p.clone().sub(this._grab(h, s).applyQuaternion(q)); }
  /** A knee does not fold further than about 145 degrees: a foot on its way past the hip goes round it, below. */
  _fold(a, c) { const d = c.clone().sub(a), l = d.length(), LEAST = 0.25; if (l >= LEAST) return c; d.y -= (LEAST - l) * 2.5; return d.setLength(LEAST).add(a); }
  /** Two bones from `a` to `c` with the joint towards `pole`. Gives both turns and the joint. */
  _two(K, a, c, pole) {
    const d = c.clone().sub(a), l0 = d.length(), l = clamp(l0, max(0.13, abs(K.a - K.b) + 0.04), (K.a + K.b) * 0.9985); d.divideScalar(l0 || 1); const x = (K.a * K.a + l * l - K.b * K.b) / (2 * l), y = sqrt(max(0, K.a * K.a - x * x)), pn = pole.clone().addScaledVector(d, -pole.dot(d)); if (pn.lengthSq() < 1e-6) pn.set(0, 1, 0).addScaledVector(d, -d.y); pn.normalize(); const j = a.clone().addScaledVector(d, x).addScaledVector(pn, y), e = a.clone().addScaledVector(d, l), n = d.clone().cross(pn).negate().normalize(), u = j.clone().sub(a), v = e.clone().sub(j); return { j, e, u: basis(u, n).multiply(K.ui), l: basis(v, n).multiply(K.li), miss: abs(l0 - l), bend: acos(clamp(u.normalize().dot(v.normalize()), -1, 1)) / D2R };
  }
  _legs(want) {
    const B = this.bone; for (const s of SIDES) {
      const f = want[`foot${s}`], i = sx[s], a = B[`thigh${s}`].p, ank = this._fold(a, f.p.clone().sub(FOOT[s].ball.clone().applyQuaternion(f.q))), fw = V(0, 0, 1).applyQuaternion(f.q), pole = V(i * 0.24, 0, 1).applyQuaternion(this._ctx.qb).lerp(fw, 0.35).lerp(V(i, 0.1, -0.15).applyQuaternion(this._ctx.qb), this.splay?.[s] ?? 0), T = this._two(LEG[s], a, ank, this._side(`k${s}`, pole, this._ctx.qb, a, ank)); this.miss[`foot${s}`] = f.free > 0.5 ? 0 : T.miss; this[`knee${s}`] = T.bend;
      B[`thigh${s}`].q.copy(T.u); B[`thigh2${s}`].p.copy(a).add(off(`thigh2${s}`, `thigh${s}`).applyQuaternion(T.u)); B[`thigh2${s}`].q.copy(T.u); B[`shin${s}`].p.copy(T.j); B[`shin${s}`].q.copy(T.l); B[`foot${s}`].p.copy(T.e); const q = this._limit(T.l, f.q, 52 * D2R); B[`foot${s}`].q.copy(q); const tw = this._twist(T.l, q, LEG[s].ld); B[`shin2${s}`].p.copy(T.j).add(off(`shin2${s}`, `shin${s}`).applyQuaternion(T.l)); B[`shin2${s}`].q.copy(T.l).multiply(rot(LEG[s].ld, tw * 0.5));
      const up = f.free > 0.5 ? 6 : 3; B[`toes${s}`].p.copy(T.e).add(off(`toes${s}`, `foot${s}`).applyQuaternion(q)); B[`toes${s}`].q.copy(q).multiply(rot(X, -up * D2R));
    }
  }
  /** Knees and elbows change sides gradually: `goal` is where they want to point, what they did before counts as well. */
  _side(id, goal, frame, a, c) {
    const inv = frame.clone().invert(), ax = c.clone().sub(a).normalize(), flat = (v) => v.addScaledVector(ax, -v.dot(ax)), g = flat(goal.clone()), gl = g.length(), old = this.sideOf?.[id]; this.sideOf ??= {}; if (gl > 1e-4) g.divideScalar(gl); if (!old || this.first) { this.sideOf[id] = g.clone().applyQuaternion(inv); return g; }
    const o = flat(old.clone().applyQuaternion(frame)); if (o.lengthSq() < 1e-6) o.copy(g); o.normalize(); let an = atan2(ax.dot(V().crossVectors(o, g)), o.dot(g)); an = clamp(an * (1 - exp(-14 * this.dt)) * min(1, gl * 2.2), -9 * this.dt, 9 * this.dt); const n = o.applyQuaternion(rot(ax, an)); this.sideOf[id] = n.clone().applyQuaternion(inv); return n;
  }
  /**
   * Which way the elbow points. Like `_side`, but it knows the ribs: of all directions round the line from shoulder to hand it takes the one nearest
   * to `goal` that keeps the arm out of the chest, and it goes there the way round that is free.
   */
  _elbow(s, a, w, goal, frame) {
    const K = ARM[s], id = `e${s}`, inv = frame.clone().invert(), d = w.clone().sub(a), l = clamp(d.length(), max(0.13, abs(K.a - K.b) + 0.04), (K.a + K.b) * 0.9985); d.normalize(); const flat = (v) => v.addScaledVector(d, -v.dot(d)), g = flat(goal.clone()), gl = g.length(), x = (K.a * K.a + l * l - K.b * K.b) / (2 * l), y = sqrt(max(0, K.a * K.a - x * x)); this.sideOf ??= {}; if (gl < 1e-4) g.copy(flat(V(0.3, 0.5, 0.8))); g.normalize();
    const N = 24, step = (2 * PI) / N, mid = a.clone().addScaledVector(d, x), end = a.clone().addScaledVector(d, l), over = Array.from({ length: N }, (_, k) => { const j = mid.clone().addScaledVector(g.clone().applyQuaternion(rot(d, k * step)), y); return 100 * max(0, this._deep(a, j, end) + 0.006) + 60 * max(0, j.y - a.y - 0.08); }), at = (an) => { const u = (((an / step) % N) + N) % N, k = Math.floor(u); return lerp(over[k % N], over[(k + 1) % N], u - k); };
    let to = 0, least = over[0]; for (let k = 1; k <= N / 2; k++) for (const e of [k, N - k]) if (over[e] + k * step < least) { least = over[e] + k * step; to = (e > N / 2 ? e - N : e) * step; }
    const old = this.sideOf[id]; let an = to; if (old && !this.first) { const o = flat(old.clone().applyQuaternion(frame)); if (o.lengthSq() < 1e-6) o.copy(g); o.normalize(); const from = atan2(d.dot(V().crossVectors(g, o)), g.dot(o)), way = wrapA(to - from), other = way - Math.sign(way || 1) * 2 * PI, cost = (v) => { let c = abs(v); for (let k = 1; k <= 8; k++) c += (at(from + (v * k) / 8) * abs(v)) / 8; return c; }, go = cost(other) < cost(way) - 0.3 ? other : way, deep = min(1, at(from) / 3); an = from + clamp(go * (1 - exp(-lerp(14, 34, deep) * this.dt)) * max(deep, min(1, gl * 2.2)), -lerp(9, 24, deep) * this.dt, lerp(9, 24, deep) * this.dt); }
    const n = g.applyQuaternion(rot(d, an)); this.sideOf[id] = n.clone().applyQuaternion(inv); return n;
  }
  /** How deep an arm (shoulder, elbow, wrist) goes into ribs, neck or head, in metres. */
  _deep(a, j, e) {
    const C = this.bone.chest, inv = C.q.clone().invert(); let most = -1; for (const [p, r] of [[a.clone().lerp(j, 0.7), 0.045], [j.clone(), 0.042], [j.clone().lerp(e, 0.5), 0.037]]) { p.sub(C.p).applyQuaternion(inv); most = max(most, 0.091 + r - hypot(max(0, abs(p.x) - 0.055), max(0, -0.16 - p.y, p.y - 0.12), p.z - 0.016), 0.088 + r - hypot(p.x, max(0, 0.40 - p.y, p.y - 0.50), p.z - 0.04), 0.058 + r - hypot(p.x, max(0, 0.27 - p.y, p.y - 0.38), p.z - 0.005)); } return most;
  }
  _limit(parent, q, most) { const r = parent.clone().invert().multiply(q); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const a = 2 * acos(clamp(r.w, -1, 1)); return a > most ? parent.clone().slerp(q, most / a) : q.clone(); }
  /** How far `q` is turned against `parent` about the bone itself. */
  _twist(parent, q, axis) { const r = parent.clone().invert().multiply(q), t = 2 * atan2(r.x * axis.x + r.y * axis.y + r.z * axis.z, r.w); return t > PI ? t - 2 * PI : t < -PI ? t + 2 * PI : t; }
  _arms(want, dt) {
    const B = this.bone; for (const s of SIDES) {
      const h = want[`hand${s}`], i = sx[s], cl = B[`clav${s}`], ar = B[`arm${s}`], cq = B.chest.q; let w = this._wrist(h, s, ar.p); { const d = w.clone().sub(cl.p).normalize().applyQuaternion(cq.clone().invert()), lift = clamp((d.y + 0.25) * 0.4, -0.08, 0.34), fwd = clamp((d.z - 0.2) * 0.38, -0.22, 0.32); cl.q.copy(cq).multiply(rot(Z, i * lift)).multiply(rot(Y, -i * fwd)); ar.p.copy(cl.p).add(off(`arm${s}`, `clav${s}`).applyQuaternion(cl.q)); }
      const goal = V(i * 0.85, lerp(-0.32, -0.65, clamp(h.free * 2 - 0.6, 0, 1)), -0.55), pole = this._elbow(s, ar.p, w, goal.applyQuaternion(cq), cq); let q = this._handTurn(h, s, w.clone().sub(ar.p).normalize()), T; for (let k = 0; k < 3; k++) { w = h.p.clone().sub(this._grab(h, s).applyQuaternion(q)); T = this._two(ARM[s], ar.p, w, pole); q = this._handTurn(h, s, T.e.clone().sub(T.j).normalize()); } w = h.p.clone().sub(this._grab(h, s).applyQuaternion(q)); T = this._two(ARM[s], ar.p, w, pole); this.miss[`hand${s}`] = h.free > 0.5 ? 0 : T.miss; this[`elbow${s}`] = T.bend;
      ar.q.copy(T.u); const tw = clamp(this._twist(T.l, q, ARM[s].ld), -2.4, 2.4); B[`arm2${s}`].p.copy(ar.p).add(off(`arm2${s}`, `arm${s}`).applyQuaternion(T.u)); B[`arm2${s}`].q.copy(T.u); B[`fore${s}`].p.copy(T.j); B[`fore${s}`].q.copy(T.l).multiply(rot(ARM[s].ld, tw * 0.18)); B[`fore2${s}`].p.copy(T.j).add(off(`fore2${s}`, `fore${s}`).applyQuaternion(T.l)); B[`fore2${s}`].q.copy(T.l).multiply(rot(ARM[s].ld, tw * 0.66)); B[`hand${s}`].p.copy(T.e); B[`hand${s}`].q.copy(q); this.wristBend = max(this.wristBend ?? 0, 0);
      const open = clamp(h.open ?? 0, 0, 1), shape = FINGER[h.kind] ?? FINGER.free, cur = (this[`curl${s}`] ??= {}), k = this.first ? 1 : 1 - exp(-22 * dt), ax = HAND[s].curl;
      for (const f of 'imrpt') { let q0 = q.clone(), pp = B[`hand${s}`].p, prev = `hand${s}`; for (let n = 1; n <= 3; n++) { const id = `${f}${n}${s}`, goal = lerp(shape[f][n - 1], FINGER.free[f][n - 1], open) * D2R; cur[id] = (cur[id] ?? goal) + (goal - (cur[id] ?? goal)) * k; const e = B[id]; e.p.copy(pp).add(off(id, prev).applyQuaternion(q0)); if (f === 't') { const td = off(`t3${s}`, `t1${s}`).normalize(), tx = td.clone().cross(HAND[s].palm).normalize(); q0.multiply(rot(tx, cur[id])); if (n === 1 && h.kind === 'bar') q0.multiply(rot(HAND[s].dir, i * 0.42 * (1 - open))); } else q0.multiply(rot(ax, cur[id])); e.q.copy(q0); pp = e.p; prev = id; } }
    }
  }
  _head(lk, dt) {
    const B = this.bone, { qb } = this._ctx, want = qb.clone().multiply(rot(Y, lk[1] * D2R)).multiply(rot(X, lk[0] * D2R)), q = this._limit(B.chest.q, want, 66 * D2R); if (!this.headQ || this.first) this.headQ = q.clone(); else this.headQ.slerp(q, 1 - exp(-10 * dt)); const c = B.chest.q;
    B.neck.p.copy(B.chest.p).add(off('neck', 'chest').applyQuaternion(c)); B.neck.q.copy(c).slerp(this.headQ, 0.36); B.neck2.p.copy(B.neck.p).add(off('neck2', 'neck').applyQuaternion(B.neck.q)); B.neck2.q.copy(c).slerp(this.headQ, 0.72); B.head.p.copy(B.neck2.p).add(off('head', 'neck2').applyQuaternion(B.neck2.q)); B.head.q.copy(this.headQ);
    // eyes look a little further down than the head, blink now and then
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + ((this.time * 7.13) % 1) * 3.2; const shut = this.blink < 0 ? bump(-this.blink / 0.13) : 0; for (const s of SIDES) { const p = B.head.p.clone().add(off(`eye${s}`, 'head').applyQuaternion(this.headQ)); B[`eye${s}`].p.copy(p); B[`eye${s}`].q.copy(this.headQ).multiply(rot(X, 0.13)).multiply(rot(Y, 0.05 * sin(this.time * 0.8))); B[`lidU${s}`].p.copy(p); B[`lidU${s}`].q.copy(this.headQ).multiply(rot(X, 0.07 + 0.5 * shut)); B[`lidL${s}`].p.copy(p); B[`lidL${s}`].q.copy(this.headQ).multiply(rot(X, -0.1 * shut)); }
  }
  /** Ponytail and shirt hem follow with a little delay. */
  _soft(dt) {
    const B = this.bone, root = B.head.p.clone().add(off('tail1', 'head').applyQuaternion(B.head.q)), n = 5, L0 = [0, 1, 2, 3].map((i) => off(`tail${i + 2}`, `tail${i + 1}`)); L0.push(V(0, -0.063, 0.01)); const jump = this.last.distanceTo(root) > 0.6; this.last.copy(root);
    if (!this.tail || this.first || jump) { this.tail = [root.clone()]; let p = root.clone(); for (const l of L0) this.tail.push((p = p.clone().add(l.clone().applyQuaternion(B.head.q)))); this.old = this.tail.map((p) => p.clone()); }
    const T = this.tail, O = this.old, sub = 2, h = min(dt, 0.04) / sub, back = B.neck.p.clone(), out = V(0, 0, -1).applyQuaternion(B.chest.q);
    const air = V(...breeze(this.time)); // wind in the hair; riding makes its own
    for (let k = 0; k < sub; k++) { T[0].copy(root); for (let i = 1; i <= n; i++) { const v = T[i].clone().sub(O[i]).addScaledVector(air, -h).multiplyScalar(exp(-4.2 * h)).addScaledVector(air, h); O[i].copy(T[i]); T[i].add(v); T[i].y -= 9.8 * h * h; const rest = T[i - 1].clone().add(L0[i - 1].clone().applyQuaternion(B.head.q)); T[i].lerp(rest, (1 - exp(-(i === 1 ? 60 : 10 / i) * h))); } for (let q = 0; q < 3; q++) { let was = L0[0].clone().normalize().applyQuaternion(B.head.q); for (let i = 1; i <= n; i++) {
      const l = L0[i - 1].length(), lim = i < 3 ? 0.075 : 0.1, away = T[i].clone().sub(back).dot(out); if (away < lim) T[i].addScaledVector(out, lim - away); const d = T[i].clone().sub(T[i - 1]).normalize(), c = d.dot(was); if (c < 0.8) { d.addScaledVector(was, -c); if (d.lengthSq() < 1e-6) d.copy(out); d.normalize().multiplyScalar(0.6).addScaledVector(was, 0.8); } T[i].copy(T[i - 1]).addScaledVector(d, l); was = d; } } } // hair bends in a curve, never back on itself
    for (let i = 0; i < n; i++) { const b = B[`tail${i + 1}`]; b.p.copy(T[i]); const rest = L0[i].clone().normalize().applyQuaternion(B.head.q), now = T[i + 1].clone().sub(T[i]).normalize(); b.q.copy(Q().setFromUnitVectors(rest, now)).multiply(B.head.q); }
    // the shirt itself is simulated in sim/cloth.js; these four only say where it would lie on the hips
    for (const k of 'FBLR') { const e = B[`hem${k}`]; e.q.copy(B.hips.q); e.p.copy(J[`hem${k}`]).sub(J.hips).applyQuaternion(e.q).add(B.hips.p); }
  }
}
