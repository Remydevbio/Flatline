/**
 * How the rider gets off the bike in a fall, for each position and each way to fall (front, back, side; `foot` when nearly still: a foot goes down). Found with tools/dev/solid.mjs, so that nobody steps through the frame.
 *   turn  degrees the way out is turned, out  how fast it goes sideways (1 is usual), hop  metres per second upwards, push  how hard the rider shoves the bike away, spin  how hard it is tipped over, lift  extra height of the first steps in metres, flip  off on the other side
 *   foot: [x, y, z, from, to, rise]  how the outer leg swings over the bike: metres, part of the time, and how far the hips go up
 */
export const USUAL = { turn: 0, out: 1, hop: 0.45, push: 1.5, spin: 1, lift: 0, flip: 0 };
export const FALLS = {
  ride: { front: { turn: 50, out: 0.59, hop: 0.85, push: 1.7, spin: 0.79, flip: 1 }, back: { turn: -50, out: 1.42, hop: 0.72, push: 0.2, spin: 1.9 }, side: { turn: 67, out: 0.3, hop: 0.34, push: 1, spin: 2.4, lift: 0.01, flip: 1 }, foot: [-0.1, 0.21, -0.8, 0.15, 1, 0] },
  pegs: { front: { turn: 110, out: 1.04, hop: 0.48, push: 0.8, spin: 0.83, lift: 0.01 }, back: { turn: 19, out: 1.54, hop: 0.51, push: 0, spin: 1.16, lift: 0.01 }, side: { turn: 110, out: 0.79, hop: 0.62, push: 1.7, spin: 0.64 }, foot: [0.02, 0, -0.59, 0.01, 1, 0.1] },
  hang5: { front: { turn: 59, out: 2.01, hop: 0.97, push: 4, spin: 1.03, flip: 1 }, back: { turn: 71, out: 0.2, hop: 1.9, push: 4, spin: 1.08 }, side: { turn: -8, out: 1.12, hop: 0.35, push: 1.1, spin: 1.42 }, foot: [0.21, 0.27, -0.68, 0.14, 1, 0.04] },
  steam: { front: { turn: 82, out: 0.92, hop: 0.92, push: 1.8, spin: 0.92 }, side: { turn: -9, out: 0.72, hop: 0.6, spin: 1.99 } },
  hitch: { front: { turn: 32, out: 1.09, hop: 0.55, push: 1.1, spin: 1.21 }, back: { turn: -4, out: 0.48, hop: 1.16, push: 0.1, spin: 0.84, lift: 0.1, flip: 1 }, side: { turn: 10, out: 1.2, hop: 0.43, push: 0, spin: 1.14, lift: 0.08 } },
  karl: { foot: [0.16, 0, -0.33, 0.23, 1, 0.02] },
  cliff: { front: { turn: -10, out: 0.67, hop: 0.47, push: 1.7, spin: 1.49, lift: 0.24 }, back: { turn: 71, out: 0.3, hop: 1.26, push: 1.4, spin: 2.13, flip: 1 }, side: { turn: 23, out: 0.8, hop: 0.92, push: 0.8, spin: 0.3 } },
  wheelie: { front: { turn: 109, out: 0.93, hop: 0.44, push: 3.7, spin: 1.22, lift: 0.09 }, foot: [0.01, 0.02, -0.45, 0.24, 0.71, 0] },
  mega: { front: { out: 1.33, spin: 1.72, flip: 1 }, side: { turn: 7, push: 0.3, lift: 0.05 }, foot: [0.43, 0.17, 0.13, 0, 0.81, 0.08] },
  time: { side: { out: 1.05, hop: 1.4 } },
  lard: { front: { out: 1.15, hop: 1.07, push: 1 }, side: { turn: 24, out: 0.63, hop: 0.1, push: 0.7 } },
  death: { front: { turn: 58, out: 0.73, hop: 1.32, push: 1.1, spin: 0.3, lift: 0.16, flip: 1 }, back: { turn: 108, out: 0.5, hop: 0.76, push: 1.3, spin: 0.89, flip: 1 }, side: { turn: 110, out: 1.12, hop: 1.9, spin: 0.99, lift: 0.17, flip: 1 } },
  deathin: { front: { turn: 110, out: 0.89, push: 0.9, spin: 1.04, lift: 0.02 }, side: { turn: 25, out: 1.35, hop: 1.07, push: 1.9, spin: 1.46 } },
  dump: { back: { turn: 3, out: 0.9, hop: 0.46, push: 1.9, spin: 0.91, flip: 1 } },
  elephant: { back: { turn: 41, push: 1.6, spin: 0.59 } },
};
