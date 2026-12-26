/* The road: that every seed draws a road worth walking, that anybody can be met on any floor and beaten there, that you choose one part of three
   and no more, that each part does what its tag says, and that it goes round again. */
import { Stopwatch } from '../../src/ui/medals.js';
import assert from 'node:assert/strict';
import { createWorld, nextLap, step } from '../../src/sim/index.js';
import { createBot } from '../../src/dev/bot/index.js';
import { ACTS, COST, HEADLINERS, getsOn } from '../../src/sim/road/casting.js';
import { STOPS, drawRoad } from '../../src/sim/road/index.js';
import { FITTINGS, threeOf } from '../../src/sim/road/fittings.js';
import { FITTING_KINDS, platesOf } from '../../src/shared/fittings.js';
import { depthInside, useFloor } from '../../src/shared/arena.js';
import { INSTRUMENTS, TOUR } from '../../src/shared/tour.js';
import { seededRandom } from '../../src/shared/random.js';
import { NIGHTS } from '../../src/sim/instruments/index.js';
import { trapSize } from '../../src/sim/strings/spaces.js';
import { spawnEnemy } from '../../src/sim/enemies/spawn.js';
import { shoot } from '../../src/sim/shoot.js';
import { createString } from '../../src/sim/strings/wire.js';
import { wiresOf } from '../../src/sim/strings/weapon.js';
import { TUNE } from '../../src/sim/tuning.js';
import { ROAD_EVENTS } from '../../src/audio/reactions/road-events.js';
import { WORLD_EVENTS } from '../../src/audio/reactions/world-events.js';
import { TEXT } from '../../src/ui/words/index.js';

const still = { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false };
const said = [];
const note = words => said.push(words);

// ── the road that is drawn ──────────────────────────────────────────────────
{
  const floors = new Set();
  const acts = new Set();
  const lasts = new Set();
  const heads = new Set();
  const seen = new Set();
  for (let seed = 1; seed <= 600; seed++)
    for (const lap of [0, 1, 3]) {
      const road = drawRoad(seed, { lap });
      const { stops, bill } = road;
      assert.equal(stops.length, STOPS);
      assert.equal(new Set(stops.map(s => s.id)).size, STOPS, 'no floor twice');
      stops.forEach((stop, i) => {
        floors.add(stop.id);
        assert.equal(TOUR.find(s => s.id === stop.id).instrument, stop.instrument);
        if (i) assert.notEqual(stop.instrument, stops[i - 1].instrument, 'never the same instrument twice running');
        const here = bill.filter(wave => wave.stop === i);
        assert(here.length === 2 || here.length === 3, `${here.length} encounters at a stop`);
        assert.equal(bill[stop.wave], here[0]);
      });
      const last = stops.at(-1);
      assert.equal(last.id, INSTRUMENTS[last.instrument].stops.at(-1).id);
      assert.deepEqual(bill.at(-1).groups, NIGHTS[last.instrument].waves.at(-1).groups);
      assert.equal(bill.filter(w => w.finale).length, 1);
      lasts.add(last.id);
      for (const [n, at] of [2, 5].entries()) {
        const { name } = bill.filter(w => w.stop === at).at(-1);
        const head = HEADLINERS[n].find(h => h.name === name);
        assert(head, `${name} is somebody`);
        assert(!head.only || head.only === stops[at].id, `${name} is at home`);
        heads.add(name);
      }
      const great = new Set([bill.at(-1), ...[2, 5].map(at => bill.filter(w => w.stop === at).at(-1))]);
      for (const wave of bill) {
        if (great.has(wave) || wave.territory) continue;
        acts.add(wave.name);
        const [, a, b] = ACTS.find(([name]) => name === wave.name);
        const final = wave.groups.at(-1);
        assert(final.includes(a) && final.includes(b), 'the act is on the bill');
        for (const group of wave.groups) {
          assert(group.length <= (lap ? 8 : 6), `a crowd of ${group.length}`);
          group.forEach((kind, i) => assert(getsOn(group.slice(0, i), kind), `${group} don't get on`));
          for (const kind of group) assert(COST[kind].from <= wave.stop + lap * STOPS, `${kind} too soon`);
        }
      }
      if (!lap) seen.add(stops.map(s => s.id).join());
    }
  assert.equal(floors.size, TOUR.length, 'every floor there is');
  assert.equal(lasts.size, INSTRUMENTS.length, 'any of the great ones');
  assert.equal(acts.size, ACTS.length, 'every act gets its night');
  assert.equal(heads.size, HEADLINERS.flat().length);
  assert(seen.size > 590, 'different every time');
  assert.deepEqual(drawRoad(7).bill, drawRoad(7).bill);
  note(`600 seeds, ${seen.size} different roads, ${acts.size} acts`);
}

// ── anybody, anywhere ───────────────────────────────────────────────────────
/** A floor with one encounter on it, and a player who can't be beaten. How long it takes. */
function meet(id, group, most = 400) {
  const W = createWorld({ seed: 11, road: true });
  const stop = TOUR.find(s => s.id === id);
  W.road.stops[0] = { ...stop, wave: 0, n: 1 };
  W.road.bill = [
    { name: 'test', groups: [group], stop: 0 },
    { name: 'test', groups: [['thimble']], stop: 0 },
  ];
  useFloor(id);
  W.area = id;
  const bot = createBot({ skill: 0.95, seed: 3 });
  for (let i = 0; i < most * 60; i++) {
    W.player.hp = W.player.maxHp;
    step(W, bot(W));
    for (const f of W.enemies) assert(Number.isFinite(f.x + f.z + f.vx + f.vz), `${f.kind} on ${id}`);
    if (W.wave > 1) return i / 60;
  }
  throw new Error(`${group} on ${id} is never over: ${W.enemies.map(f => `${f.kind} ${f.mode}`)}`);
}
{
  let slowest = [0];
  const groups = Object.keys(COST).map(kind => [kind]);
  for (const { groups: list, only } of HEADLINERS.flat()) if (!only) groups.push(...list);
  for (const { id } of TOUR)
    for (const group of groups) {
      const took = meet(id, group);
      if (took > slowest[0]) slowest = [took, group.join('+'), id];
    }
  for (const { groups: list, only } of HEADLINERS.flat()) if (only) meet(only, list[0]);
  for (const [i, [, a, b]] of ACTS.entries())
    for (let k = 0; k < 3; k++) meet(TOUR[(i * 3 + k * 5) % TOUR.length].id, [a, b]);
  note(`everybody beaten on every floor; slowest ${slowest[1]} on ${slowest[2]}, ${slowest[0].toFixed()} s`);
}

// ── three on the floor ──────────────────────────────────────────────────────
/** Won, up to the first choice. */
function crossroads(seed = 3, order = []) {
  const W = createWorld({ seed, road: { lap: 1, order } });
  for (let i = 0; i < 600 && !W.road.parts.length; i++) step(W, still);
  return W;
}
for (let seed = 1; seed <= 60; seed++) {
  const W = crossroads(seed);
  const { parts } = W.road;
  assert.equal(parts.length, 3);
  assert.equal(new Set(parts.map(c => c.kind)).size, 3);
  for (const c of parts) assert(depthInside(c.x, c.z) > 1, `${c.kind} can be reached`);
  for (let i = 0; i < 60 * 30; i++) step(W, still);
  assert.equal(W.road.parts.length, 3, 'nothing is taken by standing about, wherever you happened to be');
  assert.equal(W.enemies.length, 0, 'and nobody comes until you have chosen');
  const c = parts[seed % 3];
  const { kind } = c;
  W.player.x = c.x + 3 * (c.x > 0 ? -1 : 1);
  W.player.z = c.z;
  step(W, still);
  W.player.x = c.x;
  let events = [];
  for (let i = 0; i < 90; i++) {
    step(W, still);
    events = events.concat(W.events.filter(e => e.type === 'fitted' || e.type === 'partLeft').map(e => e.type));
  }
  assert.deepEqual(events.sort(), ['fitted', 'partLeft', 'partLeft']);
  assert.equal(W.fittings[kind], 1);
  assert.deepEqual(W.road.order, [kind]);
  for (let i = 0; i < 300; i++) step(W, still);
  assert.equal(W.wave, 1);
}
{
  const chance = seededRandom(1);
  for (let i = 0; i < 3000; i++) {
    const W = { fittings: { silk: 1, sparepeg: i % 3, spur: 1 } };
    const three = threeOf(W, chance);
    assert(!three.includes('spur') && !three.includes('silk'), 'nothing you have already');
    assert(!three.includes('bumper'), 'nothing that quarrels with it');
    if (i % 3 === 2) assert(!three.includes('sparepeg'));
  }
  const all = Object.fromEntries(Object.keys(FITTINGS).map(k => [k, FITTINGS[k].most || 1]));
  assert.deepEqual(threeOf({ fittings: all }, chance), []);
  assert.deepEqual(Object.keys(FITTINGS).toSorted(), FITTING_KINDS.toSorted(), 'each has been drawn');
  for (const kind in FITTINGS) {
    assert(platesOf(kind).length && TEXT.road.parts[kind]?.length === 2, `${kind} has a face and a tag`);
    for (const { out } of platesOf(kind))
      for (const [x, y] of out) assert(Math.max(Math.abs(x), Math.abs(y)) < 0.73, `${kind} fits`);
  }
}
{
  // With everything on, the road simply goes on.
  const every = Object.keys(FITTINGS).filter(k => k !== 'silk');
  const W = createWorld({ seed: 2, road: { lap: 1, order: [...every, 'sparepeg'] } });
  for (let i = 0; i < 600; i++) step(W, still);
  assert.equal(W.wave, 1);
}

// ── what each does ──────────────────────────────────────────────────────────
function room(...fittings) {
  const W = createWorld({ seed: 5, road: { order: fittings } });
  useFloor((W.area = 'soundboard'));
  W.script.wait = 1e9;
  W.player.x = 0;
  W.player.z = 3;
  return W;
}
function stands(W, kind, x, z) {
  const f = spawnEnemy(W, kind, x, z);
  f.enter = 0;
  f.ghost = false;
  return f;
}
/** One of yours, standing. `aim`: what it is square to. */
function wire(W, x, z, aim) {
  const s = createString(W, x, z, aim);
  s.la = s.lb = 1;
  s.mode = 'set';
  W.strings.push(s);
  return s;
}
const run = (W, ticks, input = still, each) => {
  const seen = {};
  for (let i = 0; i < ticks; i++) {
    step(W, typeof input === 'function' ? input(i) : input);
    for (const e of W.events) (seen[e.type] ||= []).push(e);
    each?.(i);
  }
  return seen;
};
const up = W => W.strings.filter(s => s.mode === 'set' && !s.old).length;
const HALF = Math.PI / 2;
const TESTED = {
  sparepeg() {
    const lay = (...f) => {
      const W = room(...f);
      for (let n = 0; n < 7; n++) {
        W.player.x = n * 2.4 - 8;
        run(W, 14, { ...still, fire: true, aim: 0 });
        run(W, 26, { ...still, aim: 0 });
      }
      return up(W);
    };
    const most = lay();
    assert.equal(lay('sparepeg'), most + 1);
    assert.equal(lay('sparepeg', 'sparepeg'), most + 2);
    assert.equal(lay('longscale'), most - 1);
  },
  longscale() {
    assert(trapSize(room('longscale')) > trapSize(room()) * 1.5);
    assert.equal(wiresOf(room('longscale')), TUNE.most - 1);
  },
  silk() {
    const goes = (...f) => {
      const W = room(...f);
      wire(W, 0, 0, HALF);
      const t = stands(W, 'thimble', 5, -0.6);
      let far = 0;
      run(W, 40, still, () => (far += Math.hypot(t.vx, t.vz)));
      const at = [t.x, t.z];
      return Math.hypot(at[0] - 5, at[1] + 0.6) / (far || 1);
    };
    assert(goes('silk') < goes() * 0.6, 'they wade');
  },
  bumper() {
    const W = room('bumper');
    const s = wire(W, 0, 0, HALF);
    const f = stands(W, 'thimble', 3, -0.9);
    const seen = run(W, 200, still, () => {
      if (!f.stun) f.vz = 5;
    });
    assert(seen.bumper?.length && s.wear > 0, 'it kicks, and it costs the wire');
    assert(!run(room(), 1).bumper);
  },
  shortfuse() {
    const W = room('shortfuse');
    const s = wire(W, 0, 0, HALF);
    const f = stands(W, 'gecko', 6, 1.2);
    const { hp } = f;
    s.wear = 99;
    shoot(W, 0, 2.5, -HALF, 14);
    const seen = run(W, 40);
    assert(seen.fuse?.length, 'it goes off');
    assert(f.dead || f.hp < hp, 'along the whole of it');
  },
  catgut() {
    const W = room('catgut');
    const s = drawn(W);
    assert(
      W.shots.some(q => q.mine && q.charged),
      'it goes through',
    );
    assert(s.mode === 'gone' || !W.strings.includes(s), 'and the wire is spent');
  },
  nutcracker() {
    const W = room('nutcracker');
    drawn(W);
    run(W, 2);
    assert.equal(W.shots.filter(q => q.mine).length, 6, 'two make six');
    assert(W.shots.filter(q => q.mine).every(q => q.chip));
  },
  twinbarrel() {
    const W = room('twinbarrel');
    W.overdrive = W.spare = true;
    drawn(W);
    run(W, 2);
    assert(W.overdrive && !W.spare, 'one gone, one to go');
  },
  stitch() {
    const W = room('stitch');
    const seen = run(W, 60, i => ({ ...still, mx: 1, dash: i === 1 }));
    assert.equal(seen.stitch?.length, 1);
    assert.equal(up(W), 1);
    const s = W.strings[0];
    assert(Math.abs(s.a[1] - s.b[1]) < 1, 'along the way you went');
  },
  plectrum() {
    const W = room('plectrum');
    wire(W, 0, 1, HALF);
    stands(W, 'cushion', 0, -4);
    const seen = run(W, 30, i => ({ ...still, mz: -1, dash: i === 1 }));
    assert(seen.strum?.length, 'it spits');
    const plain = room();
    wire(plain, 0, 1, HALF);
    stands(plain, 'cushion', 0, -4);
    assert(!run(plain, 30, i => ({ ...still, mz: -1, dash: i === 1 })).strum);
  },
  spur() {
    const cool = (...f) => {
      const W = room(...f);
      W.player.z = 0;
      run(W, 80, { ...still, mz: 1, fire: true });
      stands(W, 'thimble', 0, 0);
      let least = 9;
      const seen = run(
        W,
        24,
        i => ({ ...still, fire: true, dash: i === 0 }),
        i => i > 1 && (least = Math.min(least, W.player.cool)),
      );
      assert(seen.dash[0].arrow, 'off the string');
      return [!!seen.spur, least];
    };
    assert.deepEqual(cool('spur'), [true, 0]);
    assert.equal(cool()[0], false);
  },
  lodestone() {
    const past = (...f) => {
      const W = room(...f);
      const s = wire(W, 0, 1.5, -HALF);
      s.mode = 'hold';
      W.player.string = s.id;
      W.player.mode = 'hold';
      shoot(W, 4, -4, HALF, 7);
      const q = W.shots[0];
      run(W, 20, { ...still, fire: true });
      return q.vx;
    };
    assert(past('lodestone') < past() - 1, 'it comes to you');
  },
  snail() {
    const goes = (...f) => {
      const W = room(...f);
      const s = wire(W, 0, 1.5, -HALF);
      s.mode = 'hold';
      W.player.string = s.id;
      W.player.mode = 'hold';
      run(W, 25, { ...still, mz: 1, fire: true });
      shoot(W, 5, -6, HALF, 7);
      const q = W.shots.at(-1);
      run(W, 20, { ...still, mz: 1, fire: true });
      return q.z + 6;
    };
    assert(goes('snail') < goes() * 0.6, 'they crawl');
  },
  anchor() {
    const [W, seen] = trap(['anchor'], W => stands(W, 'cushion', -5, 0));
    assert(seen.dragged, 'the neighbour is pulled up');
    assert(W.enemies.find(f => f.kind === 'cushion'));
  },
  pigeon() {
    // Somebody well off to one side of where a shot would bounce to.
    let sent = null;
    for (let wait = 1; wait < 40 && !sent; wait++) {
      const W = room('pigeon');
      const f = stands(W, 'cushion', 8, 2);
      shoot(W, 0, -2, HALF, 9);
      const seen = run(W, wait + 12, i => ({ ...still, fire: i > wait }));
      if (seen.twang?.some(e => e.parry)) sent = [W.shots.find(q => q.mine), f];
    }
    assert(sent?.[0], 'parried');
    const [q, f] = sent;
    assert(q.charged && q.vx > 5, 'and off to whoever is about');
    assert(Math.abs(Math.atan2(q.vz, q.vx) - Math.atan2(f.z - q.z, f.x - q.x)) < 0.4);
  },
  clapper() {
    const answers = (...f) => trap(f, W => (wire(W, 4, 0, 0), stands(W, 'cushion', 8, 0)))[1].strum?.length;
    assert(answers('clapper') >= 1);
    assert.equal(answers(), undefined);
  },
  plate() {
    assert(trap(['plate'], W => (W.owed = 0))[1].charm, 'one is enough');
    assert(!trap([], W => (W.owed = 0))[1].charm);
  },
  piggy() {
    const left = (...f) => trap(f, W => pair(W, (W.player.hp = 2)))[0].player.hp;
    assert.equal(left('piggy'), left() + 1);
  },
};
const pair = W => stands(W, 'thimble', -9.2, -4);
/** Somebody in the far corner, and a string shut across it. */
function trap(fittings, also, who = 'thimble') {
  const W = room(...fittings);
  W.player.x = -7.2;
  W.player.z = -1.8;
  W.player.safe = 99;
  stands(W, who, -10, -4.6);
  also?.(W);
  const aim = Math.atan2(-2.8, -2.8);
  const seen = run(
    W,
    220,
    i => ({ ...still, aim, fire: i > 0 && i < 4 }),
    () => (W.shots.length = W.charms.length = 0),
  );
  assert(
    seen.chord?.some(e => e.cause === 'close'),
    'it shuts',
  );
  return [W, seen];
}
/** A string held, two pieces of lead on it, drawn all the way, and let go. */
function drawn(W) {
  W.player.z = 0;
  run(W, 14, { ...still, fire: true });
  run(W, 8, { ...still, fire: true });
  const s = W.strings[0];
  assert.equal(s?.mode, 'hold');
  for (const x of [-1, 1]) shoot(W, x, -3, HALF, 10);
  run(W, 70, { ...still, mz: 1, fire: true }, () => (W.player.hp = 5));
  assert.equal(s.loads, 2, 'two on the wire');
  assert(s.pull > 0.8, `drawn ${s.pull}`);
  step(W, still);
  assert(
    W.events.some(e => e.type === 'loose'),
    'let go',
  );
  return s;
}
for (const kind in FITTINGS) {
  assert(TESTED[kind], `${kind} is tried`);
  try {
    TESTED[kind]();
  } catch (e) {
    e.message = `${kind}: ${e.message}`;
    throw e;
  }
}

// ── the whole way ───────────────────────────────────────────────────────────
function walk(seed, skill, road = true) {
  const W = createWorld({ seed, road });
  const bot = createBot({ skill, seed });
  const seen = {};
  let since = 0;
  let wave = 0;
  for (let i = 0; i < 60 * 2400 && W.mode === 'play'; i++) {
    step(W, bot(W));
    for (const e of W.events) seen[e.type] = (seen[e.type] || 0) + 1;
    if (W.wave !== wave) [wave, since] = [W.wave, i];
    assert(i - since < 60 * 400, `seed ${seed} has come to a stop at ${W.road.bill[W.wave - 1]?.name} on ${W.area}`);
  }
  return { W, seen };
}
{
  const all = {};
  let far = 0;
  let won = null;
  const ends = [];
  for (let seed = 1; seed <= 12; seed++) {
    const { W, seen } = walk(seed, 0.85);
    ends.push(W.mode === 'won' ? 'home' : W.road.stop + 1);
    if (W.mode === 'won') won ||= W;
    far = Math.max(far, W.road.stop);
    for (const k in seen) all[k] = (all[k] || 0) + seen[k];
    assert.equal(W.road.order.length, W.road.stop, 'a part for each stop behind you');
  }
  assert(won, 'somebody gets home');
  for (const type of ['fitted', 'fuse', 'strum', 'stitch', 'dragged', 'bumper', 'spur'])
    assert(all[type], `${type} happens by itself`);
  note(`twelve walks: ${ends.join(' ')}`);
  const carried = nextLap(won);
  const { W } = walk(won.road.seed, 0.85, carried);
  assert.equal(W.road.lap, 1);
  assert(W.tally.score > won.tally.score, 'the score goes on');
  assert.deepEqual(W.road.order.slice(0, 8), won.road.order, 'and so does all you wear');
  assert(W.road.order.length > 8, 'with one more, for the boss');
}
{
  const [a, b] = [walk(9, 0.6), walk(9, 0.6)];
  assert.deepEqual([a.W.tick, a.W.tally, a.W.road.order], [b.W.tick, b.W.tally, b.W.road.order], 'the same road twice');
  const W = createWorld({ seed: 4, road: true });
  for (let i = 0; i < 60 * 240 && W.mode === 'play'; i++) step(W, still);
  assert.equal(W.mode, 'lost', 'it can’t be stood through');
  assert.equal(createWorld({ seed: 4 }).road, null);
}
// What is walked on the road earns nobody's medal at home.
const watch = new Stopwatch();
watch.reset();
const tally = { time: 0, hurts: 0, best: 0 };
for (const n of [1, 5, 9])
  assert.equal(watch.see({ heard: [{ type: 'wave', n }], tally: { ...tally, time: n * 20 }, road: {} }), null);

{
  // The score counts its warmth in whole steps, and every new thing that happens is heard and seen.
  const heard = [];
  const deaf = { now: 0, note() {}, one() {}, score: { wave: n => heard.push(n) } };
  for (let n = 1; n <= 24; n++) WORLD_EVENTS.wave(deaf, { n }, { road: {} });
  assert(heard.every(Number.isInteger) && heard.at(-1) > heard[0]);
  for (const type of ['parts', 'fitted', 'partLeft', 'fuse', 'strum', 'stitch', 'dragged', 'bumper', 'spur'])
    assert(ROAD_EVENTS[type], `${type} is heard`);
}
console.log(`ok   the road: ${said.join('; ')}`);
