// Strings that were here before you: not yours, not to be taken hold of, and nothing wears them. One makes the lane the night begins in.
// Another comes down when something only a trap can beat has been loose too long: it leaves it in a lane, and the next string is yours.
import { ARENA } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { insidePolygon } from '../../shared/polygon.js';
import { ENEMIES } from '../enemies/registry.js';
import { DT, TUNE } from '../tuning.js';
import { closesOff, createString, dropString } from './wire.js';

const PATIENCE = 35; // seconds something may be loose before the room lends a hand,
const AGAIN = 9; // and between one try and the next
const ROOM = [1.03, 2.2]; // a lane is always a little too big to ring by itself, and never more than twice that
const OWN = 8; // what a way counts for from where you stand,
const STEP = 1; // and from a step away, against one from round about it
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
  const lane = findLane(W, f);
  if (!lane) {
    f.loose = PATIENCE - 1; // no room for one just now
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
/** What is left of `poly` on f's side of the line through (x,z) square to `aim`. */
function around(poly, f, x, z, aim) {
  const side = (f.x - x) * Math.cos(aim) + (f.z - z) * Math.sin(aim) > 0 ? 1 : -1;
  return cutBeyond(poly, x, z, Math.cos(aim) * side, Math.sin(aim) * side, POCKET);
}
/** The space f would be in if the old strings were gone. */
function spaceOf(W, f) {
  let poly = ARENA;
  for (const s of W.strings) {
    if (!closesOff(s) || s.old) continue;
    const aim = Math.atan2(s.a[0] - s.b[0], s.b[1] - s.a[1]);
    poly = around(poly, f, s.a[0], s.a[1], aim).poly.map(v => [v[0], v[1]]);
  }
  return poly;
}

/** Of every line that shuts nobody in, the one that leaves the most ways to finish it, from where you are and from round about. */
function findLane(W, f) {
  const p = W.player;
  const others = W.enemies.filter(o => !o.dead && !ENEMIES[o.kind].fixed);
  const spaces = others.map(o => spaceOf(W, o));
  let best = null;
  for (let i = 0; i < 24; i++) {
    const aim = (i / 24) * Math.PI;
    for (let off = -9; off <= 9; off += 0.75) {
      const x = f.x + Math.cos(aim) * off;
      const z = f.z + Math.sin(aim) * off;
      const near = o => Math.abs((o.x - x) * Math.cos(aim) + (o.z - z) * Math.sin(aim)) < o.r + CLEAR;
      if (near(p) || others.some(near)) continue;
      let lane = null;
      const safe = others.every((o, k) => {
        const left = around(spaces[k], o, x, z, aim);
        if (o === f) lane = left.poly.map(v => [v[0], v[1]]);
        return left.area > TUNE.tuned * ROOM[0] && (o !== f || left.area < TUNE.tuned * ROOM[1]);
      });
      if (!safe || !lane) continue;
      // from where you stand first of all, as in the opening; then from a step away, then from anywhere near it
      let score = OWN * ways(lane, f, p.x, p.z);
      for (let k = 0; k < 8; k++) {
        const c = Math.cos(k * 0.785);
        const n = Math.sin(k * 0.785);
        if (insidePolygon(p.x + c * 2, p.z + n * 2, ARENA)) score += STEP * ways(lane, f, p.x + c * 2, p.z + n * 2);
        if (insidePolygon(f.x + c * 6, f.z + n * 6, ARENA)) score += ways(lane, f, f.x + c * 6, f.z + n * 6);
      }
      if (W.enemies.some(near)) score *= 0.7; // behind the Metronome it can't be seen whole
      if (!best || score > best.score) best = { x, z, aim, score };
    }
  }
  return best;
}
/** How many of the ways you might aim at it from here would finish it. */
function ways(lane, f, x, z) {
  if (hyp(f.x - x, f.z - z) < f.r + 1) return 0;
  const at = Math.atan2(f.z - z, f.x - x);
  let n = 0;
  for (let k = -4; k <= 4; k++) if (around(lane, f, x, z, at + k * 0.12).area < TUNE.tuned) n++;
  return n;
}
