// The rules of the last night, in a cabin, each by itself: node tests/creatures/fiddle.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { AMMO } from '../../src/sim/ammo.js';
import { shoot } from '../../src/sim/shots.js';
import { ENEMIES } from '../../src/sim/enemies/registry.js';
import { freeze } from '../../src/sim/enemies/fiddle/icicle.js';
import { figureAt } from '../../src/sim/enemies/fiddle/skates.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { createString } from '../../src/sim/strings/wire.js';
import { createBot } from '../../src/dev/bot/index.js';

const STILL = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
const START = 56; // encounters before this night
/** An empty floor at one of its stops, with these on it. Nobody new will come. */
function floor(stop, ...who) {
  const W = createWorld({ seed: 3, wave: START + stop * 4 });
  while (!W.enemies.length) step(W, STILL);
  W.enemies.length = 0;
  W.script.fresh = false;
  W.script.wait = 1e9;
  W.place.mode = 'quiet';
  W.place.shown = true;
  W.place.wait = 1e9; // and the floor keeps still
  for (const [kind, x, z] of who) Object.assign(spawnEnemy(W, kind, x, z), { enter: 0, ghost: false });
  return W;
}
function lay(W, x, z, aim) {
  const s = Object.assign(createString(W, x, z, aim), { mode: 'set', la: 1, lb: 1 });
  W.strings.push(s);
  W.dirty = true;
  return s;
}
/** Until `done`, or this many seconds. Everything that was heard on the way. */
function run(W, done, most = 20, each = () => {}) {
  const heard = [];
  for (let i = 0; i < most * 60; i++) {
    W.player.safe = 1;
    each(W);
    step(W, STILL);
    heard.push(...W.events);
    if (done(W)) return heard;
  }
  return assert.fail(`nothing came of it in ${most} s`);
}
const says = (heard, type) => heard.filter(e => e.type === type);
const only = (W, kind) => W.enemies.find(f => f.kind === kind);

// A company of nutcrackers is on one foot. One of them cracks a wire, unless it is rung between his teeth.
for (const rung of [false, true]) {
  const W = floor(0, ['nutcracker', -4, 1], ['nutcracker', 4, 1]);
  Object.assign(W.player, { x: 0, z: 3.5 });
  const [f, o] = W.enemies;
  const heard = run(W, () => W.t > 0 && says(W.events, 'nutstep').length === 2, 6);
  const steps = says(heard, 'nutstep').slice(-2);
  assert.equal(steps[0].n, steps[1].n, 'in step');
  o.dead = true;
  const s = lay(W, -4, -1.2, 0);
  Object.assign(f, {
    x: s.a[0] * 0.5 + s.b[0] * 0.5,
    z: s.a[1] * 0.5 + s.b[1] * 0.5 + 0.8,
    mode: 'bite',
    modeT: 0,
    prey: s.id,
  });
  if (!rung) {
    run(W, () => says(W.events, 'nutcrack').length, 5);
    assert.notEqual(s.mode, 'set');
  } else {
    step(W, STILL);
    // What a dash through it does.
    Object.assign(W.player, { mode: 'dash' });
    W.events.push({ type: 'pluck', string: s.id, amp: 0.9 });
    const before = f.mode;
    ENEMIES.nutcracker.step(W, f);
    assert.deepEqual([before, f.mode], ['bite', 'reel']);
    assert.equal(s.mode, 'set', 'and you still have it');
  }
}
// The Drum Major walks out of the first trap, and not out of the second.
{
  const W = floor(0, ['nutcracker', 0, 0]),
    f = Object.assign(only(W, 'nutcracker'), { champion: true });
  ENEMIES.nutcracker.crown(W, f);
  lay(W, 0, 2, 0);
  hitEnemy(W, f, 9, 0, 'chord');
  assert.equal(f.hp, f.maxHp - 2);
  assert(
    says(
      run(W, () => says(W.events, 'nutcrack').length, 2),
      'nutcrack',
    )[0].salute,
  );
  hitEnemy(W, f, 9, 0, 'chord');
  assert(f.dead);
}
// A walnut of yours cracks on whoever it hits, and both halves are still yours.
{
  const W = floor(0, ['cushion', 0, 0]),
    f = only(W, 'cushion');
  const q = shoot(W, -1, 0, 0, 14, { mine: true, ammo: 'walnut' });
  AMMO.walnut.hit(W, q, f, 0);
  assert.equal(W.shots.filter(o => o.chip && o.mine).length, 2);
}
// Mittens come in pairs, and catch what is thrown at their palms; a clap that meets a wire is one that hurts.
{
  const W = floor(0, ['mitten', -6, 0]);
  run(W, () => W.enemies.filter(f => f.kind === 'mitten').length === 2, 2);
  const f = W.enemies[0];
  Object.assign(f, { mode: 'walk', enter: 0, ghost: false, face: Math.PI, full: '', wait: 9 });
  const q = shoot(W, f.x - 1, f.z, 0, 10, { mine: true });
  hitEnemy(W, f, 1, 0, 'shot');
  assert.equal(f.hp, f.maxHp);
  assert(q.dead && f.full, 'caught');
  const heard = run(W, () => says(W.events, 'mittentoss').length, 3);
  assert.equal(says(heard, 'mittencatch').length + says(heard, 'mittentoss').length >= 1, true);
  const [a, b] = W.enemies;
  Object.assign(W.player, { x: 0, z: 2 });
  Object.assign(a, { mode: 'clap', modeT: 0.1, leans: 0, midX: 4, midZ: a.z });
  Object.assign(b, { mode: 'clap', modeT: 0.1, enter: 0, ghost: false });
  a.leans = 1;
  ENEMIES.mitten.step(W, a);
  assert.equal(a.mode, 'stung');
  // And one by itself has a great deal less to clap with.
  hitEnemy(W, b, 9, 0, 'chord');
  run(W, () => a.alone, 1);
}
// An icicle comes down on a wire: it is off, and yours to throw. What it hits stands there, frozen; and what was near slips.
{
  const W = floor(1, ['icicle', -6, 1]);
  Object.assign(W.player, { x: -6, z: 3 });
  const heard = run(
    W,
    () => says(W.events, 'iciclesnap').length,
    20,
    () => {
      const f = only(W, 'icicle');
      if (f?.mode === 'drop' && !W.strings.length) lay(W, f.x, f.z, 0);
    },
  );
  assert(says(heard, 'die').some(e => e.kind === 'icicle'));
  const q = W.shots.find(o => o.ammo === 'ice');
  assert(q && q.lies && q.mine);
  const f = Object.assign(spawnEnemy(W, 'thimble', -9, -2), { enter: 0, ghost: false });
  AMMO.ice.hit(W, q, f);
  assert(f.iced > W.t + 2 && f.stun > 2);
  run(W, () => f.stun <= 0, 4);
  assert(f.iced <= W.t + 0.1);
}
// Knock its head off and it can shoot at nobody; take it away and it makes another. Without one, a trap is the end of it.
{
  const W = floor(2, ['snowman', -3, 0]),
    f = only(W, 'snowman');
  Object.assign(W.player, { x: 6, z: 0 });
  hitEnemy(W, f, 1, Math.PI, 'shot');
  assert(!f.head && W.shots.some(q => q.ammo === 'head' && q.mine));
  for (const q of W.shots) q.dead = true;
  const heard = run(W, () => f.head, 8);
  assert.equal(says(heard, 'snowmanthrow').length, 0);
  hitEnemy(W, f, 1, Math.PI, 'shot');
  step(W, STILL);
  f.safe = 0;
  if (f.head) hitEnemy(W, f, 1, Math.PI, 'shot');
  hitEnemy(W, f, 2, 0, 'chord');
  assert(f.dead);
}
// Big Snow has two more under that one.
{
  const W = floor(2, ['snowman', 0, 0]),
    f = Object.assign(only(W, 'snowman'), { champion: true });
  ENEMIES.snowman.crown(W, f);
  for (let i = 0; i < 3; i++) {
    assert(f.head);
    f.safe = 0;
    hitEnemy(W, f, 1, 0, 'shot');
  }
  assert(!f.head);
}
// The Globe: dressed, a trap costs it a crack. Its glass comes down on a wire and tips, and then a trap costs it two.
{
  const W = floor(0, ['globe', 6, 0]),
    f = only(W, 'globe');
  Object.assign(W.player, { x: -6, z: 0 });
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, f.maxHp - 1);
  run(W, () => f.mode === 'walk', 5);
  f.next = 'lift';
  run(
    W,
    () => f.lid === 'tipped',
    20,
    () => {
      if (f.lid === 'up' && !W.strings.length) lay(W, -6, 0, 0);
    },
  );
  const had = f.hp;
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, had - 2);
  run(W, () => f.lid === 'on' && f.mode === 'walk', 5);
}
// Under the glass, a dash is the way out.
{
  const W = floor(0, ['globe', 7, 0]),
    f = only(W, 'globe');
  Object.assign(W.player, { x: -6, z: 0 });
  f.next = 'lift';
  run(W, () => f.jar, 15);
  let i = 0;
  for (; i < 120 && f.jar; i++) {
    W.player.safe = 1;
    step(W, { ...STILL, mx: 1, dash: i % 30 === 5 });
  }
  assert(!f.jar && f.lid === 'tipped', `still in it, ${f.lid}`);
}
// The Skates cut both rings and leave ice in them. Two wires and they are over, and only then will a trap do; then they come undone.
{
  const W = floor(1, ['skates', -6, 0]),
    f = only(W, 'skates');
  Object.assign(W.player, { x: -7, z: 3 });
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, f.maxHp, 'on their feet they saw their way out');
  f.blunt = 0;
  let rings = 0;
  const heard = run(W, () => (rings += says(W.events, 'skatesring').length) === 2, 20);
  assert.equal(says(heard, 'skatesring').length, 2);
  assert(W.shots.some(q => q.ammo === 'slick'));
  run(
    W,
    () => f.mode === 'spill',
    25,
    () => {
      if (f.mode !== 'cut' || W.strings.length) return;
      const q = figureAt(f, Math.min(1.9, f.figS + 0.07));
      lay(W, q.x, q.z, q.a + Math.PI / 2).age = 0; // at the last instant
    },
  );
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, f.maxHp - 1);
  run(W, () => f.mode === 'glide', 6);
  Object.assign(f, { mode: 'spill', modeT: 0 });
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => W.enemies.filter(o => o.kind === 'skates' && !o.dead).length === 2, 4);
  assert.deepEqual(W.enemies.map(o => o.single).sort(), [-1, 1]);
}

// The Cuckoo, all four hours of it.
{
  const W = floor(2, ['cuckoo', 0, -3]),
    f = only(W, 'cuckoo');
  const far = () => Object.assign(W.player, { x: -8, z: 4, hp: W.player.maxHp });
  far();
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.hp, f.maxHp, 'shut, a trap is only a knock');
  // It throws, and its hand comes home by itself.
  run(W, () => says(W.events, 'cuckoothrow').length, 20, far);
  run(
    W,
    () => says(W.events, 'cuckoohand').length,
    12,
    () => Object.assign(W.player, { x: 8, z: -4 }),
  );
  // One of yours stops the clock.
  const q = shoot(W, f.x - 3, f.z, 0, 14, { mine: true, ammo: 'hand' });
  f.mode = 'walk';
  AMMO.hand.hit(W, q, f, 0);
  assert(f.mode === 'open' && f.stuck > 0);
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.phase === 2 && f.mode === 'walk', 5, far);

  // Its chain winds itself round a wire.
  run(
    W,
    () => f.mode === 'open',
    40,
    () => {
      far();
      if (f.mode === 'swing' && f.paid > 3.4 && !W.strings.some(s => s.mode === 'set'))
        lay(
          W,
          f.x + Math.cos(f.swung + f.turn * 0.5) * 3,
          f.z + Math.sin(f.swung + f.turn * 0.5) * 3,
          f.swung + f.turn * 0.5 + Math.PI / 2,
        );
    },
  );
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.mode === 'house', 6, far);
  assert.equal(f.phase, 3);

  // The bird sits on a wire. Ring that and it falls off; shut it in, and it is out again, once.
  for (let i = 0; i < 2; i++) {
    const s = lay(W, 0, 1, 0);
    run(W, () => only(W, 'bird')?.mode === 'perch', 15, far);
    const b = only(W, 'bird');
    assert.equal(!!b.cross, i === 1);
    W.events.length = 0;
    const p = W.player;
    p.mode = 'dash';
    W.events.push({ type: 'pluck', string: b.on, amp: 0.9 });
    ENEMIES.bird.step(W, b);
    p.mode = 'free';
    assert.equal(b.mode, 'dizzy');
    const had = f.hp;
    hitEnemy(W, b, 2, 0, 'chord');
    assert.equal(f.hp, had - i, i ? 'and that was that' : 'not yet');
    s.mode = 'gone';
    run(W, () => (i ? f.phase === 4 && f.mode === 'walk' : f.bird && only(W, 'bird') !== b), 8, far);
  }
  // Then midnight: twelve, and nothing in the safe hour.
  {
    f.mode = 'open';
    f.modeT = 0;
    hitEnemy(W, f, 2, 0, 'chord');
    const heard = run(
      W,
      () => f.mode === 'spent',
      30,
      () => {
        W.player.safe = 1;
        W.player.hp = W.player.maxHp;
        for (const e of says(W.events, 'cuckoostrike'))
          for (const o of W.shots)
            if (!o.dead && o.age < 0.03 && o.from === f.id && !o.ammo) {
              const a = Math.atan2(o.vz, o.vx) - e.dir;
              assert(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.6, 'a shot in the safe hour');
            }
      },
    );
    assert.equal(says(heard, 'cuckoostrike').filter(e => e.twelve).length, 12);
  }
  hitEnemy(W, f, 2, 0, 'chord');
  const end = run(W, () => W.mode !== 'play', 15);
  assert.equal(W.mode, 'won');
  assert.equal(says(end, 'cuckooknell').filter(e => e.last).length, 1);
  assert(says(end, 'die').some(e => e.kind === 'cuckoo'));
  // And somebody has stayed behind.
  const after = [];
  for (let i = 0; i < 60 * 8; i++) {
    step(W, STILL);
    after.push(...W.events);
  }
  assert.equal(says([...end, ...after], 'cuckoosong').length, 1, 'it sings, and it is nobody’s');
}
assert(ENEMIES.cuckoo.trapOnly && ENEMIES.globe.trapOnly && ENEMIES.skates.trapOnly && ENEMIES.bird.trapOnly);
// None of the great ones freezes, and none of them is stopped by it for good.
{
  const W = floor(2, ['cuckoo', 0, -3]),
    f = only(W, 'cuckoo');
  freeze(W, f);
  run(W, () => f.mode !== 'walk', 15);
}

// Nobody can win it by standing there, and nobody, however bad, can get stuck in it.
for (let wave = 0; wave < 12; wave++) {
  const W = createWorld({ seed: 1, wave: START + wave });
  for (let i = 0; i < 60 * 240 && W.mode === 'play' && W.wave <= START + wave + 1; i++) step(W, STILL);
  assert.equal(W.mode, 'lost', `encounter ${START + wave + 1} looked after itself`);
}
for (const [skill, seed] of [
  [0.85, 1],
  [0.35, 2],
  [0.1, 3],
]) {
  for (let wave = 0; wave < 12; wave++) {
    const W = createWorld({ seed, wave: START + wave }),
      bot = createBot({ skill, seed });
    let i = 0;
    for (; i < 60 * 300 && W.mode === 'play' && W.wave <= START + wave + 1; i++) step(W, bot(W));
    assert(i < 60 * 300, `encounter ${START + wave + 1} never ended for a bot of ${skill}`);
  }
}
console.log('PASS the last night of all: its seven creatures, their bird, and nobody stuck');
