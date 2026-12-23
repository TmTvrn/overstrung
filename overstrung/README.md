# Overstrung

*Working title.* You are trapped inside a grand piano, and your only weapon is stringing it.

A vertical slice: three short waves and a boss, a little over two minutes. Runs in a browser, no build step. Serve this folder with anything and open it:

```bash
npx http-server overstrung
```

| | |
|---|---|
| **WASD** | move |
| **Mouse** | aim |
| **Hold left button** | fire wire from both sides; keep holding and you have its middle in your hands |
| **Walk back** | draw the string; aim with the mouse; let go to throw back everything it caught |
| **Space** or **right button** | dash through anything; dash from a drawn string and you are the arrow |
| **R / P / M** | again / pause / mute |

A gamepad works too: sticks to move and aim, right trigger to string, right bumper to dash.

## What it is

One verb used four ways. The wire is a **shield** when it stands, a **paddle** at the last instant, a **slingshot** in your hands, and a **cage** when it closes off a small space. A closed space rings like a chord and shakes apart whatever is in it.

Everything is something you could pick up. You are a brass reel of copper wire. What attacks you is what gets lost in a piano: a thimble on dressmaker's pins, a glass marble, a pair of scissors, and the metronome from the top of the lid.

## How it is made

- **Rules** (`src/sim`): plain data at 60 ticks a second, seeded, no graphics. `core.js` is you, your strings, the shot and the spaces; `foes.js`, `boss.js` and `waves.js` are the fight; `pilot.js` plays it.
- **Room** (`blender/set*.py`): modelled in Blender from code and path traced from exactly where the game's camera stands. The renderer projects that photograph back onto the same geometry, so live wire, metal and shadow sit inside it.
- **Cast** (`blender/cast*.py`): modelled from code, with paint, wear and dents packed into `kit/` by `blender/pack`.
- **Picture** (`src/view`): three.js. **Sound** (`src/audio`): every string, knock and note is synthesized; string length sets pitch, all in D minor.

No downloaded models, textures or samples. `CONTRACT.md` has the full rules and the shape of the state.

## Tools

```bash
node tools/check.mjs
```

Hammers the rules with random input, plays the fight at three skill levels, then drives the real page with a keyboard and mouse.

```bash
node tools/film.mjs demo.mp4 --seed 185 --title 4 --sound demo.wav
```

Films a pilot's run frame by frame, however slow the machine (`tools/score.mjs` makes the matching sound).

three.js is MIT licensed (`vendor/THREE-LICENSE`). Lettering is Marcellus and Alegreya Sans, both under the SIL Open Font License.
