import test from 'node:test';
import assert from 'node:assert/strict';
import { PHONE, ROUND, SCALES, STEPS, Steady, choose, every } from '../src/render/tune.js';
import { fromWebGL, fromWebGPU } from '../src/render/gpu.js';
import { clean } from '../src/game/save.js';

const SIXTY = 1000 / 60, FAST = 1000 / 120;
test('the picture test picks the best step that leaves room', () => {
  assert.equal(PHONE.length, STEPS.length); assert.deepEqual(choose([0, 4, 7, 10, 12], SIXTY, 'auto', false), { step: 4, fast: false }); assert.deepEqual(choose([30, 40, 0, 0, 0], SIXTY), { step: 0, fast: false }, 'too slow for everything: the lightest'); assert.deepEqual(choose([6, 20, 0, 0, 0], SIXTY), { step: 0, fast: false });
});
test('a fast screen is only used when the picture stays good, or when the player wants it', () => {
  assert.deepEqual(choose([0, 2, 4, 9, 20], FAST), { step: 2, fast: true }); assert.deepEqual(choose([0, 4, 7, 10, 20], FAST), { step: 3, fast: false }, 'better a good picture at a steady 60'); assert.deepEqual(choose([0, 4, 7, 10, 20], FAST, 'screen'), { step: 1, fast: true }); assert.deepEqual(choose([0, 2, 4, 9, 20], FAST, '60'), { step: 3, fast: false });
  assert.equal(every(FAST, false), 2); assert.equal(every(FAST, true), 1); assert.equal(every(1000 / 144, false), 2); assert.equal(every(1000 / 90, false), 1, '45 would be too few'); assert.equal(every(SIXTY, false), 1); assert.equal(every(1000 / 30, false), 1); assert.equal(every(1000 / 240, false), 4);
});
test('a phone keeps half of its time free, stays at 60, and gets the full models only with plenty of room', () => {
  const on = (c, rate = 'auto', tick = FAST) => choose(c, tick, rate, true); assert.deepEqual(on([0, 4, 7, 8, 10]), { step: 3, fast: false, full: false }); assert.deepEqual(on([0, 1, 2, 2.5, 3]), { step: 4, fast: false, full: true }, 'quick enough for 120, but that is twice the heat'); assert.deepEqual(on([0, 2, 3, 4, 6]), { step: 4, fast: false, full: false }); assert.deepEqual(on([0, 2, 3, 4, 4.5], 'screen'), { step: 3, fast: true, full: false }); assert.deepEqual(on([12, 15, 0, 0, 0], 'auto', SIXTY), { step: 0, fast: false, full: false }); assert.deepEqual(on([0, 1, 9, 0, 0], 'auto', SIXTY), { step: 1, fast: false, full: false }, 'where the test stopped early nothing is known about the full models');
});
test('the picture gets less sharp after a few late pictures, and sharper again after a calm while', () => {
  const G = 1 / 60, run = (s, seconds, every = 0) => { const out = []; let t = 0; for (let i = 1; t < seconds; i++) { const dt = every && i % every === 0 ? 2 * G : G; t += dt; const d = s.look(dt, G); if (d) out.push([d, +t.toFixed(1)]); } return out; };
  const calm = new Steady(); assert.deepEqual(run(calm, 300), [], 'nothing happens while all is well'); assert.deepEqual(run(new Steady(), 300, 180), [], 'one late picture every three seconds is nothing'); const s = new Steady(); run(s, 3); const first = run(s, 2.4, 6); assert.equal(first[0][0], 'less'); assert.ok(first[0][1] < 0.6, `answers at once (${first[0][1]} s)`); assert.equal(s.scale, SCALES[1]);
  const up = run(s, 40); assert.deepEqual(up.map((x) => x[0]), ['more']); assert.ok(up[0][1] > 29); assert.equal(s.scale, 1); run(s, 3, 6); assert.equal(s.patience, 60, 'it did not last, so it waits longer the next time'); const bad = new Steady(), all = run(bad, 14, 3).map((x) => x[0]); assert.deepEqual(all.slice(0, 4), ['less', 'less', 'less', 'step'], 'a lower step comes last');
});
test('what lies under WebGL 2 is read from its name', () => {
  const is = (text, under, name, android) => assert.deepEqual(fromWebGL(text, android), { under, name }, text);
  is('ANGLE (Qualcomm, Vulkan 1.3.284 (Adreno (TM) 830 (0x44050001)), Qualcomm Technologies Inc. Adreno Vulkan Driver-512.800)', 'Vulkan', 'Adreno 830', true); is('ANGLE (Qualcomm, Adreno (TM) 830, OpenGL ES 3.2 V@0800.40)', 'OpenGL ES', 'Adreno 830', true); is('Adreno (TM) 830', 'OpenGL ES', 'Adreno 830', true); is('Mali-G715', 'OpenGL ES', 'Mali-G715', true);
  is('ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Direct3D 11', 'NVIDIA GeForce RTX 3080'); is('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'Metal', 'Apple M2'); is('', null, '');
});
test('what lies under WebGPU is told by the browser, or follows from the system', () => {
  const phone = { vendor: 'qualcomm', architecture: 'adreno-8xx', device: '', description: '' }, o = fromWebGPU(phone, true, 'Mozilla/5.0 (Linux; Android 16)'); assert.equal(o.under, 'Vulkan'); assert.equal(o.sure, false); assert.equal(o.name, 'Qualcomm Adreno 8xx'); assert.equal(fromWebGPU(phone, false, 'Linux; Android 11').under, 'OpenGL ES');
  const t = fromWebGPU({ ...phone, backend: 'openGLES', description: 'Adreno (TM) 830' }, true, 'Android'); assert.equal(t.under, 'OpenGL ES'); assert.equal(t.sure, true); assert.equal(t.name, 'Adreno 830'); assert.equal(fromWebGPU({}, true, 'Windows NT 10.0').under, 'Direct3D 12'); assert.equal(fromWebGPU(undefined, true, '').under, null);
});
test('a save keeps the graphics choices and throws out what makes no sense', () => {
  const good = { round: ROUND, key: 'Adreno 830 449', tick: 8.3, costs: STEPS.map(() => 5) }, s = clean({ tuned: { webgpu: good, webgl: { ...good, costs: [1] } }, set: { quality: 'ultra', sharp: 0.75, rate: '60', api: 'webgl', gauge: true, blur: true } }); assert.deepEqual(s.tuned, { webgpu: good }); assert.equal(clean({ tuned: { webgpu: { ...good, full: false } } }).tuned.webgpu.full, false); assert.equal(s.set.quality, 'ultra'); assert.equal(s.set.sharp, 0.75); assert.equal(s.set.rate, '60'); assert.equal(s.set.api, 'webgl'); assert.equal(s.set.gauge, true); assert.equal(s.set.blur, true);
  const n = clean({ tuned: { webgpu: { ...good, round: -1 }, webgl: 'x' }, set: { quality: 'best', sharp: 9, rate: 60, api: 'vulkan', gauge: 1, blur: 'no' } }); assert.deepEqual(n.tuned, {}); assert.equal(n.set.quality, 'auto'); assert.equal(n.set.sharp, 0); assert.equal(n.set.rate, 'auto'); assert.equal(n.set.api, 'auto'); assert.equal(n.set.gauge, false); assert.equal(n.set.blur, false, 'no blur unless the player wants it');
});
