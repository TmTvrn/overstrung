/** The foot goes down, the brass goes with it, and the whole floor hums: a swell runs out over it each time the sound comes round again. */
import * as THREE from 'three';
import { col } from '../colours.js';

const GOLD = col('#ffb25e');
export const pedals = {
  begin(v) {
    v.ring = 99;
  },
  pose(v, P, kit) {
    v.ring += kit.dt * 15;
    const { amount } = P;
    kit.floor(0, -4.3, amount, v.ring, v.ring < 26 ? 1 - v.ring / 26 : 0);
    if (amount > 0.5)
      kit.effects.wisp(
        'pedal',
        kit.dt,
        9 * amount,
        Math.sin(kit.t * 53) * 11,
        Math.sin(kit.t * 31) * 5.5,
        0.5,
        0.05,
        0.2,
        0.16,
      );
    if (amount > 0.05) kit.effects.gleam(AT.set(0.4, 1.7 - 0.6 * amount, -4.9), 0.12, 2.2 * amount);
  },
  tells({ camera }) {
    camera.rattle(0.1);
  },
  begins(kit) {
    kit.camera.shove(Math.PI / 2, 4);
    kit.camera.rattle(0.3);
    kit.lights.flash(0, 2, -4, 5, 0.7, GOLD);
    kit.effects.smoke(0, -3.8, 8, 3, 0.2, 0.5, 0.12);
  },
  hits(kit, e, W, v) {
    v.ring = 0;
    kit.camera.breath.v += 0.35;
    kit.lights.flash(0, 1.6, -3.6, 2.6, 0.5, GOLD);
  },
};
const AT = new THREE.Vector3();
