/* What is worth more for being done with style, that it is said once, and that the score answers a trap of any size. */
import assert from 'node:assert/strict';
import { createWorld } from '../src/sim/index.js';
import { shotTrick, trapTrick } from '../src/sim/tricks.js';
import { countEvents } from '../src/sim/tally.js';
import { Music } from '../src/audio/music.js';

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
  said(() => trapTrick(W, 5, 0, 0)),
  ['crowd'],
);
const before = W.tally.score;
countEvents(W);
assert.equal(W.tally.score, before + 750);

// One string across a nook is a whole trap, and has only one note to its name.
for (const notes of [[], [38], [38, 45], [38, 45, 50], [38, 45, 50, 57]]) {
  const music = Object.assign(Object.create(Music.prototype), { press: 0, replies: [] });
  music.answer(notes);
  assert(music.replies.every(Number.isInteger), `${notes} is answered with ${music.replies}`);
}
console.log('PASS tricks, what they pay, and an answer to every chord');
