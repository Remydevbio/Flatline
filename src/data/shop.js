/** What the shop has. A bike is a list of slots, each with a shape and a colour. Parts change only the looks: hands and feet hold on to the same places on every bike, so every trick works with every part. */

/** Everything is free for now. Later this may ask for something in return. */
export const price = () => 0;
export const priceTag = (x) => (price(x) ? `${price(x)}` : 'Free');

/** finish: gloss, matte, candy (see-through colour over metal), metal (polished), slick (oil colours that change with the angle). hex: what the eye sees. */
export const COLOURS = {
  tide: { name: 'Tide', hex: '#1c8482', finish: 'candy' }, copper: { name: 'Copper', hex: '#d2691e', finish: 'candy' }, berry: { name: 'Berry', hex: '#b3205c', finish: 'candy' }, lagoon: { name: 'Lagoon', hex: '#2166c9', finish: 'candy' },
  cream: { name: 'Cream', hex: '#eadfc6', finish: 'gloss' }, sun: { name: 'Sun', hex: '#eda520', finish: 'gloss' }, brick: { name: 'Brick', hex: '#b8321f', finish: 'gloss' }, moss: { name: 'Moss', hex: '#4d6b35', finish: 'gloss' }, sky: { name: 'Sky', hex: '#8fbfce', finish: 'gloss' }, night: { name: 'Night', hex: '#17181b', finish: 'gloss' },
  coal: { name: 'Coal', hex: '#242528', finish: 'matte' }, sand: { name: 'Sand', hex: '#b99c70', finish: 'matte' }, raw: { name: 'Raw steel', hex: '#a9aaad', finish: 'metal' }, chrome: { name: 'Chrome', hex: '#eeeef0', finish: 'mirror' }, gold: { name: 'Gold', hex: '#dba53c', finish: 'metal' }, slick: { name: 'Oil slick', hex: '#6a5acd', finish: 'slick' },
};
const ALL = Object.keys(COLOURS), SOFT = ['night', 'coal', 'cream', 'sand', 'copper', 'brick', 'sun', 'moss', 'tide', 'sky', 'lagoon', 'berry'];
/** look: how the camera stands to the part (angle, height, distance, what it looks at). soft: rubber, cloth or plastic. */
export const SLOTS = {
  frame: { name: 'Frame', shapes: { classic: 'Straight', swing: 'Swoop', twin: 'Twin tube', truss: 'Lattice' }, colours: ALL, look: [1.35, 0.1, 2.0, 0, 0.46, -0.02] },
  fork: { name: 'Fork', shapes: { straight: 'Straight', bow: 'Bow', deck: 'Deck' }, colours: ALL, look: [0.75, 0.1, 1.5, 0, 0.42, 0.38] },
  bars: { name: 'Bars', shapes: { two: 'Crossbar', box: 'Box', hoop: 'Hoop' }, colours: ALL, look: [0.42, 0.16, 1.7, 0, 0.8, 0.25] },
  stem: { name: 'Stem', shapes: { front: 'Front load', top: 'Top load' }, colours: ALL, look: [0.7, 0.42, 1.0, 0, 0.72, 0.3] },
  grips: { name: 'Grips', shapes: { rib: 'Ribbed', mushroom: 'Mushroom', tape: 'Wrapped' }, colours: SOFT, soft: true, look: [0.6, 0.3, 1.2, 0.16, 0.88, 0.22] },
  seat: { name: 'Seat', shapes: { slim: 'Slim', pad: 'Padded', grab: 'Grab' }, colours: SOFT, soft: true, look: [1.9, 0.3, 1.1, 0, 0.6, -0.28] },
  wheel: { name: 'Wheels', shapes: { 36: '36 spokes', 48: '48 spokes', five: 'Five', tri: 'Three', disc: 'Disc' }, colours: ALL, look: [1.3, 0.08, 1.7, 0, 0.3, 0.05] },
  tyre: { name: 'Tyres', shapes: { street: 'Street' }, colours: SOFT, soft: true, look: [1.1, 0.1, 1.5, 0, 0.28, 0.35] },
  peg: { name: 'Pegs', shapes: { knurl: 'Knurled', flute: 'Fluted', drill: 'Drilled', tape: 'Grip tape', sleeve: 'Plastic sleeve' }, colours: ALL, look: [0.95, 0.22, 0.95, 0.08, 0.26, 0.42] },
  crank: { name: 'Cranks', shapes: { tube: 'Tube', milled: 'Milled' }, colours: ALL, look: [1.45, 0.12, 1.0, 0, 0.3, -0.1] },
  sprocket: { name: 'Sprocket', shapes: { spider: 'Spider', guard: 'Guard', wave: 'Wave' }, colours: ALL, look: [-1.5, 0.1, 0.9, 0, 0.3, -0.12] },
  pedal: { name: 'Pedals', shapes: { plastic: 'Plastic', cage: 'Cage' }, colours: ALL, look: [1.1, 0.34, 1.05, 0.05, 0.3, -0.05] },
  bolts: { name: 'Bolts', shapes: null, colours: ALL, look: [0.9, 0.16, 1.5, 0, 0.5, 0.1] },
};
const bike = (name, text, parts) => ({ name, text, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.split(' ')])) });
/** Complete bikes. bolts have only a colour; it stands behind a dash like a shape. */
export const BIKES = {
  tide: bike('Tideline', 'Teal frame, chrome bars, tan walls', { frame: 'classic tide', fork: 'straight tide', bars: 'two chrome', stem: 'front night', grips: 'rib night', seat: 'slim night', wheel: '36 night', tyre: 'street sand', peg: 'knurl raw', crank: 'tube night', sprocket: 'guard night', pedal: 'plastic night', bolts: '- copper' }),
  ember: bike('Ember', 'Copper lacquer over a curved frame', { frame: 'swing copper', fork: 'bow copper', bars: 'hoop night', stem: 'top night', grips: 'mushroom night', seat: 'pad night', wheel: '48 night', tyre: 'street night', peg: 'flute gold', crank: 'tube night', sprocket: 'wave gold', pedal: 'plastic night', bolts: '- gold' }),
  ghost: bike('Ghost', 'Cream from front to back, on solid wheels', { frame: 'twin cream', fork: 'straight cream', bars: 'box cream', stem: 'front raw', grips: 'tape sand', seat: 'pad sand', wheel: 'disc cream', tyre: 'street sand', peg: 'sleeve cream', crank: 'tube raw', sprocket: 'guard cream', pedal: 'plastic cream', bolts: '- raw' }),
  matinee: bike('Matinee', 'Chrome all over, as in 1986', { frame: 'classic chrome', fork: 'deck chrome', bars: 'box chrome', stem: 'front brick', grips: 'mushroom brick', seat: 'grab brick', wheel: 'five brick', tyre: 'street night', peg: 'knurl chrome', crank: 'tube chrome', sprocket: 'spider brick', pedal: 'cage chrome', bolts: '- chrome' }),
  nightshift: bike('Night Shift', 'Black on black, with a little gold', { frame: 'truss coal', fork: 'straight coal', bars: 'two coal', stem: 'top night', grips: 'rib night', seat: 'slim night', wheel: '48 night', tyre: 'street night', peg: 'tape night', crank: 'milled night', sprocket: 'guard night', pedal: 'plastic night', bolts: '- gold' }),
  petrol: bike('Petrol', 'Oil colours that change as it turns', { frame: 'classic slick', fork: 'straight slick', bars: 'two slick', stem: 'front night', grips: 'rib night', seat: 'slim night', wheel: '36 slick', tyre: 'street night', peg: 'drill slick', crank: 'milled night', sprocket: 'wave slick', pedal: 'cage night', bolts: '- slick' }),
  lido: bike('Lido', 'Sky blue and yellow, for bright halls', { frame: 'swing sky', fork: 'bow sky', bars: 'hoop chrome', stem: 'front sun', grips: 'mushroom sun', seat: 'pad cream', wheel: 'tri sun', tyre: 'street cream', peg: 'sleeve sun', crank: 'tube chrome', sprocket: 'wave sun', pedal: 'plastic sun', bolts: '- sun' }),
  workshop: bike('Workshop', 'Bare steel and brazed joints, nothing hidden', { frame: 'truss raw', fork: 'straight raw', bars: 'box raw', stem: 'front raw', grips: 'tape sand', seat: 'slim sand', wheel: '36 raw', tyre: 'street sand', peg: 'flute raw', crank: 'milled raw', sprocket: 'spider raw', pedal: 'cage raw', bolts: '- gold' }),
};
export const FIRST = 'tide';
const good = (slot, v) => { const S = SLOTS[slot]; return Array.isArray(v) && (S.shapes ? v[0] in S.shapes : v[0] === '-') && S.colours.includes(v[1]); };
/** Changes to a bike, without anything the shop does not know or that is as it came. */
export function changes(id, c) { const o = {}; if (c && typeof c === 'object') for (const k of Object.keys(SLOTS)) if (Object.hasOwn(c, k) && good(k, c[k]) && String(c[k]) !== String(BIKES[id].parts[k])) o[k] = [c[k][0], c[k][1]]; return o; }
/** The bike with its changes: slot -> [shape, colour]. */
export const built = (id, c) => ({ ...BIKES[id].parts, ...changes(id, c) });
