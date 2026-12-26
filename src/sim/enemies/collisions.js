// Two things can't be in one place. Whoever overlaps is pushed apart by weight, and what was moving passes some of it on.
import { keepIn } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { become, blocked } from './behaviour.js';
import { ENEMIES } from './registry.js';

const ROUNDS = 3; // parting one pair can press another together
const GLASS = 0.85; // how lively a knock is if one of them is a marble,
const REST = 0.2; // and if neither is
const BOWLED = 7; // hit by a marble faster than this, it goes over

export function separateEnemies(W) {
  for (let round = 0; round < ROUNDS; round++) {
    let touched = false;
    for (let i = 0; i < W.enemies.length; i++)
      for (let j = i + 1; j < W.enemies.length; j++) if (part(W, W.enemies[i], W.enemies[j])) touched = true;
    if (!touched) return;
    for (const f of W.enemies) if (solid(f) && !ENEMIES[f.kind].fixed) fit(W, f);
  }
}
const solid = f => !f.ghost && !f.dead;
/** Back among the strings and inside the rim. */
function fit(W, f) {
  if (f.mode !== 'snip') blocked(W, f);
  keepIn(f);
}

function part(W, f, o) {
  if (!solid(f) || !solid(o)) return false;
  const dx = f.x - o.x;
  const dz = f.z - o.z;
  const d = hyp(dx, dz);
  const gap = f.r + o.r - d;
  if (gap <= 0) return false;
  const a = ENEMIES[f.kind];
  const b = ENEMIES[o.kind];
  // the share of the push each one takes: all of it, if the other is the Metronome
  const mine = 1 / a.weight / (1 / a.weight + 1 / b.weight);
  const nx = d > 1e-3 ? dx / d : 1;
  const nz = d > 1e-3 ? dz / d : 0;
  f.x += nx * gap * mine;
  f.z += nz * gap * mine;
  o.x -= nx * gap * (1 - mine);
  o.z -= nz * gap * (1 - mine);
  const closing = (o.vx - f.vx) * nx + (o.vz - f.vz) * nz;
  if (closing <= 0) return true;
  const knock = closing * (1 + (a.rolls || b.rolls ? GLASS : REST));
  f.vx += nx * knock * mine;
  f.vz += nz * knock * mine;
  o.vx -= nx * knock * (1 - mine);
  o.vz -= nz * knock * (1 - mine);
  if (closing < 3) return true;
  W.events.push({ type: 'bump', x: f.x - nx * f.r, z: f.z - nz * f.r, speed: closing, heavy: true });
  if (closing > BOWLED) {
    if (b.rolls && !a.rolls && !a.fixed && !a.steady) become(f, 'reel');
    if (a.rolls && !b.rolls && !b.fixed && !b.steady) become(o, 'reel');
  }
  return true;
}
