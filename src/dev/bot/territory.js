// On the dividing floor a tap leaves a wall. Look for a cut that gives up
// the least occupied ground, allowing time to walk over and turn to face it.
import { FLOOR, depthInside, toRim } from '../../shared/arena.js';
import { hyp, turn } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { TUNE } from '../../sim/tuning.js';
import { insidePolygon } from '../../sim/geometry.js';
import { clear } from './planning.js';

const pocket = createPocket();

/** Round the scroll, what lies in line with a wire is not always what it goes through. */
function through(poly, x, z, dx, dz, ahead, behind) {
  for (let d = 0.4 - behind; d < ahead; d += 0.8) if (insidePolygon(x + dx * d, z + dz * d, poly)) return true;
  return false;
}
// Count fresh wood only. If all the good edges are blocked, split a
// crowd in two: the next cut can trim both occupied spaces at once.
function gain(cells, x, z, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const ahead = toRim(x, z, -s, c);
  const behind = toRim(x, z, s, -c);
  const flight = Math.max(ahead, behind) / TUNE.fence;
  let area = 0;
  let split = false;
  for (const cell of cells) {
    if (FLOOR.hook && !through(cell.poly, x, z, -s, c, ahead, behind)) continue;
    let left = false;
    let right = false;
    for (const f of cell.balls) {
      const d = (f.x - x) * c + (f.z - z) * s;
      // The whole growing wire is vulnerable until its farther hook lands.
      const closing = -Math.sign(d) * (f.vx * c + f.vz * s);
      if (Math.abs(d) < 1 + Math.max(0, closing * flight)) return 0;
      if (d > 0) right = true;
      else left = true;
    }
    if (left && right) split = true;
    else {
      const side = left ? 1 : -1;
      cutBeyond(cell.poly, x, z, side * c, side * s, pocket);
      if (pocket.cut) area += pocket.area;
    }
  }
  return split ? Math.max(5, area) : area;
}

function choose({ W, enemies, p }, M) {
  const occupied = W.cells
    .filter(cell => cell.enemies.length)
    .map(({ poly, enemies: ids }) => ({ poly, balls: enemies.filter(f => ids.includes(f.id)) }));
  let best = null;
  for (let i = 0; i <= 16; i++) {
    const reach = i === 0 ? 0 : i <= 8 ? 2.4 : 4.3;
    const x = p.x + reach * Math.cos((i * Math.PI) / 4);
    const z = p.z + reach * Math.sin((i * Math.PI) / 4);
    if (depthInside(x, z) < p.r) continue;
    if (enemies.some(f => hyp(x - f.x, z - f.z) < 2.1)) continue;
    // A launch from claimed wood keeps us out of the marbles’ paths.
    const sheltered = W.claimed.some(poly => insidePolygon(x, z, poly));
    for (let j = 0; j < 16; j++) {
      const aim = M.aim + ((j - 8) * Math.PI) / 16;
      const area = gain(occupied, x, z, aim);
      if (area < 5) continue;
      const score = (area * (sheltered ? 1.55 : 1)) / (1 + reach * 0.15) - Math.abs(j - 8) * 1.2;
      if (!best || score > best.score) best = { x, z, aim, score };
    }
  }
  return best;
}

/** On a floor with a corner in it the best cut from here may be one that never comes off. After a while of that, have a look from somewhere else. */
const ELSEWHERE = [
  [-8, 0],
  [8, 3],
  [0, 5],
];
function wander(W, M, G) {
  if (M.gained !== W.percent) [M.gained, M.gainedAt] = [W.percent, W.t];
  const dull = W.t - M.gainedAt;
  if (dull % 14 < 10) return false;
  const [x, z] = ELSEWHERE[Math.floor(dull / 14) % ELSEWHERE.length];
  G.gx = x - W.player.x;
  G.gz = z - W.player.z;
  M.cut = null;
  return true;
}

export function divide(E, M, G) {
  const { W, p, enemies, roller } = E;
  if (p.mode !== 'free' || !enemies.length || W.secured) {
    M.cut = null;
    return;
  }
  if (FLOOR.hook && wander(W, M, G)) return;
  if (!M.cut || M.thinkT <= 0) {
    M.cut = choose(E, M);
    M.thinkT = M.react;
  }
  const cut = M.cut;
  if (cut) {
    G.gx = cut.x - p.x;
    G.gz = cut.z - p.z;
    G.look = cut.aim;
    const linedUp = hyp(G.gx, G.gz) < 0.75 && Math.abs(turn(M.aim, G.look)) < 0.21;
    const ready = !M.fire && M.rest <= 0 && p.stagger <= 0;
    if (linedUp && ready && M.can('corner') && clear(W, p.x, p.z, M.aim)) {
      G.fire = M.rnd() >= M.lapse;
      M.rest = M.react;
    }
  } else {
    G.gx = -p.x + M.orbit * 3;
    G.gz = -p.z;
  }
  if (roller && roller.t < 0.35 && p.cool <= 0 && p.safe <= 0 && M.can('move') && !G.fire) {
    G.gx = -roller.q.vz * M.orbit;
    G.gz = roller.q.vx * M.orbit;
    G.dash = true;
  }
}
