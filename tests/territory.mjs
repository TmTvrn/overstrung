// The dividing floor can only be won by leaving enough ground empty.
import assert from 'node:assert/strict';
import { createWorld, step, TUNE } from '../src/sim/index.js';
import { createBot } from '../src/dev/bot/index.js';
import { hitEnemy } from '../src/sim/combat.js';
import { spawnEnemy } from '../src/sim/enemies/spawn.js';
import { stepEnemies } from '../src/sim/enemies/index.js';
import { carryMarble, marbleMeetsString } from '../src/sim/enemies/marble.js';
import { createString } from '../src/sim/strings/wire.js';
import { ringSpaces, stepSpaces } from '../src/sim/strings/chords.js';
import { territory } from '../src/sim/territory.js';
import { TrapPlan } from '../src/view/effects/trap-plan.js';
import { GOAL } from '../src/shared/tour.js';

function floor() {
  const W = createWorld({ wave: 1 });
  W.territory = true;
  return W;
}
function marble(W, x, z) {
  return Object.assign(spawnEnemy(W, 'marble', x, z), { enter: 0, ghost: false });
}
function wall(W, x) {
  const s = createString(W, x, 0, 0);
  Object.assign(s, { mode: 'set', la: 1, lb: 1 });
  W.strings.push(s);
  W.dirty = true;
  return s;
}

{
  const W = floor();
  const f = marble(W, 0.62, 0);
  const s = wall(W, 0);
  s.mode = 'hold';
  Object.assign(W.player, { mode: 'hold', string: s.id });
  Object.assign(f, { vx: -6, vz: 0, wait: 0 });
  stepEnemies(W);
  assert.ok(f.vx > 0 && f.mode === 'roll', 'a held wire reflects the marble without a windup');
  assert.ok(marbleMeetsString(W, f, -1, 0));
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
  stepSpaces(W);
  const pocket = W.cells.find(c => c.enemies.includes(left.id));
  assert.ok(pocket.area < TUNE.tuned && !pocket.tuned);
  ringSpaces(W, wire);
  assert.ok(!pocket.ring && !W.events.some(e => e.type === 'chord'), 'neither closing nor dashing rings the pocket');
  territory(W);
  assert.equal(W.percent, 0, 'one marble in each half');
  assert.ok(!left.dead && !left.stun && !right.dead && !W.secured);
  wall(W, 7);
  stepSpaces(W);
  territory(W);
  assert.ok(W.secured && W.shield && W.percent >= GOAL);
  assert.ok(left.dead && right.dead);
  assert.deepEqual(
    W.events.filter(e => e.type === 'die').map(e => e.by),
    ['territory', 'territory'],
  );
}
console.log('PASS held rebounds, immunity, occupied ground and shield');

{
  const W = floor();
  const plan = new TrapPlan();
  const f = marble(W, -10, 0);
  Object.assign(f, { vx: 0, vz: 5 });
  Object.assign(W.player, { x: -9, z: 0, aim: 0 });
  plan.look(W);
  assert.equal(plan.on, 0, 'no trap hatch over indestructible glass');
  assert.ok(plan.forecast >= GOAL);
  const share = plan.forecast;
  f.vx = 5;
  plan.look(W);
  assert.equal(plan.forecast, null, 'a marble about to cross can spoil this cut');
  f.vx = 0;
  const s = wall(W, -9);
  Object.assign(s, { mode: 'hold', drawn: true, pull: 0.1 });
  Object.assign(W.player, { mode: 'hold', string: s.id });
  stepSpaces(W);
  plan.look(W);
  assert.equal(plan.forecast, share, 'walking back to a slack wire still previews release');
  assert.equal(W.percent, 0, 'preview never awards ground');
  s.mode = 'set';
  s.drawn = false;
  W.dirty = true;
  stepSpaces(W);
  territory(W);
  assert.equal(W.percent, share);
}
console.log('PASS forecast, moving crossing and held release');

// Start at each real encounter. The only way into the next is an actual claim.
for (const [wave, count] of [
  [10, 1],
  [17, 2],
]) {
  for (let seed = 1; seed <= 16; seed++) {
    const W = createWorld({ seed, wave: wave - 1 });
    const bot = createBot({ seed, skill: 0.85 });
    let claims = 0;
    let seen = false;
    for (let tick = 0; tick < 60 * 45 && W.wave <= wave && W.mode === 'play'; tick++) {
      step(W, bot(W));
      if (W.wave !== wave) continue;
      assert.ok(W.territory);
      if (W.enemies.length) {
        seen = true;
        assert.equal(W.enemies.length, count);
        assert.ok(W.enemies.every(f => f.kind === 'marble' && !f.shot && f.hp === f.maxHp));
      }
      if (W.events.some(e => e.type === 'claimed')) {
        claims++;
        assert.ok(W.secured && W.shield && W.percent >= GOAL);
        assert.equal(W.enemies.length, 0);
      }
    }
    assert.ok(seen && claims === 1 && W.wave === wave + 1, `wave ${wave}, seed ${seed} stalled at ${W.percent}%`);
  }
}
console.log('PASS waves 10 and 17, 16 seeds each, one claim per round');
