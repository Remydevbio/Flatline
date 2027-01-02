import { nextTo } from '../data/school.js';
/** Watches one lesson. Give it every step of the ride and every event; `now` is the step the player is at. */
export class Lesson {
  constructor(def) { this.def = def; this.i = 0; this.v = 0; this.done = false; this.tips = 0; }
  get now() { return this.def.steps[this.i] ?? null; }
  /** 0 to 1 within the current step. */
  get part() { const s = this.now; return !s ? 1 : s.n ? Math.min(1, this.v / s.n) : 0; }
  /** What the player should do now. In a practice it depends on where the rider is. */
  say(r) { const s = this.now, at = r.then?.to ?? r.link?.to ?? r.id, lost = s?.do === 'out' && this.def.trick && at === 'ride' && !r.combo; return !s ? '' : s.do === 'reach' || lost ? nextTo(this.def.trick, at) || 'Nearly there.' : s.say; }
  _next() { this.i++; this.v = 0; this.h = null; if (this.i >= this.def.steps.length) this.done = true; return true; }
  /** True when a step was finished. */
  step(r, dt) {
    const s = this.now; if (!s || r.down) { this.v = s && ['spin', 'hold', 'roll'].includes(s.do) ? 0 : this.v; return false; } const on = !r.link && (!s.id || r.id === s.id);
    switch (s.do) {
      case 'roll': this.v = r.speed > 1.8 ? this.v + dt : this.v; break;
      case 'turn': this.v += Math.abs(r.w * dt) / (2 * Math.PI); break;
      case 'stop': return r.speed < 0.15 ? this._next() : false;
      case 'reach': return on && r.id === s.id ? this._next() : false;
      case 'enter': return on && r.id === s.id && (!s.way || Math.sign(r.stance.turn * r.mirror) === s.way) && (!s.other || r.switched) ? this._next() : false;
      case 'hold': this.v = on ? this.v + dt : 0; break;
      case 'spin': this.v = !r.link && r.stance.diff ? this.v + Math.abs(r.w * dt) / (2 * Math.PI) : 0; break;
      case 'fast': this.v = Math.abs(r.w) / (2 * Math.PI); break;
      case 'free': this.v += Math.max(r.off[0], r.off[1]) > 0.6 ? dt : 0; break;
      default: return false;
    } return this.v >= s.n ? this._next() : false;
  }
  event(e) {
    const s = this.now; if (!s) return false; if (s.do === 'link' && e.type === 'trick' && e.name === s.name) return this._next(); if (s.do === 'beat' && e.type === 'kick' && e.beat > 0.4) { this.v++; return this.v >= s.n ? this._next() : false; } if (s.do === 'catch' && e.type === 'catch' && e.perfect) { this.v++; return this.v >= s.n ? this._next() : false; } if (s.do === 'out' && e.type === 'bank' && Object.keys(e.uses).length >= s.n) return this._next(); return false;
  }
}
