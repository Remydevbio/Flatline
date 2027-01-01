const { sin, cos, PI, exp, atan2, max, min } = Math, wrap = (a) => atan2(sin(a), cos(a)), damp = (x, to, k, dt) => to + (x - to) * exp(-k * dt);
/** Follows like a friend with a camera: behind while rolling, from the side during tricks, never glued to a spinning bike. */
export class Cam {
  constructor() { this.az = PI; this.el = 0.13; this.d = 4.4; this.p = null; this.y = 0.95; this.user = 0; this.zoom = 1; this.fov = 40; this.drift = 1; this.bump = 0; this.t = 0; }
  cut() { this.p = null; }
  step(r, pose, i, dt, aspect, mode) {
    this.t += dt; const h = pose.bone.hips.p, one = !r.down && (r.stance.diff > 0 || r.link), tall = aspect < 1; if (i) { if (i.camX || i.camY) { this.az -= i.camX; this.el = max(0.02, min(0.75, this.el + i.camY)); this.user = 2.5; i.camX = i.camY = 0; } } this.user = max(0, this.user - dt);
    const far = (one ? 3.55 : r.down ? 4.1 : 4.4) * this.zoom * (tall ? 1.42 : 1); this.d = damp(this.d, far, 1.6, dt); this.p ??= [h.x, h.z]; const lead = one ? 0 : 0.35 * (1 - (this.off ?? 0)), f = pose.part.wheelR.p.clone().add(pose.part.wheelF.p).multiplyScalar(0.5); this.off = damp(this.off ?? 0, r.fall && !r.fall.soft && r.fall.t < r.fall.up ? 1 : 0, 5, dt); const k = 0.42 * this.off; /* after a fall both stay in the picture, rider and bike */ this.p[0] = damp(this.p[0], h.x + (f.x - h.x) * k + sin(r.h) * lead, 5.5, dt); this.p[1] = damp(this.p[1], h.z + (f.z - h.z) * k + cos(r.h) * lead, 5.5, dt); this.y = damp(this.y, (tall ? 0.72 : 0.86) - 0.1 * this.off + (h.y - 0.9) * 0.4, 4, dt);
    if (!this.user) { if (mode === 'show') this.az += dt * 0.09; else if (!one && !r.down) { const w = wrap(r.h + PI + 0.35 - this.az); this.az += w * (1 - exp(-1.15 * dt)) * min(1, r.speed / 1.2); } else this.az += dt * 0.075 * this.drift; this.el = damp(this.el, one ? 0.11 : 0.15, 0.5, dt); }
    this.bump = damp(this.bump, 0, 7, dt); const shake = this.bump * 0.03, e = this.el + sin(this.t * 41) * shake * 0.4; let d = this.d; const V = this.room, x = () => this.p[0] + sin(this.az) * cos(e) * d, z = () => this.p[1] + cos(this.az) * cos(e) * d; while (d > 2 && V && (x() < V.x0 || x() > V.x1 || z() < V.z0 || z() > V.z1)) d -= 0.1; // stays inside the place
    return { az: this.az + sin(this.t * 0.7) * 0.004 + sin(this.t * 37) * shake * 0.3, el: e + sin(this.t * 0.9) * 0.003, d, fov: this.fov, at: [this.p[0], this.y, this.p[1]] };
  }
}
