# Overstrung

*Working title.* You are a little brass reel, thumb-high, shut in at night with a grand piano. Your only weapon is stringing it.

Five nights inside five instruments: a piano in a workshop, a ukulele on a beach, a shamisen in Japan, a hollow-body guitar in a van, and a fiddle snowed in up north. Runs in a browser, no build step. Start a local server in this folder and open the address it prints.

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

**Try the fencing rounds** by adding `?practice` to the local address. Pick **Split the Keys** or **Curtain Call** on the title screen. Each starts with full health and continues into the rest of the tour. Use **Start again** to repeat the challenge or quit to choose the other one. Practice keeps its scores, lessons and stage unlocks in memory until you close or reload the page. Open the address without `?practice` to return to your saved tour.

## What it is

One verb used four ways. The wire is a **shield** when it stands, a **paddle** at the last instant, a **slingshot** in your hands, and a **trap**. Shut something in a small space, be outside it yourself, and it rings like a chord and shakes it apart.

You play a little brass reel. Aim at the first thimble and tap to fence it in. **The wire runs across your aim.** Hatched chalk shows the side that will ring. If you're inside, step out. Dash through a glowing boundary for a second strike.

| Night | Where | Who is waiting |
|---|---|---|
| 1 Piano, five stops | The soundboard, the hammers, under the keys, the pedals, the concert stage | Marbles, bobbins, moths and dust bunnies; at the end the **Metronome** |
| 2 Ukulele, three | The koa top, the pegs, the soundhole | Hermits, geckos and a puffer; at the end **Old Conch** |
| 3 Shamisen, three | The drum, the plectrum, the flower path | Tops, umbrellas and fans; at the end the **Lion** |
| 4 Hollow Body, three | The cutaway, the trapeze, the shag carpet | Valves, dice and jacks; at the end the **Amp** |
| 5 Fiddle, three | The top, the scroll in the ice, the open case under the northern lights | Nutcrackers, mittens and snowmen; at the end the **Cuckoo** |

Every stop has a floor of its own shape, four encounters, and one thing the floor itself does: hammers come down, the tide comes in, the ice freezes. It is as hard on them as on you. Win a night and the next one opens; add `?open` to the local address to open everything.

**Win the floor** in the dividing rounds, such as Split the Keys and Curtain Call. Tap to send a wire across the room. A rolling marble can break it before both ends land. Time the cut just after the marbles pass. The arrow estimates how much ground you’ll have if the wire holds. Empty ground turns to brass and stays yours for the round, even when an old wire disappears. You can stand there and fire back into the live side.

Reach **70%** each round. The next round gives you a clean floor, one more marble and one point of health back, up to full. Win the last round to bank a shield against one hit. Each round pays 700 points, plus 25 per whole percentage point above 70. Keep the marbles together for an extra 250 per marble after the first in your most crowded pocket. Three together at 74% pays 1,300.

**Trap streaks** pay 200 points each times your multiplier, up to ×5 until you take damage. Other ordinary finishes pay 100. Beating the Metronome adds 2,000. Each trap finish also charges Overdrive. The next loaded throw deals double damage and pierces. Empty releases keep the charge.

From the second stop on, losing offers an area retry with fresh health and score. The Stages menu remembers each stop you reach. Full runs keep separate records. Win a night to unlock its Encore on that menu, which keeps remixing the cast.

**The Road** opens when the piano is won. Nine stops drawn from every instrument, a different nine each time, with creatures who have never met before. After each stop three brass parts lie on the floor. Walk over one and it is on your reel until the run ends: wires that go bang when they break, a dash that leaves a wire behind it, sixteen more. One of the five great ones waits at the ninth stop. Beat it and you may go round again, harder, with everything you wear. Today’s road is the same for everybody.

**Études** are little pieces, eight to an instrument, each a puzzle with three stars. When you are stuck, ask to hear it played.

**[Listen to the CC0 audio](audio/README.md)**. Download the game effects, compare the wire models or [play the six-effect pack](docs/recorded-takes.md) in a seeded encounter.

## How it is made

- **Rules** (`src/sim`): plain data at 60 ticks a second, seeded, no graphics.
- **Room** (`blender/room.py`): modelled in Blender from code and path traced from exactly where the game's camera stands. The renderer projects that photograph back onto the same geometry, so live wire, metal and shadow sit inside it.
- **Characters** (`blender/characters.py`): modelled from code, with paint, wear and dents packed into `assets/`. The Bobbin, Fork and Bell use procedural rigs in `src/view/characters/piano/workbench-model.js`.
- **Picture** (`src/view`): three.js. **Sound** (`src/audio`): every string, knock and note is synthesized. The wires you play are worked out live as steel under tension (`src/audio/physical`): where you hold one, how far you draw it and what hits it all change what you hear. String length sets pitch, and every instrument has its own scale on D.

Normal play uses the bundled artwork and computes the sounds. The optional listening studies include CC0 instrument samples. [`docs/architecture.md`](docs/architecture.md) has the map of the code, the rules, and the shape of the state; [`blender/README.md`](blender/README.md) says how the art is made.

## Checks and tools

```bash
npm test
```

Replays whole games tick for tick, tries every promise the rules make to a player's hands, plays the fights at several levels of skill, listens to the wires, then drives the real page with a keyboard and mouse. About three minutes. Name a group or a test to run only that: `node tests/run.mjs creatures`, `node tests/run.mjs places tricks` The groups are the folders of `tests/`.

Only the parts that open the page need anything installed (Node 22, and once: `npm install -g playwright && npx playwright install chromium`). Films need `ffmpeg` too.

```bash
node tools/check-tour.mjs 12 0.85
```

Compare each encounter from a fresh start with the full tour on Gentle, Firm and Fierce. Add `--details` for individual seeds. Timings include pauses on impact.

Run `node tools/check-tour.mjs 30 0.85 --territory` to time just the two floor challenges from their announcements through the last successful cut. Try skill `0.35` for a less accurate bot.

```bash
npm run benchmark -- cpu
```

Script time, garbage, draw calls and late shaders (`cpu`, `heap`, `gpu`, `warm`).

```bash
node tools/film.mjs demo.mp4 --seed 8 --title 4 --sound demo.wav
```

Films a bot's run frame by frame, however slow the machine (`tools/render-audio.mjs` makes the matching sound).

three.js is MIT licensed (`vendor/THREE-LICENSE`). Lettering is Marcellus and Alegreya Sans, both under the SIL Open Font License.
