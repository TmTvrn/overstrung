// The Marble: rolls, ricochets, charges. A cannonball, if you are holding when it arrives.
// It is always the same entry in W.enemies. While a string has it, it is a ghost riding a heavy shot (f.shot = shot id, shot.enemy = enemy id),
// so a view draws the enemy from first to last, and never a shot with `heavy`.
import { killEnemy, hurtPlayer } from '../../combat.js';
import { keepIn } from '../../../shared/arena.js';
import { ENEMIES } from '../registry.js';
import { nearestOnRing } from '../../../shared/polygon.js';
import { clamp, hyp, lerp } from '../../../shared/math.js';
import { nearestOnSegment, sideOf } from '../../geometry.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { stringEnd, stringSegments, nearestOnString, stringOf, isTaut } from '../../strings/wire.js';
import { TELL, become, mayStrike, outOf } from '../behaviour.js';

const CALM = 0.8; // seconds after landing, or being let go of, before it can hurt you
const ROLL = { cruise: 6, charge: 13, rest: [2, 3.2] };
const WIRE = 0.6; // it meets the wire this far from its middle
// Glass is heavy and it grips: whatever it glances off sets it turning, and the turning bends its path until it wears off.
const GLASS = { rim: 0.96, wire: 0.92, grip: 0.8, swerve: 0.05, slow: 1.1 };

export const marble = {
  r: 0.95,
  hp: 4,
  weight: 2.5,
  rolls: true,
  init(W, f) {
    f.spin = 0; // radians rolled
    f.twist = 0; // radians a second about the upright
    f.held = 0;
    f.shot = 0;
    f.calm = CALM; // seconds of that left. It comes in calm, so it can't hurt you by landing on you
    f.mode = 'roll';
    f.wait = W.rand(1, 1.8);
    const a = W.rand(0.4, 2.7);
    f.vx = Math.cos(a) * ROLL.cruise;
    f.vz = Math.sin(a) * ROLL.cruise;
  },
  hit: (W, f, dmg, dir, by) => (W.territory || f.ghost ? 0 : by === 'chord' ? dmg * 2 : dmg),
  step(W, f) {
    const p = W.player;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    f.calm = Math.max(0, f.calm - DT);
    // On the dividing floor the challenge is to read a glide and cut ahead of it.
    // No windup or homing. Always recover a steady pace, even after a collision.
    if (W.territory) {
      const dir = hyp(f.vx, f.vz) > 0.01 ? Math.atan2(f.vz, f.vx) : f.face;
      const speed = 5.4 * W.rules.shot;
      f.vx = Math.cos(dir) * speed;
      f.vz = Math.sin(dir) * speed;
      f.spin += (speed * DT) / f.r;
      f.face = dir;
      return;
    }
    if (f.mode === 'wind') return windUp(W, f, at);
    const v = hyp(f.vx, f.vz);
    if (v < 0.1) {
      f.vx = Math.cos(at);
      f.vz = Math.sin(at);
    } else {
      const n = lerp(v, ROLL.cruise, Math.min(1, (v > ROLL.cruise ? 0.35 : 2) * DT)) / v;
      f.vx *= n;
      f.vz *= n;
    }
    swerve(f);
    f.spin += (v * DT) / f.r;
    f.face = Math.atan2(f.vz, f.vx);
    f.wait -= DT;
    if (f.wait <= 0 && mayStrike(W, 0.9)) become(f, 'wind');
  },
  after(W, f, rim) {
    if (rim) offRim(W, f, rim);
    offWire(W, f);
    if (W.territory) keepIn(f);
  },
};

function swerve(f) {
  f.twist *= Math.exp(-GLASS.slow * DT);
  const a = f.twist * GLASS.swerve * DT;
  const c = Math.cos(a);
  const n = Math.sin(a);
  const { vx, vz } = f;
  f.vx = vx * c - vz * n;
  f.vz = vx * n + vz * c;
}
/** Off something with its face toward (nx,nz): back it comes, less a little, with some of its slide turned into spin and some spin into slide. */
export function bounceMarble(f, nx, nz, bounce) {
  const into = f.vx * nx + f.vz * nz;
  if (into >= 0) return;
  const slip = f.vz * nx - f.vx * nz - f.twist * f.r;
  const grip = (2 / 7) * slip * GLASS.grip; // a solid ball
  f.vx += -(1 + bounce) * into * nx + grip * nz;
  f.vz += -(1 + bounce) * into * nz - grip * nx;
  f.twist += (2.5 * grip) / f.r;
}

/** Stops dead and spins on the spot, facing you. */
function windUp(W, f, at) {
  const wind = TELL * W.rules.tell;
  f.vx *= 0.86;
  f.vz *= 0.86;
  f.twist = 0; // a charge runs true
  f.spin += DT * lerp(4, 30, f.modeT / wind);
  if (f.modeT < wind - 0.15) f.face = at;
  if (f.modeT < wind) return;
  become(f, 'roll');
  f.vx = Math.cos(f.face) * ROLL.charge;
  f.vz = Math.sin(f.face) * ROLL.charge;
  f.wait = W.rand(ROLL.rest[0], ROLL.rest[1]) * W.rules.rest;
}

export function offRim(W, f, rim) {
  if (f.vx * rim.nx + f.vz * rim.nz >= 0) return;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
  bounceMarble(f, rim.nx, rim.nz, GLASS.rim);
}

// A settled fence can sink into the boards. Its edge is still the edge of
// the marble's pocket. Restore it after glass and player collisions
// too, as either can push a marble across an otherwise solid boundary.
export function confineMarble(W, f, poly) {
  for (let pass = 0; pass < 4; pass++) {
    const { d, x, z, nx, nz } = nearestOnRing(f.x, f.z, poly, EDGE);
    if (d >= WIRE - 1e-6) return;
    f.x = x + nx * WIRE;
    f.z = z + nz * WIRE;
    if (f.vx * nx + f.vz * nz < 0) {
      W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
      bounceMarble(f, nx, nz, GLASS.wire);
    }
    keepIn(f);
  }
}
const EDGE = { d: 0.5, x: 0.5, z: 0.5, nx: 0.5, nz: 0.5, i: 0 };

/** A string you hold catches it. One left standing turns it, and pays for it. True if one turned it. */
export function offWire(W, f) {
  let turned = false;
  const ox = f.x - f.vx * DT;
  const oz = f.z - f.vz * DT;
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const over = crossed(f, s, ox, oz);
    const n = nearestOnString(f.x, f.z, s);
    if (n.d >= WIRE && !over) continue;
    if (s.mode === 'hold' && !W.territory) {
      catchMarble(W, f, s);
      return false;
    }
    const out = outOf(f, n, s, over ? -1 : 1);
    f.x = n.x + out.x * WIRE;
    f.z = n.z + out.z * WIRE;
    if (f.vx * out.x + f.vz * out.z >= 0) continue;
    const v = hyp(f.vx, f.vz);
    bounceMarble(f, out.x, out.z, GLASS.wire);
    s.amp = Math.max(s.amp, clamp(v / 12, 0.4, 1));
    s.at = n.t;
    if (!s.old && !W.territory) s.wear += v > 9 ? 0.5 : 0.3;
    W.events.push({ type: 'bump', x: f.x, z: f.z, speed: v, heavy: true });
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: s.amp });
    turned = true;
  }
  return turned;
}
function crossed(f, s, ox, oz) {
  for (let i = 0; i < stringSegments(s); i++) {
    const a = stringEnd(s, i);
    const b = stringEnd(s, i + 1);
    const n = nearestOnSegment(f.x, f.z, a, b);
    if (n.t > 0 && n.t < 1 && n.side !== sideOf(ox, oz, a, b)) return true;
  }
  return false;
}

/** A string has it. `anyway`: whoever has a way of its own of being caught has decided on this one. */
export function catchMarble(W, f, s, anyway) {
  if (W.territory) return;
  const own = ENEMIES[f.kind].caught;
  if (own && !anyway) return own(W, f, s);
  const p = W.player;
  const q = shoot(W, f.x, f.z, 0, 0, { r: f.r, heavy: true, held: s.id, enemy: f.id });
  q.called = f.kind; // it may not be a marble
  s.loads++;
  s.amp = 0.6;
  p.vx += f.vx * 0.35;
  p.vz += f.vz * 0.35;
  W.hitstop = Math.max(W.hitstop, 0.05);
  f.ghost = true;
  f.shot = q.id;
  f.held = s.id;
  become(f, 'held');
  W.events.push({ type: 'catch', string: s.id, x: f.x, z: f.z, count: s.loads, heavy: true });
}
/** Riding a string, or thrown by one. */
export function carryMarble(W, f) {
  for (const q of W.shots) {
    if (q.id !== f.shot) continue;
    if (!q.held && f.mode === 'held') become(f, 'thrown');
    const dx = q.x - f.x;
    const dz = q.z - f.z;
    f.x = q.x;
    f.z = q.z;
    f.vx = dx / DT;
    f.vz = dz / DT;
    f.held = q.held;
    f.spin += hyp(dx, dz) / f.r;
    if (f.mode === 'thrown') f.face = Math.atan2(q.vz, q.vx);
    return;
  }
  settle(W, f);
}
/** Spent, or the string went out from under it: it is a marble on the floor again. */
function settle(W, f) {
  const thrown = f.mode === 'thrown';
  const a = Math.atan2(-f.z, -f.x);
  f.ghost = false;
  f.shot = 0;
  f.held = 0;
  f.calm = CALM;
  f.twist = 0;
  f.wait = W.rand(1.6, 2.4);
  f.vx = Math.cos(a) * 4;
  f.vz = Math.sin(a) * 4;
  keepIn(f);
  const own = ENEMIES[f.kind].settled; // not everything a string can throw is glass
  if (own) return own(W, f, thrown);
  become(f, 'roll');
  if (!thrown || W.territory) return;
  f.hp -= 2;
  f.hurt = 1;
  if (f.hp <= 0) killEnemy(W, f, a, 'throw');
}

/** Can it hurt you by touching you, as it is now? If so, it does, and springs back. While you have mercy it springs back all the same,
    and leaves you alone long enough to get clear. */
export function runDownPlayer(W, f, nx, nz) {
  if (f.mode !== 'roll' || f.calm > 0 || hyp(f.vx, f.vz) <= 3) return false;
  const did = hurtPlayer(W, f.x, f.z);
  if (did) {
    f.vx *= -0.5;
    f.vz *= -0.5;
  } else {
    bounceMarble(f, -nx, -nz, 0.5);
    f.calm = 0.5;
  }
  return did;
}
/** Barely drawn, the wire lies against you: a marble from in front has met it before it meets you. */
export function marbleMeetsString(W, f, dx, dz) {
  const p = W.player;
  const s = p.mode === 'hold' ? stringOf(W, p.string) : null;
  if (!isTaut(s) || dx * s.dir[0] + dz * s.dir[1] >= 0) return false;
  catchMarble(W, f, s);
  return true;
}
