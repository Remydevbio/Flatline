const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), dead = (x, y, d = 0.12) => { const m = Math.hypot(x, y); if (m < d) return [0, 0]; const k = Math.min(1, (m - d) / (1 - d)) / m; return [x * k, y * k]; };
/** Buttons of a standard gamepad, as the PlayStation names them. */
const PAD = { 0: 'x', 1: 'o', 2: 's', 3: 't', 4: 'l1', 5: 'r1', 6: 'l2', 7: 'r2', 8: 'share', 9: 'start', 10: 'l3', 11: 'r3', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 17: 'cam' };
const KEYS = { KeyJ: 's', KeyK: 'x', KeyL: 'o', KeyI: 't', KeyQ: 'l1', KeyE: 'r1', KeyF: 'l3', KeyG: 'r3', Space: 'r2', ShiftLeft: 'l2', ShiftRight: 'l2', KeyC: 'cam', KeyR: 'share' };
/** What the button is called on the device in use. */
export const LABEL = { keys: { x: 'K', o: 'L', s: 'J', t: 'I', l1: 'Q', r1: 'E', l2: 'Shift', r2: 'Space', l3: 'F', r3: 'G', ls: 'W A S D', rs: 'arrow keys', start: 'Esc', uu: 'W W', dd: 'S S' }, pad: { x: 'x', o: 'o', s: 's', t: 't', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'L3', r3: 'R3', ls: 'left stick', rs: 'right stick', start: 'Options', uu: 'left stick ↑ ↑', dd: 'left stick ↓ ↓' }, touch: { x: 'x', o: 'o', s: 's', t: 't', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'Bars', r3: 'Frame', ls: 'the left stick', rs: 'the right stick', start: 'pause', uu: 'left thumb ↑ ↑', dd: 'left thumb ↓ ↓' } };

/**
 * Two quick movements of the left stick, up or down; the last one decides: up is 'uu', down is 'dd'. So up twice and from the bottom to the top are the same.
 * The first one has to be a flick. Whoever pedals or brakes for longer and then moves the stick does not mean it.
 */
export class Flick {
  constructor() { this.clear(0); }
  /** Forgets everything; a stick that is up or down already has to come back first. */
  clear(y = 0) { this.zone = Math.abs(y) > 0.6 ? Math.sign(y) : 0; this.t = 0; this.since = 9; this.short = false; }
  step(x, y, dt) {
    const z = Math.abs(y) > 0.6 && Math.abs(x) < 0.7 ? Math.sign(y) : Math.abs(y) < 0.35 ? 0 : this.zone; this.t += dt; if (!this.zone) this.since += dt; if (z === this.zone) return null;
    if (this.zone) { this.short = this.t < 0.26; this.since = 0; } this.zone = z; this.t = 0; if (!z || !this.short || this.since > 0.3) return null; this.short = false; this.t = 9; /* a third flick is not the start of another pair */ return z > 0 ? 'uu' : 'dd';
  }
}

/** Gamepad, keyboard and touch all end up as the same two sticks, two triggers and named buttons. `press` lists what was pushed since the last look. */
export class Input {
  constructor(surface) {
    this.surface = surface; this.keys = new Set(); this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; this.on = {}; this.active = false; /* only the view can be turned */ this.look = false; this.press = []; this.was = {}; this.stick = { L: null, R: null }; this.hold = {}; this.unseen = new Set(); this.at = {}; this.k = [0, 0, 0, 0]; this.flick = new Flick(); /* only on the pedals does a flick of the left stick mean anything: the game says when */ this.flicks = false; this.out = { lx: 0, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0, camX: 0, camY: 0 };
    surface.style.touchAction = 'none'; surface.addEventListener('pointerdown', (e) => this._down(e)); surface.addEventListener('pointermove', (e) => this._move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(n, (e) => this._up(e)); surface.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this._key(e)); addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = KEYS[e.code]; if (b) this.hold[b] = false; }); addEventListener('blur', () => this.clear());
  }
  clear() { this.keys.clear(); this.stick.L = this.stick.R = null; this.hold = {}; this.at = {}; this.unseen.clear(); this.press.length = 0; this.k.fill(0); }
  get radius() { return clamp(Math.min(innerWidth, innerHeight) * 0.15, 46, 80); }
  use(d) { if (this.device !== d) { this.device = d; this.on.device?.(d); } }
  _down(e) {
    if (this.look) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.surface.setPointerCapture?.(e.pointerId); return; } if (!this.active) return; if (e.pointerType === 'mouse') { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } e.preventDefault(); this.use('touch'); const side = e.clientX < innerWidth * 0.46 ? 'L' : 'R'; if (this.stick[side]) return; try { this.surface.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } this.stick[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, from: e.clientY, away: 0, at: e.timeStamp, seen: [[e.clientY, e.timeStamp]] };
  }
  _move(e) {
    if (this.drag?.id === e.pointerId && e.buttons) { this.out.camX += (e.clientX - this.drag.x) * 0.006; this.out.camY += (e.clientY - this.drag.y) * 0.004; this.drag.x = e.clientX; this.drag.y = e.clientY; return; }
    for (const s of Object.values(this.stick)) { if (s?.id !== e.pointerId) continue; const all = e.getCoalescedEvents?.() ?? []; for (const q of all.length ? all : [e]) s.seen.push([q.clientY, q.timeStamp]); if (s.seen.length > 60) s.seen.splice(0, s.seen.length - 60); s.x = e.clientX; s.y = e.clientY; const dx = s.x - s.x0, dy = s.y - s.y0, m = Math.hypot(dx, dy), lim = this.radius * 1.25; if (m > lim) { const k = 1 - lim / m; s.x0 += dx * k; s.y0 += dy * k; } } // the stick comes along when the thumb wanders off
  }
  /** How far the thumb is up or down for a flick. The stick comes along with a long swipe, so the way back would look like a swipe the other way: a flick is measured from where the thumb was before it. */
  _thumb(s, y, dt) { const r = this.radius; s.away = Math.abs(y - s.from) > 0.6 * r ? s.away + dt : 0; if (s.away > 0.3) { s.from = s.y0; s.away = 0; } return Math.max(-1, Math.min(1, (s.from - y) / r)); }
  /** A flick of the thumb can be over between two pictures of a slow phone: every place the screen has seen counts, with its own time. */
  _flicked(s, x) { let f = null, up = 0; for (const [y, t] of [...s.seen, [s.y, Math.max(performance.now(), s.at)]]) { const dt = Math.max(0, t - s.at) / 1000; s.at = Math.max(s.at, t); up = this._thumb(s, y, dt); if (this.flicks) f = this.flick.step(x, up, dt) ?? f; } s.seen.length = 0; if (!this.flicks) this.flick.clear(up); return f; }
  _up(e) { if (this.drag?.id === e.pointerId) this.drag = null; for (const side of ['L', 'R']) if (this.stick[side]?.id === e.pointerId) this.stick[side] = null; }
  _push(b) { this.press.push(b); this.at[b] = performance.now(); this.unseen.add(b); }
  /** Down now, or tapped so quickly that it was already up again when the picture was drawn. */
  _held(b) { const tap = this.unseen.delete(b); return tap || !!this.hold[b] || performance.now() - (this.at[b] ?? -1e9) < 60; } // a tap lasts until a frame has seen it, however slow that frame is
  /** Turning the view in the shop: what was dragged, and the right stick of a gamepad. */
  turn(dt) { const o = this.out, p = this.device === 'pad' && this._pad(), [x, y] = p ? dead(p.axes[2] ?? 0, p.axes[3] ?? 0) : [0, 0], l = [o.camX + x * dt * 2.4, o.camY - y * dt * 1.2]; o.camX = o.camY = 0; return l; }
  /** Buttons on the screen call this. */
  touch(name, down) { this.use('touch'); if (down && !this.hold[name]) this._push(name); this.hold[name] = down; if (down) try { navigator.vibrate?.(8); } catch { /* no motor */ } }
  _key(e) {
    if (e.target?.matches?.('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; if (!e.repeat) this.on.key?.(e.code, e); if (!this.active) return; const b = KEYS[e.code]; if (b || /^(Arrow|Key[WASD])/.test(e.code)) { e.preventDefault(); this.use('keys'); } if (e.repeat) return; this.keys.add(e.code); if (b) { this.hold[b] = true; this._push(b); }
  }
  _pad() { try { for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.axes.length >= 2) return p; } catch { /* the page around the game forbids gamepads */ } return null; }
  /** Looks at the gamepad. Presses go to the game while it runs, else to the menus. */
  poll() {
    const p = this._pad(), now = {}; if (p) { p.buttons.forEach((b, i) => { if (PAD[i]) now[PAD[i]] = b.pressed || b.value > 0.5; }); const [x, y] = p.axes; now.mUp = y < -0.6; now.mDown = y > 0.6; now.mLeft = x < -0.6; now.mRight = x > 0.6; if (Object.values(now).some(Boolean)) this.use('pad'); }
    for (const [k, v] of Object.entries(now)) if (v && !this.was[k]) { if (this.active && !k.startsWith('m')) this.press.push(k); this.on.pad?.(k); } this.was = now; return p;
  }
  read(dt) {
    const o = this.out, p = this.poll(), has = (...c) => c.some((x) => this.keys.has(x)), to = [(has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0), (has('KeyW') ? 1 : 0) - (has('KeyS') ? 1 : 0), (has('ArrowRight') ? 1 : 0) - (has('ArrowLeft') ? 1 : 0), (has('ArrowUp') ? 1 : 0) - (has('ArrowDown') ? 1 : 0)];
    this.k.forEach((v, i) => { this.k[i] = v + clamp(to[i] - v, -dt * 7, dt * (to[i] && Math.sign(to[i]) === Math.sign(v || to[i]) ? 4.5 : 9)); }); [o.lx, o.ly, o.rx, o.ry] = this.k; o.l1 = this._held('l1'); o.r1 = this._held('r1'); o.l2 = this._held('l2') ? 1 : 0; o.r2 = this._held('r2') ? 1 : 0;
    if (p && this.device === 'pad') { const [lx, ly] = dead(p.axes[0], p.axes[1]), [rx, ry] = dead(p.axes[2] ?? 0, p.axes[3] ?? 0), w = this.was; o.lx = lx; o.ly = -ly; o.rx = rx; o.ry = -ry; o.l1 = !!w.l1; o.r1 = !!w.r1; o.l2 = p.buttons[6]?.value ?? 0; o.r2 = p.buttons[7]?.value ?? 0; o.camX += ((w.right ? 1 : 0) - (w.left ? 1 : 0)) * dt * 1.8; o.camY += ((w.up ? 1 : 0) - (w.down ? 1 : 0)) * dt * 0.8; }
    const r = this.radius, { L, R } = this.stick; if (L) [o.lx, o.ly] = dead((L.x - L.x0) / r, (L.y0 - L.y) / r, 0.08); if (R) [o.rx, o.ry] = dead((R.x - R.x0) / r, (R.y0 - R.y) / r, 0.1); const keys = this.device === 'keys' && !L, x = keys ? to[0] : o.lx, y = keys ? to[1] : o.ly; let f = null; if (L && !keys) f = this._flicked(L, x); else if (this.flicks) f = this.flick.step(keys ? 0 : x, y, dt); else this.flick.clear(y); if (f) this.press.push(f); return o;
  }
  /** Takes the list of presses. */
  take() { const l = this.press; this.press = []; return l; }
  rumble(strong, ms = 120) { try { if (this.device === 'pad') this._pad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(strong * 0.8, 0, 1) }); else if (this.device === 'touch' && strong > 0.4) navigator.vibrate?.(Math.round(ms * 0.3)); } catch { /* no motor */ } }
}
