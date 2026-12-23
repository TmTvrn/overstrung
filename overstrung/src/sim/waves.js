// Three waves and the boss. Each brings one new thing in alone, lets you learn it, then mixes it with what you know.
import { spawn } from './foes.js';
import { hyp } from './core.js';
export const WAVES = [
  { name: 'Thimbles', groups: [['thimble'], ['thimble', 'thimble'], ['thimble', 'thimble', 'thimble']] },
  { name: 'The Marble', groups: [['marble'], ['marble', 'thimble', 'thimble']] },
  { name: 'Scissors', groups: [['scissors'], ['scissors', 'marble', 'thimble']] },
  { name: 'The Metronome', groups: [['metronome']] },
];
const BREATH = 2.2,
  BEAT = 0.8;
/** createWorld({ wave: n }) begins after the nth wave, so 3 goes straight to the boss. */
export function stepWaves(W, dt) {
  if (W.mode !== 'play' || W.foes.length) return;
  const d = (W.script ||= { group: 0, wait: 1, fresh: true });
  if ((d.wait -= dt) > 0) return;
  if (d.fresh) {
    const w = WAVES[W.wave];
    if (!w) return;
    W.wave++;
    const p = W.player;
    if (W.wave > 1 && p.hp < p.maxHp) {
      p.hp++;
      W.emit('mend', { x: p.x, z: p.z, hp: p.hp });
    }
    Object.assign(d, { fresh: false, group: 0, wait: 0.9 });
    W.emit('wave', { n: W.wave, name: w.name });
    return;
  }
  const w = WAVES[W.wave - 1],
    p = W.player,
    taken = [];
  for (const kind of w.groups[d.group]) {
    // well apart, and well away from you
    let best = null;
    for (let i = 0; i < 14; i++) {
      const x = W.rand(-9, 8),
        z = W.rand(-5, 1.5),
        score = Math.min(7, hyp(x - p.x, z - p.z)) + Math.min(4, ...taken.map(t => hyp(x - t.x, z - t.z)));
      if (!best || score > best.score) best = { x, z, score };
    }
    taken.push(best);
    spawn(W, kind, best.x, best.z);
  }
  if (++d.group >= w.groups.length) {
    d.fresh = true;
    d.wait = BREATH;
  } else d.wait = BEAT;
}
