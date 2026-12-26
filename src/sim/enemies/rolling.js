// For whatever comes at you rolling, sliding or spinning: it meets walls and wires as the marble does, and hurts to be in the way of.
import { hurtPlayer } from '../combat.js';
import { hyp } from '../../shared/math.js';
import { bounceMarble, marbleMeetsString, offWire } from './piano/marble.js';

const SHOVE = 0.4; // it bounces off you as well

/** After it has moved. `rim`: the wall it touched. How hard it met that wall, or 0. */
export function bounceAbout(W, f, rim, lively = 0.92) {
  let into = 0;
  if (rim) {
    into = Math.max(0, -(f.vx * rim.nx + f.vz * rim.nz));
    if (into > 0) {
      W.events.push({ type: 'bump', x: f.x, z: f.z, speed: hyp(f.vx, f.vz), heavy: true });
      bounceMarble(f, rim.nx, rim.nz, lively);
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
  if (d >= f.r + p.r * 0.7 + 0.1 || marbleMeetsString(W, f, dx, dz)) return false;
  const did = hurtPlayer(W, f.x, f.z);
  if (did) bounceMarble(f, -dx / d, -dz / d, SHOVE);
  return did;
}
