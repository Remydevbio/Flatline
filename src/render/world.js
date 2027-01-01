import { THREE, setTexLimit } from './lib.js';
import { key } from './sky.js';
import { Bike, standing } from './bike.js';
import { RiderMesh } from './rider.js';
import { Place } from './place.js';
import { Indoor } from './indoor.js';
import { Pose } from '../sim/pose.js';
import { PLACES } from '../data/places.js';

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
  constructor(engine) { this.engine = engine; this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.08, 6000); this.pose = new Pose(); this.shown = new Shown(); this.half = false; this.built = {}; this.movers = []; engine.onquality = () => { if (!engine.q.mirror) for (const p of Object.values(this.built)) p.then((x) => x.plain?.()); }; }
  /** build: the parts on the bike, see data/shop.js. */
  async build(tell = () => {}, first = 'plaza', build) {
    const { engine } = this; setTexLimit(engine.q.tex); this.bike = new Bike(); this.rider = new RiderMesh(); await Promise.all([this.bike.load(engine.q, build).then(() => tell(0.3)), this.rider.load(engine.q).then(() => tell(0.5))]); this.movers.push(this.bike.group, this.rider.group); await this.go(Object.hasOwn(PLACES, first) ? first : 'plaza').catch((e) => { if (first === 'plaza') throw e; console.warn(e); return this.go('plaza'); }); tell(0.9);
  }
  /** Takes bike and rider to a place. Each is built the first time somebody goes there. */
  async go(id) { const no = (this.trip = (this.trip ?? 0) + 1), p = await (this.built[id] ??= (id === 'plaza' ? new Place() : new Indoor(id)).build(this.engine).catch((e) => { delete this.built[id]; throw e; })); if (no !== this.trip || this.at === id) return p; this.at = id; this.place = p; this.scene = p.scene; for (const o of this.movers) p.scene.add(o); key.dir.value.copy(p.key.dir); key.power.value = p.key.power; this.engine.use(p.scene, this.camera); this.fresh(); await this.engine.warm(); return p; }
  /** After a jump in place or time: nothing trails behind from before. */
  fresh() { this.pose = new Pose(); this.cutNow = true; this.half = false; }
  /** After every step of the physics (1/120 s). The pose is computed 60 times a second on every screen, slow or fast, so every move looks exactly as it does in the tests. */
  tick(r) { this.half = !this.half; if (this.half) return; const cut = this.pose.first; this.pose.update(r, TICK); this.shown.take(this.pose, r.crank, cut); }
  /** The pose for this picture. rest: seconds since the last step of the physics; without it (tools) the pose is computed for right now. */
  show(r, dt, rest) { const { pose, shown } = this; if (rest === undefined || pose.first || !shown.b) { const cut = pose.first; if (dt || cut) pose.update(r, Math.max(dt, 1e-4)); shown.take(pose, r.crank, cut); shown.at(1); } else shown.at((rest + (this.half ? TICK / 2 : 0)) / TICK); this.ready = true; return shown; }
  frame(r, dt, view, shift = 0, up = 0) {
    if (!this.ready) this.show(r, dt); this.rider.group.visible = true; this.ready = false; const pose = this.shown; this.bike.set(pose, pose.crank); this.rider.set(pose); this.rider.wear(pose, dt, this.cutNow); const P = pose.part, B = pose.bone; this.place.follow(B.hips.p); this.place.ground([[P.wheelF.p, 0.13], [P.wheelR.p, 0.13], [B.footL.p, 0.09], [B.footR.p, 0.09], [B.hips.p, 0.24], [P.crank.p, 0.14]]);
    this._look(view ?? { az: 0.9, el: 0.12, d: 4.2, at: [B.hips.p.x, 0.85, B.hips.p.z] }, shift, up, dt);
  }
  /** The bike alone, as it stands in the shop. */
  stage(dt, view, { turn = 0, steer = 0.3, shift = 0, up = 0 } = {}) { const s = standing(turn, steer), P = s.part; this.ready = false; this.rider.group.visible = false; this.bike.set(s, turn); this.place.follow({ x: 0, z: 0 }); this.place.ground([[P.wheelF.p, 0.13], [P.wheelR.p, 0.13], [P.crank.p, 0.14], [P.crank.p, 0.1], [P.wheelF.p, 0.05], [P.wheelR.p, 0.05]]); this._look(view, shift, up, dt); }
  _look(v, shift, up, dt) {
    const { camera, engine } = this, c = v.at; camera.position.set(c[0] + Math.sin(v.az) * Math.cos(v.el) * v.d, c[1] + Math.sin(v.el) * v.d, c[2] + Math.cos(v.az) * Math.cos(v.el) * v.d); camera.lookAt(...c); const q0 = (this.camQ ??= camera.quaternion.clone()), p0 = (this.camP ??= camera.position.clone()), cut = this.cutNow || p0.distanceTo(camera.position) > 0.9 || q0.angleTo(camera.quaternion) > 0.4; engine.cut = cut; this.cutNow = false; p0.copy(camera.position); q0.copy(camera.quaternion); // a cut is not a movement: no blur in that picture
    const key = `${shift} ${up} ${engine.w} ${engine.h}`; if (key !== this.shift) { this.shift = key; if (shift || up) camera.setViewOffset(engine.w, engine.h, -engine.w * shift, engine.h * up, engine.w, engine.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); } if (v.fov && camera.fov !== v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); } engine.render(dt);
  }
}
