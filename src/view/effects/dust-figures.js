/** The best thing dust does. When a space rings, what lies on the spruce leaps off the places that shake and comes down on the lines that don't:
 *  a figure that belongs to the outline, because every side of it sends back its own wave. */
import { damp, smooth } from '../../shared/math.js';
import { col } from '../colours.js';
import { Pan } from './pan.js';
import { GRAIN } from './sprites.js';

const PANS = 7,
  DEALT = 4093,
  LEAP = 520, // grains a second while it sings
  CURTAIN = 7, // grains for each unit of its sides, when a trap closes
  FIXED = () => 0.5,
  SANDY = col('#ffd9a0');

export class DustFigures {
  /** wood: { paint, view }, the bare floor and how it lies on the world, as the backdrop has them. */
  constructor(scene, rand, wood) {
    // A closing throws hundreds of grains, and a number fetched from afar is a scrap of memory: so they are all dealt beforehand.
    const dealt = Float32Array.from({ length: DEALT }, () => rand());
    let next = 0;
    this.rand = () => dealt[(next = (next + 1) % DEALT)];
    this.pans = Array.from({ length: PANS }, () => new Pan(scene, wood));
    this.spot = { x: 0, z: 0 };
    this.plan = new Pan(scene, wood);
  }
  clear() {
    for (const p of this.pans) p.clear();
  }
  find(poly) {
    let old = null;
    for (const p of this.pans) {
      if (p.is(poly)) return p;
      if (!p.used && (!old || p.dust < old.dust)) old = p;
    }
    old?.take(poly, this.rand);
    return old;
  }
  /** A trap has just closed: dust jumps off every side of it at once and comes down as the figure. */
  close(poly, air, now, detail) {
    const { rand, spot } = this,
      p = this.find(poly);
    if (!p) return;
    p.used = true;
    for (let i = 0; i < p.n; i++) {
      const ax = p.poly[i * 2],
        az = p.poly[i * 2 + 1],
        j = ((i + 1) % p.n) * 2,
        x = p.poly[j] - ax,
        z = p.poly[j + 1] - az,
        long = Math.sqrt(x * x + z * z),
        n = long * CURTAIN * (0.35 + 0.65 * detail);
      for (let k = 0; k < n; k++) {
        const u = rand(),
          e = p.u.edge.value[i],
          far = 0.3 + rand() ** 1.5 * 2.6;
        spot.x = ax + x * u + e.x * far;
        spot.z = az + z * u + e.y * far;
        p.settle(spot);
        const hops = 0.55 + rand() * 0.4;
        air.throw(
          GRAIN,
          now,
          hops + 0.6 + rand() * 1.4,
          ax + x * u,
          0.05,
          az + z * u,
          spot.x,
          1 + rand() ** 2 * 2.6,
          spot.z,
          SANDY,
          1.25,
          0.018 + rand() * 0.02,
          0,
          rand(),
          hops,
        );
      }
    }
  }
  /** Lamplight on the space you'd shut, before you do. `k`: how surely. */
  mark({ poly }, k) {
    const { plan } = this;
    if (k > 0.02 && poly.length > 2) plan.take(poly, FIXED);
    plan.u.plan.value = k;
    plan.light.visible = k > 0.02;
  }
  pose(W, dt, air, now, detail) {
    for (const p of this.pans) p.used = p.holds = false;
    for (const c of W.cells) {
      if (!c.strings.length || !(c.ring > 0 || c.tuned || c.held)) continue;
      const p = this.find(c.poly);
      if (!p) continue;
      p.used = true;
      if (c.ring > p.ring + 0.2) {
        p.dust = 1;
        p.landed *= 0.35; // what lay there goes up again
      }
      p.ring = c.ring;
      const full = c.enemies.length > 0;
      p.hum = c.tuned ? (full ? 1 : 0.1) : 0;
      p.holds = c.tuned && full;
      if (p.holds) this.follow(p, W.enemies, c.enemies, dt);
      if (full && p.dust < 0.92) p.dust = Math.min(0.92, p.dust + dt * 2.2); // it lies ready for as long as there's somebody to shake
      if (c.ring > 0.25) this.leap(p, dt, air, now, detail);
    }
    for (const p of this.pans) if (p.n) this.show(p, W.t, dt);
  }
  /** The lamp swings to the middle of whoever is in there. */
  follow(p, all, ids, dt) {
    let x = 0,
      z = 0,
      n = 0;
    for (let i = 0; i < all.length; i++) {
      if (!ids.includes(all[i].id)) continue;
      x += all[i].x;
      z += all[i].z;
      n++;
    }
    if (!n) return;
    const at = p.u.who.value,
      k = p.lamp < 0.02 ? 1 : 1 - Math.exp(-6 * dt);
    at.x += (x / n - at.x) * k;
    at.y += (z / n - at.y) * k;
  }
  /** Grains jump from anywhere in the space, and hop to where it is quiet. */
  leap(p, dt, air, now, detail) {
    const { rand, spot } = this,
      at = p.poly;
    for (p.owed += dt * LEAP * (0.3 + 0.7 * detail); p.owed >= 1; p.owed--) {
      const k = (1 + ((rand() * (p.n - 2)) | 0)) * 2,
        a = Math.sqrt(rand()),
        b = rand(),
        x = (spot.x = at[0] * (1 - a) + a * ((1 - b) * at[k] + b * at[k + 2])),
        z = (spot.z = at[1] * (1 - a) + a * ((1 - b) * at[k + 1] + b * at[k + 3])),
        high = (0.25 + rand() ** 2 * 1.5) * p.ring,
        hops = 0.45 + rand() * 0.35;
      p.settle(spot);
      const life = hops + 0.5 + rand() * 1.3,
        size = 0.014 + rand() * 0.016;
      air.throw(GRAIN, now, life, x, 0.03, z, spot.x, high, spot.z, SANDY, 1, size, 0, rand(), hops);
    }
  }
  show(p, t, dt) {
    if (!p.used) {
      p.ring = damp(p.ring, 0, 5, dt);
      p.hum = 0;
    }
    p.landed = Math.min(1, p.landed + dt * 2.6);
    p.dust = Math.max(0, p.dust - dt / (p.ring > 0.1 ? 60 : 5.5));
    p.level = damp(p.level, p.hum, p.used ? 6 : 16, dt);
    p.lamp = damp(p.lamp, p.holds ? 1 : 0, p.holds ? 7 : 12, dt);
    const u = p.u;
    u.held.value = p.lamp < 0.01 ? 0 : p.lamp;
    u.ring.value = p.ring;
    u.dust.value = smooth(p.dust * 1.3) * smooth(p.landed);
    u.hum.value = p.level * 0.55;
    u.old.value = smooth(1 - p.dust);
    u.t.value = t;
    p.light.visible = p.ring > 0.01 || p.level > 0.01;
    p.lie.visible = p.dust > 0.01 || p.lamp > 0.01;
    if (!p.used && p.dust <= 0 && p.level < 0.01) p.clear();
  }
}
