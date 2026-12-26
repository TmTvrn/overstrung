// The dividing floor can only be won by leaving enough ground empty.
import assert from 'node:assert/strict';
import { createWorld, step, DT, TUNE } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { stepEnemies } from '../../src/sim/enemies/index.js';
import { carryMarble } from '../../src/sim/enemies/piano/marble.js';
import { fireString, stepStrings } from '../../src/sim/strings/weapon.js';
import { createString } from '../../src/sim/strings/wire.js';
import { ringSpaces, stepSpaces } from '../../src/sim/strings/chords.js';
import { territory } from '../../src/sim/territory.js';
import { TrapPlan } from '../../src/view/effects/trap-plan.js';
import { GOAL } from '../../src/shared/tour.js';
import { FLOOR } from '../../src/shared/arena.js';
import { polygonArea, insidePolygon } from '../../src/shared/polygon.js';

function floor() {
  const W = createWorld({ wave: 1 });
  W.script.wait = 1e9;
  W.territory = true;
  W.round = W.rounds = 1;
  return W;
}
function marble(W, x, z) {
  return Object.assign(spawnEnemy(W, 'marble', x, z), { enter: 0, ghost: false });
}
function wall(W, x, z = 0, aim = 0) {
  const s = createString(W, x, z, aim);
  Object.assign(s, { mode: 'set', la: 1, lb: 1 });
  W.strings.push(s);
  W.dirty = true;
  stepSpaces(W);
  territory(W);
  return s;
}

{
  const W = floor();
  const f = marble(W, 0.62, 0);
  const s = wall(W, 0);
  Object.assign(f, { vx: -6, vz: 0, wait: 0 });
  stepEnemies(W);
  assert.ok(f.vx > 0 && f.mode === 'roll', 'a seated wire reflects the marble without a windup');
  assert.ok(!f.ghost && !f.shot && !W.shots.length && !s.loads);
  assert.equal(s.wear, 0);
  for (const by of ['arrow', 'shot', 'whip', 'chord']) assert.equal(hitEnemy(W, f, 100, 0, by), false);
  Object.assign(f, { mode: 'thrown', ghost: true, shot: 99 });
  carryMarble(W, f);
  assert.ok(!f.dead && !f.ghost && f.hp === f.maxHp, 'settling a spent throw cannot finish it');
}
{
  const W = floor();
  const left = marble(W, -10, 0);
  const right = marble(W, 9, 0);
  const wire = wall(W, -9);
  const pocket = W.cells.find(c => c.enemies.includes(left.id));
  assert.ok(pocket.area < TUNE.tuned && !pocket.tuned);
  ringSpaces(W, wire);
  assert.ok(!pocket.ring && !W.events.some(e => e.type === 'chord'), 'neither closing nor dashing rings the pocket');
  assert.equal(W.percent, 0, 'one marble in each half');
  assert.ok(!left.dead && !left.stun && !right.dead && !W.secured);
  wall(W, 7);
  assert.ok(W.secured && W.shield && W.percent >= GOAL);
  assert.ok(left.dead && right.dead);
  assert.deepEqual(
    W.events.filter(e => e.type === 'die').map(e => e.by),
    ['territory', 'territory'],
  );
}
console.log('PASS rebounds, immunity, occupied ground and shield');

{
  const W = floor();
  const f = marble(W, -10, 0);
  Object.assign(W.player, { x: 0, z: 0, aim: 0 });
  const press = { mx: 0, mz: 0, aim: 0, dash: false, fire: true };
  step(W, press);
  const first = W.strings[0];
  const ticks = Math.ceil(Math.max(first.A, first.B) / (DT * TUNE.fence));
  assert.ok(TUNE.fence < TUNE.wire);
  for (let i = 1; i < ticks - 1; i++) step(W, press);
  assert.equal(first.mode, 'fly');
  assert.equal(W.percent, 0);
  step(W, press);
  assert.ok(first.old && first.mode === 'set' && W.player.mode === 'free');
  assert.ok(W.percent > 0 && W.percent < GOAL);
  const banked = W.percent;
  step(W, { ...press, fire: false });
  step(W, { ...press, aim: Math.PI / 2 });
  assert.equal(W.strings[1].mode, 'fly', 'pressing again fires a fresh wire beside the last one');
  Object.assign(f, { x: -5, z: 0 });
  for (let tick = 0; tick < ticks; tick++) stepStrings(W);
  assert.ok(W.events.some(e => e.type === 'cut') && W.player.stagger > 0, 'glass breaks an unfinished fence');
  assert.equal(first.mode, 'set');
  assert.equal(W.percent, banked);
}
{
  const W = floor();
  fireString(W);
  spawnEnemy(W, 'marble', -9, 0);
  fireString(W);
  assert.equal(W.strings.length, 0, 'wait for all the glass to land');
}
console.log('PASS hook flight, no re-grab and interrupted fences');

{
  const W = floor();
  W.rounds = 2;
  const plan = new TrapPlan();
  const f = marble(W, -10, 0);
  marble(W, -10, 3);
  Object.assign(W.player, { x: -9, z: 0, aim: 0 });
  for (const o of W.enemies) Object.assign(o, { vx: 0, vz: 5 });
  plan.look(W);
  assert.equal(plan.on, 0, 'no trap hatch over indestructible glass');
  assert.ok(plan.forecast >= GOAL);
  const share = plan.forecast;
  f.vx = 5;
  plan.look(W);
  assert.equal(plan.forecast, null, 'a marble about to cross can spoil this cut');
  assert.equal(W.percent, 0, 'preview never awards ground');
  f.vx = 0;
  wall(W, -9);
  assert.equal(W.percent, share);
  assert.equal(W.shield, false, 'no new shield for an intermediate round');
  const claim = W.events.find(e => e.type === 'claimed');
  assert.deepEqual([claim.round, claim.rounds, claim.bunched], [1, 2, 2]);
}
{
  const W = floor();
  const plan = new TrapPlan();
  const f = marble(W, -10, 0);
  f.vx = f.vz = 0;
  const first = wall(W, 0);
  const ground = W.claimed[0];
  for (const z of [6, 5, 4, 3, 2]) {
    Object.assign(W.player, { x: -4, z, aim: Math.PI / 2 });
    const before = W.percent;
    plan.look(W);
    wall(W, -4, z, W.player.aim);
    assert.ok(W.claimed.includes(ground) && W.percent > before && !W.secured);
    assert.equal(W.percent, plan.forecast, 'a fourth or later wire keeps all banked ground');
  }
  assert.equal(first.mode, 'gone');
  assert.equal(W.strings.filter(s => s.mode === 'set').length, 5);
  const cells = W.cells;
  for (let i = 0; i < 20; i++) assert.equal(wall(W, 0).mode, 'gone');
  assert.equal(W.cells, cells, 'repeating a cut cannot build up walls or duplicate pockets');
  Object.assign(f, { x: -0.2, z: 0, vx: 5.4 });
  stepSpaces(W);
  assert.ok(f.x <= -0.59 && f.vx < 0, 'the first wall still turns glass back after the wire fades');
}
console.log('PASS forecasts, pocket bonus, bounded wires and permanent edges');

// Start at each real encounter. The only way through is one actual claim per round.
let repairs = 0;
for (const [wave, groups] of [
  [10, [2, 3, 4]],
  [17, [3, 4, 5]],
]) {
  for (let seed = 1; seed <= 16; seed++) {
    const W = createWorld({ seed, wave: wave - 1 });
    const bot = createBot({ seed, skill: 0.85 });
    let claims = 0,
      round = 0,
      banked = 0;
    for (let tick = 0; tick < 60 * 120 && W.wave <= wave && W.mode === 'play'; tick++) {
      const hp = W.player.hp;
      step(W, bot(W));
      if (W.wave !== wave) continue;
      assert.ok(W.territory && W.rounds === groups.length);
      if (W.round !== round) {
        assert.equal(W.round, ++round);
        assert.equal(W.percent, 0);
        assert.ok(!W.secured && !W.claimed.length && W.cells.length === 1);
        assert.ok(W.strings.every(s => s.mode === 'gone'));
        if (round > 1) {
          const mend = hp < W.player.maxHp ? 1 : 0;
          assert.equal(W.player.hp, hp + mend);
          assert.equal(W.events.filter(e => e.type === 'mend').length, mend);
          repairs += mend;
        }
        banked = 0;
      }
      assert.ok(W.percent >= banked && W.percent <= 100);
      banked = W.percent;
      assert.ok(W.strings.filter(s => s.mode === 'set').length <= 5);
      assert.ok(Math.abs(W.cells.reduce((area, c) => area + c.area, 0) - FLOOR.area) < 1e-5);
      if (W.enemies.length) {
        assert.equal(W.enemies.length, groups[round - 1]);
        for (const f of W.enemies) {
          assert.ok(f.kind === 'marble' && !f.shot && f.hp === f.maxHp);
          if (W.cells.length > 1) {
            const cell = W.cells.find(c => c.enemies.includes(f.id));
            assert.ok(cell && insidePolygon(f.x, f.z, cell.poly), 'no escape into a banked pocket');
          }
        }
      }
      for (const e of W.events) {
        if (e.type !== 'claimed') continue;
        assert.equal(e.round, ++claims);
        assert.equal(e.rounds, groups.length);
        assert.equal(e.bunched, Math.max(...W.cells.map(c => c.enemies.length)));
        assert.equal(W.shield, round === groups.length);
        assert.ok(W.secured && W.percent >= GOAL);
        assert.equal(W.enemies.length, 0);
      }
    }
    assert.ok(claims === groups.length && W.wave === wave + 1, `wave ${wave}, seed ${seed} stalled at ${W.percent}%`);
  }
}
assert.ok(repairs > 0, 'exercised a change of round with missing health');
console.log('PASS waves 10 and 17, 16 seeds each, one claim per round and mending between rounds');
