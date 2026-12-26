// Up off the floor and over the wire to somewhere else.
import { keepIn } from '../../shared/arena.js';
import { become } from './behaviour.js';

/** Off, to come down at (x, z) and nowhere else. Nothing touches it until then. */
export function takeOff(f, x, z) {
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = x;
  f.toZ = z;
  f.vx = f.vz = 0;
  f.ghost = true;
}
/** To (x, z), or as near it as there is room for something of `r`. */
export function leapFor(f, x, z, r) {
  const spot = { x, z, r };
  keepIn(spot);
  takeOff(f, spot.x, spot.z);
}
/** One tick of it. True once it is down. */
export function flying(f, seconds) {
  f.leap = Math.min(1, f.modeT / seconds);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return false;
  f.leap = 0;
  f.ghost = false;
  return true;
}

/** Up out of a trap: what the big ones do when one has cost them something but not finished them. Says `vault`, which counts as a trap well
    made, unless it has something else to say. */
export function leapTo(W, f, x, z, says = 'vault') {
  leapFor(f, x, z, f.r + 0.4);
  f.stun = 0;
  f.leap = 0;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  become(f, 'vault');
  W.events.push({ type: says, enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
/** ...and down with a bump. */
export function leaping(W, f, seconds, speed = 14) {
  if (!flying(f, seconds)) return false;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed, heavy: true });
  return true;
}
