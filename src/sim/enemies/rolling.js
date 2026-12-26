// Whatever comes at you rolling, sliding or spinning: a marble, a top, a crab in its shell. It glances off walls and wires, hurts to be in the way
// of, and a wire in your hands catches it.
// Caught, it is still the same entry in W.enemies: a ghost riding a heavy shot (f.shot = shot id, shot.enemy = enemy id), so a view draws the
// enemy from first to last, and never a shot with `heavy`.
import { killEnemy, hurtPlayer, lands } from '../combat.js';
import { keepIn } from '../../shared/arena.js';
import { clamp, hyp } from '../../shared/math.js';
import { nearestOnSegment, sideOf } from '../geometry.js';
import { shoot } from '../shoot.js';
import { DT } from '../tuning.js';
import { stringEnd, stringSegments, nearestOnString, stringOf, isTaut } from '../strings/wire.js';
import { ENEMIES } from './registry.js';
import { become, outOf } from './behaviour.js';

export const CALM = 0.8; // seconds after landing, or being let go of, before it can hurt you
export const WIRE = 0.6; // it meets the wire this far from its middle
export const KEEPS = { rim: 0.96, wire: 0.92 }; // of its speed, off either
const GRIP = 0.8; // it is heavy and it grips: whatever it glances off sets it turning

/** Off something with its face toward (nx,nz): back it comes, less a little, with some of its slide turned into spin and some spin into slide. */
export function bounce(f, nx, nz, lively) {
  const into = f.vx * nx + f.vz * nz;
  if (into >= 0) return;
  const slip = f.vz * nx - f.vx * nz - f.twist * f.r;
  const grip = (2 / 7) * slip * GRIP; // a solid ball
  f.vx += -(1 + lively) * into * nx + grip * nz;
  f.vz += -(1 + lively) * into * nz - grip * nx;
  f.twist += (2.5 * grip) / f.r;
}

export function offRim(W, f, rim) {
  if (f.vx * rim.nx + f.vz * rim.nz >= 0) return;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
  bounce(f, rim.nx, rim.nz, KEEPS.rim);
}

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
      catchIt(W, f, s);
      return false;
    }
    const out = outOf(f, n, s, over ? -1 : 1);
    f.x = n.x + out.x * WIRE;
    f.z = n.z + out.z * WIRE;
    if (f.vx * out.x + f.vz * out.z >= 0) continue;
    const v = hyp(f.vx, f.vz);
    bounce(f, out.x, out.z, KEEPS.wire);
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
export function catchIt(W, f, s, anyway) {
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
  lands(W, 0.05);
  f.ghost = true;
  f.shot = q.id;
  f.held = s.id;
  become(f, 'held');
  W.events.push({ type: 'catch', string: s.id, x: f.x, z: f.z, count: s.loads, heavy: true });
}
/** Riding a string, or thrown by one. */
export function ride(W, f) {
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
    bounce(f, -nx, -nz, 0.5);
    f.calm = 0.5;
  }
  return did;
}
/** Barely drawn, the wire lies against you: a marble from in front has met it before it meets you. */
export function meetsYourWire(W, f, dx, dz) {
  const p = W.player;
  const s = p.mode === 'hold' ? stringOf(W, p.string) : null;
  if (!isTaut(s) || dx * s.dir[0] + dz * s.dir[1] >= 0) return false;
  catchIt(W, f, s);
  return true;
}

const SHOVE = 0.4; // it bounces off you as well

/** After it has moved. `rim`: the wall it touched. How hard it met that wall, or 0. */
export function bounceAbout(W, f, rim, lively = 0.92) {
  let into = 0;
  if (rim) {
    into = Math.max(0, -(f.vx * rim.nx + f.vz * rim.nz));
    if (into > 0) {
      W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
      bounce(f, rim.nx, rim.nz, lively);
    }
  }
  offWire(W, f);
  return into;
}

/** Has it run into you? A wire in your hands has it first, if it came from in front. */
export function bowlsOver(W, f) {
  const p = W.player;
  if (f.ghost || p.mode === 'dash') return false;
  const dx = p.x - f.x,
    dz = p.z - f.z,
    d = hyp(dx, dz) || 1;
  if (d >= f.r + p.r * 0.7 + 0.1 || meetsYourWire(W, f, dx, dz)) return false;
  const did = hurtPlayer(W, f.x, f.z);
  if (did) bounce(f, -dx / d, -dz / d, SHOVE);
  return did;
}
