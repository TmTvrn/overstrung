/** What a string has besides wire: a hook at each end, and the copper that springs loose where it is worn. */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { lerp } from '../../shared/math.js';
import { col } from '../colours.js';
import { Chunks, chunkMaterial } from '../effects/chunks.js';
import { ROW } from './wire-geometry.js';

const STEEL = col('#9aa0a8'),
  COPPER = col('#e08a4c'),
  RIGHT = new THREE.Vector3(1, 0, 0);
const turnA = new THREE.Quaternion(),
  turnB = new THREE.Quaternion(),
  euler = new THREE.Euler();

export class Fittings {
  constructor(scene) {
    const look = chunkMaterial({ value: 0 });
    this.hooks = new Chunks(
      scene,
      new THREE.TorusGeometry(0.15, 0.042, 6, 14, Math.PI * 1.25).rotateX(Math.PI / 2).translate(0.13, 0, 0.06),
      look,
      { each: 32 },
    );
    this.frays = new Chunks(
      scene,
      new THREE.TorusGeometry(0.2, 0.02, 4, 12, Math.PI * 1.3).translate(0.2, 0, 0),
      look,
      {
        each: 72,
      },
    );
  }
  begin() {
    this.hooks.begin();
    this.frays.begin();
  }
  flush() {
    this.hooks.flush(0);
    this.frays.flush(0);
  }

  /** A hook at the point written at d[o], pointing along (dx, dz). It climbs on to the iron, and spins as it flies. */
  hook(d, o, dx, dz, climb, tip) {
    turnA.setFromEuler(euler.set(0, Math.atan2(-dz, dx), 0)).multiply(turnB.setFromAxisAngle(RIGHT, tip));
    this.hooks.put(d[o], d[o + 1] + 0.16 * climb, d[o + 2], 1.15, 1.15, 1.15, turnA, STEEL, 1, 0.34);
  }
  /** The copper parts where it was struck, and stands up in curls that shiver when it does. */
  fray(d, o, q, k) {
    const at = q.sore[k],
      x = lerp(d[o + ROW.a], d[o + ROW.b], at),
      z = lerp(d[o + ROW.a + 2], d[o + ROW.b + 2], at),
      shiver = q.off[2] * 3 + q.dimple();
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + k + q.phase,
        big = (0.55 + (i % 3) * 0.27) * (0.7 + 0.5 * q.wear);
      turnA.setFromEuler(euler.set(a * 1.7 + shiver, a, i + shiver));
      this.frays.put(
        x + Math.cos(a) * 0.1,
        HEIGHT + 0.08,
        z + Math.sin(a) * 0.1,
        big,
        big,
        big,
        turnA,
        COPPER,
        0.9,
        0.35,
      );
    }
  }
}
