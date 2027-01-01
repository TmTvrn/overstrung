# Overstrung · Blood audio implementation handoff

**First deliverable** — Play the same slow draw, catch, throw and cut through the current physical wire engine and a Blood/Wasm implementation in the game. Keep the expressive wire response and improve headroom for dense encounters. Continue through the queue after this first playable result.

Read [the live wire architecture](src/audio/physical/README.md), [listening studies](audio/README.md), and [how the strings were checked](docs/strings/README.md). The older study II handoff predates production integration. The game already computes damping, winding, contact, split spans, plate response and sympathetic wires. Treat these as the baseline. Coordinate reusable findings with [MIDImancy](https://github.com/TmTvrn/MIDImancy/blob/main/BLOOD-HANDOFF.md).

## Where it stands

All six items are in the game, and Blood is the default. [docs/strings/blood.md](docs/strings/blood.md) says what shipped, how to hear it and choose blind, what it costs, what was checked, and how to switch back. In short:

| | |
|---|---|
| 1. Capture | `tools/strings-lab/trace`, held to by `tests/sound/trace.mjs` |
| 2. Port | `blood/strings` to `src/audio/blood/strings.wasm`: within −185 dB of the JavaScript, about four times as quick |
| 3. By ear | length, speed of a blow, hand and hook apart; a score of cues moved away from their neighbours |
| 4. blood-sound | a workshop for the latch and four rooms, both computed by the game. No live piano, and no notice to carry |
| 5. The stops | seventeen places, in `src/audio/blood/places.js`. The Metronome was left without a pulse in the wires |
| 6. Crowds | twelve wires, tails seen out, silent partials left off, Blood to JavaScript to recordings |

**Still wanting a person:** anybody's ears, an M2 MacBook Air, Safari and Firefox.

For MIDImancy: the block of sixteen-number events with offsets (`src/audio/blood/events.js`), the host that owns all the memory (`frame.js`) and `tools/blood/build.mjs` know nothing about this game and could be shared as they are.

## Implementation queue

1. **Capture the instrument.** Trace src/audio/index.js through physical/controller.js, port.js, processor.js and frame.js. Reuse the existing rehearsal and listening paths. Save one short deterministic tick trace covering creep, steady hold, sliding hook, catch, release, retrigger and scissors. Render the same trace with each backend. Compare with Gameplay III, Creep and hold, and Release III. Keep the reference files out of startup.
2. **Port the physical core.** Begin with modes.js and the coupled wire.js, contact.js and axial.js calculations. Preserve phase, partial losses, tension and grip positions across blocks. Move board.js coupling once the dry response agrees. Keep JS in charge of game state, tick delivery, audio context and current failure recovery. Feed one block of events into Wasm and return stereo output through the existing mixer. Keep one active voice path and release the old one on restart. Preserve the browser launch without a player build step.
3. **Make the interaction legible by ear.** A long loose wire and a short taut wire should sound different before release. Separate hand damping from the hook scrape. Let impact position and speed excite different partials. Make shield, last-second paddle, slingshot, trap closure and dash distinguishable with eyes closed. Keep the original pitch rules and game RNG independent of voice stealing and muted audio. Do not change collision timing, score, saves or enemy behavior.
4. **Use blood-sound selectively.** Audition modeled piano responses alongside the game’s unique wire engine. Try a quiet hammer or key mechanism on a successful trap and a sympathetic answer from the soundboard. Compare dry, existing Hybrid III and modeled variants at matched loudness. Keep piano note triggers out of continuous tension control. Explore plucked and bowed timbres against the existing instrument families. Render offline where the live cost is too high.
5. **Stage the five stops.** Read the actual encounter data. Give each stop a distinct resonance, damping and stereo perspective. Start with the Soundboard’s broad plate, the Hammers’ close mechanical transients and a restrained Metronome pulse. Audition early reflections and measured rooms on a shared return. Keep blades, snips, jams, cracks, slabs and gears audible over music. Check mono and small speakers. Keep new third-party material outside the existing CC0 audio dedication.
6. **Handle the crowded moments.** Budget active partials and tails, protect warnings and fresh hits, fade stolen voices and damp unstable feedback. Compare sparse and worst-case play. Reduce room cost or late tails first. Reuse the existing fallback on missing worklet, processor failure or repeated overruns. Switch defaults only once the new path has a clear sonic or performance benefit and the original controls still feel immediate.

## Delivery check

Use the current wire checks in tests/sound/wires.mjs and `node tests/page/game.mjs wires` where applicable. Play Split the Keys and Curtain Call via `?practice`. Exercise a suspended tab with a held wire, restart under load and a forced backend failure. Verify pitch continuity, no double attacks or stuck tails, unchanged simulation results and warning clarity. Leave a short dry versus processed comparison and instructions for blind listening. Record the selected default and how to switch back.

## Shared technical starting point

Read AGENTS.md and follow this project's kit and coordination rules. This is an implementation queue. Claim the first available item, name the files you own, and work through the rest in order. Keep one integrator responsible for the build, shared interfaces and generated artifacts. If a dependency blocks one item, record the blocker and take the next independent item. Keep the project usable after each change.

1. Read [HyperDisc’s build notes](https://github.com/TmTvrn/hyperdisc/blob/9ec23e9ab/game/tools/blood/ARTIFACTS.md), [compiler pin](https://github.com/TmTvrn/hyperdisc/blob/9ec23e9ab/work/blood/toolchain.json), [runtime host](https://github.com/TmTvrn/hyperdisc/blob/9ec23e9ab/game/src/blood/host.js) and [Studio Press](https://github.com/TmTvrn/hyperdisc/blob/9ec23e9ab/docs/studio/press.md). Borrow reproducible builds, artifact checks, lazy initialization and disposal. Keep this repo independently buildable without a HyperDisc checkout.
2. Start with [Blood 0.0.29](https://github.com/anomalyco/blood/releases/tag/v0.0.29) and [blood-sound 0.1.0](https://github.com/anomalyco/blood-sound/tree/003677f8ff1ff4ad05efcfe40b01a74fa529e98f). Pin the compiler, standard store, build tools and dependency revision. Record checksums, licenses, rebuild commands and upgrade notes. Its pre-1.0 API can break. Read the [architecture](https://github.com/anomalyco/blood-sound/blob/v0.1.0/ARCHITECTURE.md), [live engine](https://github.com/anomalyco/blood-sound/blob/v0.1.0/live/README.md) and [agent skill](https://github.com/anomalyco/blood-sound/blob/v0.1.0/skills/blood-sound/SKILL.md).
3. Use Blood for computation and keep browser I/O, permissions and UI in the host. Standard Blood pkg/audio and blood-sound have different buffer and score types. Exchange explicit sample rates, channel layout, sample offsets and event units at one boundary. Use the upstream live piano engine where it fits. The other instruments are primarily offline. Budget each live port separately.
4. Keep the audio callback predictable. Compile and prepare outside playback, preallocate voices and buffers, batch timestamped events, and avoid per-sample host calls, locks, logging and memory growth. Prioritize note releases and panic on overflow. Handle context resume, rate changes, stale messages, loading errors and disposal. Keep the current audible path available on failure.
5. Ship [LICENSE](https://github.com/anomalyco/blood-sound/blob/v0.1.0/LICENSE) and [THIRD-PARTY-NOTICES.md](https://github.com/anomalyco/blood-sound/blob/v0.1.0/THIRD-PARTY-NOTICES.md) wherever the tables, rooms or compiled engine travel. Preserve existing credits and source rights. Use original or cleared material for demos.

## Evidence and coordination

Prefer one meaningful in-product check per change and a short level-matched listening comparison. Capture a reproducible input, revision, sample rate, browser, backend, bundle size, memory, late blocks and worst busy passage. Use existing checks. Distinguish offline speed from live callback timing. Prioritize M2 MacBook Air in Chromium when available. Report hardware checks still outstanding without holding up cloud work.

Record what shipped, how to hear it, remaining risks and rollback in this repo. Follow existing branch and publishing rules. Compare event formats and reusable DSP with the sibling project once both have working consumers. Share only proven common parts. Keep project-specific controls and art direction here.
