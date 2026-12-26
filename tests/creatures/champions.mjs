// node tests/creatures/champions.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/world.js';
import { DT } from '../../src/sim/tuning.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { createString } from '../../src/sim/strings/wire.js';
import { ENEMIES } from '../../src/sim/enemies/registry.js';
import { hitEnemy } from '../../src/sim/combat.js';

function duel(kind, level, champion = true) {
  const W = createWorld({ wave: 1, level });
  W.script.wait = 999;
  W.player.safe = 0;
  const f = spawnEnemy(W, kind, 0, -4);
  if (champion) {
    f.champion = true;
    ENEMIES[kind].crown?.(W, f);
  }
  assert.equal(f.hp, 4);
  return { W, f };
}

function tick(W, mx = 0) {
  step(W, { mx, mz: 0, aim: -Math.PI / 2, fire: false, dash: false });
  return W.events.some(e => e.type === 'spit');
}

function sweep(level, champion) {
  const { W, f } = duel('thimble', level, champion);
  const bearings = [];
  let aimed;
  let first;
  for (let i = 0; i < 300; i++) {
    const fired = tick(W);
    if (f.mode === 'aim') aimed ??= W.t;
    if (fired) {
      first ??= W.t;
      const event = W.events.find(e => e.type === 'spit');
      const shot = W.shots.find(q => q.age === DT && q.from === f.id);
      assert(shot && !shot.mine);
      bearings.push(Math.atan2(shot.vz, shot.vx));
      if (champion) assert(Math.abs(event.dir - bearings.at(-1)) < 1e-5);
    }
    if (first && f.mode !== 'spit') break;
  }
  if (!champion) {
    assert.equal(bearings.length, 3);
    assert.equal(f.mode, 'walk');
    return;
  }
  assert(first - aimed >= 0.98 * W.rules.tell, 'warn before the sweep');
  assert.equal(bearings.length, 5);
  const gap = bearings[1] - bearings[0];
  assert(Math.abs(gap) > 0.2);
  for (let i = 1; i < bearings.length; i++) assert(Math.abs(bearings[i] - bearings[i - 1] - gap) < 1e-5);
  assert.equal(f.mode, 'reel');
  const { x, z } = f;
  for (let i = 0; i < 45; i++) assert(!tick(W));
  assert.equal(f.mode, 'reel', 'time to close the trap');
  assert(Math.hypot(f.x - x, f.z - z) > 1, 'the last kick knocks the cup back');
}

function lane(level, dodge) {
  const { W, f } = duel('fork', level);
  const hp = W.player.hp;
  let first;
  let second;
  let warning = 0;
  let past = false;
  for (let i = 0; i < 320; i++) {
    const fired = tick(W, past && dodge && W.player.x < 1 ? 1 : 0);
    if (f.mode === 'spit' && !f.second) warning = Math.max(warning, f.pinch);
    if (fired) {
      const shots = W.shots.filter(q => q.age === DT && q.from === f.id);
      assert(shots.every(q => q.ammo === 'bolt'));
      if (!first) {
        first = W.t;
        assert.equal(shots.length, 2);
        assert(shots[0].x * shots[1].x < 0);
      } else {
        second = W.t;
        assert.equal(shots.length, 1);
        assert(Math.abs(shots[0].vx) < 1e-5, 'the fork cannot retarget the closing shot');
      }
    }
    if (!past && W.shots.some(q => q.z > W.player.z + 0.5)) {
      assert.equal(W.player.hp, hp, 'the first pair leaves the middle open');
      past = true;
    }
    if (second && W.t - second > 1) break;
  }
  assert(past && warning >= 0.99, 'the tines meet before the centre bolt');
  assert(Math.abs(second - first - 0.86 * W.rules.tell) < DT + 1e-6);
  assert.equal(W.player.hp, dodge ? hp : hp - 1);
}

for (const level of ['gentle', 'true', 'fierce']) {
  sweep(level, false);
  sweep(level, true);
  lane(level, false);
  lane(level, true);
  for (const kind of ['thimble', 'fork']) {
    const { W, f } = duel(kind, level);
    for (let i = 0; i < 250 && f.mode !== 'spit'; i++) tick(W);
    assert.equal(f.mode, 'spit');
    hitEnemy(W, f, 1, 0, 'shot');
    assert.equal(f.mode, 'reel');
    for (let i = 0; i < 65; i++) assert(!tick(W), 'a hit cancels the follow-up');

    const trap = duel(kind, level);
    Object.assign(trap.f, { x: -10.2, z: 1, enter: 0, ghost: false });
    const wire = createString(trap.W, -8.6, 0, 0);
    wire.mode = 'set';
    trap.W.strings.push(wire);
    trap.W.dirty = true;
    trap.W.tally.chords = 1;
    const heard = [];
    for (let i = 0; i < 20; i++) {
      tick(trap.W);
      heard.push(...trap.W.events);
    }
    if (kind === 'thimble') {
      // There is another in it, and in that one the last.
      assert(heard.some(e => e.type === 'die' && e.by === 'chord' && e.enemy === trap.f.id));
      let captain = trap.f;
      for (const nest of [1, 0]) {
        captain = trap.W.enemies.find(o => o.champion && !o.dead);
        assert.equal(captain.nest, nest);
        assert(captain.ghost && captain.mode === 'vault', 'out over the wire');
        for (let i = 0; i < 60; i++) tick(trap.W);
        assert(!captain.ghost && captain.x > -8.6, 'and well clear of the trap');
        hitEnemy(trap.W, captain, 9, 0, 'chord');
        assert(captain.dead);
      }
      assert(!trap.W.enemies.some(o => o.champion && !o.dead), 'three, and no more');
    } else {
      assert(!trap.f.dead, 'the Conductor has a second movement');
      assert(heard.some(e => e.type === 'movement') && heard.some(e => e.type === 'vault'));
      for (let i = 0; i < 60; i++) tick(trap.W);
      assert.equal(trap.f.hp, trap.f.maxHp);
      const bars = [];
      for (let i = 0; i < 700 && bars.length < 4; i++)
        if (tick(trap.W)) bars.push([trap.W.shots.filter(q => q.age === DT && q.from === trap.f.id).length, trap.W.t]);
      assert.deepEqual(
        bars.map(b => b[0]),
        [2, 1, 2, 1],
        'the same two bars, twice',
      );
      assert(bars[2][1] - bars[1][1] < 1.1, 'straight away');
      hitEnemy(trap.W, trap.f, 2, 0, 'chord');
      assert(trap.f.dead, 'and that is the end of the piece');
    }
  }
}

// Check actual tour groups as well as the isolated patterns. Let both
// champions play through one full attack in the Duet.
for (const [wave, cast] of [
  [4, ['thimble']],
  [12, ['fork']],
  [18, ['thimble', 'fork']],
]) {
  const W = createWorld({ wave: wave - 1 });
  for (let i = 0; i < 210 && !W.enemies.length; i++) tick(W);
  const champions = () => W.enemies.filter(f => f.champion).map(f => f.kind);
  assert.deepEqual(champions(), cast);
  const attacks = { thimble: 0, fork: 0 };
  for (let i = 0; i < 420; i++) {
    if (tick(W)) {
      for (const e of W.events) {
        if (e.type === 'spit') attacks[W.enemies.find(f => f.id === e.enemy).kind]++;
      }
    }
  }
  if (cast.includes('thimble')) assert(attacks.thimble >= 5);
  if (cast.includes('fork')) assert(attacks.fork >= 2);
}

// A trap closes on one thimble, and the others pull their cups down over their pins. Lead only sends them sliding.
{
  const { W, f } = duel('thimble', 'true', false);
  const friend = spawnEnemy(W, 'thimble', 6, 0);
  for (const o of [f, friend]) Object.assign(o, { enter: 0, ghost: false });
  hitEnemy(W, f, 4, 0, 'shot');
  tick(W);
  assert.notEqual(friend.mode, 'duck', 'a throw does not frighten it');
  const third = spawnEnemy(W, 'thimble', -10.4, 0);
  Object.assign(third, { enter: 0, ghost: false });
  const wire = createString(W, -8.6, 0, 0);
  wire.mode = 'set';
  W.strings.push(wire);
  W.dirty = true;
  W.tally.chords = 1;
  for (let i = 0; i < 16; i++) tick(W);
  assert(third.dead);
  assert.equal(friend.mode, 'duck');
  assert.equal(hitEnemy(W, friend, 2, 0, 'shot'), false, 'nothing to hit but cup');
  for (let i = 0; i < 70; i++) tick(W);
  assert.equal(friend.mode, 'walk', 'and it looks out again');
  assert.equal(hitEnemy(W, friend, 2, 0, 'shot'), true);
}

console.log('Champion sweeps, delayed bolts, interruptions and traps passed');
