// node tests/creatures/ukulele.mjs
// What the creatures of the beach promise: each idea works, each way of beating it works, and doing nothing never does.
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/world.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { ENEMIES } from '../../src/sim/enemies/registry.js';
import { hitEnemy } from '../../src/sim/combat.js';
import { createString } from '../../src/sim/strings/wire.js';
import { shoot } from '../../src/sim/shots.js';
import { createBot } from '../../src/dev/bot/index.js';

const FIRST = 20; // encounters before the beach
const UP = Math.PI / 2;

function floor(stop = 0, level = 'true', seed = 1) {
  const W = createWorld({ wave: FIRST + stop * 4, level, seed });
  tick(W);
  W.enemies.length = W.shots.length = W.strings.length = 0;
  W.script.wait = 1e9;
  W.script.queue && (W.script.queue.length = 0);
  W.player.safe = 1e9;
  W.dirty = true;
  return W;
}
function tick(W, input = {}) {
  step(W, { mx: 0, mz: 0, aim: -UP, fire: false, dash: false, ...input });
  return W.events;
}
function come(W, kind, x, z, more = {}) {
  const f = spawnEnemy(W, kind, x, z);
  return Object.assign(f, { enter: 0, ghost: false }, more);
}
function stand(W, x, z = 0, aim = 0, mode = 'set') {
  const s = createString(W, x, z, aim);
  s.mode = mode;
  W.strings.push(s);
  W.dirty = true;
  return s;
}
function until(W, what, test, most = 1200) {
  for (let i = 0; i < most; i++) {
    tick(W);
    const e = typeof test === 'string' ? W.events.find(o => o.type === test) : test();
    if (e) return e;
  }
  assert.fail(`never: ${what}`);
}
const place = (W, x, z) => Object.assign(W.player, { x, z, vx: 0, vz: 0 });
let passed = 0;
function promise(what, check) {
  check();
  passed++;
  console.log(`PASS ${what}`);
}

for (const level of ['gentle', 'true', 'fierce']) {
  promise(`${level}: a gecko takes to a wire, and a plucked wire throws it off on its back`, () => {
    const W = floor(0, level);
    place(W, 8, 4);
    const f = come(W, 'gecko', -4, 0, { wait: 1e9 }),
      s = stand(W, -2);
    until(W, 'on the wire', () => f.road === s.id);
    s.amp = 1;
    until(W, 'flung', 'geckoflung', 90);
    assert(f.stun > 0 || f.mode === 'reel', 'it is helpless');
  });
  promise(`${level}: a coconut cracks itself against a wall, and is two halves after`, () => {
    const W = floor(0, level);
    const f = come(W, 'coconut', -4, 0);
    place(W, 4, 0);
    until(W, 'cracked', 'cococrack', 2400);
    until(W, 'broken in two', () => f.dead, 4800);
    assert.equal(W.enemies.filter(o => o.kind === 'husk' && !o.dead).length, 2);
  });
  promise(`${level}: a puffer that lands on a wire goes off, and flat it can be shut in`, () => {
    const W = floor(0, level);
    const f = come(W, 'puffer', -6, 0, { wait: 0 });
    place(W, -1, 0);
    stand(W, 0.4);
    until(W, 'let go', 'pufferpop');
    until(W, 'flat', 'pufferflat');
    assert(!f.ghost && f.mode === 'flat');
    assert(hitEnemy(W, f, 2, 0, 'chord'));
    until(W, 'gone over the waist', 'vault');
    assert.equal(f.hp, 2);
  });
  promise(`${level}: a hermit loses its shell to a held wire, and wants it back`, () => {
    const W = floor(1, level);
    const f = come(W, 'hermit', -3, 0, { wait: 0 });
    place(W, 4, 0);
    until(W, 'sliding', () => f.mode === 'slide');
    const s = stand(W, 1.5, 0, 0, 'hold');
    ENEMIES.hermit.caught(W, f, s);
    assert(f.bare && f.hp === 1);
    assert(W.shots.some(q => q.ammo === 'shell' && q.held === s.id));
    W.strings.length = W.shots.length = 0;
    W.dirty = true;
    until(W, 'a new shell', 'hermithome', 60 * 16);
    assert(!f.bare && f.hp === 2);
  });
  promise(`${level}: a small knock does a hermit no harm, a hard one has it out`, () => {
    const W = floor(1, level);
    const f = come(W, 'hermit', 0, 0);
    hitEnemy(W, f, 1, 0, 'shot');
    assert(!f.bare && f.mode === 'tuck' && f.hp === 2);
    hitEnemy(W, f, 2, 0, 'shot');
    assert(f.bare);
    assert(W.shots.some(q => q.lies && q.ammo === 'shell'));
  });
  promise(`${level}: an octopus looks before it leaps, pulls a wire down, and lets go of one that shakes`, () => {
    const W = floor(1, level);
    const f = come(W, 'octopus', 0, 0, { mode: 'hide', modeT: 0 });
    place(W, 0, 0);
    until(W, 'looking over', 'octopeep');
    const [x, z] = [f.x, f.z];
    until(W, 'in', () => f.mode === 'aim');
    assert(Math.abs(f.x - x) < 1.6 && Math.sign(f.z) === Math.sign(z), 'it comes in where it looked');
    const s = stand(W, 0, f.z - Math.sign(f.z) * 2.6, UP);
    until(W, 'at the wire', 'octograb');
    s.amp = 1;
    until(W, 'off it', 'octoslip', 10);
    assert.equal(f.mode, 'reel');
    s.amp = 0;
    until(W, 'pulled down', () => s.mode === 'gone' || !W.strings.includes(s), 2400);
  });
  promise(`${level}: a jelly makes a wire live, which bites whoever leans on it and charges what goes through`, () => {
    const W = floor(2, level);
    place(W, 9, 0);
    come(W, 'jelly', -3, -1, { wait: 0 });
    const s = stand(W, 0);
    until(W, 'live', 'jellylive', 2400);
    const g = come(W, 'thimble', 0, 4),
      hp = g.hp;
    tick(W);
    assert(g.hp < hp || g.dead, 'bitten');
    const q = shoot(W, 1.2, -4, Math.PI, 20, { mine: true });
    for (let i = 0; i < 10 && !q.charged; i++) tick(W);
    assert(q.charged, 'charged');
    place(W, 0, 0);
    W.player.safe = 0;
    const was = W.player.hp;
    until(W, 'you too', 'hurt', 5);
    assert(W.player.hp < was && !(s.live > W.t));
  });
  promise(`${level}: a wire stops the horn, and nothing else on the floor does`, () => {
    for (const wire of [false, true]) {
      const W = floor(2, level);
      const f = come(W, 'conch', -5, 0, { wait: 0 });
      place(W, 3, 0);
      if (wire) stand(W, -1);
      W.player.safe = 0;
      const hp = W.player.hp;
      until(W, 'blown', 'conchblow');
      until(W, 'over', () => !f.ring || f.ring > 9);
      assert.equal(W.player.hp < hp, !wire);
    }
  });
  promise(`${level}: Old Conch goes through three quarrels and then for good`, () => {
    const W = floor(2, level);
    const f = come(W, 'conch', -5, 0);
    place(W, 9, 0);
    const pages = [];
    for (let n = 0; n < 60 * 90 && !f.dead; n++) {
      tick(W);
      for (const e of W.events) if (e.type === 'phase') pages.push(e.n);
      if (!f.ghost && f.mode !== 'spin') hitEnemy(W, f, 2, 0, 'chord');
    }
    assert.deepEqual(pages, [2, 3]);
    assert(f.dead);
  });
}

promise('half a coconut puts whoever it lands on out of it', () => {
  const W = floor(0);
  const f = come(W, 'thimble', 3, 0);
  f.hp = 9;
  shoot(W, 0, 0, 0, 18, { mine: true, ammo: 'bowl' });
  until(W, 'clapped under it', 'bowlcap', 60);
  assert(f.capped > W.t && f.stun > 1);
});
promise('ink gets in everybody’s eyes', () => {
  const W = floor(1);
  const a = come(W, 'thimble', 3, 0, { hp: 9 }),
    b = come(W, 'gecko', 4, 1.4);
  shoot(W, 0, 0, 0, 18, { mine: true, ammo: 'ink' });
  until(W, 'splat', 'inksplat', 60);
  assert(a.stun > 1 && b.stun > 1, `${a.stun} ${b.stun} ${b.x} ${b.z}`);
});
promise('Slip leaves her tail in the first trap, and is caught by the second', () => {
  const W = floor(2);
  const f = come(W, 'gecko', 0, 0, { champion: true });
  ENEMIES.gecko.crown(W, f);
  hitEnemy(W, f, 9, 0, 'arrow');
  assert(!f.dead, 'nobody has her before they have had the tail');
  hitEnemy(W, f, 2, 0, 'chord');
  assert(!f.dead && !f.tail && W.shots.some(q => q.ammo === 'tail' && q.lies));
  until(W, 'down again', () => f.mode === 'walk');
  hitEnemy(W, f, 2, 0, 'chord');
  assert(f.dead);
  assert.equal(W.charms.length, 1);
});
promise('Slip will have her tail back on if it is left lying about', () => {
  const W = floor(2);
  place(W, 9, 0);
  const f = come(W, 'gecko', 0, 0, { champion: true });
  ENEMIES.gecko.crown(W, f);
  hitEnemy(W, f, 2, 0, 'chord');
  until(W, 'whole', 'geckowhole', 900);
  assert(f.tail && !W.shots.some(q => q.ammo === 'tail' && !q.dead));
});
promise('the tide carries off whoever is in its way, and not behind a wire', () => {
  for (const wire of [false, true]) {
    const W = floor(2);
    const f = come(W, 'conch', 5, -2, { phase: 2, hp: 4, maxHp: 6, wait: 0, tries: 2 });
    place(W, 2, 2);
    until(W, 'called', 'conchtide');
    assert.equal(f.tideWay, 1);
    W.shots.length = 0;
    if (wire) stand(W, 0, 2);
    f.wait = 1e9;
    until(W, 'come and gone', () => {
      W.shots.length = 0;
      f.ring = 0;
      f.mode = 'pant';
      f.modeT = 0;
      return !f.tideWay;
    });
    assert(wire ? W.player.x < 2.3 : W.player.x > 3.5, `${wire} ${W.player.x}`);
  }
});
promise('the Landlord loses a shell at a time', () => {
  const W = floor(1);
  const f = come(W, 'hermit', 0, 0, { champion: true });
  ENEMIES.hermit.crown(W, f);
  for (const left of [2, 1]) {
    hitEnemy(W, f, 2, 0, 'chord');
    assert.equal(f.storeys, left);
    assert(!f.bare);
    until(W, 'a moment to itself', () => f.safe <= 0);
  }
  hitEnemy(W, f, 2, 0, 'chord');
  assert(f.bare && !f.dead);
});

// Nothing here is won by standing about, whoever it is that comes.
for (let k = 0; k < 12; k++) {
  const W = createWorld({ wave: FIRST + k, level: 'true', seed: 3 });
  let cleared = false;
  for (let i = 0; i < 60 * 300 && W.mode === 'play' && !cleared; i++) {
    tick(W);
    cleared = i > 60 && W.events.some(e => e.type === 'wave');
  }
  assert(!cleared && W.mode !== 'won', `encounter ${k + 1} was won by nobody`);
  assert(W.territory || W.mode === 'lost', `encounter ${k + 1} let somebody stand there`);
}
console.log('PASS standing still never wins');

for (const [skill, atLeast] of [
  [0.85, 4],
  [0.35, 1],
]) {
  let won = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const W = createWorld({ wave: FIRST, seed }),
      bot = createBot({ skill, seed });
    let since = 0;
    for (let i = 0; W.mode === 'play'; i++) {
      step(W, bot(W));
      if (W.events.some(e => e.type === 'wave')) since = W.t;
      assert(W.t - since < 300, `stuck: ${W.enemies.map(f => `${f.kind} ${f.mode}`)}`);
      for (const f of W.enemies) assert(Number.isFinite(f.x + f.z + f.face), `${f.kind} is nowhere`);
    }
    if (W.mode === 'won') won++;
  }
  assert(won >= atLeast, `skill ${skill} won ${won} of 6`);
  console.log(`PASS the night from end to end at skill ${skill}: ${won} of 6`);
}
console.log(`${passed} promises kept`);
