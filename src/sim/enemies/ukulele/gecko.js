// The Gecko: every wire you string is a road to it. It runs round the walls and out along your strings, and with all four feet on a road it is
// quick enough to lick your shot out of the air. What it has licked up it spits back, all of it at once. But a road can be shaken: pluck the wire
// it is on and it goes flying, over to the far side and on to its back, legs going. That is the moment to shut it in.
// The champion is Slip, who is blue, and quicker. Shut her in, and what you have caught is her tail. It is a good tail, and it throws well.
// She misses it, though. Leave it lying about and she will have it back on.
import { rimAt, sees, toRim } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { nearestOnSegment, sideOf } from '../../geometry.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { lands } from '../../combat.js';
import { AMMO } from '../../ammo.js';
import { gift } from '../../charms.js';
import { leave } from './coconut.js';
import { leapTo, leaping } from '../leap.js';
import { stringOf } from '../../strings/wire.js';
import { inSmallSpace } from '../../strings/chords.js';

const RUN = 5; // units a second along a road,
const CROSS = 3.6; // and over the open floor to the nearest one
const WALL = -1; // f.road, when that is the wall; above 0 it is a string
const BESIDE = 0.25; // it hangs this far to one side of a wire: sitting there must not spring a trap
const HUG = 1.02; // and keeps this far from a wall
const TURNING = 2.1; // this near the end of a wire it can step from wall to wire
const AWAY = 1.4; // seconds before it takes the same wire again
const SHAKEN = 0.45; // a string swinging this wide throws it off
const FLING = 9;
const BACK = 2.8; // seconds on its back
const LICK = { reach: 3.3, rest: 1.25, out: 0.2 }; // units, seconds between two, and seconds the tongue is out
const FULL = 3; // most it can hold
const SPREAD = 0.2;
const SLIP = { hp: 3, r: 1.05, quick: 1.12, bare: 1.35, over: 0.8 }; // how much quicker than the rest with her tail, and without; seconds over the wire
const MISSES = 1.2; // seconds before she goes back for it
const REST = [1.7, 2.8];

export const gecko = {
  r: 0.9,
  hp: 2,
  weight: 0.7,
  trapOnly: true, // not quite, but one that keeps to the walls may need the room's help
  flies: f => f.road > 0 || f.mode === 'vault',
  init(W, f) {
    f.road = 0;
    f.along = 0; // units, on a wire
    f.way = W.rand() < 0.5 ? -1 : 1;
    f.side = 1;
    f.last = 0; // the wire it has just left,
    f.since = 9; // and how long ago
    f.wind = 0; // 0..1, throat filling
    f.belly = 0; // shots licked up
    f.licked = 0; // seconds until it can again
    f.tongue = 0; // 1 fades to 0
    f.tongueX = f.tongueZ = 0;
    f.quick = 1;
    f.tail = true;
    f.bare = 0; // seconds without it
    f.leap = 0;
    f.wait = W.rand(1, 1.8);
  },
  crown(W, f) {
    f.hp = SLIP.hp;
    f.r = SLIP.r;
    f.quick = SLIP.quick;
  },
  fall(W, f) {
    if (f.champion) gift(W, f.x, f.z);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') {
      if (!f.champion || !f.tail) return dmg * 2;
      slip(W, f);
      return 0;
    }
    // Nobody is to have her before they have had the tail.
    if (f.champion && f.tail) dmg = 0;
    if (f.road > 0) fling(W, f, stringOf(W, f.road));
    else f.stun = Math.max(f.stun, 0.6);
    return dmg;
  },
  step(W, f) {
    const p = W.player;
    f.since += DT;
    f.licked = Math.max(0, f.licked - DT);
    f.tongue = Math.max(0, f.tongue - DT / LICK.out);
    if (f.mode === 'vault') {
      if (leaping(W, f, SLIP.over)) become(f, 'walk');
      return;
    }
    if (f.mode === 'reel') {
      f.wind = 0;
      f.wait = Math.max(f.wait, 0.7);
      become(f, 'walk');
    }
    const s = f.road > 0 ? stringOf(W, f.road) : null;
    if (f.road > 0 && (!s || s.mode !== 'set' || s.amp > SHAKEN)) return fling(W, f, s);
    if (f.road) lick(W, f);
    if (!f.tail && f.mode === 'walk' && fetchTail(W, f)) return;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    if (f.mode === 'walk') {
      f.wind = 0;
      if (!f.road) findRoad(W, f);
      else if (s) alongWire(W, f, s);
      else alongWall(W, f);
      face(f, Math.atan2(f.vz, f.vx), 11);
      f.wait -= DT;
      if (f.wait <= 0 && sees(f.x, f.z, p.x, p.z) && hyp(p.x - f.x, p.z - f.z) > 2.6 && mayStrike(W, 0.9))
        become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * 1.1 * W.rules.tell;
      go(f, 0, 0, 0.4);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind - 0.2) face(f, at, 8);
      if (f.modeT >= wind) spit(W, f);
    } else {
      go(f, 0, 0, 0.3);
      f.wind = Math.max(0, f.wind - DT * 6);
      if (f.modeT < 0.42) return;
      become(f, 'walk');
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  after(W, f) {
    if (f.mode === 'reel') f.road = 0;
  },
};

/** The nearest thing to run on, whatever it is. */
function findRoad(W, f) {
  const { d, nx, nz } = rimAt(f.x, f.z);
  let least = d,
    to = Math.atan2(-nz, -nx),
    road = WALL;
  for (const s of W.strings) {
    if (s.mode !== 'set' || (s.id === f.last && f.since < AWAY)) continue;
    const n = nearestOnSegment(f.x, f.z, s.a, s.b);
    if (n.d >= least) continue;
    least = n.d;
    to = Math.atan2(n.z - f.z, n.x - f.x);
    road = s.id;
  }
  go(f, to, CROSS, 0.2);
  if (road === WALL) {
    if (d < HUG + 0.15) f.road = WALL;
  } else if (least < 0.9) takeWire(W, f, stringOf(W, road));
}

function takeWire(W, f, s, way) {
  const n = nearestOnSegment(f.x, f.z, s.a, s.b);
  f.road = s.id;
  f.along = n.t * s.L;
  f.way = way || (f.along < s.L / 2 ? 1 : -1);
  f.side = sideOf(f.x, f.z, s.a, s.b);
}
function alongWire(W, f, s) {
  const ex = (s.b[0] - s.a[0]) / s.L,
    ez = (s.b[1] - s.a[1]) / s.L;
  const run = RUN * f.quick;
  f.along += f.way * run * DT;
  const on = k => s.a[k] + (k ? ez : ex) * f.along;
  // It keeps to the open side, or it would shut itself in.
  if (inSmallSpace(W, on(0) - ez * f.side * 0.6, on(1) + ex * f.side * 0.6)) f.side *= -1;
  f.vx = ex * f.way * run;
  f.vz = ez * f.way * run;
  f.x = on(0) - ez * f.side * BESIDE - f.vx * DT;
  f.z = on(1) + ex * f.side * BESIDE - f.vz * DT;
  if (f.along > HUG && f.along < s.L - HUG) return;
  if (f.way > 0 ? f.along < s.L / 2 : f.along > s.L / 2) return; // only just got on
  // Off at the end, on the side it is hanging from, and on round the wall away from there.
  const { nx, nz } = rimAt(f.x, f.z);
  f.road = WALL;
  f.last = s.id;
  f.since = 0;
  f.way = (-nz * -ez + nx * ex) * f.side > 0 ? 1 : -1;
  f.x += -ez * f.side * 0.75;
  f.z += ex * f.side * 0.75;
}

function alongWall(W, f) {
  const { d, nx, nz } = rimAt(f.x, f.z);
  f.vx = -nz * f.way * RUN * f.quick + nx * (HUG - d) * 8;
  f.vz = nx * f.way * RUN * f.quick + nz * (HUG - d) * 8;
  if (d > HUG + 1) f.road = 0; // shouldered off it
  for (const s of W.strings) {
    if (s.mode !== 'set') continue;
    const n = nearestOnSegment(f.x, f.z, s.a, s.b);
    if (n.d > f.r + 0.25) continue;
    const from = n.t * s.L;
    if (s.id === f.last && f.since < AWAY) {
      if (f.leans === s.id) f.way *= -1;
      continue;
    }
    if (from < TURNING || from > s.L - TURNING) return takeWire(W, f, s);
  }
}

/** Off it goes: over the wire, away from you, and on to its back. */
function fling(W, f, s) {
  let dir = Math.atan2(f.z - W.player.z, f.x - W.player.x);
  if (s) {
    const n = nearestOnSegment(f.x, f.z, s.a, s.b),
      far = -sideOf(W.player.x, W.player.z, s.a, s.b),
      nx = (-(s.b[1] - s.a[1]) / s.L) * far,
      nz = ((s.b[0] - s.a[0]) / s.L) * far;
    f.x = n.x + nx * f.r * 0.8;
    f.z = n.z + nz * f.r * 0.8;
    dir = Math.atan2(nz, nx);
    // Not so far that it lies out of reach of the wall: there is always a string that will shut it in.
    f.vx = nx * Math.min(FLING, toRim(n.x, n.z, nx, nz) * 2);
    f.vz = nz * Math.min(FLING, toRim(n.x, n.z, nx, nz) * 2);
  } else {
    f.vx = Math.cos(dir) * 5;
    f.vz = Math.sin(dir) * 5;
  }
  f.last = f.road;
  f.since = f.road = f.wind = 0;
  f.stun = Math.max(f.stun, BACK);
  become(f, 'reel');
  lands(W, 0.035);
  W.events.push({ type: 'geckoflung', enemy: f.id, x: f.x, z: f.z, dir });
}

/** The trap has the tail. She has everything else, and is over the wire with it. */
function slip(W, f) {
  const p = W.player,
    at = Math.atan2(p.z - f.z, p.x - f.x);
  f.tail = false;
  f.bare = 0;
  f.quick = SLIP.bare;
  f.road = f.wind = f.stun = 0;
  f.wait = 1.2;
  leave(W, f.x, f.z, at, 11, 'tail', { from: f.id });
  leapTo(W, f, f.x > 0 ? f.x - 9 : f.x + 9, -f.z * 0.6);
  lands(W, 0.07);
  W.events.push({ type: 'geckotail', enemy: f.id, x: f.x, z: f.z, dir: at });
}
/** Straight across the floor for it, if it is still lying there. True while that is all she is doing. */
function fetchTail(W, f) {
  f.bare += DT;
  if (f.bare < MISSES) return false;
  let tail = null;
  for (const q of W.shots) if (q.ammo === 'tail' && q.lies && !q.dead && !inSmallSpace(W, q.x, q.z)) tail = q;
  if (!tail) return false;
  const at = Math.atan2(tail.z - f.z, tail.x - f.x);
  f.road = 0;
  f.wind = 0;
  go(f, at, RUN * f.quick, 0.2);
  face(f, at, 11);
  if (hyp(tail.x - f.x, tail.z - f.z) > f.r + 0.3) return true;
  tail.dead = true;
  f.tail = true;
  f.quick = SLIP.quick;
  W.events.push({ type: 'geckowhole', enemy: f.id, x: f.x, z: f.z });
  return true;
}
AMMO.tail = { power: 2, bounces: 3 };

/** One of yours, out of the air. Never something big, nor one with a trap's bonus behind it, and only one at a time. */
function lick(W, f) {
  if (f.licked > 0 || f.belly >= FULL) return;
  for (const q of W.shots) {
    if (!q.mine || q.held || q.spent || q.dead || q.heavy || q.charged || AMMO[q.ammo]?.rolls) continue;
    const dx = f.x - q.x,
      dz = f.z - q.z;
    if (hyp(dx, dz) > LICK.reach || q.vx * dx + q.vz * dz <= 0) continue;
    q.dead = true;
    f.belly++;
    f.licked = LICK.rest;
    f.tongue = 1;
    f.tongueX = q.x;
    f.tongueZ = q.z;
    f.face = Math.atan2(-dz, -dx);
    f.wait = Math.min(f.wait, 0.5);
    W.events.push({ type: 'geckolick', enemy: f.id, x: q.x, z: q.z, belly: f.belly });
    return;
  }
}

function spit(W, f) {
  become(f, 'spit');
  const many = 1 + f.belly;
  for (let i = 0; i < many; i++) {
    const a = f.face + (i - (many - 1) / 2) * SPREAD;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, 8.2 * W.rules.shot, { from: f.id });
  }
  f.belly = 0;
  f.wind = clamp(f.wind);
  W.events.push({ type: 'spit', enemy: f.id, kind: f.kind, ammo: 'lead', x: f.x, z: f.z, dir: f.face });
}
