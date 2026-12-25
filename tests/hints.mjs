// node tests/hints.mjs
import assert from 'node:assert/strict';
import { Hints } from '../src/ui/hud/hints.js';
import { TEXT } from '../src/ui/text.js';

function desk() {
  const known = new Set();
  const line = { want: 0, shown: 0, words: '', write: words => (line.words = words) };
  const records = { taught: n => known.has(n), teach: n => known.add(n), forget: () => known.clear() };
  const hints = new Hints(line, records, () => ({ fire: '{fire}', dash: '{dash}', move: '{move}' }));
  const F = {
    t: 10,
    wave: 8,
    heard: [],
    cells: [],
    shots: [],
    strings: [],
    enemies: [{ id: 1, kind: 'bell', born: 0 }],
    player: { x: 0, z: 0, vx: 9, vz: 0, mode: 'free', draw: 0, safe: 0 },
    offered: 0,
  };
  /** So many pictures, and when in them each line was first up. */
  const run = n => {
    const said = [];
    for (let i = 0; i < n; i++) {
      hints.update(F, 1 / 60, true);
      line.shown += Math.sign(line.want - line.shown) * 0.125; // it takes a moment to fade, as on the screen
      if (line.want && said.at(-1)?.[0] !== line.words) said.push([line.words, i]);
    }
    return said;
  };
  return { F, hints, known, run };
}
const { bell, ring, loose, trap } = TEXT.hints;

// What can be done only now doesn't wait for what can be done at any time, nor for the rest between two hints.
for (const [words, happens] of [
  [ring, F => F.cells.push({ tuned: true, sprung: true, enemies: [1] })],
  [trap, F => (F.offered = 1)],
  [
    loose,
    F => {
      Object.assign(F.player, { mode: 'hold', string: 5 });
      F.strings.push({ id: 5, loads: 1 });
    },
  ],
]) {
  const { F, run } = desk();
  run(1);
  assert.equal(run(30)[0][0], bell);
  happens(F);
  const said = run(60);
  assert.equal(said.at(-1)[0], words);
  assert(said.at(-1)[1] < 25, `${words}: up in ${said.at(-1)[1]} pictures`);

  const quiet = desk();
  quiet.run(60);
  quiet.F.enemies.length = 0;
  quiet.run(70);
  assert.equal(quiet.hints.now, null);
  happens(quiet.F);
  assert.equal(quiet.run(30)[0]?.[0], words);
}
// Something cut short hasn't been said, and two that can't wait don't push each other about.
{
  const { F, hints, run } = desk();
  run(28);
  F.cells.push({ tuned: true, sprung: true, enemies: [1] });
  F.offered = 1;
  assert.deepEqual(
    run(400)
      .map(([words]) => words)
      .filter(words => words !== bell),
    [ring],
  );
  assert.equal(hints.told.bell, 0);
  assert.equal(hints.told.ring, 1);
}
console.log('PASS what cannot wait is said at once');
