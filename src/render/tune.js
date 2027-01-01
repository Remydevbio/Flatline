/** Finds out which picture a device can hold. Phones run their chip slowly as long as little is asked of it, so looking at the time of an easy picture says nothing: it has to be tried at full load. */
export const STEPS = [{ level: 'low', ratio: 1 }, { level: 'medium', ratio: 1.4 }, { level: 'high', ratio: 1.75 }, { level: 'high', ratio: 2.5 }, { level: 'ultra', ratio: 3 }];
/** Counts up when the steps change so much that old results are worth nothing. */
export const ROUND = 1;
const SIXTY = 1000 / 60, median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** costs: milliseconds for one picture at each step (holes where nothing was tried), tick: milliseconds between two pictures of the screen. Leaves room, more on a phone: it gets hot and slows down. A fast screen is only worth it when the picture stays good. */
export function choose(costs, tick, rate = 'auto', touch = false) {
  const room = touch ? 0.7 : 0.78, best = (time) => costs.reduce((b, c, i) => (c > 0 && c <= time * room ? i : b), -1), calm = Math.max(0, best(Math.max(tick, SIXTY))), quick = best(tick); if (tick > SIXTY * 0.8 || rate === '60') return { step: calm, fast: false }; if (rate === 'screen') return { step: Math.max(quick, Math.min(1, calm)), fast: true }; return quick >= 2 ? { step: quick, fast: true } : { step: calm, fast: false };
}
/** How many pictures of the screen go by for each one drawn. 120 becomes 60 and 144 becomes 72, but 90 stays: 45 would be too few. */
export const every = (tick, fast) => (fast ? 1 : Math.max(1, Math.floor(SIXTY / tick + 0.1)));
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
  const tick = await ticks(), costs = Array(STEPS.length).fill(0), size = (i) => `${STEPS[i].level} ${Math.min(devicePixelRatio, STEPS[i].ratio)}`, limit = Math.max(tick, SIXTY) * (touch ? 0.7 : 0.78), go = async (i) => { trying(i); engine.step = i; engine.setQuality('auto'); return (costs[i] = +(await cost(engine, draw)).toFixed(1)); };
  let i = engine.step; if ((await go(i)) <= limit) { while (i + 1 < STEPS.length) { i++; if (size(i) === size(i - 1)) { costs[i] = costs[i - 1]; continue; } if ((await go(i)) > limit) break; } } else while (i > 0 && (await go(--i)) > limit); trying(-1); return { tick: +tick.toFixed(1), costs };
}
