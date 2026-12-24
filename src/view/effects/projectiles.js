/** Lead shot in the air: the ball, the dark under it, and the streak it leaves while the shutter is open. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { STREAK } from './sprites.js';
import { LEAD } from '../strings/carried.js';

const WARM = new THREE.Color('#c9cdd6').multiply(new THREE.Color('#ffd9b0')),
  COLD = new THREE.Color('#c9cdd6'),
  HOT = new THREE.Color(1.5, 0.85, 0.42),
  FIERCE = new THREE.Color(3.2, 1.5, 0.5),
  PALE = new THREE.Color(0.75, 0.78, 0.85),
  LEAVING = 0.36; // seconds a new shot takes to come out of whoever spat it
const SPENT = 0.5, // seconds it lasts once it has done its work
  STEEL = new THREE.Color('#dfe3ea'),
  PEARL = new THREE.Color('#f4ead2'),
  DEAD = new THREE.Color('#5d5f66'),
  tone = new THREE.Color(),
  turn = new THREE.Quaternion(),
  euler = new THREE.Euler();

export function poseProjectiles(W, effects) {
  for (const q of W.shots) {
    // The marble itself is one of the cast, so nothing of a heavy one is drawn here but its streak.
    const speed = Math.sqrt(q.vx * q.vx + q.vz * q.vz),
      new_ = !q.mine && !q.held && q.age < LEAVING ? 1 - q.age / LEAVING : 0,
      // A fan that leaves all at once hangs there like beads on a thread. Every other one comes out a little behind its neighbours, and all of them small.
      lag = Math.min(q.age * 0.9, new_ * (q.id % 2 ? 0.16 : 0.03)),
      x = q.x - q.vx * lag,
      z = q.z - q.vz * lag;
    if (q.pin && !(q.spent > 0)) pin(q, x, z, new_, effects);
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
    if (q.held) sliding(q, effects);
    if (q.held || q.riding || q.spent > 0 || speed < 4 || (q.heavy && !living(W, q))) continue;
    const len = Math.min(speed * (q.mine ? 0.075 : 0.06), q.age * speed + 0.05) / speed,
      color = q.fierce ? FIERCE : q.mine ? HOT : PALE,
      wide = q.r * (q.heavy ? 0.7 : q.pin ? 0.3 : 0.95);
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
  effects.lead.put(x - c * 0.38 * k, HEIGHT, z - n * 0.38 * k, 0.17 * k, 0.17 * k, 0.17 * k, turn, PEARL, 0, 0.15);
  effects.shade(x, z, 0.3);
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
