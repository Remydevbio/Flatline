import '@fontsource-variable/saira';
import './ui/style.css';
import { Engine, isTouch } from './render/engine.js';
import { World } from './render/world.js';
import { Game } from './game/game.js';
import { load, store } from './game/save.js';
import { Gauge } from './ui/gauge.js';
import { ROUND, choose, every, tune } from './render/tune.js';
import { built } from './data/shop.js';

const q = new URLSearchParams(location.search), boot = document.getElementById('boot'), root = document.getElementById('ui');
// The graphics device can die (driver reset, phone asleep). The page then starts again, with WebGL 2 if it was WebGPU. If that happens again within ten seconds, it says so instead. This works without storage, which some hosts forbid.
const read = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* no storage here */ } };
let leaving = false, dead = false; for (const n of ['beforeunload', 'pagehide']) addEventListener(n, () => { leaving = true; }); addEventListener('pageshow', () => { leaving = false; }); // leaving the page also ends the device
const lost = (backend) => { if (leaving) return; if (backend === 'WebGPU' && !(+read('flatline-trying') > 0)) write('flatline-webgl', '1'); if (performance.now() > 10000 || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return location.reload(); dead = true; boot.textContent = 'The graphics driver stopped. Please reload the page.'; document.body.append(boot); };
try {
  const save = load(), { set } = save, gl = q.has('webgl') || set.api === 'webgl' || read('flatline-webgl') === '1', quality = q.get('q') ?? set.quality;
  const engine = new Engine(); engine.onlost = lost; const t0 = performance.now(); await engine.init(document.getElementById('view'), quality, gl, { sharp: set.sharp, blur: set.blur });
  // the picture test was done before: start with what it found
  const api = engine.backend === 'WebGPU' ? 'webgpu' : 'webgl', key = `${engine.gpu.name} ${Math.round(screen.width * screen.height * devicePixelRatio ** 2 / 1e4)}`, decide = (o) => { const c = choose(o.costs, o.tick, set.rate, isTouch); engine.fast = c.fast; engine.easy = set.rate === 'auto'; if (c.step !== engine.step) { engine.step = c.step; if (engine.auto) engine.setQuality('auto'); } }; let known = save.tuned[api]; if (known?.key !== key) known = null; if (known) { engine.full = !!choose(known.costs, known.tick, set.rate, isTouch).full && known.full !== false; if (engine.auto) engine.setQuality('auto'); decide(known); } else { engine.fast = set.rate === 'screen' || (set.rate === 'auto' && !isTouch); engine.easy = set.rate === 'auto'; } await document.fonts.load('600 20px "Saira Variable"').catch(() => {});
  const world = new World(engine); await world.build((p) => { boot.textContent = `Loading ${Math.round(p * 100)} %`; }, q.get('place') ?? save.set.place, built(save.bike, save.bikes[save.bike])); const game = (window.game = new Game(engine, world, root)); game.loadMs = performance.now() - t0; game.home();
  if (!known && engine.auto && !document.hidden) { // first start on this device: find out what it can do, behind the loading screen. If the device gave up in the middle of it, the step before is good enough.
    boot.textContent = 'Testing what this device can do. Only this once.'; boot.className = 'full'; await new Promise((r) => setTimeout(r, 60)); const broke = +read('flatline-trying'); let o; engine.testing = true;
    if (broke > 0) { o = { tick: 1000 / 60, costs: Array.from({ length: 5 }, (_, i) => (i < broke ? 5 : 99)) }; write('flatline-trying', ''); } else o = await tune(engine, () => game.frame(1 / 60), { rate: set.rate, touch: isTouch, trying: (i) => write('flatline-trying', i < 0 ? '' : String(i)) });
    engine.testing = false; game.save.tuned[api] = { round: ROUND, key, ...o }; store(game.save); engine.step = -1; decide(o); await engine.warm(); game.home();
  } else write('flatline-trying', '');
  engine.onhard = () => { const o = game.save.tuned[api]; if (!engine.full || !o || o.full === false) return; o.full = false; store(game.save); }; // the full models were too much after all: light ones from the next start on
  if (read('flatline-show') === '1') { write('flatline-show', ''); game.screens.graphics(() => game.screens.home()); }
  if (q.has('mode')) game.start(q.get('mode')); if (!dead) boot.remove();
  const gauge = new Gauge(engine, root, () => game.save.set.gauge), gaps = []; let last = performance.now(), before = last;
  engine.renderer.setAnimationLoop((t) => {
    gaps.push(t - before); before = t; if (gaps.length >= 90) { engine.tick = Math.max(4, gaps.sort((a, b) => a - b)[18]); gaps.length = 0; } // how fast the screen is, also when pictures come late
    const n = every(engine.tick, engine.fast) * (isTouch && game.state === 'pause' && !gauge.look ? 3 : 1); /* a picture that stands still need not heat the phone */ if (n > 1 && t - last < (n - 0.4) * engine.tick) return; const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; if (game.stopped) return; const a = gauge.begin(); game.frame(game.fixed ?? dt); gauge.end(a, dt);
  });
} catch (e) { console.error(e); boot.textContent = 'This browser cannot show 3D graphics. Please update it, or turn on hardware acceleration.'; }
