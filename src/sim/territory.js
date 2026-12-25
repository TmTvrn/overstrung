import { ARENA } from '../shared/arena.js';
import { polygonArea } from '../shared/polygon.js';
import { GOAL } from '../shared/tour.js';
import { killEnemy } from './combat.js';

const floor = polygonArea(ARENA);

// A claim lasts exactly as long as the wire that guards it. The cells are
// disjoint. Count an empty one once, even at a junction of three wires.
export function territory(W) {
  if (!W.territory || W.mode !== 'play' || W.secured || !W.enemies.length) return;
  // An airborne marble (or one exactly on an unresolved edge) cannot make the whole floor empty.
  if (W.enemies.some(f => !f.dead && (f.ghost || f.enter > 0 || !W.cells.some(c => c.enemies.includes(f.id))))) {
    W.claimed = [];
    W.percent = 0;
    return;
  }
  const empty = [];
  let area = 0;
  for (const c of W.cells) {
    if (!c.strings.length || c.enemies.some(id => W.enemies.some(f => f.id === id && !f.dead))) continue;
    empty.push(c.poly);
    area += c.area;
  }
  if (empty.length !== W.claimed.length || empty.some((poly, i) => W.claimed[i] !== poly)) W.claimed = empty;
  W.percent = Math.floor((100 * area) / floor);
  if (W.percent < GOAL || !W.enemies.some(f => !f.dead)) return;
  W.secured = true;
  W.shield = true;
  W.events.push({ type: 'claimed', percent: W.percent, x: W.player.x, z: W.player.z });
  for (const f of W.enemies) if (!f.dead) killEnemy(W, f, Math.atan2(f.z, f.x), 'territory');
  for (const q of W.shots) if (!q.mine && !q.held) q.dead = true;
  W.hitstop = Math.max(W.hitstop, 0.08);
}
