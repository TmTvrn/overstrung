// The floor, cut into spaces by your strings. Shut something in a small one, be outside it yourself, and it rings: a trap.
// It rings once by itself, when it closes. After that only your own hand rings it again: a chord always means harm.
import { ARENA } from '../../shared/arena.js';
import { hitEnemy } from '../combat.js';
import { lerp } from '../../shared/math.js';
import { polygonArea, insidePolygon, nearestOnSegment } from '../geometry.js';
import { ENEMIES } from '../enemies/registry.js';
import { DT, TUNE } from '../tuning.js';
import { stringOf, closesOff } from './wire.js';

const RING = 0.9; // seconds a chord leaves whatever it shook reeling
const CLOSING = 2; // a trap closing: what breaks a thimble or a marble outright,
const AGAIN = 1; // and what ringing it again is worth
const LAST = 1.6; // seconds the old string outlives the first trap it is part of
const ON = 0.6; // this close to a wire around it, you are on the line and not inside: where you stand when you string

/** The floor, cut along every standing string. A convex floor cut by straight lines is only ever convex pieces. */
export function findSpaces(W) {
  let pieces = [{ poly: ARENA, strings: [] }];
  for (const s of W.strings) if (closesOff(s)) pieces = pieces.flatMap(c => halve(c, s));
  return pieces.map(({ poly, strings }) => ({
    poly,
    strings: strings.filter(id => borders(poly, stringOf(W, id))),
    area: polygonArea(poly),
    enemies: [],
    tuned: false,
    held: false, // small, and somebody is in it, but so are you
    sprung: false, // it has closed on whoever was in it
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
    if (was) {
      c.ring = was.ring;
      c.rest = was.rest;
      c.sprung = was.sprung;
    } else c.sprung = old.some(o => o.sprung && within(o, c)); // a wire fell, and a trap only grew: that is no closing
  }
}

/** Is the middle of a in b, and b no smaller? */
function within(a, b) {
  if (a.area > b.area) return false;
  let x = 0;
  let z = 0;
  for (const v of a.poly) {
    x += v[0] / a.poly.length;
    z += v[1] / a.poly.length;
  }
  return insidePolygon(x, z, b.poly);
}

function cellAt(W, x, z) {
  for (const c of W.cells) if (insidePolygon(x, z, c.poly)) return c;
  return null;
}

export const inSmallSpace = (W, x, z) => {
  const c = cellAt(W, x, z);
  return !!c && c.area < TUNE.tuned;
};

export function stepSpaces(W) {
  if (W.dirty) recut(W);
  for (const c of W.cells) c.enemies.length = 0;
  for (const f of W.enemies) if (!f.ghost && !f.dead && !ENEMIES[f.kind].fixed) cellAt(W, f.x, f.z)?.enemies.push(f.id);
  for (const c of W.cells) {
    c.ring = Math.max(0, c.ring - DT * 1.4);
    c.rest = Math.max(0, c.rest - DT);
    const small = !W.territory && c.strings.length > 0 && c.area < TUNE.tuned;
    const in_ = small && shutIn(W, c);
    c.tuned = small && !in_;
    c.held = in_ && c.enemies.length > 0;
    // Whatever comes last closes it: the string landing or snapping straight, you stepping out, or, into one standing empty, somebody
    // falling or being thrown. Walkers never get in.
    if (!c.tuned || c.sprung || !c.enemies.length) continue;
    c.sprung = true;
    chord(W, c, CLOSING, 'close');
  }
}

function shutIn(W, c) {
  const p = W.player;
  if (!insidePolygon(p.x, p.z, c.poly)) return false;
  for (const id of c.strings) {
    const s = stringOf(W, id);
    if (s && nearestOnSegment(p.x, p.z, s.a, s.b).d < ON) return false;
  }
  return true;
}

/** You have dashed through a string: every trap it is a side of rings again. */
export function ringSpaces(W, s) {
  for (const c of W.cells)
    if (c.tuned && c.enemies.length && c.rest <= 0 && c.strings.includes(s.id)) chord(W, c, AGAIN, 'dash');
}
function chord(W, c, dmg, cause) {
  c.ring = 1;
  c.rest = TUNE.again;
  const notes = [];
  for (const id of c.strings) {
    const s = stringOf(W, id);
    if (!s) continue;
    s.amp = Math.max(s.amp, 0.7);
    notes.push(s.note);
    if (s.old && cause === 'close') s.last ||= LAST;
  }
  W.events.push({ type: 'chord', cell: W.cells.indexOf(c), notes, enemies: c.enemies.slice(), area: c.area, cause });
  for (const f of W.enemies)
    if (c.enemies.includes(f.id)) {
      f.stun = Math.max(f.stun, RING);
      hitEnemy(W, f, dmg, Math.atan2(f.z, f.x), 'chord');
    }
}
