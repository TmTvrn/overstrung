// The rules of the last night, each by itself: node tests/hollow.mjs
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/index.js';
import { hitEnemy } from '../src/sim/combat.js';
import { ENEMIES } from '../src/sim/enemies/registry.js';
import { spawnEnemy } from '../src/sim/enemies/spawn.js';
import { createString } from '../src/sim/strings/wire.js';
import { createBot } from '../src/dev/bot/index.js';

const STILL = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
const START = 44; // encounters before this night
/** An empty floor at one of its stops, with these on it. Nobody new will come. */
function floor(stop, ...who) {
  const W = createWorld({ seed: 3, wave: START + stop * 4 });
  while (!W.enemies.length) step(W, STILL);
  W.enemies.length = 0;
  W.script.fresh = false;
  W.script.wait = 1e9;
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

// A valve heats, runs, and takes the wire it hits with it.
{
  const W = floor(0, ['valve', 0, 0]);
  Object.assign(W.player, { x: 8, z: 0 });
  only(W, 'valve').heat = 0.95;
  lay(W, 4, 0, 0);
  const heard = run(W, () => W.events.some(e => e.type === 'valveburst'));
  assert.equal(says(heard, 'valverush').length, 1);
  assert(says(heard, 'cut').length || says(heard, 'gone').length, 'the wire went with it');
  assert(only(W, 'valve'), 'it is only sorry, not gone');
}
// One that is hot sets off the next.
{
  const W = floor(0, ['valve', 0, 0], ['valve', 2, 0]);
  for (const f of W.enemies) f.heat = 0.9;
  hitEnemy(W, W.enemies[0], 1, 0, 'shot');
  const bursts =
    says(W.events, 'valveburst').length +
    says(
      run(W, w => w.tick > 1 && w.events.length === 0, 5),
      'valveburst',
    ).length;
  assert(bursts >= 2, `${bursts} went off`);
}
// Shut one die in, and the other hauls it out. Not while the cord is caught.
{
  const W = floor(0, ['dice', -3, 0], ['dice', 2, 0]);
  const [a] = W.enemies;
  hitEnemy(W, a, 2, 0, 'chord');
  assert(
    says(
      run(W, () => a.mode === 'haul'),
      'vault',
    ).length,
  );
  const X = floor(0, ['dice', -3, 0], ['dice', 2, 0]);
  lay(X, 0, 0, 0);
  const heard = run(X, () => X.enemies.every(f => f.mode === 'snag'));
  assert.equal(says(heard, 'dicesnag').length, 1, 'said once');
  const [c] = X.enemies,
    had = c.hp;
  hitEnemy(X, c, 2, 0, 'chord');
  assert.equal(c.hp, had - 2);
  step(X, STILL);
  assert.notEqual(c.mode, 'haul');
}
// A jack's cable is a wall like any other, and falls out again by itself. A wire across its way trips it.
{
  const W = floor(1, ['jack', 0, 0]);
  Object.assign(W.player, { x: 5, z: 3 });
  const heard = run(W, () => W.strings.some(s => s.cable), 30);
  assert.equal(says(heard, 'jacklive').length, 1);
  assert(W.strings.find(s => s.cable).old, 'nobody can take hold of it');
  run(W, () => !W.strings.some(s => s.cable && s.mode === 'set'), 12);
}
// The wah chokes on what is thrown at it while its mouth is open, and only a trap costs it a layer.
{
  const W = floor(1, ['wah', 0, -1]),
    f = only(W, 'wah');
  hitEnemy(W, f, 9, 0, 'shot');
  assert.equal(f.hp, f.maxHp);
  run(W, () => f.mode === 'waa');
  hitEnemy(W, f, 1, 0, 'shot');
  assert.equal(f.mode, 'choke');
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.mode === 'vault');
  assert.equal(f.hp, f.maxHp - 1);
}
// The toad's wave stops at a wire, and the wire buzzes till it drops, unless you lay a hand on it.
{
  const W = floor(2, ['fuzz', 0, -3]);
  Object.assign(W.player, { x: 0, z: 5 });
  const s = lay(W, 0, 1, Math.PI / 2);
  run(W, () => s.buzz > 0);
  run(W, () => s.mode === 'gone', 8);
}
// The Amp: strings howl, faster the more there are; one that is let howl goes off; its lead sends back what you send down it.
{
  const howl = many => {
    const W = floor(2, ['amp', 0, -4]);
    for (let i = 0; i < many; i++) lay(W, -5 + i * 4, 0, 0);
    run(W, () => W.tick > 0 && W.strings[0].howl > 0.2, 12);
    return W.t;
  };
  assert(howl(3) < howl(1), 'more strings, sooner');
  const W = floor(2, ['amp', 0, -4]),
    f = only(W, 'amp');
  lay(W, 6, 0, 0);
  const heard = run(W, () => W.events.some(e => e.type === 'amphowl'), 40);
  assert(says(heard, 'amphowl').length);

  run(
    W,
    () => f.mode === 'wired',
    40,
    () => {
      if (!W.strings.some(s => s.mode === 'set')) lay(W, 6, 0, 0); // what it throws wears them out
      for (const s of W.strings) s.howl = 0;
    },
  );
  W.events.length = 0;
  hitEnemy(W, f, 2, 0, 'chord');
  assert.equal(f.phase, 1, 'shut, a trap only rattles it');
  f.mode = 'open';
  f.spilt = 5;
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.mode === 'walk');
  assert(f.phase === 1 && f.dives, 'the first one teaches it to jump');
  // On to a wire, and that is its lid open again.
  run(
    W,
    () => f.mode === 'open',
    60,
    () => {
      if (f.mode !== 'dive') return;
      W.strings.length = 0;
      lay(W, f.toX, f.toZ, 0);
    },
  );
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.mode === 'hollow');
  assert.equal(f.phase, 2);
  assert(W.enemies.filter(o => o.kind === 'valve').length >= 3, 'out they come');
  for (const o of W.enemies) if (o.kind === 'valve') o.dead = true;
  run(W, () => f.mode === 'flee');
  hitEnemy(W, f, 2, 0, 'chord');
  run(W, () => f.phase === 3 && f.mode === 'walk');
  // The last one takes two, and then it bows.
  for (let i = 0; i < 2; i++) {
    f.mode = 'open';
    f.modeT = 0;
    hitEnemy(W, f, 2, 0, 'chord');
    run(W, () => f.mode === (i ? 'bow' : 'walk'));
  }
  const end = run(W, () => W.mode !== 'play', 12);
  assert.equal(W.mode, 'won');
  assert.equal(says(end, 'ampnote').length, 5);
  assert(says(end, 'die').some(e => e.kind === 'amp'));
}
assert(ENEMIES.amp.trapOnly && ENEMIES.wah.trapOnly && ENEMIES.dice.trapOnly);

// Splitter lays two, both of them live, and takes both with him.
{
  const W = floor(1);
  const f = Object.assign(spawnEnemy(W, 'jack', 0, 0), { enter: 0, ghost: false, champion: true });
  ENEMIES.jack.crown(W, f);
  Object.assign(W.player, { x: 9, z: 4 });
  run(W, () => f.first && f.mode === 'live', 40);
  assert.equal(W.strings.filter(s => s.cable && s.mode !== 'gone').length, 2);
  while (!f.dead) hitEnemy(W, f, 2, 0, 'shot');
  assert.equal(W.strings.filter(s => s.cable && s.mode !== 'gone').length, 0);
  assert.equal(W.charms.length, 1, 'and leaves you something');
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
console.log('PASS the last night: its six creatures, and nobody stuck');
