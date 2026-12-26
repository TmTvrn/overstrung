// The Fuzz: a stomp-box that thinks it is a toad, and is extremely pleased with itself. It squats in the pile with only its eyes out.
// Come near and it croaks you out of your skin. Then it stamps on its own switch, and a jagged wave runs out over the floor. A wire stops
// the wave, but the wire has it then: it buzzes, throws back harder than it ever did, and in a few seconds shakes itself apart.
// It is a toad, though. Throw something small past its nose while it is feeling smug and it can't help itself: down it goes, and it sits there
// blown up like a balloon until it comes back up, at you.
// A touch in passing quiets it. The toad jumps from bay to bay. Any bay will do to shut it in.
import { hurtPlayer } from '../../combat.js';
import { depthInside, keepIn, sees } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';

const WAVE = { speed: 11, reach: 11.5 };
const STAMP = 1.2; // the warning is this many times the usual one
const BUZZ = 5; // seconds a wire rattles before it goes
const HIDE = 2; // units a second it sinks and rises, as shares of itself
const CROAK = { near: 3.6, push: 13, every: 5 };
const SMUG = 1.5; // seconds it admires what it did, up out of the pile and easy to hit
const LEAP = { far: 7, for: 0.62 };
const SIT = [1.1, 1.9];
const GULP = { reach: 2.9, full: 2.1, every: 6, speed: 12 }; // units, seconds blown up, seconds before it fancies another

export const fuzz = {
  r: 1.2,
  hp: 4,
  weight: 2,
  flies: f => f.mode === 'leap' && f.leap < 0.9,
  init(W, f) {
    f.sink = 0; // 0..1, down in the pile
    f.wind = 0; // 0..1, foot up
    f.leap = 0;
    f.ring = 0; // how far the wave has got from (ringX, ringZ), or 0
    f.ringX = f.ringZ = 0;
    f.reached = false;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.quiet = 1.5; // seconds until it can croak at you again
    f.tongue = 0; // 1 fades to 0
    f.tongueX = f.tongueZ = 0;
    f.peckish = 0; // seconds until it would eat again
    f.jumped = true;
    f.wait = W.rand(0.8, 1.6);
    become(f, 'sit');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg * 2;
    if (f.sink > 0.7 && f.mode === 'sit') {
      // Lead goes over its head. It pops up to see who did that.
      f.jumped = true;
      f.wait = Math.min(f.wait, 0.3);
      W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: false, speed: 6 });
      return Math.min(1, dmg);
    }
    if (f.mode === 'aim') become(f, 'reel');
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      d = hyp(dx, dz),
      at = Math.atan2(dz, dx);
    f.quiet = Math.max(0, f.quiet - DT);
    f.peckish = Math.max(0, f.peckish - DT);
    f.tongue = Math.max(0, f.tongue - DT / 0.2);
    if (f.mode === 'smug' && !f.peckish) gulp(W, f);
    if (f.mode === 'leap') return fly(W, f);
    go(f, 0, 0, 0.15);
    if (f.mode === 'sit') {
      f.wind = 0;
      f.sink = Math.min(1, f.sink + DT * HIDE);
      face(f, at, 1.6);
      f.wait -= DT;
      if (d < CROAK.near && !f.quiet && p.mode !== 'dash' && sees(f.x, f.z, p.x, p.z))
        return croak(W, f, dx / d, dz / d);
      if (f.wait > 0) return;
      if (!f.jumped) return hopOff(W, f);
      if (mayStrike(W, 1.3)) become(f, 'aim');
    } else if (f.mode === 'croak') {
      f.sink = Math.max(0, f.sink - DT * 9);
      face(f, at, 8);
      if (f.modeT < 0.55) return;
      f.jumped = false;
      f.wait = 0.25; // it has given itself away, so off it goes
      become(f, 'sit');
    } else if (f.mode === 'aim') {
      const wind = TELL * STAMP * W.rules.tell;
      f.sink = Math.max(0, f.sink - DT * HIDE * 2);
      face(f, at, 4);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      f.wind = 0;
      f.ring = f.r;
      f.ringX = f.x;
      f.ringZ = f.z;
      f.reached = false;
      become(f, 'smug');
      W.events.push({ type: 'fuzzstamp', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'full') {
      f.sink = Math.max(0, f.sink - DT * HIDE);
      face(f, at, 2);
      f.wind = Math.max(0, (f.modeT / GULP.full - 0.6) / 0.4);
      if (f.modeT < GULP.full) return;
      f.wind = 0;
      shoot(W, f.x + Math.cos(at) * f.r, f.z + Math.sin(at) * f.r, at, GULP.speed * W.rules.shot, { from: f.id });
      W.events.push({ type: 'fuzzburp', enemy: f.id, x: f.x, z: f.z, dir: at });
      become(f, 'reel');
    } else {
      // Smug, or knocked off its perch.
      f.sink = Math.max(0, f.sink - DT * HIDE);
      f.wind = 0;
      if (f.modeT < (f.mode === 'smug' ? SMUG : 1.2)) return;
      f.jumped = false;
      f.wait = 0.2;
      become(f, 'sit');
    }
  },
  /** The wave goes on by itself, whatever has become of the toad since. */
  after(W, f) {
    if (!f.ring) return;
    const was = f.ring,
      p = W.player;
    f.ring += WAVE.speed * W.rules.shot * DT;
    for (const s of W.strings) {
      if (!isTaut(s) || s.old) continue;
      const n = nearestOnString(f.ringX, f.ringZ, s);
      if (n.d <= was || n.d > f.ring) continue;
      // Only if nothing nearer has had it.
      const gap = Math.max(0, n.d - 0.1);
      if (soundRun(W.strings, f.ringX, f.ringZ, (n.x - f.ringX) / n.d, (n.z - f.ringZ) / n.d, gap) < gap) continue;
      s.buzz ||= BUZZ; // another wave is no reprieve
      s.amp = Math.max(s.amp, 0.7);
      s.at = n.t;
      W.events.push({ type: 'fuzzbuzz', string: s.id, x: n.x, z: n.z });
    }
    if (!f.reached && hyp(p.x - f.ringX, p.z - f.ringZ) <= f.ring) {
      f.reached = true;
      if (p.mode !== 'dash' && reaches(W, f)) hurtPlayer(W, f.ringX, f.ringZ);
    }
    if (f.ring >= WAVE.reach) f.ring = 0;
  },
};

/** Does it get to you? A wire you have hold of lies against you, and counts from either side. */
function reaches(W, f) {
  const p = W.player,
    dx = p.x - f.ringX,
    dz = p.z - f.ringZ,
    d = hyp(dx, dz) || 1,
    held = p.mode === 'hold' && isTaut(stringOf(W, p.string)) ? 0.4 : 0;
  return soundRun(W.strings, f.ringX, f.ringZ, dx / d, dz / d, d + held) >= d + held;
}

/** Anything of yours that is small, and thrown, and going by. */
function gulp(W, f) {
  for (const q of W.shots) {
    if (!q.mine || q.held || q.spent || q.dead || q.heavy || q.charged) continue;
    const dx = f.x - q.x,
      dz = f.z - q.z;
    if (hyp(dx, dz) > GULP.reach || q.vx * dx + q.vz * dz <= 0) continue;
    q.dead = true;
    f.peckish = GULP.every;
    f.tongue = 1;
    f.tongueX = q.x;
    f.tongueZ = q.z;
    f.face = Math.atan2(-dz, -dx);
    become(f, 'full');
    W.events.push({ type: 'fuzzgulp', enemy: f.id, x: q.x, z: q.z });
    return;
  }
}
/** No harm in it at all. But you jump. */
function croak(W, f, nx, nz) {
  const p = W.player;
  f.quiet = CROAK.every;
  p.vx += nx * CROAK.push;
  p.vz += nz * CROAK.push;
  become(f, 'croak');
  W.events.push({ type: 'fuzzcroak', enemy: f.id, x: f.x, z: f.z });
}

/** To another bay: well away from here, near a wall, and in sight of you. It clears wire as a toad would, by not noticing it. */
function hopOff(W, f) {
  const p = W.player;
  let best = null;
  const spot = { x: 0.5, z: 0.5, r: f.r + 0.15 };
  for (let i = 0; i < 12; i++) {
    const a = W.rand(0, Math.PI * 2),
      far = LEAP.far * W.rand(0.5, 1);
    spot.x = f.x + Math.cos(a) * far;
    spot.z = f.z + Math.sin(a) * far;
    keepIn(spot);
    const off = hyp(spot.x - p.x, spot.z - p.z),
      score = Math.min(8, hyp(spot.x - f.x, spot.z - f.z)) - 1.2 * depthInside(spot.x, spot.z) - (off < 4 ? 8 : 0);
    if (!best || score > best.score) best = { x: spot.x, z: spot.z, score };
  }
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = best.x;
  f.toZ = best.z;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  f.jumped = true;
  become(f, 'leap');
  W.events.push({ type: 'fuzzhop', enemy: f.id, x: f.x, z: f.z });
}
function fly(W, f) {
  // A crouch, and then it is gone.
  const crouch = 0.28 * W.rules.tell,
    t = clamp((f.modeT - crouch) / LEAP.for);
  f.sink = Math.max(0, f.sink - DT * 6);
  f.vx = f.vz = 0;
  f.leap = t;
  f.ghost = t > 0 && t < 1;
  if (!t) return;
  f.x = f.fromX + (f.toX - f.fromX) * t;
  f.z = f.fromZ + (f.toZ - f.fromZ) * t;
  if (t < 1) return;
  f.leap = 0;
  f.wait = W.rand(SIT[0], SIT[1]) * W.rules.rest;
  become(f, 'sit');
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: true });
}
