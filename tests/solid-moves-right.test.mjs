import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS } from '../src/data/tricks.js';
import { pass, text } from '../tools/dev/solid.mjs';

// The other side is in a file of its own, so that both run at the same time.
test('every move on the right, started at three different moments, at usual speed, slow and fast: bike and body stay apart', () => {
  const bad = []; let over = 0, n = 0; for (const l of LINKS) for (const [j, wait] of [40, 97, 158].entries()) { const W = pass(l, { mirror: -1, wait, pace: [0, -0.9, 0.9][j], ...(l.from === 'ride' && { crank: j * 2.1 }) }); n++; if (W.most > 0.01) over++; if (W.most > 0.03) bad.push(`${l.from}>${l.to} ${l.btn} after ${wait} pictures: ${text(W, 2)}`); }
  assert.deepEqual(bad, [], 'deeper than 3 cm'); assert.ok(over < n * 0.1, `${over} of ${n} moves touch deeper than 1 cm`);
});
