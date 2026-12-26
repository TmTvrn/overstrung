/* What goes on around the fights: who gets an entrance and when it is over, what a medal is given for and what is kept of it, whose card is
   whose, and that nobody is left out of the curtain call. */
import assert from 'node:assert/strict';
import { ENEMIES } from '../../src/sim/enemies/registry.js';
import { createWorld, step } from '../../src/sim/index.js';
import { LINES, PARTS, PLAYMATES } from '../../src/shared/cast.js';
import { Entrance, STARS, starOf } from '../../src/shared/entrance.js';
import { INSTRUMENTS, STOP_LENGTH, TOUR, isBoss } from '../../src/shared/tour.js';
import { Bows, Title } from '../../src/game/theatre.js';

const kept = new Map();
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { Records, tourRecord } = await import('../../src/ui/records.js');
const { PAR, RANKS, Stopwatch, medalOf } = await import('../../src/ui/medals.js');
const { layOut } = await import('../../src/ui/post/handwriting.js');
const { CARDS, MARKS } = await import('../../src/ui/words/postcards.js');
const { TEXT } = await import('../../src/ui/words/index.js');
const { UserInterface } = await import('../../src/ui/index.js');

const idle = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
createWorld({});

// ── a key, asked for on the card in the middle of an étude ──────────────────
{
  const taken = [];
  const ui = {
    recital: { piece: 'rubato' },
    settings: { keys: {} },
    screen: 'options',
    page: { asking: 'dash', key: code => ui.page.asking && taken.push(code) && !(ui.page.asking = null) },
    input: word => taken.push(word),
  };
  assert(UserInterface.prototype.key.call(ui, 'Space'));
  assert.deepEqual(taken, ['Space'], 'it is the new key, and not also a press');
}

// ── entrances ───────────────────────────────────────────────────────────────
for (const { bosses } of INSTRUMENTS) for (const b of bosses) assert(b in STARS, `${b} comes on without an entrance`);
for (const kind in STARS) assert.equal(TEXT.stars[kind]?.length, 2, `${kind} has no billing`);
assert.equal(starOf([['thimble', 'mother']]), '', 'only the one a wave is about');
assert.equal(starOf([[{ kind: 'amp', x: 0, z: 0 }]]), 'amp');
let billed = 0;
for (let stop = 0; stop < TOUR.length; stop++) {
  const W = createWorld({ seed: 3, wave: stop * STOP_LENGTH + 3 });
  const show = new Entrance();
  let cues = 0,
    cue = 0,
    announced = 0,
    up = 0;
  for (let i = 0; i < 60 * 6; i++) {
    step(W, idle);
    if (W.events.some(e => e.type === 'wave')) announced = W.t;
    if (show.step(W, W.events, 1 / 60)) {
      cues++;
      cue = W.t;
    }
    if (cues && !up && show.dark < 0.35) up = W.t;
  }
  if (!cues) continue;
  billed++;
  assert.equal(cues, 1, 'one cue each');
  assert(cue - announced < 2.3, `${TOUR[stop].id}: ${(cue - announced).toFixed(2)} s is a long time in the dark`);
  assert(up && up - cue < 1.7, `${TOUR[stop].id}: the lights are late coming up`);
}
assert(billed >= 10, `${billed} entrances`);
{
  // Somebody in a hurry.
  const W = createWorld({ seed: 3, wave: 15 });
  const show = new Entrance();
  while (!show.step(W, W.events, 1 / 60)) step(W, idle);
  show.step(W, [{ type: 'fire' }], 1 / 60);
  for (let i = 0; i < 24; i++) show.step(W, [], 1 / 60);
  assert(show.over && show.dark < 0.05, 'a press brings the lights up');
}

// ── medals ──────────────────────────────────────────────────────────────────
for (const { id } of TOUR) assert(PAR[id] > 30, `no time to beat at ${id}`);
const par = PAR.koa;
assert.equal(medalOf('koa', {}), '');
assert.equal(medalOf('koa', { time: par, hurts: 0, clean: par }), 'gold');
assert.equal(medalOf('koa', { time: par + 1, hurts: 0, clean: par + 1 }), 'silver');
assert.equal(medalOf('koa', { time: par - 9, hurts: 1 }), 'silver', 'fast is not enough');
assert.equal(medalOf('koa', { time: par - 9, hurts: 3 }), 'copper');

// ── what is kept ────────────────────────────────────────────────────────────
kept.set('overstrung.records', JSON.stringify({ best: { a: { score: 3 } }, won: {}, taught: [], farthest: 6 }));
let R = new Records();
assert.equal(R.best('a').score, 3, 'a save from before there were medals still opens');
assert.equal(R.medal('true', 'koa'), '');
let got = R.clear('true', 'koa', { time: par - 20, hurts: 4 });
assert.deepEqual([got.medal, got.better], ['copper', true]);
got = R.clear('true', 'koa', { time: par - 1, hurts: 0 });
assert.deepEqual([got.medal, got.better], ['gold', true]);
got = R.clear('true', 'koa', { time: par - 30, hurts: 1 });
assert.deepEqual([got.medal, got.better], ['silver', false]);
R = new Records();
assert.equal(R.medal('true', 'koa'), 'gold', 'a medal is not lost by a worse night, nor by closing the game');
assert.deepEqual(R.stop('true', 'koa'), { time: par - 30, hurts: 0, clean: par - 1 });
assert.equal(R.medal('fierce', 'koa'), '', 'each difficulty has its own');
assert.equal(R.won(tourRecord('true')), false);
assert.deepEqual(R.cards, [0, 1, 2, 3, 4, 5, 6], 'a card for every stop so far, in the order of the tour');
R.reach(TOUR.length);
assert.equal(R.cards.length, TOUR.length);
assert.equal(R.at, TOUR.length - 1);
assert(!R.bowed);
R.bow();
assert(new Records().bowed);

// A save that somebody has been at keeps what is sound in it, and loses only the rest.
kept.set(
  'overstrung.records',
  JSON.stringify({ best: {}, won: {}, taught: ['hold'], farthest: '6', stops: 7, etudes: 'x', found: {}, reel: 4 }),
);
R = new Records();
assert(R.taught('hold'));
assert.deepEqual(
  [R.farthest, R.stars, R.found.includes('silk'), R.reel, R.medal('true', 'koa')],
  [0, 0, false, 'brass', ''],
);

// ── the stopwatch ───────────────────────────────────────────────────────────
{
  const watch = new Stopwatch();
  const F = { encore: false, heard: [], tally: { time: 0, hurts: 0, best: 0 } };
  const see = (time, hurts, ...heard) => {
    Object.assign(F.tally, { time, hurts });
    F.heard = heard;
    return watch.see(F);
  };
  assert.equal(see(1, 0, { type: 'wave', n: 1 }), null);
  see(30, 1, { type: 'chord', enemies: [1, 2, 3] });
  assert.equal(see(40, 1, { type: 'wave', n: 2 }), null);
  F.tally.best = 4;
  see(60, 1);
  assert.deepEqual(see(81, 2, { type: 'wave', n: 5 }), { stop: 0, time: 80, hurts: 2 });
  assert.deepEqual(see(100, 2, { type: 'won' }), { stop: 1, time: 19, hurts: 0 });
  assert.deepEqual(
    [watch.trap, watch.throw],
    [
      { most: 3, stop: 0 },
      { most: 4, stop: 0 },
    ],
  );
  watch.reset();
  assert.equal(see(1, 0, { type: 'wave', n: 3 }), null);
  assert.equal(see(20, 0, { type: 'wave', n: 5 }), null, 'half a stop earns nothing');
}

// ── the post ────────────────────────────────────────────────────────────────
assert.deepEqual(
  Object.keys(CARDS),
  TOUR.map(stop => stop.id),
  'a card to a stop, in order',
);
assert.equal(MARKS.length, INSTRUMENTS.length);
for (const [id, words] of Object.entries(CARDS)) {
  const { letters, high } = layOut(words, 150); // throws at a letter it hasn't got
  assert(letters.length > 10 && high < 28, `${id} doesn't fit under the photograph`);
}

// ── the company ─────────────────────────────────────────────────────────────
const called = LINES.flatMap(line => line.who);
for (const kind in ENEMIES)
  assert(
    called.includes(kind) !== PARTS.includes(kind),
    `${kind} is ${PARTS.includes(kind) ? 'on twice' : 'left out'}`,
  );
for (const kind of called) assert(TEXT.cast[kind], `${kind} takes a bow and nobody says who it is`);
assert(isBoss(LINES.at(-1).who[0]));
{
  const act = new Bows();
  const seen = new Set();
  let ticks = 0;
  while (!act.W.bows.over && ticks++ < 60 * 90) {
    act.step();
    if (act.W.bows.named) for (const f of act.W.enemies) if (f.bow > 0.9) seen.add(f.kind);
  }
  assert(act.W.bows.over && ticks < 60 * 75, 'it ends');
  for (const kind of called) assert(seen.has(kind), `${kind} never bows`);
}
for (let stop = 0; stop < TOUR.length; stop++) {
  assert.equal(PLAYMATES[TOUR[stop].id].length, 2);
  const act = new Title(stop);
  for (let i = 0; i < 60 * 24; i++) {
    act.step();
    for (const f of act.W.enemies) {
      assert(Number.isFinite(f.x + f.z + f.face), TOUR[stop].id);
      assert(Math.hypot(f.vx, f.vz) < 16, `${f.kind} jumps at ${TOUR[stop].id}: ${Math.hypot(f.vx, f.vz).toFixed(1)}`);
    }
  }
}
assert.equal(RANKS[0], '');
console.log(`PASS ${billed} entrances, ${TOUR.length} cards and medals, ${called.length} bows`);
