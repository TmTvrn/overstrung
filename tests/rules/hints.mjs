// node tests/rules/hints.mjs
import assert from 'node:assert/strict';
import { Hints } from '../../src/ui/hud/hints.js';
import { TEXT } from '../../src/ui/words/index.js';

function desk(veteran = true) {
  const known = new Set(veteran ? ['move', 'hold', 'dash'] : []);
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
// The first lessons come one after another, whatever else is going on, and nothing is said twice within the minute.
{
  const { F, hints, known, run } = desk(false);
  Object.assign(F, { wave: 1, offered: 1, overdrive: true, charms: [{}] });
  F.player.vx = 0;
  F.enemies[0].kind = 'thimble';
  const { move, hold, catch: caught } = TEXT.hints;
  assert.deepEqual(run(20)[0][0], move, 'first of all, to move');
  F.player.vx = 9;
  run(90);
  F.offered = 0;
  assert.equal(run(400).at(-1)[0], hold);
  known.add('hold');
  known.add('trap');
  F.shots.push({ x: 1, z: 0, held: 0, mine: false });
  assert.equal(run(1200).at(-1)[0], caught, 'and neither the charm nor the loaded throw has got in between');
  F.shots.length = 0;
  run(400);
  F.shots.push({ x: 1, z: 0, held: 0, mine: false });
  assert.equal(run(60 * 20).length, 0, 'said once, it is not said again at once');
  assert.equal(hints.told.charm, undefined);
  known.add('catch');
  known.add('loose');
  assert.equal(run(400)[0][0], TEXT.hints.charm);
}
console.log('PASS what cannot wait is said at once');
