/** The box of parts every impact is made from: sparks, splinters, flecks, dust, flashes.
 *  Each is written to the card once and never touched again; its whole life is a function of time in the shader. */
import * as THREE from 'three';
import { HEIGHT, toRim, depthInside } from '../../shared/arena.js';
import { TAU, lerp } from '../../shared/math.js';
import { GLEAM, PUFF, SPARK } from './sprites.js';
import { COPPER, WOOD } from './colours.js';

const EMBER = new THREE.Color('#ffb35c'),
  DUST = new THREE.Color('#e2b27c'),
  GLINT = new THREE.Color(1, 0.86, 0.66),
  HALO = new THREE.Color(1, 0.58, 0.26);

const AT = { x: 0.5, z: 0.5 };
/** The point `t` of the way along a drawn wire: corners as [x, y, z] by four, an end, two hands and an end. */
function along(c, t) {
  let left = 0;
  for (let i = 0; i < 9; i += 3) left += Math.sqrt((c[i + 3] - c[i]) ** 2 + (c[i + 5] - c[i + 2]) ** 2);
  left *= t;
  for (let i = 0; i < 9; i += 3) {
    const x = c[i + 3] - c[i],
      z = c[i + 5] - c[i + 2],
      l = Math.sqrt(x * x + z * z);
    if (left <= l || i === 6) {
      const k = l > 0 ? left / l : 0;
      AT.x = c[i] + x * k;
      AT.z = c[i + 2] + z * k;
      return;
    }
    left -= l;
  }
}

export class Particles {
  /** `air` holds the soft things, `chips` the hard ones, `clock` the time they were thrown by. */
  constructor(air, chips, clock, rand) {
    this.air = air;
    this.chips = chips;
    this.clock = clock;
    this.rand = rand;
    this.detail = 1;
    this.wait = 0; // seconds from now that what is thrown next should start
    this.owed = new Map();
  }
  many(n) {
    return Math.ceil(n * lerp(0.4, 1, this.detail));
  }
  spark(x, y, z, vx, vy, vz, size, life, bright = 9) {
    const l = Math.sqrt(vx * vx + vz * vz) || 1;
    this.air.throw(
      SPARK,
      this.clock.value + this.wait,
      life,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      EMBER,
      1,
      size,
      bright,
      this.rand(),
      room(x, z, vx / l, vz / l),
    );
  }
  /** Hot bits thrown every way, leaning along (dx, dz). */
  sparks(x, z, n, power, dx = 0, dz = 0, y = HEIGHT) {
    const r = this.rand;
    for (let i = this.many(n); i--; ) {
      const a = r() * TAU,
        v = power * (0.25 + r() * 0.75),
        up = (0.2 + r()) * power * 0.55,
        size = 0.022 + r() * 0.02;
      this.spark(
        x,
        y,
        z,
        dx * power * 0.6 + Math.cos(a) * v,
        up,
        dz * power * 0.6 + Math.sin(a) * v,
        size,
        0.16 + r() * 0.34,
      );
    }
  }
  /** Hot bits struck off one way, like a grinder's: few, fast, and all depthInside `spread` of `dir`. */
  fan(x, y, z, dir, spread, n, power, life = 0.3) {
    const r = this.rand;
    for (let i = this.many(n); i--; ) {
      const a = dir + (r() + r() - 1) * spread,
        v = power * (0.35 + r() * 0.65);
      this.spark(
        x,
        y,
        z,
        Math.cos(a) * v,
        (0.05 + r() * 0.35) * power,
        Math.sin(a) * v,
        0.018 + r() * 0.024,
        life * (0.5 + r()),
        11,
      );
    }
  }
  chip(x, y, z, vx, vy, vz, long, thick, wide, color, metal, rough, life) {
    const r = this.rand,
      l = Math.sqrt(vx * vx + vz * vz) || 1;
    this.chips.fling(
      this.clock.value + this.wait,
      life,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      long,
      thick,
      wide,
      color,
      metal,
      rough,
      (r() - 0.5) * 34,
      r() * TAU,
      room(x, z, vx / l, vz / l),
    );
  }
  /** Spruce and walnut. */
  splinters(x, z, n, power, dx = 0, dz = 0) {
    const r = this.rand;
    for (let i = this.many(n); i--; ) {
      const a = r() * TAU,
        v = power * (0.2 + r() * 0.8),
        long = 0.09 + r() ** 2 * 0.34,
        wide = 0.02 + r() * 0.035,
        tone = WOOD[r() < 0.3 ? 0 : r() < 0.5 ? 1 : 2],
        up = (0.4 + r()) * power * 0.8;
      this.chip(
        x,
        0.1 + r() * 0.4,
        z,
        dx * power * 0.5 + Math.cos(a) * v,
        up,
        dz * power * 0.5 + Math.sin(a) * v,
        long,
        wide * 0.6,
        wide,
        tone,
        0,
        0.75,
        2.5 + r() * 3,
      );
    }
  }
  /** Bright scraps of copper, brass or glass that catch the lamp as they turn over. */
  flecks(x, y, z, n, power, dir, spread, tones, metal = 1) {
    const r = this.rand;
    for (let i = this.many(n); i--; ) {
      const a = dir + (r() * 2 - 1) * spread,
        v = power * (0.2 + r() * 0.8),
        long = 0.03 + r() ** 2 * 0.09,
        wide = 0.018 + r() * 0.025;
      this.chip(
        x,
        y,
        z,
        Math.cos(a) * v,
        (0.25 + r() * 0.7) * power,
        Math.sin(a) * v,
        long,
        0.012,
        wide,
        tones[r() < 0.5 ? 0 : 1],
        metal,
        0.25,
        1.4 + r() * 1.8,
      );
    }
  }
  puff(x, y, z, vx, vy, vz, size, life, glow) {
    if (this.air.pool.high > 1300 && this.rand() < 0.5) return;
    this.air.throw(PUFF, this.clock.value + this.wait, life, x, y, z, vx, vy, vz, DUST, 1, size, glow, this.rand());
  }
  /** Dust, going every way. */
  smoke(x, z, n, power, y = 0.12, size = 0.4, glow = 0.1) {
    const r = this.rand;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU,
        v = power * (0.3 + r() * 0.7),
        s = size * (0.6 + r() * 0.8);
      this.puff(
        x + Math.cos(a) * 0.15,
        y,
        z + Math.sin(a) * 0.15,
        Math.cos(a) * v,
        0.3 + r() * power * 0.25,
        Math.sin(a) * v,
        s,
        0.5 + r() * 0.8,
        glow,
      );
    }
  }
  /** Dust driven one way along the boards. */
  gust(x, z, dir, spread, n, power, size = 0.4, glow = 0.09) {
    const r = this.rand;
    for (let i = 0; i < n; i++) {
      const a = dir + (r() * 2 - 1) * spread,
        v = power * (0.3 + r() * 0.7);
      this.puff(
        x,
        0.1,
        z,
        Math.cos(a) * v,
        0.15 + r() * 0.4,
        Math.sin(a) * v,
        size * (0.6 + r() * 0.8),
        0.45 + r() * 0.6,
        glow,
      );
    }
  }
  /** A wisp drawn along the boards, `far` units the way (ux, uz) points, thinning as it goes. */
  drawn(x, z, ux, uz, far) {
    const life = Math.min(0.75, 0.16 + far * 0.05),
      v = far / life;
    this.spark(x, 0.3 + this.rand() * 0.8, z, ux * v, 2.5, uz * v, 0.055, life, 0.8);
    // Air stops dust, so it is thrown harder than it has to go.
    this.puff(x, 0.3, z, ux * far * 3.2, 0.3, uz * far * 3.2, 0.6, life + 0.25, 0.3);
  }
  /** Dust from something that goes on: `rate` puffs a second, however fast the pictures come. */
  wisp(key, dt, rate, x, z, power, y, size, glow) {
    let owed = (this.owed.get(key) || 0) + dt * rate;
    for (; owed >= 1; owed--) this.smoke(x, z, 1, power, y, size, glow);
    this.owed.set(key, owed);
  }
  /** A century of dust shaken off a wire, all along it at once. */
  shed(s, n, power) {
    const r = this.rand,
      // a drawn wire, or one still running home, is not where its ends would put it
      bent = this.wire?.(s);
    for (let i = this.many(n); i--; ) {
      const t = 0.04 + r() * 0.92,
        a = r() * TAU,
        v = r() * power;
      if (bent) along(bent, t);
      this.spark(
        bent ? AT.x : lerp(s.a[0], s.b[0], t),
        HEIGHT,
        bent ? AT.z : lerp(s.a[1], s.b[1], t),
        Math.cos(a) * v,
        r() * power * 0.7,
        Math.sin(a) * v,
        0.012 + r() * 0.014,
        0.35 + r() * 0.4,
        0.7,
      );
    }
  }
  /** The instant of contact: a hot point, gone in a few hundredths. A great blow has a wider glow, not a bigger white ball. */
  flash(x, y, z, size, k, life = 0.09) {
    const born = this.clock.value + this.wait;
    this.air.throw(GLEAM, born, life, x, y, z, 0, 0, 0, GLINT, 1, Math.min(0.24, size * 0.2), 4.5 * k, 0);
    this.air.throw(GLEAM, born, life * 1.5, x, y, z, 0, 0, 0, HALO, 1, size, 0.42 * k, 0);
  }

  /** A string that has taken two blows lets go of a little copper as it shivers. */
  tired(W, dt) {
    for (const s of W.strings) {
      if (s.mode !== 'set' || !(s.wear > 0.6)) continue;
      let owed = (this.owed.get(s) || 0) + dt * 5;
      for (; owed >= 1; owed--)
        this.flecks(lerp(s.a[0], s.b[0], s.at), HEIGHT, lerp(s.a[1], s.b[1], s.at), 1, 1.1, 0, Math.PI, COPPER);
      this.owed.set(s, owed);
    }
  }
}

/** How far it can go that way before the rim; what is already out on the iron may go where it likes. */
const room = (x, z, dx, dz) => (depthInside(x, z) > 0.05 ? toRim(x, z, dx, dz) : 60);
