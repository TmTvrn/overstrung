/** Stretch along a wire comes from the square of its transverse slope. Projecting
 * slope² onto cos(k π x) selects pairs of partials whose indices differ by k or
 * sum to k. Keep two longitudinal modes and the lowest transverse contributors.
 * Feed forward only, so this small loss channel cannot destabilize the main bank. */
import { TAU } from '../../shared/math.js';

export class Axial {
  constructor(sr, low) {
    this.sr = sr;
    this.low = low;
    this.weights = new Float64Array(8);
  }

  tune(f, B, prestrain, wound) {
    // Steel cL / cT = sqrt(EA/T). Extra winding mass and core compliance are
    // represented by a shorter effective ratio on bass strings.
    const base = (f * (wound ? 0.89 : 1)) / Math.sqrt(prestrain);
    this.count = base > this.sr * 0.39 ? 0 : this.low || 2 * base > this.sr * 0.39 ? 1 : 2;
    this.partialCount = Math.min(this.low ? 4 : 8, Math.floor((0.16 * this.sr) / f));
    for (let i = 0; i < this.partialCount; i++) this.weights[i] = 1 / Math.sqrt(1 + B * (i + 1) ** 2);
    const angle = (TAU * base) / this.sr;
    const r = Math.exp(-(16 + base * 0.004) / this.sr);
    this.c = r * Math.cos(angle);
    this.s = r * Math.sin(angle);
    this.c2 = r * r * Math.cos(2 * angle);
    this.s2 = r * r * Math.sin(2 * angle);
    this.q = this.v = this.q2 = this.v2 = this.last = this.last2 = 0;
    this.level = 1 / (1 + (base / 3600) ** 2);
  }

  strike(u, amount) {
    this.v += amount * Math.sin(Math.PI * u);
    this.v2 += amount * Math.sin(TAU * u) * 0.68;
  }

  step(motion) {
    if (!this.count) return 0;
    let a = 0,
      b = 0,
      prev = 0,
      before = 0;
    for (let i = 0; i < this.partialCount; i++) {
      const x = this.weights[i] * motion[i];
      a += x * prev;
      b += i ? x * before : 0.5 * x * x;
      before = prev;
      prev = x;
    }
    // Differences reject static stretch and retain the attack of changing tension.
    const v = this.v + 0.12 * (a - this.last);
    this.last = a;
    this.v = this.c * v - this.s * this.q;
    this.q = this.c * this.q + this.s * v;
    if (this.count === 1) return this.v * this.level;
    const v2 = this.v2 + 0.07 * (b - this.last2);
    this.last2 = b;
    this.v2 = this.c2 * v2 - this.s2 * this.q2;
    this.q2 = this.c2 * this.q2 + this.s2 * v2;
    return (this.v + 0.65 * this.v2) * this.level;
  }

  quiet() {
    if (!(this.q ** 2 + this.v ** 2 > 1e-23)) this.q = this.v = 0;
    if (!(this.q2 ** 2 + this.v2 ** 2 > 1e-23)) this.q2 = this.v2 = 0;
  }
}
