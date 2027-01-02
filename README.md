# Flatline

BMX flatland for the browser: one rider, a bike you build yourself, and three places to ride. Built with three.js.

**Play it: https://remydevbio.github.io/Flatline/**

You control the body, not the trick. The left stick is your weight, the right stick swings the bars and the frame, the triggers are your feet, and the four face buttons move you to the next position. 27 one-wheel positions connect through 187 moves, so you build your own line. Bar spins and tailwhips also lead from one trick straight into the next.

- **Session**: ride as you like, no clock.
- **Contest**: 100 seconds, three judges, seven made-up rivals.
- **School**: 22 short lessons, from rolling to a full line.
- **Tricks**: the list shows for every trick which buttons lead there from the pedals. "Try it" starts a practice that always tells you the next button, wherever you are.

**Places**: a seaside plaza at sunset, an old hangar with a biplane, and a basketball hall. The floor is the same size everywhere, so every trick, lesson and contest works in all of them.

**Shop**: 8 complete bikes, or your own from 12 groups of parts (frame, fork, bars, stem, grips, seat, wheels, tyres, pegs, cranks, sprocket, pedals) and 16 colours. Everything is free. Parts change how the bike looks, not how it rides.

## Start

```sh
npm install
npm run dev          # http://localhost:5287
npm run dev:phone    # the same over HTTPS on the local network, to try it on a phone
npm run build        # static site in dist/
npm run preview      # serves dist/ on http://localhost:5288
```

Every push to `main` is tested, built and put on GitHub Pages (`.github/workflows/pages.yml`).

`dev:phone` uses a self-signed certificate, so the phone shows a warning once. Browsers only offer WebGPU on secure pages. Without WebGPU the game uses WebGL 2.

## Controls

| | Gamepad | Keyboard | Touch |
|---|---|---|---|
| Your weight; steer and pedal while rolling | Left stick | W A S D | Left thumb, anywhere on the left |
| Swing the bars, tip the bike | Right stick | Arrow keys | Right thumb, in the free middle |
| Pedal; push or scuff in a trick | R2 | Space | Push |
| Brake; pull in and spin faster in a trick | L2 | Shift | Tuck |
| Before a trick: your other side. In a trick: let go with the left hand | L1 | Q | L1 |
| More moves; let go with the right hand | R1 | E | R1 |
| The four moves shown on the screen | Cross, Circle, Square, Triangle | K, L, J, I | The four round buttons |
| Throw the bars; press again to catch | L3 | F | Bar button |
| Whip the frame; press again to catch | R3 | G | Whip button |
| Spin or whip into the next trick | R1 + L3, R1 + R3 | E + F, E + G | Hold R1, then the bar or whip button |
| Ride out with a bar spin or a tailwhip | R1 + Triangle | E + I | Hold R1, then the top button |
| Camera | D-pad | Drag with the mouse, C for distance | |
| Pause | Options | Esc | Pause button |
| Full screen | | Corner button (click) | Corner button |

**Wheelie and Nose Wheelie.** While you ride on the pedals, two quick flicks of the left stick down (S S on the keyboard) start a Wheelie, two up (W W) a Nose Wheelie. Down then up, or up then down, works too: the last one counts. Hold R2 to keep a Wheelie going. In a trick the left stick is only your balance.

While rolling, a flick of the right stick goes straight into a trick: up for Hang Five, down for Peg Wheelie, left for Steamroller, right for the rear pegs.

**Left and right.** A trick goes round the way you are turning when you start it: lean left and it goes left, with the other foot on the peg. Ride straight on and it is your usual side (Settings). Hold L1 for the opposite one. Your other side counts as "Switch": a trick of its own, worth a little more.

**Scoring.** Every new trick in a line raises the multiplier. Points only count once you ride out (Triangle). Put a foot down first and they are gone. Doing the same trick again is worth less each time.

**Graphics** (Settings): the first start tests what the device can hold. You can also choose yourself: picture level, sharpness, pictures a second, motion blur, and the engine (WebGPU or WebGL 2). The same screen shows what runs underneath, for example Vulkan, and how long a picture takes.

**Balance help** (Settings): Full, Normal, Light or Off.

All tricks and links: [docs/TRICKS.md](docs/TRICKS.md). How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tests

```sh
npm test                                                   # rules, balance, poses, falls, clothes, lessons, judging
npm run build && CHROME=<path to Chrome> npm run test:browser   # plays the built game with keyboard, gamepad and touch
```

## Credits

- Bikes and parts, clothes, cap, shoes, houses, palms, hangar, biplane, basketball hall, shop, sound and music were made for this game (Blender scripts in `tools/blender`, code in `src`).
- The rider's body, skin, eyes and hair start from [MakeHuman](http://www.makehumancommunity.org/) assets (CC0). The rider is not a real person.
- From [Poly Haven](https://polyhaven.com/) (CC0): the pictures of sky, concrete, paving, wall, bark, sand, corrugated iron, plywood and wooden floor, and the boombox, bench, barrel, crate, sofa, ladder, fire extinguisher, tyre pump, cardboard box, toolbox, tool chest, bench vice, stool, wall clock and cash register.
- The clothes are simulated while you ride (`src/sim/cloth.js`). Solving whole yarns at once follows the cloth solver of [symplect3d](https://github.com/tuzuminami/symplect3d) by tuzumi minami (MIT License); the code here is written new for tubes of cloth on a moving body.
- Font: [Saira](https://fontsource.org/fonts/saira) (SIL Open Font License).
- [three.js](https://threejs.org/) (MIT).

The build writes the licences of three.js and the font to `licenses.md` beside the game.

## Licence

[MIT](LICENSE), for the code and for the models, pictures and sounds made for this game. Work by others keeps its own licence, see Credits.
