# The wires: what they are worked out from, and what to check

Every wire in the game is worked out as steel under tension, on the audio thread. [`src/audio/physical/README.md`](../../src/audio/physical/README.md) has the map of the code, and [blood.md](blood.md) is about the WebAssembly it is now done in, which keeps to everything below. This is what is behind it: the physics and where it cheats, what has been measured, and what only a pair of ears can say. [`midimancy/`](midimancy/README.md) has techniques from another synthesizer; the game uses none of that code.

It began as a study in three rounds, kept whole in the history (commit `d292805`). The second round can still be heard with `?strings=first` and in the [lab](../../tools/strings-lab/index.html). The third laid a recording of a real upright under the model; that was taken out, because the game plays no recordings.

## The model

- **Pitch.** The rules' note is the note at rest. Partial *n* is at `n f₁ √((1 + B n²)/(1 + B))`, with *B* the stiffness of a string of that length.
- **Letting go.** A string held at a share *u* of its length starts as a triangle, so partial *n* begins with `sin(nπu) / (n² u(1−u))`. A gentle release has a rounder corner. A blow adds speed instead, a hand takes away as much of each partial as there is of it under the hand, and what is caught adds weight where it lies.
- **Drawing.** A full draw is 0.165% of stretch on top of 0.4%, and tension goes with the square of the draw: about three semitones at most. The picture bends the wire by far more than steel could; the sound never hears of that.
- **The two sides of a grip** ring by themselves, and so do the two ends of a cut wire, held at one end and free at the other.
- **The hook** sticks until it slips, over a surface with fixed tight and worn patches, and below MIDI 45 over the turns of a copper winding. Nothing in it ticks by the clock.
- **Along the wire.** Stretch comes from the square of the slope, so it is worked out from pairs of partials, and drives two modes lengthwise.
- **The bridge** takes a little of every wire's motion and gives it to the others. Then the plate: 20 bending modes, or 8 on Low.

What is not measured from anything: the losses, the plate, the colour of the first partials and the balance between them all. They are set by ear and by comparison, and are the numbers to change: `REFINED` in `wire.js`, `COLOR` and `AFTER` in `modes.js`. An instrument is one more set of them, in `tones.js`.

## What was decided on the way

- **Live is the default**, the engine it replaced is the fallback and a choice in Options. It takes over at the first moment no wire is held or in flight.
- **One flag, `active`.** What a wire says for itself is played by the old engine with `silent:`, so both roll the same dice and neither is ever heard with the other.
- **What a trap, a parry and a throw pay is sung by the model too**, so that they are the same steel.
- **No dip in the music for the wire.** Measured at a throw, a parry and a cut: there is nothing in the way.
- **At release the two held sides are not carried over** into the whole wire. They are about 20 dB under what covers them.

## What has been measured

`npm run sound` checks pitch, loss, grip, plate, reset and silence, that both engines make the same choices, and that one of them always speaks, whatever fails. `node tests/page/wires.mjs` does it on a real audio thread. In the browser's console, from the lab's page:

```js
await (await import('./probe.js')).probe(); // the worklet against the same thing worked out directly: 120 of 120, no error
await (await import('./replay.js')).replay(); // a whole run's wires, twice, the same to the bit
```

`node tests/sound/string-voice.mjs --timing` prints what a block costs in JavaScript; Blood takes about a quarter of it ([blood.md](blood.md)). When it went in, on High, a run took 14 to 24% of a block in the middle and 31 to 53% at the 99th percentile, on a busy machine; Low took 7 and 20%. Against the old engine the whole mix was within 0.3 LU, and no peak was above −1.6 dBTP.

A whole mix rendered offline is not the same to the bit twice, with or without these wires: Chromium's effects differ by up to 0.9% of full scale. Compare measurements, not files.

## What only a person can say

- [ ] That it sounds like a wire, and whether Classic is ever preferred.
- [ ] Whether a parry is crowded, and whether a trap feels like the reward it is.
- [ ] Whether the rattle of a worn wire is a warning or a nuisance (`FRAY` in `wire.js`).
- [ ] That a long ring is welcome in a busy fight (`AFTER` in `modes.js`).
- [ ] That a hand holding still is quiet, and that nothing in a draw ticks.
- [ ] Safari, Firefox, a slow laptop, real speakers, an hour of play.
