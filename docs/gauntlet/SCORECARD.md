# Gauntlet Loop Scorecard

> **History.** This records the neon build that ended at commit `6861226`. The game was redesigned after it, so the screenshots, scores and remaining defects below no longer describe what is in the repo. To see that build, check out that commit.

Barrack was taken through an adversarial "Gauntlet Loop":

- Each round, parallel builders worked on separate files.
- One gate checked the merged result: syntax, a headless load, 11 capture scenarios, and a bot that plays every stage with invariant checks.
- A deterministic screenshot and telemetry capture (`?qa=1`) recorded the result.
- A **new, zero-context Blind Critic** scored those screenshots against [`RUBRIC.md`](RUBRIC.md).

The benchmarks were Geometry Wars 3, Nex Machina and Tetris Effect. The pass bar is a total of 85 or more, every dimension at 70% or more, and 0 errors.

## Scores

Each round was judged by a different critic.

| Round | Silhouette /20 | Telegraph /15 | Juice /20 | UI /15 | Pacing /15 | Stability /15 | **Total** | Errors |
|---|---|---|---|---|---|---|---|---|
| 0 (baseline) | 11 | 8 | 8 | 8 | 7 | 4 | **46** | 1 page error |
| 1 | 14 | 11 | 15 | 12 | 11 | 13 | **76** | 0 |
| 2 | 15 | 11 | 14 | 12 | 12 | 13 | **77** | 0 |
| 3 | 15 | 12.5 | 14 | 12 | 12 | 13 | **78.5** | 0 |
| 4 | 16 | 13 | 16 | 12 | 12 | 14 | **83** | 0 |

Round 4 cleared every dimension floor, with every dimension at 80% or more, but missed the total by 2 points. A focused fifth round was started and then stopped when wrap-up was requested. None of its work was merged.

Live loop: 60 fps, frame p95 16.8 ms, 0 long frames (headless Chromium, software rendering).

## Evidence

![Before and after](before-after.jpg)

The final 11-shot suite:

![Final suite](final-suite.jpg)

## What changed, by round

- **Phase 0**
  - Fixed a freeze when the Warden died: `arc()` was given a negative radius inside the frame loop.
  - The loop now survives a bad frame.
  - `game.js` was split into rules, FX, scene and UI, joined by an event bus.
  - The backdrops became WebP, cutting them from 3.2 MB to 1.2 MB, and a backdrop that loads late now swaps in.
  - Added the QA harness and the verification gate.
- **Round 1**
  - The Warden fires phased volleys with telegraphed lanes and escalates over three phases.
  - Added hit-stop and an audio overhaul.
  - Every enemy got a neon silhouette, and the Warden got boss-grade art.
  - The background is now a reactive spring grid.
  - Big moments got real juice.
  - New HUD, banners, intro card, tally and title.
- **Round 2**
  - Calmer grid, hatched danger marks, capped flashes, a detonation that contrasts with its backdrop, and merged popups.
  - A gold finale card, one rounding rule everywhere, and sprites pre-built at load.
- **Round 3**
  - Lanes show only the next ring.
  - The Warden visibly charges up.
  - Bodies draw at true size.
  - Captured territory reads as claimed at once.
  - Honest score deltas.
- **Round 4**
  - Armed lanes and queued lanes look different.
  - The phase-3 boss has high contrast.
  - The skitter is now a beetle.
  - Captured art blooms in instead of showing a hatch.
  - The boss kill has figure-ground.
  - The SCORE label stays visible, and the field % shows on boss stages.

## Remaining defects (from the Round 4 critic, ranked)

1. **Mid-stage enemies look static** (02–04). They need additive motion trails and idle pulses, so the field reads as busy in a still frame.
2. **The Volatile detonation doesn't show the kill** (05). It needs a chain-arc to the neighbour it destroys and a second burst in that enemy's colour, a blast built from layered particles rather than one flat cloud, and a clean pocket reveal.
3. **The boss kill drains the world to grey** (09, 0.3 s after the kill). After the throes, the art should bloom back to full saturation with the 1100 px/s shockwave, and the multicoloured confetti should give way to fewer, brighter particles in the stage palette.
4. **The hazard colour is overloaded.** The danger hatch on the wall preview shares its gold with skitters, coins and the chain pill. It needs a dedicated red-orange and a small collision glyph.
5. **HUD details:**
   - the Warden phase pips are too small;
   - the "DOWN" bar state should persist through the tally;
   - the final tally needs a "+1 LIFE" line.

To reproduce:

```bash
node qa/check.mjs
```

```bash
node qa/capture.mjs qa/out/latest
```

Hand `qa/out/latest` and `RUBRIC.md` to a fresh reviewer.
