// node tests/creatures/cymbal.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/world.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { createString } from '../../src/sim/strings/wire.js';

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
function stand(W, x) {
  const s = createString(W, x, 0, 0);
  s.mode = 'set';
  W.strings.push(s);
  W.dirty = true;
  return s;
}
function until(W, f, mode, most = 900) {
  for (let i = 0; i < most; i++) {
    if (f.mode === mode) return i;
    tick(W);
  }
  assert.fail(`never came to ${mode}, from ${f.mode}`);
}
const settle = (W, n) => {
  for (let i = 0; i < n; i++) tick(W);
};

for (const level of ['gentle', 'true', 'fierce']) {
  // In the open the ring finds you, after a fair warning. Behind a wire it does not, and the wire sings.
  for (const wire of [false, true]) {
    const W = floor(level);
    W.player.x = -8;
    W.player.z = 0;
    const s = wire && stand(W, -5);
    const f = spawnEnemy(W, 'cymbal', 2, 0);
    const hp = W.player.hp;
    until(W, f, 'aim');
    const warned = until(W, f, 'crash');
    assert(warned / 60 >= 0.7 * 1.35 * W.rules.tell - 0.05, `${warned} ticks on ${level}`);
    let sang = false;
    for (let i = 0; i < 90; i++) if (tick(W).some(e => e.type === 'pluck' && e.string === s?.id)) sang = true;
    assert.equal(hp - W.player.hp, wire ? 0 : 1, `${level}, ${wire ? 'behind a wire' : 'in the open'}`);
    if (wire) assert(sang);
  }
  // A wire behind you is no shelter.
  {
    const W = floor(level);
    W.player.x = -8;
    W.player.z = 0;
    stand(W, -8.4);
    const f = spawnEnemy(W, 'cymbal', 0, 0);
    const hp = W.player.hp;
    until(W, f, 'crash');
    for (let i = 0; i < 90; i++) tick(W);
    assert.equal(W.player.hp, hp - 1);
  }
  // A dash goes through it.
  {
    const W = floor(level);
    W.player.x = -8;
    W.player.z = 0;
    const f = spawnEnemy(W, 'cymbal', 0, 0);
    const hp = W.player.hp;
    until(W, f, 'crash');
    let gone = false;
    for (let i = 0; i < 90; i++) {
      const near = Math.hypot(W.player.x - f.ringX, W.player.z - f.ringZ) - f.ring < 1.6;
      tick(W, near && !gone ? { dash: true, mx: 1 } : {});
      gone ||= near;
    }
    assert(gone);
    assert.equal(W.player.hp, hp);
  }
}
// Shut, it takes no harm. Open, it does, and a blow while it opens stops the crash. A trap finishes it either way.
{
  const W = floor();
  W.player.safe = 1e9;
  const f = spawnEnemy(W, 'cymbal', 2, -2);
  until(W, f, 'walk');
  settle(W, 60);
  assert.equal(f.mode, 'walk');
  assert(!hitEnemy(W, f, 2, 0, 'shot'));
  until(W, f, 'aim');
  settle(W, 20);
  assert(hitEnemy(W, f, 1, 0, 'shot'));
  settle(W, 8);
  assert.equal(f.mode, 'reel');
  assert.equal(f.ring, 0);
  until(W, f, 'walk');
  hitEnemy(W, f, 2, 0, 'chord');
  assert(f.dead);
}
console.log('PASS cymbals: a wire breaks the ring, a dash goes through it, and an open mouth can be stopped');
