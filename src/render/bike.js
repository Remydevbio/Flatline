import { THREE, bumps, loadGLB, loadTex, phys, shade, vnoise } from './lib.js';
import { float, fract, mix, normalView, positionLocal, positionViewDirection, smoothstep, texture, uv, vec3 } from 'three/tsl';
import BIKE from '../data/bike.json' with { type: 'json' };
import { MOVING } from './sky.js';

const { R } = BIKE, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** What the parts are made of. Colours come from the model, this adds what a plain colour cannot show. */
async function materials(g, q) {
  const [tc, tn] = await Promise.all([loadTex('tyre_c', { srgb: true }), loadTex('tyre_n')]), M = {};
  g.scene.traverse((o) => { if (!o.isMesh || M[o.material.name]) return; const s = o.material, n = s.name, m = (M[n] = phys({ name: n, color: s.color.clone(), metalness: s.metalness, roughness: s.roughness, clearcoat: s.clearcoat ?? 0, clearcoatRoughness: 0.05 })), oc = shade(o.geometry, 0.12), c = vec3(m.color.r, m.color.g, m.color.b), P = positionLocal;
    m.aoNode = oc; m.colorNode = c.mul(oc.mul(0.35).add(0.65)); const dust = vnoise(P.xz.mul(34).add(P.y.mul(21))).mul(0.6).add(vnoise(P.xy.mul(130)).mul(0.4));
    if (n === 'paint') { const face = normalView.dot(positionViewDirection).clamp(0, 1); m.colorNode = mix(vec3(0.004, 0.035, 0.055), vec3(0.018, 0.19, 0.185), face.pow(1.5)).mul(oc.mul(0.4).add(0.6)); m.metalness = 0.82; m.roughnessNode = float(0.30).add(fract(dust.mul(47)).mul(0.08)); m.clearcoat = 1; m.clearcoatRoughnessNode = float(0.03).add(smoothstep(0.55, 0.9, dust).mul(0.12)); }
    if (n === 'chrome') { m.color.set(0.86, 0.86, 0.87); m.colorNode = vec3(0.86, 0.86, 0.87).mul(oc.mul(0.5).add(0.5)); m.roughnessNode = float(0.05).add(smoothstep(0.5, 0.95, dust).mul(0.14)); m.clearcoat = 0; }
    if (n === 'peg') m.roughnessNode = float(0.30).add(dust.mul(0.25)); if (n === 'steel' || n === 'alu' || n === 'chain') m.roughnessNode = float(s.roughness).add(dust.mul(0.14));
    if (n === 'tyre') { const b = bumps(tn, uv(), 1.15); m.colorNode = texture(tc).rgb.mul(oc.mul(0.5).add(0.5)).mul(dust.mul(0.3).add(0.85)); m.normalNode = b.n; m.roughnessNode = b.r.mul(0.35).add(0.6); m.metalness = 0; }
    if (n === 'grip' || n === 'seat') { m.sheen = 0.25; m.sheenRoughness = 0.6; m.sheenColor = new THREE.Color(0.12, 0.12, 0.13); } if (n === 'decal') { m.clearcoat = 1; m.polygonOffset = true; m.polygonOffsetFactor = -1; } });
  return M;
}
export class Bike {
  async load(q) {
    const g = await loadGLB(q.lite ? 'bike_lite' : 'bike'), M = await materials(g, q), group = (this.group = new THREE.Group()), P = (this.parts = {}); group.name = 'bike'; const N = {}; for (const o of g.scene.children) N[o.name] = o;
    const full = (g) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4)); return g; }, make = (name, ...from) => { const t = (P[name] = new THREE.Group()); t.matrixAutoUpdate = false; group.add(t); for (const [n, at] of from) N[n].traverse((o) => { if (!o.isMesh) return; const m = new THREE.Mesh(full(o.geometry), M[o.material.name]); m.castShadow = m.receiveShadow = true; m.layers.enable(MOVING); if (at) m.position.copy(at); t.add(m); }); };
    make('frame', ['frame'], ['pegRL', V(0, R, 0)], ['pegRR', V(0, R, 0)]); make('steer', ['steer'], ['pegFL'], ['pegFR']); for (const k of ['wheelF', 'wheelR', 'crank', 'pedalL', 'pedalR']) make(k, [k]); this._chain(N.link, M); return this;
  }
  /** Line of the chain round both sprockets, and one pair of links repeated along it. */
  _chain(link, M) {
    const [, by, bz] = BIKE.BB, a = [by, bz, BIKE.r25], b = [R, 0, BIKE.r9], dy = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dy, dz), th = Math.atan2(dy, dz), be = Math.acos((a[2] - b[2]) / d), pts = [], arc = (c, r, t0, t1) => { const n = 26; for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; pts.push([c[0] + r * Math.sin(t), c[1] + r * Math.cos(t)]); } };
    arc(a, a[2], th + be, th + 2 * Math.PI - be); arc(b, b[2], th - be, th + be); const L = [0]; for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length], o = pts[i - 1]; L.push(L[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1])); } const all = L.at(-1), n = Math.round(all / 0.0254); this.chain = { pts, L, all, n, step: all / n, mesh: [] };
    link.traverse((o) => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, M[o.material.name], n); m.castShadow = m.receiveShadow = true; m.layers.enable(MOVING); m.frustumCulled = false; this.parts.frame.add(m); this.chain.mesh.push(m); }); this.chain.at = null;
  }
  _links(roll) {
    const { pts, L, all, n, step, mesh } = this.chain, s0 = (((roll * BIKE.r25) % step) + step) % step; if (this.chain.at !== null && Math.abs(this.chain.at - s0) < 1e-4) return; this.chain.at = s0; const m = new THREE.Matrix4(), at = (s) => { s = ((s % all) + all) % all; let i = 1; while (L[i] < s) i++; const p = pts[i - 1], q = pts[i % pts.length], t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    for (let i = 0; i < n; i++) { const p = at(i * step + s0), q = at(i * step + s0 + 0.0127); m.makeRotationX(-Math.atan2(q[0] - p[0], q[1] - p[1])).setPosition(BIKE.chainX, p[0], p[1]); for (const k of mesh) k.setMatrixAt(i, m); } for (const k of mesh) k.instanceMatrix.needsUpdate = true;
  }
  set(pose, crank = 0) { for (const [k, t] of Object.entries(this.parts)) { const p = pose.part[k]; t.matrix.compose(p.p, p.q, ONE); t.matrixWorldNeedsUpdate = true; } this._links(crank); }
}
const ONE = new THREE.Vector3(1, 1, 1);
