/* The études: that every one of them can be done, and done well, by hands that only send what a player's could; that no two are after the same thing;
   that none is won by standing still; that each says why it was lost; and that a go is the same go every time. */
import assert from 'node:assert/strict';
import { createWorld, step } from '../../src/sim/index.js';
import { BOOKS, ETUDES, inReach } from '../../src/sim/etudes/index.js';
import { createFacts } from '../../src/sim/etudes/facts.js';
import { COMPOSER, perform } from '../../src/game/composer/index.js';
import { FACTS, ETUDES as WORDS, PIECES, whyOf } from '../../src/ui/words/etudes.js';
import { FINISHES, finishOf } from '../../src/shared/finishes.js';
import { INSTRUMENTS } from '../../src/shared/tour.js';
import { Records } from '../../src/ui/records.js';
import { starsIn } from '../../src/ui/star.js';

const still = { mx: 0, mz: 0, aim: 0, fire: false, dash: false };
const said = [];
const note = words => said.push(words);
const limits = ({ most, well, best }) => [most, well.most, well.least, best.most, best.least].filter(Boolean);

// ── the book ────────────────────────────────────────────────────────────────
{
  assert.equal(BOOKS.length, INSTRUMENTS.length);
  const facts = createFacts();
  const names = new Set();
  const asks = new Set();
  for (const piece of ETUDES) {
    const { id, goal, floor, instrument } = piece;
    const words = PIECES[id];
    assert(words?.line && words.well && words.best && words.tip, `${id} has its words`);
    for (const k of ['line', 'well', 'best', 'tip'])
      assert(words[k].length <= 76, `${id}: ${k} is short enough to be read`);
    names.add(words.name);
    assert(
      INSTRUMENTS[instrument].stops.some(stop => stop.id === floor),
      `${id} is played on its own instrument`,
    );
    assert(goal[0] in facts && FACTS[goal[0]].goal, `${id}: ${goal[0]} is counted, and named`);
    for (const limit of limits(piece)) for (const fact in limit) assert(fact in facts, `${id}: ${fact} is counted`);
    for (const why of [...Object.keys(piece.most || {}), 'hp', 'nobody'])
      assert(whyOf(id, why).split(' ').length <= 3, `${id}: ${why} is said in three words`);
    asks.add(goal[0]);
    assert(COMPOSER[id], `${id} can be heard`);
  }
  for (const book of BOOKS) {
    if (!book.length) continue; // an instrument nobody has written for yet
    assert.equal(book.length, 8);
    assert(book.at(-1).finale, 'the eighth is the boss');
  }
  assert.equal(names.size, ETUDES.length);
  assert(asks.size >= 26, `${asks.size} different things to be after`);
  note(`${ETUDES.length} pieces, ${asks.size} different things to do`);
}

// ── they can be done ────────────────────────────────────────────────────────
{
  // A machine whose sines round another way throws a little differently, so a few beginnings are allowed: everybody has more than one go.
  const LATE = [0, 0.1, 0.2, 0.3];
  let all = 0;
  let longest = 0;
  for (const { id } of ETUDES) {
    let best = null;
    for (const late of LATE) {
      const W = createWorld({ etude: id });
      const E = perform(W, undefined, null, { late, patience: 60 });
      if (!best || starsIn(E.stars) > starsIn(best.stars)) best = { stars: E.stars, t: W.t };
      if (E.stars === 7) break;
    }
    assert(starsIn(best.stars) >= 2, `${id}: the composer gets two stars at least (${best.stars})`);
    assert(best.t < 60, `${id} is a little piece`);
    if (best.stars === 7) all++;
    longest = Math.max(longest, best.t);
  }
  assert(all >= 30, `${all} of them to perfection`);
  note(`all done, ${all} with every star, the longest in ${longest.toFixed(0)} s`);
}

// ── and not by doing nothing ────────────────────────────────────────────────
{
  const whys = new Set();
  for (const { id } of ETUDES) {
    const W = createWorld({ etude: id });
    while (W.mode === 'play' && W.t < 40) step(W, still);
    assert(!(W.etude.stars & 2), `${id} isn’t won by standing still`);
    if (W.etude.why) whys.add(W.etude.why);
  }
  assert(whys.has('hp') && whys.has('time'));
}

// ── losing one ──────────────────────────────────────────────────────────────
{
  const lose = (id, play) => {
    const W = createWorld({ etude: id });
    const heard = [];
    perform(W, play, () => heard.push(...W.events.map(e => e.type)), { patience: 30 });
    assert.equal(W.mode, 'lost', `${id} can be lost`);
    assert.equal(heard.filter(type => type === 'lost').length, 1);
    return W.etude;
  };
  const E = lose('pizzicato', function* (h) {
    yield* h.wait(0.6);
    yield* h.lay(-2);
    yield* h.walk(h.me.x - 4, h.me.z);
    yield* h.lay(-2);
  });
  assert.equal(E.why, 'wires');
  const noise = lose('tacet', function* (h) {
    yield* h.lay(0);
  });
  assert.equal(whyOf('tacet', noise.why), 'Not a sound');
  const let_ = lose('sostenuto', function* (h) {
    yield* h.take(8, 0);
    h.now.fire = false;
    yield;
  });
  assert.equal(let_.why, 'lets');
  // A star is gone the moment it can't be had, and only that one.
  const W = createWorld({ etude: 'volante' });
  W.etude.n.arrows = 3;
  assert.deepEqual([inReach(W.etude, 1), inReach(W.etude, 2)], [true, false]);
}

// ── the same go every time, and nothing to do with the night ────────────────
{
  const twice = [0, 5].map(tries => {
    const W = createWorld({ seed: 1, etude: 'sforzando', tries });
    perform(W);
    return JSON.stringify([W.etude.n, W.player.x, W.t]);
  });
  assert.equal(twice[0], twice[1]);
  assert.equal(createWorld({ seed: 1 }).etude, undefined);
}

// ── what is kept, and what it buys ──────────────────────────────────────────
{
  const records = new Records({ persistent: false });
  records.star('tacet', 1);
  records.star('tacet', 4);
  assert.equal(records.etude('tacet'), 5, 'stars add up, from one go to another');
  assert.equal(records.stars, 2);
  assert.equal(records.reel, 'brass');
  assert.equal(finishOf('nonsense').id, 'brass');
  assert.equal(FINISHES.at(-1).stars, ETUDES.length * 3, 'the last is for all of them');
  FINISHES.forEach(({ id, stars }, i) => {
    assert(WORDS.finishes[id], `${id} has a name`);
    if (i) assert(stars > FINISHES[i - 1].stars);
  });

  // What a finish costs has gone up as there came to be more études. Whoever had one has it still, and it stays had.
  const PLACE = 'overstrung.records';
  const save = {};
  globalThis.localStorage = { getItem: k => save[k] ?? null, setItem: (k, v) => (save[k] = v) };
  const older = (stars, more) => {
    const etudes = {};
    ETUDES.forEach(({ id }, i) => (etudes[id] = (1 << Math.max(0, Math.min(3, stars - i * 3))) - 1));
    save[PLACE] = JSON.stringify({ best: {}, won: {}, taught: [], etudes, ...more });
    return new Records();
  };
  const names = records => records.finishes.map(one => one.id);
  const kept = older(56, { reel: 'pearl' });
  assert.equal(kept.stars, 56);
  assert(names(kept).includes('pearl') && !names(kept).includes('lacquer'), 'pearl was 56 once');
  assert(names(older(96)).includes('dust'), 'every star there was');
  assert(!names(older(55)).includes('pearl'));
  older(56).star(ETUDES[30].id, 1);
  assert(names(new Records()).includes('pearl'), 'and it is written down');
  assert(!names(older(57, { finishes: ['brass'] })).includes('pearl'), 'but whoever is new to it pays what it costs');
  assert.equal(older(0, { reel: 'nonsense', finishes: 7 }).reel, 'brass', 'a save somebody has been at still opens');
  delete globalThis.localStorage;
}
console.log(`ok   the études: ${said.join('; ')}`);
