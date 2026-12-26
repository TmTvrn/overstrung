/* The charms: when one falls out of a trap, that you can reach it, and that each does what it says and then stops. */
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { CHARMS, LASTS, LIFE } from '../../src/sim/charms.js';
import { trapSize } from '../../src/sim/strings/spaces.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { shoot } from '../../src/sim/shoot.js';
import { TUNE } from '../../src/sim/tuning.js';

const still = { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false };
function room({ hp } = {}) {
  const W = createWorld({ seed: 5, wave: 4 });
  for (let i = 0; i < 90; i++) step(W, still);
  W.enemies.length = 0;
  W.shots.length = 0;
  W.player.x = 0;
  W.player.z = 3;
  W.player.safe = 0;
  if (hp) W.player.hp = hp;
  return W;
}
const give = (W, kind) => W.charms.push({ id: W.id++, kind, x: 0, z: 3, vx: 0, vz: 0, r: 0.6, age: 1 });
function run(W, ticks, each = () => {}) {
  const seen = {};
  for (let i = 0; i < ticks; i++) {
    step(W, still);
    for (const e of W.events) seen[e.type] = (seen[e.type] || 0) + 1;
    each(i);
  }
  return seen;
}
const thimble = (W, x, z) => {
  const f = spawnEnemy(W, 'thimble', x, z);
  f.enter = 0;
  f.ghost = false;
  return f;
};

{
  const W = room();
  const f = thimble(W, -5, 0);
  run(W, 30);
  give(W, 'fermata');
  step(W, still);
  assert.equal(W.playing.fermata, LASTS.fermata);
  const at = [f.x, f.z];
  shoot(W, 4, 3, Math.PI, 5);
  const q = W.shots[0];
  run(W, 60);
  assert.deepEqual([f.x, f.z], at, 'nobody moves');
  assert.equal(q.x, 4, 'nor does what they threw');
  const seen = run(W, 180);
  assert.equal(seen.charmOver, 1);
  assert(f.x !== at[0] || f.z !== at[1], 'and then they do');
}
{
  const W = room();
  give(W, 'dacapo');
  thimble(W, 7, 3);
  shoot(W, 5, 3, Math.PI, 8);
  const hp = W.player.hp;
  let turned = 0;
  run(W, 60, () => (turned += W.events.filter(e => e.type === 'charmTurns').length));
  assert(turned >= 1 && W.player.hp === hp, 'a shot turns back');
}
{
  const W = room();
  assert.equal(trapSize(W), TUNE.tuned);
  give(W, 'forte');
  step(W, still);
  assert(trapSize(W) > TUNE.tuned * 1.5);
  run(W, 60 * LASTS.forte + 60, () => (W.player.hp = 5));
  assert.equal(trapSize(W), TUNE.tuned);
}
{
  const hurt = room({ hp: 2 });
  give(hurt, 'coda');
  step(hurt, still);
  assert.equal(hurt.player.hp, 3);
  const whole = room();
  whole.player.hp = whole.player.maxHp;
  whole.shield = false;
  give(whole, 'coda');
  step(whole, still);
  assert.equal(whole.shield, true);
}
{
  const W = room();
  give(W, 'marcato');
  step(W, still);
  assert.equal(W.marcato, 6);
  thimble(W, -8, -4); // or the wave would be over
  for (let i = 0; i < 90; i++) step(W, { ...still, fire: true });
  assert(W.shots.filter(q => q.held).length >= 6, 'six of lead in the hand');
  assert.equal(W.marcato, 0);
  let count = 0;
  for (let i = 0; i < 10; i++) {
    step(W, still);
    for (const e of W.events) if (e.type === 'loose') count = e.count;
  }
  assert(count >= 6, 'and all of it is thrown');
}
{
  // Left alone, it goes.
  const W = room();
  give(W, 'forte');
  W.charms[0].x = -7;
  thimble(W, 8, -4);
  let lost = 0;
  for (let i = 0; i < 60 * LIFE && !lost; i++) {
    W.player.x = 7;
    W.player.hp = 5;
    step(W, still);
    lost += W.events.filter(e => e.type === 'charmLost').length;
  }
  assert(lost === 1 && !W.charms.length);
}
assert.equal(new Set(CHARMS).size, 5);
console.log('PASS five charms, what each does, and for how long');
