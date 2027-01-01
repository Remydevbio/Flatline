import { Quaternion, Vector3 } from 'three';
import BIKE from '../data/bike.json' with { type: 'json' };
import { STANCES } from '../data/tricks.js';
import { FALLS, USUAL } from '../data/falls.js';
import { Solid } from './solid.js';
import { Pose } from './pose.js';

/**
 * A fall, worked out as a whole in the moment it begins, so that everything in it fits together and the same ride always falls the same way.
 *
 *   bike    a rigid body with a loose fork. It keeps the speed and the turn it had, tips over, hits the floor with whatever comes first (tyres, pegs,
 *           pedals, grips, saddle), slides and comes to rest on its side.
 *   rider   leaves the bike with its speed, runs it out in real steps, turns round, walks back, takes the bar and the saddle, pulls the bike up, gets on.
 *
 * Times in seconds from the start: run (standing again), at (beside the bike), lift (the bike comes up), up (it stands), end (rolling).
 */
/** How far somebody turns who faces a, first goes to b + off and ends at b. */
const sweep = (a, b, off) => Math.max(a, b, b + off) - Math.min(a, b, b + off);
const { sin, cos, abs, min, max, PI, hypot, atan2, sqrt } = Math, clamp = (x, a, b) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => atan2(sin(a), cos(a)), V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), Q = () => new Quaternion(), rot = (ax, a) => Q().setFromAxisAngle(ax, a), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const { R, WB } = BIKE, S = V(...BIKE.S).normalize(), G = BIKE.grip, FPS = 60, SUB = 4, H = 1 / (FPS * SUB), TYRE = 0.024;
export const MOUNT = 0.74, SOFT = 2.0, LEAN = 0.1;

// ---------------------------------------------------------------- the bike
const S_AX = S, COM = V(0, 0.42, 0.42), K = [0.17, 0.14, 0.05], KS = 0.02; // squared radii of gyration about its own x, y, z, and of fork, bar and front wheel about the steering axis
/** What can touch the floor, seen from the frame and from the front axle: place, radius. */
const peg = BIKE.peg[1], ON_FRAME = [[V(...BIKE.seat).add(V(0, 0, 0.1)), 0.02], [V(...BIKE.seatRear).add(V(0, 0, -0.02)), 0.025], [V(peg, R, 0), 0.019], [V(-peg, R, 0), 0.019], [V(0, BIKE.BB[1] - 0.05, BIKE.BB[2]), 0.02]], ON_FORK = [[V(peg, 0, 0), 0.019], [V(-peg, 0, 0), 0.019], ...[1, -1].map((g) => [V(g * (G.p[0] + G.d[0] * 0.07), G.p[1] + G.d[1] * 0.07 - R, G.p[2] + G.d[2] * 0.07 - WB), 0.018]), ...[1, -1].map((g) => [V(g * 0.19, G.p[1] - R + 0.012, G.p[2] - WB + 0.02), 0.013])];
const pedal = (g, a) => V(g * 0.165, 0, 0).add(V(0, 0, g * BIKE.crank).applyAxisAngle(X, a)).add(V(...BIKE.BB));

/** Place of the frame when nobody has drawn it yet: from the position alone. */
export function bikeOf(r) {
  const S0 = STANCES[r.link ? (r.part < 0.5 ? r.link.from : r.link.to) : r.id], M = r.mirror, F = r.sup === 'F', qg = rot(Y, r.h).multiply(rot(Z, -r.lean)), axle = V(0, R, 0).applyQuaternion(qg).add(V(r.x, 0, r.z)), steer = wrap((S0.steer * M * PI) / 180), q = F ? qg.clone().multiply(rot(X, (S0.pitch * PI) / 180)).multiply(rot(S, -steer)) : qg.clone().multiply(rot(X, (-S0.pitch * PI) / 180));
  return { p: axle.sub(V(0, R, F ? WB : 0).applyQuaternion(q)), q, steer, w: V() };
}
/** Lowest point of a wheel: from its middle `c` along its plane. */
const under = (ax) => { const d = V(0, -1, 0).addScaledVector(ax, ax.y), l = d.length(); return l > 1e-3 ? d.divideScalar(l) : V(1, 0, 0); };

/** Where all parts of the bike are, for `Solid`. */
const partsOf = (base, q, qs, front, rear, crank) => { const c = V(...BIKE.BB).applyQuaternion(q).add(base), qc = q.clone().multiply(rot(X, crank)), ped = (g) => ({ p: V(g * BIKE.q, 0, g * BIKE.crank).applyQuaternion(qc).add(c), q }); return { part: { frame: { p: base, q }, steer: { p: front, q: qs }, wheelF: { p: front, q: qs }, wheelR: { p: rear, q }, crank: { p: c, q: qc }, pedalL: ped(1), pedalR: ped(-1) } }; };
/** The bike seen from above, as thick lines [x, z, x, z, radius, lowest, highest]; a wheel is its tyre and three lines across. */
const outline = (S, { p, q, steer }, crank) => {
  const qs = q.clone().multiply(rot(S_AX, steer)), front = V(0, R, WB).applyQuaternion(q).add(p), rear = V(0, R, 0).applyQuaternion(q).add(p), out = [], add = (a, b, r) => out.push([a.x, a.z, b.x, b.z, r, min(a.y, b.y) - r, max(a.y, b.y) + r]); S.setBike(partsOf(p, q, qs, front, rear, crank)); S.bike.forEach((c, k) => { if (!c.wheel) { const o = k * 8, K = S.K; add({ x: K[o], y: K[o + 1], z: K[o + 2] }, { x: K[o + 3], y: K[o + 4], z: K[o + 5] }, max(c.ra, c.rb)); } });
  for (const [c, t] of [[front, qs], [rear, q]]) { const rim = Array.from({ length: 10 }, (_, i) => V(0, (R - TYRE) * cos(i * PI / 5), (R - TYRE) * sin(i * PI / 5)).applyQuaternion(t).add(c)); rim.forEach((a, i) => { add(a, rim[(i + 1) % 10], TYRE); if (i < 5) add(a, rim[i + 5], 0.02); }); } return out;
};
/** Free room between a point on the floor and the outline, and the way out. */
const clear = (bars, x, z, high = 9) => { let m = 9, nx = 0, nz = 0; for (const b of bars) { if (b[5] > high) continue; const dx = b[2] - b[0], dz = b[3] - b[1], t = clamp(((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), ex = x - b[0] - dx * t, ez = z - b[1] - dz * t, l = hypot(ex, ez), d = l - b[4]; if (d < m) { m = d; nx = ex / (l || 1); nz = ez / (l || 1); } } return [m, nx, nz]; };
/** The way on foot round the lying bike, as points on the floor: the cheapest path on a grid, where standing over the bike costs most. */
const walkway = (bars, ax, az, bx, bz) => {
  const G = 0.1, n = 56, x0 = (ax + bx) / 2 - (n * G) / 2, z0 = (az + bz) / 2 - (n * G) / 2, cell = (x, z) => clamp(Math.round((x - x0) / G), 0, n - 1) + n * clamp(Math.round((z - z0) / G), 0, n - 1), cost = new Float32Array(n * n).fill(-1), far = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1), a = cell(ax, az), b = cell(bx, bz), at = (c) => (cost[c] < 0 ? (cost[c] = (() => { const [m] = clear(bars, x0 + (c % n) * G, z0 + Math.floor(c / n) * G); return 1 + 9 * (1 - smooth(-0.02, 0.27, m)); })()) : cost[c]), open = [[0, a]]; far[a] = 0;
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [, c] = open[k]; open[k] = open[open.length - 1]; open.pop(); if (c === b) break; const cx = c % n, cz = Math.floor(c / n); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Z = cz + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= n || Z >= n) continue; const d = X + n * Z, v = far[c] + at(d) * G * hypot(dx, dz); if (v < far[d] - 1e-6) { far[d] = v; from[d] = c; open.push([v + G * hypot(X - (b % n), Z - Math.floor(b / n)), d]); } } }
  const way = []; for (let c = b; c >= 0 && c !== a && way.length < 200; c = from[c]) way.push([x0 + (c % n) * G, z0 + Math.floor(c / n) * G]); way.reverse(); if (way.length) way[way.length - 1] = [bx, bz]; else way.push([bx, bz]); return way;
};
/** Trunk and legs of the rider push the falling bike away. `ghost(t)` gives the pose at that time. */
class Shove {
  constructor(ghost, still, push) { this.push = push; this.still = Math.round(still * FPS); this.S = new Solid(); this.ghost = ghost; this.seen = []; this.list = []; this.ids = this.S.body.map((c, i) => i).filter((i) => /pel|bel|rib|thigh|shin|ankle|shoe/.test(this.S.body[i].name)); }
  /** Contacts for the next picture: point on the bike, way out for it, how fast the body comes, and the room that is left. */
  at(t, bike) {
    const { S, ids } = this, D = 1 / FPS, out = [], body = (j, i = min(j, this.still)) => (this.seen[i] ??= (S.setBody(this.ghost(i * D)), S.B.slice())), f = Math.round(t * FPS), now = body(f), next = body(f + 1); S.B.set(now); S.setBike(bike); S.pairs(0.06, null, this.list);
    for (let n = 0; n < this.list.length; n += 2) { const i = this.list[n], k = this.list[n + 1]; if (!ids.includes(i)) continue; const g = S.gap(i, k); if (g > 0.05) continue; const u = S.at, o = i * 8, c = [0, 1, 2].map((j) => S.B[o + j] * (1 - u) + S.B[o + j + 3] * u), sp = [0, 1, 2].map((j) => ((next[o + j] - now[o + j]) * (1 - u) + (next[o + j + 3] - now[o + j + 3]) * u) * FPS), N = V(...S.n).negate(), r = S.B[o + 6] * (1 - u) + S.B[o + 7] * u; out.push({ p: V(...c).addScaledVector(N, r + max(0, g)), N, v: V(...sp), gap: g, fork: /steer|wheelF/.test(S.bike[k].on), n: 0 }); }
    return out.sort((a, b) => a.gap - b.gap).slice(0, 14);
  }
}

function tumble(b, v0, w0, crank, room, shove = null) {
  const q = b.q.clone(), c = COM.clone().applyQuaternion(q).add(b.p), v = v0.clone(), w = w0.clone(), out = [], hits = [], ax = V(), up = V(), fw = V(), tmp = V(), spin = { F: 0, R: 0 }, roll = { F: 0, R: 0 }, pts = Array.from({ length: 15 }, () => ({ p: V(), n: 0 })); let st = b.steer, sv = 0, quiet = 0, lastHit = -1, near = [], hurt = 0, sunk = 0, tip = w0.dot(V(0, 0, 1).applyQuaternion(q)) < 0 ? -1 : 1;
  const speedAt = (p, fork, o, S1) => { tmp.copy(p).sub(c); const u = V().crossVectors(w, tmp).add(v); if (fork) u.add(V().crossVectors(S1, p.clone().sub(o)).multiplyScalar(sv)); return u; };
  for (let n = 0; n < FPS * SUB * 1.8; n++) {
    ax.copy(X).applyQuaternion(q); up.copy(Y).applyQuaternion(q); fw.copy(Z).applyQuaternion(q); const base = c.clone().sub(COM.clone().applyQuaternion(q)), qs = q.clone().multiply(rot(S, st)), front = V(0, R, WB).applyQuaternion(q).add(base), S1 = S.clone().applyQuaternion(q), rear = V(0, R, 0).applyQuaternion(q).add(base), axF = X.clone().applyQuaternion(qs);
    if (n % SUB === 0) out.push({ p: base.clone(), q: q.clone(), steer: st, F: roll.F, R: roll.R, v: hypot(v.x, v.z) }); if (shove && n % SUB === 0) { near = shove.at(n * H, partsOf(base, q, qs, front, rear, crank)); if (near.length) hurt += max(0, -near[0].gap - 0.008); hurt += max(0, sunk - 0.015) * 2; }
    const list = [], put = (p, rad, fork, mu, free) => { if (p.y - rad < 0.002) list.push({ p, rad, fork, mu, free, n: 0, t: 0, u: 0 }); };
    for (const [p, r] of ON_FRAME) put(p.clone().applyQuaternion(q).add(base), r, false, 0.42); for (const [p, r] of ON_FORK) put(p.clone().applyQuaternion(qs).add(front), r, true, 0.42); for (const g of [1, -1]) put(pedal(g, crank).applyQuaternion(q).add(base), 0.02, false, 0.42);
    put(rear.clone().addScaledVector(under(ax), R - TYRE), TYRE, false, 0.75, ax.clone()); put(front.clone().addScaledVector(under(axF), R - TYRE), TYRE, true, 0.75, axF);
    v.y -= 9.81 * H; sv += (-(abs(st) > 0.7 ? 60 : list.length > 1 ? 0 : 14) * st - (list.length > 1 ? 11 : 5) * sv) * H; // the bars swing back towards straight and do not flop right round
    const solve = (k, d, want, lo, hi, key) => { const a = k.p.clone().sub(c).cross(d), s = k.fork ? S1.dot(k.p.clone().sub(front).cross(d)) : 0, ia = [a.dot(ax) / K[0], a.dot(up) / K[1], a.dot(fw) / K[2]], m = 1 + ia[0] * a.dot(ax) + ia[1] * a.dot(up) + ia[2] * a.dot(fw) + (s * s) / KS, was = k[key], j = clamp(was + (want - speedAt(k.p, k.fork, front, S1).dot(d)) / m, lo, hi), e = j - was; k[key] = j; v.addScaledVector(d, e); w.addScaledVector(ax, ia[0] * e).addScaledVector(up, ia[1] * e).addScaledVector(fw, ia[2] * e); if (k.fork) sv += (s * e) / KS; };
    for (const k of list) { const u = speedAt(k.p, k.fork, front, S1), deep = k.rad - k.p.y; k.want = (u.y < -0.4 ? -(k.free ? 0.46 : 0.34) * u.y : 0) + min(1.2, max(0, deep - 0.003) * 22); if (u.y < -0.7 && n - lastHit > 14) { hits.push({ t: n * H, k: clamp(-u.y / 3, 0.15, 1), p: [k.p.x, 0, k.p.z], tyre: !!k.free }); lastHit = n; } const a = k.free ? k.free.clone().setY(0) : V(u.x, 0, u.z); if (a.lengthSq() < 1e-8) a.set(1, 0, 0); k.a = a.normalize(); k.b = V(-k.a.z, 0, k.a.x); }
    const low = list.length > 0; // pressed against the floor, the bike can only give way sideways
    for (const k of near) { k.d = k.N; if (low && k.N.y < 0.15) { k.d = k.N.clone().setY(0); const l = k.d.length(); if (l < 0.35) k.d = null; else k.d.divideScalar(l); } }
    for (let it = 0; it < 4 && near.length; it++) for (const k of near) if (k.d) solve(k, k.d, clamp(k.v.dot(k.d), -4, 4) + (k.gap > 0 ? -k.gap * FPS : min(2.2, -k.gap * 14)) + shove.push * max(0, 1 - (n * H) / 0.5) + (n * H > 0.45 && up.y > 0.35 ? 1.3 : 0), 0, 2.5, 'n');
    for (const k of near) k.n = 0;
    for (let it = 0; it < 5; it++) for (const k of list) { solve(k, Y, k.want, 0, 9, 'n'); const f = k.mu * k.n; solve(k, k.a, 0, -f, f, 't'); solve(k, k.b, 0, -(k.free ? 0.03 * k.n : f), k.free ? 0.03 * k.n : f, 'u'); }
    if (up.y < 0.1 && abs(ax.y) < 0.9) w.addScaledVector(fw, (ax.y > 0 ? -1 : 1) * 34 * H * smooth(0.1, -0.35, up.y)); /* never comes to rest on saddle and bars, wheels up */
    if (up.y > 0.3 && n * H > 0.3) { if (near.length && abs(near[0].N.dot(ax)) > 0.3) tip = near[0].N.dot(ax) < 0 ? 1 : -1; else if (abs(ax.y) > 0.15) tip = Math.sign(ax.y); w.addScaledVector(fw, tip * 16 * H); } /* nobody holds it: it tips over, away from the rider */
    const calm = n * H > 1.1 ? 6 : n * H > 0.75 ? 3.6 : 0.25; w.multiplyScalar(1 - calm * H); v.multiplyScalar(1 - (n * H > 0.75 ? 2.2 : 0.05) * H); const wl = w.length(); if (wl > 9) w.multiplyScalar(9 / wl); if (v.length() > 6) v.setLength(6);
    c.addScaledVector(v, H); { let deep = 0; for (const k of list) deep = max(deep, k.rad - k.p.y); sunk = deep; if (deep > 0.006) c.y += min(0.01, (deep - 0.006) * 0.5); } const e = room; if (abs(c.x) > e.x) { c.x = clamp(c.x, -e.x, e.x); v.x *= -0.2; } if (abs(c.z) > e.z) { c.z = clamp(c.z, -e.z, e.z); v.z *= -0.2; } q.premultiply(rot(wl > 1e-6 ? w.clone().divideScalar(w.length() || 1) : X, w.length() * H)).normalize(); st = clamp(st + sv * H, -3.3, 3.3);
    for (const [k, axle] of [['F', axF], ['R', ax]]) { const on = list.find((l) => l.free && l.fork === (k === 'F')), dir = V().crossVectors(axle, Y).normalize(); if (on) spin[k] = lerp(spin[k], v.dot(dir) / R, 0.2); spin[k] *= 1 - 0.5 * H; roll[k] += spin[k] * H; }
    quiet = v.lengthSq() < 0.004 && w.lengthSq() < 0.03 ? quiet + 1 : 0; if (quiet > 24 && n * H > 0.5) break;
  }
  void pts; return { path: out, hits, hurt, steer: st, top: V(0, 1, 0).applyQuaternion(q), fwd: V(0, 0, 1).applyQuaternion(q) };
}
/** Where the two tyres touch or come nearest to the floor. */
const soles = (p, q, steer) => { const qs = q.clone().multiply(rot(S, steer)), a = V(0, R, 0).applyQuaternion(q).add(p), b = V(0, R, WB).applyQuaternion(q).add(p); return [a.addScaledVector(under(X.clone().applyQuaternion(q)), R), b.addScaledVector(under(X.clone().applyQuaternion(qs)), R)]; };

// ---------------------------------------------------------------- the whole fall
const SIDE = { L: 1, R: -1 }, toSeg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return [a.x + dx * t, a.z + dz * t]; };

let GHOST = null;
export class Fall {
  constructor(r, how, room) {
    this.t = 0; this.how = how; this.S = new Solid(); const seen = r.shown, b = seen ? { p: seen.p.clone(), q: seen.q.clone(), steer: wrap(seen.steer), w: seen.w.clone() } : bikeOf(r), h = r.way ?? r.h, fwd = V(sin(h), 0, cos(h)), left = V(cos(h), 0, -sin(h)), S0 = STANCES[r.link ? r.link.to : r.id], M = r.mirror, hipsAt = seen ? seen.hips.clone() : V(S0.hips[0] * M, S0.hips[1], S0.hips[2]).applyAxisAngle(Y, r.h).add(V(r.x, 0, r.z));
    this.face0 = seen ? seen.face : r.h + (S0.yaw * M * PI) / 180; const go = fwd.clone().multiplyScalar(r.v), a = how === 'front' ? 1 : how === 'back' ? -1 : 0, beside = hipsAt.clone().sub(V(r.x, 0, r.z)).dot(left), over = COM.clone().applyQuaternion(b.q).add(b.p).sub(V(r.x, 0, r.z)).dot(left); let side = (abs(over) > 0.03 ? -over : r.b * 0.3 + beside * 2) < 0 ? -1 : 1; // the bike goes the way it leans, the rider steps off on the other side
    const near0 = S0.hands.some((k) => k[0] === 'G') && abs(wrap((S0.steer * PI) / 180)) < 0.8 && S0.pitch <= 40 && abs(S0.yaw) < 60; this.soft = near0 && !r.link && (how === 'stall' || abs(r.v) < 0.7); if (this.soft) { this.side = M; this.up = 1.22; this.end = SOFT; return; } // nearly still: a foot goes down and the hands stay on
    const inside = { x: room.x - 0.9, z: room.z - 0.9 }, frameFwd = Z.clone().applyQuaternion(b.q).setY(0); if (frameFwd.lengthSq() < 0.05) frameFwd.copy(fwd); frameFwd.normalize(); const away = V(frameFwd.z, 0, -frameFwd.x); // the frame can point backwards
    const like = { fall: this, roll: { F: 0, R: 0 }, crank: r.crank, x: r.x, z: r.z, h: r.h }, ghost = (t) => { const g = (GHOST ??= Object.assign(new Pose(), { dt: 1 / FPS })); this.t = t; g.kept = seen.kept; g.fell = null; return g._fall(like, 1 / FPS, true); };
    // one way to get off: first as if nobody was in the bike's way, then with trunk and legs where they are. Returns how bad it is.
    const attempt = (E) => {
      const exit = (this.exit = E.flip ? -side : side), s1 = away.dot(left) < 0 ? -exit : exit, lay = (shove, whole) => {
        let T = null; for (const push of [1.9, 2.6, 3.4, 4.4]) { // the bike is pushed away to the other side; if it does not end up lying on that side, it gets a harder push
          const v = go.clone().multiplyScalar(0.96).addScaledVector(fwd, -0.55 * a).addScaledVector(left, -0.35 * exit), w = b.w.clone().multiplyScalar(0.7).addScaledVector(frameFwd, s1 * push * E.spin); if (w.length() > 8) w.multiplyScalar(8 / w.length()); const N = tumble(b, v, w, r.crank, inside, shove), hd = atan2(N.fwd.x, N.fwd.z);
          N.bad = N.hurt + (N.top.y < 0.5 && N.top.y > -0.12 && abs(wrap(N.steer)) < 1.1 ? 0 : 0.8) + ((N.top.x * cos(hd) - N.top.z * sin(hd)) * exit < 0 ? 0 : 0.1); if (!T || N.bad < T.bad - 0.02) T = N; if (T.bad < 0.06 || (!whole && T.bad < 0.5)) break;
        }
        this.path = T.path; this.hits = T.hits; { const e = T.path[T.path.length - 1]; let i = T.path.length - 1; while (i > 40 && T.path[i - 1].p.distanceTo(e.p) < 0.03 && T.path[i - 1].q.angleTo(e.q) < 0.08 && abs(T.path[i - 1].steer - e.steer) < 0.12) i--; this.calm = i / FPS; } const rest = (this.rest = T.path[T.path.length - 1]), hb = (this.h = atan2(T.fwd.x, T.fwd.z)), lb = V(cos(hb), 0, -sin(hb)), s = (this.side = -T.top.dot(lb) < 0 ? -1 : 1); // the wheels point to the side where the rider picks it up
        this.qUp = rot(Y, hb).multiply(rot(Z, -LEAN * s)); const flat = abs(V(1, 0, 0).applyQuaternion(rest.q).y) > 0.97, [ra, rb] = soles(rest.p, flat ? rest.q.clone().slerp(this.qUp, 0.12) : rest.q, rest.steer); /* a wheel that lies flat has no lowest point */ this.o = V(clamp(ra.x, -room.x, room.x), 0, clamp(ra.z, -room.z, room.z)); this.low = min(ra.y, rb.y); this.steerUp = (6 * s * PI) / 180;
        this.turn0 = this.turn1 = undefined; this._rider(hipsAt, go, fwd, left, a, exit, seen, r, room, E, whole); return T.bad;
      }; if (!seen?.kept) return lay(null, true); lay(null, false); return lay(new Shove(ghost, this.run + 0.5, E.push), true);
    };
    const own = { ...USUAL, ...FALLS[r.link ? r.link.to : r.id]?.[how === 'stall' ? 'side' : how] }; let best = null, last = null; for (const [i, c] of [own, { ...own, flip: 1 - own.flip }, { turn: -130, lift: 0.2, out: 1.4 }, { spin: 2, lift: 0.2, hop: 1.5, out: 1.5, push: 3, flip: 1 - own.flip }, { turn: 130, lift: 0.2, out: 1.4 }, { spin: 2, lift: 0.2, hop: 1.5, out: 1.5, push: 3 }, { spin: 3, lift: 0.1, hop: 1.2, out: 1.7, push: 4, turn: 50 }, { spin: 3, lift: 0.1, hop: 1.2, out: 1.7, push: 4, turn: -50, flip: 1 - own.flip }].entries()) { if ((i > 3 && best[0] < 0.3) || (i > 5 && best[0] < 0.6) /* the last two only when the bike still does not lie down */) break; const E = { ...USUAL, flip: own.flip, ...c }; last = E; const bad = attempt(E); if (!best || bad < best[0] - 0.02) best = [bad, E]; if (best[0] < 0.15 || !seen?.kept) break; } if (best[1] !== last) attempt(best[1]); this.bad = best[0]; this.t = 0;
  }
  /** The bike at time t. */
  bike(t) {
    if (t < this.lift) { const x = min(this.path.length - 1, t * FPS), i = Math.floor(x), a = this.path[i], b = this.path[min(this.path.length - 1, i + 1)], f = x - i; return { p: a.p.clone().lerp(b.p, f), q: a.q.clone().slerp(b.q, f), steer: lerp(a.steer, b.steer, f), F: lerp(a.F, b.F, f), R: lerp(a.R, b.R, f), v: lerp(a.v, b.v, f) }; }
    const e = this.rest, u0 = clamp((t - this.lift) / (this.up - 0.06 - this.lift), 0, 1), u = u0 ** 1.5 * (2.5 - 1.5 * u0), q = e.q.clone().slerp(this.qUp, u), steer = lerp(e.steer, this.steerUp, smooth(0, 0.8, u)), p = V(); q.multiply(rot(Z, -this.side * 0.05 * bumpy((t - this.up + 0.2) / 0.2))); const [a, b] = soles(p, q, steer); const on = smooth(0, 0.3, u); /* from where it lies to the place on its wheels, never at once */ p.set(lerp(e.p.x, this.o.x - a.x, on), 0, lerp(e.p.z, this.o.z - a.z, on)); p.y = lerp(this.low, 0, smooth(0, 0.3, u)) - min(a.y, b.y); if (u < 0.3) p.y = max(p.y, -min(a.y, b.y)); return { p, q, steer, F: e.F, R: e.R, v: 0 };
  }
  /** The place under the middle of one wheel. */
  ground(b, sup) { const p = V(0, R, sup === 'F' ? WB : 0).applyQuaternion(b.q).add(b.p); p.y = 0; return p; }
  _rider(hips, go, fwd, left, a, side, seen, r, room, E, whole) {
    const s = this.side, hb = this.h, N = FPS * 5, P = [], at = (x, z) => V(x, 0, z).applyAxisAngle(Y, hb).add(this.o), sx = 0.34 * cos(LEAN) + 0.835 * sin(LEAN), sy = 0.835 * cos(LEAN) - 0.34 * sin(LEAN), reach = at(0.30 * s, 0.54), D = 1 / FPS, V2 = V(go.x, 0, go.z).multiplyScalar(0.94).addScaledVector(fwd, 0.85 * a).addScaledVector(left, side * (a ? 0.75 : 1.25) * E.out).applyAxisAngle(Y, E.turn * side * PI / 180); let x = hips.x, z = hips.z, y = hips.y, vy = E.hop, face = this.face0, fv = 0, bend = null, bv = 0, state = 'run', land = 0.2, px = V2.x, pz = V2.z; const speed0 = hypot(V2.x, V2.z), back = abs(wrap(atan2(V2.x, V2.z) - face)) > 1.9; this.back = back; this.speed0 = speed0;
    const lying = whole ? outline(this.S, this.rest, r.crank) : []; this.way = null; this.leg = 0; const seg = (t) => { const b = this.bike(t), m = V(0, R, 0).applyQuaternion(b.q).add(b.p), n = V(0, R, WB).applyQuaternion(b.q).add(b.p), top = V(0, 0.8, 0.45).applyQuaternion(b.q).add(b.p); return [[m, n], [m, top], [n, top]]; }; this.lift = 99;
    const grip = (t) => { const b = this.bike(t), o = V(0, R, WB); return V(G.p[0] * s, G.p[1], G.p[2]).sub(o).applyQuaternion(rot(S, b.steer)).add(o).applyQuaternion(b.q).add(b.p); }, facing = (t) => { const g = grip(t); return atan2(g.x - x, g.z - z) - s * 0.22; }; // the hand on the bar stays in front of its own shoulder
    const old = this.ran, log = []; if (whole && old) { const i = max(Math.round(this.run * FPS) + 1, min(old.P.length - 1, Math.round(this.calm * FPS))); P.push(...old.P.slice(0, i)); ({ x, z, y, vy, face, fv, bend, bv, px, pz, state } = old.log[i - 1]); }
    for (let i = P.length; i < N; i++) {
      const t = i * D; let goal = 0.85, bg = 12, fg = face;
      if (state === 'run') { // slows down with every step
        const sp = hypot(px, pz), dec = t < land ? 0 : (2.3 + 0.55 * sp) * D, k = sp > dec ? (sp - dec) / sp : 0; px *= k; pz *= k; bg = this.how === 'front' ? 54 - 34 * smooth(0.4, 1.0, t) : this.how === 'back' ? 6 + 26 * bumpy(t / 0.85) : 38 - 22 * smooth(0.35, 0.95, t); fg = back || sp < 0.35 ? face : atan2(px, pz); goal = 0.74 + 0.11 * smooth(0.4, 0.9, t); if ((sp < 0.42 && t > 0.62) || t > 1.5) { state = 'wait'; this.run = t; }
      }
      if (state === 'wait') { px *= 0.82; pz *= 0.82; bg = 14; goal = 0.85; if (whole && t >= this.calm) state = 'walk'; else if (!whole && t > 2.3) break; }
      let want = whole ? 0 : 0.44 * smooth(0.06, 0.5, t) * (1 - smooth(this.run ?? 9, (this.run ?? 9) + 0.1, t));
      if (state === 'walk') { const o = V(x, 0, z).sub(this.o).applyAxisAngle(Y, -hb), way = (this.way ??= walkway(lying, x, z, reach.x, reach.z)); void o; while (this.leg < way.length - 1 && hypot(way[this.leg][0] - x, way[this.leg][1] - z) < 0.3) this.leg++; const wrong = this.leg < way.length - 1, by = { x: way[this.leg][0], z: way[this.leg][1] }; const d = hypot(reach.x - x, reach.z - z), dx = by.x - x, dz = by.z - z, turned = clamp(cos(wrap(atan2(dx, dz) - face)) * 1.2 - 0.1, 0.62, 1), far = wrong && d > 0.5 ? 3.3 : 2.7, sp = min(far, wrong ? far : d * 5) * turned, k = 1 - Math.exp(-9 * D), m = 1 / (hypot(dx, dz) || 1); px += (dx * m * sp - px) * k; pz += (dz * m * sp - pz) * k; const toBike = (this.turn1 ??= (() => { const b = this.rest, o = V(0, R, WB), g = V(G.p[0] * s, G.p[1], G.p[2]).sub(o).applyQuaternion(rot(S, b.steer)).add(o).applyQuaternion(b.q).add(b.p); return atan2(g.x - reach.x, g.z - reach.z) - s * 0.22; })()), rel = wrap(atan2(dx, dz) - toBike), ar = abs(rel), lim = lerp(0.9, 1.9, smooth(0.9, 1.8, d)); const off = Math.sign(rel) * min(ar, lim) * min(1, (PI - ar) / 1.2) * smooth(0.3, 0.6, d); this.turn0 ??= [-1, 0, 1].map((n) => face + wrap(toBike - face) + n * 2 * PI).sort((p, q) => sweep(face, p, off) - sweep(face, q, off))[0]; /* the bike stays in view: a step sideways or back instead of a turn right round */ fg = this.turn0 + off; want = 0; goal = 0.86 - 0.05 * smooth(0.5, 0.05, d); bg = 9 + 16 * smooth(0.5, 0.05, d); if ((d < 0.09 && abs(wrap(face - toBike)) < 0.6) || t - this.run > 2.4) { state = 'take'; this.at = t; } }
      if (state === 'take') { const u = t - this.at; px *= 0.8; pz *= 0.8; x = lerp(x, reach.x, 0.12); z = lerp(z, reach.z, 0.12); fg = facing(t); goal = lerp(0.81, 0.64, smooth(0, 0.22, u)); bg = lerp(25, 72, smooth(0, 0.24, u)); want = 0; if (u > 0.42 && t * FPS >= this.path.length - 1) { state = 'lift'; this.lift = t; this.up = t + 0.64; this.end = this.up + MOUNT; } }
      if (state === 'lift') { const u = smooth(0.08, 0.60, t - this.lift), q = 0.17 * bumpy((t - this.lift) / 0.64), g = at((lerp(0.30, sx, u) + q) * s, lerp(0.54, 0.34, u) - q * 0.4); px = pz = 0; x = g.x; z = g.z; { const f = facing(t), e = hb + (2 * s * PI) / 180; fg = f + wrap(e - f) * smooth(0.40, 0.62, t - this.lift); } goal = lerp(0.64, sy, u) - 0.03 * bumpy((t - this.lift) / 0.25); bg = lerp(72, 15, smooth(0, 0.42, t - this.lift)); want = 0; }
      x += px * D; z += pz * D; if (want > 0) for (const [m, n] of seg(t)) { const [cx, cz] = toSeg(x, z, m, n); let dx = x - cx, dz = z - cz; const d = hypot(dx, dz); if (d < want) { if (d < 0.05) { dx = left.x * side; dz = left.z * side; } else { dx /= d; dz /= d; } const e = min(want - d, 2.6 * D); x += dx * e; z += dz * e; } }
      x = clamp(x, -room.x - 0.4, room.x + 0.4); z = clamp(z, -room.z - 0.4, room.z + 0.4);
      if (t < land) { vy -= 9.81 * D; y += vy * D; } else { vy += (150 * (goal - y) - 19 * vy) * D; y = max(0.5, y + vy * D); }
      const turn = state === 'walk' ? fg - face : wrap(fg - face); fv += (clamp(turn * 10, -9.5, 9.5) - fv) * (1 - Math.exp(-14 * D)); face += fv * D; bend ??= bg * 0.6; const soft = state === 'run' ? 1 : 0.55; bv += (120 * soft * (bg - bend) - 20 * sqrt(soft) * bv) * D; bend += bv * D; P.push({ x, z, y, face, bend, v: hypot(px, pz), vx: px, vz: pz }); log.push({ x, z, y, vy, face, fv, bend, bv, px, pz, state }); if (state === 'lift' && t >= this.up) break;
    }
    this.P = P; if (!whole) { this.ran = { P, log }; this.at = this.up = 99; } const get = (t) => P[clamp(Math.round(t * FPS), 0, P.length - 1)];
    // feet: down from the pegs one after the other, then a step whenever a foot is no longer where the body needs it
    const steps = (this.steps = []), sf = this.side, end = { L: at(...(sf > 0 ? [0.42, 0.44] : [-0.24, 0.14])), R: at(...(sf > 0 ? [0.24, 0.14] : [-0.42, 0.44])) }, foot = {}; for (const k of 'LR') { const p = seen ? seen.feet[k].clone() : V(hips.x, 0.35, hips.z).addScaledVector(V(cos(this.face0), 0, -sin(this.face0)), 0.1 * SIDE[k]); foot[k] = { p, yaw: this.face0 }; }
    const ideal = (k, t) => { if (t > this.lift + 0.12) return { p: end[k].clone(), yaw: hb }; const g = get(t + 0.05), l = 0.105 * SIDE[k], c = 0.03 + 0.02 * g.v; return { p: V(g.x + cos(g.face) * l + sin(g.face) * c + g.vx * 0.12, 0, g.z - sin(g.face) * l + cos(g.face) * c + g.vz * 0.12), yaw: g.face }; }, lines = new Map(), seenAt = (t) => { const n = Math.round(t * 20); if (t >= (this.path.length - 1) / FPS && t < this.lift) return lying; if (!lines.has(n)) lines.set(n, outline(this.S, this.bike(t), r.crank)); return lines.get(n); }, step = (k, t0, t1) => {
      const i = ideal(k, t1), f = foot[k], v = get(t1).v, rest = t1 < this.lift ? seenAt(t1) : null; if (rest) for (let n = 0; n < 8; n++) { const [m, nx, nz] = clear(rest, i.p.x, i.p.z, 0.42); if (m > 0.125) break; i.p.x += nx * (0.128 - m); i.p.z += nz * (0.128 - m); } // the foot comes down beside the tubes
      let up = 0.05 + 0.055 * min(1.6, v) + (t0 < 0.2 ? E.lift : 0); for (let u = 0.14; u < 0.9; u += 0.12) { const e = u * u * (3 - 2 * u), x = lerp(f.p.x, i.p.x, e), z = lerp(f.p.z, i.p.z, e); for (const b of seenAt(lerp(t0, t1, u))) { if (b[5] > 0.45 || clear([b], x, z)[0] > 0.06) continue; up = max(up, min(0.42, (min(b[6], 0.4) + 0.05 - (t0 ? 0 : lerp(f.p.y, 0, u ** 1.6))) / sin(PI * u) ** 0.9)); } } // and goes over them on its way
      steps.push({ k, t0, t1, a: f.p.clone(), b: i.p.clone(), ya: f.yaw, yb: f.yaw + wrap(i.yaw - f.yaw), up, v }); foot[k] = { p: i.p, yaw: i.yaw }; };
    const lead = cos(this.face0) * left.x * side - sin(this.face0) * left.z * side > 0 ? 'L' : 'R', other = lead === 'L' ? 'R' : 'L'; step(lead, 0, 0.21); step(other, 0.13, 0.42); let t = 0.4, next = lead, idle = 0; const last = whole ? this.up - 0.02 : 2.3;
    while (t < last) { const v = get(t).v, dur = lerp(0.29, 0.2, clamp(v / 2.2, 0, 1)), far = (k) => { const i = ideal(k, min(last, t + dur)); return foot[k].p.distanceTo(i.p) + 0.22 * abs(wrap(i.yaw - foot[k].yaw)); }; const near = t > this.lift ? 0.04 : 0.15; if (far(next) > near) { step(next, t, min(t + dur, last + 0.02)); t += dur * (v > 1.5 ? 0.9 : 1.0); next = next === 'L' ? 'R' : 'L'; idle = 0; } else if (idle === 0 && far(next === 'L' ? 'R' : 'L') > near) { next = next === 'L' ? 'R' : 'L'; idle = 1; } else { t += D; idle = 0; } }
    this.feet = Object.fromEntries(['L', 'R'].map((k) => [k, steps.filter((q) => q.k === k)])); this.events = [...this.hits.map((e) => ({ ...e, type: 'hit' })), ...steps.map((q) => ({ t: q.t1, type: 'step', k: q.v, p: [q.b.x, 0, q.b.z] }))].sort((m, n) => m.t - n.t); this.done = 0;
  }
  /** The rider at time t: hips, where the body faces, how far it bends. */
  body(t) { const x = clamp(t * FPS, 0, this.P.length - 1), i = Math.floor(x), a = this.P[i], b = this.P[min(this.P.length - 1, i + 1)], f = x - i, o = {}; for (const k in a) o[k] = lerp(a[k], b[k], f); return o; }
  /** A foot at time t: the point under its ball, how it is turned (yaw, and heel up in degrees), whether it stands, and how far through the step. */
  foot(k, t) {
    const L = this.feet[k]; let q = L[0]; for (const e of L) if (e.t0 <= t) q = e; const u = clamp((t - q.t0) / (q.t1 - q.t0), 0, 1), e = u * u * (3 - 2 * u), p = q.a.clone().lerp(q.b, e), first = q === L[0]; p.y = first ? lerp(q.a.y, 0.002, u ** 1.6) : 0.002 + q.up * sin(PI * u) ** 0.9; const n = L[L.indexOf(q) + 1], wait = n ? smooth(n.t0 - 0.13, n.t0, t) * min(1, q.v + 0.3) : 0;
    return { p, yaw: lerp(q.ya, q.yb, e), heel: u < 1 ? (first ? 14 * (1 - u) : 34 * sin(PI * min(1, u * 1.25)) - 10 * smooth(0.6, 0.95, u) * (1 - smooth(0.95, 1, u))) : 30 * wait, stands: u >= 1, u };
  }
}
function bumpy(x) { return sin(PI * clamp(x, 0, 1)); }
