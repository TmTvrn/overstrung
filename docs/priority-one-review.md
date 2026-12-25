# Listen to priority 1 privately

This branch ships no takes. The default game still uses its computed effects. Keep recordings, packs, logs and the answer key outside Git and outside the directory served by the web server. Post only text updates on [issue 1](https://github.com/TmTvrn/overstrung/issues/1).

## Local ChatGPT

Keep the originals in a private Overstrung-P1 folder. Use the [brief](sound-effects.md) for prompts, counts, costs and names. Hand the blind session to an independent listener. Keep the game checkout separate from the generator's work.

From a checkout with the GitHub remote named origin, run the following once.

```sh
git fetch origin gameplay/piano-arcade
git worktree add --detach ../overstrung-p1 FETCH_HEAD
cd ../overstrung-p1
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/?reviewP1 in a desktop browser. Start with modest volume. Select WAVs such as crack-1-1.wav together. The tab reads them in memory. Reloading forgets the choices.

## Listener

1. Pass the three blind controls in the brief first. For each effect, compare letters with headphones. One letter is the current game. Letters stay fixed until files are loaded again. Listen for an immediate attack, a believable small object and a dry finish. Write down preferred letters before revealing anything.
2. Select a letter and press Replay. Collapse the panel to watch. Stop and repeat for each finalist. The bot starts from seed 2 each time. Last Stand starts at encounter 19 to test the Scissors warning and closure. The Metronome starts at 20 for impacts and gears. Play pack runs both in order. Only the selected effect changes. Use the same game settings throughout.
3. Check that blades warn before snip and double cuts stay clear. Listen for the exact instant the mechanism jams, wood splitting, and gears slowing to a stop. Slab must leave room for the gears immediately after it. Reject anything that buries strings or warnings, starts later than 10 ms after preparation, or tires the ear on repeated play.
4. Record a verdict per row, then Reveal key. Keep the current sound on ties. Record the filename and a sentence explaining each pick privately. Do not start round two without the director.

## Engineer

With recent Node and ffmpeg on PATH, pack only selected WAVs. Use absolute paths outside the checkout. The following example makes a partial pack.

```sh
D="$HOME/Overstrung-P1"
node tools/pack-priority-one.mjs "$D/review.osp" "$D/crack-1-1.wav" "$D/snip-1-2.wav"
node tests/priority-one-page.mjs "$D/crack-1-1.wav" "$D/review.osp"
npm test
```

The page test requires Playwright and Chromium. The packer trims quiet edges, matches the first current reference at 48 kHz with peak limiting and refuses overwrites. Check printed loudness against targets. The total must be below 1,000,000 bytes. If it is too large, remove redundant takes or shorten dead tails and use a fresh destination. Never cut a useful warning to fit.

Load the pack alone and choose Play pack for the combined run. On the default difficulty the first snip is around 6.5 s. Curtain Call starts around 32 s, the Metronome around 41 s, the first jam around 47 s and the first phase change around 50 s. Recheck the packed choices blind because trimming can change the attack. Stop clears the overrides.

For future integration, decodePack in src/audio/priority-one.js validates the full OSP1 directory and returns a bank. Pass it to AudioEngine.installPriorityOne only after successful decoding. Clear with null on failure. Missing rows use the shared computed bank. Rotation resets per run without using game randomness. This branch adds no production fetch. Wait for owner review and private distribution approval before shipping recordings or changing the README's asset claims.
