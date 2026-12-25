// Five stops inside the piano. Each brings one new thing in alone, lets you learn it, then mixes it with what you know.
// What they teach together is the trap: the thimbles show it, the marble tries it, the pincushion needs it, the scissors cut it.
import { STOP_LENGTH, TOUR, stopAt } from '../shared/tour.js';
import { dropString } from './strings/wire.js';
import { mend } from './combat.js';
import { spawnEnemy } from './enemies/spawn.js';
import { depthInside, keepIn, useFloor } from '../shared/arena.js';
import { hyp } from '../shared/math.js';
import { findSpaces, inSmallSpace } from './strings/chords.js';
import { dropOld, standOld } from './strings/old.js';
import { DT } from './tuning.js';

/** The night begins in the narrow left end, walled off by a string that was there before you, looking up it at a thimble too dazed
    to spit. Aimed anywhere near it, the first string you ever fire shuts it in. */
const LANE = { x: -9.2, z: 3, wire: -6.5 };
const FIRST = { kind: 'thimble', x: -9, z: -3.5, dazed: 8 }; // seconds before it will spit

/** Whoever comes first to a new floor stands where its walls would hold it, so the first thing you see there is a door to string. */
const BAY = { kind: 'bobbin', x: -6.9, z: -4.6 };
const PEN = { kind: 'fork', x: 2.6, z: -4.7 };
const ROOM = { kind: 'bunny', x: -9.5, z: -3.5 };
const WING = { kind: 'cymbal', x: 10.6, z: -3 };

const CHAMPIONS = { captain: 'thimble', conductor: 'fork', shears: 'scissors' };
const marbles = (...counts) => counts.map(n => Array(n).fill('marble'));
const WAVES = [
  // Soundboard. The first straight lane gives way to a diagonal bank.
  { name: 'Thimbles', groups: [[FIRST], ['thimble'], ['thimble', 'thimble']] },
  { name: 'The Marble', groups: [['marble'], ['marble', 'thimble']] },
  {
    name: 'Pinball Alley',
    rail: [2, 0, -0.45],
    groups: [
      ['marble', 'marble'],
      ['marble', 'thimble'],
    ],
  },
  { name: 'Silver Captain', groups: [['captain'], ['captain', 'thimble']] },

  // Hammers. Learn to return gears, keep a moth off your wire, then pin a target that cannot be shot.
  { name: 'Bobbin', groups: [[BAY], ['bobbin', 'thimble']] },
  {
    name: 'Gear Train',
    rail: [-3, 0, 0.35],
    groups: [
      ['bobbin', 'bobbin'],
      ['moth', 'thimble'],
      ['moth', 'bobbin'],
    ],
  },
  { name: 'The Pincushion', groups: [['cushion'], ['cushion', 'bobbin']] },
  { name: 'The Desk Bell', groups: [['bell']] },

  // Keys. The split clears your old strings, so plan the opening cut.
  { name: 'Tuning Fork', groups: [[PEN], ['fork', 'bobbin']] },
  { name: 'Split the Keys', territory: true, groups: marbles(2, 3) },
  {
    name: 'Crossfire',
    rail: [0, 0, 0.6],
    groups: [
      ['fork', 'fork'],
      ['bobbin', 'fork', 'thimble'],
    ],
  },
  { name: 'The Conductor', groups: [['conductor'], ['conductor', 'marble']] },

  // Pedals. Chase a family into one corner. Blades, which can open the very pocket you just closed. Then the mother of them all.
  {
    name: 'Roundup',
    rail: [3, 0, -0.25],
    groups: [[ROOM], ['bunny', 'cushion'], ['cushion', 'marble', 'marble']],
  },
  { name: 'Scissors', groups: [['scissors'], ['scissors', 'bunny']] },
  { name: 'Bell & Blades', groups: [['shears', 'bell']] },
  { name: 'Dust Mother', groups: [['mother']] },

  // Concert. Three rounds of glass, two champions, a crash to shelter from, one last chance to reload.
  { name: 'Curtain Call', territory: true, groups: marbles(3, 4, 5) },
  { name: 'Duet', groups: [['captain', 'conductor']] },
  {
    name: 'Last Stand',
    groups: [[WING], ['cymbal', 'moth', 'bobbin'], ['shears', 'cushion']],
  },
  { name: 'The Metronome', groups: [['metronome']] },
];

// The practice menu starts immediately before the real announcement.
export const floorStarts = WAVES.flatMap(({ territory, name }, wave) => (territory ? [{ name, wave }] : []));
// seconds
const BREATH = 2.2; // between waves
const BEAT = 0.8; // between groups
const RECLAIM = 1.8; // leave the final cut and the points on screen between floors
const CALL = 0.9; // from the name of a wave to the first of it

/** Encore: the same creatures for as long as you last. A purse is spent on each wave, and it grows. */
const ENCORE = {
  names: ['Da Capo', 'Crescendo', 'Stretto', 'The Metronome'], // over and over: every fourth is the boss
  cost: { thimble: 1, marble: 2, cushion: 2, bobbin: 2, fork: 2, bunny: 2, moth: 2, cymbal: 3, scissors: 3, bell: 4 },
  purse: 4, // for the first of them
  richer: 1.1, // ...and this much more for each one after
  groups: 2,
  crowd: 5, // most on the floor together
  pair: 2, // most of one kind, thimbles aside
  // against the wave before, and as far as it goes
  rest: { by: 0.95, to: 0.5 },
  shot: { by: 1.015, to: 1.35 },
};

/** createWorld({ wave: n }) begins after the nth wave, so BOSS_START goes straight to the boss. */
export function stepWaves(W) {
  if (W.mode !== 'play' || W.enemies.length) return;
  const at = W.script;
  at.wait -= DT;
  if (at.wait > 0) return;
  if (at.fresh) return announce(W, at);
  if (W.territory && at.group > 0) {
    clearFloor(W);
    W.round = at.group + 1;
    mend(W); // the next floor adds a marble, and gives back one turn of wire
  }
  place(W, at.groups[at.group]);
  at.fresh = ++at.group >= at.groups.length;
  at.wait = at.fresh ? BREATH : W.territory ? RECLAIM : BEAT;
}

// Reset only the dividing floor. Health, score and the loaded power-ups
// carry through every round. Rebuild cells before choosing spawn positions.
function clearFloor(W) {
  for (const s of W.strings) dropString(W, s);
  W.cells = findSpaces(W);
  W.claimed = [];
  W.percent = 0;
  W.secured = false;
  W.floorBonus = 0;
}

function announce(W, at) {
  if (W.wave > 1) dropOld(W); // the first one has had two waves to be of use
  const wave = W.encore ? compose(W, W.wave) : WAVES[W.wave];
  if (!wave) return;
  W.wave++;
  W.finale = !W.encore && W.wave % STOP_LENGTH === 0;
  const from = W.area;
  W.area = TOUR[W.encore ? (W.wave - 1) % TOUR.length : stopAt(W.wave)].id;
  // A territory challenge starts with a clean floor. Only your cuts count.
  // Wire hooked to one rim can't cross another: a new place starts with a clean floor too.
  if (wave.territory || W.territory || W.area !== from) {
    useFloor(W.area);
    clearFloor(W);
    keepIn(W.player);
  }
  W.territory = !!wave.territory;
  W.round = W.territory ? 1 : 0;
  W.rounds = W.territory ? wave.groups.length : 0;
  if (wave.rail) standOld(W, ...wave.rail);
  if (W.wave > 1) mend(W);
  if (!W.encore && W.wave > 1 && W.area !== from) mend(W); // whoever kept the last stop has paid for another turn
  at.fresh = false;
  at.groups = wave.groups;
  at.group = 0;
  at.wait = CALL;
  W.events.push({ type: 'wave', n: W.wave, name: wave.name });
}

function compose(W, n) {
  const E = ENCORE;
  const { rules } = W;
  if (n > 0) {
    rules.rest = Math.max(E.rest.to, rules.rest * E.rest.by);
    rules.shot = Math.min(E.shot.to, rules.shot * E.shot.by);
  }
  const name = E.names[n % E.names.length];
  if (name === 'The Metronome') return { name, groups: [['metronome']] };
  const purse = (E.purse + n * E.richer) / E.groups;
  return { name, groups: Array.from({ length: E.groups }, () => hire(W, purse)) };
}
/** Whoever this much will buy. */
function hire(W, purse) {
  const group = [];
  const kinds = Object.keys(ENCORE.cost);
  while (group.length < ENCORE.crowd) {
    const able = kinds.filter(
      k =>
        ENCORE.cost[k] <= purse &&
        (k === 'thimble' || group.filter(g => g === k).length < (k === 'bell' ? 1 : ENCORE.pair)),
    );
    if (!able.length) break;
    const kind = able[Math.floor(W.rand(0, able.length))];
    group.push(kind);
    purse -= ENCORE.cost[kind];
  }
  return group;
}

export function openLane(W) {
  const p = W.player;
  p.x = LANE.x;
  p.z = LANE.z;
  standOld(W, LANE.wire, 0, 0);
}

/** Well apart, well away from you, and never straight into a trap. */
function place(W, kinds) {
  const p = W.player;
  const taken = [];
  for (const kind of kinds) {
    if (kind.kind) {
      spawnEnemy(W, kind.kind, kind.x, kind.z).dazed = kind.dazed;
      continue;
    }
    let best = null;
    for (let i = 0; i < 14; i++) {
      const x = W.rand(-9, 8);
      const z = W.rand(-5, 1.5);
      const apart = Math.min(4, ...taken.map(t => hyp(x - t.x, z - t.z)));
      const score =
        Math.min(7, hyp(x - p.x, z - p.z)) +
        apart -
        (inSmallSpace(W, x, z) ? 20 : 0) -
        (depthInside(x, z) < 1.7 ? 40 : 0);
      if (!best || score > best.score) best = { x, z, score };
    }
    taken.push(best);
    const champion = CHAMPIONS[kind];
    const foe = spawnEnemy(W, champion || kind, best.x, best.z);
    if (champion) foe.champion = true;
  }
}
