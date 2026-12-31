import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCES, LINKS } from '../src/data/tricks.js';
import { Rider } from '../src/sim/rider.js';
import { Pose } from '../src/sim/pose.js';

const set = (id, o = {}) => { const r = new Rider({ assist: 1 }); r.id = id; r.sup = STANCES[id].sup === 'F' ? 'F' : 'R'; r.one = STANCES[id].diff ? 1 : 0; r.speed = STANCES[id].v[1]; r.v = r.speed * STANCES[id].roll; return Object.assign(r, o); };
const finite = (p) => { for (const [k, b] of Object.entries({ ...p.bone, ...p.part })) for (const v of [b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w]) assert.ok(Number.isFinite(v), `${k} is not a number`); };
for (const mirror of [1, -1]) test(`every position can be held (${mirror > 0 ? 'regular' : 'mirrored'})`, () => {
  const bad = []; for (const id of Object.keys(STANCES)) { const r = set(id, { mirror }), p = new Pose(), worst = {}; for (let i = 0; i < 540; i++) { p.update(r, 1 / 60); if (i > 30) for (const [k, m] of Object.entries(p.miss)) worst[k] = Math.max(worst[k] ?? 0, m); } finite(p); // nine seconds: the body sways slowly, and hands must stay on through all of it
    for (const [k, m] of Object.entries(worst)) if (m > 0.012) bad.push(`${id} ${k} ${(m * 100).toFixed(1)} cm`); for (const s of 'LR') if (p.bone[`foot${s}`].p.y < 0.08) bad.push(`${id} foot${s} under the floor`); }
  assert.deepEqual(bad, []);
});
test('no limb jumps during any move', () => {
  const bad = []; for (const L of LINKS) { const r = set(L.from, { assist: 1 }); const p = new Pose(); for (let i = 0; i < 30; i++) p.update(r, 1 / 60); assert.ok(r.go(L.btn), `${L.from} ${L.btn}`); let old = null, worst = [0, '']; const n = Math.ceil(L.time * 60) + 12; r.seed = 3; for (let i = 0; i < n; i++) { r.step({}, 1 / 120); r.step({}, 1 / 120); if (r.down) break; p.update(r, 1 / 60); finite(p); const now = Object.fromEntries(['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'].map((k) => [k, p.bone[k].p.clone()])); now.wheelF = p.part.wheelF.p.clone(); now.wheelR = p.part.wheelR.p.clone(); if (old) for (const k in now) { const d = now[k].distanceTo(old[k]) * 60; if (d > worst[0]) worst = [d, `${k} at ${(i / n).toFixed(2)}`]; } old = now; } if (worst[0] > 14) bad.push(`${L.from}>${L.to} ${L.btn}: ${worst[1]} moves at ${worst[0].toFixed(1)} m/s`); }
  assert.deepEqual(bad, []);
});

test('the rider stands like a real one: tall on the peg, arms long, weight over the wheel', () => {
  const bad = []; for (const [id, S] of Object.entries(STANCES)) { if (!S.diff) continue; const r = set(id), p = new Pose(); let knee = 0, n = 0; for (let i = 0; i < 240; i++) { p.update(r, 1 / 60); if (i < 30) continue; n++; knee += p[`knee${/^[FR]/.test(S.feet[0]) ? 'L' : 'R'}`]; } if (knee / n > 42) bad.push(`${id}: standing knee bent ${Math.round(knee / n)} degrees`); }
  assert.deepEqual(bad, []);
});

test('bike and body stay out of each other, and wheels out of the floor', async () => {
  const { check, move, stand } = await import('../tools/dev/clear.mjs'), bad = []; for (const id of Object.keys(STANCES)) { const { r, p } = stand(id); for (let i = 0; i < 90; i++) p.update(r, 1 / 60); const c = check(p); if (c.cut > 5 || c.sink > 1 || c.elbow > 3 || c.wheel > 3) bad.push([id, c]); }
  for (const l of LINKS) { const c = move(l); if (c.cut > 11 || c.area > 3.5 || c.wheel > 6 || c.warea > 1.6 || c.dig > 1 || c.slip > 4 || c.sink > 3 || c.elbow > 14) bad.push([l.from, l.to, l.btn, c]); } assert.deepEqual(bad, []);
});
