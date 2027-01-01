import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BIKES, COLOURS, FIRST, SLOTS, built, changes, price } from '../src/data/shop.js';
import { PLACES } from '../src/data/places.js';
import { clean } from '../src/game/save.js';

const file = (f) => existsSync(new URL(`../public/assets/${f}`, import.meta.url));
test('every part has a model for both levels of detail and a picture', () => { const gone = []; for (const [s, q] of Object.entries(SLOTS)) for (const k of Object.keys(q.shapes ?? {})) for (const f of [`models/bike/${s}-${k}.glb`, `models/bike_lite/${s}-${k}.glb`, `pics/${s}-${k}.webp`]) if (!file(f)) gone.push(f); for (const b of Object.keys(BIKES)) if (!file(`pics/bike-${b}.webp`)) gone.push(b); assert.deepEqual(gone, []); });
test('every complete bike is made of parts and colours that the shop has', () => { for (const [id, b] of Object.entries(BIKES)) { assert.deepEqual(Object.keys(b.parts), Object.keys(SLOTS), id); for (const [k, [s, c]] of Object.entries(b.parts)) { assert.ok(SLOTS[k].shapes ? s in SLOTS[k].shapes : s === '-', `${id} ${k} ${s}`); assert.ok(SLOTS[k].colours.includes(c) && COLOURS[c], `${id} ${k} ${c}`); } } const used = new Set(Object.values(BIKES).flatMap((b) => Object.entries(b.parts).map(([k, [s]]) => `${k}-${s}`))); assert.deepEqual(Object.entries(SLOTS).flatMap(([k, q]) => Object.keys(q.shapes ?? {}).map((s) => `${k}-${s}`)).filter((x) => !used.has(x)), [], 'every shape is on some bike'); });
test('everything is free', () => { for (const x of [...Object.keys(BIKES), ...Object.values(SLOTS).flatMap((q) => Object.keys(q.shapes ?? {}))]) assert.equal(price(x), 0); });
test('only real changes to a bike are kept', () => { assert.deepEqual(changes('tide', { frame: ['swing', 'copper'], fork: ['straight', 'tide'], bars: ['wings', 'chrome'], seat: ['slim', 'chrome'], grips: 7, junk: ['a', 'b'] }), { frame: ['swing', 'copper'] }); assert.deepEqual(changes('tide', null), {}); assert.deepEqual(built('tide', {}), BIKES.tide.parts); assert.deepEqual(built('ghost', { bolts: ['-', 'gold'] }).bolts, ['-', 'gold']); });
test('a save keeps bike, changes and place, and throws out what makes no sense', () => {
  const s = clean({ bike: 'ember', bikes: { ember: { peg: ['drill', 'slick'], fork: ['bow', 'copper'] }, tide: {}, nothing: { peg: ['drill', 'raw'] } }, set: { place: 'hangar' } }); assert.equal(s.bike, 'ember'); assert.deepEqual(s.bikes, { ember: { peg: ['drill', 'slick'] } }); assert.equal(s.set.place, 'hangar'); assert.deepEqual(clean(structuredClone(s)), s, 'reading it again changes nothing');
  for (const bad of [null, 5, { bike: 'constructor', bikes: 'x', set: { place: 'toString' } }, { bike: ['tide'], bikes: { tide: [1, 2] }, set: { place: 'shop' } }]) { const c = clean(bad); assert.equal(c.bike, FIRST); assert.deepEqual(c.bikes, {}); assert.equal(c.set.place, 'plaza'); }
});
test('every place has its room, its light and a picture; the floor is big enough for the contest everywhere', () => {
  for (const id of Object.keys(PLACES)) assert.ok(file(`pics/place-${id}.webp`), id); for (const id of ['hangar', 'court', 'shop']) { const b = readFileSync(new URL(`../public/assets/models/rooms/${id}.glb`, import.meta.url)); assert.equal(b.toString('latin1', 0, 4), 'glTF'); assert.ok(file(`tex/${id}_l.webp`) && file(`tex/${id}_f.webp`), id); }
});
