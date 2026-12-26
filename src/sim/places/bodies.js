// What a place can do to whoever is standing in it: carry them, throw them, take them down through the floor, or knock them over.
import { depthInside, keepIn } from '../../shared/arena.js';
import { clamp, hyp, lerp } from '../../shared/math.js';
import { hitEnemy, hurtPlayer } from '../combat.js';
import { blocked } from '../enemies/behaviour.js';
import { ENEMIES } from '../enemies/registry.js';
import { insidePolygon } from '../geometry.js';
import { ringSpaces } from '../strings/chords.js';
import { nearestOnString, stringOf } from '../strings/wire.js';
import { releaseString } from '../strings/weapon.js';
import { placeTrick } from '../tricks.js';
import { DT } from '../tuning.js';

/** On its feet, on this floor, now. */
export const stands = f => !f.dead && !f.ghost && !(f.enter > 0) && !f.shot && !ENEMIES[f.kind].fixed;
/** Small enough to be thrown about. The rest have their own ways of being moved, and wire of their own to trip over. */
const ROOTED = ['dice', 'kasa', 'jack'];
export const light = f => {
  const kind = ENEMIES[f.kind];
  return kind.weight <= 2 && !kind.steady && !kind.flies?.(f) && !ROOTED.includes(f.kind);
};
/** Lying about, or in the air: not in anybody's sling, and not spent. */
export const adrift = q => !q.held && !q.spent && !q.dead;

/** The floor moves under it. A wire still stops it, and so does a wall. True if one of them did. */
export function carry(W, f, dx, dz) {
  f.x += dx;
  f.z += dz;
  const kind = ENEMIES[f.kind];
  if (!kind.flies?.(f)) blocked(W, f);
  return !!keepIn(f) || f.leans > 0;
}
/** The same for you. A wire in your hands is something to hold on to, and nothing holds back a dash. */
export function carryYou(W, dx, dz) {
  const p = W.player;
  if (p.mode === 'dash' || p.mode === 'hold') return;
  p.x += dx;
  p.z += dz;
  keepIn(p);
}
export function carryLoose(q, dx, dz) {
  q.x += dx;
  q.z += dz;
  keepIn(q);
}

/** A blow from the house. It counts as yours, since you had it stand there. */
export function strike(W, f, dmg, dir, push = 0, stun = 0) {
  hitEnemy(W, f, dmg, dir, 'place');
  if (f.dead) return placeTrick(W, f);
  if (f.ghost) return;
  if (push && light(f)) {
    f.vx = Math.cos(dir) * push;
    f.vz = Math.sin(dir) * push;
  }
  if (stun) daze(f, stun);
}
/** Glass has nothing to daze, and shaken it only sets off sooner than it said it would. */
export function daze(f, seconds) {
  if (!ENEMIES[f.kind].rolls) f.stun = Math.max(f.stun, seconds);
}
/** The first time round it only shoves you, so that you find out what it does before you pay for it. */
export function strikeYou(W, x, z, push = 9) {
  const p = W.player;
  if (p.mode === 'dash' || W.mode !== 'play') return false;
  if (!W.place.gentle) return hurtPlayer(W, x, z);
  const d = hyp(p.x - x, p.z - z) || 1;
  p.vx += ((p.x - x) / d) * push;
  p.vz += ((p.z - z) / d) * push;
  return false;
}

/** Up, over any wire, and down at (x, z), or as near it as there is room. One that comes down in an armed trap has sprung it.
      high   units at the top of it; less than nothing, and it goes down through the floor and comes up there
      flat   it stays that high, or that deep, nearly all the way */
export function toss(W, f, x, z, { high = 3, seconds = 0.6, flat = false, stun = 0.9 } = {}) {
  const spot = { x, z, r: f.r + 0.15 };
  keepIn(spot);
  f.toss = { t: 0, seconds, high, flat, stun, fromX: f.x, fromZ: f.z, toX: spot.x, toZ: spot.z };
  f.vx = f.vz = 0;
  f.leans = 0;
  f.ghost = true;
}
/** One tick of it. False once it is down. */
export function tossed(W, f) {
  const { toss: o } = f;
  o.t += DT;
  const k = Math.min(1, o.t / o.seconds);
  f.x = lerp(o.fromX, o.toX, k);
  f.z = lerp(o.fromZ, o.toZ, k);
  if (k < 1) return true;
  f.toss = null;
  f.ghost = false;
  f.vx = f.vz = 0;
  daze(f, o.stun);
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: true });
  return false;
}
/** How far off the floor it is now: for whoever draws it. */
export function heightOf(o, ahead = 0) {
  const k = clamp((o.t + ahead) / o.seconds);
  return o.high * (o.flat ? clamp(Math.min(k, 1 - k) * 7) : 4 * k * (1 - k));
}

/** Off your feet and away, as if you had dashed: through wire, ringing it as you go, and nothing can touch you. */
export function sling(W, dir, speed, seconds) {
  const p = W.player;
  letGo(W);
  p.mode = 'dash';
  p.string = 0;
  p.arrow = false;
  p.dash = seconds;
  p.dashSpeed = speed;
  p.dx = Math.cos(dir);
  p.dz = Math.sin(dir);
}
export function letGo(W) {
  const s = stringOf(W, W.player.string);
  if (s?.mode === 'hold') releaseString(W, s);
}

/** A trap set there and still waiting: whoever comes down in it is in it. */
export function armedAt(W, x, z) {
  for (const c of W.cells) if (c.tuned && !c.sprung && !c.enemies.length && insidePolygon(x, z, c.poly)) return c;
  return null;
}

/** Something has struck this wire at its nearest to (x, z). With somebody shut in behind it, that rings them again. */
export function sound(W, s, x, z, amp = 1, rings = true) {
  const n = nearestOnString(x, z, s);
  s.amp = Math.max(s.amp, amp);
  s.at = n.t;
  W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp });
  if (rings) ringSpaces(W, s, true);
}

/** The nearest of whatever is standing on the floor, you left out. */
export function nearestBody(W, x, z, within = Infinity) {
  let best = null;
  for (const f of W.enemies) {
    if (!stands(f)) continue;
    const d = hyp(f.x - x, f.z - z) - f.r;
    if (d < within) [best, within] = [f, d];
  }
  return best;
}
/** Somewhere a body of this size can stand. */
export const roomAt = (x, z, r = 1) => depthInside(x, z) >= r;
