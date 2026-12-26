// node tests/creatures/moth.mjs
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
/** Until `f` is in `mode`; how many ticks that took. */
function until(W, f, mode, most = 900) {
  for (let i = 0; i < most; i++) {
    if (f.mode === mode) return i;
    tick(W);
  }
  assert.fail(`never came to ${mode}, from ${f.mode}`);
}

for (const level of ['gentle', 'true', 'fierce']) {
  // Left to eat, it gets through, and no quicker than you could reach it.
  {
    const W = floor(level);
    W.player.safe = 1e9;
    const s = stand(W, 4);
    const f = spawnEnemy(W, 'moth', -4, -3);
    until(W, f, 'fly');
    until(W, f, 'land');
    assert(!hitEnemy(W, f, 9, 0, 'shot'), 'nothing touches it in the air');
    until(W, f, 'chew');
    let bites = 0,
      cut = false,
      n = 0;
    for (; n < 400 && !cut; n++)
      for (const e of tick(W)) {
        if (e.type === 'pluck' && e.string === s.id) bites++;
        if (e.type === 'cut' && e.string === s.id) cut = true;
      }
    assert(cut && bites >= 4, 'it chews, audibly, and the string parts');
    assert(n / 60 > 2, `gone in ${n} ticks on ${level}`);
    assert(f.ghost, 'and it is away');
  }
  // Shaken off, it lands on its back in the space it was opening, and the wire stands.
  {
    const W = floor(level);
    W.player.safe = 1e9;
    const s = stand(W, 8);
    const f = spawnEnemy(W, 'moth', 2, -3);
    until(W, f, 'chew');
    for (let i = 0; i < 20; i++) tick(W);
    assert(f.x < 8, 'it sits on the open side, and springs nothing');
    assert(!f.dead);
    const heard = [];
    s.amp = 0.8;
    W.tally.chords = 1;
    for (let i = 0; i < 24; i++) heard.push(...tick(W).map(e => e.type));
    assert(f.x > 8, 'it falls inside');
    assert(s.mode === 'set');
    assert(heard.includes('chord') && f.dead, 'and that shuts it in');
  }
}
// With nothing to eat it comes for you, says so, and then can be hit while it gets its breath.
{
  const W = floor();
  const f = spawnEnemy(W, 'moth', W.player.x, W.player.z - 5);
  const hp = W.player.hp;
  until(W, f, 'wind');
  assert(until(W, f, 'dive') >= 41, 'warned');
  assert(!hitEnemy(W, f, 9, 0, 'shot'));
  until(W, f, 'sit');
  assert(W.player.hp < hp, 'standing still is a mistake');
  for (let i = 0; i < 12; i++) tick(W);
  assert(hitEnemy(W, f, 1, 0, 'shot'));
}
// Step aside when it draws back, and it always misses.
for (const level of ['gentle', 'true', 'fierce']) {
  let dives = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const W = floor(level, seed);
    const f = spawnEnemy(W, 'moth', W.player.x, W.player.z - 5);
    const hp = W.player.hp;
    let was = '',
      side = 0;
    for (let i = 0; i < 1500; i++) {
      if (f.mode === 'dive' && was !== 'dive') dives++;
      was = f.mode;
      const p = W.player;
      // Square to its line, toward whichever side has the more floor.
      const away = f.mode === 'dive' || (f.mode === 'wind' && f.modeT > 0.4);
      if (!away) side = 0;
      else side ||= p.x * Math.sin(f.face) - p.z * Math.cos(f.face) > 0 ? 1 : -1;
      tick(W, away ? { mx: -Math.sin(f.face) * side, mz: Math.cos(f.face) * side } : {});
    }
    assert.equal(W.player.hp, hp, `caught on ${level}, seed ${seed}`);
  }
  assert(dives >= 10, `${dives} dives`);
}
// Two do not share a string, and one never eats what was here before you.
{
  const W = floor();
  W.player.safe = 1e9;
  const s = stand(W, 4),
    old = stand(W, -3);
  old.old = true;
  const both = [spawnEnemy(W, 'moth', -4, -3), spawnEnemy(W, 'moth', 0, -3)];
  for (let i = 0; i < 1200; i++) {
    tick(W);
    assert(!both.some(f => f.prey === old.id));
    assert(!(both[0].prey === s.id && both[1].prey === s.id));
  }
  assert.equal(old.mode, 'set');
}
console.log('PASS a moth eats what is left standing, falls into the trap it was opening, and pays for its dives');
