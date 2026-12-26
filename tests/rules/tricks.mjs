/* What is worth more for being done with style, that it is said once, and that the score answers a trap of any size. */
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { createString } from '../../src/sim/strings/wire.js';
import { shotTrick, trapTrick } from '../../src/sim/tricks.js';
import { countEvents } from '../../src/sim/tally.js';
import { Music } from '../../src/audio/music.js';

const W = createWorld({});
const said = act => {
  W.events.length = 0;
  act();
  return W.events.filter(e => e.type === 'trick').map(e => e.name);
};
const f = { id: 7, x: 5, z: 0 };
const shot = more => ({ x: 5, z: 0, from: 3, volley: { hits: 0, x: 0, z: 0 }, ...more });
assert.deepEqual(
  said(() => shotTrick(W, shot(), f)),
  [],
);
assert.deepEqual(
  said(() => shotTrick(W, shot({ from: 7 }), f)),
  ['sender'],
);
assert.deepEqual(
  said(() => shotTrick(W, shot({ from: 7, banked: true }), f)),
  ['bank'],
  'only the best of them',
);
assert.deepEqual(
  said(() => shotTrick(W, shot({ x: 14 }), f)),
  ['far'],
);
const one = shot();
assert.deepEqual(
  said(() => [1, 2, 3, 4].forEach(() => shotTrick(W, one, f))),
  ['both', 'three', 'house'],
);
assert.deepEqual(
  said(() => trapTrick(W, 1, 0, 0)),
  [],
);
assert.deepEqual(
  said(() => trapTrick(W, 2, 0, 0)),
  ['pair'],
);
assert.deepEqual(
  said(() => trapTrick(W, 3, 0, 0)),
  ['crowd'],
);
assert.deepEqual(
  said(() => trapTrick(W, 5, 0, 0)),
  ['packed'],
);
// A trap holds its breath before it rings, longer the more there are in it, and longest the first time of all. Nobody gets out meanwhile.
{
  const breath = (many, first) => {
    const N = createWorld({ wave: 1 });
    N.script.wait = 1e9;
    N.player.safe = 1e9;
    N.tally.chords = first ? 0 : 1;
    for (let i = 0; i < many; i++) {
      const o = spawnEnemy(N, 'thimble', -10.8, -5 + i * 2.2);
      Object.assign(o, { enter: 0, ghost: false, stun: 9 });
    }
    const s = createString(N, -8.3, 0, 0);
    s.mode = 'set';
    N.strings.push(s);
    N.dirty = true;
    let shut = 0;
    for (let i = 0; i < 60; i++) {
      step(N, { mx: 0, mz: 0, aim: 0, fire: false, dash: false });
      if (N.events.some(e => e.type === 'shut')) {
        shut = i + 1;
        assert.equal(N.enemies.length, many, 'nobody is hurt yet');
      }
      if (!N.events.some(e => e.type === 'chord')) continue;
      assert(shut, 'and then it rings');
      assert.equal(N.enemies.length, 0, 'for everybody who was in it');
      return i + 1 - shut;
    }
    assert.fail('it never rang');
  };
  const [one, two, three, five] = [1, 2, 3, 5].map(n => breath(n));
  assert(one >= 5 && one <= 8, `one: ${one} ticks`);
  assert(two > one + 3 && three > two + 3 && five > three + 6, `${[one, two, three, five]}`);
  assert(breath(1, true) >= 24, 'the first of a night');
}

const before = W.tally.score;
countEvents(W);
assert.equal(W.tally.score, before + 1500);

// One string across a nook is a whole trap, and has only one note to its name.
for (const notes of [[], [38], [38, 45], [38, 45, 50], [38, 45, 50, 57]]) {
  const music = Object.assign(Object.create(Music.prototype), { press: 0, replies: [] });
  music.answer(notes);
  assert(music.replies.every(Number.isInteger), `${notes} is answered with ${music.replies}`);
}
console.log('PASS tricks, what they pay, and an answer to every chord');
