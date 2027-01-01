import test from 'node:test';
import assert from 'node:assert/strict';
import { check, outside } from '../tools/dev/parts.mjs';

// The pose knows the standard bike. Other bars, seats or forks from the shop must not reach into the rider where that one does not.
const shapes = outside('', 0.5, 110), PARTS = 4;
for (let part = 0; part < PARTS; part++) test(`no shape from the shop goes into the rider, in any position or move (${part + 1} of ${PARTS})`, () => {
  const bad = Object.entries(check(shapes, part, PARTS, [part % 2 ? 1 : -1])).filter(([, [d]]) => d > 0.03).map(([k, [d, when]]) => `${k} ${(d * 100).toFixed(1)} cm, ${when}`); assert.deepEqual(bad, []);
});
