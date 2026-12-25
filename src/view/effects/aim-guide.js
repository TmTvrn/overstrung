/** The restorer's chalk: a dashed line showing which way it will go, faint ticks where a wire would run, and, when that wire would shut
    somebody in, the whole line marked out and hatched on the trap's side, as a joiner marks the waste side of a cut. */
import * as THREE from 'three';
import { damp, lerp, smooth } from '../../shared/math.js';
import { toRim } from '../../shared/arena.js';
import { CHALK } from './sprites.js';
import { TrapPlan } from './trap-plan.js';

const WHITE = new THREE.Color(1, 1, 1),
  DASHED = 0, // what a line can be, as the shader has it
  ARROW = 1,
  STROKE = 2,
  APART = 0.62, // units from one hatch mark to the next
  MARK = 0.85, // how long each is
  ABREAST = 4, // of what you throw, side by side, and
  GAP = 0.62, // how far apart, as the rules have it
  SPREAD = 0.01, // radians the outer ones turn out for each ball abreast
  LEAN = 0.62; // how far it goes along the line for each unit in from it

export class AimGuide {
  constructor() {
    this.last = { x: 0, z: 0, dx: 1, dz: 0, len: 0 };
    this.trap = new TrapPlan(); // what it would shut: the dust reads this too
    this.clear();
  }
  clear() {
    this.shown = this.idle = this.last.len = this.offer = this.wide = 0;
  }
  pose(W, dt, floor) {
    const p = W.player,
      l = this.last;
    let held = null;
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.id === p.string && s.mode === 'hold') held = s;
    }
    this.shown = damp(this.shown, held && !W.territory ? smooth((held.pull - 0.08) * 5) : 0, held ? 14 : 22, dt);
    if (held) {
      l.dx = held.dir[0];
      l.dz = held.dir[1];
      l.x = held.bend[0] + l.dx * 0.8;
      l.z = held.bend[1] + l.dz * 0.8;
      l.len = lerp(3, 26, held.pull);
    }
    draw(floor, l.x, l.z, l.dx, l.dz, Math.min(l.len, toRim(l.x, l.z, l.dx, l.dz) - 0.1), this.shown * 0.85, ARROW);
    // From three balls up it says how wide they will go, as well as where.
    const wide = held && held.loads > 2 ? ((Math.min(held.loads, ABREAST) - 1) / 2) * GAP : 0;
    this.wide = damp(this.wide, wide, 14, dt);
    if (this.wide > 0.2)
      for (let k = -1; k < 2; k += 2) {
        const x = l.x - l.dz * this.wide * k,
          z = l.z + l.dx * this.wide * k,
          a = ((this.wide * 2) / GAP) * SPREAD * k,
          dx = l.dx - l.dz * a,
          dz = l.dz + l.dx * a;
        draw(floor, x, z, dx, dz, Math.min(l.len * 0.45, toRim(x, z, dx, dz) - 0.1), this.shown * 0.5, DASHED);
      }
    this.idle = damp(this.idle, p.mode === 'free' && W.mode === 'play' ? 1 : 0, 12, dt);
    this.markOut(W, dt, floor);
    const survey = this.trap.forecast !== null;
    if (W.territory && held) {
      // Show the wall a release restores, not a shot direction. A held
      // wire in this room reflects the marble and never carries a load.
      if (survey) {
        const dx = (held.b[0] - held.a[0]) / held.L;
        const dz = (held.b[1] - held.a[1]) / held.L;
        draw(floor, held.a[0], held.a[1], dx, dz, held.L, 0.64, DASHED);
      }
      return;
    }
    for (let k = -1; k < 2; k += 2) {
      const dx = -Math.sin(p.aim) * k,
        dz = Math.cos(p.aim) * k,
        room = toRim(p.x, p.z, dx, dz) - 0.75;
      draw(
        floor,
        p.x + dx * 0.7,
        p.z + dz * 0.7,
        dx,
        dz,
        survey ? room : Math.min(2.6, room),
        this.idle * (survey ? 0.64 : 0.3) * (1 - this.offer),
        DASHED,
      );
    }
  }
  markOut(W, dt, floor) {
    const { trap } = this;
    trap.look(W);
    if (W.territory) {
      this.offer = 0;
      return;
    }
    // Chalk stays until the wire has run over it.
    if (W.player.mode !== 'fire') this.offer = damp(this.offer, trap.on, trap.on ? 16 : 22, dt);
    if (this.offer < 0.02) return;
    const { x, z, dx, dz, len, ax, az, long, inX, inZ } = trap;
    draw(floor, x, z, dx, dz, len, this.offer * 0.28, STROKE);
    draw(floor, ax, az, dx, dz, long, this.offer * 0.85, STROKE); // the side of the trap itself
    const size = Math.sqrt(1 + LEAN * LEAN),
      hx = (inX + dx * LEAN) / size,
      hz = (inZ + dz * LEAN) / size;
    for (let t = 0.3, i = 0; t < long - 0.4; t += APART, i++) {
      const px = ax + dx * t + inX * 0.16,
        pz = az + dz * t + inZ * 0.16,
        mark = MARK * (0.86 + 0.2 * Math.sin(i * 2.4));
      draw(floor, px, pz, hx, hz, Math.min(mark, toRim(px, pz, hx, hz) - 0.1), this.offer * 0.8, STROKE);
    }
  }
}
function draw(floor, x, z, dx, dz, len, strength, what) {
  if (strength > 0.01 && len > 0.3) floor.put(CHALK, x, 0.02, z, dx, 0, dz, WHITE, 1, len, strength, what);
}
