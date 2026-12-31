import { h, svg } from './dom.js';
/** Full screen, with the older Safari names. */
const d = document, root = d.documentElement, ICON = ['M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5'];
export const full = {
  get can() { return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled); }, get on() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }, get word() { return this.on ? 'Leave full screen' : 'Full screen'; },
  /** Has to run inside a click, tap or key press. False when the browser refuses. */
  async toggle() {
    const to = !this.on; this.asked = performance.now(); try { if (!to) await (d.exitFullscreen ?? d.webkitExitFullscreen).call(d); else if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else await root.webkitRequestFullscreen(); } catch { return false; }
    if (to) try { await screen.orientation.lock('landscape'); } catch { /* only phones can do this */ } return true;
  },
  /** The button in the corner, there in the menu, in the pause and while riding. */
  corner(go) { const b = h('button.corner.full', { type: 'button', tabindex: -1, onclick: () => { b.blur(); go(); } }, svg('svg', { viewBox: '0 0 24 24' }, svg('path'))); this.b = b; this.show(); return b; }, // without the focus, Space goes on pedalling
  /** A button with words, for the menus. */
  item(go) { return h('button', { type: 'button', 'data-full': true, onclick: go }, this.word); },
  show() { const { b, on, word } = this; for (const e of d.querySelectorAll('[data-full]')) e.textContent = word; if (!b) return; b.setAttribute('aria-label', word); b.title = word; b.querySelector('path').setAttribute('d', ICON[+on]); },
  /** Calls `left` when full screen ended without our button: Esc, or the back gesture of a phone. */
  watch(left) { for (const n of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(n, () => { this.show(); if (!this.on && performance.now() - (this.asked ?? -1e9) > 1000) left(); }); },
};
