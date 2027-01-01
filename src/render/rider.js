import { THREE, bumps, loadGLB, loadTex, phys, shade, vnoise } from './lib.js';
import { Fn, attribute, cameraProjectionMatrix, float, int, ivec2, max, mix, normalLocal, normalView, normalWorld, positionGeometry, positionLocal, positionPrevious, positionView, positionViewDirection, vec4, smoothstep, step, texture, textureLoad, uv, vec2, vec3 } from 'three/tsl';
import { MOVING, key } from './sky.js';
import { Outfit, hoist } from '../sim/cloth.js';
import { JOINTS } from '../sim/pose.js';
import BIKE from '../data/bike.json' with { type: 'json' };

/** Moves what lies under another layer a little away from the camera: same place on the screen, only deeper, so it never shows through. */
const under = (m, k) => { m.vertexNode = cameraProjectionMatrix.mul(vec4(positionView.mul(k.div(positionView.length()).add(1)), 1)); };

/** The drawn garment follows the skeleton; the simulated cloth adds how far it has moved away from it. */
const WIDE = 256, drape = (m, tex, rows) => {
  const at = attribute('clothAt', 'vec4'), col = at.y.floor(), f = at.y.sub(col), next = col.add(1).mod(at.w.max(1)), one = (block, i) => { const k = int(i.add(0.5)); return textureLoad(tex, ivec2(k.mod(WIDE), k.div(WIDE).add(block * rows))); };
  const read = (block) => mix(mix(one(block, at.x.add(col)), one(block, at.x.add(next)), f), mix(one(block, at.x.add(at.w).add(col)), one(block, at.x.add(at.w).add(next)), f), at.z);
  m.positionNode = Fn((_, builder) => { // what lies on the cloth, such as seams and fine folds, turns with it
    const on = step(0.5, at.w), A = read(0).toVar(), B = read(1).toVar(), C = read(2).toVar(), q = vec3(A.w, B.w, C.w).mul(on).toVar(), w = float(1).sub(q.dot(q)).max(0).sqrt().toVar(), spin = (v) => v.add(q.cross(q.cross(v).add(v.mul(w))).mul(2)), off = positionLocal.sub(B.xyz).toVar(), more = spin(off).sub(off).mul(on).toVar();
    normalLocal.assign(spin(normalLocal)); if (builder.needsPreviousData()) positionPrevious.addAssign(C.xyz.mul(on).add(more)); return positionLocal.add(A.xyz.mul(on)).add(more);
  })();
};

async function materials(g) {
  const [skin, skinN, eye, hair, brow, lash, knit, twill, suede, print] = await Promise.all([['skin_c', 1], ['skin_n'], ['eye', 1], ['hair', 1], ['brow', 1], ['lash', 1], ['knit_n'], ['twill_n'], ['suede_n'], ['print', 1]].map(([n, s]) => loadTex(n, { srgb: !!s, wrap: n !== 'print' }))), M = {}, sd = key.dir;
  g.scene.traverse((o) => {
    if (!o.isMesh || M[o.material.name]) return; const s = o.material, n = s.name, m = (M[n] = phys({ name: n, color: s.color.clone(), metalness: 0, roughness: s.roughness })), oc = n === 'jeans' ? mix(shade(o.geometry, 0.1), 1, smoothstep(0.60, 0.70, positionGeometry.y).mul(0.72)) : shade(o.geometry, 0.1), c = vec3(m.color.r, m.color.g, m.color.b), P = positionLocal, st = uv(), rim = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)); m.aoNode = oc; m.colorNode = c.mul(oc.mul(0.4).add(0.6)); const cloth = (tex, size, k, tone, fuzz) => { const b = bumps(tex, st.mul(size), k); m.normalNode = b.n; m.roughnessNode = b.r.clamp(0.5, 1); m.sheen = fuzz; m.sheenRoughness = 0.55; m.sheenColor = tone; };
    if (n === 'skin') { const b = bumps(skinN, st, 0.42), t = texture(skin, st).rgb, sun = normalWorld.dot(sd); m.normalNode = b.n; m.roughnessNode = b.r.mul(0.9).add(0.04); m.ior = 1.4; m.colorNode = t.mul(mix(vec3(0.72, 0.5, 0.42), vec3(1), oc)); m.emissiveNode = t.mul(vec3(0.55, 0.13, 0.05)).mul(smoothstep(-0.45, 0.02, sun).mul(smoothstep(0.45, 0.02, sun))).mul(0.32).mul(oc).mul(key.power); m.sheen = 0.15; m.sheenRoughness = 0.4; m.sheenColor = new THREE.Color(1, 0.75, 0.6); }
    if (n === 'eye') { const t = texture(eye, st); m.colorNode = t.rgb.mul(oc); m.alphaTestNode = float(0.5); m.opacityNode = t.a; m.roughness = 0.12; m.clearcoat = 1; m.clearcoatRoughness = 0.02; }
    if (n === 'hair') { const t = texture(hair, st); m.colorNode = t.rgb.mul(vec3(1.75, 1.45, 1.2)).mul(oc.mul(0.6).add(0.4)); m.opacityNode = t.a; m.alphaTestNode = float(0.34); m.side = THREE.DoubleSide; m.roughness = 0.42; m.anisotropy = 0.75; m.anisotropyRotation = Math.PI / 2; m.specularIntensity = 0.22; m.specularColor = new THREE.Color(1, 0.72, 0.5); m.sheen = 0.5; m.sheenRoughness = 0.35; m.sheenColor = new THREE.Color(0.35, 0.18, 0.08); }
    if (n === 'brow' || n === 'lash') { const t = texture(n === 'brow' ? brow : lash, st); m.colorNode = t.rgb; m.opacityNode = t.a; m.transparent = true; m.depthWrite = false; m.roughness = 0.7; m.side = THREE.DoubleSide; m.aoNode = null; }
    if (n === 'tee' || n === 'teehem' || n === 'rib') { const base = vec3(0.66, 0.60, 0.49).mul(vnoise(st.mul(9)).mul(0.05).add(0.97)); cloth(knit, n === 'tee' ? 2.5 : 1, n === 'tee' ? 0.7 : 0.9, new THREE.Color(0.5, 0.45, 0.36), 0.35); let col = base; if (n === 'tee' && o.geometry.attributes.uv1) { const p2 = uv(1), pv = vec2(p2.x, float(1).sub(p2.y)), ink = texture(print, vec2(p2.x, p2.y)), on = step(0, p2.x).mul(step(p2.x, 1)).mul(step(0, p2.y)).mul(step(p2.y, 1)); col = mix(base, ink.rgb, ink.a.mul(on).mul(0.93)); void pv; } m.colorNode = col.mul(oc.mul(0.5).add(0.5)); m.side = THREE.DoubleSide; }
    if (n === 'jeans' || n === 'jeanshem') { cloth(twill, n === 'jeans' ? 2.5 : 1, 0.95, new THREE.Color(0.12, 0.13, 0.16), 0.5); const wear = vnoise(st.mul(vec2(2.2, 1.1))).mul(0.5).add(vnoise(st.mul(14)).mul(0.5)); m.colorNode = mix(vec3(0.030, 0.034, 0.043), vec3(0.052, 0.058, 0.070), wear).mul(oc.mul(0.6).add(0.4)); m.side = THREE.DoubleSide; }
    const R = positionGeometry; if (n === 'jeans') under(m, smoothstep(0.70, 0.78, R.y).mul(0.05)); if (n === 'skin') under(m, max(smoothstep(1.541, 1.549, R.y).mul(0.025), smoothstep(1.34, 1.30, R.y).mul(smoothstep(0.24, 0.17, R.x.abs())).mul(0.03)));
    if (n === 'suede') { cloth(suede, 6, 0.6, new THREE.Color(0.2, 0.2, 0.22), 0.6); } if (n === 'cap') { cloth(twill, 4, 0.7, new THREE.Color(0.4, 0.18, 0.09), 0.4); m.colorNode = c.mul(1.0).mul(oc.mul(0.5).add(0.5)); } if (n === 'capline') { m.colorNode = mix(c.mul(0.62), vec3(0.30, 0.095, 0.04), smoothstep(0.9, 2.6, positionView.length()).mul(0.88)).mul(oc); m.roughness = 1; m.specularIntensity = 0.1; } // seams thinner than a pixel would sparkle
    if (n === 'sock') { m.colorNode = vec3(0.62, 0.58, 0.5).mul(oc); m.roughness = 0.95; under(m, smoothstep(0.10, 0.16, R.y).mul(0.05)); } if (n === 'steel') { m.metalness = 1; m.roughness = 0.35; } if (n === 'lining') m.side = THREE.DoubleSide; void P; void rim; void max;
  }); return M;
}
export class RiderMesh {
  async load(q) {
    const g = await loadGLB(q.lite ? 'rider_lite' : 'rider'), M = await materials(g), group = (this.group = new THREE.Group()); group.name = 'rider'; g.scene.updateMatrixWorld(true); let sk = null; this.meshes = [];
    g.scene.traverse((o) => { if (o.isSkinnedMesh) { sk ??= o.skeleton; this.meshes.push(o); } }); this.bones = sk.bones.map((b) => { b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    for (const o of this.meshes) { const m = new THREE.SkinnedMesh(o.geometry, M[o.material.name]); m.bind(sk, ID); m.frustumCulled = false; m.castShadow = !['brow', 'lash'].includes(o.material.name); m.receiveShadow = true; m.layers.enable(MOVING); m.name = o.material.name; if (m.name === 'brow' || m.name === 'lash') m.renderOrder = 2; group.add(m); } this.sk = sk;
    const all = (a) => { const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c); return out; }, of = (o) => { const a = o.geometry.attributes; return { pos: all(a.position), idx: o.geometry.index.array, skin: all(a.skinIndex), weight: all(a.skinWeight) }; }, mesh = (n) => this.meshes.find((o) => o.material.name === n);
    this.outfit = new Outfit({ tee: of(mesh('tee')), jeans: of(mesh('jeans')) }, this.bones.map((b) => b.name), Object.fromEntries(Object.entries(JOINTS).map(([k, v]) => [k, v.toArray()])), BIKE, !q.lite); const rows = Math.ceil(this.outfit.count / WIDE); this.cells = rows * WIDE; this.data = new Float32Array(this.cells * 12); this.tex = new THREE.DataTexture(this.data, WIDE, rows * 3, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    for (const n of ['tee', 'teehem', 'jeans', 'jeanshem']) { const o = mesh(n), f = of(o), at = this.outfit.tie(n.slice(0, 5) === 'jeans' ? 'jeans' : 'tee', f.pos, f.skin, f.weight); o.geometry.setAttribute('clothAt', new THREE.BufferAttribute(at, 4)); drape(M[n], this.tex, rows); if (n === 'jeans') { const at = new THREE.BufferAttribute(f.pos.slice(), 3); at.setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('position', at); const list = [], y = [], up = []; for (let i = 0; i < at.count; i++) { const h = hoist(f.pos[i * 3], f.pos[i * 3 + 1]); if (h > 0) { list.push(i); y.push(f.pos[i * 3 + 1]); up.push(h); } } this.crotch = { at, list, y, up, h: 0 }; } } return this;
  }
  /** Moves the clothes on. cut: nothing trails behind from before. */
  wear(pose, dt, cut) { const O = this.outfit; if (cut) O.first = true; const fresh = O.first; O.update(pose, dt); O.write(this.data, this.cells); if (fresh) O.write(this.data, this.cells); this.tex.needsUpdate = true; }
  set(pose) { const C = this.crotch, h = pose.astride ?? 0; if (Math.abs(h - C.h) > 1e-3) { C.h = h; for (let i = 0; i < C.list.length; i++) C.at.array[C.list[i] * 3 + 1] = C.y[i] + C.up[i] * h; C.at.needsUpdate = true; } /* the stem between the legs holds the trousers up */ for (const b of this.bones) { const s = pose.bone[b.name]; if (s) b.matrixWorld.compose(s.p, s.q, ONE); } }
}
const ID = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
