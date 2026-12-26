// node tests/creatures/workbench.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/world.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { createString } from '../../src/sim/strings/wire.js';

function floor(level = 'true') {
  const W = createWorld({ wave: 1, level });
  W.script.wait = 999;
  W.player.safe = 0;
  W.tally.chords = 1; // not the first trap of the night, which is given longer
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

for (const level of ['gentle', 'true', 'fierce']) {
  for (const kind of ['fork', 'bobbin', 'bell']) {
    const W = floor(level);
    const f = spawnEnemy(W, kind, 0, -4);
    const bursts = [];
    const times = [];
    const hp = W.player.hp;
    for (let i = 0; i < 480 && bursts.length < 2; i++) {
      for (const e of tick(W)) {
        if (e.type !== 'spit') continue;
        const volley = W.shots.filter(q => q.from === f.id && q.age < 0.02);
        times.push(W.t);
        bursts.push(volley.map(q => q.ammo || 'lead'));
        if (kind === 'fork') {
          const [a, b] = volley;
          assert(a.x * b.x < 0 && a.vx === b.vx && a.vz === b.vz, 'two parallel lanes');
        }
      }
    }
    if (kind === 'fork') {
      assert.deepEqual(bursts, [
        ['bolt', 'bolt'],
        ['bolt', 'bolt'],
      ]);
      assert.equal(W.player.hp, hp, 'standing between the tines is safe through the first volley');
    } else if (kind === 'bobbin') {
      assert.deepEqual(bursts, [['gear'], ['gear']]);
      assert(Math.abs(times[1] - times[0] - 0.29) < 1 / 60, 'second tooth follows within a tick of its cue');
    } else assert.deepEqual(bursts, [Array(5).fill('lead'), ['bolt']]);
  }

  for (const kind of ['bobbin', 'fork', 'bell']) {
    const W = floor(level);
    const f = spawnEnemy(W, kind, -10.2, 2);
    f.ghost = false;
    f.enter = 0;
    W.player.x = -7;
    if (kind === 'bell') assert.equal(hitEnemy(W, f, 6, Math.PI, 'shot'), false);
    stand(W, -8.6);
    assert(tick(W).some(e => e.type === 'shut'));
    const rang = [];
    for (let i = 0; i < 9; i++) rang.push(...tick(W));
    assert(rang.some(e => e.type === 'chord' && e.cause === 'close'));
    if (kind === 'bell') {
      assert.equal(f.hp, 1);
      const events = [];
      for (let i = 0; i < 20; i++) events.push(...tick(W, { dash: i === 0, mx: -1 }));
      assert(!f.dead, 'the Bell needs another trap');
      assert(
        rang.concat(events).some(e => e.type === 'service'),
        'rung, it rings',
      );
      for (let i = 0; i < 60; i++) tick(W);
      assert(!f.ghost && f.x > -7, 'over the wire and away');
      assert.deepEqual(
        W.enemies.filter(o => o !== f).map(o => o.kind),
        ['thimble', 'bobbin'],
        'and somebody has come',
      );
      hitEnemy(W, f, 2, 0, 'chord');
      assert(!W.events.some(e => e.type === 'service'), 'once');
    }
    assert(f.dead, kind + ' fell to the trap');
  }
}

// The Pincushion puffs twice and goes up over the wire with the second. If it comes down in a trap left standing empty, that is that.
{
  const W = floor();
  const f = spawnEnemy(W, 'cushion', 0, 0);
  Object.assign(f, { ghost: false, enter: 0 });
  W.player.x = -4;
  W.player.safe = 1e9;
  stand(W, -8.6);
  const heard = [];
  for (let i = 0; i < 1500 && !heard.some(e => e.type === 'boing'); i++) heard.push(...tick(W));
  assert.equal(heard.filter(e => e.type === 'puff').length, 2);
  assert(f.ghost, 'nothing touches it up there');
  Object.assign(f, { toX: -10.4, toZ: 0 });
  for (let i = 0; i < 70 && !f.dead; i++) heard.push(...tick(W));
  assert(f.dead && heard.some(e => e.type === 'shut'));
}

// Scissors come alone first, a wave before their champion does.
{
  const first = createWorld({ wave: 13 });
  for (let i = 0; i < 200 && !first.enemies.length; i++) tick(first);
  assert.deepEqual(
    first.enemies.map(f => [f.kind, !!f.champion]),
    [['scissors', false]],
  );
  const pair = createWorld({ wave: 14 });
  for (let i = 0; i < 200 && !pair.enemies.length; i++) tick(pair);
  assert(pair.enemies.some(f => f.kind === 'scissors' && f.champion));
  assert(pair.enemies.some(f => f.kind === 'bell'));
}

// Both pairs see nearby bait and a trapped bell. Only the champion turns
// its back on the player and shoots down the line it cuts.
for (const champion of [true, false]) {
  const W = floor();
  const bell = spawnEnemy(W, 'bell', -10.3, 1);
  const shears = spawnEnemy(W, 'scissors', -6.6, 1);
  for (const f of [bell, shears]) Object.assign(f, { enter: 0, ghost: false });
  Object.assign(shears, { champion, face: Math.PI });
  Object.assign(W.player, { x: -4.3, z: 1 });
  const s = stand(W, -8.6);
  for (let i = 0; i < 9; i++) tick(W);
  assert.equal(shears.forYou, !champion);
  W.player.x = 1;
  for (let i = 0; i < 210 && !s.cut; i++) tick(W);
  assert(s.cut, 'wire severed');
  const gears = W.shots.filter(q => q.ammo === 'gear');
  assert.equal(gears.length, champion ? 2 : 0);
  if (champion) {
    assert(gears[0].vz * gears[1].vz < 0);
    assert(gears.every(q => Math.abs(q.vx) < 1e-6 && q.from === shears.id));
  }
}

console.log('Workbench foes, Bell trap and champion shears passed');
