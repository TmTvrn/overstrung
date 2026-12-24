// Four waves and the boss. Each brings one new thing in alone, lets you learn it, then mixes it with what you know.
// What they teach together is the trap: the thimbles show it, the marble tries it, the pincushion needs it, the scissors cut it.
import { mend } from './combat.js';
import { spawnEnemy } from './enemies/spawn.js';
import { hyp } from '../shared/math.js';
import { inSmallSpace } from './strings/chords.js';
import { createString, dropString } from './strings/wire.js';
import { DT } from './tuning.js';

/** The night begins in the narrow left end, walled off by a string that was there before you, looking up it at a thimble too dazed
    to spit. Aimed anywhere near it, the first string you ever fire shuts it in. */
const LANE = { x: -9.2, z: 3, wire: -6.5 };
const FIRST = { kind: 'thimble', x: -9, z: -3.5, dazed: 8 }; // seconds before it will spit

const WAVES = [
  { name: 'Thimbles', groups: [[FIRST], ['thimble'], ['thimble', 'thimble']] },
  { name: 'The Marble', groups: [['marble'], ['marble', 'thimble']] },
  { name: 'The Pincushion', groups: [['cushion'], ['cushion', 'thimble']] },
  { name: 'Scissors', groups: [['scissors'], ['scissors', 'cushion', 'thimble']] },
  { name: 'The Metronome', groups: [['metronome']] },
];
// seconds
const BREATH = 2.2; // between waves
const BEAT = 0.8; // between groups
const CALL = 0.9; // from the name of a wave to the first of it

/** Encore: the same creatures for as long as you last. A purse is spent on each wave, and it grows. */
const ENCORE = {
  names: ['Da Capo', 'Crescendo', 'Stretto', 'The Metronome'], // over and over: every fourth is the boss
  cost: { thimble: 1, marble: 2, cushion: 2, scissors: 3 },
  purse: 4, // for the first of them
  richer: 1.1, // ...and this much more for each one after
  groups: 2,
  crowd: 5, // most on the floor together
  pair: 2, // most of one kind, thimbles aside
  // against the wave before, and as far as it goes
  rest: { by: 0.95, to: 0.5 },
  shot: { by: 1.015, to: 1.35 },
};

/** createWorld({ wave: n }) begins after the nth wave, so 3 goes straight to the boss. */
export function stepWaves(W) {
  if (W.mode !== 'play' || W.enemies.length) return;
  const at = W.script;
  at.wait -= DT;
  if (at.wait > 0) return;
  if (at.fresh) return announce(W, at);
  place(W, at.groups[at.group]);
  at.fresh = ++at.group >= at.groups.length;
  at.wait = at.fresh ? BREATH : BEAT;
}

function announce(W, at) {
  if (W.wave > 1) letGo(W);
  const wave = W.encore ? compose(W, W.wave) : WAVES[W.wave];
  if (!wave) return;
  W.wave++;
  if (W.wave > 1) mend(W);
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
      k => ENCORE.cost[k] <= purse && (k === 'thimble' || group.filter(g => g === k).length < ENCORE.pair),
    );
    if (!able.length) break;
    const kind = able[Math.floor(W.rand(0, able.length))];
    group.push(kind);
    purse -= ENCORE.cost[kind];
  }
  return group;
}

/** The old string has had two waves to be of use. */
function letGo(W) {
  for (const s of W.strings) if (s.old) dropString(W, s);
}
export function openLane(W) {
  const p = W.player;
  p.x = LANE.x;
  p.z = LANE.z;
  const s = createString(W, LANE.wire, 0, 0);
  s.mode = 'set';
  s.old = true;
  s.la = s.lb = 1;
  W.strings.push(s);
  W.dirty = true;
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
      const score = Math.min(7, hyp(x - p.x, z - p.z)) + apart - (inSmallSpace(W, x, z) ? 20 : 0);
      if (!best || score > best.score) best = { x, z, score };
    }
    taken.push(best);
    spawnEnemy(W, kind, best.x, best.z);
  }
}
