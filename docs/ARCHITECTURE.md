# How it is built

```
input  ->  Rider (rules, 120 steps a second)  ->  Pose (skeleton and bike parts, 60 a second)  ->  World (picture, between the last two poses)
              |-> events -> Game: score, lessons, judges, sound, dust, rumble, messages
```

| Folder | What is in it |
|---|---|
| `src/data` | Positions and links (`tricks.js`), ways off the bike (`falls.js`), places (`places.js`), bikes and parts (`shop.js`), lessons, measurements exported from the models |
| `src/sim` | Rules without any graphics, runs in Node: `rider.js` physics and combos, `fall.js` falls, `pose.js` body, `solid.js` true volumes of body and bike, `cloth.js` clothes, `air.js` breeze, `bot.js` computer rider, `judges.js`, `school.js` |
| `src/render` | `engine.js` quality levels and picture effects, `sky.js` light and shadows, `place.js` the plaza, `indoor.js` hangar, hall and shop, `contest.js` judges' table and boards, `world.js` changes places, `bike.js` a bike from parts, `rider.js`, `cam.js`, `fx.js` tyre lines and dust |
| `src/game` | `game.js` modes and everything that ties the parts together, `save.js` |
| `src/ui`, `src/input`, `src/audio` | Menus and riding display, gamepad/keyboard/touch, sound made in code |
| `tools` | Blender scripts for the models, scripts for the pictures, and tools for photos and films of the game |

## Riding

- A **position** says which wheel is down, how the bike is tilted, where hips, feet and hands belong and how fast it wants to roll. A **link** is a button that leads from one position to another, with its duration, points and extra turns.
- Balance is an unstable pendulum in two directions (`a` along the wheel, `b` sideways). The left stick pushes against it. Balance help adds a damped correction, cubed so that lower settings really are harder. Beyond 1 the rider steps off.
- Left and right: positions are written for a rider who stands on the left foot, `mirror` turns everything round. It is chosen in `sideOf` when a trick starts from both wheels and stays until the ride out: the way the bike is turning (`lead`), else the usual side (`foot`, Settings); L1 held takes the opposite. `named` puts "Switch" in front of a trick on the side that is not the usual one; it counts as a trick of its own.
- Speed drains in every trick. A push on the beat (0.62 s) gives the most. Pulling in (L2) makes the spin faster, as with a figure skater.
- Buttons pressed during a move are kept and used when it ends.
- **Two quick stick movements** (`Flick` in `input.js`): left stick down twice, or up and down, starts a Wheelie, up twice or down and up a Nose Wheelie. Only while riding on the pedals (`flicks`); in a trick the stick is for balance and nothing else. The movement that started the trick does not count as weight until the stick has been back in the middle.
- The Wheelie (`sit`) is the one position on one wheel with `kick: 'pedal'`: R2 pedals, and after nearly a second without it the rider stands up into the Manual.
- A move with `again` (Pinky Squeak) starts once more when R2 is tapped near its end.
- The foot that scuffs lands where a stroke begins (`_part` in `rider.js`), so a move into a scuffed trick always ends the same way.
- **Bar spins and whips** (`free` in `tricks.js`): `free: 'hands'` throws the bars, `free: 'feet'` sends the frame round while both hands hold the bars. From and to may be the same trick (`l3`, `r3`), another one (`l31`, `r31`, with R1 held) or the pedals (`t1`). `spin` counts whole turns on top of the short way from one position to the other. A hand that is off the bars waits until they stand still, and a hand that goes to the saddle waits until the frame has arrived (`round`). While the bars spin over the rear wheel, the free foot stands on its peg with the saddle between the knees (`_pinch`), and swings out once the bars are caught. The Tailwhip to Hang Five has two parts: the frame goes under the left leg to the front while the rider hops for a fifth of a second, then the left foot stands on the front peg and the other leg lets the frame pass. It goes by the hidden position `whip` (one foot on a front peg, the frame turned half round, rolling forwards, so that the bike does not turn back half way), and `flow` keeps the frame at speed between the two parts.
- **Ways to a trick**: `wayTo` in `tricks.js` finds the easiest buttons from any position to any other. The list of tricks shows them, and `practice` in `school.js` makes a lesson of them whose words follow the rider.
- **Moves into the other direction** (`reversal` in `rider.js`, 33 links; in a move with two parts it belongs to the part that changes the direction): nothing changes direction by itself. The wheel is braked, stands for a moment, and is pushed off again by a foot on the tyre. The faster the bike comes in, the longer the braking takes, so such a move can last longer than the time in `tricks.js`. A push (R2) during the push-off gives 20 % more speed. `_turnback` and `_rub` in `pose.js` keep the foot on the tyre and move it with the wheel, never against it.
- The wheel on the floor always travels where it points (`way`), also when a move swings the bike round.

## Falls

`fall.js` works out a whole fall in the moment it begins, so everything in it fits together and the same ride always falls the same way.

- The bike is a rigid body with a loose fork. It tips over, hits the floor with its real corners (pegs, grips, pedals, saddle, tyres), bounces a little, slides and comes to rest.
- The rider steps off on the other side, runs the speed out, waits until the bike lies still, turns back to it without losing sight of it, walks round it if it is in the way (`walkway`), takes the bar, lifts the bike and gets on. All steps are planned first; feet stand still on the floor between them.
- The bike tumbles around the body, not through it: the fall is worked out once as if nobody was in the way, then again with trunk and legs where they are (`Shove`). If they still get stuck in each other, or the bike does not lie down, other ways off are tried and the best is taken. `data/falls.js` holds the first choice for each position. A bike nobody holds always tips over, away from the rider.
- Losing speed with a hand on the grips is milder (`soft`): one foot down, and on again.
- `events` holds the moments for sound, dust and rumble: `hit` for the bike, `step` for the feet.
- `tests/fall.test.mjs` falls out of every trick and every move and checks limb speed, overlap, arms in the chest, floor, turning, time and riding on. `tools/dev/falls.mjs` takes pictures of any fall.

## Body

`pose.js` blends two positions along a link, places the hips, then solves arms and legs so that hands and feet stay on their pegs, grips, seat or tyre. Elbows and knees change side gradually, hands have a speed limit and go around the chest. Head, eyes, ponytail and shirt hem follow with some delay. Right-foot-forward riders are the same data mirrored.

What keeps it alive and heavy:

- Holding a position: small steady corrections, plus a quick balance save every 0.7 to 2 seconds (`_save`, size per position with `save`).
- Moves: the body loads before a move, sinks while the bike goes round, leads the turn, and gives in on landing (`_spring`).
- Hands: a hand that keeps its grip pulls the body along, so it stays on the bike. When the body turns right round, or a move is marked `loose`, the hands let go on purpose and catch the bike again. Jumps last as long as gravity says.
- Hands and feet change one after the other: a free limb goes first, one that will be free goes last.
- Elbows know the ribs and the head (`_elbow`): of all directions round the line from shoulder to hand they take the one nearest to the usual one that is free, and go there the free way round. When a hand has to hold something on the far side, turn the torso in the position's data; no elbow angle helps then.
- A foot that changes sides goes over the wheel or the top tube (`_over`) and never higher than the hips.
- In a Decade the bars turn with the rider, so the hands stay on. In a Boomerang (`orbit`) both wheels stay on the floor and the bars only give way a little: one hand stays on its grip and turns on it, the other lets go while the body passes in front (`_pivot`), and the feet trail behind (`_trail`).
- When the front wheel has to pass where the rider stands, the bike is laid over sideways (`lay`) and the body stays over the wheel.
- Bike and body never merge. `solid.js` knows both with their true thickness: 26 rounded cones for trunk, head, limbs and shoes, and every tube, bar, peg, wheel, crank, pedal, sprocket, chain and the saddle. The position and the path of a move are made so that nothing touches (`tricks.js`). What is left, from leaning, pushing or a balance save, `_apart` solves in every pose: whatever is too close moves aside, a knee turns outwards, a foot slides on its peg, hips give way, each no faster than a person could.
- Free cranks turn to where they have most room in the position (`crank`, `_level`), so every move starts with them in the same place, and they turn away from a leg that comes close (`_crank`).
- The pose is computed 60 times a second on every screen and drawn in between (`Shown` in `render/world.js`). With a pose per picture, a fast screen showed other movements than the ones that were tested.
- A foot that stands on a peg before and after a move stays there (`keepsFoot`). Of two such feet one may step aside. Only a move marked `hop` or `vault` takes both feet off. A foot that changes places leaves late enough for the other to stand (`half` shifts that moment), and its detour (`kickL/R`) lasts only as long as it is on its way. An earlier search for clean paths had found a cheap trick: a rider who floats above the pegs touches nothing.
- **Squeaker and Frontyard** scuff the front tyre on different sides of the fork: behind it to roll back, in front of it to roll forward (`tyre` in `tricks.js`; in front the sole lies along the rubber). In the Squeaker one leg is on each side of the frame, in the Frontyard the bars are between the legs. A check for overlap does not see a leg on the wrong side, so `tests/pose.test.mjs` asks for the side.
- **Death Truck**: the stem is right under the crotch (`astride`), so hips and bike lean as one, the standing foot is on its toes (`toes`) and the hips are higher on the free side (`hike`), because a flat foot on the peg leaves the crotch 10 cm too low. The jeans hang lower than the body; `hoist` in `cloth.js` lays them over the stem. To get there a leg has to go round the end of the bars, so each way in and out has two parts (`via`, `partsOf`) with a half-way position nobody can stop in (`hidden`). `via` also works with a normal position: out of the Hitchhiker the bike comes down into a Hang Five first.
- No limb may go through the bike between two poses. `tools/dev/through.mjs` treats legs, arms and trunk as sticks and the bike as tubes, and reports every time one goes through the other during a move. `kickL/R` and `reachL/R` lead a foot or hand around what is in the way, `vault` takes both legs over the bars, `splay` turns the knee of a braking leg outwards past them. A foot that brakes or pushes the tyre stays on it: nothing else moves it meanwhile.
- A knee does not fold further than about 145 degrees (`_fold`). A foot on its way past the hip goes round it.

## Places

- A place is a class with `scene`, `view` (where the camera may go), `follow`, `ground` (soft shadows under wheels and feet) and `build`. `world.js` builds it the first time somebody goes there and keeps it. Bike and rider move from one scene to the next.
- `World.go` also prepares the shaders (`Engine.warm`) and the game draws the first picture while "On the way" still stands there. Without that the first picture of a place stalled for up to two seconds.
- The light inside is worked out once in Blender (Cycles) and stored: walls and roof in one picture, small things in their corners, the floor in a picture of its own **without** the direct sun. The game adds the sun on the floor together with the rider's shadow, so the two always fit. `DOOR` in `data/places.js` and `tools/blender/rooms_hangar.py` hold the same openings.
- Floors mirror the room (`reflector`): on High with the real scene, else with a small picture of the room.

## Shop and parts

- A bike is a list of slots, each with a shape and a colour (`data/shop.js`). Every shape is a file of its own in `models/bike` (fine) and `models/bike_lite`; only what is on the bike is loaded.
- Hands and feet hold on to the same places on every bike. The volumes in `solid.js` belong to the standard bike; `tools/dev/parts.mjs` and `tests/parts.test.mjs` check that no other shape reaches the rider where the standard one does not.
- `price` in `data/shop.js` is the one place that says what something costs. It always says 0 for now.
- The small pictures in the menus are photos of the real parts: `tools/dev/pics.mjs`.

## Picture

- WebGPU with a WebGL 2 fallback, all materials in TSL. The sky picture, the light from the sky and the haze share one source, so they always match.
- Two shadow maps: a sharp one that follows the rider and one for the plaza.
- Layers of clothing are drawn slightly deeper than what covers them (`under` in `render/rider.js`), so trousers never show through the shirt.
- Random numbers in shaders use whole-number arithmetic. The usual sine trick gives visible squares on some graphics cards.

| Level | Models | Extras |
|---|---|---|
| Ultra | full | as High, with up to 3 times the pixels and finer contact shadows |
| High | full: rider 210k, bike about 185k triangles | contact shadows, glow, 4x smoothing, mirrors on floors inside |
| Medium | light: rider 65k, bike about 55k | glow, simple smoothing |
| Low | light | fewer pixels, smaller shadows |

- `Auto` tests the device at the first start, behind the loading screen (`render/tune.js`), and keeps the result in the save, one for each engine. The test draws as fast as it can: a phone's chip runs slowly while little is asked of it, so the time of an easy picture at 60 a second says nothing. If the device gives up during the test, the next start takes the step before.
- On a phone heat is the limit, not the speed in a short test: Ultra ran on a Snapdragon 8 Elite, made it very hot, and then dropped pictures. So `Auto` leaves half of the time free there (`ROOM`), stays at 60, goes no further than twice the density (`PHONE`), and draws the pause at 20.
- While riding `Steady` watches for late pictures. Three within seconds, and the picture gets 10 % less sharp (down to 70 %), then a lower step. After 30 calm seconds it tries the sharper one again, each time later if that did not last. Load of the chip is no good sign: a phone lowers its clock until the chip is busy anyway.
- Phones get the light models. Only if the test shows less than 30 % load at the best step does the next start take the full ones, and if the picture then has to get much less sharp, it goes back for good.
- On a computer with a fast screen `Auto` draws every picture only if at least High fits into that time, otherwise a steady 60. Irregular pictures look worse than fewer.
- A page can choose between WebGPU and WebGL 2, not what they run on. `render/gpu.js` reads what the browser took. WebGL tells it in its name. Chrome's WebGPU only tells with a developer switch; on Android the full WebGPU needs Vulkan, so that is inferred and marked as such.
- Motion blur is off unless wanted. It smears a fixed time (`EXPOSURE`), not a share of the time between two pictures, and a point never picks up what is nearer and stands still. The first version did both: on a phone at 20 pictures a second rider and bike had eight ghosts.

## Clothes

`sim/cloth.js` simulates five tubes: the body of the shirt, two sleeves, two trouser legs. It runs on the processor in plain typed arrays, so it works with WebGPU, with WebGL 2 and in Node.

- `measure` and `weave` read the tubes off the finished garments at the start: rings and lengthwise yarns, with the bones each crossing follows. There is no extra model file. The fine model has 3,584 crossings, the light one 1,340.
- Each picture is cut into an even number of small steps, 240 a second. One step: fall and air drag, then folding, skew, lengthwise yarns and rings. A whole yarn or ring is solved at once (tridiagonal equations), so it does not stretch like rubber.
- A yarn that is pushed together is soft (`push`): that stands for folds finer than the grid. Without it the hem goes zigzag.
- Limits for every crossing: `lim` how far from its place on the body, `stop` how far inwards (without it a sleeve can get caught on the wrong side of the arm), `rise` how far the shirt may ride up, little at the back and more in front.
- Collisions are with rounded cones for body and bike, all parts of the bike that are near. The limb a tube goes round comes last in `hits`. Contacts do not bounce. When the knees come up to the chest the hem can get caught on a thigh, which the shirt does not go round: if the shirt stays stretched, that thigh gets thin for a moment and the cloth slips off (`_caught`). In the last small step no part of the bike may get between the body and the cloth.
- The speed is rescaled only in the first small step after the step length changed. Doing it in every step blows the cloth up when the frame rate varies.
- `render/rider.js` sends three blocks per crossing in one texture: distance from the body-bound place, that place, and the distance one picture ago for motion blur, with the turn of the cloth in the fourth numbers. Seams and fine folds of the model turn with the cloth. One vertex attribute only: WebGPU allows eight buffers and the shirt already uses seven.
- Cost per picture at 60 Hz, measured in Node on a desktop: about 4 ms fine, 1.5 ms light.
- `tests/cloth.test.mjs` rides 14 seconds with a jumping frame rate and checks stretch, tangles and depth in the body.

## Full screen

`ui/full.js` holds the corner button (menu, pause, riding) and the button in the menu. Both are left out where the browser offers no full screen, for example in a frame without that permission. The corner button gives up the focus after a click, otherwise Space would press it again instead of pedalling. Leaving with Esc or a phone's back gesture pauses the ride, because the browser keeps that Esc for itself.

## Models

Run in this order with Blender 5.3 (`BLENDER=<path>`): `bike.sh` (all bike parts, side by side), `rider_body.py`, `clothes.sh` (cloth simulation), `rider_finish.py` (skeleton, weights, export), `lite.py`. The body needs the MakeHuman asset packs in `.cache`. The rooms: `rooms.py -- hangar`, `court` or `shop`, then `tools/assets/light.py` with the same name; the light is worked out on the graphics card, which needed Blender 4.5 with the driver used here (`--fast` for a quick look). The shop shows parts of the bike, so run `bike.sh` first. Pictures come from `tools/assets`.

## Tools

`tools/dev/play.mjs` takes pictures of the running game, `strip.mjs` shows a move frame by frame, `falls.mjs` shows falls, `film.mjs` films the computer rider, and `clear.mjs` measures how far bike and body cut into each other in every position and move. `solid.mjs` does the same with true volumes and is the one to trust: an earlier check took the trunk for a thin stick and did not see a bike in the rider's belly. `poke.mjs` looks for parts of the bike that stand out of the clothes, `fit.mjs` compares the volumes with the bike that is drawn. A clean move at one speed says little: a move that turns the rolling direction round takes longer when fast, and the cranks stand somewhere else after another move. So `tests/chains.test.mjs` rides every two moves that can follow each other, and the tests of single moves run slow, usual and fast. After changing a position or a move, run `solid.mjs`, `clear.mjs` and `npm test`: the tests have limits for overlap, limb speed, standing knee and grip contact. Each explains its arguments in the first line.
