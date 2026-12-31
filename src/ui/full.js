/** Full screen, with the older Safari names. */
const d = document, root = d.documentElement;
export const full = {
  get can() { return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled); }, get on() { return !!(d.fullscreenElement || d.webkitFullscreenElement); },
  /** Has to run inside a click, tap or key press. */
  async toggle() { try { if (this.on) await (d.exitFullscreen ?? d.webkitExitFullscreen).call(d); else if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else await root.webkitRequestFullscreen(); if (this.on) screen.orientation?.lock?.('landscape').catch(() => {}); return true; } catch { return false; } },
};
