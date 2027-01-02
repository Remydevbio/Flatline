import { STANCES, link, partsOf } from '../data/tricks.js';
import { Fall, LEAN } from './fall.js';

/**
 * The ride itself, without DOM or drawing. Fixed steps of 1/120 s; the same inputs give the same run.
 *
 * One wheel carries everything. `x, z` is where it touches the floor, `h` its heading, `v` the speed along it (negative: backwards), `w` how
 * fast it turns. `a` (fore and aft) and `b` (sideways) say how far the rider is out of balance: 0 is perfect, 1 is a foot on the floor.
 */
export const DT = 1 / 120, WB = 0.893;
const { sin, cos, abs, min, max, sign, floor, ceil, PI, hypot } = Math, clamp = (x, a, b) => min(b, max(a, x)), ease = (t) => t * t * (3 - 2 * t), approach = (x, to, step) => x + clamp(to - x, -step, step), damp = (x, to, k, dt) => to + (x - to) * Math.exp(-k * dt);
const smoothUp = (F) => clamp((F.t - F.up - 0.25) / 0.3, 0, 1);
export const wrap = (a) => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
/** How far a foot moves with the tyre in one stroke, in metres. */
export const STROKE = 0.163;
/** Half size of the plaza the rider can use, and what stands on it (circles: x, z, radius). */
export const FLOOR = { x: 17, z: 11 };
const tyre = (S) => S.feet.some((f) => f === 'TF' || f === 'TR');
/** From 0 to 1 at an even rate, with soft ends: how a foot brakes or pushes a wheel. */
const haul = (x) => { const k = 0.3, m = 1 / (1 - k); x = clamp(x, 0, 1); return x < k ? (m * x * x) / (2 * k) : x > 1 - k ? 1 - (m * (1 - x) ** 2) / (2 * k) : m * (x - k / 2); };
/**
 * A move after which the bike rolls the other way. Nothing changes direction by itself: the wheel is slowed down, stands still for a moment, and a foot
 * on the tyre pushes it off again. The faster it comes in, the longer that takes; the way out is only as fast as the push.
 *   on, stop, go, off   parts of the move: braking starts, the wheel stands, the push starts, the push is over
 *   foot                'in' the foot stays on the tyre afterwards, 'out' it was there before, 'stay' both, 'via' it only comes by
 */
export function reversal(l, v0) {
  const A = STANCES[l.from], B = STANCES[l.to]; if (A.roll === B.roll) return null; const a = tyre(A), b = tyre(B), foot = a && b ? 'stay' : b ? 'in' : a ? 'out' : 'via', [lo, mid] = B.v, v1 = B.diff ? lo + 0.62 * (mid - lo) : 1.45, feet = !B.diff ? 0.52 : foot === 'out' ? (A.feet.every((f, i) => f !== B.feet[i]) ? 0.6 : 0.38) : foot === 'via' ? 0.3 : 0.12;
  const lead = l.lead ?? (foot === 'in' || A.sup === 'B' ? 0.2 : foot === 'via' ? 0.16 : 0.06), slow = clamp(v0 / 3.4, 0.4, 1.05), wait = 0.06, push = clamp(v1 / 2.7, 0.34, 0.5), sum = lead + slow + wait + push + feet, time = max(l.time, sum), k = 1 / sum;
  return { time, foot, v0, v1, from: A.roll, to: B.roll, wheel: B.sup === 'F' || (B.sup === 'B' && A.sup === 'F') ? 'TF' : 'TR', on: lead * k, stop: (lead + slow) * k, go: (lead + slow + wait) * k, off: (lead + slow + wait + push) * k, d: 0, braking: false, pushing: false, boost: 0 };
}
/** Repeats of a trick within one combo are worth less and less. */
const FADE = [1, 0.6, 0.35, 0.2, 0.1];
/** The side one is not used to is harder, so it is worth a little more. It also counts as a trick of its own. */
const SWITCH = 1.15;

export class Rider {
  constructor(o = {}) { this.assist = o.assist ?? 0.7; /** the side the rider is used to: 1 stands on the left foot */ this.foot = o.mirror ?? 1; this.events = []; this.seed = o.seed ?? 7; this.reset(); }
  reset(x = 0, z = -7, h = 0) {
    Object.assign(this, { mirror: this.foot, then: null, other: false, l1used: false, x, z, h, v: 1.6, speed: 1.6, w: 0, sup: 'R', id: 'ride', from: null, link: null, t: 0, time: 0, a: 0, ad: 0, b: 0, bd: 0, crank: 0, spin: 0, roll: { F: 0, R: 0 }, down: 0, lean: 0, tuck: 0, off: [0, 0], kickT: 9, kickN: 0, rhythm: 0, combo: null, hold: 0, holdAll: 0, still: 0, steer: 0, pitchAdd: 0, sway: 0, score: 0, best: 0, touches: 0, wobble: 0, brake: 0, bars: 0, frame: 0, queue: null, rev: null, fall: null, shown: null, catchT: -1, stomp: 0, style: 0, pedalled: false, rest: 0 });
  }
  rand() { let t = (this.seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  get stance() { return STANCES[this.id]; }
  /** On one wheel and not in the middle of a move. */
  get trick() { return !this.link && this.stance.diff > 0; }
  /** 0 to 1 through the current move. */
  get part() { return this.link ? clamp(this.t / this.link.time, 0, 1) : 1; }
  /** Where the rolling wheel points: in some moves the whole bike swings round it and back. */
  get way() { const L = this.link; return this.h + (L?.swing ? (L.swing * PI / 180) * this.mirror * sin(PI * this.part) ** 2 : 0); }
  /** Which way the bike is turning while it rolls on both wheels: 1 left, -1 right, 0 (nearly) straight on. A trick goes round the same way. */
  get lead() { return abs(this.w) > 0.3 ? sign(this.w) : 0; }
  /** Not the side the rider is used to. */
  get switched() { return this.mirror !== this.foot; }
  named(n) { return this.switched ? `Switch ${n}` : n; }
  /** The side a move is done on. It is chosen when a trick starts from both wheels and stays until the next time: the way the bike turns already, or the usual side when it goes straight on. `other` (L1) takes the opposite one. */
  sideOf(l) { const B = STANCES[l.to]; if (STANCES[l.from].sup !== 'B' || l.to === 'pegs' && l.from !== 'pegs') return this.mirror; const own = this.lead ? this.lead * (sign(B.turn) || -1) : this.foot; return this.other ? -own : own; }
  emit(type, d = {}) { this.events.push({ type, ...d }); }

  /** Starts the move that belongs to a button. False if there is none from here. */
  go(btn) {
    if (this.down > 0) return false;
    if (this.link) { const left = this.link.time - this.t; if (this.link.free && btn[0] === this.link.btn[0] && left < 0.3) { if (this.catchT < 0) { this.catchT = left; } return true; } this.queue = { btn, t: 0.35 }; return false; }
    const l = link(this.id, btn); if (!l) return false;
    if (l.to !== 'ride' && l.to !== 'pegs' && STANCES[l.to].diff && abs(this.v) < 0.45) { this.emit('slow'); return false; }
    const A = STANCES[l.from], B = STANCES[l.to], [first, then = null] = partsOf(l); this.then = then; this.mirror = this.sideOf(l); this.l1used = this.other; this._part(first); this.catchT = -1; this.stomp = 0; this.clean = 1 - max(abs(this.a), abs(this.b)); this.flip = A.roll !== B.roll || A.sup !== B.sup && A.sup !== 'B' && B.sup !== 'B';
    if (!this.combo && (B.diff > 0 || l.pts > 0)) this.combo = { points: 0, count: 0, names: [], uses: {}, mult: 1, t: 0, clean: 0 };
    // the front wheel takes over at once when it leaves from both wheels
    if (A.sup === 'B' && (B.sup === 'F' || l.frame)) this.swap('F'); this.emit('move', { link: l }); return true;
  }
  /** Changes the wheel that carries the bike. Both are on the floor at this moment, so nothing jumps. */
  swap(to) {
    if (this.sup === to) return; const s = to === 'F' ? 1 : -1, h = this.way; this.x += sin(h) * WB * s; this.z += cos(h) * WB * s; if (to === 'F') this.h += this.steer; /* from now on the heading is that of the fork: in a curve it points elsewhere than the frame */ this.sup = to; this.emit('touch', { wheel: to });
  }
  /** One step. i: { lx, ly, rx, ry, l1, r1, l2, r2 } with sticks from -1 to 1 (up and right positive). */
  step(i, dt = DT) {
    this.other = !!i.l1 && this.stance.diff === 0; if (!i.l1) this.l1used = false; this.time += dt; if (this.down > 0) { this._down(dt); return; }
    if (this.queue && (this.queue.t -= dt) <= 0) this.queue = null;
    const S = this.stance, M = this.mirror, mix = this.link ? ease(this.part) : 1, L = this.link, B = L ? STANCES[L.to] : S, diff = S.diff + ((B.diff || 0) - S.diff) * mix, one = L ? (S.diff > 0 ? 1 - mix : 0) + (B.diff > 0 ? mix : 0) : S.diff > 0 ? 1 : 0;
    this.one = one; this._speed(i, dt, S, B, mix); this._turn(i, dt, S, B, mix, one, M); this._balance(i, dt, S, B, mix, one, diff);
    const d = this.v * dt, way = this.way; this.x += sin(way) * d; this.z += cos(way) * d; this.h += this.w * dt; this.roll[this.sup] += d / 0.246; if (one < 0.5) this.roll[this.sup === 'F' ? 'R' : 'F'] += d / 0.246; else { const k = this.sup === 'F' ? 'R' : 'F'; this.spare = damp(this.spare ?? 0, 0, 0.5, dt); this.roll[k] += this.spare * dt; } if (one < 0.5) this.spare = this.v / 0.246;
    if (L && S.kick === 'pedal') this.crank += clamp(damp(this.crank, Math.round(this.crank / PI) * PI, 16, dt) - this.crank, -7 * dt, 7 * dt); // the pedals come level before anything else, as fast as feet can follow
    this._edge(); const tap = (i.r2 ?? 0) > 0.45; if (L?.again && tap && !this.tapped && L.time - this.t < 0.55) { this.queue = { btn: L.btn, t: 0.6 }; this.speed = max(this.speed, min(this.speed + 0.35, B.v[1])); this.emit('kick', { beat: 1, scuff: true }); } this.tapped = tap; if (L) { this.t += dt; this._during(L); if (this.t >= L.time) this._land(L); } else this._score(dt, S);
    if (S.close && !L) { if ((i.r2 ?? 0) > 0.2) { this.pedalled = true; this.rest = 0; } else if (this.pedalled && (this.rest += dt) > 0.9) this.go('s'); } else { this.pedalled = false; this.rest = 0; } // a Wheelie is pedalled: whoever stops stands up into the Manual
    this.off[0] = damp(this.off[0], i.l1 && !this.l1used && one > 0.6 && !L ? 1 : 0, 9, dt); this.off[1] = damp(this.off[1], i.r1 && this.r1held > 0.28 && one > 0.6 && !L ? 1 : 0, 9, dt); this.r1held = i.r1 ? (this.r1held ?? 0) + dt : 0;
  }
  _speed(i, dt, S, B, mix) {
    if (this.rev && this.link) return this._reverse(i, dt);
    const k = this.link ? B : S, r2 = i.r2 ?? 0, l2 = i.l2 ?? 0, [lo, mid, hi] = k.v; let s = this.speed;
    if (S.kick === 'pedal' && !this.link) {
      const up = S.diff > 0 ? 0 : i.ly ?? 0 /* on one wheel the stick is for balance only */, go = max(r2, up > 0.25 ? (up - 0.25) / 0.75 * 0.8 : 0), stop = S.diff ? 0 : max(l2, up < -0.35 ? (-up - 0.35) / 0.65 : 0); s += go * (2.8 * (1 - s / (hi * (0.55 + 0.45 * go)))) * dt; s -= stop * 4.2 * dt; this.brake = stop; this.crank += (go > 0.05 ? s / 0.246 / (25 / 9) : 0) * dt; this.pedal = damp(this.pedal ?? 0, go > 0.05 ? 1 : 0, 6, dt); s -= (0.12 + 0.02 * s * s) * dt;
    } else {
      this.pedal = 0; this.brake = 0; this.kickT += dt; const down = r2 > 0.45;
      if (down && !this.r2was && !this.link) { // one push or scuff; the best moment is a beat of about 0.62 s
        const beat = clamp(1 - abs(this.kickT - 0.62) / 0.4, 0, 1), early = clamp(this.kickT / 0.34, 0, 1), g = (0.34 + 0.42 * beat) * early * (S.kick === 'scuff' ? 1.15 : 0.9) * clamp((hi - s) / (hi - mid), 0, 1.2); s += g; this.rhythm = beat > 0.4 ? min(8, this.rhythm + 1) : 0; this.ad += (this.rand() - 0.5) * 0.25 * (1 - beat); this.emit('kick', { beat, scuff: S.kick === 'scuff' }); this.kickT = 0; this.kickN++;
      } else if (S.kick === 'scuff' && !this.link && floor((this.kickT - 0.75) / 0.8) > floor((this.kickT - dt - 0.75) / 0.8)) s += 0.11 * clamp(1 - s / mid, 0, 1); // the light strokes in between do a little as well
      this.r2was = down; s -= (0.13 + 0.03 * s * s + 0.35 * this.tuck * 0.2) * dt;
    }
    s = max(0, s); if (this.link && s < lo * 1.1) s = min(lo * 1.1, s + dt * 0.8); // the jump into a trick brings a little speed along
    this.v = s * B.roll; this.speed = s;
  }
  /** Speed during a move that ends in the other direction. */
  _reverse(i, dt) {
    const R = this.rev, u = this.t / this.link.time; this.pedal = damp(this.pedal ?? 0, 0, 6, dt); this.brake = 0; if (u >= R.stop && (i.r2 ?? 0) > 0.45) R.boost = 1; // a push at the right moment (R2) gives more speed
    if (u >= R.on && !R.braking) { R.braking = true; this.emit('drag', { time: (R.stop - R.on) * this.link.time, v: R.v0 }); } if (u >= R.go && !R.pushing) { R.pushing = true; this.emit('kick', { beat: 0.7, scuff: true }); this.kickN++; }
    this.v = u < R.stop ? R.from * R.v0 * (1 - haul((u - R.on) / (R.stop - R.on))) : R.to * R.v1 * (1 + 0.2 * R.boost) * haul((u - R.go) / (R.off - R.go)); this.speed = abs(this.v); if (R.pushing) R.d += this.speed * dt; this.kickT = R.pushing && R.d > STROKE ? this.kickT + dt : 0.24;
  }
  _turn(i, dt, S, B, mix, one, M) {
    const lx = i.lx ?? 0; this.tuck = damp(this.tuck, one > 0.5 && !this.link ? (i.l2 ?? 0) : 0, 5, dt); let w;
    const road = clamp(this.speed / 1.2, 0, 1), ride = -lx * abs(lx) ** 0.3 * (1.9 - 0.16 * this.speed) * road; this.steer = damp(this.steer, one < 0.5 ? clamp(-lx * 0.62 / (1 + 0.18 * this.speed), -0.6, 0.6) : 0, 7, dt);
    // on one wheel the usual turn of the trick, tighter with the body pulled in (L2), wider or closer with the stick
    const T = (k) => k.turn * 2 * PI * M * clamp(this.speed / k.v[1], 0.15, 1.5), t = T(S) * (1 - mix) + T(B) * mix; w = t * (1 + 0.6 * this.tuck) - lx * (0.55 + abs(t) * 0.35);
    this.w = damp(this.w, ride * (1 - one) + w * one, one > 0.5 ? 4.5 : 8, dt);
  }
  _balance(i, dt, S, B, mix, one, diff) {
    if (one < 0.02) { this.a = damp(this.a, 0, 6, dt); this.b = damp(this.b, 0, 6, dt); this.ad = this.bd = 0; this.lean = damp(this.lean, clamp(this.w * this.v / 9.81, -0.5, 0.5), 7, dt); return; }
    const sh = (S.shake * (1 - mix) + B.shake * mix) || 1, [lo, mid] = (this.link ? B : S).v, need = max(0.4, lo * 1.35), slow = this.rev ? 0 : clamp((need - this.speed) / need, 0, 1), fast = clamp(this.speed / max(mid, 1) - 1.3, 0, 1), hands = this.off[0] + this.off[1], as = this.assist ** 3, free = this.link ? 0.45 : 1;
    // an upside-down pendulum: it runs away by itself, the stick pushes it back, the assist helps
    const k = (1.5 + 0.16 * diff) * sh * (this.rev ? 0.8 : 1) * (1 + slow * 1.6 + fast * 0.5 + hands * 0.42 + this.tuck * 0.35) * (1 - 0.45 * as), push = 3.6 + 0.8 * as, tire = min(1, this.hold / 14) * 0.5;
    this.gustT = (this.gustT ?? 0) - dt; if (this.gustT <= 0) { this.gustT = 0.35 + this.rand() * 0.6; const g = (0.55 + 0.09 * diff) * (1 + slow * 1.5 + hands * 0.35 + tire) * (1 - 0.62 * as); this.ga = (this.rand() - 0.5) * 2 * g; this.gb = (this.rand() - 0.5) * 2 * g; }
    const kp = as * (3.2 + 1.2 * as) * (1 - slow * 0.72), kd = 1.1 + as * 2.2; let ia = i.ly ?? 0, ib = i.lx ?? 0;
    this.ad += (k * this.a + this.ga * free - push * ia * -1 * (1 - as * 0.35) - kp * this.a - kd * this.ad) * dt; this.bd += (k * this.b * 0.9 + this.gb * free + push * 0.62 * ib * (1 - as * 0.55) - kp * this.b - kd * this.bd) * dt;
    this.a += this.ad * dt; this.b += this.bd * dt; this.wobble = damp(this.wobble, max(abs(this.a), abs(this.b)), 10, dt);
    this.lean = damp(this.lean, clamp(this.w * this.v / 9.81, -0.34, 0.34) * one, 6, dt); this.pitchAdd = damp(this.pitchAdd, (i.ry ?? 0) * 7 * one * (this.link ? 0 : 1), 6, dt); this.sway = damp(this.sway, (i.rx ?? 0) * 11 * one * (this.link ? 0 : 1), 6, dt);
    if (this.speed < lo * 0.35 && !this.link) this.still += dt; else this.still = max(0, this.still - dt * 2);
    if (max(abs(this.a), abs(this.b)) > 1 || this.still > 1.1) this.bail(this.still > 1.1 ? 'stall' : abs(this.a) > abs(this.b) ? (this.a > 0 ? 'front' : 'back') : 'side');
  }
  /** Starts a part of a move. Where the bike comes out rolling the other way, the wheel has to stop first. */
  _part(l) { this.rev = reversal(l, abs(this.v)); this.link = this.rev ? { ...l, time: this.rev.time } : l; this.t = 0; if (STANCES[l.to].kick === 'scuff' && !this.rev && l.from !== l.to) this.kickT = 0.75 + 0.8 * ceil(l.time / 0.8) - l.time + (l.free ? 0.15 : 0); /* the foot comes down where a stroke on the tyre begins, and a little later behind a frame that still swings */ }
  _during(L) {
    const p = this.part, A = STANCES[L.from], B = STANCES[L.to]; if (A.sup !== 'B' && B.sup !== 'B' && A.sup !== B.sup && p >= 0.5) this.swap(B.sup); if (L.free && !this.freed && p > 0.12) { this.freed = true; this.emit('throw', { link: L }); }
  }
  _land(L) {
    if (this.then) { const next = this.then; this.then = null; this.id = L.to; this.from = L.from; this._part(next); return; } // the second part of a move starts at once
    const B = STANCES[L.to], c = this.combo; this.freed = false; if (B.sup === 'B') this.swap('R'); this.sup = B.sup === 'B' ? 'R' : B.sup; this.h = this.h + 2 * PI * (L.whip * this.mirror); this.id = L.to; this.from = L.from; if (this.rev && B.kick !== 'scuff') this.kickT = 9; this.link = this.rev = null; this.hold = 0; this.t = 0; this.flip = false;
    const timing = this.catchT >= 0 ? clamp(1 - abs(this.catchT - 0.1) / 0.16, 0, 1) : 0; this.stomp = L.free ? timing : 0; if (L.free) { this.ad += (this.rand() - 0.5) * 0.5 * (1 - timing) * (1 - this.assist * 0.6); this.emit('catch', { link: L, perfect: timing > 0.6 }); }
    if (c && L.pts) { const name = this.named(L.name), n = (c.uses[name] = (c.uses[name] ?? 0) + 1), p = Math.round(L.pts * (this.switched ? SWITCH : 1) * (FADE[n - 1] ?? 0.05) * (0.55 + 0.45 * this.clean) * (1 + 0.5 * timing)); c.points += p; c.count++; c.clean += this.clean; c.mult = min(9.9, 1 + 0.25 * (Object.keys(c.uses).length - 1)); c.names.push(name); this.emit('trick', { name: L.name, full: name, points: p, perfect: timing > 0.6, id: L.to, move: L.from === L.to }); }
    if (!B.diff && c) { const total = Math.round(c.points * c.mult), good = this.wobble < 0.5; if (c.count) { const sum = { points: total, count: c.count, names: c.names, uses: c.uses, mult: c.mult, time: c.t, clean: c.clean / c.count, landed: good }; this.score += total; this.best = max(this.best, total); this.emit('bank', sum); } this.combo = null; this.holdAll = 0; }
    if (this.queue) { const q = this.queue; this.queue = null; this.go(q.btn); }
  }
  _score(dt, S) {
    if (!S.diff || !this.combo) return; this.hold += dt; this.holdAll += dt; const c = this.combo; c.t += dt; const u = c.uses[this.named(S.name)] ?? 1, calm = 1 - 0.6 * min(1, this.wobble), rate = S.diff * 9 * (this.switched ? SWITCH : 1) * calm * (1 + 0.6 * (this.off[0] + this.off[1]) + 0.35 * this.tuck) * (FADE[u - 1] ?? 0.05) * clamp(1.25 - this.hold / 8, 0.12, 1); c.points += rate * dt; this.style += (this.off[0] + this.off[1] + this.tuck) * dt;
    if (S.diff) { c.held ??= {}; c.held[S.name] = (c.held[S.name] ?? 0) + dt; }
  }
  /** The floor ends at the sea wall and the benches: the bike turns away softly before that. */
  _edge() {
    const m = 1.6, px = FLOOR.x - abs(this.x), pz = FLOOR.z - abs(this.z); if (px > m && pz > m) return; const nx = px < m ? -sign(this.x) * (1 - max(0, px) / m) : 0, nz = pz < m ? -sign(this.z) * (1 - max(0, pz) / m) : 0, dir = sign(this.v || 1), tx = sin(this.h) * dir, tz = cos(this.h) * dir, into = -(tx * nx + tz * nz);
    if (into > 0) { const side = sign(tz * nx - tx * nz) || 1; this.h += side * into * 0.075 * min(1, abs(this.v)); } this.x = clamp(this.x, -FLOOR.x, FLOOR.x); this.z = clamp(this.z, -FLOOR.z, FLOOR.z);
  }
  /** A foot on the floor: the combo is gone. What happens next is in sim/fall.js. */
  bail(how = 'side') {
    if (this.down > 0) return; this.fall = new Fall(this, how, FLOOR); this.down = this.fall.end; this.how = how; this.downV = this.v; this.downId = this.link ? this.link.to : this.id; this.touches++; this.then = null; const c = this.combo;
    this.emit('bail', { how, soft: this.fall.soft, lost: c ? Math.round(c.points * c.mult) : 0, sum: c?.count ? { fell: true, points: 0, count: c.count, names: c.names, uses: c.uses, mult: c.mult, time: c.t, clean: (c.clean / c.count) * 0.5 } : null }); this.combo = null; this.holdAll = 0; this.queue = null;
  }
  _down(dt) {
    const F = this.fall, was = F.t; this.down -= dt; F.t += dt; this.w = damp(this.w, 0, 4, dt);
    if (F.t < F.up) {
      if (F.soft) { this.v = damp(this.v, 0, 3.2, dt); this.lean = damp(this.lean, 0, 4, dt); this.x += sin(this.h) * this.v * dt; this.z += cos(this.h) * this.v * dt; this.roll[this.sup] += this.v * dt / 0.246; } else { const b = F.bike(F.t), p = F.ground(b, this.sup); this.v = b.v; this.x = p.x; this.z = p.z; while (F.events[F.done]?.t <= F.t) { const e = F.events[F.done++]; this.emit(e.type, e); } }
    } else {
      if (was < F.up) { if (!F.soft) { this.x = F.o.x; this.z = F.o.z; this.h = F.h; this.roll.F += F.rest.F; this.roll.R += F.rest.R; } else if (this.sup === 'F') { this.x -= sin(this.h) * WB; this.z -= cos(this.h) * WB; } this.sup = 'R'; this.id = 'ride'; this.link = this.rev = null; this.t = this.w = 0; if (!F.soft) this.lean = LEAN * F.side; this.a = this.ad = this.b = this.bd = 0; this.still = 0; this.one = 0; this.flip = this.freed = false; }
      this.lean = damp(this.lean, 0, F.soft ? 6 : 0.5 + 9 * smoothUp(F), dt); const u = clamp((F.t - F.up - 0.3) / (F.end - F.up - 0.3), 0, 1); this.v = 1.25 * ease(u); this.x += sin(this.h) * this.v * dt; this.z += cos(this.h) * this.v * dt; for (const k of 'FR') this.roll[k] += this.v * dt / 0.246; // the last foot pushes off
    }
    this.speed = abs(this.v); this.x = clamp(this.x, -FLOOR.x, FLOOR.x); this.z = clamp(this.z, -FLOOR.z, FLOOR.z); if (this.down <= 0) { this.down = 0; this.fall = null; this.v = this.speed = 1.25; this.emit('up'); }
  }
}
