import { STANCES, linksFrom, timeOf } from '../data/tricks.js';
/** Rides by itself: behind the menus, and in the tests. `skill` 0 to 1 is how well it balances. */
export class Bot {
  constructor(o = {}) { this.skill = o.skill ?? 0.9; this.hold = o.hold ?? 2.6; this.seed = o.seed ?? 5; this.plan = o.plan ?? null; this.t = 0; this.wait = 1.2; this.out = { lx: 0, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0 }; this.beat = 0; this.done = 0; this.chain = 0; }
  rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  step(r, dt) {
    const o = this.out, S = r.stance, one = S.diff > 0; this.t += dt; this.wait -= dt; o.r2 = 0; o.l2 = 0; o.l1 = false; if (r.down) { this.wait = 2; this.chain = 0; return o; }
    if (!one) { const far = Math.hypot(r.x, r.z), home = Math.atan2(-r.x, -r.z), d = Math.atan2(Math.sin(home - r.h), Math.cos(home - r.h)); o.lx = far > 4.5 ? -Math.max(-1, Math.min(1, d * 1.6)) : -0.18; o.ly = 0; o.r2 = r.speed < 3 ? 0.8 : 0; if (S.kick === 'pump') o.r2 = (this.beat += dt) % 0.62 < 0.12 && r.speed < 2.4 ? 1 : 0; }
    else { const k = this.skill, n = (this.rand() - 0.5) * (1 - k) * 2.2; o.ly = Math.max(-1, Math.min(1, -(r.a * 3.4 + r.ad * 1.5) * k + n)); o.lx = Math.max(-1, Math.min(1, -(r.b * 3.4 + r.bd * 1.5) * k + n)); this.beat += dt; const due = this.beat % 0.62; o.r2 = S.kick === 'pedal' ? (r.speed < S.v[1] * 1.1 ? 0.7 : 0.25) : r.speed < S.v[1] * 1.02 && due < 0.12 ? 1 : 0; o.l2 = r.hold > 1 && r.speed > S.v[1] * 0.75 && Math.abs(S.turn) > 0.5 ? 0.5 : 0; o.l1 = r.hold > 1.2 && r.hold < 2 && S.diff < 5; }
    if (this.wait <= 0 && !r.link && r.speed > (one ? 0.9 : 1.8)) { const all = linksFrom(r.id).filter((l) => l.to !== r.id || one || this.plan), l = this._pick(all, r, one); if (!one && !this.plan) r.other = this.rand() < 0.3; if (l && r.go(l.btn)) { this.wait = timeOf(l) + this.hold * (0.7 + this.rand() * 0.6); this.last = l; } }
    return o;
  }
  _pick(all, r, one) {
    if (this.plan) { const n = this.plan[this.done]; if (!n) return all.find((l) => l.to === 'ride') ?? null; const l = all.find((x) => x.name === n || x.btn === n); if (l) this.done++; return l; }
    if (!one) { this.chain = 0; return all.filter((l) => STANCES[l.to].diff)[Math.floor(this.rand() * all.filter((l) => STANCES[l.to].diff).length)]; } this.chain++; const home = Math.abs(r.x) > 9 || Math.abs(r.z) > 6.5; if (this.chain > 4 + this.rand() * 3 || (home && this.chain > 2)) { const out = all.filter((l) => l.to === 'ride'); return out[Math.floor(this.rand() * out.length)]; } const more = all.filter((l) => l.to !== 'ride' && l !== this.last); return more[Math.floor(this.rand() * more.length)];
  }
}
