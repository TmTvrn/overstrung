// The floor, cut into spaces by your strings. Shut something in a small one, be outside it yourself, and it rings: a trap.
// It rings once by itself, when it closes. After that only your own hand rings it again: a chord always means harm.
import { ARENA } from '../../shared/arena.js';
import { hitEnemy } from '../combat.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { polygonArea, insidePolygon, nearestOnSegment } from '../geometry.js';
import { ENEMIES } from '../enemies/registry.js';
import { DT, TUNE } from '../tuning.js';
import { trapTrick } from '../tricks.js';
import { trapSize } from '../charms.js';
import { stringOf, closesOff, dropString } from './wire.js';
import { confineMarble } from '../enemies/piano/marble.js';
import { emptyShare } from '../territory.js';

const FENCES = 5; // up to four wires separating five marbles, plus a fresh cut
const RING = 0.9; // seconds a chord leaves whatever it shook reeling
const CLOSING = 2; // a trap closing: what breaks a thimble or a marble outright,
const AGAIN = 1; // and what ringing it again is worth
const LAST = 1.6; // seconds the old string outlives the first trap it is part of
/** The held breath: a trap has shut, everybody in it has noticed, and nothing moves. Seconds, by how many are in, one more for each. The
    first trap of a night has a longer one: whoever has never seen this ought to be given the time to. */
const BREATH = { one: 0.1, more: 0.085, most: 0.46, first: 0.42 };
const ON = 0.6; // this close to a wire around it, you are on the line and not inside: where you stand when you string

/** The floor, cut along every standing string. */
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
    due: false, // shut, and about to ring
  }));
}
/** One piece cut along one string: two pieces, or the same one if the string only grazes it. */
function halve(piece, s) {
  const { poly, strings } = piece;
  const x = (s.a[0] + s.b[0]) / 2;
  const z = (s.a[1] + s.b[1]) / 2;
  const c = (s.a[1] - s.b[1]) / s.L;
  const n = (s.b[0] - s.a[0]) / s.L;
  const one = cutBeyond(poly, x, z, c, n, createPocket());
  if (!one.cut) return [piece];
  const other = cutBeyond(poly, x, z, -c, -n, createPocket());
  return [
    { poly: one.poly, strings: [...strings, s.id] },
    { poly: other.poly, strings: [...strings, s.id] },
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
  return !!c && c.area < trapSize(W);
};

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

function stepFences(W) {
  W.dirty = false;
  if (!W.enemies.length || W.enemies.some(f => f.ghost || f.enter > 0 || f.dead)) return;
  if (W.cells.length === 1) {
    const room = W.cells[0];
    if (!room.enemies.length) room.enemies = W.enemies.map(f => f.id);
  } else {
    for (const c of W.cells)
      for (const id of c.enemies)
        confineMarble(
          W,
          W.enemies.find(f => f.id === id),
          c.poly,
        );
  }
  for (const s of W.strings) if (s.mode === 'set' && !s.old && !s.drawn) fence(W, s);
}

export function stepSpaces(W) {
  if (W.territory) return stepFences(W);
  if (W.dirty) recut(W);
  for (const c of W.cells) c.enemies.length = 0;
  for (const f of W.enemies)
    if (!f.ghost && !f.dead && (!ENEMIES[f.kind].fixed || f.flat)) cellAt(W, f.x, f.z)?.enemies.push(f.id);
  for (const c of W.cells) {
    c.ring = Math.max(0, c.ring - DT * 1.4);
    c.rest = Math.max(0, c.rest - DT);
    const small = c.strings.length > 0 && c.area < trapSize(W);
    const in_ = small && shutIn(W, c);
    c.tuned = small && !in_;
    c.held = in_ && c.enemies.length > 0;
    // Whatever comes last closes it: the string landing or snapping straight, you stepping out, or, into one standing empty, somebody
    // falling or being thrown. Walkers never get in.
    if (!c.tuned || c.sprung || !c.enemies.length) continue;
    c.sprung = true;
    shut(W, c);
  }
}

/** It is shut. What that does to them comes as soon as the breath is let go (`letGo`). */
function shut(W, c) {
  const n = c.enemies.length;
  let x = 0;
  let z = 0;
  for (const f of W.enemies)
    if (c.enemies.includes(f.id)) {
      x += f.x / n;
      z += f.z / n;
    }
  const breath = Math.max(W.tally.chords ? 0 : BREATH.first, Math.min(BREATH.most, BREATH.one + BREATH.more * (n - 1)));
  c.due = true;
  W.hitstop = Math.max(W.hitstop, breath);
  W.events.push({ type: 'shut', cell: W.cells.indexOf(c), enemies: c.enemies.slice(), x, z, breath });
}
/** Before anybody has moved again: they were all in it when it shut, so it has all of them. */
export function letGo(W) {
  for (const c of W.cells) {
    if (!c.due) continue;
    c.due = false;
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

/** You have dashed through a string: every trap it is a side of rings again. `place`: it wasn't you, it was the house (places/). */
export function ringSpaces(W, s, place = false) {
  for (const c of W.cells)
    if (c.tuned && c.enemies.length && c.rest <= 0 && c.strings.includes(s.id)) chord(W, c, AGAIN, 'dash', place);
}
function chord(W, c, dmg, cause, place = false) {
  c.ring = 1;
  c.rest = TUNE.again;
  const notes = [];
  let downed = 0;
  let x = 0;
  let z = 0;
  for (const id of c.strings) {
    const s = stringOf(W, id);
    if (!s) continue;
    s.amp = Math.max(s.amp, 0.7);
    notes.push(s.note);
    if (s.old && cause === 'close') s.last ||= LAST;
  }
  W.events.push({
    type: 'chord',
    cell: W.cells.indexOf(c),
    notes,
    enemies: c.enemies.slice(),
    area: c.area,
    cause,
    place,
  });
  // Whoever a chord a moment ago sent up in the air is no longer in there, though the space hasn't been counted again yet.
  for (const f of W.enemies)
    if (!f.ghost && c.enemies.includes(f.id)) {
      f.stun = Math.max(f.stun, RING);
      hitEnemy(W, f, dmg, Math.atan2(f.z, f.x), 'chord');
      if (!f.dead) continue;
      downed++;
      x += f.x;
      z += f.z;
    }
  trapTrick(W, downed, x / downed, z / downed);
}
