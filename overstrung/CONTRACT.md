# Overstrung: build contract

Working title. Three short waves and a boss, about two and a half minutes, that look path traced and feel like a slingshot. The slice works and the owner loves how it looks. **This round turns it from a jam game into one people would pay for: the same picture, but fast, smooth, solid, and finished.**

## The game
You are trapped inside a grand piano, thumb-high. Your weapon is stringing it.

1. **String.** Hold fire: wire shoots from both your sides, square to where you aim, and bites the first solid edge each way. You are pinned until both ends land (about 0.3 s). A *body* that touches wire still in flight cuts it. Shot doesn't: it bounces off, and off a string less than half a second old it bounces back harder. Stringing at the last instant is a **parry**.
2. **Catch.** Keep holding and you still have the middle of that string in your hands. Walk, and it bends into a V behind you. Enemy shots that hit it sink in and slide to the crook.
3. **Loose.** Let go: the string snaps straight and throws everything back. **How far you drew it sets how hard; where you aim sets where**, within about 40 degrees of square. It's a bow. The string stays standing.
4. **Wall.** A standing string bats back about three shots before it snaps, stops walkers, and can be grabbed again. You own three; a fourth lets go of the oldest.
5. **Chord.** When strings and the rim close off a *small* space, it rings, and whatever is inside is shaken. Any later pluck of a bordering string rings it again.
6. **Dash** passes through everything, plucking strings on the way. Dash while drawing a string and *you* are the arrow.

## The world
An old concert grand, lid up, half restrung, at night in a restorer's workshop. One warm work lamp from the upper left, cold window light from behind right. Seen from a thumb's height scaled up: gilded cast iron, amber spruce with real grain, moth-eaten crimson felt, copper-wound bass strings, blued steel pins, brass, black lacquer, a century of dust.

Enemies are **things lost in the piano**, come to life. When beaten they fall apart into the ordinary object they were.

- **Tuner** (you): a brass reel wound with copper wire on a steel tuning-pin foot, two short arms held out sideways with a nozzle on each (the paddle silhouette), and one round lens for a face.
- **Thimble**: a dented silver thimble tipped forward on six bent dressmaker's pins, like a crab. Spits lead shot.
- **Marble**: a heavy glass cat's-eye. Rolls, ricochets, ignores nothing. Can be caught and thrown like a cannonball; rebounds off the Metronome.
- **Scissors**: old steel shears that stalk upright on their points and cut strings.
- **Metronome** (boss): a walnut pyramid with a brass name plate, a winding key, and a long steel arm with a sliding brass weight that lies out flat over the floor and sweeps it, cutting strings, a tick at each end.

Realism rules: everything is an object you could pick up; nothing is perfectly clean, straight or evenly worn; no outlines, no neon, no floating UI panels. Light has a source. Strings are drawn thicker than life and always catch the lamp, because they must read at a glance.

## Space
`src/sim/arena.js` has the outline, the string height and the camera. x right, z toward the camera, y up. Angles: 0 is +x, growing toward +z (clockwise on screen). Models are exported from Blender as glTF: Y up, feet on y = 0, **facing glTF +Z**, so the view sets `rotation.y = Math.PI/2 - face`.

Model at the size in the first two columns. The view then scales each by `SIZE` in `src/sim/arena.js`, because at true size they were too small to read. The rules use the last column.

| | model radius | model height | radius in the rules |
|---|---|---|---|
| Tuner | 0.55 | 1.5 | 0.72 |
| Thimble | 0.75 | 1.5 | 0.95 |
| Marble | 0.75 | 1.5 | 0.95 |
| Scissors | 0.8 | 3.4 | 1.0 |
| Metronome | 1.9 (base about 3.4 square) | 6 | 2.3 |
| lead shot | 0.2 | | 0.27 |

## State (`W`)
Plain data, 60 ticks a second, no three.js, no DOM, seeded chance only (`W.rand()`). The view and the audio read it and never write it.

```
W.t, W.tick, W.mode: 'play'|'won'|'lost', W.wave: 0.., W.hitstop (seconds)
W.player  { x, z, vx, vz, aim, r, hp, maxHp, safe (seconds of mercy), mode: 'free'|'fire'|'hold'|'dash', string (id in hand or 0), draw: 0..1, dash (seconds left), cool }
W.strings [{ id, a:[x,z], b:[x,z], o:[x,z], mode: 'fly'|'hold'|'set'|'gone', la, lb (0..1: how far each end has flown), bend:[x,z] (where it passes through; on the straight line when at rest), pull 0..1, amp (vibration, decays), note (midi), loads: count of caught shots, age, gone (seconds since it let go), cut: [x,z]|null }]
W.shots   [{ id, x, z, vx, vz, r, mine: bool, held: string id or 0, heavy: bool, age }]
W.foes    [{ id, kind, x, z, vx, vz, r, face, hp, maxHp, mode, modeT (seconds in mode), stun, hurt (1 fades to 0), born, ...per kind }]
W.cells   [{ poly:[[x,z]...], area, strings:[ids], foes:[ids], tuned: bool, ring (1 fades to 0) }]
W.events  [] refilled every tick
```
New in round two: `player.maxHp` is 7, 5 or 4 by level. `shot.spent`: seconds since a thrown shot did its work, up to 0.5; harmless, cooling, about to go. Any walker's `leans`: id of the string it is up against, or 0. More than one string can be in flight. In an encore (`W.encore`) the metronome starts at `phase` 2, can come more than once, and nothing is ever `won`.

Foe extras. All: `enter` (seconds until it lands; untouchable till then). thimble: `mode 'walk'|'aim'|'spit'|'reel'`, `tilt 0..1`. marble: `spin` (radians rolled), `twist` (radians a second about the upright), `held`. scissors: `mode 'stalk'|'open'|'snip'|'stuck'|'reel'`, `gape 0..1`, `prey` (string id). metronome: `mode 'enter'|'sweep'|'jammed'|'open'|'dying'`, `arm` (angle of the rod on the floor, same convention), `armV`, `reach` (rod length), `bob 0..1` (weight along the rod), `beat`, `phase 1..3`.

## Events
```
fire{x,z,aim} bite{string,end,x,z} cut{string,x,z} gone{string} catch{string,x,z,count} loose{string,x,z,power,count,dir}
twang{string,x,z,speed,parry} pluck{string,x,z,amp} chord{cell,notes,foes} dash{x,z,dir,arrow} step{x,z}
spit{foe,x,z,dir} snip{foe,string,x,z} bump{x,z,speed,heavy} hit{foe,x,z,dmg,dir} die{foe,kind,x,z,dir} hurt{x,z,hp}
open{foe,x,z} mend{x,z,hp} wave{n,name} tick{foe,side,phase} jam{foe,string} phase{foe,n} won{} lost{}
```

## How the pieces meet
The loop steps the rules at a fixed 60 a second and draws at whatever the screen does. Between ticks it hands the view a **blended** world, so 144 Hz is smooth and nothing is ever seen mid-step.

```
app    one frame:  hands -> step(W) x n -> sound.hear(W, DT) each tick -> F = blend(alpha) -> stage.pose(F, dt) -> stage.render() -> ui.update(F, dt)
```
`F` has exactly the shape of `W` above, with positions blended, plus `F.heard` (every event since the last picture). It and everything in it is **reused** next frame: objects in `F.foes`, `F.shots` and `F.strings` keep their identity for as long as the thing lives, but don't hold on to `F.heard` or any array. `dt` can be anything from 0 (paused) to 0.1 s; springs and timers must behave the same at 30, 60 and 240 frames a second. The film tool calls the same `pose` at exactly 1/60 and must get the same picture every time: view chance comes from the stage's seeded dice, never `Math.random`.

**Settings** (`src/app/settings.js`, Lead) is one plain object, saved in the browser, that anyone may read:
```
{ quality: 'auto'|'low'|'medium'|'high'|'ultra', sharpness: 0.5..1 (share of full resolution), shake: 0..1, flashes: 0..1,
  master, music, effects: 0..1, rumble: bool, hints: bool, stats: bool, level: 'gentle'|'true'|'fierce', keys: { up, down, left, right, dash, pause: [codes] } }
```
**What each piece offers the app**
```
stage  load(progress) -> Promise   warm() -> Promise: every program compiled, every texture uploaded, before the title shows
       configure(settings)  resize(w, h, dpr)  reset()  pose(F, dt)  render()  project(x, y, z) -> [0..1, 0..1]  stats() -> { fps, cpu, gpu, draws, triangles, scale, quality }
sound  hear(W, dt)  reset()  configure(settings)  pause(on)  ui(name): 'move'|'pick'|'back'|'start'
ui     update(F, dt)  configure(settings)  title(on)  show(screen): 'title'|'play'|'pause'|'options'|'results'  input(action): 'up'|'down'|'left'|'right'|'pick'|'back' -> true if it used it
       new Ui(root, { settings, act })   act: { start, resume, restart, quit, set(key, value) }   ui.project is set by the app
rules  createWorld({ seed, wave, level, encore })  step(W, input)  W.tally: { time, chords, parries, catches, loosed, hurts, best (most hit by one throw) }
```
Until a neighbour's half lands, write yours against this and check for the method before calling it.

## Budgets
Measured with `node tools/bench.mjs`, seed 185, 1280x720, `high`. *Was* is the slice as sent to the owner.

| | was | target |
|---|---|---|
| script a frame: rules, view, lettering (mean ms) | 0.12, 0.89, 0.31 | 0.05, 0.35, 0.04 |
| the worst frame in a hundred, all three (ms) | 9.7 | 2 |
| rubbish a frame | 210 KB | 8 KB |
| programs compiled during play | 30 | **0** |
| programs in all | 32 | 20 |
| draw calls, triangles in the busiest fight | 100, 136k | 60, 90k |
| software-rendered frame | 560-760 ms | `high` 450, `low` 150 |
| kit to download | 8.1 MB | 4 MB |
| texture memory | about 250 MB | 80 MB |

The picture must be **as good or better at `high`**. The owner loves it: no change of palette, framing, grade or character. A saving anyone could see is not a saving. `ref/` in the scratch folder has stills of the original; put yours beside them.

## Code
Someone will pay for this and someone else will maintain it.
- Modules of one idea each, about 80 to 300 lines. Names that say what a thing is. A comment says *why*, or gives the unit or the trick; it never retells the line. No dead code, no unused arguments, no magic number without a name when it is used twice or tuned by hand.
- Nothing in a per-frame path makes rubbish: no closures, spreads, `map`/`filter`/`find` chains, temporary vectors, template strings or `Math.hypot`. Pools, typed arrays, module-level scratch, plain loops. Elsewhere, write whatever reads best.
- Plain ES modules, no build step, no new dependencies. Formatted by Prettier with `.prettierrc.json`; no lint errors.

## Files and owners
Edit only your own; read anything. If you need a change in someone else's file, put it in your report, exactly.
| | |
|---|---|
| Lead | `src/app/*`, `src/main.js`, `src/sim/arena.js`, `index.html`, `tools/*`, `README.md`, this file |
| Rules | `src/sim/*` except arena.js |
| Render | `src/view/stage.js`, `film.js`, `plate.js`, `util.js`, and new `camera.js`, `lights.js`, `quality.js`, `warm.js`, `stats.js` |
| Matter | `src/view/fx.js`, `bodies.js`, `strings.js`, and new `src/view/fx/*`, `src/view/strings/*` |
| Cast | `src/view/cast.js` and new `src/view/cast/*` |
| Kit | `kit/*`, `blender/*`, and new `src/view/kit.js` (loading) |
| Shell | `src/ui/*`, `src/audio/*` |

## Working together on one machine
- Each of you has your **own copy** of the whole project (a git worktree) and works only there. Nobody else's half-finished work can break yours. **Never run git** except `git status` and `git diff` in your own copy. The lead merges by owner, so anything you change in a file you don't own is lost.
- Four CPU cores for seven of us, and no graphics card: WebGL here is software. **Anything heavy goes through the queue**: `/tmp/claude-0/s/560580639777/scratchpad/two/turn <command>` for every browser, Blender or ffmpeg run. It waits for one of two places. Keep each turn under about a minute; Blender with 2 threads. Rules, golden and lint checks don't need it.
- Scratch goes in `/tmp/claude-0/s/560580639777/scratchpad/two/<role>/`, not the project. Stop only processes you started.
- Prettier and ESLint: `/tmp/claude-0/s/560580639777/scratchpad/two/tidy <files>` formats and lints.
- No network beyond the npm registry, and nothing downloaded goes in the project.
