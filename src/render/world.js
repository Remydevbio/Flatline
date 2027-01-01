import { THREE, setTexLimit } from './lib.js';
import { buildSky } from './sky.js';
import { Bike } from './bike.js';
import { RiderMesh } from './rider.js';
import { Place } from './place.js';
import { Pose } from '../sim/pose.js';

const TICK = 1 / 60;
/** What is drawn: a place between the last two computed poses. */
class Shown {
  constructor() { this.part = {}; this.bone = {}; this.crank = 0; this.a = null; this.b = null; }
  /** Remembers a new pose. cut: nothing comes before it. */
  take(pose, crank, cut) { const old = cut ? null : this.b, keep = (old && this.a) || { part: {}, bone: {} }; for (const g of ['part', 'bone']) for (const [k, e] of Object.entries(pose[g])) { const t = (keep[g][k] ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() }); t.p.copy(e.p); t.q.copy(e.q); } keep.crank = crank; this.b = keep; this.a = old; }
  /** k: 0 is the pose before the last, 1 the last. */
  at(k) { const { a, b } = this; for (const g of ['part', 'bone']) for (const n in b[g]) { const t = (this[g][n] ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() }), e = b[g][n], o = a?.[g][n]; if (o && k < 1) { t.p.lerpVectors(o.p, e.p, k); t.q.slerpQuaternions(o.q, e.q, k); } else { t.p.copy(e.p); t.q.copy(e.q); } } const d = a ? b.crank - a.crank : 0; this.crank = b.crank - (1 - Math.min(1, k)) * Math.atan2(Math.sin(d), Math.cos(d)); return this; }
}
/** Everything you see: place, bike, rider. */
export class World {
  constructor(engine) { this.engine = engine; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.08, 6000); this.pose = new Pose(); this.shown = new Shown(); this.half = false; }
  async build(tell = () => {}) {
    const { engine, scene } = this; setTexLimit(engine.q.tex); this.sky = await buildSky(engine, scene); tell(0.2); this.bike = new Bike(); this.rider = new RiderMesh(); this.place = new Place(); await Promise.all([this.bike.load(engine.q), this.rider.load(engine.q), this.place.build(engine, scene, this.sky)]); tell(0.8); scene.add(this.bike.group, this.rider.group); engine.use(scene, this.camera);
  }
  /** After a jump in place or time: nothing trails behind from before. */
  fresh() { this.pose = new Pose(); this.cutNow = true; this.half = false; }
  /** After every step of the physics (1/120 s). The pose is computed 60 times a second on every screen, slow or fast, so every move looks exactly as it does in the tests. */
  tick(r) { this.half = !this.half; if (this.half) return; const cut = this.pose.first; this.pose.update(r, TICK); this.shown.take(this.pose, r.crank, cut); }
  /** The pose for this picture. rest: seconds since the last step of the physics; without it (tools) the pose is computed for right now. */
  show(r, dt, rest) { const { pose, shown } = this; if (rest === undefined || pose.first || !shown.b) { const cut = pose.first; if (dt || cut) pose.update(r, Math.max(dt, 1e-4)); shown.take(pose, r.crank, cut); shown.at(1); } else shown.at((rest + (this.half ? TICK / 2 : 0)) / TICK); this.ready = true; return shown; }
  frame(r, dt, view, shift = 0, up = 0) {
    const { camera, engine } = this; if (!this.ready) this.show(r, dt); this.ready = false; const pose = this.shown; this.bike.set(pose, pose.crank); this.rider.set(pose); this.rider.wear(pose, dt, this.cutNow); const P = pose.part, B = pose.bone; this.sky.follow(B.hips.p); this.place.ground([[P.wheelF.p, 0.13], [P.wheelR.p, 0.13], [B.footL.p, 0.09], [B.footR.p, 0.09], [B.hips.p, 0.24], [P.crank.p, 0.14]]);
    const v = view ?? { az: 0.9, el: 0.12, d: 4.2, y: 0.85 }; const c = v.at ?? [B.hips.p.x, v.y, B.hips.p.z]; camera.position.set(c[0] + Math.sin(v.az) * Math.cos(v.el) * v.d, c[1] + Math.sin(v.el) * v.d, c[2] + Math.cos(v.az) * Math.cos(v.el) * v.d); camera.lookAt(...c); const q0 = (this.camQ ??= camera.quaternion.clone()), p0 = (this.camP ??= camera.position.clone()), cut = this.cutNow || p0.distanceTo(camera.position) > 0.9 || q0.angleTo(camera.quaternion) > 0.4; engine.cut = cut; this.cutNow = false; p0.copy(camera.position); q0.copy(camera.quaternion); // a cut is not a movement: no blur in that picture
    const key = `${shift} ${up} ${engine.w} ${engine.h}`; if (key !== this.shift) { this.shift = key; if (shift || up) camera.setViewOffset(engine.w, engine.h, -engine.w * shift, engine.h * up, engine.w, engine.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); } if (v.fov && camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); } engine.render(dt);
  }
}
