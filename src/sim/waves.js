// Who comes, when, and where to. The waves themselves are in instruments/.
import { INSTRUMENTS, STOP_LENGTH, TOUR, stopAt } from '../shared/tour.js';
import { NIGHTS } from './instruments/index.js';
import { dropString } from './strings/wire.js';
import { mend } from './combat.js';
import { ENEMIES } from './enemies/registry.js';
import { atCrossroads, crossroads, harden, readBill, rests } from './road/index.js';
import { spawnEnemy } from './enemies/spawn.js';
import { FLOOR, depthInside, keepIn, useFloor } from '../shared/arena.js';
import { hyp } from '../shared/math.js';
import { findSpaces, inSmallSpace } from './strings/chords.js';
import { dropOld, standOld } from './strings/old.js';
import { stepArrivals } from './etudes/index.js';
import { DT } from './tuning.js';

/** The night begins in the narrow left end, walled off by a string that was there before you, looking up it at a thimble too dazed
    to spit. Aimed anywhere near it, the first string you ever fire shuts it in. */
const LANE = { x: -9.2, z: 3, wire: -6.5 };

const WAVES = NIGHTS.flatMap(night => night.waves);
const CHAMPIONS = Object.assign({}, ...NIGHTS.map(night => night.champions));

// The practice menu starts immediately before the real announcement.
export const floorStarts = WAVES.flatMap(({ territory, name }, wave) => (territory ? [{ name, wave }] : []));
// seconds
const BREATH = 2.2; // between waves
const BEAT = 0.8; // between groups
const RECLAIM = 1.8; // leave the final cut and the points on screen between floors
const CALL = 0.9; // from the name of a wave to the first of it

/** Encore: one instrument and its creatures for as long as you last. A purse is spent on each wave, and it grows. Every fourth is the boss.
    What each creature costs, and what the four waves are called, is the instrument's to say. */
const ENCORE = {
  purse: 4, // for the first of them
  richer: 1.1, // ...and this much more for each one after
  groups: 2,
  crowd: 5, // most on the floor together
  pair: 2, // most of one kind, the cheapest aside
  // against the wave before, and as far as it goes
  rest: { by: 0.95, to: 0.5 },
  shot: { by: 1.015, to: 1.35 },
};

/** createWorld({ wave: n }) begins after the nth wave, so BOSS_START goes straight to the boss. */
export function stepWaves(W) {
  if (W.etude) return stepArrivals(W);
  if (W.mode !== 'play' || W.enemies.length) return;
  const at = W.script;
  if (W.road && at.fresh && atCrossroads(W)) return crossroads(W);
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

/** Which place wave `n` is fought in. An encore goes round the stops of one instrument. */
export function areaOf(W, n) {
  if (W.road) return W.road.stops[W.road.stop].id;
  if (!W.encore) return TOUR[stopAt(n)].id;
  const { stops } = INSTRUMENTS[W.instrument];
  return stops[Math.max(0, n - 1) % stops.length].id;
}

function announce(W, at) {
  if (W.wave > 1) dropOld(W); // the first one has had two waves to be of use
  const was = W.road?.stop;
  const wave = W.road ? readBill(W) : W.encore ? compose(W, W.wave) : WAVES[W.wave];
  if (!wave) return;
  W.wave++;
  W.finale = W.road ? !!wave.finale : !W.encore && W.wave % STOP_LENGTH === 0;
  const from = W.area;
  W.area = areaOf(W, W.wave);
  if (W.road) {
    W.instrument = W.road.stops[W.road.stop].instrument;
    harden(W);
  }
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
  if (W.road ? W.road.stop !== was && rests(W.road) : W.wave > 1) mend(W);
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
  const { names, boss, cost } = NIGHTS[W.instrument].encore;
  const name = names[n % names.length];
  if (n % names.length === names.length - 1) return { name, groups: [[boss]] };
  const purse = (E.purse + n * E.richer) / E.groups;
  return { name, groups: Array.from({ length: E.groups }, () => hire(W, purse, cost)) };
}
/** Whoever this much will buy. */
function hire(W, purse, cost) {
  const group = [];
  const kinds = Object.keys(cost);
  while (group.length < ENCORE.crowd) {
    const able = kinds.filter(
      k => cost[k] <= purse && (cost[k] < 2 || group.filter(g => g === k).length < (cost[k] > 3 ? 1 : ENCORE.pair)),
    );
    if (!able.length) break;
    const kind = able[Math.floor(W.rand(0, able.length))];
    group.push(kind);
    purse -= cost[kind];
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
  const [left, right, back, near] = FLOOR.landing;
  for (const kind of kinds) {
    if (kind.kind) {
      spawnEnemy(W, kind.kind, kind.x, kind.z).dazed = kind.dazed;
      continue;
    }
    let best = null;
    for (let i = 0; i < 14; i++) {
      const x = W.rand(left, right);
      const z = W.rand(back, near);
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
    if (!champion) continue;
    foe.champion = true;
    ENEMIES[champion].crown?.(W, foe);
  }
}
