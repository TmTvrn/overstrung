// The Cymbals: two plates and a temper. They shuffle about shut, and shut, nothing you throw gets in. Then they open wide, crash, and a ring
// of sound runs out across the floor. Any wire between you and it breaks the ring; so does going through it at a dash. The crash leaves them
// gaping and seeing stars, and that is when they can be hurt. Something thrown into the open mouth stops the crash before it comes.
import { hurtPlayer } from '../../combat.js';
import { clamp, hyp } from '../../../shared/math.js';
import { sees, wayTo } from '../../../shared/arena.js';
import { soundRun } from '../../../shared/shelter.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';

const RING = { speed: 11.5, reach: 13, sing: 0.75 }; // units a second, units, and how hard it sets a wire swinging
const OPEN = 1.35; // the warning is this many times the usual one: long enough to string a wire
const SHUT = 0.2; // seconds the plates stay together after they meet
const STARS = 2.1; // seconds they gape afterwards
const SHUFFLE = { speed: 4.2, beat: 0.62 }; // it goes in hops, one to a beat
const REST = [2, 3];

export const cymbal = {
  r: 1.3,
  hp: 4,
  weight: 2.2,
  init(W, f) {
    f.gape = 0; // 0..1, how far open
    f.ring = 0; // how far the sound has got from (ringX, ringZ), or 0
    f.ringX = f.ringZ = 0;
    f.reached = false; // it has been past you
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(0.9, 1.6);
    become(f, 'walk');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg * 2;
    if (f.mode === 'aim' || f.mode === 'reel') {
      // Down its throat.
      if (f.mode === 'aim') become(f, 'reel');
      f.vx = Math.cos(dir) * 5;
      f.vz = Math.sin(dir) * 5;
      return dmg;
    }
    f.vx += Math.cos(dir) * 5;
    f.vz += Math.sin(dir) * 5;
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 9 });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      at = Math.atan2(dz, dx),
      d = hyp(dx, dz);
    if (f.mode === 'walk') {
      f.gape = Math.max(0, f.gape - DT * 5);
      face(f, at, 3);
      const hop = Math.max(0, Math.sin((f.modeT / SHUFFLE.beat) * Math.PI * 2));
      const way = sees(f.x, f.z, p.x, p.z)
        ? at + f.turn * (d > 8 ? 0.5 : d < 5 ? 2.4 : 1.5)
        : wayTo(f.x, f.z, p.x, p.z);
      go(f, way, SHUFFLE.speed * hop, 0.2);
      f.wait -= DT;
      if (f.wait <= 0 && !f.ring && mayStrike(W, 1.3)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * OPEN * W.rules.tell;
      go(f, 0, 0, 0.25);
      face(f, at, 3);
      f.gape = Math.min(1, f.modeT / (wind - 0.15));
      if (f.modeT >= wind) crash(W, f);
    } else if (f.mode === 'crash') {
      f.gape = 0;
      go(f, 0, 0, 0.25);
      if (f.modeT >= SHUT) become(f, 'reel');
    } else {
      go(f, 0, 0, 0.08);
      f.gape = Math.min(0.8, f.gape + DT * 6);
      if (f.modeT < STARS) return;
      become(f, 'walk');
      f.turn *= -1;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  /** The sound goes on by itself, whatever has become of the plates since. */
  after(W, f) {
    if (!f.ring) return;
    const was = f.ring,
      p = W.player;
    f.ring += RING.speed * W.rules.shot * DT;
    for (const s of W.strings) {
      if (!isTaut(s)) continue;
      const n = nearestOnString(f.ringX, f.ringZ, s);
      if (n.d <= was || n.d > f.ring) continue;
      // It is stopped by the wire, and the wire has it: the whole floor answers, nearest first.
      s.amp = Math.max(s.amp, RING.sing * clamp(1.2 - n.d / RING.reach));
      s.at = n.t;
      W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: s.amp });
    }
    if (!f.reached && hyp(p.x - f.ringX, p.z - f.ringZ) <= f.ring) {
      f.reached = true;
      if (p.mode !== 'dash' && reaches(W, f)) hurtPlayer(W, f.ringX, f.ringZ);
    }
    if (f.ring >= RING.reach) f.ring = 0;
  },
};

/** Does it get to you? A wire behind you is no help, but one you have hold of lies right against you, and counts from either side. */
function reaches(W, f) {
  const p = W.player,
    dx = p.x - f.ringX,
    dz = p.z - f.ringZ,
    d = hyp(dx, dz) || 1,
    held = p.mode === 'hold' && isTaut(stringOf(W, p.string)) ? 0.4 : 0;
  return soundRun(W.strings, f.ringX, f.ringZ, dx / d, dz / d, d + held) >= d + held;
}

function crash(W, f) {
  become(f, 'crash');
  f.gape = 0;
  f.ring = f.r;
  f.ringX = f.x;
  f.ringZ = f.z;
  f.reached = false;
  W.events.push({ type: 'crash', enemy: f.id, x: f.x, z: f.z });
}
