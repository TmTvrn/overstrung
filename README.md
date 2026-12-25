# Overstrung

*Working title.* You are trapped inside a grand piano, and your only weapon is stringing it.

A vertical slice: four short waves and a boss, a little over two minutes. Runs in a browser, no build step. Serve this folder with anything and open it:

```bash
npx http-server .
```

| | |
|---|---|
| **WASD** | move |
| **Mouse** | aim |
| **Hold left button** | fire wire from both sides; keep holding and you have its middle in your hands |
| **Walk back** | draw the string; aim with the mouse; let go to throw back everything it caught |
| **Space** or **right button** | dash through anything; dash from a drawn string and you are the arrow |
| **Esc** or **P** | pause, options, keys |

A gamepad works too: sticks to move and aim, right trigger to string, right bumper to dash, Start to pause. Every key can be changed.

## What it is

One verb used four ways. The wire is a **shield** when it stands, a **paddle** at the last instant, a **slingshot** in your hands, and a **trap**. Shut something in a small space, be outside it yourself, and it rings like a chord and shakes it apart.

Everything is something you could pick up. You are a brass reel of copper wire. What attacks you is what gets lost in a piano: a thimble on dressmaker's pins, a glass marble, a pincushion, a pair of scissors, and the metronome from the top of the lid.

## How it is made

- **Rules** (`src/sim`): plain data at 60 ticks a second, seeded, no graphics.
- **Room** (`blender/room.py`): modelled in Blender from code and path traced from exactly where the game's camera stands. The renderer projects that photograph back onto the same geometry, so live wire, metal and shadow sit inside it.
- **Characters** (`blender/characters.py`): modelled from code, with paint, wear and dents packed into `assets/`.
- **Picture** (`src/view`): three.js. **Sound** (`src/audio`): every string, knock and note is synthesized. The wires you play are worked out live as steel under tension (`src/audio/physical`): where you hold one, how far you draw it and what hits it all change what you hear. String length sets pitch, all in D minor.

No downloaded models, textures or samples. [`docs/architecture.md`](docs/architecture.md) has the map of the code, the rules, and the shape of the state; [`blender/README.md`](blender/README.md) says how the art is made.

## Checks and tools

```bash
npm test
```

Replays thirty whole games tick for tick, tries every promise the rules make to a player's hands, plays the fight at three skill levels, then drives the real page with a keyboard and mouse. `npm run` lists the parts.

Only the parts that open the page need anything installed (Node 22, and once: `npm install -g playwright && npx playwright install chromium`). Films need `ffmpeg` too.

```bash
npm run benchmark -- cpu
```

Script time, garbage, draw calls and late shaders (`cpu`, `heap`, `gpu`, `warm`).

```bash
node tools/film.mjs demo.mp4 --seed 8 --title 4 --sound demo.wav
```

Films a bot's run frame by frame, however slow the machine (`tools/render-audio.mjs` makes the matching sound).

three.js is MIT licensed (`vendor/THREE-LICENSE`). Lettering is Marcellus and Alegreya Sans, both under the SIL Open Font License.
