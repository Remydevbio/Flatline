import { BIKES, FIRST, changes } from '../data/shop.js';
import { PLACES } from '../data/places.js';

const KEY = 'flatline-save-1', OLD = 'tideline-save-1', /* the game's first name */ NEW = { best: 0, contest: 0, lessons: [], seen: [], bike: FIRST, /* changes to each bike, by its name */ bikes: {}, set: { place: 'plaza', help: 'normal', foot: 'left', quality: 'auto', sound: 0.8, music: 0.5, hints: true } };
export const HELP = { full: 1, normal: 0.7, light: 0.4, off: 0 };
/** Takes only what makes sense from an old or damaged save. */
export function clean(s) {
  const o = structuredClone(NEW); if (!s || typeof s !== 'object') return o; const n = (v, d, a = 0, b = 1e9) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), list = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x.length < 40))].slice(0, 100) : []); o.best = n(s.best, 0); o.contest = n(s.contest, 0, 0, 100); o.lessons = list(s.lessons); o.seen = list(s.seen); if (typeof s.bike === 'string' && Object.hasOwn(BIKES, s.bike)) o.bike = s.bike; for (const id of Object.keys(BIKES)) { const c = changes(id, s.bikes?.[id]); if (Object.keys(c).length) o.bikes[id] = c; }
  const t = s.set ?? {}; if (typeof t.place === 'string' && Object.hasOwn(PLACES, t.place)) o.set.place = t.place; if (t.help in HELP) o.set.help = t.help; if (['left', 'right'].includes(t.foot)) o.set.foot = t.foot; if (['auto', 'low', 'medium', 'high'].includes(t.quality)) o.set.quality = t.quality; o.set.sound = n(t.sound, 0.8, 0, 1); o.set.music = n(t.music, 0.5, 0, 1); if (typeof t.hints === 'boolean') o.set.hints = t.hints; return o;
}
export const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD) ?? 'null')); } catch { return clean(null); } };
export const store = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* no storage here */ } };
