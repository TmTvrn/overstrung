# The wires in Blood

The wires are worked out in [Blood](https://github.com/anomalyco/blood), a small language that compiles to WebAssembly. What the JavaScript in [`src/audio/physical`](../../src/audio/physical/README.md) does is done there again, to the last sample, some four times as quick; and then a few things more, which there was no room for before. The JavaScript stays as it was: it is what plays if Blood can't, and what Blood is held against.

```
blood/strings/*.blood ── tools/blood/build.mjs ──> src/audio/blood/strings.wasm (73 KB, kept in the repository) + strings.json
port.js ── commands ──> processor.js (audio thread) ──> src/audio/blood/frame.js ── events.js, sixteen numbers each ──> strings.wasm
```

The game state, when things happen, the audio context and what to do when something fails are all still JavaScript's. Blood is given a block's worth of events, each with where in the block it belongs, and gives back two channels. All of its memory is asked for before the first sample.

## How to hear it, and how to go back

| Address bar | What speaks for the wires |
|---|---|
| nothing, or `?strings=live` | Blood. If it won't load or breaks: the JavaScript; if that does: the recordings |
| `?strings=js` | the JavaScript, without what Blood adds |
| `?strings=classic`, or Options, Sound, *Wire: Classic* | the engine both replaced |

**To make the JavaScript the default again**, take `blood: true` out of `WAYS` in [`controller.js`](../../src/audio/physical/controller.js). Nothing else has to change.

**To choose between them blind**, with no game and no browser:

```bash
node tools/strings-lab/listen.mjs /tmp/wires --wave 9
```

That is *Split the Keys*; 16 is *Curtain Call*. It writes six pairs of twelve seconds of real play, all as loud as each other, and `answers.txt`, which says which was which. Write down which of each pair you like better, and why, before you open it. `--ways bare,blood` is what has been added against what has not (`bare` is the JavaScript's sound, dry); `both.wav` is the same with the first before the second. [Dry and placed](../../audio/studies/Dry-and-placed.flac) is one of those, ready made.

## What Blood does that the JavaScript doesn't

All of it is off in a `bare` frame, which is how the two are compared.

- **Long and short.** The sim has always known how long a wire is; the sound only had its note. Now a long one is duller, climbs further as it is drawn, and the hook groans along it. A short one is brighter, gives less, and hisses. Drawn alike, 8 and 26 units long, their middles lie at 883 and 614 Hz before anything is let go (`wire_start` in `wire.blood`, `modes_string` in `modes.blood`).
- **Quick and slow.** What hits a wire fast is over before the wire has given, so it is as if it were sharper. Loudness stops at sixteen units a second; this goes on to thirty-six.
- **The hand and the hook apart.** A hand settles on the wire over a tenth of a second. The scrape starts at once, and has its own note by how long the wire is.
- **Seventeen places.** Each stop has its own plate, width and nearest walls ([`places.js`](../../src/audio/blood/places.js)): a soundboard broad and ringing, the hammers close and soon over, the stage with a hall in front of it. The walls are worked out with the wires, before the desk makes way for warnings, so a warning still gets its gap.
- **An answer.** When a trap takes somebody, the chord's two lowest notes swell up out of the wood with nobody striking them (`rise` in `song.blood`).
- **Crowds.** Twelve wires may sound and not eight. With more than five tails ringing the oldest is hurried out; partials too quiet to hear are left off; a wire whose place is taken fades in a few milliseconds and is not cut; one that is somehow being fed is held down before it is heard.

And beside it, for both engines: the shield, the paddle, the throw with and without a load, the arrow, the three ways to shut a trap and a dozen more were each moved away from what they could be mistaken for (`src/audio/reactions`), and the nights after the piano have rooms of their own (`src/audio/synthesis/rooms.js`).

## What blood-sound was used for

[blood-sound](https://github.com/anomalyco/blood-sound/tree/v0.1.0) 0.1.0 is a library of instruments and rooms in the same language. None of it is in the game, and nothing it made is either, so there is no notice of its to carry.

- **Its live piano** is 1.9 MB (1.2 MB compressed) and takes 28 to 67% of a block for eight notes here, beside the wires. It plays piano notes, and the game has strings for that. Not shipped.
- **Its latches** were the model for the sound under a shut trap: `latch` in `object-sounds.js` was shaped to one of them, band by band.
- **Its rooms** were worked out for the beach, the tea house, the van and the cabin. `rooms.js` does the same sums in 90 lines, and comes within a few decibels of them in each slice of time. Its measured rooms (CC BY) suit none of the five places.
- **Its plucked and bowed instruments** were put beside our five, note by note. The nearest is 10 dB off and there is no ukulele, shamisen or fiddle among them, so they stay references.
- **The piano's action** it models follows recorded key releases whose source its notices don't name. Left out for that.

If any of its tables, rooms or engine should ever travel with the game, its `LICENSE` and `THIRD-PARTY-NOTICES.md` go with them, and outside the CC0 dedication of [`audio/`](../../audio/README.md).

## Building it

Players never do this, and neither does anybody who doesn't touch `blood/`. It wants Node and `wasm-ld` from LLVM 18 or 19.

```bash
node tools/blood/build.mjs --fetch
```

```bash
node tools/blood/build.mjs --check
```

The first fetches the compiler named in [`toolchain.json`](../../tools/blood/toolchain.json), if its checksum is the one written there, and builds. The second builds again elsewhere and says whether it comes out the same, byte for byte. `tests/sound/blood.mjs` fails if the sources have been changed and not built.

**A newer Blood.** It isn't 1.0 and may change under you. Put the new version, commit and checksums in `toolchain.json`, build, and run `npm run sound`: bare, it must still be the JavaScript to within −140 dB on all five instruments. 0.0.30 was out when this was written and only mends things.

**A change to what is told.** `VERSION` in `abi.blood` and in `frame.js` go up together. If they differ the JavaScript plays.

Units are said once, in [`events.js`](../../src/audio/blood/events.js): samples into the block, seconds, hertz, semitones, units of the floor, and shares from 0 to 1.

## What it costs

One 128-sample block at 48 kHz has 2.67 ms. `node tools/strings-lab/trace/compare.mjs js blood --cost --trace busy`, on a shared four-core cloud machine with no Mac about, each block at its quickest of five:

| Passage | | In the middle | 99th in 100 | Worst |
|---|---|---|---|---|
| ten seconds of every gesture | JavaScript | 4% | 16% | 27% |
| | Blood | 1% | 4% | 5% |
| the busiest ten seconds found in twenty runs (the fiddle's last stop) | JavaScript | 30% | 59% | 67% |
| | Blood | 7% | 12% | 14% |
| everything there can be, at once | JavaScript | 31% | 57% | 61% |
| | Blood | 9% | 11% | 14% |

That is arithmetic outside a browser, not a callback on time. In Chromium, rendered offline, a minute of the first wave takes 1.5 s and not 5.0, and a minute of *Curtain Call* 1.6 and not 7.7. Live, in the same Chromium with the picture drawn by the processor too, a bot played *Split the Keys* and *Curtain Call* (`?practice`) for 40 s each on Low and 20 on High: 0 blocks late by the browser's own count, and it never asked for less. Over a whole night from there the mix is within 0.1 dB of the JavaScript's, and its highest peak the same.

It takes 800 KB of memory and 73 KB to download.

## What was checked

- `tests/sound/blood.mjs`: built from these sources; bare, the JavaScript on all five instruments and at 44.1 kHz; long and short, quick and slow; no place louder than nowhere by more than 1.3 dB and no click on the way between them; thirty wires one after another, a place taken, and more in one block than there is room for.
- `tests/sound/trace.mjs`: a short run of play that never changes ([`tools/strings-lab/trace`](../../tools/strings-lab/trace)): creep, hold, slide, catches, throw, retake, bat, chord, scissors, and the busiest ten seconds. `compare.mjs js --references` holds it against the earlier studies.
- `tests/page/wires.mjs`, in a real Chromium: Blood takes over; it breaks with a wire in your hands and the recordings speak at once, then the JavaScript; the sound is suspended with a wire held and wakes with none stuck; ten restarts, and one voice left.

## What is still to be done by somebody with ears, or a Mac

Nobody has listened to any of this. It was made by measuring.

- [ ] The blind test above, on headphones and on a laptop's own speakers.
- [ ] Whether a long wire's groan and a short one's hiss are welcome for a whole evening.
- [ ] Whether the answer after a trap is heard at all, and whether it should be.
- [ ] Whether the seventeen places are different enough to notice, or one of them rings like a pipe: `walls` in `places.js`.
- [ ] A MacBook Air M2 in Chromium, a busy hour: does it ever go over to Low? `game.session.sound.wires.route` says what it is at.
- [ ] Safari and Firefox.

The Metronome was given no pulse in the wires. Its tick is already the loudest short thing there is, and the gap the desk makes for it already moves the wires by 19 dB. Listen first.
