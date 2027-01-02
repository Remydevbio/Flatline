import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS, STANCES } from '../src/data/tricks.js';
import { ready } from '../tools/dev/solid.mjs';

// What keeps bike and body apart turns a knee aside. Coming in on a bad path, the knee could end up on the other side of the top tube and stay there, held off by the tube itself: nothing overlapped, the foot was right, and only the next move went through the frame.
const idle = { lx: 0, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0 }, step = (r, p) => { r.a = r.b = r.ad = r.bd = 0; r.step(idle, 1 / 120); r.step(idle, 1 / 120); r.events.length = 0; p.update(r, 1 / 60); };
const knees = (p) => { const f = p.part.frame, q = f.q.clone().invert(); return ['shinL', 'shinR'].map((k) => p.bone[k].p.clone().sub(f.p).applyQuaternion(q)); }, known = {};
const own = (id, mirror) => (known[id + mirror] ??= (() => { const { r, p } = ready(id, mirror); for (let i = 0; i < 60; i++) step(r, p); return knees(p); })());

test('after every move both knees are on the side of the frame where the position has them', () => {
  const bad = []; LINKS.filter((l) => !l.hidden && STANCES[l.to].sup !== 'B').forEach((l, n) => { const mirror = n % 2 ? 1 : -1, { r, p } = ready(l.from, mirror); for (let i = 0; i < 20 + ((n * 37) % 120); i++) p.update(r, 1 / 60); r.go(l.btn); while (r.link) step(r, p); for (let i = 0; i < 45; i++) step(r, p);
    const at = own(l.to, mirror), d = knees(p).map((v, i) => v.distanceTo(at[i])); if (Math.max(...d) > 0.2) bad.push(`${l.from}>${l.to} ${l.btn}: ${(Math.max(...d) * 100).toFixed(0)} cm`); });
  assert.deepEqual(bad, []);
});
