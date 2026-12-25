# Listen to the six priority 1 effects

[Download the CC0 audio](../audio/README.md) or try the pack in the game. From the repository root, run the local server.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [Sound check](http://127.0.0.1:8080/?reviewP1) and choose **Load CC0 effects**. Press **Play pack** to hear the six exports in context. To compare a single effect with its computed reference, select a row and a letter, then press **Replay**. These controls are only present in review mode.

## Round-one takes

Choose numbered WAVs such as `crack-1-1.wav` or one OSP1 pack from disk to try a different set. The browser reads your selections locally. Reloading clears them. Follow the [sound brief](sound-effects.md) for prompts, counts and provider terms. Send a combined gameplay clip and the count for each effect to [issue 1](https://github.com/TmTvrn/overstrung/issues/1). Keep the blind key from the listener until their choices are recorded.

## Listener

1. Pass the three blind controls in the brief first. For each effect, compare letters with headphones. One letter is the current game. Letters stay fixed until files are loaded again. Listen for an immediate attack, a believable small object and a dry finish. Write down preferred letters before revealing anything.
2. Select a letter and press Replay. Collapse the panel to watch. Stop and repeat for each finalist. The bot starts from seed 2 each time. Last Stand starts at encounter 19 to test the Scissors warning and closure. The Metronome starts at 20 for impacts and gears. Play pack runs both in order. Only the selected effect changes. Use the same game settings throughout.
3. Check that blades warn before snip and double cuts stay clear. Listen for the exact instant the mechanism jams, wood splitting, and gears slowing to a stop. Slab must leave room for the gears immediately after it. Reject anything that buries strings or warnings, starts later than 10 ms after preparation, or tires the ear on repeated play.
4. Record a verdict per row, then Reveal key. Keep the current sound on ties. Record the filename and a sentence explaining each pick. Do not start round two without the director.

## Engineer

With Node and ffmpeg on PATH, rebuild the CC0 comparison pack in a fresh location and check playback. The packer refuses to overwrite an existing destination.

```sh
D="$(mktemp -d)"
node tools/pack-priority-one.mjs "$D/computed.osp" audio/computed/*.wav
node tests/priority-one-page.mjs audio/computed/crack-1-1.wav "$D/computed.osp"
npm test
```

The page test requires Playwright and Chromium. The packer trims quiet edges, matches the first current reference at 48 kHz with peak limiting and refuses overwrites. Check printed loudness against targets. The total must be below 1,000,000 bytes. If it is too large, remove redundant takes or shorten dead tails and use a fresh destination. Never cut a useful warning to fit.

Load the pack alone and choose **Play pack**. Seed 2 runs Last Stand and the Metronome. Recheck packed choices blind because trimming can change the attack. Stop clears the overrides.

The review tool calls `decodePack` in `src/audio/priority-one.js` before installing any overrides. Missing rows use the computed bank. Rotation resets per run without using game randomness. The CC0 pack is fetched on demand only when a listener requests it.
