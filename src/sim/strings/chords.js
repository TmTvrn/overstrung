// Shut something in a small space, be outside it yourself, and it rings: a trap.
// It rings once by itself, when it closes. After that only your own hand rings it again: a chord always means harm.
import { hitEnemy, lands } from '../combat.js';
import { ENEMIES } from '../enemies/registry.js';
import { insidePolygon, nearestOnSegment } from '../geometry.js';
import { trapTrick } from '../tricks.js';
import { DT, TUNE } from '../tuning.js';
import { cellAt, findSpaces, trapSize } from './spaces.js';
import { stringOf } from './wire.js';

const RING = 0.9; // seconds a chord leaves whatever it shook reeling
const CLOSING = 2; // a trap closing: what breaks a thimble or a marble outright,
const AGAIN = 1; // and what ringing it again is worth
const LAST = 1.6; // seconds the old string outlives the first trap it is part of
/** The held breath: a trap has shut, everybody in it has noticed, and nothing moves. Seconds, by how many are in, one more for each. The
    first trap of a night has a longer one: whoever has never seen this ought to be given the time to. */
const BREATH = { one: 0.1, more: 0.085, most: 0.46, first: 0.42 };
const ON = 0.6; // this close to a wire around it, you are on the line and not inside: where you stand when you string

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

export function stepSpaces(W) {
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
  lands(W, breath);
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
