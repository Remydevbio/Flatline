import '@fontsource-variable/saira';
import './ui/style.css';
import { Engine } from './render/engine.js';
import { World } from './render/world.js';
import { Game } from './game/game.js';
import { load } from './game/save.js';
import { built } from './data/shop.js';

const q = new URLSearchParams(location.search), boot = document.getElementById('boot'), root = document.getElementById('ui');
// The graphics device can die (driver reset, phone asleep). The page then starts again, with WebGL 2 if it was WebGPU. If that happens again within ten seconds, it says so instead. This works without storage, which some hosts forbid.
const read = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* no storage here */ } };
let leaving = false, dead = false; for (const n of ['beforeunload', 'pagehide']) addEventListener(n, () => { leaving = true; }); addEventListener('pageshow', () => { leaving = false; }); // leaving the page also ends the device
const lost = (backend) => { if (leaving) return; if (backend === 'WebGPU') write('flatline-webgl', '1'); if (performance.now() > 10000 || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return location.reload(); dead = true; boot.textContent = 'The graphics driver stopped. Please reload the page.'; document.body.append(boot); };
try {
  const engine = new Engine(); engine.onlost = lost; const t0 = performance.now(); await engine.init(document.getElementById('view'), q.get('q') ?? load().set.quality, q.has('webgl') || read('flatline-webgl') === '1'); await document.fonts.load('600 20px "Saira Variable"').catch(() => {});
  const world = new World(engine), save = load(); await world.build((p) => { boot.textContent = `Loading ${Math.round(p * 100)} %`; }, q.get('place') ?? save.set.place, built(save.bike, save.bikes[save.bike])); const game = (window.game = new Game(engine, world, root)); game.loadMs = performance.now() - t0; game.home(); if (q.has('mode')) game.start(q.get('mode')); if (!dead) boot.remove();
  let last = performance.now(); engine.renderer.setAnimationLoop((t) => { const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; if (!game.stopped) game.frame(game.fixed ?? dt); });
} catch (e) { console.error(e); boot.textContent = 'This browser cannot show 3D graphics. Please update it, or turn on hardware acceleration.'; }
