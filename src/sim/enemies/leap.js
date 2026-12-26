// Up out of a trap and over the wire to somewhere else. What the big ones do when a trap has cost them something but not finished them.
import { keepIn } from '../../shared/arena.js';
import { become } from './behaviour.js';

/** Over the wire to (x, z), or as near it as there is room. Says `vault`, which counts as a trap well made,
    unless it has something else to say. */
export function leapTo(W, f, x, z, says = 'vault') {
  const spot = { x, z, r: f.r + 0.4 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = f.stun = f.leap = 0;
  f.ghost = true;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  become(f, 'vault');
  W.events.push({ type: says, enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
/** One tick of it. True once it is down. */
export function leaping(W, f, seconds) {
  f.leap = Math.min(1, f.modeT / seconds);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return false;
  f.leap = 0;
  f.ghost = false;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
  return true;
}
