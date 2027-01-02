/**
 * Clothes as tubes of yarns: rings that run round and straight yarns from the top to the hem.
 *
 * Every small step lets the cloth fall and drift in the air, then pulls each whole yarn back to its length at once: the equations of
 * one yarn only link neighbours, so two sweeps solve them exactly. That keeps cloth from stretching like rubber with one pass per step.
 * The idea and the yarn equations follow `Cloth` in symplect3d by tuzumi minami (MIT License, see README.md); written new for tubes,
 * rings that close and a moving body. No drawing here, so the tests can check it.
 */
import { breeze } from './air.js';
import { BIKE_PARTS } from './solid.js';
const { sqrt, min, max, abs, exp, ceil, floor, PI, atan2, hypot } = Math, clamp = (x, a, b) => min(b, max(a, x));

/** What the cloth is made of: weight in kg/m², stiffness round and down and across in N/m, `push` the share of it that is left when a yarn is pushed together (folds finer than the grid), `bend` against folding, `air` how much wind it catches, `rub` friction on the body, `calm` how fast motion dies in it. */
export const FABRIC = {
  jersey: { weight: 0.19, round: 260, down: 700, push: 0.03, skew: 10, bend: 3, air: 0.55, rub: 0.35, calm: 1.6 },
  denim: { weight: 0.36, round: 5000, down: 9000, push: 0.02, skew: 90, bend: 40, air: 0.36, rub: 0.45, calm: 2.2 },
};

export class Tube {
  /** rest: x y z of every crossing, ring by ring from the top. The first `pins` rings follow the body. own: how many of the last `hits` it goes round. wide: extra width at the hem, as a share. reach: how far a crossing may leave its place on the body, at the hem. */
  constructor({ name, cols, rows, rest, pins = 2, fabric, reach = 0.2, rise = null, wide = 0, hits = [] }) {
    const n = cols * rows, F = (k = 1) => new Float64Array(n * k); Object.assign(this, { name, cols, rows, n, pins, fabric, rise, hits: hits.map((x) => [x].flat()[0]), extra: hits.map((x) => [x].flat()[1] ?? 0), rest, p: F(3), o: F(3), t: F(3), s: F(3), nr: F(3), nb: F(3), w: F(), lr: F(), ld: F(), da: F(), db: F(), br: F(), bd: F(), lim: F(), stop: F().fill(1), near: new Uint32Array(n), h: 1 / 240 });
    const m = max(cols, rows) + 1; this.y = { x: new Float64Array(m), y: new Float64Array(m), z: new Float64Array(m), u: new Float64Array(m), l: new Float64Array(m), g: new Float64Array(m), v: new Float64Array(m) };
    const dist = (a, b) => hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, e = r * cols + ((c + 1) % cols), q = r * cols + ((c + cols - 1) % cols), low = r + 1 < rows; this.lr[i] = dist(i, e); this.br[i] = dist(q, e);
      if (low) { this.ld[i] = dist(i, i + cols); this.da[i] = dist(i, e + cols); this.db[i] = dist(e, i + cols); } if (r && low) this.bd[i] = dist(i - cols, i + cols);
      const area = 0.5 * (dist(q, e)) * (r && low ? 0.5 * dist(i - cols, i + cols) : 0.5 * (low ? dist(i, i + cols) : dist(i, i - cols))); this.w[i] = r < pins ? 0 : 1 / max(2e-5, fabric.weight * area); const v = clamp((r - pins + 1) / (rows - pins), 0, 1); this.lim[i] = reach * (0.15 + 0.85 * v); this.lr[i] *= 1 + wide * v; this.br[i] *= 1 + wide * v;
    }
    this.sign = 1; this.p.set(rest); this.normals(this.p, this.nr); let out = 0; for (let r = 0; r < rows; r++) { let x = 0, z = 0, y = 0; for (let c = 0; c < cols; c++) { const i = (r * cols + c) * 3; x += rest[i] / cols; y += rest[i + 1] / cols; z += rest[i + 2] / cols; } for (let c = 0; c < cols; c++) { const i = (r * cols + c) * 3; out += (rest[i] - x) * this.nr[i] + (rest[i + 1] - y) * this.nr[i + 1] + (rest[i + 2] - z) * this.nr[i + 2]; } } if (out < 0) this.sign = -1;
  }
  /** Directions that point out of the cloth. */
  normals(p, out) {
    const { cols: N, rows: M, sign } = this; for (let r = 0; r < M; r++) { const a = (r ? r - 1 : 0) * N, b = (r + 1 < M ? r + 1 : r) * N, k = r * N; for (let c = 0; c < N; c++) { const e = (k + (c + 1 === N ? 0 : c + 1)) * 3, q = (k + (c ? c - 1 : N - 1)) * 3, u = (a + c) * 3, d = (b + c) * 3, i = (k + c) * 3, x1 = p[e] - p[q], y1 = p[e + 1] - p[q + 1], z1 = p[e + 2] - p[q + 2], x2 = p[d] - p[u], y2 = p[d + 1] - p[u + 1], z2 = p[d + 2] - p[u + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = sign / (sqrt(x * x + y * y + z * z) || 1); out[i] = x * l; out[i + 1] = y * l; out[i + 2] = z * l; } }
  }
  /** A second cut of the same garment, `by(x, y, z)` metres higher at each point; `raise` blends between both, places and lengths of the yarns. */
  hoists(by) {
    const { rest, n, cols } = this, K = ['lr', 'ld', 'da', 'db', 'br', 'bd'], wide = this.lr.map((l, i) => l / (hypot(...[0, 1, 2].map((c) => rest[i * 3 + c] - rest[(i - (i % cols) + ((i + 1) % cols)) * 3 + c])) || 1)), low = Float32Array.from(rest), up = Float32Array.from({ length: n }, (_, i) => by(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2])); this.up0 = { low, up, K, A: K.map((k) => this[k].slice()), at: 0 };
    const d = (a, b) => hypot(low[a * 3] - low[b * 3], low[a * 3 + 1] + up[a] - low[b * 3 + 1] - up[b], low[a * 3 + 2] - low[b * 3 + 2]); this.up0.B = K.map((k) => this[k].map((v, i) => { if (!v) return 0; const e = i - (i % cols) + ((i + 1) % cols), q = i - (i % cols) + ((i + cols - 1) % cols); return k === 'lr' ? d(i, e) * wide[i] : k === 'br' ? d(q, e) * wide[i] : k === 'ld' ? d(i, i + cols) : k === 'da' ? d(i, e + cols) : k === 'db' ? d(e, i + cols) : d(i - cols, i + cols); }));
  }
  raise(h) { const U = this.up0; if (abs(h - U.at) < 1e-3) return; U.at = h; for (let i = 0; i < this.n; i++) this.rest[i * 3 + 1] = U.low[i * 3 + 1] + U.up[i] * h; U.K.forEach((k, c) => { const o = this[k], a = U.A[c], b = U.B[c]; for (let i = 0; i < this.n; i++) o[i] = a[i] + (b[i] - a[i]) * h; }); }
  /** Starts again from where the body holds the cloth. */
  place() { this.p.set(this.t); this.o.set(this.t); this.s.set(this.t); }

  /** One picture. stop: how far a crossing may go inwards from its place, the room there is between garment and body. axis: the way up along the trunk, where `rise` counts. hit: rounded cones [ax, ay, az, bx, by, bz, ra, rb] now, hit0: the same one picture ago. discs: wheels near the cloth, [middle, axle]. wind in m/s. */
  step(dt, sub, hit, hit0, wind, axis, discs = []) {
    const { p, o, t, s, w, n, nr, nb, near, lim, stop, rise, fabric: f, cols: N, pins } = this, h = dt / sub, calm = exp(-f.calm * h), change = h / this.h, first = pins * N; this.h = h; this.normals(p, nr); this.normals(t, nb);
    // a holder that leaps further than small steps can follow takes the cloth along
    let lx = 0, ly = 0, lz = 0; for (let i = first - N, j = i * 3; i < first; i++, j += 3) { lx += (t[j] - s[j]) / N; ly += (t[j + 1] - s[j + 1]) / N; lz += (t[j + 2] - s[j + 2]) / N; } const leap = hypot(lx, ly, lz), take = leap > 0.015 * sub ? 1 - (0.015 * sub) / leap : 0; if (take) for (let i = first, j = first * 3; i < n; i++, j += 3) { p[j] += lx * take; p[j + 1] += ly * take; p[j + 2] += lz * take; o[j] += lx * take; o[j + 1] += ly * take; o[j + 2] += lz * take; }
    // which parts of body and bike can touch a crossing during this picture
    const free = this._caught(dt), H = hit.length, extra = (this.X ??= new Float64Array(31)), reach = (this.R ??= new Float64Array(31)), body = H - this.extra.length, low = 2 ** body - 1; for (let k = 0; k < H; k++) extra[k] = k < body ? 0 : this.extra[k - body]; for (let k = 0; k < hit.length; k++) { const a = hit0[k], b = hit[k]; reach[k] = min(0.4, max(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hypot(b[3] - a[3], b[4] - a[4], b[5] - a[5]))); }
    for (let i = first; i < n; i++) { let bits = 0; const x = t[i * 3], y = t[i * 3 + 1], z = t[i * 3 + 2], X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2]; for (let k = 0; k < H; k++) { const c = hit[k], r = max(c[6], c[7]) + extra[k] + 0.07 + reach[k]; if (gap2(c, x, y, z) < r * r || gap2(c, X, Y, Z) < r * r) bits |= 1 << k; } near[i] = bits; }
    const push = 0.6 * f.air / f.weight, mu = f.rub, L = (this.L ??= Array.from({ length: 31 }, () => new Float64Array(8))), ar = 1 / (f.round * h * h), ad = 1 / (f.down * h * h), as = 1 / (f.skew * h * h), ab = 1 / (f.bend * h * h);
    const every = 2 ** H - 1; for (let q = 1; q <= sub; q++) {
      const g = q / sub, back = (q - 1) / sub, keep = q > 1 ? calm : calm * change; // the last step may have had another length
      for (let i = 0; i < first * 3; i++) { o[i] = p[i]; p[i] = s[i] + (t[i] - s[i]) * g; }
      for (let i = first, j = first * 3; i < n; i++, j += 3) {
        let x = (p[j] - o[j]) * keep, y = (p[j + 1] - o[j + 1]) * keep, z = (p[j + 2] - o[j + 2]) * keep; const nx = nr[j], ny = nr[j + 1], nz = nr[j + 2], rel = (wind[0] - x / h) * nx + (wind[1] - y / h) * ny + (wind[2] - z / h) * nz, a = rel * min(push * abs(rel) * h, 0.35) * h;
        x += nx * a; y += ny * a - 9.81 * h * h; z += nz * a; const v = x * x + y * y + z * z, cap = 14 * h; if (v > cap * cap) { const k = cap / sqrt(v); x *= k; y *= k; z *= k; } o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; p[j] += x; p[j + 1] += y; p[j + 2] += z;
      }
      this._fold(ab); this._skew(as); this._down(ad, ad / f.push); this._round(ar, ar / f.push);
      for (let k = 0; k < H; k++) { const a = hit0[k], b = hit[k], l = L[k]; for (let i = 0; i < 6; i++) l[i] = a[i] + (b[i] - a[i]) * g; const thin = k >= body && k < body + this.loose ? free : 1; l[6] = (b[6] + extra[k]) * thin; l[7] = (b[7] + extra[k]) * thin; }
      for (let i = first, j = first * 3; i < n; i++, j += 3) {
        const tx = s[j] + (t[j] - s[j]) * g, ty = s[j + 1] + (t[j + 1] - s[j + 1]) * g, tz = s[j + 2] + (t[j + 2] - s[j + 2]) * g; let dx = p[j] - tx, dy = p[j + 1] - ty, dz = p[j + 2] - tz; const d2 = dx * dx + dy * dy + dz * dz, m = lim[i]; if (d2 > m * m) { const k = m / sqrt(d2), x = tx + dx * k, y = ty + dy * k, z = tz + dz * k; o[j] += x - p[j]; o[j + 1] += y - p[j + 1]; o[j + 2] += z - p[j + 2]; p[j] = x; p[j + 1] = y; p[j + 2] = z; }
        { const nx = nb[j], ny = nb[j + 1], nz = nb[j + 2], deep = (tx - p[j]) * nx + (ty - p[j + 1]) * ny + (tz - p[j + 2]) * nz - stop[i]; if (deep > 0) { const x = nx * deep, y = ny * deep, z = nz * deep; p[j] += x; p[j + 1] += y; p[j + 2] += z; o[j] += x; o[j + 1] += y; o[j + 2] += z; } } // never through the body to its other side
        if (rise) { const up = (p[j] - tx) * axis[0] + (p[j + 1] - ty) * axis[1] + (p[j + 2] - tz) * axis[2] - rise[i]; if (up > 0) { const k = up * 0.3; p[j] -= axis[0] * k; p[j + 1] -= axis[1] * k; p[j + 2] -= axis[2] * k; o[j] -= axis[0] * k; o[j + 1] -= axis[1] * k; o[j + 2] -= axis[2] * k; } }
        for (const d of discs) { // wheels: spokes and tyre are one flat disc, and the cloth stays on the side of it where the body is
          const x = p[j] - d[0], y = p[j + 1] - d[1], z = p[j + 2] - d[2], h = x * d[3] + y * d[4] + z * d[5]; if (abs(h) > 0.026) continue; const r = sqrt(max(0, x * x + y * y + z * z - h * h)); if (r > 0.25) continue; const a = (tx - d[0]) * d[3] + (ty - d[1]) * d[4] + (tz - d[2]) * d[5], g = abs(a) > 0.02 ? (a < 0 ? -1 : 1) : h < 0 ? -1 : 1, side = 0.026 - g * h, rim = 0.25 - r; let X, Y, Z; if (rim < side && r > 0.15) { const k = rim / r; X = (x - h * d[3]) * k; Y = (y - h * d[4]) * k; Z = (z - h * d[5]) * k; } else { X = d[3] * g * side; Y = d[4] * g * side; Z = d[5] * g * side; } p[j] += X; p[j + 1] += Y; p[j + 2] += Z; o[j] += X; o[j + 1] += Y; o[j + 2] += Z;
        }
        if (q === sub && body) { // nothing of the bike gets between body and cloth: seen from the body, the cloth ends before the first tube
          const ax = tx - nb[j] * stop[i], ay = ty - nb[j + 1] * stop[i], az = tz - nb[j + 2] * stop[i]; for (let bits = near[i] & low, k = 0; bits; bits >>>= 1, k++) { if (!(bits & 1)) continue; const c = L[k], ux = p[j] - ax, uy = p[j + 1] - ay, uz = p[j + 2] - az, vx = c[3] - c[0], vy = c[4] - c[1], vz = c[5] - c[2], wx = ax - c[0], wy = ay - c[1], wz = az - c[2], A = ux * ux + uy * uy + uz * uz, D = vx * vx + vy * vy + vz * vz, E = ux * vx + uy * vy + uz * vz, P = ux * wx + uy * wy + uz * wz, Q = vx * wx + vy * wy + vz * wz, den = A * D - E * E; if (A < 1e-8) break;
            let g = den > 1e-12 ? clamp((E * Q - P * D) / den, 0, 1) : 0, u = (E * g + Q) / D; if (u < 0) { u = 0; g = clamp(-P / A, 0, 1); } else if (u > 1) { u = 1; g = clamp((E - P) / A, 0, 1); } const x = wx + ux * g - vx * u, y = wy + uy * g - vy * u, z = wz + uz * g - vz * u, r = c[6] + (c[7] - c[6]) * u + 0.007, d2 = x * x + y * y + z * z; if (d2 >= r * r) continue;
            const to = max(0, g - sqrt((r * r - d2) / (A * max(0.2, 1 - (E * E) / (A * D)))) ); if (to >= 1) continue; const X = -ux * (1 - to), Y = -uy * (1 - to), Z = -uz * (1 - to); p[j] += X; p[j + 1] += Y; p[j + 2] += Z; o[j] += X; o[j + 1] += Y; o[j + 2] += Z; }
        }
        let held = 0; for (let bits = q === sub ? every : near[i], k = 0; bits; bits >>>= 1, k++) { // the last step looks at every part: a hem can fly further in a long picture than the list of near ones covers
          if (!(bits & 1)) continue; const c = L[k], ex = c[3] - c[0], ey = c[4] - c[1], ez = c[5] - c[2], u = clamp(((p[j] - c[0]) * ex + (p[j + 1] - c[1]) * ey + (p[j + 2] - c[2]) * ez) / (ex * ex + ey * ey + ez * ez + 1e-12), 0, 1), r = c[6] + (c[7] - c[6]) * u; dx = p[j] - c[0] - ex * u; dy = p[j + 1] - c[1] - ey * u; dz = p[j + 2] - c[2] - ez * u; const e2 = dx * dx + dy * dy + dz * dz; if (e2 >= r * r || e2 < 1e-12) continue;
          const e = sqrt(e2), deep = r - e, nx = dx / e, ny = dy / e, nz = dz / e; p[j] += nx * deep; p[j + 1] += ny * deep; p[j + 2] += nz * deep;
          // the body carries the cloth along: friction against the motion of the part it lies on
          const A = hit0[k], B = hit[k], step = g - back, bx = ((B[0] - A[0]) * (1 - u) + (B[3] - A[3]) * u) * step, by = ((B[1] - A[1]) * (1 - u) + (B[4] - A[4]) * u) * step, bz = ((B[2] - A[2]) * (1 - u) + (B[5] - A[5]) * u) * step; let vx = p[j] - o[j] - bx, vy = p[j + 1] - o[j + 1] - by, vz = p[j + 2] - o[j + 2] - bz; const vn = vx * nx + vy * ny + vz * nz; if (vn > 0) { o[j] += nx * vn; o[j + 1] += ny * vn; o[j + 2] += nz * vn; } /* cloth does not bounce */ vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; const vt = sqrt(vx * vx + vy * vy + vz * vz), k2 = vt > 1e-9 ? min(1, (mu * deep) / vt + mu * 0.15) : 0; p[j] -= vx * k2; p[j + 1] -= vy * k2; p[j + 2] -= vz * k2; if (held++) { o[j] = p[j] - bx; o[j + 1] = p[j + 1] - by; o[j + 2] = p[j + 2] - bz; } // squeezed from two sides: held fast
        }
        if (p[j + 1] < 0.004) p[j + 1] = 0.004;
      }
    }
    s.set(t);
  }
  /** A knee that comes up to the chest can catch the hem, and then the shirt hangs over the thigh although it does not go round it. What stays pulled long slips off: that part of the body gets thin for a moment. Gives how thick it is now, 0 to 1. */
  _caught(dt) {
    const { p, ld, cols: N, n, pins } = this; if (!this.loose) return 1; let sum = 0; for (let i = pins * N, j = i * 3, a = j - N * 3; i < n; i++, j += 3, a += 3) sum += max(0, hypot(p[j] - p[a], p[j + 1] - p[a + 1], p[j + 2] - p[a + 2]) / ld[i - N] - 1);
    const long = sum / (n - pins * N); this.held = long > 0.07 ? (this.held ?? 0) + dt : long < 0.03 ? 0 : this.held ?? 0; return (this.thick = clamp((this.thick ?? 1) + (this.held > 0.08 ? -dt / 0.1 : dt / 0.25), 0, 1));
  }
  /** Resists folding: keeps every second crossing apart. */
  _fold(al) {
    const { p, w, br, bd, cols: N, rows: M, pins } = this; for (let r = pins; r < M; r++) for (let c = 0; c < N; c++) { const k = r * N; spring(p, w, k + (c ? c - 1 : N - 1), k + (c + 1 === N ? 0 : c + 1), br[k + c], al); if (r + 1 < M) spring(p, w, k - N + c, k + N + c, bd[k + c], al); }
  }
  /** Resists being pulled askew. */
  _skew(al) { const { p, w, da, db, cols: N, rows: M, pins } = this; for (let r = pins - 1; r < M - 1; r++) for (let c = 0; c < N; c++) { const i = r * N + c, e = r * N + (c + 1 === N ? 0 : c + 1); spring(p, w, i, e + N, da[i], al); spring(p, w, e, i + N, db[i], al); } }
  /** Straight yarns, each one solved as a whole from the body to the hem. */
  _down(al, soft) {
    const { p, w, ld, cols: N, rows: M, pins } = this, { x: X, y: Y, z: Z, u: U, l: D } = this.y, K = M - pins; for (let c = 0; c < N; c++) {
      let px = 0, py = 0, pz = 0, piv = 0, load = 0; for (let k = 0, a = (pins - 1) * N + c; k < K; k++, a += N) { const i = a * 3, j = i + N * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], len = sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, x = dx / len, y = dy / len, z = dz / len, w0 = w[a], low = k ? -w0 * (px * x + py * y + pz * z) : 0, up = low * piv; piv = 1 / (w0 + w[a + N] + (len < ld[a] ? soft : al) - low * up); load = (ld[a] - len - low * load) * piv; X[k] = px = x; Y[k] = py = y; Z[k] = pz = z; U[k] = up; D[k] = load; }
      let ten = 0, up = 0, fx = 0, fy = 0, fz = 0; for (let k = K - 1, a = (M - 1) * N + c; k >= 0; k--, a -= N) { ten = D[k] - up * ten; up = U[k]; const x = X[k] * ten, y = Y[k] * ten, z = Z[k] * ten, m = w[a], j = a * 3; p[j] += m * (x - fx); p[j + 1] += m * (y - fy); p[j + 2] += m * (z - fz); fx = x; fy = y; fz = z; }
    }
  }
  /** Rings, each one solved as a whole. The last piece meets the first, which adds one correction (Sherman-Morrison). */
  _round(al, soft) {
    const { p, w, lr, cols: N, rows: M, pins } = this, { x: X, y: Y, z: Z, u: U, l: D, g: G, v: Q } = this.y; for (let r = pins; r < M; r++) {
      const b = r * N; for (let c = 0; c < N; c++) { const i = (b + c) * 3, j = (b + (c + 1 === N ? 0 : c + 1)) * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], len = sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; X[c] = dx / len; Y[c] = dy / len; Z[c] = dz / len; Q[c] = lr[b + c] - len; }
      const w0 = w[b], a1 = (c) => (Q[c] > 0 ? soft : al), corner = -w0 * (X[N - 1] * X[0] + Y[N - 1] * Y[0] + Z[N - 1] * Z[0]), a0 = w0 + w[b + 1] + a1(0), gam = -a0; let piv = 0, load = 0, g = 0; for (let c = 0; c < N; c++) { const m = w[b + c], m1 = w[b + (c + 1 === N ? 0 : c + 1)], low = c ? -m * (X[c - 1] * X[c] + Y[c - 1] * Y[c] + Z[c - 1] * Z[c]) : 0, up = low * piv, diag = m + m1 + a1(c) - (c ? 0 : gam) - (c === N - 1 ? (corner * corner) / gam : 0); piv = 1 / (diag - low * up); load = (Q[c] - low * load) * piv; g = ((c ? (c === N - 1 ? corner : 0) : gam) - low * g) * piv; U[c] = up; D[c] = load; G[c] = g; }
      for (let c = N - 2; c >= 0; c--) { D[c] -= U[c + 1] * D[c + 1]; G[c] -= U[c + 1] * G[c + 1]; } const k = (D[0] + (corner / gam) * D[N - 1]) / (1 + G[0] + (corner / gam) * G[N - 1]);
      for (let c = 0; c < N; c++) { const ten = D[c] - k * G[c], i = (b + c) * 3, e = c + 1 === N ? 0 : c + 1, j = (b + e) * 3, m = w[b + c] * ten, m1 = w[b + e] * ten; p[i] -= X[c] * m; p[i + 1] -= Y[c] * m; p[i + 2] -= Z[c] * m; p[j] += X[c] * m1; p[j + 1] += Y[c] * m1; p[j + 2] += Z[c] * m1; }
    }
  }
}
const spring = (p, w, a, b, rest, al) => { const wa = w[a], wb = w[b], s = wa + wb; if (s === 0) return; const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = sqrt(x * x + y * y + z * z) || 1e-9, k = (rest - l) / ((s + al) * l), ka = k * wa, kb = k * wb; p[i] -= x * ka; p[i + 1] -= y * ka; p[i + 2] -= z * ka; p[j] += x * kb; p[j + 1] += y * kb; p[j + 2] += z * kb; };
const gap2 = (c, x, y, z) => { const ex = c[3] - c[0], ey = c[4] - c[1], ez = c[5] - c[2], u = clamp(((x - c[0]) * ex + (y - c[1]) * ey + (z - c[2]) * ez) / (ex * ex + ey * ey + ez * ez + 1e-12), 0, 1), dx = x - c[0] - ex * u, dy = y - c[1] - ey * u, dz = z - c[2] - ez * u; return dx * dx + dy * dy + dz * dz; };
/** The turn that takes the cloth from its place on the body (directions n0, points a) to where it is now (n1, b). j: this crossing, u and d: the ones above and below. */
const fr = new Float64Array(18), twist = (q, n0, a, n1, b, j, u, d) => {
  for (let k = 0; k < 2; k++) { const n = k ? n1 : n0, v = k ? b : a, o = k * 9, nx = n[j], ny = n[j + 1], nz = n[j + 2]; let x = v[d] - v[u], y = v[d + 1] - v[u + 1], z = v[d + 2] - v[u + 2]; const e = x * nx + y * ny + z * nz; x -= e * nx; y -= e * ny; z -= e * nz; const l = 1 / (sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l; fr[o] = nx; fr[o + 1] = ny; fr[o + 2] = nz; fr[o + 3] = x; fr[o + 4] = y; fr[o + 5] = z; fr[o + 6] = ny * z - nz * y; fr[o + 7] = nz * x - nx * z; fr[o + 8] = nx * y - ny * x; }
  const m = (r, c) => fr[9 + r] * fr[c] + fr[12 + r] * fr[3 + c] + fr[15 + r] * fr[6 + c], xx = m(0, 0), yy = m(1, 1), zz = m(2, 2), t = 1 + xx + yy + zz; if (t > 0.05) { const k = 0.5 / sqrt(t); q[0] = (m(2, 1) - m(1, 2)) * k; q[1] = (m(0, 2) - m(2, 0)) * k; q[2] = (m(1, 0) - m(0, 1)) * k; } else { let x = sqrt(max(0, 1 + xx - yy - zz)) / 2, y = sqrt(max(0, 1 - xx + yy - zz)) / 2, z = sqrt(max(0, 1 - xx - yy + zz)) / 2; if (m(2, 1) < m(1, 2)) x = -x; if (m(0, 2) < m(2, 0)) y = -y; if (m(1, 0) < m(0, 1)) z = -z; const l = 0.999 / (hypot(x, y, z) || 1); q[0] = x * l; q[1] = y * l; q[2] = z * l; }
};

// ---------------------------------------------------------------- from the finished garment to its tubes
/** Where a point lies on a tube: turn round the axis from 0 to 1, and way along it in metres. */
const polar = (S, x, y, z) => { const a = S.a, d = S.d, vx = x - a[0], vy = y - a[1], vz = z - a[2], s = vx * d[0] + vy * d[1] + vz * d[2], rx = vx - s * d[0], ry = vy - s * d[1], rz = vz - s * d[2], e = S.e, g = S.g, c = rx * e[0] + ry * e[1] + rz * e[2], q = rx * g[0] + ry * g[1] + rz * g[2]; return [(atan2(q, c) / (2 * PI) + 1) % 1, s, hypot(c, q)]; };
/** Prepares a tube: its axis from `a` to `b`, the ring where the cloth starts to be free, and the outline of the hem. mesh: { pos, idx, skin, weight, keep(i) } with typed arrays. */
export function measure(spec, mesh) {
  const { a, b } = spec, l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = [0, 1, 2].map((i) => (b[i] - a[i]) / l), f = abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], k = f[0] * d[0] + f[1] * d[1] + f[2] * d[2]; let e = f.map((v, i) => v - k * d[i]); const el = hypot(...e); e = e.map((v) => v / el); const g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], S = { ...spec, d, e, g }, N = spec.cols, hem = new Float64Array(N).fill(-1), n = mesh.pos.length / 3;
  for (let i = 0; i < n; i++) { if (!mesh.keep(i)) continue; const [u, s] = polar(S, mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]), c = u * N; for (const q of [floor(c), ceil(c)]) { const j = q % N; if (abs(c - q) < 0.62 && s > hem[j]) hem[j] = s; } }
  for (let c = 0; c < N; c++) if (hem[c] < 0) hem[c] = max(hem[(c + 1) % N], hem[(c + N - 1) % N]); S.hem = hem; return S;
}
const hemAt = (S, u) => { const c = u * S.cols, i = floor(c) % S.cols, f = c - floor(c); return S.hem[i] * (1 - f) + S.hem[(i + 1) % S.cols] * f; };
/** Place of a point on the grid of a tube: column (0 to cols) and ring (0 to rows - 1). */
export const locate = (S, x, y, z) => { const [u, s, r] = polar(S, x, y, z); return [u * S.cols, ((s - S.top) / (hemAt(S, u) - S.top)) * (S.rows - 1), r]; };
/** Reads the crossings off the garment: rest place and the bones each one follows. */
export function weave(S, mesh, joints = 6) {
  const { cols: N, rows: M } = S, n = N * M, rest = new Float32Array(n * 3), far = new Float32Array(n).fill(-1), W = Array.from({ length: n }, () => null), { pos, idx, skin, weight, keep } = mesh, at = new Map(), of = (i) => { let v = at.get(i); if (!v) at.set(i, (v = locate(S, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]))); return v; };
  const put = (j, r, list) => { if (r <= far[j]) return; far[j] = r; const q = new Map(); for (let c = 0; c < 3; c++) rest[j * 3 + c] = 0; for (const [i, f] of list) { for (let c = 0; c < 3; c++) rest[j * 3 + c] += pos[i * 3 + c] * f; for (let c = 0; c < 4; c++) { const v = weight[i * 4 + c] * f; if (v > 0) q.set(skin[i * 4 + c], (q.get(skin[i * 4 + c]) ?? 0) + v); } } W[j] = q; };
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k], b = idx[k + 1], c = idx[k + 2]; if (!keep(a) || !keep(b) || !keep(c)) continue; const A = of(a), B = of(b), C = of(c), near = (x) => x + N * Math.round((A[0] - x) / N), bx = near(B[0]), cx = near(C[0]), D = (bx - A[0]) * (C[1] - A[1]) - (cx - A[0]) * (B[1] - A[1]); if (abs(D) < 1e-12) continue; const y0 = max(0, ceil(min(A[1], B[1], C[1]) - 1e-6)), y1 = min(M - 1, floor(max(A[1], B[1], C[1]) + 1e-6)); if (y1 < y0) continue;
    for (let x = ceil(min(A[0], bx, cx) - 1e-6); x <= max(A[0], bx, cx) + 1e-6; x++) for (let y = y0; y <= y1; y++) { const fb = ((x - A[0]) * (C[1] - A[1]) - (cx - A[0]) * (y - A[1])) / D, fc = ((bx - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / D, fa = 1 - fb - fc; if (fa < -1e-4 || fb < -1e-4 || fc < -1e-4) continue; put(y * N + (((x % N) + N) % N), fa * A[2] + fb * B[2] + fc * C[2], [[a, fa], [b, fb], [c, fc]]); }
  }
  for (let j = 0; j < n; j++) if (!W[j]) { const x = j % N, y = floor(j / N); let best = 1e9, bi = -1; for (const [i, v] of at) { let dx = abs(v[0] - x); dx = min(dx, N - dx); const e = dx * dx + (v[1] - y) ** 2; if (e < best) { best = e; bi = i; } } put(j, 0, [[bi, 1]]); }
  const bone = new Uint16Array(n * joints), share = new Float32Array(n * joints); W.forEach((q, j) => { const l = [...q].sort((a, b) => b[1] - a[1]).slice(0, joints), sum = l.reduce((s, x) => s + x[1], 0); l.forEach(([b, v], c) => { bone[j * joints + c] = b; share[j * joints + c] = v / sum; }); }); return { rest, bone, share, joints };
}

// ---------------------------------------------------------------- the rider's clothes
/** The trousers are wide and their crotch hangs 15 cm below the body. With the stem between the legs it is up against the body: by how many metres this point of the trousers is then higher (x, y, z in the rest position). */
export function hoist(x, y) {
  const LOW = 0.613, TOP = 0.768, FROM = 0.34, END = 0.85; if (y <= FROM || y >= END) return 0; const c = (0.103 + 0.09 * max(0, 0.7 - y) - abs(x)) / 0.095, w = clamp((c - 0.3) / 0.6, 0, 1), f = y < LOW ? (y - FROM) / (LOW - FROM) : (END - y) / (END - LOW); return (TOP - LOW) * w * w * (3 - 2 * w) * f;
}
const mir = (v) => [-v[0], v[1], v[2]];
/** Body and bike as rounded cones: bone and rest place of both ends, and the radius there. */
const PARTS = (J) => {
  const P = { pelL: ['hips', [0.062, 0.80, 0.008], 0.094, 'hips', [0.055, 0.90, 0.010], 0.090], belL: ['belly', [0.050, 0.93, 0.012], 0.086, 'chest', [0.050, 1.08, 0.022], 0.086], ribL: ['chest', [0.055, 1.08, 0.022], 0.090, 'chest', [0.060, 1.19, 0.030], 0.096], thighL: ['thighL', J.thighL, 0.082, 'shinL', J.shinL, 0.058], shinL: ['shinL', J.shinL, 0.060, 'footL', J.footL, 0.046], shoeL: ['footL', [0.170, 0.032, 0.012], 0.051, 'footL', [0.172, 0.018, 0.186], 0.047], ankleL: ['footL', [0.169, 0.104, 0.022], 0.049, 'footL', [0.170, 0.045, 0.012], 0.051], armL: ['armL', J.armL, 0.055, 'foreL', J.foreL, 0.043], foreL: ['foreL', J.foreL, 0.042, 'handL', J.handL, 0.032] };
  for (const [k, [a, x, r, b, y, q]] of Object.entries(P)) { const R = (n) => n.replace(/L$/, 'R'), side = (n) => (/[a-z]L$/.test(n) && n !== 'hips' ? R(n) : n); P[R(k)] = [side(a), mir(x), r, side(b), mir(y), q]; } return P;
};
const SET = (J, q) => { // q: 1 fine, 0 light
  const leg = (s) => ({ name: `leg${s}`, mesh: 'jeans', a: [0.103 * (s === 'L' ? 1 : -1), 0.70, 0.028], b: [0.166 * (s === 'L' ? 1 : -1), 0.0, 0.0], top: 0.035, pins: 2, cols: q ? 32 : 20, rows: q ? 26 : 17, reach: 0.15, fabric: FABRIC.denim, hits: [`thigh${s === 'L' ? 'R' : 'L'}`, `shin${s === 'L' ? 'R' : 'L'}`, `shoe${s}`, `ankle${s}`, `shin${s}`, `thigh${s}`], own: 4, keep: (x, y) => y < 0.70 && (s === 'L' ? x > 0 : x < 0) });
  const arm = (s) => { const a = J[`arm${s}`], b = J[`fore${s}`]; return { name: `arm${s}`, mesh: 'tee', a, b, top: 0.102, pins: 2, cols: q ? 32 : 20, rows: q ? 10 : 7, reach: 0.13, fabric: FABRIC.jersey, hits: [`fore${s}`, `arm${s}`], own: 2, sleeve: s }; };
  return [{ name: 'body', mesh: 'tee', a: [0, 1.112, 0.028], b: [0, 0.77, 0.036], top: 0.0, pins: 2, cols: q ? 64 : 40, rows: q ? 20 : 13, reach: 0.30, rise: [0.09, 0.18], wide: 0.16, fabric: FABRIC.jersey, hits: [['thighL', 0.038], ['thighR', 0.038], ['pelL', 0.012], ['pelR', 0.012], 'belL', 'belR', 'ribL', 'ribR'], own: 6, sleeve: '' }, arm('L'), arm('R'), leg('L'), leg('R')];
};

const RATE = 240; // small steps a second
export class Outfit {
  /** meshes: { tee, jeans }, each { pos, idx, skin, weight }. names: bones in the order of `skin`. J: rest place of the bones. bike: measures of the frame. */
  constructor(meshes, names, J, bike, fine = true) {
    this.J = J; this.names = names; this.parts = PARTS(J); this.time = 0; const arms = this.arms = new Set(names.flatMap((n, i) => (/^(arm|arm2|fore|fore2|hand)[LR]$/.test(n) ? [i] : [])));
    for (const m of [meshes.tee]) { const n = m.pos.length / 3; m.sleeve = new Uint8Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < 4; c++) if (arms.has(m.skin[i * 4 + c])) s += m.weight[i * 4 + c]; if (s > 0.5) m.sleeve[i] = m.pos[i * 3] > 0 ? 1 : 2; } }
    this.specs = SET(J, fine ? 1 : 0).map((s) => { const m = meshes[s.mesh], side = s.sleeve === undefined ? -1 : { '': 0, L: 1, R: 2 }[s.sleeve], mesh = { ...m, keep: s.keep ? (i) => s.keep(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]) : (i) => m.sleeve[i] === side }; return Object.assign(measure(s, mesh), { cloth: mesh }); });
    this.tubes = this.specs.map((S) => { const w = weave(S, S.cloth), t = new Tube({ ...S, rest: w.rest }); t.weave = w; t.loose = S.name === 'body' ? S.hits.length - S.own : 0; if (S.mesh === 'jeans') t.hoists(hoist); for (let i = 0; i < t.n; i++) { let gap = 1; for (const [k, more] of S.hits.slice(-S.own).map((h) => [h, 0].flat())) { const [, a, ra, , b, rb] = this.parts[k], c = [...a, ...b, ra, rb]; gap = min(gap, sqrt(gap2(c, w.rest[i * 3], w.rest[i * 3 + 1], w.rest[i * 3 + 2])) - max(ra, rb) - more); } t.stop[i] = max(0.006, gap) + 0.02; } if (S.rise) t.rise = Float64Array.from({ length: t.n }, (_, i) => { const f = clamp((w.rest[i * 3 + 2] + 0.02) / 0.14, 0, 1); return S.rise[0] + (S.rise[1] - S.rise[0]) * f; }); delete S.cloth; return t; }); this.count = 0; for (const t of this.tubes) { t.base = this.count; this.count += t.n; }
    this.bike = Object.fromEntries(BIKE_PARTS.map(([k, ...c]) => [k, c]));
    this.now = {}; this.was = {}; for (const k of [...Object.keys(this.parts), ...Object.keys(this.bike)]) { this.now[k] = new Float64Array(8); this.was[k] = new Float64Array(8); } for (const t of this.tubes) { t.onN = t.hits.map((k) => this.now[k]); t.onW = t.hits.map((k) => this.was[k]); }
    this.mat = new Float64Array(names.length * 12); this.wind = [0, 0, 0]; this.up = [0, 1, 0]; this.first = true;
  }
  /** For a drawn mesh, where each vertex lies on the cloth: first crossing of its ring, column, way to the next ring, crossings in a ring. All 0 above the free part. */
  tie(garment, pos, skin, weight) {
    const n = pos.length / 3, at = new Float32Array(n * 4); for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let arm = 0; for (let c = 0; c < 4; c++) if (this.arms.has(skin[i * 4 + c])) arm += weight[i * 4 + c]; const side = arm > 0.5 ? (x > 0 ? 'L' : 'R') : '', k = this.specs.findIndex((s) => s.mesh === garment && (s.keep ? s.keep(x, y, z) : s.sleeve === side)); if (k < 0) continue;
      const S = this.specs[k], N = S.cols, [u, v] = locate(S, x, y, z); if (v <= 0) continue; const r = min(S.rows - 1.0001, v), r0 = floor(r); at.set([this.tubes[k].base + r0 * N, min(u % N, N - 1e-3), r - r0, N], i * 4);
    } return at;
  }
  /** Takes the cloth one picture further. pose: from sim/pose.js. */
  update(pose, dt) {
    if (!dt && !this.first) return; const { mat, names, J, now, was } = this, B = pose.bone; for (let b = 0; b < names.length; b++) { const { p, q } = B[names[b]], j = J[names[b]], o = b * 12, x2 = q.x * 2, y2 = q.y * 2, z2 = q.z * 2, xx = q.x * x2, xy = q.x * y2, xz = q.x * z2, yy = q.y * y2, yz = q.y * z2, zz = q.z * z2, wx = q.w * x2, wy = q.w * y2, wz = q.w * z2, m0 = 1 - yy - zz, m1 = xy - wz, m2 = xz + wy, m4 = xy + wz, m5 = 1 - xx - zz, m6 = yz - wx, m8 = xz - wy, m9 = yz + wx, m10 = 1 - xx - yy; mat[o] = m0; mat[o + 1] = m1; mat[o + 2] = m2; mat[o + 3] = p.x - (m0 * j[0] + m1 * j[1] + m2 * j[2]); mat[o + 4] = m4; mat[o + 5] = m5; mat[o + 6] = m6; mat[o + 7] = p.y - (m4 * j[0] + m5 * j[1] + m6 * j[2]); mat[o + 8] = m8; mat[o + 9] = m9; mat[o + 10] = m10; mat[o + 11] = p.z - (m8 * j[0] + m9 * j[1] + m10 * j[2]); }
    { const o = this.index('hips') * 12; this.up[0] = mat[o + 1]; this.up[1] = mat[o + 5]; this.up[2] = mat[o + 9]; } const h0 = B.hips.p, leap = this.first || hypot(h0.x - this.hx, h0.y - this.hy, h0.z - this.hz) > 0.5; this.hx = h0.x; this.hy = h0.y; this.hz = h0.z;
    for (const k in now) { was[k].set(now[k]); const c = now[k], P = this.parts[k]; if (P) { this._at(this.index(P[0]), P[1], c, 0); this._at(this.index(P[3]), P[4], c, 3); c[6] = P[2]; c[7] = P[5]; } else { const E = this.bike[k], e = pose.part[E[0]]; if (!E[1]) { const { p, q } = e; c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = 1 - 2 * (q.y * q.y + q.z * q.z); c[4] = 2 * (q.x * q.y + q.w * q.z); c[5] = 2 * (q.x * q.z - q.w * q.y); if (leap) was[k].set(c); continue; } turn(e, E[1], c, 0); turn(e, E[3], c, 3); c[6] = E[2]; c[7] = E[4]; } if (leap) was[k].set(c); }
    for (const t of this.tubes) { if (t.up0) t.raise(pose.astride ?? 0); const { rest, weave: { bone, share, joints }, n, t: out } = t; for (let i = 0; i < n; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2]; let X = 0, Y = 0, Z = 0; for (let c = i * joints, e = c + joints; c < e; c++) { const s = share[c]; if (!s) break; const o = bone[c] * 12; X += s * (mat[o] * x + mat[o + 1] * y + mat[o + 2] * z + mat[o + 3]); Y += s * (mat[o + 4] * x + mat[o + 5] * y + mat[o + 6] * z + mat[o + 7]); Z += s * (mat[o + 8] * x + mat[o + 9] * y + mat[o + 10] * z + mat[o + 11]); } out[i * 3] = X; out[i * 3 + 1] = Y; out[i * 3 + 2] = Z; } if (leap) t.place(); }
    for (const t of this.tubes) this._near(t); if (leap) { this.first = false; for (let i = 0; i < 24; i++) this._run(1 / 60, breeze(this.time, this.wind)); } else { this.time += dt; this._run(min(dt, 1 / 24), breeze(this.time, this.wind)); }
    for (const t of this.tubes) { t.normals(t.p, t.nr); }
  }
  /** For drawing, three blocks of `size` crossings: how far the cloth is from its place on the body, that place, and how far it was one picture ago. The fourth numbers hold how the cloth has turned (x, y, z of a quaternion). */
  write(out, size) {
    const A = size * 4, C = size * 8, q = this.q ??= new Float64Array(3); for (const { base, n, cols, p, t, nr, nb } of this.tubes) for (let i = 0, a = base * 4; i < n; i++, a += 4) {
      const j = i * 3, u = (i < cols ? i : i - cols) * 3, d = (i < n - cols ? i + cols : i) * 3; twist(q, nb, t, nr, p, j, u, d); for (let c = 0; c < 3; c++) { out[C + a + c] = out[a + c]; out[a + c] = p[j + c] - t[j + c]; out[A + a + c] = t[j + c]; } out[a + 3] = q[0]; out[A + a + 3] = q[1]; out[C + a + 3] = q[2];
    }
  }
  /** Which parts of the bike a garment could touch now; the body comes last, so that in a squeeze it wins. */
  _near(t) {
    const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], M = 0.07; for (const a of [t.t, t.p]) for (let i = t.pins * t.cols * 3; i < t.n * 3; i++) { const c = i % 3, v = a[i]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; } t.hitN = []; t.hitW = []; t.discs = [];
    for (const k in this.bike) { const c = this.now[k]; if (!this.bike[k][1]) { if ([0, 1, 2].every((i) => c[i] > lo[i] - 0.3 && c[i] < hi[i] + 0.3)) t.discs.push(c); continue; } if (t.hitN.length + t.onN.length > 30) break; if ([0, 1, 2].every((i) => Math.max(c[i], c[i + 3]) > lo[i] - M && Math.min(c[i], c[i + 3]) < hi[i] + M)) { t.hitN.push(c); t.hitW.push(this.was[k]); } } t.hitN.push(...t.onN); t.hitW.push(...t.onW);
  }
  _run(dt, wind) { const sub = 2 * clamp(ceil((dt * RATE) / 2 - 0.05), 1, 5); /* even: yarns solved one after the other leave a tremble that changes sign every step */ for (const t of this.tubes) t.step(dt, sub, t.hitN, t.hitW, wind, this.up, t.discs); }
  index(n) { return (this.ix ??= Object.fromEntries(this.names.map((k, i) => [k, i])))[n]; }
  _at(b, v, out, k) { const m = this.mat, o = b * 12; for (let r = 0; r < 3; r++) out[k + r] = m[o + r * 4] * v[0] + m[o + r * 4 + 1] * v[1] + m[o + r * 4 + 2] * v[2] + m[o + r * 4 + 3]; }
}
const turn = ({ p, q }, v, out, k) => { const [x, y, z] = v, tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); out[k] = p.x + x + q.w * tx + q.y * tz - q.z * ty; out[k + 1] = p.y + y + q.w * ty + q.z * tx - q.x * tz; out[k + 2] = p.z + z + q.w * tz + q.x * ty - q.y * tx; };
