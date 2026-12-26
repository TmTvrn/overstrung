// node tests/creatures/shamisen.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { fan } from '../../src/sim/enemies/shamisen/fan.js';
import { top } from '../../src/sim/enemies/shamisen/top.js';
import { shoot } from '../../src/sim/shots.js';
import { createString } from '../../src/sim/strings/wire.js';
import { depthInside } from '../../src/shared/arena.js';
import { createBot } from '../../src/dev/bot/index.js';

const [DRUM, PLECTRUM, PATH] = [32, 36, 40]; // encounters, counted from the piano's first
/** Its own floor, with nobody else on it and nobody else coming. */
function floor(wave, kind, x, z, more = {}, you = [1, 0]) {
  const W = createWorld({ wave, seed: 3 });
  tick(W);
  W.script.wait = 1e9;
  W.strings.length = W.enemies.length = W.shots.length = 0;
  Object.assign(W.player, { x: you[0], z: you[1], hp: 9, maxHp: 9, safe: 0 });
  return { W, f: put(W, kind, x, z, more) };
}
function put(W, kind, x, z, more = {}) {
  return Object.assign(spawnEnemy(W, kind, x, z), { enter: 0, ghost: false, wait: 1e9 }, more);
}
function tick(W, input = {}) {
  step(W, { mx: 0, mz: 0, aim: 0, fire: false, dash: false, ...input });
  return W.events;
}
const run = (W, n, seen = () => {}) => {
  for (let i = 0; i < n; i++) tick(W).forEach(seen);
};
/** Counts what happens in `n` ticks, by type. */
function count(W, n) {
  const all = {};
  run(W, n, e => (all[e.type] = (all[e.type] || 0) + 1));
  return all;
}
function lay(W, x, z, aim) {
  const s = Object.assign(createString(W, x, z, aim), { mode: 'set' });
  W.strings.push(s);
  W.dirty = true;
  return s;
}
const UP = 0; // the way you face to string a wire up and down the page

// A top: lead skips off it at speed. It runs down and sleeps, a wire whips it up, and one that you have thrown is on your side.
{
  const { W, f } = floor(DRUM, 'top', 0, 0, { rev: 0.9 });
  hitEnemy(W, f, 1, 0, 'shot');
  assert(f.hp === 3 && f.rev < 0.7);
  f.rev = 0.3;
  hitEnemy(W, f, 1, 0, 'shot');
  assert.equal(f.hp, 2);
}
{
  const { W, f } = floor(DRUM, 'top', 0, 0, { rev: 0.4 }, [10, 4]);
  const seen = count(W, 60 * 6);
  assert(seen.topNap >= 1, 'left alone it goes to sleep');
}
{
  const { W, f } = floor(DRUM, 'top', -3, 0, { rev: 0.5, vx: 9, vz: 0 }, [10, 4]);
  lay(W, 0, 0, UP);
  const seen = count(W, 60);
  assert(seen.topWhip >= 1 && f.rev > 0.5, 'a wire whips it up');
}
{
  const { W, f } = floor(DRUM, 'top', -4, 0);
  const other = put(W, 'thimble', 4, 0);
  top.settled(W, f, true);
  const before = other.hp;
  run(W, 180);
  assert(other.dead || other.hp < before, 'yours, it bowls them over');
}

// Daruma: lead does nothing. A trap on his feet only tips him over, one on his back costs him, and he is off over the wire.
{
  const { W, f } = floor(DRUM, 'daruma', 0, 0, { mode: 'walk' });
  hitEnemy(W, f, 3, 0, 'shot');
  assert.equal(f.hp, 3);
  hitEnemy(W, f, 2, 0, 'chord');
  assert.deepEqual([f.hp, f.mode], [3, 'down']);
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, 2);
  assert(count(W, 90).vault === 1);
}
{
  const { W, f } = floor(DRUM, 'daruma', -5, 0, { mode: 'aim', modeT: 0, face: 0 }, [7, 0]);
  lay(W, 0, 0, UP);
  let trip = null;
  run(W, 240, e => (trip = e.type === 'darumaDown' ? e : trip));
  assert(trip?.tripped, 'a wire has his feet from under him');
}

// A fan: her wind pushes you and turns your lead, but not past a wire, and not if you are holding one.
{
  const gale = { mode: 'blow', modeT: 0, face: 0, open: 1 };
  const a = floor(PLECTRUM, 'fan', -4, 0, gale, [1, 0]);
  const q = shoot(a.W, 0, 0.3, Math.PI, 20, { mine: true });
  run(a.W, 40);
  assert(a.W.player.x > 1.8, `blown to ${a.W.player.x.toFixed(1)}`);
  assert(!q.mine, 'your own lead comes home');
  // Theirs hurries in on it.
  const c = floor(PLECTRUM, 'fan', -4, 0, gale, [9, 4]);
  const r = shoot(c.W, -2, 0, 0, 5, {});
  run(c.W, 12);
  assert(r.vx > 5.5, `${r.vx}`);
  const b = floor(PLECTRUM, 'fan', -4, 0, gale, [1, 0]);
  lay(b.W, -1.5, 0, UP);
  run(b.W, 40);
  assert(Math.abs(b.W.player.x - 1) < 0.05, 'behind a wire there is no wind');
}

// An umbrella hops over wire, but rides into it; and in the narrow end it is longer getting over that.
{
  const { W, f } = floor(PLECTRUM, 'kasa', 2, 0, { mode: 'hop', modeT: 0 }, [9, 0]);
  lay(W, 4, 0, UP);
  run(W, 200);
  assert.equal(f.leans || 0, 0);
}
for (const [x, wire, long] of [
  [5, 0, false],
  [-3, -8, true],
]) {
  const { W, f } = floor(PLECTRUM, 'kasa', x, 0, { mode: 'ride', modeT: 0, face: Math.PI, open: 1 }, [11, 0]);
  lay(W, wire, 0, UP);
  let flipped = 0;
  run(W, 60 * 3.2, e => (flipped += e.type === 'kasaFlip'));
  assert.equal(flipped, 1, 'inside out');
  assert.equal(f.mode === 'flipped', long);
}
{
  const { W, f } = floor(PLECTRUM, 'kasa', 2, 0, { mode: 'flipped', open: 1 }, [9, 3]);
  shoot(W, 0, 0, 0, 25, { mine: true, ammo: 'drop' });
  run(W, 60);
  assert(f.x > 4, 'a splash shoves it');
  assert.equal(f.hp, 3);
}

// A lantern can't be touched up there. Its embers eat wire, and one swept up and thrown goes off.
{
  const { W, f } = floor(PATH, 'lantern', 0, 0, { mode: 'float', wait: 0.1 }, [5, 0]);
  tick(W);
  hitEnemy(W, f, 3, 0, 'chord');
  assert.equal(f.hp, 3);
  const seen = count(W, 60 * 5);
  assert(seen.lanternLow === 1 && seen.emberDrop >= 3);
}
{
  const { W } = floor(PATH, 'lantern', -8, 5, { mode: 'float' }, [9, 5]);
  const s = lay(W, 3, 0, UP);
  shoot(W, 3, 0, 0, 0, { from: 1, ammo: 'ember', lies: true, r: 0.3 });
  run(W, 60 * 4);
  assert(s.mode !== 'set', 'burnt through');
}
{
  const { W } = floor(PATH, 'thimble', 5, 3, {}, [-6, 3]);
  shoot(W, 2, 3, 0, 20, { mine: true, ammo: 'ember' });
  let stars = 0;
  run(
    W,
    40,
    e => (stars = Math.max(stars, e.type === 'emberBurst' ? W.shots.filter(q => q.ammo === 'star').length : 0)),
  );
  assert(stars >= 5, `${stars} stars`);
}

// The Lion. It bites the wire in its way, and loses the tug of war to whoever holds on.
{
  const { W, f } = floor(PATH + 3, 'lion', -4, 3, { mode: 'lunge', modeT: 0, face: 0 }, [8, 3]);
  lay(W, 1, 3, UP);
  const seen = count(W, 30);
  assert.equal(seen.lionBite, 1);
  assert(count(W, 180).cut >= 1, 'and nobody holding it, it is through');
}
{
  const { W, f } = floor(PATH + 3, 'lion', -4, 3, { mode: 'lunge', modeT: 0, face: 0 }, [3, 3]);
  for (let i = 0; i < 30; i++) tick(W, { fire: true, aim: Math.PI });
  assert.equal(W.player.mode, 'hold');
  Object.assign(f, { x: -1, mode: 'lunge', modeT: 0, face: 0 });
  let popped = 0;
  for (let i = 0; i < 330 && !popped; i++)
    tick(W, { fire: true, aim: Math.PI, mx: 1 }).forEach(e => (popped += e.type === 'lionPop'));
  assert(popped, 'hauled off its feet');
  assert.equal(f.mode, 'down');
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, 2);
}
// Second: a new wire over its cloth has it by the tail.
{
  const { W, f } = floor(PATH + 3, 'lion', 6, 3, { hp: 2, mode: 'skid', modeT: 0, face: 0 }, [-8, 3]);
  for (let i = 0; i < 7; i++) [f.cloth[i * 2], f.cloth[i * 2 + 1]] = [4.75 - i * 0.95, 3];
  lay(W, 1.4, 3, UP);
  assert.equal(count(W, 4).lionPinned, 1);
}
// Last: shut in it only nods, until it has been rung to sleep. Then the lights come up.
{
  const { W, f } = floor(PATH + 3, 'lion', 6, 3, { hp: 1, mode: 'prowl' }, [-8, 3]);
  hitEnemy(W, f, 2, 0, 'chord');
  assert.deepEqual([f.hp, f.mode], [1, 'nod']);
  for (let i = 0; i < 6 && f.mode !== 'doze'; i++) hitEnemy(W, f, 1, 0, 'chord');
  assert.equal(f.mode, 'doze');
  assert.equal(count(W, 200).die, 1);
}

// Whole evenings: nothing leaves the floor or goes on for ever, and nobody wins by standing still.
for (let seed = 1; seed <= 3; seed++) {
  const W = createWorld({ seed, wave: DRUM }),
    bot = createBot({ skill: 0.8, seed });
  for (let i = 0; i < 60 * 1200 && W.mode === 'play'; i++) {
    step(W, bot(W));
    for (const f of W.enemies)
      if (!f.ghost && !f.dead)
        assert(depthInside(f.x, f.z) > -0.3, `${f.kind} off the floor in ${f.mode}, seed ${seed}`);
  }
  assert.notEqual(W.mode, 'play', `seed ${seed} never ends`);
}
for (let wave = DRUM; wave < DRUM + 12; wave++) {
  const W = createWorld({ seed: 5, wave });
  let through = 0;
  for (let i = 0; i < 60 * 400 && W.mode === 'play'; i++) tick(W).forEach(e => (through += e.type === 'wave'));
  assert(through <= 1 && W.mode === 'lost', `standing still in ${wave}: ${W.mode}`);
}
// The Leading Lady blows, goes over your head, and blows again from the other side. Three traps, and she is only caught by the last.
{
  const { W, f } = floor(PATH, 'fan', 5, 0, { champion: true, wait: 0 }, [0, 0]);
  fan.crown(W, f);
  const blows = [];
  for (let i = 0; i < 900 && blows.length < 2; i++) {
    W.player.safe = 1;
    if (tick(W).some(e => e.type === 'fanBlow')) blows.push(Math.sign(f.x - W.player.x));
  }
  assert.deepEqual(blows, [1, -1]);
  for (let i = 0; i < 3; i++) {
    assert(!f.dead);
    hitEnemy(W, f, 2, 0, 'chord');
    run(W, 90);
  }
  assert(f.dead && W.charms.length === 1);
}
console.log('ok   Japan: six of them, their rules, and three evenings through');
