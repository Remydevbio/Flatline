/** Finds out which picture a device can hold. Phones run their chip slowly as long as little is asked of it, so looking at the time of an easy picture says nothing: it has to be tried at full load. */
/** What `auto` can take on a computer. */
export const STEPS = [{ level: 'low', ratio: 1 }, { level: 'medium', ratio: 1.4 }, { level: 'high', ratio: 1.75 }, { level: 'high', ratio: 2.5 }, { level: 'ultra', ratio: 3 }];
/** And on a phone. Twice the density is as sharp as eyes can tell on a hand's width; more only makes it hot. */
export const PHONE = [{ level: 'low', ratio: 1 }, { level: 'medium', ratio: 1.25 }, { level: 'medium', ratio: 1.6 }, { level: 'high', ratio: 1.6 }, { level: 'high', ratio: 2 }];
export const steps = (touch) => (touch ? PHONE : STEPS);
/** Counts up when the steps change so much that old results are worth nothing. */
export const ROUND = 2;
/** Share of the time for a picture that may be used. The test takes seconds, and a phone slows down after minutes, when it is hot: half of it stays free. Full models only where hardly anything is asked of it. */
const ROOM = { phone: 0.5, computer: 0.78, full: 0.3 };
const SIXTY = 1000 / 60, median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** costs: milliseconds for one picture at each step (holes where nothing was tried), tick: milliseconds between two pictures of the screen. A fast screen is only worth it when the picture stays good, and on a phone only if the player asks for it: twice the pictures is twice the heat. full: even the full models would fit on a phone. */
export function choose(costs, tick, rate = 'auto', touch = false) {
  const room = touch ? ROOM.phone : ROOM.computer, best = (time) => costs.reduce((b, c, i) => (c > 0 && c <= time * room ? i : b), -1), calm = Math.max(0, best(Math.max(tick, SIXTY))), quick = best(tick), last = costs.length - 1, full = touch && rate !== 'screen' && costs[last] > 0 && costs[last] <= SIXTY * ROOM.full, out = (step, fast) => (touch ? { step, fast, full } : { step, fast }); if (tick > SIXTY * 0.8 || rate === '60') return out(calm, false); if (rate === 'screen') return out(Math.max(quick, Math.min(1, calm)), true); return quick >= 2 && !touch ? out(quick, true) : out(calm, false);
}
/** How many pictures of the screen go by for each one drawn. 120 becomes 60 and 144 becomes 72, but 90 stays: 45 would be too few. */
export const every = (tick, fast) => (fast ? 1 : Math.max(1, Math.floor(SIXTY / tick + 0.1)));
/** Shares of the sharpness that `auto` goes through before it takes a lower step. */
export const SCALES = [1, 0.9, 0.8, 0.7];
/**
 * Keeps the pictures steady while riding. A few late ones within seconds, long before it feels slow, and the picture gets a little less sharp; that is hard to see,
 * a picture that stutters is not. After a calm while it tries the sharper one again, each time later if that did not last.
 */
export class Steady {
  constructor() { this.i = 0; this.late = 0; this.calm = 0; this.rest = 2; this.patience = 30; this.tried = false; }
  get scale() { return SCALES[this.i]; }
  /** dt: seconds since the last picture, goal: seconds there should be. Returns 'less' or 'more' when `scale` has changed, 'step' when that is not enough, else null. */
  look(dt, goal) {
    if (this.rest > 0) { this.rest -= dt; return null; } const late = dt > goal * 1.5; this.late = Math.max(0, this.late - dt * 0.5) + (late ? 1 : 0); this.calm = late ? 0 : this.calm + dt;
    if (this.late >= 3) { this.late = this.calm = 0; this.rest = 2; if (this.tried) { this.patience = Math.min(480, this.patience * 2); this.tried = false; } if (this.i < SCALES.length - 1) { this.i++; return 'less'; } return 'step'; }
    if (this.calm > this.patience) { this.calm = 0; this.tried = this.i > 0; if (this.i > 0) { this.i--; this.rest = 2; return 'more'; } } return null;
  }
}
/** Waits until the graphics chip has finished everything. */
function done(renderer) {
  const { device, gl } = renderer.backend; if (device) return device.queue.onSubmittedWorkDone(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  return new Promise((ok) => { const c = new MessageChannel(), t0 = performance.now(); c.port1.onmessage = () => { if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t0 > 2000) { gl.deleteSync(s); c.port1.close(); ok(); } else c.port2.postMessage(0); }; c.port2.postMessage(0); });
}
async function cost(engine, draw) {
  // six pictures in a row: processor and graphics chip work side by side, as in the game, so the slower one decides, not the sum
  await engine.warm(); draw(); await done(engine.renderer); const run = async (ms) => { const t = [], end = performance.now() + ms; do { const a = performance.now(); for (let i = 0; i < 6; i++) draw(); await done(engine.renderer); t.push((performance.now() - a) / 6); } while (performance.now() < end || t.length < 3); return median(t); };
  await run(280); return run(260); // the chip needs a moment to speed up
}
/** Time between two pictures of the screen. */
export const ticks = (n = 16) => new Promise((ok) => { const t = []; const f = (now) => { t.push(now); if (t.length <= n) requestAnimationFrame(f); else ok(median(t.slice(1).map((x, i) => x - t[i]))); }; requestAnimationFrame(f); });
/** Tries steps upwards as long as they are quick enough, downwards if the first is too slow. trying(i) is called before each, in case the device gives up. */
export async function tune(engine, draw, { rate, touch, trying = () => {} }) {
  const list = steps(touch), tick = await ticks(), costs = Array(list.length).fill(0), size = (i) => `${list[i].level} ${Math.min(devicePixelRatio, list[i].ratio)}`, limit = Math.max(tick, SIXTY) * (touch ? ROOM.phone : ROOM.computer), go = async (i) => { trying(i); engine.step = i; engine.setQuality('auto'); return (costs[i] = +(await cost(engine, draw)).toFixed(1)); };
  let i = engine.step; if ((await go(i)) <= limit) { while (i + 1 < list.length) { i++; if (size(i) === size(i - 1)) { costs[i] = costs[i - 1]; continue; } if ((await go(i)) > limit) break; } } else while (i > 0 && (await go(--i)) > limit); trying(-1); return { tick: +tick.toFixed(1), costs };
}
