// Strings that were here before you: not yours, not to be taken hold of, and nothing wears them. One makes the lane the night begins in.
// Another comes down when something only a trap can beat has been loose too long: it leaves it in a lane, and the next string is yours.
import { ARENA, onFloor } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { polygonArea } from '../../shared/polygon.js';
import { ENEMIES } from '../enemies/registry.js';
import { DT, TUNE } from '../tuning.js';
import { closesOff, createString, dropString } from './wire.js';

const PATIENCE = 35; // seconds something may be loose before the room lends a hand,
const AGAIN = 9; // and between one try and the next
const ROOM = [1.03, 2.2]; // a lane is always a little too big to ring by itself, and never more than twice that
const OWN = 8; // what a way counts for from where you stand,
const STEP = 1; // and from a step away, against one from round about it
const TURNS = 24; // ways of laying it that are tried
const WAYS = 9; // ways of aiming that are tried from each place
const MOST = (STEP + 1) * WAYS;
const CLEAR = 0.3; // it falls at least this far from anybody's edge

export function standOld(W, x, z, aim) {
  const s = createString(W, x, z, aim);
  s.mode = 'set';
  s.old = true;
  s.la = s.lb = 1;
  W.strings.push(s);
  W.dirty = true;
  return s;
}
export function dropOld(W) {
  for (const s of W.strings) if (s.old) dropString(W, s);
}

export function lendHand(W) {
  let f = null;
  for (const o of W.enemies) if (ENEMIES[o.kind].trapOnly && !o.ghost && !o.dead) f ||= o;
  if (!f || W.mode !== 'play') return;
  f.loose = (f.loose || 0) + DT;
  if (f.loose < PATIENCE) return;
  // Looking every way at once would hold up the picture, so it looks one way a tick.
  f.search ||= { way: 0, best: null };
  if (f.search.way < TURNS) return lookOneWay(W, f, f.search);
  const lane = f.search.best;
  f.search = null;
  if (!lane || !leftIn(W, f, spacesOf(W), lane.x, lane.z, lane.aim)) {
    f.loose = PATIENCE - 1; // no room for one just now, or somebody has walked into it meanwhile
    return;
  }
  f.loose = PATIENCE - AGAIN;
  dropOld(W);
  const s = standOld(W, lane.x, lane.z, lane.aim);
  s.amp = 1;
  W.events.push({ type: 'bite', string: s.id, end: 'a', x: s.a[0], z: s.a[1] });
  W.events.push({ type: 'bite', string: s.id, end: 'b', x: s.b[0], z: s.b[1] });
}

const POCKET = createPocket();
/** What is left of `poly` on f's side of the line through (x,z) square to `aim`. `whole`: its area, if you have it. */
function around(poly, f, x, z, aim, whole) {
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  const side = (f.x - x) * c + (f.z - z) * s > 0 ? 1 : -1;
  return cutBeyond(poly, x, z, c * side, s * side, POCKET, whole);
}
/** The space f would be in if the old strings were gone. */
function spaceOf(W, f) {
  let poly = ARENA;
  for (const s of W.strings) {
    if (!closesOff(s) || s.old) continue;
    const aim = Math.atan2(s.a[0] - s.b[0], s.b[1] - s.a[1]);
    poly = around(poly, f, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, aim).poly.map(v => [v[0], v[1]]);
  }
  return poly;
}

const others = W => W.enemies.filter(o => !o.dead && !ENEMIES[o.kind].fixed);
const spacesOf = W => others(W).map(o => spaceOf(W, o));

/** Would a line here fall on them? */
function under(x, z, aim) {
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  return o => Math.abs((o.x - x) * c + (o.z - z) * s) < o.r + CLEAR;
}
/** What a line here would leave f in, or nothing if it would fall on somebody or shut anybody in. */
function leftIn(W, f, spaces, x, z, aim) {
  const near = under(x, z, aim);
  const all = others(W);
  if (near(W.player) || all.some(near)) return null;
  let lane = null;
  for (let k = 0; k < all.length; k++) {
    const left = around(spaces[k], all[k], x, z, aim);
    if (left.area <= TUNE.tuned * ROOM[0]) return null;
    if (all[k] !== f) continue;
    if (left.area >= TUNE.tuned * ROOM[1]) return null;
    lane = left.poly.map(v => [v[0], v[1]]);
  }
  return lane;
}

/** Of every line that shuts nobody in, the one that leaves the most ways to finish it, from where you are and from round about. */
function lookOneWay(W, f, look) {
  const p = W.player;
  const spaces = spacesOf(W);
  const aim = (look.way++ / TURNS) * Math.PI;
  for (let off = -9; off <= 9; off += 0.75) {
    const x = f.x + Math.cos(aim) * off;
    const z = f.z + Math.sin(aim) * off;
    if (!onFloor(x, z)) continue;
    const lane = leftIn(W, f, spaces, x, z, aim);
    if (!lane) continue;
    // behind the Metronome it can't be seen whole
    const worth = W.enemies.some(under(x, z, aim)) ? 0.7 : 1;
    const beaten = most => look.best && most * worth <= look.best.score; // it can't win any more, and the rest is dear
    if (beaten(OWN * WAYS + 8 * MOST)) continue;
    const whole = polygonArea(lane);
    // from where you stand first of all, as in the opening; then from a step away, then from anywhere near it
    let score = OWN * ways(lane, whole, f, p.x, p.z);
    for (let k = 0; k < 8; k++) {
      if (beaten(score + (8 - k) * MOST)) break;
      const c = Math.cos(k * 0.785);
      const n = Math.sin(k * 0.785);
      if (onFloor(p.x + c * 2, p.z + n * 2)) score += STEP * ways(lane, whole, f, p.x + c * 2, p.z + n * 2);
      if (onFloor(f.x + c * 6, f.z + n * 6)) score += ways(lane, whole, f, f.x + c * 6, f.z + n * 6);
    }
    score *= worth;
    if (!look.best || score > look.best.score) look.best = { x, z, aim, score };
  }
}
/** How many of the ways you might aim at it from here would finish it. */
function ways(lane, whole, f, x, z) {
  if (hyp(f.x - x, f.z - z) < f.r + 1) return 0;
  const at = Math.atan2(f.z - z, f.x - x);
  let n = 0;
  for (let k = 0; k < WAYS; k++) if (around(lane, f, x, z, at + (k - 4) * 0.12, whole).area < TUNE.tuned) n++;
  return n;
}
