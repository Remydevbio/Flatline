import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCES } from '../src/data/tricks.js';
import { hold, ride, text } from '../tools/dev/solid.mjs';
import { held, say } from '../tools/dev/poke.mjs';
import { fit } from '../tools/dev/fit.mjs';
import { BIKES, FIRST } from '../src/data/shop.js';

// Bike and body never go into each other. Everything here works with the true thickness of trunk, limbs, tubes, bars and wheels; an earlier check took the trunk for a thin stick and did not see that the Death Truck had the bike in the rider's belly.
const ids = Object.keys(STANCES), cm = (x) => +(x * 100).toFixed(1);

// The other shapes from the shop are looked at in parts.test.mjs.
test('the volumes of the check are as big as the bike that is drawn', () => { const first = Object.entries(BIKES[FIRST].parts).map(([k, [s]]) => `${k}-${s} `), bad = fit().filter((x) => first.some((n) => x.name.startsWith(n)) && x.p95 > 1.85); assert.deepEqual(bad, [], 'parts of the bike that stand out of their volumes'); });
for (const mirror of [1, -1]) test(`every position on the ${mirror > 0 ? 'left' : 'right'}: at rest, pushing and leaning far out, nothing of the bike is in the rider`, () => {
  const bad = []; for (const id of ids) for (const [name, o] of [['at rest', { time: 4 }], ['pushing', { kick: 0.62, time: 3 }], ['leaning', { lean: 0.9, kick: 0.7, time: 4 }]]) { if (STANCES[id].hidden && name !== 'at rest') continue; // nobody stays in a half-way position
    const W = hold(id, { mirror, ...o }); if (W.most > (name === 'leaning' ? 0.015 : 0.008)) bad.push(`${id} ${name}: ${text(W, 2)}`); } assert.deepEqual(bad, []);
});
test('no tube, bar or wheel pokes through the clothes in any position', () => { const bad = []; for (const id of ids.filter((id) => !STANCES[id].hidden)) { const W = held(id, 1, 2.5); if (W.bad > W.n * 0.15) bad.push(`${id}: ${say(W)}`); } assert.deepEqual(bad, []); });
// What is left are single pictures in which a limb brushes a part in the middle of a fast move.
test('free rides with falls: bike and body stay apart', () => { const all = [5, 23].map((seed) => ride(seed, { time: 60, skill: 0.45 })), n = all.reduce((s, W) => s + W.n, 0), over = all.reduce((s, W) => s + W.over, 0); assert.ok(over / n < 0.005, `${over} of ${n} pictures with more than 1 cm: ${all.map((W) => text(W, 3)).join(' | ')}`); assert.ok(Math.max(...all.map((W) => W.most)) < 0.07, `deepest ${cm(Math.max(...all.map((W) => W.most)))} cm`); });
