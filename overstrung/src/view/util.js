export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => {
  k = clamp(k);
  return k * k * (3 - 2 * k);
};
/** Frame-rate independent easing toward a goal. */
export const damp = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt);
export const turn = (a, b) => {
  const d = (b - a) % TAU;
  return ((2 * d) % TAU) - d;
};
export const dampAngle = (a, to, rate, dt) => a + turn(a, to) * (1 - Math.exp(-rate * dt));
export const hash = (a, b = 0, c = 0) => {
  let h =
    Math.imul((a * 1024) | 0, 374761393) ^
    Math.imul((b * 1024) | 0, 668265263) ^
    Math.imul((c * 1024) | 0, 2147483647 - 58);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Seeded chance, so filming the same fight twice gives the same splinters. */
export const chance = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A weight on a spring: the follow-through under almost everything that moves. */
export class Spring {
  constructor(k = 120, c = 12, x = 0) {
    this.k = k;
    this.c = c;
    this.x = x;
    this.v = 0;
  }
  step(to, dt) {
    for (let n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; n--;) {
      this.v += ((to - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
/** Eases to a stop without overshooting, and stays smooth when the goal jumps. Exact, so any frame rate lands in the same place. */
export class Glide {
  /** `time`: seconds to cover most of the way. */
  constructor(time, x = 0) {
    this.time = time;
    this.set(x);
  }
  set(x) {
    this.x = x;
    this.v = 0;
  }
  step(to, dt) {
    const w = 2 / this.time,
      d = this.x - to,
      pull = (this.v + w * d) * dt,
      fade = Math.exp(-w * dt);
    this.v = (this.v - w * pull) * fade;
    return (this.x = to + (d + pull) * fade);
  }
}
