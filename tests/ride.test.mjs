import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCES, LINKS, linksFrom, link } from '../src/data/tricks.js';
import { Rider, DT, FLOOR, reversal } from '../src/sim/rider.js';
import { Bot } from '../src/sim/bot.js';
import { judge, FIELD } from '../src/sim/judges.js';
import { LESSONS } from '../src/data/school.js';
import { Lesson } from '../src/sim/school.js';

const put = (id, o = {}) => { const r = new Rider(o); r.id = id; r.sup = STANCES[id].sup === 'F' ? 'F' : 'R'; r.speed = STANCES[id].v[1]; r.combo = { points: 0, count: 0, names: [], uses: {}, mult: 1, t: 0, clean: 0 }; return r; };
const ride = (o = {}, seconds = 60) => { const r = new Rider(o), b = new Bot(o), ev = []; for (let i = 0; i < seconds / DT; i++) { r.step(b.step(r, DT), DT); ev.push(...r.events.splice(0)); } return { r, ev }; };

test('moves: every one starts and ends at a position that exists, buttons are unique, every trick can be reached and left', () => {
  for (const l of LINKS) assert.ok(STANCES[l.from] && STANCES[l.to], l.name); for (const id of Object.keys(STANCES)) { const b = linksFrom(id).map((l) => l.btn); assert.equal(new Set(b).size, b.length, `${id} uses a button twice`); if (STANCES[id].diff) assert.ok(link(id, 't')?.to === 'ride', `${id} has no way out on triangle`); }
  const seen = new Set(['ride']), todo = ['ride']; while (todo.length) for (const l of linksFrom(todo.pop())) if (!seen.has(l.to)) { seen.add(l.to); todo.push(l.to); } assert.equal(seen.size, Object.keys(STANCES).length);
});
test('a bike that comes out the other way first slows down, stands, and is then pushed back', () => {
  const bad = []; let n = 0; for (const l of LINKS) for (const fast of [0, 1, 2]) { const r = put(l.from, { assist: 1 }), A = STANCES[l.from], B = STANCES[l.to], flips = A.roll !== B.roll; r.speed = Math.max(0.9, A.v[fast]); r.v = r.speed * A.roll; const v0 = r.speed; assert.ok(r.go(l.btn)); assert.equal(!!r.rev, flips); const L = r.link, R = r.rev, at = `${l.from}>${l.to} at ${v0} m/s`; let was = r.v, wasA = 0, hard = 0, jerk = 0, stood = 0, wrong = 0, gone = 0; if (flips) n++;
    while (r.link === L) { r.a = r.b = r.ad = r.bd = 0; const u = r.t / L.time; r.step({}); const acc = (r.v - was) / DT; hard = Math.max(hard, Math.abs(acc)); if (u > 0.01) jerk = Math.max(jerk, Math.abs(acc - wasA)); if (flips) { if (Math.abs(r.v) < 0.03) stood += DT; if (u < R.stop && r.v * A.roll < -1e-6) wrong++; if (u > R.go && r.v * B.roll < -1e-6) wrong++; if (u < R.go && r.v * B.roll > 1e-6) gone++; } was = r.v; wasA = acc; }
    if (r.v * B.roll < -1e-6) bad.push(`${at}: ends in the wrong direction`); if (hard > 7.6) bad.push(`${at}: changes speed by ${hard.toFixed(1)} m/s per second`); if (flips) { if (stood < 0.05) bad.push(`${at}: does not stand (${stood.toFixed(2)} s)`); if (wrong || gone) bad.push(`${at}: rolls back before the push`); if (jerk > 1.5) bad.push(`${at}: jolt of ${jerk.toFixed(1)}`); if (r.speed < 0.6 || r.speed > B.v[2]) bad.push(`${at}: leaves at ${r.speed.toFixed(2)} m/s`); } }
  assert.deepEqual(bad, []); assert.equal(n, 54); assert.equal(reversal(LINKS.find((l) => l.from === 'ride' && l.to === 'hang5'), 2), null);
});
test('the same inputs give the same ride', () => { const a = ride({ seed: 4 }, 40).r, b = ride({ seed: 4 }, 40).r; assert.deepEqual([a.x, a.z, a.h, a.score], [b.x, b.z, b.h, b.score]); });
test('without a hand on the stick you fall soon with little help, later with more', () => {
  const alone = (id, assist) => { let s = 0; for (let seed = 1; seed <= 8; seed++) { const r = put(id, { assist, seed }); let t = 0; while (!r.down && t < 25) { r.speed = Math.max(r.speed, STANCES[id].v[1]); r.step({}); t += DT; } s += t / 8; } return s; };
  const table = Object.fromEntries(['wheelie', 'hang5', 'steam', 'mega', 'time', 'cliff'].map((id) => [id, [0, 0.4, 0.7, 1].map((a) => +alone(id, a).toFixed(1))])); console.log('seconds until a fall without input, assist 0 / 0.4 / 0.7 / 1', JSON.stringify(table));
  assert.ok(table.hang5[0] < 4, 'no help should be hard'); assert.ok(table.hang5[2] > 5 && table.hang5[2] < 16, 'normal help gives time to react, but not for ever'); assert.ok(table.hang5[2] > table.hang5[0]); assert.ok(table.hang5[3] > 15, 'full help should hold an easy trick'); assert.ok(table.cliff[1] <= table.hang5[1] + 1, 'harder tricks fall sooner');
});
test('a steady hand can hold every trick for 12 seconds with normal help, and most without any', () => {
  const held = (id, assist) => { let ok = 0; for (let seed = 1; seed <= 5; seed++) { const r = put(id, { assist, seed }), b = new Bot({ skill: 0.85, seed, hold: 1e9 }); b.wait = 1e9; let t = 0; while (!r.down && t < 12) { r.step(b.step(r, DT)); t += DT; } ok += r.down ? 0 : 1; } return ok; };
  const t = Object.fromEntries(Object.keys(STANCES).filter((k) => STANCES[k].diff).map((id) => [id, [held(id, 0), held(id, 0.7)]])); console.log('held 12 s, of 5 tries, assist 0 / 0.7', JSON.stringify(t)); for (const [id, [, n]] of Object.entries(t)) assert.ok(n >= 4, `${id}: ${n} of 5`);
});
test('tricks run out of speed without pushes, and pushes on the beat keep them going', () => {
  const r = put('hang5', { assist: 1 }); let t = 0; while (!r.down && t < 60) { r.step({}); t += DT; } assert.ok(t > 6 && t < 45, `stalled after ${t.toFixed(1)} s`); const k = put('hang5', { assist: 1 }); let beat = 0; for (t = 0; t < 30; t += DT) { beat += DT; k.step({ r2: beat % 0.62 < 0.1 ? 1 : 0 }); } assert.ok(!k.down && k.speed > 1.6, `speed ${k.speed}`);
});
test('the rider stays on the plaza', () => { for (let seed = 1; seed < 7; seed++) { const r = new Rider({ seed, assist: 1 }); for (let i = 0; i < 40 / DT; i++) { r.step({ r2: 1, lx: Math.sin(i / 900) * 0.3 }); assert.ok(Math.abs(r.x) <= FLOOR.x + 0.01 && Math.abs(r.z) <= FLOOR.z + 0.01 && Number.isFinite(r.x)); } } });
test('a good rider wins the contest, a careful beginner does not come last', () => {
  const run = (skill, hold, assist, seed) => { const { r, ev } = ride({ skill, hold, assist, seed }, 100); return judge({ banks: ev.filter((e) => e.type === 'bank' || (e.type === 'bail' && e.sum)).map((e) => e.sum ?? e), touches: r.touches, seconds: 100, style: r.style }); }, N = 40, avg = (f) => Array.from({ length: N }, (_, i) => f(i + 1)).reduce((s, x) => s + x.total, 0) / N; // one ride's score varies by 5 to 12 points, so a few rides are not enough
  const pro = avg((s) => run(0.95, 1.4, 0.7, s)), mid = avg((s) => run(0.25, 3.4, 0.7, s)), poor = avg((s) => run(0.12, 4, 0.7, s)), none = judge({ banks: [], touches: 0, seconds: 100 }); console.log('contest scores, good / middling / poor / nothing done', pro.toFixed(1), mid.toFixed(1), poor.toFixed(1), none.total); assert.ok(pro > FIELD[2][1] && pro < 97); assert.ok(pro > mid + 4 && mid > poor); assert.ok(mid > FIELD.at(-1)[1]); assert.ok(none.total < 5);
});
test('repeating one trick is worth less and less', () => { const r = put('hang5', { assist: 1 }), got = []; for (let n = 0; n < 4; n++) { r.a = r.b = r.ad = r.bd = 0; r.go('r3'); for (let i = 0; i < 160; i++) { r.speed = 2.2; r.step({}); } got.push(r.events.splice(0).find((e) => e.type === 'trick')?.points ?? 0); } assert.ok(got[0] > got[1] && got[1] > got[2] && got[2] > got[3], got.join()); });
test('every lesson can be finished', () => {
  const names = new Set(LINKS.map((l) => l.name)); for (const L of LESSONS) for (const s of L.steps) { if (s.id) assert.ok(STANCES[s.id], `${L.id}: ${s.id}`); if (s.do === 'link') assert.ok(names.has(s.name), s.name); }
  const bad = []; for (const def of LESSONS) { const r = new Rider({ assist: 1, seed: 2 }), le = new Lesson(def), b = new Bot({ skill: 0.9, hold: 1e9 }); b.wait = 1e9; let t = 0, second = 0; while (!le.done && t < 90) { const s = le.now, i = { ...b.step(r, DT) }; t += DT; // does what the text says
      const to = (goal) => { if (r.link || r.speed < 1.2) return; const L1 = linksFrom(r.id), l = L1.find((x) => x.to === goal && x.to !== x.from) ?? (r.id === 'ride' ? L1.find((x) => STANCES[x.to].diff && linksFrom(x.to).some((y) => y.to === goal)) : L1.find((x) => linksFrom(x.to).some((y) => y.to === goal) && x.to !== r.id) ?? L1.find((x) => x.to === 'ride')); if (l) r.go(l.btn); };
      if (s.do === 'stop') { i.r2 = 0; i.l2 = 1; } else if (s.do === 'turn') { i.lx = -0.8; i.r2 = 0.6; } else if (s.do === 'enter' || s.do === 'hold') { if (r.id !== s.id) to(s.id); } else if (s.do === 'link') { const l = linksFrom(r.id).find((x) => x.name === s.name); if (l && !r.link && r.speed > 1) r.go(l.btn); else if (!l) to(LINKS.find((x) => x.name === s.name).from); } else if (s.do === 'catch') { if (r.link && r.link.time - r.t < 0.1 && !second) { r.go('l3'); second = 1; } else if (!r.link) { second = 0; if (linksFrom(r.id).some((x) => x.btn === 'l3')) r.go('l3'); } } else if (s.do === 'beat') i.r2 = t % 0.62 < 0.1 ? 1 : 0; else if (s.do === 'fast') i.l2 = 1; else if (s.do === 'free') i.l1 = true; else if (s.do === 'out') { const n = Object.keys(r.combo?.uses ?? {}).length; if (!r.link && r.stance.diff && n >= s.n) r.go('t'); else if (!r.link && r.speed > 1.2) { const more = linksFrom(r.id).find((x) => STANCES[x.to].diff && !(r.combo?.uses ?? {})[x.name] && x.to !== r.id); if (more) r.go(more.btn); } }
      r.step(i, DT); le.step(r, DT); for (const e of r.events.splice(0)) le.event(e); } if (!le.done) bad.push(`${def.id} stuck at step ${le.i + 1} (${le.now.do})`); } assert.deepEqual(bad, []);
});
