# Overstrung · Physical strings for Claude

**Start here.** The next engineering task is to put the physical wire behind an opt-in switch, then judge the release alongside the original game. The owner wants the wire to feel like a real object inside a piano. Repeating draw ticks were distracting. The smoother second study still sounded synthesized. The third study tested a much smaller pitch slide and a recorded upright. The owner has not selected a final blend.

The branch is `sound/physical-strings` in `TmTvrn/overstrung`. It starts at `f6bfa88` on `claude/zealous-hopper-phnlsm`. Every file added by the handoff lives under `src/audio/physical/`. The game still plays its original audio. No new runtime dependency, tracked audio, simulation change or change to the score.

| When you need to… | Open |
| --- | --- |
| Connect to the game, gate individual effects, keep cues, support films and recover from failure | [Integration plan, in implementation order](INTEGRATION.md) |
| Know which pieces of MIDImancy to use, where and why | [Ten transfers and code recipes](midimancy/README.md) · [Instrument excerpts](midimancy/instruments.md) |
| Follow a wire from game state to speakers | [Command adapter](port.js) → [worklet](processor.js) → [wire bank](frame.js) → [individual wire](wire.js) |
| Understand the physical approximations and earlier listening notes | [Study II notebook](HANDOFF.md) |
| Match the owner's original comparison | [Offline rendering](lab/render.js) · [five Piano III gestures](lab/piano.html) |
| Try the version that needs no future events | [StudyFrame](study.js) · [bounded sampler](midimancy/sampler.js) |
| Check the evidence and remaining risks | [Test record and acceptance checks](VERIFICATION.md) |

## Get the files

From a clean integration branch in an existing checkout, inspect the diff before bringing in the directory. If any newer work already occupies it, reconcile that work first. There is no need to replace the game branch.

```sh
git fetch origin sound/physical-strings
git diff --stat f6bfa88 FETCH_HEAD -- src/audio/physical
git log -1 --oneline FETCH_HEAD
```

To inspect the isolated branch without changing your checkout, run `git worktree add --detach ../overstrung-wires FETCH_HEAD` and enter that directory. For integration on a branch that has no such directory yet, `git restore --source=FETCH_HEAD -- src/audio/physical` copies the directory. Use the branch ref before another fetch changes `FETCH_HEAD`. Follow the repository's [agent instructions](../../../AGENTS.md).

## Listen before changing anything

Run these from the repo root. Node 22 runs the tests. Python 3 serves the lab. Only the optional upright preparation needs FFmpeg and either the original CC0 file or internet access.

```sh
node src/audio/physical/check.mjs
node src/audio/physical/check-study.mjs --timing
python3 src/audio/physical/lab/prepare-knight.py
python3 -m http.server 8174 --bind 127.0.0.1
```

1. Open [Wire studies II](http://127.0.0.1:8174/src/audio/physical/lab/). Listen to **Creep and hold** first. A is the original effect. B is the physical model. Pause the draw and listen for recurring clicks. Use **Copper slide** for lateral movement. Solo buttons are boosted diagnostics. Use **Save picks** before closing.
2. Open [Piano III](http://127.0.0.1:8174/src/audio/physical/lab/piano.html). Choose **Load prepared sample** or choose the local `knight.wav`. A is now the refined model. B adds the piano recording. Start with **Slow draw** and listen from 2.65 seconds, then **Catch and throw**, **Take hold**, **Cut near the pin** and **Impact · Quarter**.
3. Compare **Original III mix** with **Immediate response**. The first reads ahead and reproduces the listening study. The second exercises the event-driven sampler through the same mixer. Both buttons render offline. For a direct comparison between the two B versions, match them together with `match([original.pair[1], immediate.pair[1]])`. The UI matches each B to its own A. Never normalize individual events during play.
4. Run the [worklet probe](VERIFICATION.md) separately. A successful lab render alone says nothing about a live processor meeting every deadline.

### What is ready

- **Study II** provides physical contact, winding, two held spans, energy exchange, longitudinal motion, a shared plate, sympathetic strings and cut recoil. A worklet and adapter are present. No gameplay imports them.
- **Study III** preserves the original A/B experiment. It adds the `REFINED` preset, a local sample preparation tool and a comparison page. Only the lab reads a WAV. The original offline overlay uses the next 150 ms of simulated audio and the next stop time. Keep it for comparison only.
- **Immediate response** is a new engineering example. It accepts predecoded, optional piano zones and makes its decision on the current event. It supports identical-pitch wires with different IDs. Its level curve is provisional. This is the path to audition during gameplay.
- **MIDImancy** contributes reusable sampler and mix modules, a spectrum tool, and specific instrument source excerpts. Only the sampler participates in the new immediate path. The extra mixing effects remain isolated. No workstation, scores, arrangements or song recordings are needed.

### What still needs an engineer

Wire in the opt-in lifecycle, restore on errors, keep gameplay cues distinct, calibrate the sample bank, handle first-use cost, check audio under real gameplay load, and collect owner listening feedback. The [implementation guide](INTEGRATION.md) separates those tasks from the code already present. Start with the model alone and add the sample after it works. Keep the old engine available.

### Sample boundary

The sample is a single hammer strike on a Knight upright from [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e), CC0. It is a comparison layer, not a measured impulse response. The file named `Player_vl2_rr1_F1.wav` sounds near 87 Hz and uses MIDI root 41. Do not infer the octave from the filename. [The preparation tool](lab/prepare-knight.py) checks the original hash, takes the first eight seconds at 48 kHz stereo and writes the ignored `lab/knight.wav`. Pass the original WAV path as the first argument to prepare offline. The owner’s listening pack contains the prepared excerpt. No sample download occurs in game.
