// Reads the garments out of a rider model without a browser, for tests and measurements.
import { readFileSync } from 'node:fs';
const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** { meshes: { material: { pos, idx, skin, weight } }, names } of public/assets/models/<name>.glb */
export function garments(name = 'rider') {
  const b = readFileSync(new URL(`../../public/assets/models/${name}.glb`, import.meta.url)), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)), at = 28 + l, get = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], s = at + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), C = T[a.componentType], n = a.count * N[a.type]; return new C(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + n * C.BYTES_PER_ELEMENT)); }, meshes = {};
  for (const m of j.meshes) for (const p of m.primitives) { const k = p.attributes; let w = get(k.WEIGHTS_0); if (!(w instanceof Float32Array)) w = Float32Array.from(w, (x) => x / (w instanceof Uint8Array ? 255 : 65535)); meshes[j.materials[p.material].name] ??= { pos: get(k.POSITION), idx: get(p.indices), skin: get(k.JOINTS_0), weight: w }; }
  return { meshes, names: j.skins[0].joints.map((i) => j.nodes[i].name), inverse: get(j.skins[0].inverseBindMatrices) };
}
