# Overstrung · Physical wire handoff · II

> This is the earlier study II record. For the current III sampler, additional imports and integration sequence, start with [the branch guide](README.md) and [implementation plan](INTEGRATION.md).

Based on `TmTvrn/overstrung` at `f6bfa88` on `claude/zealous-hopper-phnlsm`. The local branch is `sound/physical-strings`. All additions live in `src/audio/physical/`. The game does not import them. The original engine, score, simulation, trap reward, warnings and film tool are unchanged. No runtime dependency or audio file was added.

## Listen first

If you have the earlier standalone **Overstrung-Wire-Studies-II.html**, open it locally. Otherwise serve the repository root and visit `/src/audio/physical/lab/index.html`. Select a gesture, then use **A** for the existing effect, **B** for the model, or **A → B** for both. The space bar stops playback. Pick A, B or Tie for any trials and download the choices with **Save picks** before closing. Choices stay in memory until then.

Start with **Creep and hold**. It isolates the problem the owner heard in revision I. There is no release to mask the grip. Compare **Slow draw** for the whole throw, **Copper slide** for lateral motion across the winding, and **Quick pull** for plain steel. **Second wire** has a receiver solo. All the solo buttons play boosted diagnostic signals without the mixer. Vote on the level-matched pair.

I prefer B for the slow pull, changing strike position and taking hold. The grip has a coarse edge that softens when the hand stops moving. The original still gives a stronger low swoop on a short release. I would keep the current game's full trap reward and its sharp parry accent. I would remove the old repeating draw creak wherever B is enabled. The key ticking as it runs is a separate enemy cue and has not changed.

With the score off, the loose key in the seed 7 boss excerpt sounded like a brief skitter, tolerable in that burst. The densest five seconds around 90.6 s in the full effects run had crowded, overlapping high attacks. The low ring stayed audible. The pincushion sounds soft and hollow, but the hit at about 10.9 s in the wave 2 run was easy to miss under the throw. Recheck those judgments with the score and the rest of the game after integration.

## What to take into the game

The original study II runtime had eight modules. The combined worklet also imports `study.js` and `midimancy/sampler.js`. The lab and tests can stay out of a shipping build.

| Module | Role |
| --- | --- |
| `modes.js` | Damped rotations, contact forces, modal loss and pickup |
| `wire.js` | One standing span, its two shorter spans, loads, recoil, winding and friction |
| `contact.js` | Sliding contact, winding, grip noise and wood stress |
| `axial.js` | Longitudinal modes driven by changes in transverse slope and by impact |
| `board.js` | Stereo response of the shared spruce plate |
| `frame.js` | Shared bridge, pan and eight bounded slots including retiring tails |
| `processor.js` | Stereo worklet with a live message port and an offline schedule |
| `port.js` | Optional connection and read-only conversion from game state to commands |

Review the owner’s picks before changing routing. Start with a switch that defaults to the original engine. The following is an integration sketch inside the audio layer.

```js
import { commands, connectStrings } from './physical/port.js';

const batch = [];
const node = await connectStrings(audio.ctx, audio.mixer.lanes.wire.in, {
  quality: settings.quality,
  seed: 4242,
  onFailure: restoreOriginalEffects,
});
if (node) node.connect(audio.mixer.level(0.42, audio.mixer.grit));

// Once per simulation tick after the context is running
if (node && commands(W, batch).length) node.port.postMessage(batch);

// On restart or rewind
node?.port.postMessage([{ type: 'reset' }]);
```

- Implement the restore callback in the host. Keep existing voices until the connection succeeds. A missing worklet, insecure page or module error returns `null`. Gate sends as well as voice suppression after any failure. Recreate the node if quality changes. Disconnect it on disposal. The lab renders with the same Frame directly and works without a worklet.
- The batch includes all wire actions. Filter to the chosen effects during staged adoption. Keep the release thump, air, lead, glass, pin, mixer dips, score callbacks, full trap chord, parry reward, and warning clearing. Preserve seeded dice draws for suppressed voices. Only replace the corresponding wire excitation, strain loop or stock cut. When using the new draw, bypass the entire original `SustainedSounds.drawing()` method. It also triggers the recurring `creak` events. Simply muting the strain loop leaves the ticks. Stop the old loop and reset its draw state on a live switch. Preserve the boss and menu uses of mechanical sounds. Avoid doubling the ring. See `lab/render.js` for the comparison routing. Its clock proxy and temporary voice overrides belong only in the lab.
- The lab sends all physical wire sound to the wire input with a 0.42 grit send. The existing wire lane already goes through the room, warning filters and final limiter. Never route directly to the speakers in game. Test pan, pause, re-grabs, repeated parries and the simultaneous cut-and-release case in context. Decide whether to duck long sympathetic tails further when the action gets dense.
- For offline films, capture a sorted array of `{ frame, commands: commands(W, []) }` entries, skipping empty batches. Use the same frame rounding as the film tool, in samples. Pass it as `options.timeline` when connecting, before rendering starts. Do not send the same events through the port too. Real-time messages during offline suspension worked in Chromium but failed the timing comparison in Linux WebKit. Firefox lacked offline suspension. Preloading worked on all three. The existing film renderer has not been changed.

## Tuning notes

The incoming game note fixes the resting fundamental. The model uses its existing stiffness curve. For mode n the frequency is `n f₁ sqrt((1 + B n²)/(1 + B))`. A triangular displacement at fraction u has amplitude proportional to `sin(n π u)/(n² u(1−u))`. A finite contact patch rounds the corner more for a light release. The stored displacement coordinate includes angular frequency. A lead hit adds velocity. A hand adds loss proportional to `sin²(n π u)`. A caught mass adds effective inertia at its position. The most recent catch uses the accumulated count. It approximates a distributed load with one contact.

Full draw represents 0.165% extra extension on top of 0.4% prestrain. Extension varies as draw squared, giving a maximum tension ratio of 1.4125 and an initial pitch rise of about three semitones. After release the excess depends on remaining modal energy and a 140 ms relaxation time. This is an effective elastic model. The 36% visual bend is never applied to steel literally. Power also changes the corner width and displacement. Held friction excites the two spans separately. A cut gives two fixed-free banks of odd modes with separate tension loss times.

The grip stores tangential displacement until its seeded slip threshold is reached. Each sample uses the local velocity of both held spans to estimate relative slip. Motion drives their velocity modes, a small metal contact resonance and a stress input into the wood. A fixed roughness map follows hand position. At notes below 45 a second texture follows the turns of a copper winding. Pressure, rolling distance and surface wear use effective parameters, so a higher draw produces stronger grain without a timed sequence of creaks.

The longitudinal model projects changes in squared transverse slope onto the first two axial modes, one on Low, discarding modes near Nyquist. A direct contact impulse adds to this response. The dominant axial frequency is approximately the fundamental divided by the square root of prestrain, scaled by 0.89 on wound strings. For a cut, the longer recoiling tip can excite the plate on a sufficiently fast return crossing.

The stereo board has 20 bending modes on High and eight on Low. Its effective stiffness differs along and across the grain. The default output blends 38% board with the direct pickup before the original room. The board and axial paths are feed-forward approximations. They have not been calibrated against a specific recorded grand. Change `GRAND.body`, `friction` and `longitudinal` separately when tuning the model.

The bridge subtracts a shared velocity projection each sample. This passive coupling transfers energy into nearby modes, including an otherwise untouched neighbor. The piano profile is in `wire.js`. High quality uses up to 54 main partials plus two detuned sets of 12, Low uses 22 plus 11. Additional short banks run during grips and cuts. Compare against the old sound before adjusting the response of the whole piano.

## Evidence

Run `node src/audio/physical/check.mjs` with Node 22, then `npm test`. For the offline worklet probe on localhost, open the lab and run `await (await import('./probe.js')).probe()` in the browser console. Expected output includes `exact: 120` and `error: 0`.

The isolated primary strand gave the following measured values at 48 kHz. T60 is inferred from the slope of positive peaks. The coupled sound has multiple decay rates.

| Wire length | Fundamental Hz | Mode 2 Hz | Mode 5 Hz | Fundamental T60 s | Mode 5 T60 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| 24 | 73.416 | 146.879 | 368.013 | 8.636 | 6.457 |
| 12 | 146.832 | 293.761 | 736.082 | 5.513 | 3.881 |
| 6 | 293.665 | 587.802 | 1477.747 | 3.439 | 2.059 |

- The checks compare sampled frequency and loss with theory within 0.002 Hz and 0.01 s. The first ten displacement ratios at 50%, 25% and 6.3% agree with the rounded triangle within 1e−10. Center contact suppresses even modes. Quarter contact suppresses every fourth. The receiver alone measured RMS 0.002599 for a matching harmonic, 0.000372 for a different length and zero with coupling off.
- The 21 gestures use the same mixer and room on both sides, with no score. BS.1770 gain matching is per pair. Different gestures retain different peak allowances. FFmpeg’s EBU R128 meter gave the same integrated loudness to 0.1 LU on every exported pair. The maximum true peak was −2.8 dBTP. The gain is for listening comparisons only. Do not apply per-effect loudness normalization in play.
- Between 0.25 and 2.50 s of the matched **Slow draw**, the biggest rise between adjacent 10 ms stereo RMS windows was 16.0 dB for revision I and 5.5 dB for II. This checks for the sudden level jumps in the original complaint. It is one gesture, not a listening score.
- Contact release, plate decay, axial excitation without a direct strike, and silence at rest are checked at 44.1, 48 and 96 kHz. The listening bench uses 48 kHz.
- The 120-contact offline timeline matched the direct model sample for sample in Playwright Chromium 161, Firefox 162 and Linux WebKit 27.2 at 48 kHz. Safari hardware remains untested.
- The isolated wire run used seed 7, skill 0.85, 6,979 ticks including the tail, and a 48 kHz stereo worklet. Both passes matched byte for byte with a peak amplitude of 0.7602. At most five slots were active and no tail was stolen. This verifies the wire stream alone. The game mix with the new path enabled still needs a playtest.
- On this Linux cloud machine an eight-second, four-wire offline Chromium stress render took 12.0% of real time on High and 6.7% on Low. A short live headless Chromium check reported zero underruns over about three seconds. These are throughput and smoke checks. They cannot establish worst-case performance on a slow laptop. The Node test prints per-block timing for comparison on the target device. With four busy wires the last run used 23.0% and 17.4% of a block at the 99th percentile on High and Low respectively. Individual blocks reached 101.8% and 250.3%. These wall times include host scheduling stalls. Both exceeded one block on occasion. Profile sustained load on target hardware before shipping.
- The project's replay, rules, balance, loop and page tests passed. The 194,970-tick replay fingerprint remained `b64681da0c4642d1821467e2`.
