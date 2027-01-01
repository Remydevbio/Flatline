import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LINKS, STANCES } from '../src/data/tricks.js';
import { ready } from '../tools/dev/solid.mjs';

// A leg that comes over the wrong side of the frame touches nothing on its way and still ends in another trick. So whichever way the rider comes into a position, the legs have to end where they are when the rider just stands in it.
const idle = { lx: 0, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0 }, parts = ['shinL', 'shinR', 'footL', 'footR'];
const across = (p) => { const q = p.part.frame.q.clone().invert(); return parts.map((k) => new Vector3().copy(p.bone[k].p).sub(p.part.frame.p).applyQuaternion(q).x); };
for (const mirror of [1, -1]) test(`every way into a position ends with the legs on the same side of the frame, tricks on the ${mirror > 0 ? 'left' : 'right'}`, () => {
  const bad = []; for (const id of Object.keys(STANCES)) { if (STANCES[id].hidden) continue; const a = ready(id, mirror); for (let i = 0; i < 90; i++) a.p.update(a.r, 1 / 60); const want = across(a.p);
    for (const l of LINKS) { if (l.to !== id || l.hidden) continue; const { r, p } = ready(l.from, mirror), tick = () => { r.a = r.b = r.ad = r.bd = 0; r.step(idle, 1 / 120); r.step(idle, 1 / 120); r.events.length = 0; p.update(r, 1 / 60); }; for (let i = 0; i < 40; i++) p.update(r, 1 / 60); r.go(l.btn); while (r.link) tick(); for (let i = 0; i < 40; i++) tick();
      across(p).forEach((x, i) => { if (Math.abs(want[i]) > 0.07 && x * want[i] < 0) bad.push(`${l.from}>${id} ${l.btn}: ${parts[i]} at ${(x * 100).toFixed(0)} cm, should be at ${(want[i] * 100).toFixed(0)}`); }); } }
  assert.deepEqual(bad, []);
});
