import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCES, LINKS } from '../src/data/tricks.js';
import { Rider, FLOOR, WB } from '../src/sim/rider.js';
import { Pose } from '../src/sim/pose.js';
import { armIn, check, stand } from '../tools/dev/clear.mjs';

const HOW = ['front', 'back', 'side', 'stall'], PARTS = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'];
const tricks = Object.keys(STANCES).filter((id) => STANCES[id].diff);
/** Rides a moment, loses the balance in a fifth of a second, falls, and is watched until it rolls again. */
const fall = (id, how, b, { at = [0, 0, 0.4], mirror = 1, link = null, part = 0.5 } = {}) => {
  const { r, p } = stand(id); r.mirror = mirror; [r.x, r.z, r.h] = at; if (how === 'stall') { r.speed = 0.3; r.v = 0.3 * STANCES[id].roll; } for (let i = 0; i < 30; i++) p.update(r, 1 / 60);
  if (link) { r.go(link.btn); while (r.link && r.part < part) { r.a = r.b = r.ad = r.bd = 0; r.step({}, 1 / 120); r.step({}, 1 / 120); p.update(r, 1 / 60); } if (!r.link) return null; } else for (let i = 1; i <= 12; i++) { r.b = (i / 12) * b * (how === 'side' ? 1 : 0.3); r.a = (i / 12) * (how === 'front' ? 1 : how === 'back' ? -1 : 0); p.update(r, 1 / 60); }
  r.b = b * (how === 'side' ? 1 : 0.3); r.events.length = 0; r.bail(how); const F = r.fall, o = { F, r, fast: [0, ''], bike: 0, arm: -9, cut: 0, low: 0, lying: 0, ev: [], out: 0 }; let old = null, t = 0;
  while (r.down > 0 && t < 9) { r.step({}, 1 / 120); r.step({}, 1 / 120); o.ev.push(...r.events.splice(0)); p.update(r, 1 / 60); t += 1 / 60; const now = PARTS.map((k) => p.bone[k].p.clone()), wheels = [p.part.wheelF.p.clone(), p.part.wheelR.p.clone()]; for (const v of [...now, ...wheels]) assert.ok(Number.isFinite(v.x + v.y + v.z), `${id} ${how}: not a number at ${t.toFixed(2)} s`);
    if (old) { now.forEach((v, i) => { const d = v.distanceTo(old.now[i]) * 60; if (d > o.fast[0]) o.fast = [d, `${PARTS[i]} at ${t.toFixed(2)} s`]; }); wheels.forEach((v, i) => { o.bike = Math.max(o.bike, v.distanceTo(old.wheels[i]) * 60); }); } old = { now, wheels }; const c = check(p); if (t > 0.6) o.cut = Math.max(o.cut, c.cut, c.wheel); if (t > 0.45) o.arm = Math.max(o.arm, armIn(p)); o.low = Math.max(o.low, c.sink, ...['L', 'R'].map((s) => (0.05 - p.bone[`foot${s}`].p.y) * 100)); const q = p.part.frame.q; o.lying = Math.max(o.lying, 2 * (q.x ** 2 + q.z ** 2)); /* 0 upright, 1 flat */ o.out = Math.max(o.out, Math.abs(p.bone.hips.p.x) - FLOOR.x, Math.abs(p.bone.hips.p.z) - FLOOR.z); }
  o.t = t; return o;
};
/** Degrees the rider turns on the way back to the bike beyond the shortest way. */
const detour = (F) => { const f0 = F.body(F.run).face; let lo = 0, hi = 0, g = 0; for (let u = F.run; u <= F.lift; u += 1 / 60) { g = F.body(u).face - f0; lo = Math.min(lo, g); hi = Math.max(hi, g); } return ((hi - lo - Math.abs(Math.atan2(Math.sin(g), Math.cos(g)))) * 180) / Math.PI; };
const judge = (name, o, bad) => { if (!o.F.soft && detour(o.F) > 125) bad.push(`${name}: turns ${detour(o.F).toFixed(0)} degrees too far`);  if (o.fast[0] > 20) bad.push(`${name}: ${o.fast[1]} moves at ${o.fast[0].toFixed(1)} m/s`); if (o.bike > 11) bad.push(`${name}: the bike jumps (${o.bike.toFixed(1)} m/s)`); if (o.cut > 12) bad.push(`${name}: body ${o.cut.toFixed(1)} cm in the bike`); if (o.arm > 6) bad.push(`${name}: an arm ${o.arm.toFixed(1)} cm in the chest`); if (o.low > 3) bad.push(`${name}: ${o.low.toFixed(1)} cm in the floor`); if (o.t < 1.9 || o.t > 5.4 /* the rider waits until the bike lies still */) bad.push(`${name}: takes ${o.t.toFixed(1)} s`); if (o.r.down || o.r.id !== 'ride' || o.r.speed < 1) bad.push(`${name}: does not ride on`); if (!o.F.soft) { if (o.lying < 0.5) bad.push(`${name}: the bike does not lie down`); if (!o.ev.some((e) => e.type === 'hit')) bad.push(`${name}: no sound of the bike`); if (o.ev.filter((e) => e.type === 'step').length < 4) bad.push(`${name}: no steps`); } };

test('falls from every trick: the bike tips over and lies, the rider runs it out, picks it up and rides on', () => { const bad = []; for (const id of tricks) for (const how of HOW) for (const b of [-1, 1]) judge(`${id} ${how} ${b}`, fall(id, how, b), bad); assert.deepEqual(bad, []); });
test('falls out of the middle of every move', () => { const bad = []; for (const [i, l] of LINKS.entries()) { if (!STANCES[l.to].diff && !STANCES[l.from].diff) continue; const how = HOW[i % 3], part = [0.25, 0.5, 0.75][Math.floor(i / 3) % 3], o = fall(l.from, how, i % 2 ? 1 : -1, { link: l, part }); if (o) judge(`${l.from}>${l.to} ${l.btn} at ${part} ${how}`, o, bad); } assert.deepEqual(bad, []); });
test('falls at the edge of the plaza stay on it, and so do falls of a mirrored rider', () => { const bad = []; for (const [i, id] of tricks.entries()) { const at = [[FLOOR.x - 0.3, 0, Math.PI / 2], [0, FLOOR.z - 0.3, 0], [-FLOOR.x + 0.3, -FLOOR.z + 0.3, -2.4]][i % 3], o = fall(id, HOW[i % 3], i % 2 ? 1 : -1, { at, mirror: i % 2 ? -1 : 1 }); judge(id, o, bad); if (o.out > 0.7) bad.push(`${id}: ${o.out.toFixed(1)} m off the plaza`); } assert.deepEqual(bad, []); });
test('the same fall twice is the same fall, and different falls look different', () => {
  const end = (o) => [o.r.x, o.r.z, o.r.h, o.t]; assert.deepEqual(end(fall('hang5', 'front', 1)), end(fall('hang5', 'front', 1))); const all = tricks.flatMap((id) => HOW.slice(0, 3).map((how) => end(fall(id, how, 1)).map((x) => x.toFixed(2)).join())); assert.equal(new Set(all).size, all.length); void WB;
});
