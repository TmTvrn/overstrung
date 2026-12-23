/** The restorer's chalk: a dashed line showing which way it will go, and faint ticks where a wire would run. */
import * as THREE from 'three';
import { damp, lerp, smooth } from '../../shared/math.js';
import { toRim } from '../../shared/arena.js';
import { CHALK } from './sprites.js';

const WHITE = new THREE.Color(1, 1, 1);

export class AimGuide {
  constructor() {
    this.last = { x: 0, z: 0, dx: 1, dz: 0, len: 0 };
    this.clear();
  }
  clear() {
    this.shown = this.idle = this.last.len = 0;
  }
  pose(W, dt, floor) {
    const p = W.player,
      l = this.last;
    let held = null;
    for (const s of W.strings) if (s.id === p.string && s.mode === 'hold') held = s;
    this.shown = damp(this.shown, held ? smooth((held.pull - 0.08) * 5) : 0, held ? 14 : 22, dt);
    if (held) {
      l.dx = held.dir[0];
      l.dz = held.dir[1];
      l.x = held.bend[0] + l.dx * 0.8;
      l.z = held.bend[1] + l.dz * 0.8;
      l.len = lerp(3, 26, held.pull);
    }
    draw(floor, l.x, l.z, l.dx, l.dz, Math.min(l.len, toRim(l.x, l.z, l.dx, l.dz) - 0.1), this.shown * 0.85, 1);
    this.idle = damp(this.idle, p.mode === 'free' && W.mode === 'play' ? 1 : 0, 12, dt);
    for (let k = -1; k < 2; k += 2) {
      const dx = -Math.sin(p.aim) * k,
        dz = Math.cos(p.aim) * k,
        room = toRim(p.x, p.z, dx, dz) - 0.75;
      draw(floor, p.x + dx * 0.7, p.z + dz * 0.7, dx, dz, Math.min(2.6, room), this.idle * 0.3, 0);
    }
  }
}
function draw(floor, x, z, dx, dz, len, strength, arrow) {
  if (strength > 0.01 && len > 0.3) floor.put(CHALK, x, 0.02, z, dx, 0, dz, WHITE, 1, len, strength, arrow);
}
