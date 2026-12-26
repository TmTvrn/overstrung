/** Lead shot in the air: the ball, the dark under it, and the streak it leaves while the shutter is open. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { GLEAM, STREAK } from './sprites.js';
import { LEAD } from '../strings/carried.js';
import { AMMO, ODDMENTS } from '../instruments/index.js';

const WARM = new THREE.Color('#c9cdd6').multiply(new THREE.Color('#ffd9b0')),
  COLD = new THREE.Color('#c9cdd6'),
  GOLD = new THREE.Color(2.6, 1.7, 0.38),
  BRASS = new THREE.Color('#ffc04f'),
  ARC = new THREE.Color('#80eaff'),
  HOT = new THREE.Color(1.5, 0.85, 0.42),
  FIERCE = new THREE.Color(3.2, 1.5, 0.5),
  PALE = new THREE.Color(0.75, 0.78, 0.85),
  LEAVING = 0.36; // seconds a new shot takes to come out of whoever spat it
const SPENT = 0.5, // seconds it lasts once it has done its work
  STEEL = new THREE.Color('#dfe3ea'),
  PEARL = new THREE.Color('#f4ead2'),
  COBALT = new THREE.Color('#1c62e0'), // steel and ivory both go missing on a pale floor; nothing else in any house is this blue
  DEAD = new THREE.Color('#5d5f66'),
  tone = new THREE.Color(),
  turn = new THREE.Quaternion(),
  euler = new THREE.Euler();

// Stamp both pieces out of sheet metal. The bevel picks out the silhouette in the piano light.
function stamp(shape) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelSegments: 1,
    bevelSize: 0.014,
    bevelThickness: 0.02,
    curveSegments: 8,
  })
    .translate(0, 0, -0.045)
    .rotateX(-Math.PI / 2);
}

export function gearShape() {
  const rim = new THREE.Shape();
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16;
    const radius = i % 4 < 2 ? 0.36 : 0.25;
    const x = Math.cos(angle) * radius,
      y = Math.sin(angle) * radius;
    if (i) rim.lineTo(x, y);
    else rim.moveTo(x, y);
  }
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.13, 0, Math.PI * 2);
  rim.holes.push(bore);
  return stamp(rim);
}

export function boltShape() {
  const shape = new THREE.Shape();
  shape.moveTo(0.54, 0.09);
  shape.lineTo(-0.11, 0.23);
  shape.lineTo(-0.04, 0.04);
  shape.lineTo(-0.48, 0.13);
  shape.lineTo(-0.48, -0.14);
  shape.lineTo(0.16, -0.21);
  shape.lineTo(0.1, -0.04);
  return stamp(shape);
}

/** Somebody's shell, half a coconut: each its own shape. Left lying it settles on the floor, and rocks there so that you notice it. */
function oddment(q, own, x, z, fresh, effects, t) {
  const still = q.lies ? 1 : 0,
    facing = q.held
      ? q.face
      : q.lies
        ? q.id * 2.4 + 0.12 * Math.sin(t * 3 + q.id)
        : Math.atan2(q.vz, q.vx) - (own.spins > 4 ? q.age * own.spins : 0),
    k = own.size * (1 - 0.4 * fresh) * (q.held ? 0.8 : 1),
    y = still ? own.lies * (q.ammo === 'bowl' ? own.size * 0.72 : own.size) : HEIGHT;
  turn.setFromEuler(
    euler.set(still * 0.16 * Math.sin(t * 2.2 + q.id), -facing, still * 0.12 * Math.cos(t * 1.7 + q.id)),
  );
  effects.oddments[q.ammo].put(x, y, z, k, k, k, turn, own.colour, own.metal, own.rough);
  effects.shade(x, z, 0.62 * k);
  if (still) effects.air.put(GLEAM, x, y + 0.5, z, 0, 0, 0, GOLD, 0.045 + 0.03 * Math.sin(t * 4), 1, 1);
}
/** Clapped under half a coconut, and going nowhere. */
function capped(W, f, effects) {
  const own = ODDMENTS.bowl,
    left = f.capped - W.t,
    down = Math.min(1, (3 - Math.min(3, left)) * 6),
    k = f.r * 2.25 * (left < 0.2 ? 1 + (0.2 - left) * 1.5 : 1),
    jolt = Math.max(0, Math.sin(W.t * 13 + f.id)) ** 3;
  turn.setFromEuler(euler.set(Math.PI + 0.12 * jolt, W.t * 0.4, 0.14 * Math.sin(W.t * 9)));
  effects.oddments.bowl.put(
    f.x,
    k * 0.32 + 0.16 * jolt + (1 - down) * 2,
    f.z,
    k,
    k * 1.15,
    k,
    turn,
    own.colour,
    0,
    0.85,
  );
}
/** Frozen where they stand, and looking out over the top of it. */
function iced(W, f, effects) {
  const own = ODDMENTS.rime,
    left = f.iced - W.t,
    grown = Math.min(1, (W.t - f.icedAt) * 9 + 0.15),
    going = left < 0.5 ? Math.sin(W.t * 70) * 0.05 * (1 - left * 2) : 0,
    k = f.r * 1.02 * (0.7 + 0.3 * grown);
  turn.setFromEuler(euler.set(0, f.id * 1.3 + going, 0));
  effects.oddments.rime.put(f.x, 0, f.z, k, f.r * grown * 1.15, k, turn, own.colour, own.metal, own.rough);
}

function special(q, x, z, fresh, effects) {
  const wheel = q.ammo === 'gear';
  const facing = q.held ? q.face : Math.atan2(q.vz, q.vx);
  const angle = wheel ? q.age * (q.held ? 2 : 11) + q.id : facing;
  const k = (q.held ? 0.81 : 1) * (1 - 0.26 * fresh);
  turn.setFromEuler(euler.set(0.19, -angle, 0));
  const family = wheel ? effects.gears : effects.bolts;
  family.put(x, HEIGHT, z, k, k, k, turn, wheel ? BRASS : ARC, 0.48, 0.27);
  effects.shade(x, z, 0.41 * k);
}

export function poseProjectiles(W, effects) {
  if (W.shield && W.mode === 'play') {
    for (let i = 0; i < 3; i++) {
      turn.setFromEuler(euler.set(0, W.t * 0.85 + (i * Math.PI * 2) / 3, 0));
      effects.guard.put(W.player.x, 0.32, W.player.z, 1, 1, 1, turn, BRASS, 0.68, 0.2);
    }
  }
  for (let i = 0; i < W.enemies.length; i++) if (W.enemies[i].capped > W.t) capped(W, W.enemies[i], effects);
  for (let i = 0; i < W.enemies.length; i++) if (W.enemies[i].iced > W.t) iced(W, W.enemies[i], effects);
  for (const q of W.shots) {
    // The marble itself is one of the cast, so nothing of a heavy one is drawn here but its streak.
    const speed = Math.sqrt(q.vx * q.vx + q.vz * q.vz),
      new_ = !q.mine && !q.held && q.age < LEAVING ? 1 - q.age / LEAVING : 0,
      // A fan that leaves all at once hangs there like beads on a thread. Every other one comes out a little behind its neighbours, and all of them small.
      lag = q.ammo ? 0 : Math.min(q.age * 0.9, new_ * (q.id % 2 ? 0.16 : 0.03)),
      x = q.x - q.vx * lag,
      z = q.z - q.vz * lag;
    if (AMMO[q.ammo]) AMMO[q.ammo](q, x, z, new_, effects, W);
    else if (ODDMENTS[q.ammo]) oddment(q, ODDMENTS[q.ammo], x, z, new_, effects, W.t);
    else if (q.ammo) special(q, x, z, new_, effects);
    else if (q.pin && !(q.spent > 0)) pin(q, x, z, new_, effects);
    else if (!q.heavy) {
      const own = q.id * 1.7,
        // Harmless now: it goes dull at once and small as it skitters off, so nobody dodges it.
        over = Math.min(1, (q.spent || 0) / SPENT),
        r = q.r * LEAD * (0.3 + 0.7 * smooth((1 - new_) * 1.2)) * (1 - over * over);
      tone.copy(q.mine || q.held ? WARM : COLD).lerp(DEAD, smooth(over * 3));
      turn.setFromEuler(euler.set(q.vz * q.age * 3 + own, own, -q.vx * q.age * 3));
      effects.lead.put(x, Math.max(r, HEIGHT - 16 * (q.spent || 0) ** 2), z, r, r, r, turn, tone, 0.85, 0.33);
      effects.shade(x, z, 0.3 * (1 - over));
    }
    if (q.held) {
      sliding(q, effects);
      if (W.overdrive)
        effects.air.put(GLEAM, x, HEIGHT + 0.08, z, 0, 0, 0, GOLD, 0.105, 0.6, 0.8 + 0.2 * Math.sin(W.t * 6));
    }
    if (q.lies || q.held || q.riding || q.spent > 0 || speed < 4 || (q.heavy && !living(W, q))) continue;
    const len = Math.min(speed * (q.mine ? 0.075 : 0.06), q.age * speed + 0.05) / speed,
      color = q.charged ? GOLD : q.fierce ? FIERCE : q.mine ? HOT : q.ammo === 'bolt' ? ARC : PALE,
      wide = q.r * (q.charged ? 1.4 : q.heavy ? 0.7 : q.pin ? 0.3 : 0.95);
    effects.air.put(
      STREAK,
      x,
      q.heavy ? 1 : HEIGHT,
      z,
      q.vx * len,
      0,
      q.vz * len,
      color,
      q.heavy ? 0.22 : q.mine ? 1 : 0.42 * (1 + 1.4 * new_),
      wide,
      0,
    );
  }
}
/** Out of the pincushion: a sliver of steel with a glass head behind it, copper-lit once it is yours. */
function pin(q, x, z, new_, effects) {
  const s = Math.sqrt(q.vx * q.vx + q.vz * q.vz),
    // held, it points where carried.js has turned it
    c = q.held ? Math.cos(q.face) : s < 0.1 ? 1 : q.vx / s,
    n = q.held ? Math.sin(q.face) : s < 0.1 ? 0 : q.vz / s,
    k = 0.55 + 0.45 * smooth(1 - new_),
    mine = q.mine || q.held;
  turn.setFromEuler(euler.set(0, -Math.atan2(n, c), 0));
  effects.lead.put(x + c * 0.1 * k, HEIGHT, z + n * 0.1 * k, 0.52 * k, 0.05, 0.05, turn, mine ? WARM : STEEL, 1, 0.2);
  effects.lead.put(
    x - c * 0.38 * k,
    HEIGHT,
    z - n * 0.38 * k,
    0.2 * k,
    0.2 * k,
    0.2 * k,
    turn,
    mine ? PEARL : COBALT,
    0,
    mine ? 0.15 : 0.5,
  );
  // One dark under the head and one under the point: together they say which way it is going.
  effects.shade(x - c * 0.3, z - n * 0.3, 0.34);
  effects.shade(x + c * 0.35, z + n * 0.35, 0.24);
}
/** Caught and on its way down the wire: a short tail. */
function sliding(q, effects) {
  const speed = Math.sqrt(q.slideX * q.slideX + q.slideZ * q.slideZ);
  if (!(speed > 8)) return;
  const len = Math.min(speed * 0.045, 1.2) / speed;
  effects.air.put(STREAK, q.x, q.heavy ? 1 : HEIGHT, q.z, q.slideX * len, 0, q.slideZ * len, HOT, 0.6, q.r * 0.8, 0);
}
/** A thrown marble that broke this instant has no streak left to leave. */
function living(W, q) {
  for (const f of W.enemies) if (f.id === q.enemy) return true;
  return false;
}
