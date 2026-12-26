# Verification and sign-off

## In the game

Linux, Node 22, headless Chromium, 48 kHz. `npm test` runs all but the measurements.

| Check | Result |
|---|---|
| The old engine is untouched | Every call it makes to Web Audio, over four bot runs (133,000 calls), hashes the same as at `f6bfa88` |
| Both voices play the same game | Same sounds chosen, same last roll of the dice, seeds 7 and 5 (`tests/sound/wires.mjs`) |
| One of them always speaks | On paper: no worklet, a module that rejects, a processor error, too slow once and twice, five switches in a row, a gap in the ticks. In a browser: module missing, processor throwing mid-game, a fine processor too slow for the machine, no `AudioWorkletNode`, a context suspended with a wire in hand |
| Live audio thread | `node tests/page/game.mjs wires`: ready in about two seconds, drawing and releasing heard at its own output, old wires gone within 2.5 s of a restart, off and on again |
| Room for every wire | At most 6 sounding of 8, five runs. None stolen, none refused |
| Cost, High, a full run in Node | Median 14 to 24% of a block, 99th percentile 31 to 53% on a busy machine. Low: 7 and 20%. A song costs about 1%, a wire 2%. Not yet measured on a slow laptop |
| Songs | In tune within 1 Hz at 220, rolled, let go when told, none left over after a restart. Each of these tests was seen to fail with its feature broken |
| Worklet against direct render | 120 of 120 at 44.1 and 48 kHz: no error (`lab/probe.js`) |
| Taking the recording out | The wires sound the same to one part in ten million, over 21 gestures and three games at both qualities |
| Level, live against classic | Whole runs within 0.3 LU in the full mix; most events within 2 dB, softest throws 2 dB quieter; a trap, a parry and a tuning pin within 3 for the first third of a second, after which the live ones ring longer |
| The weight of a hard throw | Short wires had lost the bass string the old engine puts under them, 3 dB below 300 Hz. Back within 2 dB in every band |
| Wear | Two touches and the top of a wire's ring is up to 7 dB stronger while it swings wide, 15 or more when it is only brushed. One touch: no change |
| Peaks | -1.6 dBTP or lower, all six full mixes |
| At rest | A fully drawn wire held still is 16 to 20 dB under the same wire moving, 36 under its release, with no repeated tick |
| Seed 7 at 88 to 93 s, the crowded boss | Same loudness and as many attacks as the old engine |

A run rendered offline is not the same to the bit twice, with or without the new wires: Chromium's effects differ by up to 0.9% of full scale. Compare measurements, not hashes.

**Only a person can say**

- [ ] That it sounds like a wire. Nobody has listened to it yet; everything above is measured.
- [ ] Whether Classic is ever preferred.
- [ ] Whether a parry is crowded, and whether a trap still feels like the reward it was.
- [ ] Whether the rattle of a worn wire is a warning or a nuisance. `FRAY` in `wire.js` sets it.
- [ ] That a long ring is welcome in a busy fight. `AFTER` in `modes.js` sets it.
- [ ] Safari, Firefox, a slow laptop, real speakers, an hour of play.

---

*What follows is the record of the study before it was in the game. Whatever it says of the Knight sample, the sampler, the hybrid or Piano III is about files that are now only on the branch `sound/physical-strings`.*

Tests here describe the isolated branch, based on Overstrung `f6bfa88`. The unchanged game's passing tests are a regression baseline. They do not exercise live routing to the new engine.

## Repeat the checks

Use Node 22 and the project's usual Playwright/Chromium setup for `npm test`. No browser dependency is required for the two wire checks.

```sh
node tests/sound/string-physics.mjs
node tests/sound/string-voice.mjs --timing
npm test
```

Serve the root. In a current Chromium tab at `/src/audio/physical/lab/` open the console and run the following. Use localhost or HTTPS.

```js
await (await import('./probe.js')).probe()
await (await import('./replay.js')).replay()
```

The replay compares two separate offline worklets, which can take a while. It measures only the wire signal. The short probe separately compares the worklet with a direct render at identical event boundaries. If the frame loop splits inside a 128-frame block, split the direct reference there too. Coefficients update at each segment boundary.

## Results on this checkout

| Check | Observed |
| --- | --- |
| Existing game suites | Replay, rules, guard, balance, loop and browser page passed. Replay fingerprint `194970 b64681da0c4642d1821467e2`. |
| Physical model | `check.mjs` passed including modal frequency, decay, grip, board, sympathetic transfer, longitudinal excitation, release and reset. |
| Sampler and mix | `check-study.mjs` passed at 44.1, 48 and 96 kHz with test buffers. Includes equal-pitch ID isolation, moving grip after catch, zone boundary, take sequence, interruption, stealing, silence, fallback, mix bypass, width mono sum and room decay. |
| Original worklet | 120/120 at 48 kHz, zero maximum sample error. |
| Hybrid worklet | Chromium 156 on Linux, 11 events at each of 44.1, 48 and 96 kHz. Maximum sample error 0 in both channels. Includes an off-grid grab and reset. |
| Piano III lab | Loaded the local excerpt, tested A → B, stop and mode switch. Rendered both modes for all five gestures. All ten original mix clips agreed with the prior WAVs within one integer step in signed 16-bit PCM after level matching. Do not require cross-browser byte equality for the Web Audio mixer. |
| Hybrid replay | Seed 7, skill 0.85, wave 0. Two renders of 6,979 ticks and 5,592,800 stereo frames each at 48 kHz had identical left and right channel hashes across passes. Absolute sample peak 0.821713, RMS 0.032625. No clipping in this wire-only run. |
| Source preparation | Both retrieval from the pinned CC0 source and local-file preparation succeeded. Prepared file SHA-256 `dad890151c1d056329fd0f8200eb79b394cf34b2193e0561b37e67b231cd4625` on this FFmpeg build. Other FFmpeg versions may change WAV header bytes. |

The replay included 29 opens, 56 bites, 1,712 hold updates, 164 brushes, 36 catches, 24 releases, 29 impacts, 13 cuts and 13 retirements. These are wire commands, not a count of audible sample starts. At pitches outside the reference range the sampler stays silent.

## What the timings mean

At 48 kHz a 128-frame block allows about 2.67 ms. The local Node run exercised four wires with frequent attacks and a simple mono PCM fixture. It measured the full time spent sending and rendering each block. The first 300 blocks of each quality setting and the next 1,500 blocks were reported separately. These figures include host scheduling and JavaScript warm-up. They exclude the game mixer and UI.

| Setting | First 300 p99 / maximum | Later p99 / maximum |
| --- | --- | --- |
| High | 42.1% / 81.7% | 13.6% / 18.0% |
| Low | 203.2% / 274.9% | 14.3% / 74.3% |

Low exceeded a deadline during startup. In the separate II benchmark both modes also had outliers. The numbers do not establish that Low is slower than High. Run each quality in a fresh page and examine long runs on a target laptop. Check startup compilation, allocation, PCM cloning, callback time, audio underruns and audible interruptions during the busiest wave. If needed, prepare the processor while the original path is active, prime a muted block sequence, reset and switch at a clean boundary. Preserve instant fallback.

## What remains to accept

- [ ] Start from a cold page, enable the optional route after interaction, then play through a wave. Try no AudioWorklet, missing or malformed PCM, denied loading, processor error, tab sleep, resume, restart and toggling twice. A failure should leave one functioning route.
- [ ] Re-grab one of two same-pitch wires. Cut under load and repeat across the bridge. Check release plus cut in the same tick, a brush while held, an old-wire retirement, a parry volley and overlapping traps. Listen for clicks, keys firing on a grab, doubled notes and clipped or disappearing tails.
- [ ] Confirm the draw is quiet at rest. Preserve the separate enemy cue. Compare equal strength, equal position releases while moving versus after a pause. Match loudness before collecting a preference.
- [ ] For the full mix, listen first with effects alone, then with the existing game soundscape. Check the boss around 90.6 s of the earlier seed-7 run and the wave-2 pincushion hit around 10.9 s. Warning recognition, score callbacks, traps, menu and pause must survive.
- [ ] Check model-only, original hybrid and immediate hybrid on headphones, mono speakers and actual target hardware. Include a long session on Safari and a low-end machine. Check short and long wires across sample boundaries. Measure true peak on the final mix.
- [ ] Keep the baseline and new exports labeled by revision, seed, sample rate and processing switches. Ask which sounds most like a real object and which works best in play. These can differ.
