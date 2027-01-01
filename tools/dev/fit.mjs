// Do the volumes in src/sim/solid.js cover the bike that is drawn? node tools/dev/fit.mjs. For every part of the model: how far its points stand out of the volumes, in cm.
import { readFileSync } from 'node:fs'; import { BIKE_PARTS } from '../../src/sim/solid.js'; const at = (f) => new URL(`../../${f}`, import.meta.url), BIKE = JSON.parse(readFileSync(at('src/data/bike.json')));
const cone = (p, a, ra, c, rc) => { const e = c.map((v, i) => v - a[i]), q = e.reduce((s, v) => s + v * v, 0), t = Math.min(1, Math.max(0, p.reduce((s, v, i) => s + (v - a[i]) * e[i], 0) / q)); return Math.hypot(...p.map((v, i) => v - a[i] - e[i] * t)) - ra - (rc - ra) * t; };
/** A wheel: tyre and the flat cone of spokes and hub, as in `Solid`. */
const wheel = (q) => { const h = Math.abs(q[0]), r = Math.hypot(q[1], q[2]); return Math.min(Math.hypot(r - BIKE.R + 0.0222, h) - 0.0222, r < 0.21 ? h - (r < 0.19 ? 0.03 - (0.0225 * r) / 0.19 : 0.0165) : 9); };
export function fit() {
  const b = readFileSync(at('public/assets/models/bike.glb')), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)), start = 28 + l, out = [];
  for (const n of j.nodes) { const on = { pegFL: 'steer', pegFR: 'steer', pegRL: 'frame', pegRR: 'frame' }[n.name] ?? n.name, parts = BIKE_PARTS.filter((x) => x[1] === on); if (n.mesh === undefined || !parts.length) continue; const all = [];
    for (const p of j.meshes[n.mesh].primitives) { const a = j.accessors[p.attributes.POSITION], v = j.bufferViews[a.bufferView], o = b.byteOffset + start + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), f = new Float32Array(b.buffer.slice(o, o + a.count * 12)); for (let i = 0; i < f.length; i += 3) { const q = [f[i], f[i + 1] + (/^pegR/.test(n.name) ? BIKE.R : 0), f[i + 2]]; all.push(100 * Math.min(...parts.map(([, , x, ra, y, rb]) => (x ? cone(q, x, ra, y, rb) : wheel(q))))); } }
    all.sort((x, y) => x - y); const at2 = (k) => +all[Math.floor(k * (all.length - 1))].toFixed(2); out.push({ name: n.name, points: all.length, half: at2(0.5), p95: at2(0.95), most: at2(1) }); } return out;
}
if (process.argv[1]?.endsWith('fit.mjs')) console.table(fit());
