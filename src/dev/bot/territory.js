// On the dividing floor a tap leaves a wall. Look for a cut that gives up
// the least occupied ground, allowing time to walk over and turn to face it.
import { depthInside } from '../../shared/arena.js';
import { hyp, turn } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { insidePolygon, nearestOnSegment } from '../../sim/geometry.js';
import { findSpaces } from '../../sim/strings/chords.js';
import { TUNE } from '../../sim/tuning.js';
import { clear } from './planning.js';

const pocket = createPocket();

// A cut that separates two marbles in the same space gains nothing.
// Once separated, count what a single line can trim from both spaces.
function gain(cells, x, z, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let area = 0;
  for (const cell of cells) {
    let side = 0;
    for (const f of cell.balls) {
      const d = (f.x - x) * c + (f.z - z) * s;
      if (Math.abs(d) < 1 || Math.abs(d + (f.vx * c + f.vz * s) * 0.28) < 0.9) return 0;
      if (side * d < 0) {
        side = 0;
        break;
      }
      side = Math.sign(d);
    }
    if (side) area += cutBeyond(cell.poly, x, z, -side * c, -side * s, pocket).area;
  }
  return area;
}

function choose({ W, enemies, p }, M) {
  const walls = W.strings.filter(s => s.mode === 'set');
  // A fourth cut costs the oldest wall. Judge the floor as it will be then.
  const cells = walls.length >= TUNE.most ? findSpaces({ strings: walls.slice(1) }) : W.cells;
  const occupied = cells.map(({ poly }) => ({ poly, balls: enemies.filter(f => insidePolygon(f.x, f.z, poly)) }));
  let best = null;
  for (let i = 0; i <= 16; i++) {
    const reach = i === 0 ? 0 : i <= 8 ? 2.4 : 4.3;
    const x = p.x + reach * Math.cos((i * Math.PI) / 4);
    const z = p.z + reach * Math.sin((i * Math.PI) / 4);
    if (depthInside(x, z) < p.r || walls.some(s => nearestOnSegment(x, z, s.a, s.b).d <= TUNE.grab + 0.3)) continue;
    if (enemies.some(f => hyp(x - f.x, z - f.z) < 2.1)) continue;
    for (let j = 0; j < 16; j++) {
      const aim = M.aim + ((j - 8) * Math.PI) / 16;
      const area = gain(occupied, x, z, aim);
      if (area < 5) continue;
      const score = area / (1 + reach * 0.15) - Math.abs(j - 8) * 1.2;
      if (!best || score > best.score) best = { x, z, aim, score };
    }
  }
  return best;
}

export function divide(E, M, G) {
  const { W, p, enemies, roller } = E;
  if (p.mode !== 'free' || !enemies.length || W.secured) {
    M.cut = null;
    return;
  }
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
    const ready = !M.fire && M.rest <= 0 && p.byT <= 0 && p.stagger <= 0;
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
