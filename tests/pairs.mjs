import test from 'node:test';
import assert from 'node:assert/strict';
import { LINKS, linksFrom } from '../src/data/tricks.js';
import { chain, text } from '../tools/dev/solid.mjs';

// Every two moves that can follow each other, as in a real ride: the second one starts at the speed, with the cranks and in the sway that the first one leaves behind. That found faults which no single move shows.
// There are many, so four test files (chains-1 to chains-4) each take a part and run at the same time.
const PARTS = 4, pairs = LINKS.filter((l) => !l.hidden).flatMap((l) => linksFrom(l.to).map((next) => [l, next]));
export const part = (k) => test(`two moves in a row: bike and body stay apart (${k} of ${PARTS})`, () => {
  const bad = []; let over = 0, n = 0; pairs.forEach(([l, next], i) => { if (i % PARTS !== k - 1) return; const mirror = i % 3 ? 1 : -1, W = chain(l, next, { mirror, wait: 20 + ((i * 37) % 200), stay: 15 + ((i * 13) % 70) }); n++; if (W.most > 0.012) over++; if (W.most > 0.03) bad.push(`${l.from}>${l.to} ${l.btn}, then ${next.btn} to ${next.to}, ${mirror > 0 ? 'left' : 'right'}: ${text(W, 2)}`); });
  assert.deepEqual(bad, [], 'deeper than 3 cm'); assert.ok(over < n * 0.08, `${over} of ${n} pairs touch deeper than 1.2 cm`);
});
