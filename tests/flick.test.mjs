import test from 'node:test';
import assert from 'node:assert/strict';
import { Flick } from '../src/input/input.js';
import { Rider, DT } from '../src/sim/rider.js';
import { STANCES, link, linksFrom } from '../src/data/tricks.js';

// Two quick movements of the left stick start the Wheelie and the Nose Wheelie. `parts`: [position of the stick, seconds], one after the other.
const play = (parts, fps = 60, x = 0) => { const f = new Flick(), got = []; for (const [y, t] of parts) for (let i = 0; i < Math.max(1, Math.round(t * fps)); i++) { const g = f.step(x, y, 1 / fps); if (g) got.push(g); } return got.join(); };
const quick = 0.1, gap = 0.08;

test('twice up, or from the bottom to the top: Nose Wheelie; twice down, or from the top to the bottom: Wheelie', () => {
  for (const fps of [20, 30, 60, 120]) { assert.equal(play([[0, 1], [1, quick], [0, gap], [1, quick], [0, 1]], fps), 'uu'); assert.equal(play([[0, 1], [-1, quick], [0, gap], [1, 0.5], [0, 1]], fps), 'uu'); assert.equal(play([[0, 1], [-1, quick], [1, quick], [0, 1]], fps), 'uu', 'straight through the middle'); assert.equal(play([[0, 1], [-1, quick], [0, gap], [-1, quick], [0, 1]], fps), 'dd'); assert.equal(play([[0, 1], [1, quick], [-1, 0.4], [0, 1]], fps), 'dd'); }
});
test('pedalling, braking and steering with the same stick start nothing', () => {
  const none = (parts, what, x) => assert.equal(play(parts, 60, x), '', what); none([[0, 1], [1, 2], [0, 1]], 'pedalling'); none([[0, 1], [1, 1.5], [-1, 1]], 'pedalling, then a hard brake'); none([[0, 1], [-1, 0.8], [1, 2]], 'braking, then pedalling on'); none([[1, 0.6], [0, 0.2], [1, 0.6], [0, 0.2], [1, 0.6]], 'pedalling in strokes'); none([[0, 1], [1, quick], [0, 0.6], [1, quick]], 'two flicks far apart'); none([[0, 1], [0.45, quick], [0, gap], [0.45, quick]], 'small movements'); none([[0, 1], [1, quick], [0, gap], [1, quick]], 'the stick is far to one side', 0.9); assert.equal(play([[0, 1], [1, quick], [0, gap], [1, quick], [0, gap], [1, quick], [0, 1]]), 'uu', 'a third flick does not start a second trick');
});
test('only the pedals know these two moves: in a trick the stick is for balance', () => {
  assert.equal(link('ride', 'dd').to, 'sit'); assert.equal(link('ride', 'uu').to, 'nose'); for (const id of Object.keys(STANCES)) if (id !== 'ride') assert.ok(!linksFrom(id).some((l) => l.btn === 'uu' || l.btn === 'dd'), id);
  const f = new Flick(); f.step(0, 1, 0.05); f.step(0, 0, 0.05); f.clear(0); assert.equal(f.step(0, 1, 0.05), null, 'what the stick did in a trick is forgotten'); f.clear(1); assert.equal(f.step(0, 1, 0.1), null); f.step(0, 0, 0.05); assert.equal(f.step(0, 1, 0.05), 'uu', 'two flicks after that count again');
});
test('a Wheelie is held by pedalling, whoever stops stands up into the Manual', () => {
  const calm = (r, i) => { r.a = r.b = r.ad = r.bd = 0; r.step({ lx: 0, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0, ...i }); }, r = new Rider({ assist: 1 }); r.speed = r.v = 2.4; assert.ok(r.go('dd')); while (r.link) calm(r, {}); assert.equal(r.id, 'sit');
  for (let t = 0; t < 2; t += DT) calm(r, {}); assert.equal(r.id, 'sit', 'nothing happens before the first pedal turn'); const slow = r.speed, turned = r.crank; for (let t = 0; t < 6; t += DT) calm(r, { r2: 1, ly: -1 }); assert.equal(r.id, 'sit'); assert.ok(r.speed > slow + 0.5, 'pedalling makes it faster, pulling the stick does not brake'); assert.ok(r.crank - turned > 6, 'the cranks turn'); for (let t = 0; t < 0.6; t += DT) calm(r, {}); assert.equal(r.id, 'sit', 'a short break is fine'); for (let t = 0; t < 1.2; t += DT) calm(r, {}); assert.equal(r.id, 'manual');
});
