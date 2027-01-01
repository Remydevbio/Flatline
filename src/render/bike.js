import { THREE, bumps, loadGLB, loadTex, phys, shade, vnoise } from './lib.js';
import { cos, dot, float, fract, mix, normalView, positionLocal, positionViewDirection, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import BIKE from '../data/bike.json' with { type: 'json' };
import { BIKES, COLOURS, FIRST, SLOTS } from '../data/shop.js';
import { MOVING } from './sky.js';

const { R } = BIKE, V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), HALF = new THREE.Quaternion(0, 1, 0, 0);
/** metal, roughness, clear coat, how dark the colour gets towards the edge (as lacquer over metal does) */
const FINISH = { gloss: [0, 0.34, 1, 0.9], matte: [0, 0.66, 0, 1], candy: [0.82, 0.3, 1, 0.2], metal: [1, 0.3, 0, 1], mirror: [1, 0.05, 0, 1], slick: [0.9, 0.2, 1, 1], rubber: [0, 0.78, 0, 1], cloth: [0, 0.68, 0, 1], plastic: [0, 0.46, 0, 1] };
/** Where the pieces of a slot go: node in the file -> moving part, place, turned round for the other side. */
const AT = { frame: [['frame', 'frame']], seat: [['seat', 'frame']], fork: [['fork', 'steer']], stem: [['stem', 'steer']], bars: [['bars', 'steer']], grips: [['grips', 'steer']], crank: [['crank', 'crank']], sprocket: [['sprocket', 'crank']], wheel: [['wheelF', 'wheelF'], ['wheelR', 'wheelR']], tyre: [['tyre', 'wheelF'], ['tyre', 'wheelR']], pedal: [['pedalL', 'pedalL'], ['pedalR', 'pedalR']], peg: [['peg', 'frame', V(0, R, 0)], ['peg', 'frame', V(0, R, 0), HALF], ['peg', 'steer'], ['peg', 'steer', null, HALF]] };
const full = (g) => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4)); return g; };

/** The bike, put together from single parts. `wear` changes them at any time. */
export class Bike {
  async load(q, build = BIKES[FIRST].parts) {
    this.dir = q.lite ? 'bike_lite' : 'bike'; this.group = new THREE.Group(); this.group.name = 'bike'; this.parts = {}; this.M = {}; this.on = {}; this.paint = {}; for (const k of ['frame', 'steer', 'wheelF', 'wheelR', 'crank', 'pedalL', 'pedalR']) { const t = (this.parts[k] = new THREE.Group()); t.name = k; t.matrixAutoUpdate = false; this.group.add(t); }
    const [tc, tn, link] = await Promise.all([loadTex('tyre_c', { srgb: true }), loadTex('tyre_n'), loadGLB(`${this.dir}/link-chain`)]); this.T = { tc, tn }; for (const k of Object.keys(SLOTS)) this.paint[k] = { face: uniform(new THREE.Color()), edge: uniform(new THREE.Color()), metal: uniform(0), rough: uniform(0.3), coat: uniform(0), slick: uniform(0) }; this.paint.link = { face: uniform(new THREE.Color(0.24, 0.24, 0.25)), edge: uniform(new THREE.Color(0.24, 0.24, 0.25)), metal: uniform(1), rough: uniform(0.34), coat: uniform(0), slick: uniform(0) }; await this.wear(build); this._chain(link.scene); return this;
  }
  /** Puts parts and colours on. build: slot -> [shape, colour]. Only what is new gets loaded; until then the old part stays on. */
  async wear(build) {
    const no = (this.turn = (this.turn ?? 0) + 1), want = Object.entries(build).filter(([k]) => AT[k]), files = await Promise.all(want.map(([k, [s]]) => (this.on[k] === s ? null : loadGLB(`${this.dir}/${k}-${s}`)))); if (no !== this.turn) return false; // somebody has picked something else meanwhile
    want.forEach(([k, [s]], i) => { if (files[i]) { this._fit(k, files[i].scene); this.on[k] = s; } }); for (const [k, [s, c]] of Object.entries(build)) this._colour(k, s, c); return true;
  }
  _fit(slot, scene) {
    for (const t of Object.values(this.parts)) for (const m of [...t.children]) if (m.userData.slot === slot) t.remove(m);
    for (const [node, part, at, turn] of AT[slot]) scene.children.find((o) => o.name.startsWith(node)).traverse((o) => { if (!o.isMesh) return; const m = new THREE.Mesh(full(o.geometry), this._material(slot, o.material)); m.castShadow = m.receiveShadow = true; m.layers.enable(MOVING); m.userData.slot = slot; if (at) m.position.copy(at); if (turn) m.quaternion.copy(turn); this.parts[part].add(m); });
  }
  _colour(slot, shape, id) {
    const c = COLOURS[id], p = this.paint[slot], soft = { grips: 'rubber', tyre: 'rubber', seat: 'cloth' }[slot] ?? ((slot === 'pedal' && shape === 'plastic') || (slot === 'peg' && shape === 'sleeve') ? 'plastic' : null), [metal, rough, coat, dark] = FINISH[soft ?? c.finish]; p.face.value.set(c.hex); if (c.finish === 'metal' && soft) p.face.value.multiplyScalar(0.7);
    p.edge.value.copy(p.face.value).multiplyScalar(dark); p.metal.value = metal; p.rough.value = rough; p.coat.value = coat; p.slick.value = c.finish === 'slick' && !soft ? 1 : 0; if (c.finish === 'slick' && soft) p.face.value.set('#2c2a4a');
  }
  /** What the parts are made of. `main` and `anod` take the colours from the shop, the rest is always the same. */
  _material(slot, s) {
    const n = s.name.replace(/\.\d+$/, ''), key = n === 'main' ? `main ${slot}` : n; if (this.M[key]) return this.M[key]; const m = (this.M[key] = phys({ name: key, color: s.color.clone(), metalness: s.metalness, roughness: s.roughness, clearcoat: s.clearcoat ?? 0, clearcoatRoughness: 0.05 })), P = positionLocal, dust = vnoise(P.xz.mul(34).add(P.y.mul(21))).mul(0.6).add(vnoise(P.xy.mul(130)).mul(0.4)), oc = shade({ attributes: { color: true } }, 0.12); m.aoNode = oc; m.colorNode = vec3(m.color.r, m.color.g, m.color.b).mul(oc.mul(0.35).add(0.65));
    if (n === 'main' || n === 'anod') {
      const p = this.paint[n === 'anod' ? 'bolts' : slot], look = normalView.dot(positionViewDirection).clamp(0, 1), oil = cos(vec3(0, 2.1, 4.2).add(look.mul(7.5)).add(P.y.mul(5)).add(P.z.mul(3)).add(dust.mul(0.9))).mul(0.5).add(0.5).mul(vec3(0.62, 0.5, 0.85)).add(0.03); m.colorNode = mix(mix(p.edge, p.face, look.pow(1.5)), oil, p.slick).mul(oc.mul(0.42).add(0.58)); m.metalnessNode = p.metal; m.roughnessNode = p.rough.add(smoothstep(0.5, 0.95, dust).mul(0.12)).add(fract(dust.mul(47)).mul(p.metal).mul(p.coat).mul(0.07)); m.clearcoatNode = p.coat; m.clearcoatRoughnessNode = float(0.03).add(smoothstep(0.55, 0.9, dust).mul(0.12));
      if (slot === 'grips' || slot === 'seat') { m.clearcoatNode = null; m.sheen = 0.25; m.sheenRoughness = 0.6; m.sheenColor = new THREE.Color(0.12, 0.12, 0.13); } }
    if (n === 'tyre') { const { tc, tn } = this.T, b = bumps(tn, uv(), 1.15), t = texture(tc).rgb, wall = smoothstep(0.05, 0.16, t.r.sub(t.b)), c = mix(t, this.paint.tyre.face.mul(dot(t, vec3(0.3, 0.6, 0.1)).mul(2.4).add(0.1)).mul(0.8), wall); m.colorNode = c.mul(oc.mul(0.5).add(0.5)).mul(dust.mul(0.3).add(0.85)); m.normalNode = b.n; m.roughnessNode = b.r.mul(0.35).add(0.6); m.metalness = 0; }
    if (n === 'steel' || n === 'hub') m.roughnessNode = float(s.roughness).add(dust.mul(0.14)); if (n === 'decal') { m.clearcoat = 1; m.polygonOffset = true; m.polygonOffsetFactor = -1; } return m;
  }
  /** Line of the chain round both sprockets, and one pair of links repeated along it. */
  _chain(link) {
    const [, by, bz] = BIKE.BB, a = [by, bz, BIKE.r25], b = [R, 0, BIKE.r9], dy = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dy, dz), th = Math.atan2(dy, dz), be = Math.acos((a[2] - b[2]) / d), pts = [], arc = (c, r, t0, t1) => { const n = 26; for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; pts.push([c[0] + r * Math.sin(t), c[1] + r * Math.cos(t)]); } };
    arc(a, a[2], th + be, th + 2 * Math.PI - be); arc(b, b[2], th - be, th + be); const L = [0]; for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length], o = pts[i - 1]; L.push(L[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1])); } const all = L.at(-1), n = Math.round(all / 0.0254); this.chain = { pts, L, all, n, step: all / n, mesh: [], at: null };
    link.traverse((o) => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(full(o.geometry), this._material('link', o.material), n); m.castShadow = m.receiveShadow = true; m.layers.enable(MOVING); m.frustumCulled = false; this.parts.frame.add(m); this.chain.mesh.push(m); });
  }
  _links(roll) {
    const { pts, L, all, n, step, mesh } = this.chain, s0 = (((roll * BIKE.r25) % step) + step) % step; if (this.chain.at !== null && Math.abs(this.chain.at - s0) < 1e-4) return; this.chain.at = s0; const m = new THREE.Matrix4(), at = (s) => { s = ((s % all) + all) % all; let i = 1; while (L[i] < s) i++; const p = pts[i - 1], q = pts[i % pts.length], t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    for (let i = 0; i < n; i++) { const p = at(i * step + s0), q = at(i * step + s0 + 0.0127); m.makeRotationX(-Math.atan2(q[0] - p[0], q[1] - p[1])).setPosition(BIKE.chainX, p[0], p[1]); for (const k of mesh) k.setMatrixAt(i, m); } for (const k of mesh) k.instanceMatrix.needsUpdate = true;
  }
  set(pose, crank = 0) { for (const [k, t] of Object.entries(this.parts)) { const p = pose.part[k]; t.matrix.compose(p.p, p.q, ONE); t.matrixWorldNeedsUpdate = true; } this._links(crank); }
}
/** The bike alone on its stand, back axle over z: bars a little to the side, cranks level. `turn` rolls the wheels and the pedals. */
export function standing(turn = 0, steer = 0.3, z = -BIKE.WB / 2) {
  const Q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), X = V(1, 0, 0), q0 = new THREE.Quaternion(), qs = Q(V(...BIKE.S), steer), cr = Q(X, turn), bb = V(0, BIKE.BB[1], BIKE.BB[2] + z), roll = Q(X, (turn * BIKE.r25) / BIKE.r9), arm = (s) => V(s * BIKE.q, 0, s * BIKE.crank).applyQuaternion(cr).add(bb), fa = V(0, R, BIKE.WB + z);
  return { part: { frame: { p: V(0, 0, z), q: q0 }, steer: { p: fa, q: qs }, wheelF: { p: fa, q: qs }, wheelR: { p: V(0, R, z), q: roll }, crank: { p: bb, q: cr }, pedalL: { p: arm(1), q: q0 }, pedalR: { p: arm(-1), q: q0 } } };
}
