// The dividing floor: a room of marbles, and every wire you land cuts away what has nobody in it. See Territory in docs/architecture.md.
import { FLOOR, keepIn } from '../shared/arena.js';
import { nearestOnRing } from '../shared/polygon.js';
import { hyp } from '../shared/math.js';
import { GOAL } from '../shared/tour.js';
import { killEnemy, lands } from './combat.js';
import { KEEPS, WIRE, bounce } from './enemies/rolling.js';
import { insidePolygon, polygonArea } from './geometry.js';
import { borders, halve } from './strings/spaces.js';
import { closesOff, dropString, stringOf } from './strings/wire.js';

const FENCES = 5; // up to four wires separating five marbles, plus a fresh cut

function emptyShare(cells) {
  let area = 0;
  for (const c of cells) if (!c.enemies.length) area += c.area;
  return Math.floor((100 * area) / FLOOR.area);
}

// Only occupied cells can be divided again. Every accepted fence adds at
// least one percentage point or separates marbles. A five-marble round
// therefore takes at most 70 scoring cuts and four additional partitions.
function fence(W, s) {
  let splits = false;
  const cells = [];
  for (const c of W.cells) {
    const halves = c.enemies.length ? halve(c, s) : [c];
    if (halves.length === 1) {
      cells.push(c);
      continue;
    }
    const [left, right] = halves;
    for (const h of halves) {
      h.area = polygonArea(h.poly);
      h.enemies = [];
      h.strings = h.strings.filter(id => {
        const edge = stringOf(W, id);
        return edge && closesOff(edge) && borders(h.poly, edge);
      });
    }
    for (const id of c.enemies) {
      const f = W.enemies.find(o => o.id === id);
      const half = insidePolygon(f.x, f.z, left.poly) ? left : right;
      half.enemies.push(id);
    }
    cells.push({ ...c, ...left }, { ...c, ...right });
    if (left.enemies.length && right.enemies.length) splits = true;
  }
  const percent = emptyShare(cells);
  if (!splits && percent <= W.percent) return dropString(W, s);
  W.cells = cells;
  W.percent = percent;
  W.claimed = cells.filter(c => !c.enemies.length).map(c => c.poly);
  s.old = true; // pressing here again always starts a fresh fence
  s.splits = splits;
  // Keep visible barriers between occupied pockets, plus the most recent
  // scoring wires. Leave room for new hooks and fading voices.
  const seated = W.strings.filter(w => w.mode === 'set' && w.old);
  if (seated.length > FENCES) dropString(W, seated.find(w => !w.splits) || seated[0]);
}

function layFences(W) {
  W.dirty = false;
  if (!W.enemies.length || W.enemies.some(f => f.ghost || f.enter > 0 || f.dead)) return;
  if (W.cells.length === 1) {
    const room = W.cells[0];
    if (!room.enemies.length) room.enemies = W.enemies.map(f => f.id);
  } else {
    for (const c of W.cells)
      for (const id of c.enemies)
        confine(
          W,
          W.enemies.find(f => f.id === id),
          c.poly,
        );
  }
  for (const s of W.strings) if (s.mode === 'set' && !s.old && !s.drawn) fence(W, s);
}

const EDGE = { d: 0.5, x: 0.5, z: 0.5, nx: 0.5, nz: 0.5, i: 0 };
// A settled fence can sink into the boards. Its edge is still the edge of
// the marble's pocket. Restore it after glass and player collisions
// too, as either can push a marble across an otherwise solid boundary.
function confine(W, f, poly) {
  for (let pass = 0; pass < 4; pass++) {
    const { d, x, z, nx, nz } = nearestOnRing(f.x, f.z, poly, EDGE);
    if (d >= WIRE - 1e-6) return;
    f.x = x + nx * WIRE;
    f.z = z + nz * WIRE;
    if (f.vx * nx + f.vz * nz < 0) {
      W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
      bounce(f, nx, nz, KEEPS.wire);
    }
    keepIn(f);
  }
}

export function stepTerritory(W) {
  layFences(W);
  secure(W);
}

// The occupied pockets are kept apart by their edges even when the copper
// sinks into the floor. Only a new cut can change which spaces are empty.
function secure(W) {
  if (W.mode !== 'play' || W.secured || !W.enemies.length) return;
  if (W.enemies.some(f => f.ghost || f.enter > 0 || f.dead)) return;
  const { percent, round, rounds } = W;
  if (percent < GOAL) return;
  W.secured = true;
  if (round === rounds) W.shield = true;
  const bunched = Math.max(...W.cells.map(c => c.enemies.length));
  W.events.push({ type: 'claimed', percent, round, rounds, bunched, x: W.player.x, z: W.player.z });
  for (const f of W.enemies) if (!f.dead) killEnemy(W, f, Math.atan2(f.z, f.x), 'territory');
  for (const q of W.shots) if (!q.mine && !q.held) q.dead = true;
  lands(W, 0.08);
}
