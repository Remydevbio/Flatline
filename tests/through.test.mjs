import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS } from '../src/data/tricks.js';
import { crossings } from '../tools/dev/through.mjs';

// A limb may come close to the bike, but never right through it: on both sides, at different moments of the sway, and with the cranks in any place.
const PARTS = 4, MOMENTS = [14, 46, 78, 106, 138, 170, 202, 234];
for (let part = 0; part < PARTS; part++) test(`no arm, leg or trunk goes through the bike in any move (${part + 1} of ${PARTS})`, () => {
  const bad = []; LINKS.forEach((l, i) => { if (i % PARTS !== part) return; MOMENTS.forEach((wait, n) => { const mirror = n % 2 ? -1 : 1, c = crossings(l, { mirror, wait, pace: [0, 0, -0.8, 0.8][(n >> 1) % 4], ...(l.from === 'ride' && { crank: n * 0.8 }) }); if (c.length) bad.push(`${l.from}>${l.to} ${l.btn} ${mirror > 0 ? 'left' : 'right'} after ${wait}: ${c.map((e) => `${e.what} ${e.at}%`).join(', ')}`); }); }); assert.deepEqual(bad, []);
});
