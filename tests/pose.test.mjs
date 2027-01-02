import test from 'node:test';
import { Vector3 } from 'three';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STANCES, LINKS } from '../src/data/tricks.js';
import { Rider } from '../src/sim/rider.js';
import { Pose } from '../src/sim/pose.js';
import { check } from '../tools/dev/clear.mjs';

const BIKE = JSON.parse(readFileSync(new URL('../src/data/bike.json', import.meta.url)));
const set = (id, o = {}) => { const r = new Rider({ assist: 1 }); r.id = id; r.sup = STANCES[id].sup === 'F' ? 'F' : 'R'; r.one = STANCES[id].diff ? 1 : 0; r.speed = STANCES[id].v[1]; r.v = r.speed * STANCES[id].roll; return Object.assign(r, o); };
const finite = (p) => { for (const [k, b] of Object.entries({ ...p.bone, ...p.part })) for (const v of [b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w]) assert.ok(Number.isFinite(v), `${k} is not a number`); };
for (const mirror of [1, -1]) test(`every position can be held (${mirror > 0 ? 'regular' : 'mirrored'})`, () => {
  const bad = []; for (const id of Object.keys(STANCES)) { const r = set(id, { mirror }), p = new Pose(), worst = {}; for (let i = 0; i < 540; i++) { p.update(r, 1 / 60); if (i > 30) for (const [k, m] of Object.entries(p.miss)) worst[k] = Math.max(worst[k] ?? 0, m); } finite(p); // nine seconds: the body sways slowly, and hands must stay on through all of it
    for (const [k, m] of Object.entries(worst)) if (m > 0.012) bad.push(`${id} ${k} ${(m * 100).toFixed(1)} cm`); for (const s of 'LR') if (p.bone[`foot${s}`].p.y < 0.08) bad.push(`${id} foot${s} under the floor`); }
  assert.deepEqual(bad, []);
});
test('a foot on the tyre moves with the wheel, never against it', () => {
  const bad = []; let n = 0; const feet = (id) => STANCES[id].feet.findIndex((f) => f === 'TF' || f === 'TR'); const along = (r, p, i) => { const w = p.part[r.sup === 'F' ? 'wheelF' : 'wheelR'].p, f = p.want[`foot${'LR'[i]}`].p; return (f.x - w.x) * Math.sin(r.way) + (f.z - w.z) * Math.cos(r.way); };
  for (const l of LINKS) { if (STANCES[l.from].roll === STANCES[l.to].roll) continue; const r = set(l.from), p = new Pose(); for (let i = 0; i < 30; i++) p.update(r, 1 / 60); r.go(l.btn); const i = Math.max(feet(l.from), feet(l.to)), at = i < 0 ? 1 : i; let old = null, with_ = 0, against = 0, off = 0; while (r.link) { r.a = r.b = r.ad = r.bd = 0; r.step({}, 1 / 120); r.step({}, 1 / 120); p.update(r, 1 / 60); const R = r.rev; if (!R || !R.pushing || R.d > 0.16) { old = null; continue; } const x = along(r, p, at), w = p.part[r.sup === 'F' ? 'wheelF' : 'wheelR'].p; const sole = [[0, 0], [0.04, 0], [0.08, 0.012]].map(([z, y]) => { const f = p.want[`foot${'LR'[at]}`]; return new Vector3(0, y, z).applyQuaternion(f.q).add(f.p).distanceTo(w); }); if (Math.min(...sole) < 0.236 || Math.min(...sole) > 0.274) off++; /* some part of the sole is on the rubber (24.6 cm from the axle), and no part in it */ if (old !== null && Math.abs(x - old) > 2e-4) { if ((x - old) * R.to > 0) with_++; else against++; } old = x; }
    n++; if (against > 1 || with_ < 4) bad.push(`${l.from}>${l.to}: ${with_} pictures with the wheel, ${against} against`); if (off > 1) bad.push(`${l.from}>${l.to}: foot off the tyre in ${off} pictures of the push`); }
  assert.deepEqual(bad, []); assert.equal(n, 33);
});
test('no limb jumps during any move', () => {
  const bad = []; for (const L of LINKS) { const r = set(L.from, { assist: 1 }); const p = new Pose(); for (let i = 0; i < 30; i++) p.update(r, 1 / 60); assert.ok(r.go(L.btn), `${L.from} ${L.btn}`); let old = null, worst = [0, '']; const n = Math.ceil(L.time * 60) + 12; r.seed = 3; for (let i = 0; i < n; i++) { r.step({}, 1 / 120); r.step({}, 1 / 120); if (r.down) break; p.update(r, 1 / 60); finite(p); const now = Object.fromEntries(['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'].map((k) => [k, p.bone[k].p.clone()])); now.wheelF = p.part.wheelF.p.clone(); now.wheelR = p.part.wheelR.p.clone(); if (old) for (const k in now) { const d = now[k].distanceTo(old[k]) * 60; if (d > worst[0]) worst = [d, `${k} at ${(i / n).toFixed(2)}`]; } old = now; } if (worst[0] > 14) bad.push(`${L.from}>${L.to} ${L.btn}: ${worst[1]} moves at ${worst[0].toFixed(1)} m/s`); }
  assert.deepEqual(bad, []);
});

test('the rider stands like a real one: tall on the peg, arms long, weight over the wheel', () => {
  const BENT = { hang10: [30, 60], nose: [50, 95], manual: [60, 95], sit: [70, 126], crack: [10, 60], bpack: [40, 75] }; // measured in clips: both feet stand on the front pegs or on the pedals, and the knees are bent
  const bad = []; for (const [id, S] of Object.entries(STANCES)) { if (!S.diff) continue; const r = set(id), p = new Pose(); let knee = 0, n = 0; for (let i = 0; i < 240; i++) { p.update(r, 1 / 60); if (i < 30) continue; n++; knee += p[`knee${/^[FR]/.test(S.feet[0]) ? 'L' : 'R'}`]; } const [least, most] = BENT[id] ?? [0, 45]; if (knee / n > most || knee / n < least) bad.push(`${id}: standing knee bent ${Math.round(knee / n)} degrees`); }
  assert.deepEqual(bad, []);
});

test('bike and body stay out of each other, and wheels out of the floor', async () => {
  const { check, move, stand } = await import('../tools/dev/clear.mjs'), bad = []; for (const id of Object.keys(STANCES)) { const { r, p } = stand(id); for (let i = 0; i < 90; i++) p.update(r, 1 / 60); const c = check(p); if (c.cut > 5 || c.sink > 1 || c.elbow > 3 || c.wheel > 3) bad.push([id, c]); }
  for (const l of LINKS) { const c = move(l); if (c.cut > 11 || c.area > 3.5 || c.wheel > 6 || c.warea > 1.6 || c.dig > 1 || c.slip > 4 || c.sink > 3 || c.elbow > 14) bad.push([l.from, l.to, l.btn, c]); } assert.deepEqual(bad, []);
});
test('no arm goes into the chest or the head in any position', async () => {
  const { armIn, stand } = await import('../tools/dev/clear.mjs'), bad = []; for (const id of Object.keys(STANCES)) { const { r, p } = stand(id); let most = -9; for (let i = 0; i < 90; i++) { p.update(r, 1 / 60); most = Math.max(most, armIn(p)); } if (most > 1.5) bad.push(`${id}: ${most.toFixed(1)} cm`); } assert.deepEqual(bad, []);
});
test('in the Steamrollers, the Hang Five and the McCircle both legs stay behind the bars, in the Elephant Glide in front', () => {
  for (const mirror of [1, -1]) for (const [id, way] of [['hang5', 1], ['steam', 1], ['backsteam', 1], ['circle', 1], ['karl', 1], ['squeak', 1], ['backh5', 1], ['elephant', -1]]) { const r = set(id, { mirror }), p = new Pose(); for (let i = 0; i < 240; i++) { p.update(r, 1 / 60); if (i < 30) continue; const st = p.part.steer, inv = st.q.clone().invert(), z = (v) => v.clone().sub(st.p).applyQuaternion(inv).z, grip = BIKE.stem[2] - 0.893; for (const s of 'LR') { const a = p.bone[`thigh${s}`].p, b = p.bone[`shin${s}`].p, mid = a.clone().lerp(b, 0.5); assert.ok((grip - z(mid)) * way > 0.01, `${id}: thigh ${s} on the wrong side of the bars`); } } }
});
test('the Squeaker scuffs behind the fork and rolls back, the Frontyard in front of it and has the bars between the legs', () => {
  for (const mirror of [1, -1]) for (const [id, way] of [['squeak', -1], ['fyard', 1]]) { const S = STANCES[id], r = set(id, { mirror }), p = new Pose(), peg = mirror > 0 ? 'L' : 'R', free = mirror > 0 ? 'R' : 'L'; assert.deepEqual([S.roll, S.kick, ...S.feet], [way, 'scuff', 'FL', 'TF']); let bent = 0;
    for (let i = 0; i < 300; i++) { if (i > 60) r.kickT = ((i - 60) / 60) % 0.62; /* scuffing on the beat */ p.update(r, 1 / 60); if (i < 30) continue; const st = p.part.steer, inv = st.q.clone().invert(), z = (v) => v.clone().sub(st.p).applyQuaternion(inv).z, w = p.part.wheelF.p, foot = p.want[`foot${free}`], along = (foot.p.x - w.x) * Math.sin(r.way) + (foot.p.z - w.z) * Math.cos(r.way); assert.ok(along * way > 0.03, `${id}: the foot is on the wrong side of the fork`); assert.ok(p.want[`foot${peg}`].p.distanceTo(w) < 0.2, `${id}: the other foot is on the peg`); bent = Math.max(bent, p[`knee${peg}`]);
      const grip = BIKE.stem[2] - 0.893, mid = (s) => z(p.bone[`thigh${s}`].p.clone().lerp(p.bone[`shin${s}`].p, 0.7)) - grip; if (id === 'squeak') { const f = p.part.frame, q = f.q.clone().invert(), x = (b) => b.p.clone().sub(f.p).applyQuaternion(q).x * mirror; assert.ok(x(p.bone[`shin${free}`]) < -0.08 && x(p.bone[`shin${peg}`]) > 0.03, 'one leg on each side of the frame'); } if (id === 'fyard') { assert.ok(mid(free) > 0.02, 'the scuffing leg is in front of the bars'); assert.ok(mid(peg) < -0.01, 'the leg on the peg is behind them'); } } assert.ok(bent < 50, `${id}: knee ${bent.toFixed(0)}`); }
  assert.deepEqual(STANCES.squeak.hands, ['GL', 'GR']); assert.equal(STANCES.fyard.hands.filter((h) => typeof h !== 'string').length, 1, 'one hand waves');
});
test('the Steamroller has the frame in front, and the backward one rolls the other way', () => {
  for (const id of ['steam', 'backsteam']) { const r = set(id), p = new Pose(); for (let i = 0; i < 60; i++) p.update(r, 1 / 60); const face = p.qb ? [Math.sin(r.h), Math.cos(r.h)] : null, w = p.part.wheelF.p, hips = p.bone.hips.p, along = (v) => (v.x - w.x) * face[0] + (v.z - w.z) * face[1]; assert.ok(along(hips) < -0.03 && along(p.part.wheelR.p) > 0.6, `${id}: order is not rider, bars, back wheel`); assert.equal(Math.sign(r.v), id === 'steam' ? 1 : -1); }
});
test('changing sides before a trick does not move the picture', () => {
  for (const id of ['ride', 'pegs']) for (const crank of [0, 1, 2.5]) { const next = (mirror) => { const r = set(id, { crank }), p = new Pose(); for (let i = 0; i < 60; i++) p.update(r, 1 / 120); r.mirror = mirror; p.update(r, 1 / 120); return p; }, a = next(1), b = next(-1); for (const k in a.bone) assert.ok(a.bone[k].p.distanceTo(b.bone[k].p) < 1e-3, `${id}: ${k} jumps`); }
});

test('a move that starts in a curve starts from where bike and rider are: nothing jumps', () => {
  const bad = []; for (const l of LINKS.filter((x) => x.from === 'ride')) for (const side of [1, -1]) { const r = set('ride'), p = new Pose(), lx = -0.9 * side, i = { lx, ly: 0, rx: 0, ry: 0, l1: false, r1: false, l2: 0, r2: 0.6 }; r.mirror = r.foot = side; r.speed = r.v = 2.6; for (let k = 0; k < 90; k++) { r.step(i, 1 / 120); r.step(i, 1 / 120); p.update(r, 1 / 60); } r.go(l.btn); if (!r.link) continue;
    let old = null, most = 0, deep = 0, what = ''; for (let k = 0; k < 6; k++) { const now = { hips: p.bone.hips.p.clone(), chest: p.bone.chest.p.clone(), 'front wheel': p.part.wheelF.p.clone(), 'back wheel': p.part.wheelR.p.clone() }; if (old) for (const [n, v] of Object.entries(now)) { const d = v.distanceTo(old[n]) * 60; if (d > most) { most = d; what = `${n} at ${d.toFixed(1)} m/s in picture ${k}`; } } old = now; r.step({ ...i, r2: 0 }, 1 / 120); r.step({ ...i, r2: 0 }, 1 / 120); p.update(r, 1 / 60); deep = Math.max(deep, check(p).sink); } if (deep > 1.5) bad.push(`ride>${l.to} ${l.btn}: a wheel ${deep.toFixed(1)} cm in the floor`); if (most > 8) bad.push(`ride>${l.to} ${l.btn} ${side > 0 ? 'left' : 'right'}: ${what}`); }
  assert.deepEqual(bad, []);
});
