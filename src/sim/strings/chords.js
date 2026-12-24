// The floor, cut into spaces by your strings. A small one with something in it rings.
import { ARENA } from '../../shared/arena.js';
import { hitEnemy } from '../combat.js';
import { lerp } from '../../shared/math.js';
import { polygonArea, insidePolygon, nearestOnSegment } from '../geometry.js';
import { DT, TUNE } from '../tuning.js';
import { stringOf, isTaut } from './wire.js';

const RING = 0.9; // seconds a chord leaves whatever it shook reeling

/** The floor, cut along every standing string. A convex floor cut by straight lines is only ever convex pieces. */
export function findSpaces(W) {
  let pieces = [{ poly: ARENA, strings: [] }];
  for (const s of W.strings) if (isTaut(s)) pieces = pieces.flatMap(c => halve(c, s));
  return pieces.map(({ poly, strings }) => ({
    poly,
    strings: strings.filter(id => borders(poly, stringOf(W, id))),
    area: polygonArea(poly),
    enemies: [],
    tuned: false,
    ring: 0,
    rest: 0,
  }));
}
/** One piece cut along one string: two pieces, or the same one if the string only grazes it. */
function halve(piece, s) {
  const { poly, strings } = piece;
  const [ax, az] = s.a;
  const side = poly.map(([x, z]) => (s.b[0] - ax) * (z - az) - (s.b[1] - az) * (x - ax));
  const left = [];
  const right = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const [v, w] = [poly[i], poly[j]];
    const [here, there] = [side[i], side[j]];
    if (here >= -1e-6) left.push(v);
    if (here <= 1e-6) right.push(v);
    if ((here > 1e-6 && there < -1e-6) || (here < -1e-6 && there > 1e-6)) {
      const t = here / (here - there);
      const m = [lerp(v[0], w[0], t), lerp(v[1], w[1], t)];
      left.push(m);
      right.push(m);
    }
  }
  if (left.length < 3 || right.length < 3 || polygonArea(left) <= 0.05 || polygonArea(right) <= 0.05) return [piece];
  return [
    { poly: left, strings: [...strings, s.id] },
    { poly: right, strings: [...strings, s.id] },
  ];
}
/** Does this string run along an edge of it? */
const borders = (poly, s) => poly.filter(([x, z]) => nearestOnSegment(x, z, s.a, s.b).d < 1e-3).length > 1;

const same = (a, b) =>
  a.poly.length === b.poly.length &&
  a.poly.every(v => b.poly.some(w => Math.abs(v[0] - w[0]) < 0.005 && Math.abs(v[1] - w[1]) < 0.005));

/** Cut the floor again after a string went up or came down. A space nobody touched goes on ringing. */
function recut(W) {
  const old = W.cells;
  W.cells = findSpaces(W);
  W.dirty = false;
  for (const c of W.cells) {
    const was = old.find(o => same(o, c));
    c.fresh = !was;
    if (was) {
      c.ring = was.ring;
      c.rest = was.rest;
    }
  }
}

function cellAt(W, x, z) {
  for (const c of W.cells) if (insidePolygon(x, z, c.poly)) return c;
  return null;
}

export function stepSpaces(W) {
  const cut = W.dirty;
  if (cut) recut(W);
  for (const c of W.cells) c.enemies.length = 0;
  for (const f of W.enemies) if (!f.ghost && !f.dead) cellAt(W, f.x, f.z)?.enemies.push(f.id);
  const p = W.player;
  for (const c of W.cells) {
    c.ring = Math.max(0, c.ring - DT * 1.4);
    c.rest = Math.max(0, c.rest - DT);
    c.tuned = c.strings.length > 0 && c.area < TUNE.tuned && !insidePolygon(p.x, p.z, c.poly);
    if (cut && c.fresh && c.tuned && c.enemies.length) chord(W, c, 1);
  }
}

/** A string has been struck: every small space it borders answers. */
export function ringSpaces(W, s, dmg) {
  for (const c of W.cells) if (c.tuned && c.enemies.length && c.rest <= 0 && c.strings.includes(s.id)) chord(W, c, dmg);
}
function chord(W, c, dmg) {
  c.ring = 1;
  c.rest = TUNE.again;
  const notes = [];
  for (const id of c.strings) {
    const s = stringOf(W, id);
    if (!s) continue;
    s.amp = Math.max(s.amp, 0.7);
    notes.push(s.note);
  }
  W.events.push({ type: 'chord', cell: W.cells.indexOf(c), notes, enemies: c.enemies.slice(), area: c.area });
  for (const f of W.enemies)
    if (c.enemies.includes(f.id)) {
      f.stun = Math.max(f.stun, RING);
      hitEnemy(W, f, dmg, Math.atan2(f.z, f.x), 'chord');
    }
}
