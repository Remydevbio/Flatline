// Do the volumes in src/sim/solid.js cover every part the shop has? node tools/dev/fit.mjs. For every shape: how far its points stand out of the volumes, in cm.
import { readFileSync, readdirSync } from 'node:fs'; import { BIKE_PARTS } from '../../src/sim/solid.js'; const at = (f) => new URL(`../../${f}`, import.meta.url), BIKE = JSON.parse(readFileSync(at('src/data/bike.json')));
const cone = (p, a, ra, c, rc) => { const e = c.map((v, i) => v - a[i]), q = e.reduce((s, v) => s + v * v, 0), t = Math.min(1, Math.max(0, p.reduce((s, v, i) => s + (v - a[i]) * e[i], 0) / q)); return Math.hypot(...p.map((v, i) => v - a[i] - e[i] * t)) - ra - (rc - ra) * t; };
/** A wheel: tyre and the flat cone of spokes and hub, as in `Solid`. */
const wheel = (q) => { const h = Math.abs(q[0]), r = Math.hypot(q[1], q[2]); return Math.min(Math.hypot(r - BIKE.R + 0.0222, h) - 0.0222, r < 0.21 ? h - (r < 0.19 ? 0.03 - (0.0225 * r) / 0.19 : 0.0165) : 9); };
/** Which moving part a piece belongs to. Pegs are checked on both wheels. */
const ON = { frame: ['frame'], seat: ['frame'], fork: ['steer'], stem: ['steer'], bars: ['steer'], grips: ['steer'], crank: ['crank'], sprocket: ['crank'], tyre: ['wheelF'], peg: ['steer', 'frame'] };
/** Every piece of every shape: its points and how far each stands out of the volumes, in cm. */
export function points() {
  const all = [], dir = at('public/assets/models/bike/'); for (const file of readdirSync(dir).sort()) { const slot = file.split('-')[0]; if (slot === 'link') continue; const b = readFileSync(new URL(file, dir)), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)), start = 28 + l;
    for (const n of j.nodes) { if (n.mesh === undefined) continue; for (const on of ON[slot] ?? [n.name.split('.')[0]]) for (const side of slot === 'peg' ? [1, -1] : [1]) { const parts = BIKE_PARTS.filter((x) => x[1] === on), up = slot === 'peg' && on === 'frame' ? BIKE.R : 0, pts = [];
      for (const p of j.meshes[n.mesh].primitives) { const a = j.accessors[p.attributes.POSITION], v = j.bufferViews[a.bufferView], o = b.byteOffset + start + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), f = new Float32Array(b.buffer.slice(o, o + a.count * 12)); for (let i = 0; i < f.length; i += 3) pts.push([f[i] * side, f[i + 1] + up, f[i + 2] * side]); }
      all.push({ file, name: n.name.split('.')[0], on, pts, out: pts.map((q) => 100 * Math.min(...parts.map(([, , x, ra, y, rb]) => (x ? cone(q, x, ra, y, rb) : wheel(q))))) }); } } } return all;
}
export const fit = () => points().map(({ file, name, on, out }) => { const s = [...out].sort((x, y) => x - y), at2 = (k) => +s[Math.floor(k * (s.length - 1))].toFixed(2); return { name: `${file.replace('.glb', '')} ${name} on ${on}`, points: s.length, half: at2(0.5), p95: at2(0.95), most: at2(1) }; });
if (process.argv[1]?.endsWith('fit.mjs')) console.table(fit());
