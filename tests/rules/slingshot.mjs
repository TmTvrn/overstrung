// One real catch, then a release against stationary targets so every hit can be accounted for.
import assert from 'node:assert/strict';
import { createWorld, shoot } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { countEvents } from '../../src/sim/tally.js';
import { stepShots } from '../../src/sim/shots.js';
import { createString } from '../../src/sim/strings/wire.js';
import { releaseString } from '../../src/sim/strings/weapon.js';

function sling() {
  const W = createWorld({ wave: 1 });
  const s = createString(W, 0, 0, 0);
  s.mode = 'hold';
  W.strings.push(s);
  W.player.mode = 'hold';
  W.player.string = s.id;
  return { W, s };
}
function load(W, s, ammo) {
  const q = shoot(W, 0.5, 0, Math.PI, 12, { ammo });
  stepShots(W);
  assert.equal(q.held, s.id);
  assert.equal(W.events.at(-1).type, 'catch');
  assert.equal(W.events.at(-1).ammo, ammo);
  return q;
}
function target(W, x, z, kind = 'marble') {
  const f = spawnEnemy(W, kind, x, z);
  f.ghost = false;
  f.enter = 0;
  return f;
}
function fly(W, q, ticks) {
  for (let i = 0; i < ticks && !q.dead; i++) stepShots(W);
}
{
  const { W, s } = sling();
  const q = load(W, s, 'gear');
  const first = target(W, 3, 0);
  const next = target(W, 3, 3);
  const farther = target(W, 3, -4);
  releaseString(W, s);
  assert.ok(q.mine && !q.held);
  fly(W, q, 40);
  assert.equal(first.hp, first.maxHp - 1);
  assert.equal(next.hp, next.maxHp - 1);
  assert.equal(farther.hp, farther.maxHp);
  assert.equal(W.events.filter(e => e.type === 'ricochet').length, 1);
  assert.equal(W.tally.best, 2);
  assert.ok(q.dead);
}
{
  const { W, s } = sling();
  const q = load(W, s, 'bolt');
  const first = target(W, 3, 0);
  const near = target(W, 3, 3);
  const far = target(W, 3, 4);
  const cushion = target(W, 3, -3, 'cushion');
  const falling = spawnEnemy(W, 'marble', 3, 2);
  releaseString(W, s);
  fly(W, q, 30);
  assert.ok(q.dead);
  assert.equal(first.hp, first.maxHp - 1);
  assert.equal(near.hp, near.maxHp - 1);
  for (const f of [far, cushion, falling]) assert.equal(f.hp, f.maxHp);
  assert.equal(W.events.find(e => e.type === 'discharge').arcs.length, 2);
  assert.equal(W.tally.best, 2);
}
{
  const { W, s } = sling();
  assert.equal(W.overdrive, false);
  W.events.push({ type: 'die', by: 'shot' });
  countEvents(W);
  assert.equal(W.overdrive, false);
  W.events.length = 0;
  W.events.push({ type: 'die', by: 'chord' }, { type: 'die', by: 'chord' });
  countEvents(W);
  assert.equal(W.events.filter(e => e.type === 'charged').length, 1);
  releaseString(W, s);
  assert.ok(W.overdrive);
  s.mode = 'hold';
  const one = load(W, s, 'gear');
  const two = load(W, s, 'bolt');
  releaseString(W, s);
  assert.ok(one.charged && two.charged);
  assert.equal(W.overdrive, false);
  assert.equal(W.events.filter(e => e.type === 'overdrive').length, 1);
}
for (const ammo of [undefined, 'bolt']) {
  const { W, s } = sling();
  W.overdrive = true;
  const q = load(W, s, ammo);
  const first = target(W, 3, 0);
  const next = target(W, 6, 0);
  releaseString(W, s);
  fly(W, q, 45);
  for (const f of [first, next]) assert.equal(f.hp, f.maxHp - 2);
  assert.equal(W.tally.best, 2);
  assert.ok(q.mine && !q.dead && q.x > next.x);
}
console.log('PASS caught gears, bolt arcs, trap immunity, loaded overdrive and piercing');
