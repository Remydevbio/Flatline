import { THREE, loadTex } from './lib.js';
import { asin, atan, clamp, exp, float, fog, length, max, mix, positionWorld, positionWorldDirection, cameraPosition, pow, shadow, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';

/** Sun over the sea, a little to the right. The lamp stands a bit higher than the sun in the picture, so that shadows stay on the plaza. */
export const SUN = { az: (-26 * Math.PI) / 180, el: (10.5 * Math.PI) / 180 };
export const sunDir = new THREE.Vector3(Math.sin(SUN.az) * Math.cos(SUN.el), Math.sin(SUN.el), Math.cos(SUN.az) * Math.cos(SUN.el));
/** Layers: 1 = the rider and the bike (their own sharp shadow), 2 = things that never move. */
export const MOVING = 1, FIXED = 2;

/** Direction the main light comes from in the place you are in, and how much it shines through skin. */
export const key = { dir: uniform(sunDir.clone()), power: uniform(1) };
/** The sky as a function of the direction you look in. */
export async function readSky() {
  const tex = await loadTex('sky', { srgb: true, wrap: false, mips: false }), soft = await loadTex('sky', { srgb: true, wrap: false, mips: false, half: 48 }); tex.wrapS = soft.wrapS = THREE.RepeatWrapping; const sd = vec3(...sunDir.toArray());
  const read = (d, most, from = tex) => { const u = float(0.5).sub(atan(d.x, d.z).sub(SUN.az).div(Math.PI * 2)), v = asin(clamp(d.y, 0.002, 1)).div(Math.PI / 2), e = texture(from, vec2(u, float(1).sub(v))).level(0).rgb, raw = e.div(max(vec3(1.012).sub(e), 0.012)).mul(0.86), l = raw.dot(vec3(0.25, 0.6, 0.15)), hot = smoothstep(0.35, 2.2, l), c = pow(raw.div(0.42), vec3(1.2)).mul(0.38).mul(mix(vec3(0.98, 0.93, 1.05), vec3(1.18, 0.78, 0.44), hot)); return c.min(vec3(most)); };
  /** Colour of the haze in a direction: what the sky shows just above the horizon there. */
  const haze = (d) => { const f = vec2(d.x, d.z).normalize(), at = (y) => read(vec3(f.x, y, f.y).normalize(), 1.5, soft); return at(0.10); };
  const seen = (d, low = haze(d), most = 7) => mix(read(d, most), low, smoothstep(0.03, -0.004, d.y));
  return { seen, haze, sd };
}
/** A shadow picture of its own for one kind of thing. */
export const eye = (layer, w, h, size, far) => { const l = new THREE.DirectionalLight(); l.shadow.camera.layers.set(layer); const c = l.shadow.camera; c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = 0.5; c.far = far; c.updateProjectionMatrix(); l.shadow.mapSize.set(size, size); return l; };
export async function buildSky(engine, scene) {
  const { seen, haze, sd } = await readSky();
  scene.backgroundNode = vec4(seen(positionWorldDirection, haze(positionWorldDirection), 3.4), 1);
  const room = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false })); const d = positionWorldDirection, lit = vec3(0.30, 0.235, 0.18); // warm light comes back from the floor
  ball.material.colorNode = clamp(seen(d, mix(haze(d), lit, smoothstep(0, -0.12, d.y)), 6), 0, 6); room.add(ball); const gen = new THREE.PMREMGenerator(engine.renderer), rt = gen.fromScene(room, 0.015, 0.1, 100); scene.environment = rt.texture; scene.environmentIntensity = 1.25; gen.dispose(); ball.geometry.dispose(); ball.material.dispose();
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.57, 0.27), 7.6); scene.add(sun, sun.target); sun.position.copy(sunDir).multiplyScalar(30); sun.castShadow = true;
  // two shadow pictures: a small sharp one that follows the rider, a big one that is drawn once
  const near = eye(MOVING, 1.7, 1.7, engine.q.near, 60), far = eye(FIXED, 27, 9, engine.q.far, 120); near.shadow.bias = -0.0006; near.shadow.normalBias = 0.006; near.shadow.radius = 1.6; far.shadow.bias = -0.0012; far.shadow.normalBias = 0.03; far.shadow.radius = 2.4; far.shadow.autoUpdate = false; far.shadow.needsUpdate = true;
  far.position.copy(sunDir).multiplyScalar(60); far.position.y += 4; far.target.position.set(0, 4, 0); for (const l of [far, near]) { l.updateMatrixWorld(true); l.target.updateMatrixWorld(true); } sun.shadow.shadowNode = shadow(near, near.shadow).mul(shadow(far, far.shadow));
  const v = positionWorld.sub(cameraPosition), dist = length(v); scene.fogNode = fog(haze(v.div(max(dist, 0.001))), float(1).sub(exp(dist.mul(-0.0011))).mul(0.95));
  return { sun, near, far, seen, haze, sd, dispose: () => rt.dispose(), follow(p) { near.target.position.set(p.x, 0.75, p.z); near.position.copy(near.target.position).addScaledVector(sunDir, 24); near.updateMatrixWorld(true); near.target.updateMatrixWorld(true); } };
}
