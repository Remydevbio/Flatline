/**
 * How the rider gets off the bike in a fall, for each position and each way to fall (front, back, side; `foot` when nearly still: a foot goes down). Found with tools/dev/solid.mjs, so that nobody steps through the frame.
 *   turn  degrees the way out is turned, out  how fast it goes sideways (1 is usual), hop  metres per second upwards, push  how hard the rider shoves the bike away, spin  how hard it is tipped over, lift  extra height of the first steps in metres, flip  off on the other side
 *   foot: [x, y, z, from, to, rise]  how the outer leg swings over the bike: metres, part of the time, and how far the hips go up
 */
export const USUAL = { turn: 0, out: 1, hop: 0.45, push: 1.5, spin: 1, lift: 0, flip: 0 };
export const FALLS = {
  ride: { front: { turn: 50, out: 0.59, hop: 0.85, push: 1.7, spin: 0.79, flip: 1 }, back: { turn: -48, out: 1.39, hop: 0.71, push: 0, spin: 1.9 }, side: { turn: 67, out: 0.3, hop: 0.34, push: 1, spin: 2.4, lift: 0.01, flip: 1 }, foot: [-0.1, 0.21, -0.8, 0.15, 1, 0] },
  pegs: { front: { turn: 110, out: 1.04, hop: 0.48, push: 0.8, spin: 0.83, lift: 0.01 }, back: { turn: 19, out: 1.54, hop: 0.51, push: 0, spin: 1.16, lift: 0.01 }, side: { turn: 110, out: 0.79, hop: 0.62, push: 1.7, spin: 0.64 }, foot: [0.02, 0, -0.59, 0.01, 1, 0.1] },
  hang5: { front: { turn: 110, out: 2.23, hop: 0.92, push: 4.5, spin: 1.58, flip: 1 }, back: { turn: 71, out: 0.2, hop: 1.9, push: 4, spin: 1.08 }, side: { turn: -8, out: 1.12, hop: 0.35, push: 1.1, spin: 1.42 }, foot: [0.21, 0.27, -0.68, 0.14, 1, 0.04] },
  steam: { front: { turn: 82, out: 0.92, hop: 0.92, push: 1.8, spin: 0.92 }, side: { turn: -9, out: 0.72, hop: 0.6, spin: 1.99 } },
  hitch: { front: { turn: 32, out: 1.09, hop: 0.55, push: 1.1, spin: 1.21 }, back: { turn: -4, out: 0.48, hop: 1.16, push: 0.1, spin: 0.84, lift: 0.1, flip: 1 }, side: { turn: 10, out: 1.2, hop: 0.43, push: 0, spin: 1.14, lift: 0.08 } },
  karl: { front: { turn: -1, out: 1.02, hop: 0.56, push: 1.8, spin: 0.96 }, side: { turn: -13, out: 1.19, hop: 0.79, push: 2.2, spin: 1.06 }, foot: [0.16, 0, -0.33, 0.23, 1, 0.02] },
  cliff: { front: { turn: -10, out: 0.67, hop: 0.47, push: 1.7, spin: 1.49, lift: 0.24 }, back: { turn: 69, out: 0.26, hop: 1.14, push: 1.4, spin: 1.97, flip: 1 }, side: { turn: 34, out: 0.92, hop: 1.04, push: 1.8, spin: 0.64 } },
  wheelie: { front: { turn: 109, out: 0.93, hop: 0.44, push: 3.7, spin: 1.22, lift: 0.09 }, back: { turn: 46, out: 1.56, hop: 1.13, push: 1.7, spin: 1.56 }, foot: [0.01, 0.02, -0.45, 0.24, 0.71, 0] },
  mega: { front: { out: 1.33, spin: 1.72, flip: 1 }, side: { turn: 6, out: 1.19, hop: 0.4, push: 0.4, spin: 1.04, lift: 0.05 }, foot: [0.43, 0.17, 0.13, 0, 0.81, 0.08] },
  time: { side: { out: 1.05, hop: 1.4 } },
  lard: { front: { turn: 16, out: 1.12, hop: 0.9, push: 1.2, spin: 0.86 }, side: { turn: 24, out: 0.63, hop: 0.1, push: 0.7 } },
  death: { front: { turn: 58, out: 0.73, hop: 1.32, push: 1.1, spin: 0.3, lift: 0.16, flip: 1 }, back: { turn: 108, out: 0.5, hop: 0.76, push: 1.3, spin: 0.89, flip: 1 }, side: { turn: 110, out: 1.12, hop: 1.9, spin: 0.99, lift: 0.17, flip: 1 } },
  deathin: { front: { turn: 110, out: 0.89, push: 0.9, spin: 1.04, lift: 0.02 }, side: { turn: 25, out: 1.35, hop: 1.07, push: 1.9, spin: 1.46 } },
  dump: { back: { turn: 3, out: 0.9, hop: 0.46, push: 1.9, spin: 0.91, flip: 1 } },
  elephant: { front: { turn: 24, out: 1.1, hop: 0.79, push: 1.6, spin: 0.72 }, back: { turn: 41, push: 1.6, spin: 0.59 }, side: { turn: -1, out: 1.02, hop: 0.56, push: 1.8, spin: 0.96 } },
  backpeg: { front: { turn: 5, out: 0.8, hop: 0.61, push: 2.9 }, side: { turn: 104, out: 1.2, hop: 0.26, push: 1.2, spin: 0.77, flip: 1 }, foot: [0.11, 0.53, -0.8, 0, 1, 0.01] },
  hang10: { front: { turn: 19, out: 0.7, hop: 0.95, push: 2.7, spin: 0.82, lift: 0.03, flip: 1 }, back: { turn: -26, out: 1.01, push: 1.3, spin: 1.21 }, side: { turn: -11, out: 1.18, spin: 1.57, lift: 0.19 }, foot: [0.5, 0.83, -0.8, 0.2, 1, 0.03] },
  nose: { front: { turn: 110, out: 0.77, hop: 0.13, push: 3.3, spin: 1.64, lift: 0.12 }, side: { turn: 73, out: 0.53, hop: 1.34, push: 1.9, spin: 1.59, lift: 0.02 }, foot: [0.48, 0.9, -0.8, 0.43, 1, 0.22] },
  cross: { front: { turn: 79, out: 1.04, hop: 0.66, push: 1.1, spin: 1.36, lift: 0.03 }, foot: [-0.07, 0, -0.33, 0.15, 0.89, -0.02] },
  backh5: { front: { turn: -32, out: 0.71, hop: 0.3, push: 1.4, flip: 1 }, back: { turn: -7, out: 1.65, hop: 1.02, push: 0, spin: 1.6, lift: 0.06, flip: 1 }, side: { turn: -15, out: 0.39, hop: 0.57, push: 3.8, spin: 0.3, lift: 0.27, flip: 1 } },
  manual: { front: { turn: 2, out: 0.96, hop: 0.89, spin: 0.61, flip: 1 }, side: { turn: 37, out: 0.93, hop: 0.1, push: 3.8, spin: 0.3, lift: 0.01, flip: 1 }, foot: [0.2, 0, -0.77, 0.17, 1, -0.01] },
  sit: { front: { turn: 2, out: 0.96, hop: 0.89, spin: 0.61, flip: 1 }, side: { turn: 37, out: 0.93, hop: 0.1, push: 3.8, spin: 0.3, lift: 0.01, flip: 1 }, foot: [0.2, 0, -0.77, 0.17, 1, -0.01] },
  circle: { front: { turn: -36, out: 1.1, hop: 0.86, push: 0.7, spin: 0.77 }, back: { turn: -44, out: 0.73, hop: 0.14, push: 1.7, spin: 0.83 } },
  fyard: { foot: [0.58, 0.48, -0.5, 0.23, 0.87, 0.09] },
  squeak: { front: { turn: -45, out: 1.15, hop: 0.51, push: 1.3, spin: 0.99, flip: 1 }, back: { turn: -44, out: 1.42, hop: 0.36, push: 2, spin: 0.52 } },
};
