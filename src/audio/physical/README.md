# The wires

Every wire in the game is a length of steel worked out from moment to moment: its partials and their losses, the hand that damps it, the two short spans either side of a grip, the winding under a sliding hook, the plate it all drives, the other wires that answer. No recordings. **This is what plays by default**, and `../index.js` starts it.

```
game state ─ port.js ─ what happened, once a tick ─> processor.js (audio thread) ─> frame.js ─> wire.js ─ modes.js, contact.js, axial.js
             controller.js: whether it speaks at all                              ├─ song.js ─ modes.js
                                                                                  └─ board.js
```

| To… | Open |
|---|---|
| decide which voice speaks, or set its level against the rest of the game | [controller.js](controller.js) |
| change what the wires are told | [port.js](port.js) |
| change how a wire behaves | [wire.js](wire.js), whose `REFINED` is the game's; `GRAND` is study II, kept as it was |
| change how a wire rings and dies away | [modes.js](modes.js) |
| change the notes that are nobody's wire: a trap's chord, a parry, a tuning pin | [../reactions/string-events.js](../reactions/string-events.js) for which, [song.js](song.js) for how they sound |
| see what was asked for and what became of it | [INTEGRATION.md](INTEGRATION.md) |
| see what has been checked, and what only a person can | [VERIFICATION.md](VERIFICATION.md) |

**Choosing by hand.** Options, Sound, *Wire*: Live or Classic. For a listening test, the address bar takes `?strings=live`, `classic` or `first`. What the address bar says is not saved.

**Whenever it can't speak, the engine it replaced does**: no worklet, a module that won't load, a processor that throws, a machine that can't keep up (it is tried once more at Low first), and the two seconds it spends rehearsing after the first key. It takes over only with nobody's hands on a wire.

## What the game's version adds to the study

- **The aftersound.** The hook pulls along the floor, and it is up and down that a wire drives the bridge. So part of the motion is heard at once and soon spent, and part hardly reaches the wood and rings on. Before, a low wire a second after release had lost everything but its fundamental (centroid 479 Hz falling to 132). A real F string on an upright stays where it began (335 to 328). Now it goes 502 to 238 and is 12 dB down where it was 20, and its partials wander against each other as a real string's do.
- **Width.** The aftersound's partials lean to either side. The sum of both ears is unchanged.
- **Hands.** Still drawing back as you let go leaves a crisper corner; sliding along drags the wire off the hook. How loud it is depends only on how far it was drawn. Taking hold damps in 50 ms, not 19: a ring stopped dead sounds like a fault.
- **Level.** Matched to the old engine event by event over three whole runs, not by the gesture. The send through the overtones is 0.18, down from 0.42: it was mostly a lift around 700 Hz on everything, brushes and all.
- **Songs.** A trap closing, a parry, a tuning pin, the boss caught in your wire, the string under a throw: all of these used to be recordings even with the wires live. Now they are strings on the same bridge. Which notes, when and how loud is still decided in `string-events.js`, once, for both engines. A trap also shakes the wires that make it, one after another.
- **Wear.** A wire that has been hit twice, and will go at the third, has a strand standing out of it. In a wide swing it rattles; when the swing is too small to reach, it stops. It starts when the picture shows it.
- **The flick.** A hard throw is a little brighter at the very start.
- **A rehearsal** ([rehearsal.js](rehearsal.js)), so that the first notes anyone hears aren't the slow ones, and a gentle way to leave when a game is over.

## Where it came from

A study, in three rounds, on the branch `sound/physical-strings`, where every file of it still is. The third laid a recording of a real upright piano under the model. [The listening studies and upright excerpt](../../../audio/README.md) are public under CC0. The upright was good to measure against, but the game stays light, and there won't be a recording to be had of everything we string. An instrument here is a set of numbers (`REFINED` in [wire.js](wire.js), the pitches, the plate in [board.js](board.js)), and the next one should be too.

- [lab/](lab/): the old engine and this one, one gesture at a time, level matched. `python3 -m http.server`, then `/src/audio/physical/lab/`. The game's `?strings=first` is the second round, kept to compare with.
- [HANDOFF.md](HANDOFF.md): the physics, and what was simplified. [midimancy/](midimancy/README.md): techniques from another synthesizer. The game uses none of that code.
