// On the dividing floor a tap leaves a wall. Look for a cut that gives up
// the least occupied ground, allowing time to walk over and turn to face it.
import { FLOOR, depthInside, toRim, wayTo } from '../../shared/arena.js';
import { hyp, turn } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { TUNE } from '../../sim/tuning.js';
import { insidePolygon } from '../../sim/geometry.js';
import { clear } from './planning.js';

const pocket = createPocket();

// Count fresh wood only. If all the good edges are blocked, split a
// crowd in two: the next cut can trim both occupied spaces at once.
function gain(cells, x, z, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const flight = Math.max(toRim(x, z, -s, c), toRim(x, z, s, -c)) / TUNE.fence;
  let area = 0;
  let split = false;
  for (const cell of cells) {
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

const PATIENCE = [9, 13]; // seconds of getting nowhere before it walks off, and when it is ready to try again
/** Round the back of the curl nothing it can reach is of any use, and it would stand there all night. Off to the open end, one or the other. */
function stumped({ W, p }, M, G) {
  if (M.share !== W.percent || M.round !== W.round) {
    M.share = W.percent;
    M.round = W.round;
    M.since = W.t;
  }
  const idle = W.t - M.since;
  if (idle > PATIENCE[1]) M.since = W.t;
  if (idle < PATIENCE[0]) return false;
  const way = wayTo(p.x, p.z, Math.floor(W.t / 20) % 2 ? 9 : -7, 4);
  G.gx = Math.cos(way);
  G.gz = Math.sin(way);
  M.cut = null;
  return true;
}

export function divide(E, M, G) {
  const { W, p, enemies, roller } = E;
  if (p.mode !== 'free' || !enemies.length || W.secured) {
    M.cut = null;
    return;
  }
  if (FLOOR.hook && stumped(E, M, G)) return;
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
