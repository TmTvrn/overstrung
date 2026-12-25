# Overstrung

*Working title.* You are trapped inside a grand piano, and your only weapon is stringing it.

Five stops inside one piano. Ten encounters end in a showdown with the Metronome. Runs in a browser, no build step. Serve this folder with anything and open it:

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

You play a little brass reel. Aim at the first thimble and tap to fence it in. **The wire runs across your aim.** Hatched chalk shows the side that will ring. If you're inside, step out. Dash through a glowing boundary for a second strike.

| Stop | What changes |
|---|---|
| 1–1 Soundboard | Learn the narrow trap, then catch a charging glass marble and sling it like a cannonball. |
| 1–2 Hammers | Steal a gear from a rolling Bobbin. It skips toward a nearby second target. Trap the Desk Bell and ring it again. |
| 1–3 Keys | Stand between the Tuning Fork's two bolts or catch both. A returned bolt shocks a cluster. Then take the floor in Split the Keys. |
| 1–4 Pedals | Herd a Pincushion into a pocket to turn its pins against the room. Brass Shears can rescue the Bell and fire gears down the severed wire. |
| 1–5 Concert | Claim ground under pressure, then jam the Metronome, haul its door open, and trap the escaping key. |

**Win the floor** in Split the Keys and Curtain Call. Fence off 70% of the board with no enemy inside the claimed spaces, or defeat every enemy. The number after the arrow estimates your next cut at current positions. Wires can break. Take the territory route to earn a shield against one hit.

**Trap streaks** pay 200 points each times your multiplier, up to ×5 until you take damage. Other ordinary finishes pay 100. Claiming ground pays ten points per percentage point on victory. Beating the Metronome adds 2,000. Each trap finish also charges Overdrive. The next loaded throw deals double damage and pierces. Empty releases keep the charge.

From the second stop on, losing offers an area retry with fresh health and score. The Stages menu remembers each stop you reach. Full runs keep separate records. Win to unlock Encore on that menu, which keeps remixing the cast.

[Private sound comparisons](docs/priority-one-review.md) require local files. Normal play needs no recordings.

## How it is made

- **Rules** (`src/sim`): plain data at 60 ticks a second, seeded, no graphics.
- **Room** (`blender/room.py`): modelled in Blender from code and path traced from exactly where the game's camera stands. The renderer projects that photograph back onto the same geometry, so live wire, metal and shadow sit inside it.
- **Characters** (`blender/characters.py`): modelled from code, with paint, wear and dents packed into `assets/`. The Bobbin, Fork and Bell use procedural rigs in `src/view/characters/workbench-models.js`.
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
