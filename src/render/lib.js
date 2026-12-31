import * as THREE from 'three/webgpu';
import { attribute, dot, float, floor, Fn, fract, mix, normalMap, sqrt, texture, uv, vec2, vec3, uint, int } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = import.meta.env.BASE_URL + 'assets/', cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
let limit = 2048; export const setTexLimit = (n) => { limit = n; };
/** A picture as it lies in the file (first row on top), which is what glTF models expect. */
export const loadTex = (name, { srgb = false, wrap = true, mips = true, half = 0 } = {}) => memo(`t${name} ${limit} ${half}`, async () => {
  const res = await fetch(`${BASE}tex/${name}.webp`); if (!res.ok) throw new Error('missing picture ' + name); const blob = await res.blob(), opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let bmp = await createImageBitmap(blob, opt); const most = half || limit; if (bmp.width > most) { const b = await createImageBitmap(blob, { ...opt, resizeWidth: most, resizeHeight: Math.round((bmp.height * most) / bmp.width), resizeQuality: 'high' }); bmp.close(); bmp = b; }
  const t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; } t.needsUpdate = true; return t;
});
/** Pictures inside a model. The usual loader fetches them from a blob: address, which some hosts forbid; an image element may always read it. */
const inside = { isImageBitmapLoader: true, load(url, done, _, fail) { const i = new Image(); i.onload = () => createImageBitmap(i, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(done, fail); i.onerror = fail; i.src = url; } };
export const loadGLB = (n) => memo('g' + n, () => new GLTFLoader().register((parser) => { parser.textureLoader = inside; return { name: 'pictures' }; }).loadAsync(`${BASE}models/${n}.glb`));
/** Random number for a whole-number cell. Integer arithmetic, so neighbouring cells always agree on their shared corner. */
export const hash21 = /*@__PURE__*/ Fn(([p]) => { const q = uint(int(p.x)).mul(uint(1597334673)).bitXor(uint(int(p.y)).mul(uint(3812015801))), n = q.bitXor(q.shiftRight(uint(15))).mul(uint(2246822519)); return float(n.bitXor(n.shiftRight(uint(13))).bitAnd(uint(0xffffff))).div(16777216); });
export const vnoise = /*@__PURE__*/ Fn(([p]) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(hash21(i), hash21(i.add(vec2(1, 0))), u.x), mix(hash21(i.add(vec2(0, 1))), hash21(i.add(vec2(1, 1))), u.x), u.y); });
/** Bumps from a picture that keeps the normal in red and green and how rough it is in blue. */
export const bumps = (tex, st = uv(), k = 1) => { const t = texture(tex, st), xy = t.xy.mul(2).sub(1).mul(k), z = sqrt(float(1).sub(dot(xy, xy)).max(0.04)); return { n: normalMap(vec3(xy, z).mul(0.5).add(0.5)), r: t.z }; };
/** Corner shading that was worked out in Blender. */
/** Baked shadow. On triangles smaller than a pixel the value is guessed from outside the triangle, hence the clamp: without it seams and spokes sparkle. */
export const shade = (g, low = 0.25) => (g.attributes.color ? attribute('color', 'vec4').r.clamp(0, 1).mul(1 - low).add(low) : float(1));
export const phys = (o = {}) => new THREE.MeshPhysicalNodeMaterial(o);
export const std = (o = {}) => new THREE.MeshStandardNodeMaterial(o);

/** Collects boxes, tubes and sheets of one material into a single mesh. */
export class Heap {
  constructor() { this.parts = {}; }
  add(mat, g, color = 0xffffff, m = null) { if (m) g.applyMatrix4(m); const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); (this.parts[mat] ??= []).push(g); return this; }
  /** Box from its middle and size; picture coordinates in metres. */
  box(mat, x, y, z, w, h, d, color, ry = 0) { const g = new THREE.BoxGeometry(w, h, d), U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < U.count; i++) { const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)); U.setXY(i, U.getX(i) * (nx > 0.5 ? d : w), U.getY(i) * (ny > 0.5 ? d : h)); } const m = new THREE.Matrix4().makeRotationY(ry); m.setPosition(x, y, z); return this.add(mat, g, color, m); }
  build(mats, group, { cast = true, layer = 0 } = {}) { for (const [k, l] of Object.entries(this.parts)) { const m = new THREE.Mesh(mergeGeometries(l), mats[k]); m.castShadow = cast; m.receiveShadow = true; m.name = k; if (layer) m.layers.enable(layer); m.matrixAutoUpdate = false; group.add(m); } this.parts = {}; return group; }
}
export { THREE, mergeGeometries };
