import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCES } from '../src/data/tricks.js';
import { fall, text } from '../tools/dev/solid.mjs';

// A crash is not tidy: a leg may brush the tumbling bike for a moment. But nobody lies in the frame, steps through it or lifts it through the hips.
test('falls from every position, forwards, backwards, sideways and nearly still, on both sides', () => {
  const bad = []; let clean = 0, n = 0, time = 0, touch = 0; for (const id of Object.keys(STANCES)) for (const how of ['front', 'back', 'side', 'stall']) for (const mirror of [1, -1]) { const W = fall(id, how, { mirror }); n++; time += W.time; touch += W.sum; if (W.most < 0.012) clean++; if (W.most > 0.08 || W.sum > 0.008) bad.push(`${id} ${how} ${mirror}: ${text(W, 3)}`); }
  assert.deepEqual(bad, [], 'deep or for long'); assert.ok(clean > n * 0.75, `only ${clean} of ${n} falls are clean`); assert.ok(touch / time < 0.0004, `mean overlap ${((touch / time) * 1000).toFixed(2)} mm`);
});
