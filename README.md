# Overstrung

Trapped inside a grand piano, you string copper wire across the frame to survive three waves and a boss.

Run `python3 -m http.server` from the repository root and open [Overstrung](http://localhost:8000/overstrung/). See the [game guide](overstrung/README.md) for controls, design notes and tests.

## Barrack

The original game still runs from the root `index.html`. The [Barrack checkpoint](https://github.com/TmTvrn/overstrung/tree/barrack-checkpoint) preserves the last revision before Overstrung development.

*Nine lands have gone dark. Wall by wall, bring the light back.*

![Barrack](docs/play.jpg)

A wall-building arcade game for the browser. Raise walls to close off ground the creatures of the dark can't reach, and the painting underneath lights up. Reclaim three quarters of a land and the rest follows. In the ninth land, something is waiting.

- **Play:** https://tmtvrn.github.io/overstrung/
- **itch.io:** https://stevencasteel.itch.io/barrack

There is no build step and nothing to install. Open `index.html`, or serve the folder with `python3 -m http.server`.

### How to play

| | Mouse | Keyboard | Touch |
|---|---|---|---|
| Raise a wall | Click | Space / Enter | Swipe along it |
| Turn it | Right-click or wheel | Q / E / Tab | Swipe the other way |
| Move | Move the mouse | Arrows / WASD, Shift for speed | Touch where it starts |
| Pause | Esc / P | Esc / P | Button, top right |

`M` and `N` toggle music and sound. The game pauses itself when you look away.

A wall grows both ways from where you raise it. If a creature touches it before it is finished, that side breaks and you lose a flame. One wall never costs more than one. Close off ground with nothing inside and it is yours. Do it again within four seconds and the score multiplies, up to ×5.

| Creature | |
|---|---|
| **Drifter** | Holds a straight line and breaks any unfinished wall it touches. |
| **Skitter** | Bolts straight away from every new wall, which means you can herd it. |
| **Splitter** | Breaks in two if a wall closes right beside it. |
| **Volatile** | Fast and erratic. Trap it somewhere small and it goes off, taking its neighbours with it. |
| **Seeker** | Hunts the tips of your walls. Lead it away first. |
| **The Warden** | Fires rings of sparks along lanes it shows you first. Close in until it has nowhere left to stand. |

Four gifts drift through the dark: **Swift** (your next three walls fly), **Hush** (everything slows), **Ward** (your next broken wall is free) and **Flame** (one more life). Touch one with a growing wall, or close it in. Beating the Warden opens an endless mode.

### How it is built

Plain JavaScript, Canvas 2D and Web Audio, in about 1,700 lines. Scripts load in this order:

```
js/qa.js       test bridge, inert unless the URL has ?qa=1
js/config.js   every number, name and line of text: tune or rewrite the game here
js/world.js    grid, movement, walls, creatures, the Warden, gifts
js/audio.js    synthesized effects and score
js/art.js      paintings, light and dark, creature drawing
js/fx.js       motes, rings, words, shake
js/view.js     frame composition, aim, HUD, screens
js/game.js     rules, flow, input, main loop
```

- **Light.** Each painting is drawn twice: lit, and dim and out of focus. A 48×32 map of light values, scaled up smoothly, decides which one you see. Only the part that changed is composed again.
- **Bodies.** A creature bounces with its full body but breaks a wall only with a smaller core, so a near miss is a near miss.
- **Sound.** Effects take their notes from the chord that is playing, and the score adds a layer at a time as the land fills with light.

`window.G` is there to poke at from the console.

### Checks

These need Node and Playwright's Chromium.

```bash
node qa/check.mjs
```

The gate. It plays every scene, then a bot plays 14 lands. It fails on any error, missing asset, outside request or broken rule, such as a creature ending up inside a wall.

```bash
node qa/capture.mjs qa/out/latest
```

Screenshots of every scene, the same frame each run. Add scene names to take only those.

```bash
node qa/input.mjs
```

Plays the opening through real mouse, keyboard and touch events.

### Deploying

GitHub Pages redeploys on every push to `main`. For itch.io, run `./deploy-itch.sh [version]`, which needs [butler](https://itch.io/docs/butler/) and a one-time `butler login`.

### Credits

The nine paintings were made with an image model, downscaled and stored as WebP. Type is [Marcellus](https://fonts.google.com/specimen/Marcellus) and [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans), both under the SIL Open Font License; the licences are in `assets/fonts/`. The wall-building genre goes back to *JezzBall* (1992) and *Barrack* (1996, Ambrosia Software). This game shares the genre, and the second one's name, but none of their art, characters, levels or code.
