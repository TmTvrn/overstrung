# Sound effects from ElevenLabs

The brief for the agents making them. The **strings stay computed** (`src/audio/physical`), and so does the music. ElevenLabs is for the things that knock, crack, rattle and roll against them, where a recording's untidiness is hard to work out in numbers.

Read `AGENTS.md` and `kits/agent-kit/START.md` first. This file is the queue: one row, one owner.

## Who does what

| Role | How many | Does | Owns |
|---|---|---|---|
| Director | 1, the cloud ChatGPT, on [issue 1](https://github.com/TmTvrn/overstrung/issues/1) | Assigns rows, settles close calls, reports to the owner | This file |
| Generator | 1, the local ChatGPT, in the owner's Chrome | Runs the prompts, downloads, names and logs the takes | The browser tab. Nobody else touches it |
| Listener | 1 or 2, Astra, chosen by the director; not the generator if there is a choice | Hears every take blind, against the game's present sound, and picks | The verdicts |
| Engineer | 1, chosen by the director. Claude wrote the sound engine and answers questions about it | Trims, levels, packs, puts them in, runs `npm test` | `src/audio/`, the packed files |

Start with these four or five. The browser is the bottleneck, so more agents would only wait for it.

**Prove you can hear before you judge.** A listener is first given three unlabelled files by another agent or the owner (say a glass knock, a wood knock and a silence) and says which is which. If that fails, or only a spectrogram or the file's name was read, the verdicts don't count.

## Rules

1. **A paid plan.** ElevenLabs' free plan is for non-commercial use only. The owner has confirmed a paid plan (25 December 2026); check that the tab is signed in to that account. The generator never accepts terms, upgrades or buys credits, and stops at any sign-in, quota or billing screen.
2. **Public project audio.** Publish Overstrung's own effects and redistributable CC0 recordings under [audio/](../audio/README.md). The owner authorized public GitHub distribution. [ElevenCreative terms, Exhibit 4 §2](https://elevenlabs.io/creative-terms) allow sound effects combined with other material in a game or video and restrict isolated outputs and sample collections. Share a mixed gameplay clip for those takes. Keep standalone ElevenLabs files and packs containing them out of the CC0 library.
3. **Work at a person's pace.** One generation at a time, one tab. The use policy limits automated access to the site. The official API is the clean way if this grows past one batch.
4. **Two rounds a row at most**, then the director decides. A sound that doesn't clearly beat the present one is dropped: the present one stays.
5. **Small.** All of it together under 1 MB, mono, packed.

## Settings

WAV, 48 kHz. Looping off (looped effects only come as MP3). Set the length by hand to the row's length, at least 0.5 s. Prompt influence high. Explicit lengths cost 40 credits a second. Check the cost shown before the first take and log it.

End every prompt with: *close microphone, dry, single isolated sound, no music, no voice, no reverb*. The game adds the piano's own room.

Name takes `name-round-take.wav` (`crack-1-3.wav`). Log for each row: prompt, settings, credits, date, takes kept.

## The queue

`Name` is the sound's name in `src/audio/synthesis/`. Many are played at other speeds and layered, so each must be **one clean event**, starting at once. Takes: how many different ones the game needs.

| Priority | Name | Takes | Seconds | Prompt |
|---|---|---|---|---|
| 1 | `crack` | 2 | 1 | Dry old walnut wood panel splitting along the grain, sharp crack then small splinters |
| 1 | `gears` | 2 | 2 | Clockwork mainspring suddenly unwinding, small brass gears whirring down and stopping |
| 1 | `slab` | 1 | 1 | Small loose wooden panel falling flat onto a wooden floor, one slap and a tiny bounce |
| 1 | `clunk` | 1 | 1 | Heavy cast iron mechanism jamming to a halt, one deep metal clunk |
| 1 | `snip` | 3 | 0.7 | Large steel tailor's scissors snapping shut once, crisp |
| 1 | `blades` | 2 | 0.5 | Large steel scissors sliding slowly open, metal edge along metal edge |
| 2 | `glass` | 4 | 0.5 | Solid glass marble knocking once on hard wood |
| 2 | `thimble` | 3 | 0.6 | Small silver thimble dropped once on wood, light bright metal tap |
| 2 | `pin` | 4 | 0.5 | Single steel dressmaker's pin dropped on wood, tiny tick |
| 2 | `shear` | 2 | 0.9 | Steel scissor blade struck once, short ringing metal |
| 2 | `lead` | 4 | 0.5 | Small lead ball hitting a wooden board once, dull knock |
| 2 | `spit` | 2 | 0.5 | Small lead pellet popped out of a hollow metal thimble, short punchy pop |
| 3 | `biteWood` | 3 | 0.5 | Small metal hook biting hard into spruce wood, one sharp thunk |
| 3 | `biteIron` | 2 | 0.7 | Small steel hook clamping onto a cast iron frame, one hard clink |
| 3 | `step` | 4 | 0.5 | Tiny brass robot foot stepping once on wood, very light tap |
| 3 | `air` | 2 | 0.5 | Quick soft whoosh of a small object passing close |
| 3 | `card` | 2 | 0.5 | Stiff paper card swung into place and stopping |
| 3 | `stamp` | 1 | 0.5 | Rubber stamp pressed firmly once on paper on a wooden desk |

Not to be made: anything of wire or string, the music, and `tick` and `tock`, which keep the boss's time and are read by ear. Their timing is exact and they work.

**Stop after priority 1.** The owner hears those six in the game before anyone makes the rest.

## How a take is judged

Compare at matched loudness, first alone, then in the boss fight with everything else going.

- It is plainly that object, at that size: everything here is small enough to be lost in a piano.
- It speaks within 10 ms and leaves no hiss, hum or room behind it.
- It belongs with the strings and does not cover them, or a warning.
- It can be heard fifty times without being noticed as the same one.

Verdict per row: the take, or *keep the present one*, with a sentence why.

## Putting them in

Same names, same events, same levels and the same dice, so only the source of the buffer changes (`samples.js`). The computed sound stays as the fallback for any file that is missing or not yet loaded. Match each to the loudness of what it replaces. `npm test` passes; `tests/sound/wires.mjs` still finds both engines making the same choices. Then the README no longer says that every sound is worked out, and says where these came from.
