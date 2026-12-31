/** h('button.big', { onclick }, 'Ride') builds an element. */
export function h(tag, props, ...kids) {
  if (typeof props !== 'object' || props === null || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; } const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat(3)) if (c !== undefined && c !== null && c !== false) e.append(c); return e;
}
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; }
export const num = (n) => Math.round(n).toLocaleString('en-US');
/** These write only when something changed, so the browser has nothing to lay out in most frames. */
export const put = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
export const flag = (e, name, on) => { const k = '_' + name; if (e[k] !== !!on) { e[k] = !!on; e.classList.toggle(name, !!on); } };
export const css = (e, name, v) => { const k = '%' + name; if (e[k] !== v) { e[k] = v; e.style.setProperty(name, v); } };
const SHAPE = { x: ['path', { d: 'M6 6l12 12M18 6L6 18' }], o: ['circle', { cx: 12, cy: 12, r: 7.2 }], s: ['rect', { x: 5.6, y: 5.6, width: 12.8, height: 12.8, rx: 0.6 }], t: ['path', { d: 'M12 4.6l8 13.8H4z' }] };
const WORD = { x: 'Cross', o: 'Circle', s: 'Square', t: 'Triangle' };
/** A button as it looks on the device: the four shapes for gamepad and touch, a key cap for the keyboard. */
export function key(name, labels) { const l = labels[name] ?? name; return l.length === 1 && SHAPE[l] && l === name ? h(`span.key.shape.k-${name}`, { role: 'img', 'aria-label': WORD[name] }, svg('svg', { viewBox: '0 0 24 24' }, svg(...SHAPE[name]))) : h('span.key', l); }
/** Text with [x] turned into buttons. */
export const keyed = (text, labels) => text.split(/\[(\w+)\]/).map((p, i) => (i % 2 ? key(p, labels) : p));
