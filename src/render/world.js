import { THREE, setTexLimit } from './lib.js';
import { buildSky } from './sky.js';
import { Bike } from './bike.js';
import { RiderMesh } from './rider.js';
import { Place } from './place.js';
import { Pose } from '../sim/pose.js';

/** Everything you see: place, bike, rider. */
export class World {
  constructor(engine) { this.engine = engine; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.08, 6000); this.pose = new Pose(); }
  async build(tell = () => {}) {
    const { engine, scene } = this; setTexLimit(engine.q.tex); this.sky = await buildSky(engine, scene); tell(0.2); this.bike = new Bike(); this.rider = new RiderMesh(); this.place = new Place(); await Promise.all([this.bike.load(engine.q), this.rider.load(engine.q), this.place.build(engine, scene, this.sky)]); tell(0.8); scene.add(this.bike.group, this.rider.group); engine.use(scene, this.camera);
  }
  /** After a jump in place or time: nothing trails behind from before. */
  fresh() { this.pose = new Pose(); this.cutNow = true; }
  frame(r, dt, view, shift = 0, up = 0) {
    const { pose, camera, engine } = this; if (dt || pose.first) pose.update(r, Math.max(dt, 1e-4)); this.bike.set(pose, r.crank); this.rider.set(pose); this.rider.wear(pose, dt, this.cutNow); const P = pose.part, B = pose.bone; this.sky.follow(B.hips.p); this.place.ground([[P.wheelF.p, 0.13], [P.wheelR.p, 0.13], [B.footL.p, 0.09], [B.footR.p, 0.09], [B.hips.p, 0.24], [P.crank.p, 0.14]]);
    const v = view ?? { az: 0.9, el: 0.12, d: 4.2, y: 0.85 }; const c = v.at ?? [B.hips.p.x, v.y, B.hips.p.z]; camera.position.set(c[0] + Math.sin(v.az) * Math.cos(v.el) * v.d, c[1] + Math.sin(v.el) * v.d, c[2] + Math.cos(v.az) * Math.cos(v.el) * v.d); camera.lookAt(...c); const q0 = (this.camQ ??= camera.quaternion.clone()), p0 = (this.camP ??= camera.position.clone()), cut = this.cutNow || p0.distanceTo(camera.position) > 0.9 || q0.angleTo(camera.quaternion) > 0.4; engine.cut = cut; this.cutNow = false; p0.copy(camera.position); q0.copy(camera.quaternion); // a cut is not a movement: no blur in that picture
    const key = `${shift} ${up} ${engine.w} ${engine.h}`; if (key !== this.shift) { this.shift = key; if (shift || up) camera.setViewOffset(engine.w, engine.h, -engine.w * shift, engine.h * up, engine.w, engine.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); } if (v.fov && camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); } engine.render(dt);
  }
}
