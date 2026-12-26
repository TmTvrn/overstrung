import { TOUR_TICKS } from '../../tools/tour-limit.mjs';
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { createString, dropString } from '../../src/sim/strings/wire.js';
import { stepSpaces } from '../../src/sim/strings/chords.js';
import { territory } from '../../src/sim/territory.js';
import { hurtPlayer } from '../../src/sim/combat.js';
import { countEvents } from '../../src/sim/tally.js';
import { TOUR, GOAL } from '../../src/shared/tour.js';
import { TrapPlan } from '../../src/view/effects/trap-plan.js';

const W = createWorld({ wave: 9 });
W.territory = true;
W.round = W.rounds = 1;
const enemy = spawnEnemy(W, 'marble', -9, 0);
const plan = new TrapPlan();
function line(x) {
  Object.assign(W.player, { x, z: 2, aim: 0 });
  plan.look(W);
  const s = createString(W, x, 2, 0);
  s.la = s.lb = 1;
  s.mode = 'set';
  W.strings.push(s);
  W.dirty = true;
  stepSpaces(W);
  territory(W);
  return s;
}
line(0);
assert.equal(W.percent, 0, 'no claim while a body is still dropping');
enemy.enter = 0;
enemy.ghost = false;
stepSpaces(W);
territory(W);
assert(W.percent > 35 && W.percent < GOAL && !W.shield);
const base = W.percent;
const next = line(-2);
assert(W.percent > base && W.percent < GOAL);
assert.equal(W.percent, plan.forecast);
assert.equal(W.claimed.length, 2);
const banked = W.percent;
dropString(W, next);
stepSpaces(W);
territory(W);
assert.equal(W.percent, banked, 'retiring the drawn wire cannot give back a closed pocket');
line(-6);
assert(W.secured && W.percent >= GOAL && enemy.dead && W.shield);
territory(W);
assert.equal(W.events.filter(e => e.type === 'claimed').length, 1);
countEvents(W);
assert.equal(W.tally.score, GOAL * 10 + (W.percent - GOAL) * 25);
assert.equal(W.tally.score, GOAL * 10 + W.floorBonus);
assert.equal(W.tally.trapped, 0, 'a territory clear is not a trap kill');
W.player.safe = 0;
const hp = W.player.hp;
hurtPlayer(W, 1, 1);
assert(!W.shield && W.player.hp === hp && W.player.safe > 0);
W.player.safe = 0;
hurtPlayer(W, 1, 1);
assert.equal(W.player.hp, hp - 1);
console.log('PASS forecast, permanent cuts, score and single-use shield');

const scoring = createWorld();
for (const [percent, bunched, expected] of [
  [70, 1, 0],
  [73, 2, 325],
  [80, 4, 1000],
]) {
  const score = scoring.tally.score;
  scoring.events = [{ type: 'claimed', percent, bunched }];
  countEvents(scoring);
  assert.equal(scoring.floorBonus, expected);
  assert.equal(scoring.tally.score - score, GOAL * 10 + expected);
}
console.log('PASS extra ground and multi-marble pocket bonuses');

const tour = createWorld({ seed: 3 });
const bot = createBot({ seed: 3, skill: 0.85 });
const finales = [],
  claims = [],
  stops = [],
  waves = [],
  seen = new Set();
for (let i = 0; i < TOUR_TICKS && tour.mode === 'play'; i++) {
  step(tour, bot(tour));
  for (const event of tour.events) {
    seen.add(event.type);
    if (event.type === 'claimed') {
      claims.push([tour.wave, event.round, event.rounds]);
      assert(tour.secured && event.percent >= GOAL && event.bunched >= 1);
      if (event.round === event.rounds) assert(tour.shield);
    }
    if (event.type === 'wave') {
      if (stops.at(-1) !== tour.area) stops.push(tour.area);
      waves.push(event.name);
      if (tour.finale) finales.push(event.name);
      if ([3, 6, 11, 13].includes(tour.wave))
        assert(
          tour.strings.some(s => s.old && s.mode === 'set'),
          event.name,
        );
      if (!tour.territory) assert.equal(tour.claimed.length, 0);
    }
  }
}
assert.deepEqual(
  stops,
  TOUR.filter(s => s.instrument === 0).map(s => s.id),
);
assert.equal(waves.length, 20);
assert.deepEqual(claims, [
  [10, 1, 3],
  [10, 2, 3],
  [10, 3, 3],
  [17, 1, 3],
  [17, 2, 3],
  [17, 3, 3],
]);
assert.deepEqual(finales, ['Silver Captain', 'The Desk Bell', 'The Conductor', 'Dust Mother', 'The Metronome']);
assert.equal(waves.at(-1), 'The Metronome');
assert.equal(tour.mode, 'won');
for (const key of ['charged', 'overdrive', 'catch', 'chord', 'won']) assert(seen.has(key), key);
console.log('PASS five-stop tour, twenty encounters and finale', tour.tally);
