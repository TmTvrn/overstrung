# How Overstrung is put together

Plain ES modules, no build step. Rules on one side, everything you see and hear on the other, and a narrow path between them.

```
input ──> rules (60 a second) ──> interpolation ──> picture
             │                         └──────────> lettering
             └─ events ──────────────────────────> sound, rumble
```

## Where things are

```
src/
  main.js              puts the pieces together and starts them
  shared/              used by every side, depends on nothing
    arena.js             the floor, its rim, the camera, sizes
    math.js  motion.js  random.js  projection.js  default-keys.js
    polygon.js  pocket.js  what a string would shut in, before it is fired
    reach.js             which string a press would take hold of
    fitting-drawings.js  the brass parts of the road, for the stage and for print
  sim/                 the rules: plain data, no graphics, no chance but its own
    index.js             what the rest of the game may use
    world.js             one tick, in order
    tuning.js            every number you would change to change how it feels
    player.js  combat.js  waves.js  tally.js  geometry.js
    shoot.js  shots.js   a shot comes to be; and what becomes of it in the air
    territory.js         the dividing floor
    strings/             wire.js (one string), weapon.js (yours), spaces.js (the floor, cut up by them), chords.js (closed ones ring), old.js
    ammo.js              what can be caught besides lead, and what each does
    charms.js            the signs a trap shakes loose
    tricks.js            a kill with style, and what it pays
    instruments/         each night's waves, creatures and encore
    etudes/              little pieces: a page of each instrument's eight, what is counted (facts.js), and who says it is over (index.js)
    places/              what the floor of each stop does: one file each, index.js for when, bodies.js for being thrown about
    enemies/             one file each by night; registry.js, which says what a creature may have to say for itself; and what they share:
                         behaviour.js (facing, going, taking turns), leap.js (over the wire), rolling.js, sound.js (rings and breath)
  game/                one sitting: session, loop, input, interpolation, settings, rumble
    composer/            plays the études: a script to each, and hands that only send what a player's could
    theatre.js           what goes on when nobody plays: the title's two creatures, and the curtain call. It makes a `W` of its own; no rules run
  view/                three.js
    stage.js             who goes when
    event-reactions.js   what the lamp and the camera do about each event
    areas.js             the places of the tour, and the lights down and up between them
    won-ground.js        the shine and the brass that run out over ground you win
    show.js              the light on whoever makes an entrance, and the party when a night is won
    house.js             the room's applause: light and a hop that run out from a good trap
    camera.js  assets.js
    rendering/           backdrop and its shader, lights, reflections, postprocessing, quality, prewarm
    build/               what is built in code is built with these: shapes, paint, fur
    colours.js           colours that more than one thing is
    characters/          one file each by night, the Tuner in player/, and the rig, eye, trail and debris they share
    instruments/         what each night adds to be seen: looks, roles, how each comes apart
    places/              what the floors do, to look at: floor.js bends and wets the photograph, the rest are what stands on it
    strings/             wire on the graphics chip, and how caught things sit on it and leave
    effects/             sparks, dust, chips; event-effects.js says what each event throws
      trap-plan.js         the trap you could close this instant: aim-guide.js chalks it, dust-figures.js lights it
    physics/             loose things that fall, roll and settle
  audio/               index.js is the engine: what it hears, it hands to the others
    mixer.js             the desk: lanes, the room, the lid that comes down on pause, what steps aside for a warning
    voices.js            every one-shot: which take, on which strip, and who gives way when there are too many
    figures.js           one thing said several times over: a run, a scatter, a creature's habit
    sustained.js         what goes on for as long as it is so: a wire being drawn, a ball rolling, feet
    music.js  show.js    the score, and the band in the pit: a roll and a sting for an entrance, a flourish for a night won
    instruments/         what each night adds to be heard: landings, falls, habits, stings, its score
    reactions/           what every event that belongs to no one night sounds like
    samples.js  synthesis/  every sound made from numbers, in a worker
    physical/            the wires, worked out on the audio thread; controller.js says when, README.md the rest
    blood/               the same wires in WebAssembly, which is what you hear (made from blood/strings by tools/blood), and what each stop does to them
    takes.js             recorded sounds, tried out in place of made ones (docs/recorded-takes.md)
  ui/                  index.js: which screen it is, and what order things are done in
    hud/                 over and on the floor while you play: announcements, billing, points, hints, health, the strip along the top
    menus/               the title and the card, a file to a page. turning.js for those with pages, foot.js for what is under them all
    recital.js  report.js  an étude from this side of the glass; what there is to say of a run once it is over
    records.js  medals.js  what is kept, and what a medal is given for
    instruments/         what each night adds to be read: its places, its hints, and when each is due (made of lessons.js)
    words/               every other word, and figures.js for how a time is written
    post/                postcards: the paper, the robot's hand (strokes, letter by letter), and the card that covers a journey
    styles/              a file to a thing; scale.css has every size, face and ink that is used twice
  dev/                 the bot that plays, and the harness the tools drive
assets/                what players download, made by blender/
tests/                 run.mjs runs them: replay, rules, creatures, sound, page. kit/ is what they share
tools/                 films, measurements, and strings-lab/ to compare two wires by ear
vendor/                three.js
```

**What may lean on what.** `shared` leans on nothing. `sim` leans on `shared`. `view`, `audio` and `ui` lean on `shared`, and on `sim/tuning.js` for a number; never on each other. The picture of a creature or a floor may also read the size and the shape of that same one from its file in `sim`, so that the two can't disagree. `game` and `main.js` join them. Nothing but `main.js` and the tools touches `dev`. And no file needs itself in a roundabout way. `tests/rules/leaning.mjs` watches all of that, and has the few exceptions.

**Where to go to...**
| | |
|---|---|
| change how it feels | `sim/tuning.js` |
| add an enemy | a file in `sim/enemies/<night>/`, and its name in that night's file in `sim/instruments/`, among the `enemies` and in a wave; a file in `view/characters/<night>/` and a line in the `roles` of `view/instruments/` |
| add a boss | as an enemy, and its entrance: `STARS` in `shared/entrance.js`, its `stings` in its night's file in `audio/instruments/`, its billing under `stars` in `ui/words/index.js`, a `hello` in its character. And a place in the curtain call: `shared/cast.js`. `tests/rules/show.mjs` says what is missing |
| add a stop | besides its set: a card in `ui/words/postcards.js`, a time to beat in `ui/medals.js`, two to play behind the title in `shared/cast.js` |
| change what a floor does | its file in `sim/places/` and in `view/places/`; its sounds in `audio/instruments/places.js`, its hint in `ui/instruments/places.js`, and how the bot copes in `dev/bot/places.js`. `node tests/rules/places.mjs` |
| add an event | push it in the rules, then give it an entry in any of `view/event-reactions.js`, `view/effects/event-effects.js`, `audio/reactions/`, `game/rumble.js`; or, if only one night's creatures cause it, in that night's files in `view/instruments/` and `audio/instruments/`. Whoever has no entry ignores it |
| add or change a set | [`blender/README.md`](../blender/README.md#why-the-room-looks-real) first: the room is a path-traced photograph, and that decides what a set can do. Another place in the piano: a `LIGHT` and a builder in `blender/areas.py`, its `looks` in `view/instruments/piano.js`, and its id in `shared/tour.js` |
| change a word | `ui/words/index.js`; an instrument's own places and hints are in `ui/instruments/`, the études' words in `ui/words/etudes.js` |
| teach something new | a hint and a lesson: in `ui/instruments/` if it is one night's, in `ui/hud/hints.js` if it is everybody's |
| lay out anything you read or press | [`docs/design.md`](design.md) first, then `ui/styles/scale.css` |
| move something for show | read `motion.calm` in `ui/calm.js`: some players have asked for less |
| add a setting | `game/settings.js`, then a line in `ui/menus/options.js` |
| change what a quality level buys | `view/rendering/quality.js` |

Reaction tables all read the same way: `event(what it works on, e, W)`.

## The game
You are trapped inside a grand piano, thumb-high. Your weapon is stringing it.

1. **String.** Hold fire: wire shoots from both your sides, square to where you aim, and bites the first solid edge each way. You are pinned until both ends land (about 0.3 s). A *body* that touches wire still in flight cuts it. Shot doesn't: it bounces off, and off a string less than half a second old it bounces back harder. Stringing at the last instant is a **parry**.
2. **Catch.** Keep holding and you still have the middle of that string in your hands. Walk, and it bends into a V behind you. Enemy shots that hit it sink in and slide to the crook.
3. **Loose.** Let go: the string snaps straight and throws everything back. **How far you drew it sets how hard; where you aim sets where**, within about 40 degrees of square. It's a bow. The string stays standing.
4. **Wall.** A standing string bats back about three shots before it snaps, stops walkers, and can be grabbed again. You own three; a fourth lets go of the oldest.
5. **Trap.** Shut something in a *small* space of strings and rim, with you outside it, and it rings: a thimble or a marble breaks, scissors need two. It closes when the last string lands or snaps straight, or when you step out, whichever is later. One standing empty stays armed: walkers can't get in, but a marble thrown in or somebody landing in it is caught. A string you have drawn (past 0.3) is open: it is no side of anything until you let go. Dashing through a wire around a trap rings it again, more softly. Nothing else does, and the Metronome doesn't count as somebody: a chord always means harm. What only a trap can beat (pincushion, bell, key) is given a lane if it stays loose 35 s: an old string comes down beside it, too far off to ring, and another every 9 s, where it will help you most (`strings/old.js`).

   Between shutting and ringing it **holds its breath** (`BREATH` in `chords.js`): under a tenth of a second for one, nearly half a second for a crowd, all of it `W.hitstop`. `shut` is said at the start of that and `chord` at the end, and everything that answers a trap (camera, lights, crowd, heartbeat, the Tuner's face) reads how many are in it from the two.
6. **Dash** passes through everything, plucking strings on the way. Dash while drawing a string and *you* are the arrow.

7. **Territory.** Waves 10 and 17 use three groups of marbles each. Each group gets a fresh floor. A growing wire can break on contact. Once both ends land, `sim/territory.js` divides occupied polygons only. A cut must add a whole percentage point or separate two occupied pockets. Keep at most five seated wires visible, retaining those between occupied pockets. Marble confinement uses the polygon edges, so retiring an older wire cannot surrender land. Combat still uses its usual three player wires. In territory mode `TrapPlan` works from the stored cells and withholds a forecast if a marble is likely to cross the growing wire.

   At 70% it sends one `claimed` event with the round, round count, percentage and largest group size. Award 700 points, 25 per point above 70% and 250 for each extra marble in that group. The last round grants a shield. Between groups `waves.js` clears the wires, cells, claims, percentage and bonus before spawning and restores one health up to the cap. The renderer watches the identity of `W.claimed`, so always replace the array when a cut lands or the floor resets.
8. **Overdrive.** A trap finish banks one charge. The next loaded release spends it for the whole volley. A gear skips once to a second body within 7 units. A lightning bolt hits neighbors within 3.4 units. Track struck ids so piercing and area effects cannot double count.
9. **Charms.** Every fourth creature trapped, or any two in one trap, leaves a brass sign off a page of music on the floor, one at a time, for eleven seconds. Walk over it and it is played. *Fermata*: everybody else holds still. *Forte*: a much bigger space still rings. *Marcato*: the next string you hold is loaded with six. *Da capo*: shots that come near turn round. *Coda*: a turn of wire back, or a shield. They have a chance of their own (`W.luck`), so finding one changes nobody's mind. There are none on a dividing floor, and no fermata with a boss about.
10. **Tricks.** Off the wall, a long shot, its own shot sent back, two or three at a stroke, two or more in one trap: each pays extra, and only the best that can be said of a kill is said. They change the score and nothing else. Whatever scores is written on the floor where it was won (`ui/hud/points.js`), so an event with `points` on it is all a new way of scoring needs.

## The tour
Five instruments, each in its own part of the world and a night of its own: the piano in a workshop (5 stops), a ukulele on a beach, a shamisen in Japan, a hollow body guitar in a van, a fiddle in a snowed-in cabin (3 each). `shared/instruments/<name>.js` has a night's stops, their outlines and its bosses; `shared/tour.js` strings them together, and wave numbers run on from one to the next. Beat a boss and the next is open.

What a night adds is in one file of its own name on every side, and an `index.js` beside it says what goes in: `sim/instruments` (waves, creatures, encore), `view/instruments` (roles, scraps, lights), `audio/instruments` (landings, falls, habits, score), `ui/instruments` (places, hints, lessons), `dev/bot/instruments`. They are gathered into one set of tables, so any creature can turn up anywhere, and no two nights may use one name. `tests/rules/tour.mjs` watches that.

`ROAD` in `sim/tuning.js` is how much harder each is than the piano: shorter warnings, shorter rests, faster lead. The string voices are in `audio/physical/tones.js`: one engine, and four sets of numbers for steel, nylon, silk and a pickup. A bot of .85 should win a night about nine times in ten, and one of .35 between a third and two thirds.

## What the floors do
Every stop has one thing of its own that the place itself gets up to: a castor rolls in, hammers come down, the tide does, a wind blows out of the soundhole, a sill freezes over. `src/sim/places/index.js` keeps them all to the same manners: quiet, then at least a second of warning, then the thing, then quiet again. It has a first showing on an empty floor, and through the first encounter it only shoves you. It keeps still while a floor is being divided, and at a crossroads on the road.

It is all in `W.place`, and it speaks in four events, `placetell`, `placeon`, `placehit` and `placeoff`, each with `place` for whose. Every one of them has to do something to your wire, your traps or your throws, and to them as much as to you. What the bot does about each is in `dev/bot/places.js`. After a change, run the balance again: a floor can cost a night more than a boss does.

The floors are one photograph, so a floor that moves is that photograph seen from elsewhere: `view/places/floor.js` is a hook in the backdrop's shader, one program for all of them.

## Touring the piano

Each entry in `src/shared/tour.js` spans four waves. `W.wave` counts announced encounters, so a checkpoint passes the number completed to `createWorld`. The initial area and finale flag are ready before the first announcement. In the tour `W.finale` is true on waves 4, 8, 12, 16 and 20. Encore cycles one room per wave and keeps the flag false. Room unlocks survive changes in tour length. Times and scores use separate keys for each tour format, checkpoint and difficulty. Multi-round records leave earlier scores and room unlocks intact.

`src/sim/waves.js` defines the groups and any diagonal bank for each encounter. An old wire can help complete a trap and falls away after the first closure. Clean the previous territory board before placing the next bank. The Captain, Conductor and Shears use the Thimble, Fork and Scissors with `champion` set. The same flag on a death event lets the HUD distinguish them from ordinary enemies. Both new champions can be interrupted or beaten with one clean trap.

## The road
The other way to play, open once the piano is won. `createWorld({ road: true })` draws nine stops from every instrument, with their own chance (`drawRoad` in `src/sim/road/index.js`), and keeps them in `W.road`: `stops`, the `bill` of encounters, which `stop` you are at, the `order` you picked your parts up in, and the `parts` lying there to choose from. On the tour `W.road` is null and `W.fittings` is empty, and nothing in `sim/road/` runs.

`casting.js` has what each creature costs, the double acts an encounter is written round, who may not share a floor, and who waits at the third and sixth stops. `fittings.js` has the brass parts. Most of one is a line there and a guard where the rules already did the thing it changes (`W.fittings.kind`); what an event sets off happens in `stepFittings`. How each looks is one drawing in `src/shared/fitting-drawings.js`, which the stage cuts from brass and the card prints. To add a part: a line in `FITTINGS`, a drawing, a name and a line in `TEXT.road.parts`, and its own trial in `tests/rules/road.mjs`, which won't pass without all of them.

After a win `nextLap(W)` is what to pass as `road` for another lap. Today's road is an ordinary one whose seed is the date; the rules never look at a clock.

## The études
Eight little pieces to an instrument, each about one thing, open once you have been to that instrument. `createWorld({ etude: id })` puts everybody in their places and keeps the going in `W.etude`; without it nothing in `sim/etudes/` runs. A piece is one entry in its instrument's file: where, who, `goal`, `most` (more than that and it is over), and what the second star and the third want, all in facts that `facts.js` counts from the events. The words are in `ui/words/etudes.js`. Stars are kept a bit each, so they add up from one go to another, and buy finishes for the reel (`shared/finishes.js`, a coat in the character shader and nothing else).

Another go is a new world with the same seed, straight away: `session.play` lets go of the trigger but not of the feet, and `AudioEngine.again` leaves the score alone. `game/composer/` has a performance of each. The tests use it to prove a piece can be done, and the game loads it when you ask to hear one played. To add a piece: an entry, its words, a performance, and `tests/rules/etudes.mjs`, which won't pass without all of them.

## The world
An old concert grand, lid up, half restrung, at night in a restorer's workshop. One warm work lamp from the upper left, cold window light from behind right. Seen from a thumb's height scaled up: gilded cast iron, amber spruce with real grain, moth-eaten crimson felt, copper-wound bass strings, blued steel pins, brass, black lacquer, a century of dust.

Enemies are **things lost in the piano**, come to life. When beaten they fall apart into the ordinary object they were.

- **Tuner** (you): a brass reel wound with copper wire on a steel tuning-pin foot, two short arms held out sideways with a nozzle on each (the paddle silhouette), and one round lens for a face.
- **Thimble**: a dented silver thimble tipped forward on six bent dressmaker's pins, like a crab. Spits lead shot.
- **Marble**: a heavy glass cat's-eye. Rolls, ricochets, ignores nothing. Can be caught and thrown like a cannonball; rebounds off the Metronome.
- **Bobbin** flanks before tossing two staggered gears. **Tuning Fork** retreats to fire two parallel bolts with a safe middle. **Desk Bell** alternates a fan with a bolt. One trap takes two of its three hit points. Dash through the wire to ring it again.
- **Brass Shears** are champion scissors that go after a wire holding the Bell and scatter two gears along a successful cut.
- **Scissors**: old steel shears that stalk upright on their points and cut strings.
- **Pincushion**: a stuffed tomato in crimson velvet. Backs away from you, so it can be herded. Puffs out a ring of pins with a gap always facing you. Lead sticks in it and only shoves it; a trap bursts it, and its pins fly out as yours.
- **Dust Bunny**: lint with ears. A shot makes two of it, twice over; a trap sweeps up the family. Only the biggest jumps at you. The rest run from you, then huddle. After forty seconds of that they have had enough of running: they come and see what you are.
- **Moth**: flies over everything, untouchable. Settles on a string and chews it through; pluck that string and it falls on its back into the trap it was opening. With no string to eat it dives, and sits a while after.
- **Cymbals**: two brass plates hinged like a clam. Shut, nothing gets in. They open, crash, and send out a ring of sound that hurts you unless a wire stands between or you dash through it. Gaping afterwards, they can be hurt; hit while opening, they never crash.
- **Dust Mother** (mini boss of the Pedals): a heap of lint with a pencil through her bun, in three layers. She breathes in and draws you, and every young bunny she can see, into her mouth. A young one goes back on as a layer, once. A wire stops the draught, a wire in your hands holds you against it, and something thrown down her throat makes her choke. Each trap takes a layer: she leaves two young in it and vaults to the far chamber.
- **Metronome** (boss): a walnut pyramid with a brass name plate, a winding key, and a long steel arm with a sliding brass weight that lies out flat over the floor and sweeps it, cutting strings, a tick at each end. In its second phase the winding key falls out and runs along the rim; the rod folds away until the key is trapped. In its fourth (`enemies/loose.js`) it comes off its shelf and waddles after you: it leans, and falls full length along that line. Two traps while it lies there finish it. The more often it has fallen the longer it lies there, and every tenth fall harms it as a trap would, so it can't go on for ever.

Realism rules: everything is an object you could pick up; nothing is perfectly clean, straight or evenly worn; no outlines, no neon, no floating UI panels. Light has a source. Strings are drawn thicker than life and always catch the lamp, because they must read at a glance.

## Space
`src/shared/arena.js` has the floors (`FLOORS`, one outline for each stop of the tour), the string height and the camera. `step` and `createWorld` call `useFloor(W.area)`, and `ARENA`, `EDGES`, `keepIn`, `toRim`, `rimAt`, `sees` and `wayTo` then speak of that floor: read them live, never keep a copy. Walls may jut in. A string runs from its middle to the first wall each way, so it can stop short of the far side, and `cutBeyond` in `pocket.js` cuts a space by the string itself and not by its line. Each nook a wall makes is smaller than a trap (`TUNE.tuned`), so one string shuts it. All of them have about the same area. Wire does not carry over from one stop to the next. x right, z toward the camera, y up. Angles: 0 is +x, growing toward +z (clockwise on screen). Models are exported from Blender as glTF: Y up, feet on y = 0, **facing glTF +Z**, so the view sets `rotation.y = Math.PI/2 - face`.

Model at the size in the first two columns. The view then scales each by `SIZE` in `src/shared/arena.js`, because at true size they were too small to read. The rules use the last column.

| | model radius | model height | radius in the rules |
|---|---|---|---|
| Tuner | 0.55 | 1.5 | 0.72 |
| Thimble | 0.75 | 1.5 | 0.95 |
| Marble | 0.75 | 1.5 | 0.95 |
| Scissors | 0.8 | 3.4 | 1.0 |
| Pincushion | 0.95 | 1.3 | 1.15 |
| the key | (from the Metronome's case) | | 0.8 |
| Metronome | 1.9 (base about 3.4 square) | 6 | 2.3 |
| lead shot | 0.2 | | 0.27 |

## State (`W`)
Plain data, 60 ticks a second, no three.js, no DOM, seeded chance only (`W.rand()`). The view and the audio read it and never write it.

```
W.t, W.tick, W.mode: 'play'|'won'|'lost', W.wave: 0.., W.hitstop (seconds)
W.player  { x, z, vx, vz, aim, r, hp, maxHp, safe (seconds of mercy), mode: 'free'|'fire'|'hold'|'dash', string (id in hand or 0), draw: 0..1, dash (seconds left), cool }
W.strings [{ id, a:[x,z], b:[x,z], o:[x,z], mode: 'fly'|'hold'|'set'|'gone', la, lb (0..1: how far each end has flown), bend:[x,z] (where it passes through; on the straight line when at rest), pull 0..1, amp (vibration, decays), note (midi), loads: count of caught shots, age, gone (seconds since it let go), cut: [x,z]|null, drawn (open: no side of any space), old (there before you: not one of your three, can't be worn, cut or taken) }]
W.shots   [{ id, x, z, vx, vz, r, mine: bool, held: string id or 0, heavy: bool, pin: bool, age }]
W.enemies    [{ id, kind, x, z, vx, vz, r, face, hp, maxHp, mode, modeT (seconds in mode), stun, hurt (1 fades to 0), born, ...per kind }]
W.instrument, W.area, W.finale, W.startWave, W.shield, W.overdrive
W.charms  [{ id, kind, x, z, age }] lying about   W.playing { fermata, forte, dacapo } seconds left of each   W.marcato (lead waiting for your next string)
W.territory, W.round (one-based during fencing), W.rounds, W.claimed (empty polygons), W.percent, W.secured, W.floorBonus
W.tally.score, W.tally.streak (trap finishes since last damage, capped at five)
W.cells   [{ poly:[[x,z]...], area, strings:[ids], enemies:[ids], tuned: bool, ring (1 fades to 0), held (small and occupied, but you are in it too), sprung (it has closed) }]
W.road, W.fittings (parts worn, by kind: how many), W.spare (a second overdrive)   see The road
W.events  [] refilled every tick
```
`player.maxHp` is 7, 5 or 4 by level. `shot.spent`: seconds since a thrown shot did its work, up to 0.5; harmless, cooling, about to go. Any walker's `leans`: id of the string it is up against, or 0. More than one string can be in flight. In an encore (`W.encore`) the metronome starts at `phase` 2, can come more than once, and nothing is ever `won`.

Enemy extras. All: `enter` (seconds until it lands; untouchable till then). thimble: `mode 'walk'|'aim'|'spit'|'reel'`, `tilt 0..1`, `dazed` (seconds it goes in circles before it knows you are there). marble: `spin` (radians rolled), `twist` (radians a second about the upright), `held`. scissors: `mode 'stalk'|'open'|'snip'|'stuck'|'reel'`, `gape 0..1`, `prey` (string id). metronome: `mode 'enter'|'sweep'|'keyless'|'rundown'|'jammed'|'open'|'dying'`, `arm` (angle of the rod on the floor, same convention), `armV`, `reach` (rod length), `bob 0..1` (weight along the rod), `beat`, `phase 1..4` (the fourth has modes of its own: `'tear'|'waddle'|'lean'|'topple'|'flat'|'rise'`). cushion: `mode 'walk'|'squash'|'puff'|'reel'`, `squash 0..1`, `stuck` (lead in it). key: `mode 'run'|'rest'|'reel'`, `spin` (radians a second). bunny: `size 0..2`, `mode 'sit'|'wind'|'leap'`, `wind`, `leap`, `fear` 0..1, `pounce` (this hop is at you). moth: `mode 'fly'|'land'|'chew'|'wind'|'dive'|'sit'|'reel'`, `fly`, `chew`, `wind` 0..1. cymbal: `mode 'walk'|'aim'|'crash'|'reel'`, `gape 0..1`, `ring` (units its last crash has run from `ringX, ringZ`, or 0).

## Events
```
fire{x,z,aim} bite{string,end,x,z} cut{string,x,z} gone{string} catch{string,x,z,count} loose{string,x,z,power,count,dir}
twang{string,x,z,speed,parry} pluck{string,x,z,amp} chord{cell,notes,enemies,area,cause: 'close'|'dash'} dash{x,z,dir,arrow} step{x,z}
spit{enemy,x,z,dir} snip{enemy,string,x,z} bump{x,z,speed,heavy} hit{enemy,x,z,dmg,dir,by} die{enemy,kind,x,z,dir,by} hurt{x,z,hp}
open{enemy,x,z} mend{x,z,hp} wave{n,name} tick{enemy,side,phase} jam{enemy,string} phase{enemy,n} won{} lost{}
charged{x,z} overdrive{x,z,string,dir} claimed{x,z,percent,round,rounds,bunched} shield{x,z} ricochet{x,z,dir} discharge{x,z,dir,arcs}
charm{kind,x,z} charmPlayed{kind,x,z} charmTurns{x,z,dir} charmOver{kind,x,z} charmLost{kind,x,z} trick{name,points,x,z}
key{enemy,x,z} (it falls out) stick{enemy,x,z,dir} (lead, in a pincushion) puff{enemy,x,z} crash{enemy,x,z} (cymbals)
parts{kinds} fitted{kind,x,z} partLeft{kind,x,z}   fuse{x,z,a,b} strum{string,x,z,dir} stitch{string,x,z,dir} bumper{string,x,z,dir} dragged{x,z} spur{x,z} (what the parts do)
shut{cell,enemies,x,z,breath} (a trap, before it rings) topple{enemy,x,z} slam{enemy,x,z} (the Metronome on foot)
hatch{enemy,x,z} (one Captain out of another) service{enemy,x,z} (the Bell rings for help) movement{enemy} (the Conductor's second) boing{enemy,x,z}
```
Those that only happen on one night (`conchtide`, `geckowhole`, `dicetwin`, `diceflip`, `wahgulp`, `wahspat`, `fuzzgulp`, `fuzzburp`) are pushed by the creature's own file and answered in that night's `view/` and `audio/instruments`.

## How the pieces meet
The loop steps the rules at a fixed 60 a second and draws at whatever the screen does. Between ticks it hands the picture an **interpolated** world, so 144 Hz is smooth and nothing is ever seen mid-step.

```
one frame   input -> step(W) x n -> sound.hear(W, DT) each tick -> F = interpolation.show(W, k) -> stage.pose(F, dt) -> ui.update(F, dt) -> stage.render()
```
`F` has exactly the shape of `W`, with positions interpolated, plus `F.heard` (every event since the last picture) and `F.offered` (0..1, how plainly a trap is chalked in front of you: the session sets it after the stage has posed, and the hints read it). It and everything in it is **reused** next frame: things in `F.enemies`, `F.shots` and `F.strings` keep their identity for as long as they live, but don't hold on to `F.heard` or any array. `dt` can be anything from 0 (paused) to 0.1 s; springs and timers behave the same at 30, 60 and 240 frames a second. The film tool calls the same `pose` at exactly 1/60 and gets the same picture every time: chance in the picture comes from the stage's seeded dice, never `Math.random`.

```
stage   load(progress)  warm(): every program compiled and texture uploaded before the title shows
        configure(settings)  resize(w, h, dpr)  reset()  pose(F, dt)  render()  project(x, y, z)  stats()
sound   hear(W, dt)  reset()  configure(settings)  pause(on)  ui(name)
        wires.active: whether the wires speak for themselves just now   wires.start({ way, quality, timeline }) for the tools
ui      update(F, dt)  configure(settings)  title(on)  show(screen)  input(word)  key(code)  useDevice(device)
input   read(player) -> what the rules take   poll(now)   and tells its listener: onWord, onKey, onDevice
rules   createWorld({ seed, wave, level, encore, instrument, road })  step(W, input)
```

**Two voices for the wires.** Everything you hear is started by `audio/` from the events, except the wires themselves: those are worked out as you touch them, in an AudioWorklet that is told each tick what is held, how far, and what was struck (`physical/port.js`). There the sums are done by WebAssembly (`audio/blood`, `docs/strings/blood.md`), or by the same thing in JavaScript where that fails. The engine that played them before is all still there and takes over in the same tick if the worklet is missing, breaks or can't keep up; the player can choose it too (Options, Sound, Wire: Classic). One flag decides, `audio.wires.active`, and it is only ever asked as `silent:`, on the few sounds a wire now makes for itself. Any other note on the wire in the wires' lane (a trap's chord, a parry) is played as usual by the one and sung by the other: `note` in `audio/index.js` sees to it. A silent sound still rolls its dice, so both voices play the same game. If you add a sound to `reactions/string-events.js`, ask whether the wire already says it.

## Budgets
Measured with `node tools/benchmark.mjs`, seed 185, 1280x720, `high`, on a machine with no graphics card: compare the numbers, don't quote them.

| | first slice | now | aim |
|---|---|---|---|
| script a frame: rules, view, lettering (mean ms) | 0.12, 0.89, 0.31 | 0.07, 0.16, 0.02 | stay here |
| garbage a frame, about half of it the bot's | 210 KB | 24 KB | 8 KB without the bot |
| shaders compiled during play | 30 | 0 | **0** |
| shaders in all | 32 | 15 | 20 |
| draw calls in a busy fight | 62-100 | 41-59 | 60 |
| triangles in a busy fight | 100-136k | 84-115k | 90k |
| download, without the large photograph | 8.3 MB | 3.3 MB | 4 MB |
| software-rendered frame, wave and boss (CPU ms) | 525, 733 | `high` 570, 680; `low` 265, 335 | `high` 450; `low` 150 |

Still open: `high` costs about what the first slice did. Most of it is the set's shader (its shadow test and photograph lookup), the characters, and 4x antialiasing. `low` starts from about 120 ms before anything is drawn. Bright rims show dotted edges at `high`, and it isn't interpolation past the triangle's edge: `centroid` changes nothing.

The picture comes first: a saving anyone could see is not a saving.

## Code
- One idea a module, about 80 to 300 lines. Names say what a thing is. A comment says *why*, or gives the unit or the trick; it never retells the line.
- Nothing in a per-frame path makes rubbish: no closures, spreads, `map`/`filter`/`find` chains, temporary vectors, template strings or `Math.hypot`. Pools, typed arrays, module-level scratch, plain loops. Elsewhere, write whatever reads best.
- No new dependencies. Formatted by Prettier with `.prettierrc.json`.
- `node tests/sound/wires.mjs` after touching the sound of the wires: that one of the two voices always speaks, and never both. `tools/render-audio.mjs` writes a run to a file with any of them, `--strings live`, `js` or `classic`, and `--alone` without the music.
- `node tests/rules/fuzz.mjs` plays badly on purpose, on every wave, road, étude and encore: nobody off the floor, no number that isn't one, no list that grows for ever. Give it 6000 ticks after touching a creature or a floor.
- `node tests/replay/replay.mjs` after touching the rules: thirty whole games, tick for tick. If it changes and you didn't mean it to, you broke something.
