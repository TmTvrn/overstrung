// Three waves and the boss. Each brings one new thing in alone, lets you learn it, then mixes it with what you know.
import { spawnEnemy } from './enemies/spawn.js';
import { hyp } from '../shared/math.js';
import { DT } from './tuning.js';

const WAVES = [
  { name: 'Thimbles', groups: [['thimble'], ['thimble', 'thimble'], ['thimble', 'thimble', 'thimble']] },
  { name: 'The Marble', groups: [['marble'], ['marble', 'thimble', 'thimble']] },
  { name: 'Scissors', groups: [['scissors'], ['scissors', 'marble', 'thimble']] },
  { name: 'The Metronome', groups: [['metronome']] },
];
// seconds
const BREATH = 2.2; // between waves
const BEAT = 0.8; // between groups
const CALL = 0.9; // from the name of a wave to the first of it

/** Encore: the same creatures for as long as you last. A purse is spent on each wave, and it grows. */
const ENCORE = {
  names: ['Da Capo', 'Crescendo', 'Stretto', 'The Metronome'], // over and over: every fourth is the boss
  cost: { thimble: 1, marble: 2, scissors: 3 },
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
  const wave = W.encore ? compose(W, W.wave) : WAVES[W.wave];
  if (!wave) return;
  W.wave++;
  const p = W.player;
  if (W.wave > 1 && p.hp < p.maxHp) {
    p.hp++;
    W.events.push({ type: 'mend', x: p.x, z: p.z, hp: p.hp });
  }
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

/** Well apart, and well away from you. */
function place(W, kinds) {
  const p = W.player;
  const taken = [];
  for (const kind of kinds) {
    let best = null;
    for (let i = 0; i < 14; i++) {
      const x = W.rand(-9, 8);
      const z = W.rand(-5, 1.5);
      const apart = Math.min(4, ...taken.map(t => hyp(x - t.x, z - t.z)));
      const score = Math.min(7, hyp(x - p.x, z - p.z)) + apart;
      if (!best || score > best.score) best = { x, z, score };
    }
    taken.push(best);
    spawnEnemy(W, kind, best.x, best.z);
  }
}
