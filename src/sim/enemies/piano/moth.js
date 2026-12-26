// The Moth: eats wire. In the air nothing can touch it, but it has to come down to feed. It settles on one of your strings and starts to
// chew; leave it and the string parts, and lets out whatever was behind it. Pluck that string, any way you like, and the moth is shaken off
// on its back: into the trap it was opening, if there is one. With no string to eat it comes at you, and sits a while getting its breath.
import { hurtPlayer } from '../../combat.js';
import { clamp, hyp } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { dropString, nearestOnString, stringOf } from '../../strings/wire.js';
import { inSmallSpace } from '../../strings/chords.js';

const FLY = { speed: 4.6, first: [1.2, 2], rest: [1.6, 2.6], land: 0.4 };
const CHEW = { for: 2.8, bite: 0.4 }; // seconds to get through one, and between mouthfuls
const SHAKEN = 0.45; // a string swinging this wide throws it off. Its own bites come nowhere near
const DOWN = 2.4; // seconds on its back
const DIVE = { near: 3.5, far: 8, speed: 12, for: 0.6, lock: 0.32, sit: 2.4 };
const BESIDE = 0.2; // units from the wire that its middle rests, on the open side: sitting there must not spring a trap
const NONE = Infinity;

export const moth = {
  r: 0.95,
  hp: 2,
  weight: 0.6,
  /** Over everything: walls of wire mean nothing to it. */
  flies: f => f.ghost || f.mode === 'chew',
  init(W, f) {
    f.fly = 1; // 0..1, how far up it is
    f.chew = 0; // 0..1, how nearly through the wire
    f.wind = 0; // 0..1, about to dive
    f.prey = 0; // the string it is on, or on its way to
    f.bites = 0;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(FLY.first[0], FLY.first[1]); // seconds until it next comes down
    become(f, 'fly');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg * 3;
    if (f.mode === 'chew') shaken(f);
    return Math.min(dmg, 1);
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x);
    f.ghost = f.mode !== 'chew' && f.mode !== 'sit' && f.mode !== 'reel';
    if (f.mode === 'fly') fly(W, f, at);
    else if (f.mode === 'land') land(W, f);
    else if (f.mode === 'chew') chew(W, f);
    else if (f.mode === 'wind') {
      const wind = TELL * W.rules.tell;
      go(f, 0, 0, 0.12);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind - DIVE.lock) face(f, at, 12);
      if (f.modeT < wind) return;
      become(f, 'dive');
      f.vx = Math.cos(f.face) * DIVE.speed;
      f.vz = Math.sin(f.face) * DIVE.speed;
    } else if (f.mode === 'dive') {
      f.fly = clamp(1 - f.modeT / DIVE.for);
      f.wind = f.fly;
      const down = f.fly < 0.6 && p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r * 0.6 + p.r;
      if (down) hurtPlayer(W, f.x, f.z);
      if (down || f.modeT >= DIVE.for) become(f, 'sit');
    } else {
      // Down, one way or the other.
      f.fly = f.wind = f.chew = 0;
      go(f, 0, 0, 0.12);
      if (f.mode === 'reel' || f.modeT > DIVE.sit * W.rules.rest) up(W, f);
    }
  },
};

function up(W, f) {
  become(f, 'fly');
  f.ghost = true;
  f.prey = 0;
  f.turn *= -1;
  f.wait = W.rand(FLY.rest[0], FLY.rest[1]) * W.rules.rest;
}
/** Round and about you, never quite straight, until it is hungry. */
function fly(W, f, at) {
  const p = W.player;
  f.fly = Math.min(1, f.fly + DT * 2.2);
  f.chew = f.wind = 0;
  f.wait -= DT;
  const off = hyp(p.x - f.x, p.z - f.z);
  let to = at + f.turn * (off > 6 ? 0.8 : 1.9);
  if (f.wait <= 0) {
    const s = stringOf(W, f.prey);
    if (!edible(s)) f.prey = choose(W, f);
    else {
      const n = nearestOnString(f.x, f.z, s);
      if (n.d < 0.5) return become(f, 'land');
      to = Math.atan2(n.z - f.z, n.x - f.x);
    }
    // Never from right overhead: there would be no getting out from under it.
    if (!f.prey && off > DIVE.near && off < DIVE.far && mayStrike(W, 0.9)) return become(f, 'wind');
    if (!f.prey && off >= DIVE.far) to = at;
  }
  to += 0.45 * Math.sin(f.modeT * 5 + f.id);
  go(f, to, FLY.speed, 0.09);
  face(f, Math.atan2(f.vz, f.vx), 7);
}
const edible = s => !!s && s.mode === 'set' && !s.old;

/** The one that is holding something in, if any is; or else the nearest. Not one that another is already eating. */
function choose(W, f) {
  let best = 0,
    least = NONE;
  for (const s of W.strings) {
    if (!edible(s) || W.enemies.some(o => o !== f && o.kind === 'moth' && o.prey === s.id)) continue;
    const shuts = W.cells.some(c => c.tuned && c.enemies.length && c.strings.includes(s.id));
    const d = nearestOnString(f.x, f.z, s).d - (shuts ? 20 : 0);
    if (d < least) [best, least] = [s.id, d];
  }
  return best;
}

/** Down onto it, and down the length of it a way from either wall. */
function land(W, f) {
  const s = stringOf(W, f.prey);
  if (!edible(s)) return up(W, f);
  const k = clamp(nearestOnString(f.x, f.z, s).t, 0.2, 0.8);
  let nx = -(s.b[1] - s.a[1]) / s.L,
    nz = (s.b[0] - s.a[0]) / s.L;
  const x = s.a[0] + (s.b[0] - s.a[0]) * k,
    z = s.a[1] + (s.b[1] - s.a[1]) * k;
  if (inSmallSpace(W, x + nx * 0.5, z + nz * 0.5)) [nx, nz] = [-nx, -nz];
  f.fly = clamp(1 - f.modeT / FLY.land);
  f.vx = (x + nx * BESIDE - f.x) * 14;
  f.vz = (z + nz * BESIDE - f.z) * 14;
  // Side on to the wire, to get its teeth round it.
  face(f, Math.atan2(-nz, -nx), 12);
  if (f.modeT < FLY.land) return;
  become(f, 'chew');
  f.vx = f.vz = 0;
  f.seatX = f.x;
  f.seatZ = f.z;
  f.bites = 0;
  f.out = Math.atan2(nz, nx);
}

function chew(W, f) {
  const s = stringOf(W, f.prey);
  f.fly = f.vx = f.vz = 0;
  // It has hold of the wire: others can shoulder it, but not off.
  f.x = f.seatX;
  f.z = f.seatZ;
  if (!s || s.mode === 'gone') return up(W, f);
  if (s.mode !== 'set' || s.amp > SHAKEN) return shaken(f);
  f.chew = f.modeT / (CHEW.for * W.rules.tell);
  // Every mouthful can be heard in the wire.
  if (f.modeT >= (f.bites + 1) * CHEW.bite) {
    f.bites++;
    const n = nearestOnString(f.x, f.z, s);
    s.amp = Math.max(s.amp, 0.12 + 0.12 * f.chew);
    s.at = n.t;
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: s.amp });
  }
  if (f.chew < 1) return;
  const n = nearestOnString(f.x, f.z, s);
  dropString(W, s, n.x, n.z);
  up(W, f);
}

/** Thrown clear over the wire, from the open side to the other, and onto its back. */
function shaken(f) {
  f.chew = 0;
  f.prey = 0;
  f.stun = Math.max(f.stun, DOWN);
  f.x -= Math.cos(f.out) * (BESIDE + f.r * 0.75);
  f.z -= Math.sin(f.out) * (BESIDE + f.r * 0.75);
  f.vx = -Math.cos(f.out) * 7;
  f.vz = -Math.sin(f.out) * 7;
  become(f, 'reel');
}
