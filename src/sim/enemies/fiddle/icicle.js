// The Icicle: came in with the draught from under the eaves. It stands on its point and shivers, and it drips, and the floor under it goes to
// ice. When it can't bear it any longer it goes back up into the cold, looks for you, and comes down. A wire where it lands snaps it off, and so
// does anything you throw. Then it is the coldest thing there is to put in a sling: whoever it hits is frozen where they stand.
import { hurtPlayer, killEnemy, lands } from '../../combat.js';
import { depthInside, keepIn } from '../../../shared/arena.js';
import { clamp, hyp, lerp } from '../../../shared/math.js';
import { AMMO } from '../../ammo.js';
import { lie } from '../../shots.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { ENEMIES } from '../registry.js';
import { TELL, become, face, mayStrike } from '../behaviour.js';
import { isTaut, nearestOnString } from '../../strings/wire.js';

const STAND = [3.4, 4.6]; // seconds before it has had enough
const SHAKE = 0.95; // its warning, against the usual one
const UP = 0.32; // seconds back up into the cold
const HANG = { for: 0.95, speed: 9.5, lock: 0.36 }; // looking for you: seconds, units a second, and how long before it lets go that it stops
const DOWN = 0.17;
const UNDER = 1.35; // this near where it lands, it was you it landed on
const SLICK = { r: 1.9, for: 9, dry: 1.6, grip: 0.12 }; // units, seconds, seconds of drying up, and what your feet are still worth there
const SLIP = { fast: 1.2, stun: 1, throw: 13, again: 3 }; // faster than this on ice, anybody goes over
const KEEPS = 10; // seconds a broken one lies there before it is a puddle
const FROZEN = 2.8; // seconds

export const icicle = {
  r: 0.62,
  hp: 1,
  weight: 3,
  cold: true,
  flies: f => f.mode === 'rise' || f.mode === 'hang' || f.mode === 'drop',
  init(W, f) {
    f.high = 0; // 0..1, how far up it is
    f.melt = 0; // 0..1
    f.wind = 0; // 0..1, about to go
    f.toX = f.x;
    f.toZ = f.z;
    f.puddle = 0;
    f.wait = W.rand(STAND[0], STAND[1]) * W.rules.rest;
    become(f, 'stand');
  },
  hit: (W, f) => (f.ghost ? 0 : f.hp),
  step(W, f) {
    const p = W.player;
    f.vx = f.vz = 0;
    if (f.mode === 'stand' || f.mode === 'reel') {
      f.mode = 'stand';
      f.wind = 0;
      f.melt = Math.min(1, f.melt + DT / 6);
      face(f, Math.atan2(p.z - f.z, p.x - f.x), 5);
      if (!f.puddle && f.modeT > 1.1) f.puddle = spill(W, f.x, f.z, SLICK.r * 0.8).id;
      f.wait -= DT;
      if (f.wait <= 0 && mayStrike(W, 0.55)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * SHAKE * W.rules.tell;
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      f.ghost = true;
      f.wind = 0;
      become(f, 'rise');
      W.events.push({ type: 'icicleup', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'rise') {
      f.high = Math.min(1, f.modeT / UP);
      if (f.high < 1) return;
      f.melt = f.puddle = 0; // it is cold up there
      become(f, 'hang');
    } else if (f.mode === 'hang') {
      const long = HANG.for * W.rules.tell,
        left = long - f.modeT,
        dx = p.x + p.vx * 0.12 - f.x,
        dz = p.z + p.vz * 0.12 - f.z,
        d = hyp(dx, dz) || 1;
      f.wind = clamp(1 - left / long);
      if (left > HANG.lock && d > 0.05) {
        // Only its shadow is down here, so nothing is in its way.
        const far = Math.min(d, HANG.speed * DT);
        f.x += (dx / d) * far;
        f.z += (dz / d) * far;
      }
      f.toX = f.x;
      f.toZ = f.z;
      if (left <= 0) become(f, 'drop');
    } else {
      f.high = clamp(1 - f.modeT / DOWN);
      if (f.high > 0) return;
      strike(W, f);
    }
  },
  /** Broken off, it is still ice. Rung to bits in a trap it isn't. */
  fall(W, f, by) {
    if (by === 'chord' || by === 'end') return;
    leave(W, f.x, f.z, 0, 0);
  },
};

/** Point first. */
function strike(W, f) {
  const p = W.player;
  f.ghost = false;
  f.wind = 0;
  if (depthInside(f.x, f.z) < f.r) keepIn(f);
  W.events.push({ type: 'icicledrop', enemy: f.id, x: f.x, z: f.z });
  for (const s of W.strings) {
    if (!isTaut(s) || nearestOnString(f.x, f.z, s).d > 0.62) continue;
    s.amp = 1;
    if (s.mode === 'set' && !s.old) s.wear += 0.34;
    lands(W, 0.06);
    W.events.push({ type: 'iciclesnap', x: f.x, z: f.z, string: s.id });
    return void killEnemy(W, f, Math.PI / 2, 'whip');
  }
  if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < UNDER) hurtPlayer(W, f.x, f.z);
  // Whoever of its own friends was under it.
  for (const o of W.enemies)
    if (o !== f && !o.ghost && !o.dead && hyp(o.x - f.x, o.z - f.z) < o.r + 0.4) freeze(W, o, FROZEN * 0.6);
  f.wait = W.rand(STAND[0], STAND[1]) * W.rules.rest;
  become(f, 'stand');
}

// ── ice, whoever brought it ─────────────────────────────────
export const leave = (W, x, z, vx, vz) =>
  shoot(W, x, z, 0, 0, { ammo: 'ice', lies: true, mine: true, stay: true, r: 0.42, vx, vz });
/** A patch of it on the floor. It is kept with what is thrown, and lies there. */
export function spill(W, x, z, r, long = SLICK.for) {
  for (const q of W.shots)
    if (q.ammo === 'slick' && !q.dead && hyp(q.x - x, q.z - z) < 0.8) {
      // Two in one place are one.
      q.full = Math.max(q.full, r);
      q.until = q.age + long;
      return q;
    }
  return shoot(W, x, z, 0, 0, { ammo: 'slick', lies: true, mine: true, r: 0.1, full: r, until: long, on: false });
}
/** Feet that do not do as they are told. `was`: where you were going a tick ago, {vx, vz, on}. */
export function glide(p, was, grip = SLICK.grip) {
  if (p.mode === 'dash' || p.mode === 'fire') return void (was.on = false);
  if (was.on) {
    p.vx = lerp(was.vx, p.vx, grip);
    p.vz = lerp(was.vz, p.vz, grip);
  }
  was.on = true;
  was.vx = p.vx;
  was.vz = p.vz;
}
/** Solid, where it stands. The big ones have an answer of their own. */
export function freeze(W, f, long = FROZEN) {
  const kind = ENEMIES[f.kind];
  if (f.dead || f.ghost || kind.fixed || kind.cold) return;
  if (kind.steady && !kind.chill) return;
  f.iced = W.t + long;
  f.icedAt = W.t;
  f.vx = f.vz = 0;
  if (kind.chill) kind.chill(W, f, long);
  else f.stun = Math.max(f.stun, long);
  lands(W, 0.05);
  W.events.push({ type: 'icicleice', enemy: f.id, x: f.x, z: f.z });
}

AMMO.ice = {
  hit(W, q, f) {
    freeze(W, f, q.charged ? FROZEN * 1.5 : FROZEN);
    W.events.push({ type: 'icicleburst', x: q.x, z: q.z });
  },
  lie(W, q) {
    lie(W, q);
    q.melt = clamp(q.age / KEEPS);
    if (q.held || q.dead || q.age < KEEPS) return;
    q.dead = true;
    spill(W, q.x, q.z, SLICK.r * 0.7);
  },
};
AMMO.slick = {
  lie(W, q) {
    const p = W.player,
      left = q.until - q.age;
    q.r = q.full * clamp(q.age / 0.9) * clamp(left / SLICK.dry);
    if (left <= 0) return void (q.dead = true);
    if (hyp(p.x - q.x, p.z - q.z) < q.r) glide(p, q);
    else q.on = false;
    for (const f of W.enemies) {
      const kind = ENEMIES[f.kind];
      if (f.ghost || f.dead || f.stun > 0 || f.slid > W.t || kind.cold || kind.steady || kind.fixed || kind.rolls)
        continue;
      if (kind.flies?.(f) || hyp(f.x - q.x, f.z - q.z) > q.r) continue;
      const v = hyp(f.vx, f.vz);
      if (v < SLIP.fast) continue;
      f.slid = W.t + SLIP.again;
      f.stun = Math.max(f.stun, SLIP.stun);
      f.vx *= SLIP.throw / v;
      f.vz *= SLIP.throw / v;
      W.events.push({ type: 'icicleslip', enemy: f.id, x: f.x, z: f.z, dir: Math.atan2(f.vz, f.vx) });
    }
  },
};
