import { ARENA } from '../shared/arena.js';
import { polygonArea } from '../shared/polygon.js';
import { GOAL } from '../shared/tour.js';
import { killEnemy } from './combat.js';

const floor = polygonArea(ARENA);
export function emptyShare(cells) {
  let area = 0;
  for (const c of cells) if (!c.enemies.length) area += c.area;
  return Math.floor((100 * area) / floor);
}

// The occupied pockets are kept apart by their edges even when the copper
// sinks into the floor. Only a new cut can change which spaces are empty.
export function territory(W) {
  if (!W.territory || W.mode !== 'play' || W.secured || !W.enemies.length) return;
  if (W.enemies.some(f => f.ghost || f.enter > 0 || f.dead)) return;
  const { percent, round, rounds } = W;
  if (percent < GOAL) return;
  W.secured = true;
  if (round === rounds) W.shield = true;
  const bunched = Math.max(...W.cells.map(c => c.enemies.length));
  W.events.push({ type: 'claimed', percent, round, rounds, bunched, x: W.player.x, z: W.player.z });
  for (const f of W.enemies) if (!f.dead) killEnemy(W, f, Math.atan2(f.z, f.x), 'territory');
  for (const q of W.shots) if (!q.mine && !q.held) q.dead = true;
  W.hitstop = Math.max(W.hitstop, 0.08);
}
