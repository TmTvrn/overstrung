# Barrack Gauntlet: Blind Critic Rubric

The judge scores **only what rendered** in the round's screenshots and what `telemetry.json` reports. Code that exists but does not show on screen or in telemetry earns nothing.

## Reference benchmarks (what "best in class" means here)

1. **Geometry Wars 3: Dimensions.** Additive neon vector sprites with razor-clean silhouettes on dark ground, starburst particle explosions, and a reactive background that answers the action. Escalation fills the screen with light without hiding the player's focus.
2. **Nex Machina.** Unmistakable telegraphs: you always know what will hurt you and when. Hits carry weight through hit-stop, shake, flash and debris. Boss set-pieces stay readable in the middle of chaos.
3. **Tetris Effect.** Every placement and clear is an audio-visual event. Each stage has its own art and palette while staying one coherent world. The UI is minimal but beautiful, and the climaxes bloom.

## Dimensions (100 points)

| # | Dimension | Points | What earns the points (observable traits) |
|---|---|---|---|
| 1 | **Silhouette & Color Readability** | 20 | Every enemy type is identifiable at a glance by shape *and* color, never just a dot. Enemies, pickups, sparks and the player's wall separate cleanly from both the dark unclaimed field and the busy painted backdrop. The boss reads as a boss. Zero camouflaged entities. |
| 2 | **Telegraph Clarity & Input Fairness** | 15 | The wall preview shows where a wall will go. Growing arms signal danger before contact. The Volatile's fuse and blast radius are legible before it detonates. Warden attacks wind up visibly before they fire, and boss projectiles are visible against every background. The cursor and orientation are always clear. |
| 3 | **Juice, VFX & Kinetic Energy** | 20 | Captures, detonations, breaks and the boss kill produce layered effects: bursts, shockwaves, flashes, debris, motion trails and a reactive field. Moments look different in intensity. Big moments read as big from a single still frame. |
| 4 | **World / UI Cohesion & HUD** | 15 | The HUD is clean, aligned and hierarchical, with no overlaps, clipping or cramped labels. Title, intro, tally and overlay panels share one visual language with the playfield. The state of power-ups, chain, lives and goal reads at a glance. Typography is crisp and consistent. |
| 5 | **Pacing, Escalation & Climax Spectacle** | 15 | Clear progression across the shot suite: from a calm opening, through busier mid-stages, to a boss that escalates visibly through its phases and a kill that feels like a climax. The stage-clear payoff celebrates the result. |
| 6 | **Technical Stability & Polish** | 15 | 0 console errors and 0 page errors; 0 invariant violations; no failed or external requests; every backdrop image loaded; telemetry consistent with what is on screen (for example, a boss bar matches the boss state); healthy render timing; no visual glitches such as half-drawn frames or stray artifacts. |

### Calibration anchors (per dimension)

- **≤ 50%:** functional but generic or flawed. Elements are hard to read, effects are thin, or visible defects are present.
- **70%:** solid, commercial-indie quality with a few clear gaps.
- **85%:** strong. It stands next to the benchmarks in most moments.
- **95%+:** benchmark-grade. Hard to find anything to fix.

## Pass bar

- Total **≥ 85 / 100**, and
- **every dimension ≥ 70%** of its points (≥14/20, ≥10.5/15), and
- **0** console errors and **0** page errors in `telemetry.json`.

## Shot list (the moment each screenshot is meant to capture)

| File | Moment |
|---|---|
| `00_title.png` | Title screen with its attract-mode swarm. |
| `01_stage_intro.png` | Intro card for a stage that introduces a new enemy (the Volatile). |
| `02_wall_build.png` | Mid-stage (every enemy type present), a wall growing from the cursor, with pickups on the field. |
| `03_capture_burst.png` | The frames just after a large capture: reveal wave, score pop, chain. |
| `04_volatile_fuse.png` | A Volatile just sealed in a small pocket with a neighbour: its fuse burning (the telegraph). |
| `05_volatile_detonation.png` | A moment later: the Volatile detonates and takes the neighbour with it. |
| `06_boss_phase1.png` | Early in the boss stage: the Warden at full strength (phase 1), winding up its first attack. |
| `07_boss_windup.png` | Later: the Warden in its final phase (phase 3), winding up an attack (the telegraph). |
| `08_boss_volley.png` | The same attack a moment later: the spark volley in flight. |
| `09_boss_defeat.png` | Moments after the Warden is crushed: the climax. |
| `10_final_clear.png` | The final tally after beating the Warden: the payoff. |

## Required output format

1. A score table: dimension, score, max, percent, and a one-line verdict citing screenshot numbers.
2. The total, PASS or FAIL, and the error counts read from telemetry.
3. If FAIL: the **Top 5 highest-leverage concrete defects**, ranked. Each one names the screenshot(s), what is wrong in observable terms, and what "fixed" would look like.
4. Up to 3 things that already work well (one line each).
