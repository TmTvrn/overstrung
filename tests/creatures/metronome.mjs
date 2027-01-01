/* The Metronome's last act: it comes off its shelf, waddles after you and falls on you; what trips it, what topples it, what it cannot do to
   you, and that two traps while it is down are the end of it. */
import assert from 'node:assert/strict';
import { depthInside } from '../../src/shared/arena.js';
import { createWorld, step } from '../../src/sim/index.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { tearLoose } from '../../src/sim/enemies/piano/loose.js';
import { createString } from '../../src/sim/strings/wire.js';

function act(level = 'true') {
  const W = createWorld({ seed: 2, wave: 19, level });
  while (!W.enemies.length) tick(W);
  const [f] = W.enemies;
  f.phase = 4;
  f.hp = 16;
  f.lift = 0;
  tearLoose(W, f);
  W.tally.chords = 1;
  Object.assign(W.player, { x: 4, z: 3, safe: 0 });
  return { W, f };
}
function tick(W, o) {
  step(W, { mx: 0, mz: 0, aim: 0, fire: false, dash: false, ...o });
  return W.events;
}
function until(W, when, most = 1500, each = () => {}) {
  const heard = [];
  for (let i = 0; i < most && !when(); i++) {
    each(i);
    heard.push(...tick(W));
  }
  assert(when(), 'it never came to that');
  return heard;
}
const type = name => e => e.type === name;

{
  // It comes to you, a tick to a step, leans, and lands on you if you wait for it.
  const { W, f } = act();
  const was = { x: f.x, z: f.z };
  const hp = W.player.hp;
  let leant = 0;
  const heard = until(
    W,
    () => f.flat,
    1500,
    () => {
      W.shots.length = 0;
      if (f.mode === 'lean') leant++;
    },
  );
  assert(heard.filter(type('tick')).length >= 2);
  assert(leant / 60 >= 0.8 * W.rules.tell, 'and says so first');
  assert(Math.hypot(f.x - was.x, f.z - was.z) > 4, 'off its shelf');
  assert.equal(W.player.hp, hp - 1);
  assert(heard.some(e => e.type === 'slam' && !e.oops && !e.feet));
  until(
    W,
    () => f.mode === 'waddle',
    400,
    () => (W.player.safe = 9),
  );
  assert.equal(f.down, 0, 'up again');
}
{
  // One step to the side is enough.
  const { W, f } = act();
  const hp = W.player.hp;
  until(
    W,
    () => f.flat,
    1500,
    () => {
      W.shots.length = 0;
      if (f.mode === 'topple' && f.modeT < 0.03) {
        W.player.x = f.x - Math.sin(f.face) * 3;
        W.player.z = f.z + Math.cos(f.face) * 3;
      }
    },
  );
  assert.equal(W.player.hp, hp);
}
{
  // A wire across its path: over it goes, and its middle is on your side of it, for longer.
  const { W, f } = act();
  W.player.safe = 1e9;
  Object.assign(W.player, { x: 9, z: 0 });
  const s = createString(W, 1.8, 0, 0);
  s.mode = 'set';
  W.strings.push(s);
  W.dirty = true;
  const heard = until(
    W,
    () => f.flat,
    1500,
    () => (W.shots.length = 0),
  );
  assert(
    heard.some(e => e.type === 'topple' && e.oops),
    'tripped',
  );
  assert(f.x > 1.8, 'over the wire');
  assert.equal(s.mode, 'set', 'which is still there');
}
{
  // Enough thrown at it, and it goes over backwards.
  const { W, f } = act();
  W.player.safe = 1e9;
  until(W, () => f.mode === 'waddle');
  for (let i = 0; i < 4; i++) assert.equal(hitEnemy(W, f, 1, 0, 'shot'), false, 'it costs it nothing');
  assert.equal(f.mode, 'topple');
  assert(f.oops && Math.abs(f.face) < 1e-9, 'the way it was hit');
}
{
  // Standing, a trap does nothing to it. Lying down, two are the end.
  const { W, f } = act();
  W.player.safe = 1e9;
  Object.assign(W.player, { x: 0, z: 0 });
  const heard = [];
  for (let trap = 1; trap <= 2; trap++) {
    heard.push(...until(W, () => f.mode === 'waddle', 900));
    assert.equal(hitEnemy(W, f, 2, 0, 'chord'), false, 'on its feet it is too big for that');
    until(
      W,
      () => f.flat,
      1500,
      () => (W.shots.length = 0),
    );
    for (const s of W.strings) s.mode = 'gone';
    // It is set down at one end and then the other, and shut in there.
    const end = trap > 1 ? 1 : -1;
    Object.assign(f, { x: 10 * end, z: 0, feetX: 10 * end, feetZ: 3 });
    const s = createString(W, 8.2 * end, 0, 0);
    s.mode = 'set';
    W.strings.push(s);
    W.dirty = true;
    const rang = until(W, () => !f.flat, 60);
    assert(rang.some(type('shut')) && rang.some(e => e.type === 'chord' && e.cause === 'close'));
    assert.equal(f.hp, 16 - 8 * trap);
  }
  until(W, () => W.mode === 'won', 900);
  assert(!W.enemies.length);
}
{
  // An encore takes it round all five floors, and on each there are boards under the whole of it.
  for (const wave of [3, 7, 11, 15, 19]) {
    const W = createWorld({ seed: 5, wave, encore: true });
    while (!W.enemies.length) tick(W);
    const [f] = W.enemies;
    for (let i = 0; i < 130; i++) tick(W);
    assert.equal(f.kind, 'metronome');
    const room = depthInside(f.x, f.z);
    assert(room > f.r - 0.1, `${W.area}: ${room.toFixed(2)} from the rim, and ${f.r} across`);
  }
}
console.log('PASS the Metronome off its shelf: it waddles, falls, trips and topples, and two traps finish it');
