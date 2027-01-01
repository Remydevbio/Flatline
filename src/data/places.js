/** Where you can ride. The riding area is the same everywhere (17 m to either side, 11 m to the front and back), so tricks, lessons and contests work in every place. */
export const PLACES = {
  plaza: { name: 'Seaside plaza', text: 'Worn concrete, palms and the evening sun', open: true },
  hangar: { name: 'Old hangar', text: 'Smooth floor, a biplane and the last light through the door' },
  court: { name: 'Basketball hall', text: 'Glossy parquet under bright lamps' },
};
/** Openings in the front of the hangar (x0, x1, y0, y1 at z = 19), the same as in tools/blender/rooms_hangar.py. They decide where the sun falls. */
export const DOOR = { z: 19, open: [-9, 7, 0, 6.2], panes: [-13, 11], step: 1.4, many: 2, pane: [0.47, 3.33, 4.67] };
