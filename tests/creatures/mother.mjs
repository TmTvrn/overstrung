// node tests/creatures/mother.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { createString } from '../../src/sim/strings/wire.js';
import { depthInside } from '../../src/shared/arena.js';

/** Her own floor, with her at one end of it, about to breathe in. */
function floor(mode = 'aim') {
  const W = createWorld({ wave: 15, seed: 3 });
  step(W, { mx: 0, mz: 0, aim: 0 });
  W.script.wait = 1e9;
  W.place.shown = true;
  W.place.wait = 1e9; // and nobody at the pedal
  W.strings.length = 0;
  W.player.safe = 0;
  Object.assign(W.player, { x: 1, z: 0, hp: 9, maxHp: 9 });
  const f = spawnEnemy(W, 'mother', -7, 0);
  Object.assign(f, { enter: 0, ghost: false, mode, modeT: 0, wait: 1e9 });
  return { W, f };
}
const tick = (W, input = {}) => {
  step(W, { mx: 0, mz: 0, aim: 0, fire: false, dash: false, ...input });
  return W.events;
};
const run = (W, n, seen = () => {}) => {
  for (let i = 0; i < n; i++) tick(W).forEach(seen);
};
function lay(W, x, aim = 0) {
  const s = createString(W, x, 0, aim);
  s.mode = 'set';
  W.strings.push(s);
  W.dirty = true;
  return s;
}
function young(W, x, z) {
  const kid = spawnEnemy(W, 'bunny', x, z);
  return Object.assign(kid, { size: 1, r: 0.95, enter: 0, ghost: false, wait: 1e9 });
}

// She draws you in, and it hurts to arrive. A wire between you, or one in your hands, and she can't.
{
  const { W } = floor();
  run(W, 50);
  assert.equal(W.player.x, 1, 'the warning does nothing');
  run(W, 150);
  assert(W.player.x < -0.5, `drawn in, to ${W.player.x.toFixed(1)}`);
}
{
  const { W, f } = floor();
  W.player.x = -3;
  let hurt = 0;
  run(W, 240, e => (hurt += e.type === 'hurt'));
  assert.equal(hurt, 1, 'swallowed once a breath');
  assert(f.mode !== 'breathe');
}
{
  const { W } = floor();
  lay(W, -2);
  run(W, 240);
  assert.equal(W.player.x, 1, 'behind a wire there is no draught');
}
{
  const { W } = floor();
  run(W, 30);
  for (let i = 0; i < 200; i++) tick(W, { fire: true });
  assert.equal(W.player.mode, 'hold');
  assert(Math.abs(W.player.x - 1) < 0.2, 'you can hold on');
}

// A young one goes back on, but only one, and none that a wire keeps from her.
{
  const { W, f } = floor();
  W.player.safe = 1e9;
  f.hp = 1;
  young(W, -3.5, 0);
  young(W, -3.5, 2);
  let eaten = 0;
  const count = e => (eaten += e.type === 'eaten');
  run(W, 260, count);
  assert.deepEqual([eaten, f.hp], [1, 2]);
  Object.assign(f, { mode: 'aim', modeT: 0 });
  run(W, 260, count);
  assert.deepEqual([eaten, f.hp], [1, 2], 'one helping is all she gets');
}
{
  const { W, f } = floor();
  W.player.safe = 1e9;
  f.hp = 1;
  lay(W, -4);
  const kid = young(W, -2.5, 0);
  run(W, 260);
  assert(!kid.dead && f.hp === 1, 'the wire starves her');
}

// Shots only knock dust out of her, but down her throat one makes her choke.
{
  const { W, f } = floor('walk');
  for (let i = 0; i < 12; i++) {
    hitEnemy(W, f, 9, 0, 'shot');
    run(W, 80);
  }
  const kids = W.enemies.filter(o => o.kind === 'bunny').length;
  assert.equal(f.hp, 3);
  assert(kids > 1 && kids <= 4, `${kids} young, and no more`);
  Object.assign(f, { mode: 'breathe', modeT: 0 });
  hitEnemy(W, f, 1, 0, 'shot');
  assert.equal(f.mode, 'choke');
}

// Three traps. Each of the first two takes a layer, and she goes over the wire to the other end.
{
  const { W, f } = floor('walk');
  W.player.safe = 1e9;
  let vaults = 0;
  for (let layer = 3; layer; layer--) {
    const side = Math.sign(f.x);
    W.player.x = -side * 3;
    Object.assign(f, { x: side * 11, z: 5, vx: 0, vz: 0, mode: 'pant', modeT: 0 });
    for (const o of W.enemies) if (o.kind === 'bunny') o.dead = true;
    W.strings.length = 0;
    const s = lay(W, side * 9.2);
    const was = f.r;
    run(W, 40); // it holds its breath before it rings
    assert.equal(f.hp, layer - 1, `trap ${4 - layer}`);
    if (layer === 1) break;
    run(W, 240, e => (vaults += e.type === 'vault'));
    assert(f.r < was, 'smaller');
    assert.equal(Math.sign(f.x), -side, 'at the other end');
    assert(!f.ghost && depthInside(f.x, f.z) > f.r - 0.05);
    const left = W.enemies.filter(o => o.kind === 'bunny');
    assert.equal(left.length, 2);
    assert(
      left.every(o => o.x * side > s.a[0] * side),
      'her young are still shut in',
    );
  }
  assert.equal(vaults, 2);
  run(W, 30);
  assert.equal(W.enemies.length, 0, 'and with her goes the family');
}
console.log('PASS the draught, the young, the choke and three layers');
