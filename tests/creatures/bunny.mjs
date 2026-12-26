// node tests/creatures/bunny.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/world.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { createString } from '../../src/sim/strings/wire.js';
import { keepIn } from '../../src/shared/arena.js';

function floor(level = 'true', seed = 1) {
  const W = createWorld({ wave: 1, level, seed });
  W.script.wait = 999;
  W.player.safe = 0;
  return W;
}
function tick(W, input = {}) {
  step(W, { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false, ...input });
  return W.events;
}
const run = (W, n) => {
  for (let i = 0; i < n; i++) tick(W);
};
const clearOfRim = ({ x, z, r }) => !keepIn({ x, z, r: r - 0.01 });
function stand(W, x) {
  const s = createString(W, x, 0, 0);
  s.mode = 'set';
  W.strings.push(s);
  W.dirty = true;
}

// Shot, one is two, two are four, and then there are none: seven in all.
{
  const W = floor();
  W.player.safe = 1e9;
  spawnEnemy(W, 'bunny', 0, -3);
  run(W, 60);
  const crowd = [];
  let gone = 0;
  while (W.enemies.length) {
    crowd.push(W.enemies.length);
    for (const f of W.enemies.slice()) if (hitEnemy(W, f, 1, 0, 'shot')) gone++;
    assert(!W.enemies.some(f => !f.dead && hitEnemy(W, f, 9, 0, 'shot')), 'the same shot does not meet the young');
    run(W, 40);
  }
  assert.deepEqual(crowd, [1, 2, 4]);
  assert.equal(gone, 7);
}
// Swept up in a trap, or with the floor, it leaves nothing.
for (const by of ['chord', 'territory']) {
  const W = floor();
  const f = spawnEnemy(W, 'bunny', 0, -3);
  run(W, 60);
  hitEnemy(W, f, 1, 0, by);
  run(W, 6); // the blow holds the floor still for three
  assert.equal(W.enemies.length, 0, by);
}
// It stays on its own side of a wire and inside the rim, whatever it is running from.
for (let seed = 1; seed <= 12; seed++) {
  const W = floor('fierce', seed);
  W.player.safe = 1e9;
  W.player.x = seed % 2 ? 5 : -8;
  stand(W, 0);
  const f = spawnEnemy(W, 'bunny', -5, -2);
  run(W, 60);
  hitEnemy(W, f, 1, seed, 'shot');
  for (let i = 0; i < 1800; i++) {
    tick(W);
    if (i === 60) for (const k of W.enemies.slice(0, 1)) hitEnemy(W, k, 1, 0, 'shot');
    for (const k of W.enemies) {
      assert(k.x < 0, `through the wire, seed ${seed}, tick ${i}`);
      assert(clearOfRim(k), `over the rim, seed ${seed}, tick ${i}`);
    }
  }
  assert.equal(W.enemies.length, 3);
}
// A big one jumps at you, and says so first. Stand still and it has you; the small ones never do.
for (const level of ['gentle', 'true', 'fierce']) {
  let caught = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const W = floor(level, seed);
    const f = spawnEnemy(W, 'bunny', W.player.x + 3, W.player.z - 3);
    let told = 0;
    for (let i = 0; i < 900 && !caught; i++) {
      told = f.pounce && f.mode === 'wind' ? told + 1 : f.mode === 'leap' ? told : 0;
      if (!tick(W).some(e => e.type === 'hurt')) continue;
      assert(told / 60 >= 0.65 * W.rules.tell, `warned for ${told} ticks on ${level}`);
      caught++;
    }
  }
  assert(caught, level);
}
{
  const W = floor('fierce');
  for (const x of [-2, 0, 2]) {
    const f = spawnEnemy(W, 'bunny', x, -3);
    f.size = 0;
    f.r = 0.65;
  }
  const hp = W.player.hp;
  run(W, 1800);
  assert.equal(W.player.hp, hp);
}
console.log('PASS a bunny splits, is swept up whole, keeps to its pen and warns before it jumps');
