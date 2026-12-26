/** What the floors leave lying about that can be thrown: a castor, and an acorn. The shape of this is in ./index.js, and what the floors do is in ../places. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { GLEAM } from '../effects/sprites.js';
import { ACORN, acornShape } from '../places/drum.js';
import { castorShape } from '../places/soundboard.js';

const WHITE = new THREE.Color(1, 1, 1);
const GOLD = new THREE.Color(2.6, 1.7, 0.38);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

/** Rolled there: how far round it is, is where it is. */
function rolled(name, size, low, metal, rough) {
  return (q, x, z, fresh, effects, W) => {
    const k = size * (q.held ? 0.78 : 1);
    if (q.held) turn.setFromEuler(euler.set(0, -q.face, 0));
    else turn.setFromEuler(euler.set(z / size, 0, -x / size));
    const y = q.lies ? low : q.held ? HEIGHT : Math.max(low, HEIGHT);
    effects.oddments[name].put(x, y, z, k, k, k, turn, WHITE, metal, rough);
    effects.shade(x, z, k * 1.05);
    // Worth picking up, once it has slowed down.
    if (q.lies && q.vx * q.vx + q.vz * q.vz < 12)
      effects.air.put(GLEAM, x, y + 0.5, z, 0, 0, 0, GOLD, 0.05 + 0.035 * Math.sin(W.t * 4), 1.2, 1);
  };
}

export const places = {
  oddments: { castor: { shape: castorShape }, acorn: { shape: () => acornShape().rotateZ(1.75).rotateY(0.5) } },
  ammo: {
    castor: rolled('castor', 0.62, 0.62, 0.85, 0.24),
    acorn: rolled('acorn', ACORN, 0.52, 0, 0.42),
  },
};
