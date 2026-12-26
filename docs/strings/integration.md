# From listening study to playable wires

> **Done.** This is the plan as it was written; the code is the authority now. Where the two differ:
>
> | Planned | As built | Why |
> |---|---|---|
> | Opt-in, old engine by default | Live by default, old engine as fallback and as a choice in Options | The owner asked for it in the game with the original as a fallback |
> | A late node waits for the next round | It takes over at the first moment no wire is held or in flight | The first click is usually Play itself, so waiting would give every player's first game to the fallback. A standing wire has no motion to hand over: it is only told of |
> | `contactNote` helper | `silent:` on the voice | One mechanism covers notes, creak and spang, and rolls the same dice by construction |
> | Cache notes for wires already removed | A test that it never happens | Over a hundred thousand ticks of play and of nonsense, not once. Nor anything after a cut |
> | Time out a missing acknowledgement | Nothing to time out | It isn't heard until it says it is ready, so silence from it means the old engine |
> | Reset on restart | The old game's wires are let go under a hand, beside the new ones | A reset cut whatever was ringing |
> | Project the held spans onto the full wire at release | Not done | Optional, and there is little to hand over: the held spans are about 20 dB under the release that covers them |
> | The upright under the model: section 5, the hybrid rows and `study.js` | Taken out, with the sampler and all that prepared it | The owner wants no recordings in the game |
> | Rewards stay recordings | Sung by the model too ([song.js](song.js)) | So that a trap, a parry and a throw are the same steel |
> | A dip carved in the music for the wire (`Focus`) | Not used | Measured: at the moment of a throw, a parry or a cut the music adds 0 dB above 1 kHz and about 1 dB below. There is nothing in the way |

**Assignment for Claude.** Preserve the identity of the same piece of metal through draw, impact, catch, release and cut. Make the first few milliseconds feel physical. Leave enough space for warnings and rewards. The owner disliked the separate ticking during draws and described the later sound as MIDI-like. The upright is a useful reference. Its hammer attack can also make the wire sound like a keyboard if mixed too loudly.

All paths are relative to `src/audio/` unless stated. This document describes the next implementation. The [entry page](README.md) lists what already runs. The gameplay integration sketches below have not been installed.

## 1. Establish the switch and lifecycle

Keep one owner of the audio graph. In `index.js` initialize a wire controller after the mixer exists and before the first `reset()`. A new `physical/controller.js` is a good location. Give it `start(options)`, `tick(W)`, `reset()`, `dispose()` and a read-only `active`. Keep the existing constructor synchronous. Default to the existing engine. During development make the override explicit and local to a run. Suggested choices:

| Choice | Options to connectStrings | Audible result |
| --- | --- | --- |
| Original | No node | Current shipping path |
| II | `{ quality, seed }` | Earlier physical draw and large pitch slide |
| III model | `{ quality, seed, study: true }` | Refined wire with no recording |
| III hybrid | `{ quality, seed, study: true, zones }` | Same refined model plus interruptible samples in range |

Start at the existing audio unlock in `src/main.js` or an audio-owned startup helper. Do not block the user gesture on decoding. For the first integration, choose the path before a round starts and switch only at a clean boundary. If the node is late, let the original path own that round. A mid-round switch would also need to recreate open wires, masses and held spans without replaying attacks. There is no snapshot of a running oscillator bank today.

The core routing contract is already available:

```js
import { commands, connectStrings } from './physical/port.js';
import { prepareZones } from './physical/study.js';

// In the host, before the first tick of a study. Each take is { root, buffer }.
// The controller owns one dry bus and one parallel send for this graph.
const bus = audio.mixer.level(1, audio.mixer.lanes.wire.in);
const send = audio.mixer.level(0.42, audio.mixer.grit);
bus.connect(send);
const zones = takes.length ? prepareZones(takes) : [];
const node = await connectStrings(audio.ctx, bus, {
  study: true, zones, quality, seed: 4242, onFailure: restoreOriginal,
});
```

- Give each async request a generation number. A later replacement or disposal invalidates it. After the await, disconnect stale results and both temporary gain nodes. Ignore late errors from superseded nodes. Never install two audible processors. A `null` result leaves the old path selected.
- Set `active` only once all routing succeeds. For a robust live deployment, add a readiness message from the processor after initialization and handle a missing acknowledgement. Never wait for a running clock before starting an offline render. If preparing the optional recording fails, prefer model-only III or the original according to the selected mode. A failed processor must restore the original.
- Guard both routing and legacy suppression with the same state. On processor failure, clear the gate first, disconnect the node, close the port, disconnect the two gains and clear draw state. Let the next tick restore the old audio. Avoid two independent flags that leave neither renderer audible.
- The parallel grit send already returns to `lanes.wire.in` through the desk. Keep the dry path and send in parallel. Do not add a second speaker connection. Study III applies 0.52 inside `StudyFrame.render`. Applying it again in the host makes the comparison misleading.
- Reset once on rewind, restart and disposal. For a live reset send `[{ type: 'reset' }]`. This clears the plate, physical slots, samples, random selection and pending fades. On pause retain existing lid behavior and let tails decay. Keep UI and danger cues outside the wire switch. Check a pause while dragging so friction settles instead of staying at the last hand velocity.

## 2. Send state at the simulation cadence

`src/game/session.js` already calls `AudioEngine.hear(W, dt)`. Insert the bridge after the running-context guard, rewind handling and pitch map update. Preserve the original calls into event handlers, sustained sounds and score. Neither the renderer nor the sampler should write to `W`. Do not use animation frames as an audio clock.

```js
// Controller fields initialized once: batch = [], lastTick = -1.
if (this.active && this.live && W.tick !== this.lastTick) {
  const batch = commands(W, this.batch);
  if (batch.length) this.node.port.postMessage(batch);
  this.lastTick = W.tick;
}
```

The guard belongs to the wire controller. The host updates its own `tick` early in `hear`. Reset the controller's `lastTick` when rewinding. The port clones the posted data. Reuse the outer array only after posting. For saved timelines call `commands(W, [])` for each tick. Treat input order inside each batch as significant.

| Command | Where the values come from | Expected behavior |
| --- | --- | --- |
| `open` | Opening wire, `s.id`, `s.note`, end positions | Reserve one wire, with no artificial attack. Repeated open is harmless. |
| `hold` | Each held tick, `s.at`, `s.pull` | Start contact once, then move. Fade the recording on entry. Later hold ticks must allow a subsequent catch to ring. |
| `bite` | End a or b | Contact near the corresponding boundary. Hardware still comes from the current edge test. |
| `twang`, `pluck` | Collision position and speed or amplitude | Excite existing motion. A brush leaves the previous ring. Separate physical energy from rate-limited decorative layers. |
| `catch` | Project onto the correct leg of the bent wire, carry count and heavy | Load the local span and damp the matching recorded layer. A later catch must not choke a neighbor of equal pitch. |
| `loose` | Use stored `s.at` and `power` | Release the full span. Remaining short-span vibrations decay. Maintain the assigned pitch. |
| `cut`, `gone` | Cut position or retirement | Recoil two free ends only on a cut. Retire the sample and keep enough time for the body to decay. |

`port.js` groups events by wire and preserves their order within each wire. It projects onto a straight span or the nearer leg of a bent span, and maps the result into one full-length coordinate. Check events for an ID that has already been removed from `W.strings`. If observed, cache the final note and geometry long enough to deliver terminal commands, then release them. Reject a late attack on a broken ID. Check simultaneous release/cut in both orders. Track dropped opens as well as `frame.stolen` during stress runs. The pool can refuse a new open if every slot is standing.

## 3. Replace only the corresponding sounds

Keep the original event dispatch in `reactions/string-events.js`. Add a small helper for the specific `a.note('wire', ...)` calls that the physical sound replaces. A blanket override like the isolated lab uses would silence rewards.

```js
function contactNote(a, pitch, options) {
  if (!a.physical?.active) return a.note('wire', pitch, options);
  // Voices.note consumes seeded variation before bank lookup.
  a.dice();
  if (options.lp) a.dice();
  return null;
}
```

Check `voices.js` when porting to a later revision. Keep option construction and any calls to `vary()` at the original call sites. The old voice handles can be absent. Preserve the original brush, hush, cooldown, and forget bookkeeping. Keep deterministic random consumption separate from the sampler's seeded choices.

| Event | Replace or gate when active | Preserve |
| --- | --- | --- |
| fire, bite | Only the taut pitched note on bite | Reel, edge-specific iron or wood, cooldown |
| catch | Deep wire note on the heavy path | Glass, thump, light thup and catch bookkeeping |
| loose | Both pitched calls inside `speak` | Air, thump, carried lead, dip and score callbacks |
| ordinary twang | Pitched bounce | Rate limit, pin transient, dip |
| parry | Audition the physical collision under the existing reward. If crowded, lower just the collision or skip its sample | Three timed reward accents, iron, dip, echo and cooldown |
| pluck | Pitched brush | Hand damping, brush bookkeeping and shot cooldown |
| cut | `spang` only, while still advancing its seeded rate variation | Hush, stop reel, cooldown and dip |
| gone | Retire physical motion and its matching sample | Old wire coda, whip, forget, cleanup |
| chord, mend, menu, warnings | No substitutions | All existing handling |

The adapter sees raw contacts before `apart`. In a dense volley keep physical impacts responsive but limit repeated sample attacks by ID and event time if needed. Do not call `apart` twice. A parry and a grip pluck currently reach the generic sampler. Add a routing bit to skip only that recorded accent if it doubles the reward or produces a key knock on contact. Use the same routing bit in the timeline.

**Draw ticks**. `SustainedSounds.drawing` drives two sources. Gate the strain volume and the recurring `one('creak')` together. A clean way to keep seeded behavior is to continue updating `drawn` and `creak`, calculate the old rate and its dice draws, but skip the audible calls when active. Fade the former strain loop over about 40 ms on activation. Keep `creatures`, rolling lead, menu creaks, the enemy key and the separate mend event intact. Muting the whole sustained bus loses important cues.

## 4. Calibrate and refine the sound

Start with the current [III preset](wire.js). It keeps the held extension. Only the release starts with `0.031 * power²` stress and relaxes on an 88 ms time constant. The first study used full power squared and 140 ms. The displacement corner spans `0.021 + 0.039 * (1 - power)²` of the length, with a smaller contact-noise burst. `modes.js` applies modest uneven spectral weights and losses. The board blend is 0.55, and the pre-mixer soft limit uses 1.8. These are empirical settings. They do not constitute a measured piano soundboard.

1. **Locate the brassiness.** Solo model, then board, grit return, impact effects and finally the upright at matched level. Start by bypassing the 0.42 grit send. Do not apply another saturator until the offending path is identified. A soft clip can add brightness.
2. **Carry the release through.** Add per-wire fields for the last two or three tick positions, draw amounts and elapsed time. Reset on grab, on ID reuse and after a pause. Smooth tangential speed and change in draw separately. Let contact speed perturb corner width and noise duration within bounded limits. Keep the same depth and energy for equal pulls. Verify held-still then release versus release in motion at the same position and power. Do not randomize the game contact coordinate.
3. **Optional physical improvement.** Today the two held banks fade independently and a new triangular displacement excites the full wire. Project the current left and right displacement and velocity onto the full-span modes at release. Convert the stored frequency-scaled displacement before projecting. Account for each leg's normalized length. Integrate against the full-span sine over each leg, limit transferred energy to what was present and remove that energy from the old spans. Avoid double-counting the static draw. Keep the old release behind an A/B switch until the handoff is click-free and fast enough.
4. **Tail.** Try the paired fast/slow and stereo details in [Velour](midimancy/instruments.md) on the existing secondary banks. Keep the main pitch fixed. Low wires may benefit from one dominant strand. Compare a hard stop and let the board continue independently. The current plate is feed-forward. Measured bridge-to-microphone responses would be a separate experiment. A whole piano note includes the struck string and cannot stand in for a pure body response.

## 5. Make the sample layer dependable

`study.js` is runnable starting code. Decode outside the render thread. `prepareZones` sorts distinct roots, gives midpoint ties to the lower one, limits transposition to ten semitones and measures the **recording's** first 150 ms once. This analysis can happen before the game. The original lab instead peeks into the next 150 ms of **future simulated motion** and searches for the next stop. Never use that algorithm for live input.

- The one reference covers MIDI 31–51 before the game range clamp. The game runs from 38 through 81. A higher wire can deliberately sound model-only. Start with a few real roots across low, middle and upper ranges from the same instrument and mic. Verify pitches by measurement, trim consistent pre-roll, audition boundaries and reduce `maxShift` as coverage improves. Cubic interpolation is not an antialias filter. Large upward shifts need a band-limited resampler or a nearer source.
- `prepareZones` accepts one take per root. For velocity and take variants, build the key ranges on distinct roots, then copy range metadata onto each separately measured take. Use disjoint `lovel/hivel` intervals, with `seqLength` and one-based `seqPosition` for equivalent takes. The sampler plays **every** matching zone. Test boundaries and reset. Keep amplitude tracking at zero while the gesture curve supplies gain. Applying a second velocity curve loses soft touches.
- `StudyFrame.send` uses power and hand position for release, speed for twang, heavy for catch and amplitude for brush. Compare against the five original B examples with output level matched. If a fitted table is needed, render single gestures offline per root, contact band and force, save bounded gain coefficients and interpolate them on event arrival. The constants in the example are starting points. A stop fades from the current level in 12 ms on cut and 35 ms on other transitions. Attack is 4 ms. The strongest layer lasts at most about 2.6 s plus release. The physical wire can ring longer.
- Each sample voice carries a **wire ID**. Generic pitch-based note-off can choke the wrong wire. `no_loop` permits note-off. `one_shot` ignores ordinary release. Eight active and eight retiring slots bound memory. Pressure-test rapid steals and listen for hard resets when the retirement pool fills. A single 8 s stereo float recording at 48 kHz uses 3,072,000 bytes per copy. Account for the decoded AudioBuffer, host arrays and worklet clone. Share buffers between zones, trim quiet tails and release unused host copies.
- The asset recipe is for local study. Keep an asset-free mode, no runtime network dependency, and no download of the external library at game startup. If recordings are adopted, decide their distribution and budget separately. The source branch has no binary audio.

## 6. Replay, test and decide

For `tools/render-audio.mjs`, record the physical timeline during its existing deterministic length pass. After each step take a fresh command array. At 48 kHz a simulation tick is 800 samples. Use `Math.floor((titleTicks + tickNumber) * 800 / 128) * 128` with tickNumber starting at **one**. The [capture helper](lab/replay.js) implements this for the current bot. Pass `timeline` and the same settings to the processor before starting offline rendering. Keep scheduling the remaining original sounds via the existing clock. The offline host must suppress replaced sounds but send no live batches or reset messages into a preloaded run. Timeline preloading solves delivery for the wires. The rest of the film tool still depends on offline suspension.

First compare original, model and hybrid with effects only. Repeat with the full game mix on target devices, preserving current music behavior. Check the original version after disabling the switch. Capture owner choices, browser, hardware, sample rate, sample roots and performance measurements. Do not make hybrid the default on the strength of an offline export alone. See [test record](VERIFICATION.md).
