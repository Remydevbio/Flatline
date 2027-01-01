import { GPUTimer } from 'three/webgpu';
import { h } from './dom.js';

/** Counts pictures and measures the time they take, and shows it in a corner if the player wants to see it. */
export class Gauge {
  constructor(engine, root, shown) { this.engine = engine; this.shown = shown; this.box = h('div.gauge', { 'aria-hidden': 'true' }); root.append(this.box); this.timer = new GPUTimer(engine.renderer); engine.gauge = this; this.n = this.work = this.time = 0; this.gpu = null; this.last = []; this.open = false; }
  get on() { return this.shown() || this.look; }
  begin() { const on = this.on; this.box.hidden = !this.shown(); if (on && !this.open && this.n % 12 === 0) { this.open = this.timing = true; this.timer.begin(); } return performance.now(); }
  end(a, dt) {
    this.work += performance.now() - a; this.n++; this.time += dt; if (this.timing) { this.timing = false; this.timer.end().then((r) => { this.open = false; if (r?.delta > 0) { this.last.push(r.delta); if (this.last.length > 7) this.last.shift(); this.gpu = this.last.length > 2 ? [...this.last].sort((x, y) => x - y)[this.last.length >> 1] : null; } else if (!r) this.gpu = null; }, () => { this.timing = false; }); }
    if (this.time < 0.5) return; this.now = { rate: this.n / this.time, work: this.work / this.n, gpu: this.gpu }; this.n = this.work = this.time = 0; if (this.shown()) this.box.textContent = this.text(); this.look?.();
  }
  /** One short line: pictures a second, time of graphics chip and processor, size of the picture, what draws it. */
  text() { const { now: o, engine: e } = this; return o ? `${Math.round(o.rate)} fps, GPU ${o.gpu === null ? '?' : o.gpu.toFixed(1)} ms, CPU ${o.work.toFixed(1)} ms, ${e.pixels.join('x')}, ${e.backend}${e.gpu.under ? `/${e.gpu.under}` : ''}` : ''; }
}
