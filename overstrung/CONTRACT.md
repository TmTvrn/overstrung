# Overstrung: build contract

Working title. One vertical slice: three short waves and a boss, about two and a half minutes, that looks path traced and feels like a slingshot.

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
- **Marble**: a heavy glass cat's-eye. Rolls, ricochets, ignores nothing. Can be caught and thrown like a cannonball.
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
Foe extras. All: `enter` (seconds until it lands; untouchable till then). thimble: `mode 'walk'|'aim'|'spit'|'reel'`, `tilt 0..1`. marble: `spin` (radians rolled), `held`. scissors: `mode 'stalk'|'open'|'snip'|'stuck'|'reel'`, `gape 0..1`, `prey` (string id). metronome: `mode 'enter'|'sweep'|'jammed'|'open'|'dying'`, `arm` (angle of the rod on the floor, same convention), `armV`, `reach` (rod length), `bob 0..1` (weight along the rod), `beat`, `phase 1..3`.

## Events
```
fire{x,z,aim} bite{string,end,x,z} cut{string,x,z} gone{string} catch{string,x,z,count} loose{string,x,z,power,count,dir}
twang{string,x,z,speed,parry} pluck{string,x,z,amp} chord{cell,notes,foes} dash{x,z,dir,arrow} step{x,z}
spit{foe,x,z,dir} snip{foe,string,x,z} bump{x,z,speed,heavy} hit{foe,x,z,dmg,dir} die{foe,kind,x,z,dir} hurt{x,z,hp}
open{foe,x,z} mend{x,z,hp} wave{n,name} tick{foe,side,phase} jam{foe,string} phase{foe,n} won{} lost{}
```

## Files and owners. Edit only your own; read anything.
| | |
|---|---|
| Lead | `src/sim/arena.js`, `src/sim/core.js` (player, strings, shots, cells), `src/main.js`, `index.html`, `tools/`, this file |
| Set | `blender/set*.py`, `kit/set*` |
| Cast | `blender/cast*.py`, `kit/*.glb` except set |
| Stage | `src/view/*` |
| Combat | `src/sim/foes.js`, `src/sim/boss.js`, `src/sim/waves.js`, `src/sim/pilot.js` |
| Sound | `src/audio/*`, `src/ui/*` |

Plain ES modules, no build step, no TypeScript. `index.html` maps `three` to `vendor/three.module.js` and `three/addons/` to `vendor/addons/`. No network, no downloaded assets.

## Working together on one machine
- Everyone shares this working tree. **Never run git.** The lead commits.
- Four CPU cores for six of us. Blender: `/tmp/claude-0/s/560580639777/scratchpad/blender/bin/python -I file.py` with `scene.render.threads_mode='FIXED'; threads=2`; look at small, low-sample renders and save the big one for last. One browser at a time; close it.
- Scratch goes in `/tmp/claude-0/s/560580639777/scratchpad/crew/<your role>/`, not the repo.
- Stop only processes you started.
- The owner's Bomberman kitchen, at `/home/user/stevencasteel/bomberman/kitchen` with notes in `docs/KITCHEN.md`, solved most of this pipeline. It is his code: read it and reuse what helps (materials, baking, plate projection, film grade). Don't reuse its look or its characters.
