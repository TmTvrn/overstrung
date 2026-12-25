/** Energy coordinates: q = displacement times angular frequency, v = velocity.
 * Rotation preserves q²+v² even while a draw changes the frequency. */
import { TAU } from '../../shared/math.js';

// III only. Audition values for the first seven partials, not measured board coefficients.
const COLOR = [0, 0.81, 0.64, 1.35, 1.22, 0.91, 0.7, 1.05];
const LOG1000 = Math.log(1000);

// Modal loss in isolation, seconds to -60 dB. The bridge adds a separate, shared loss.
export function decay(note, f) {
  const bass = note < 45;
  return 1 / (2 ** ((note - 28) / 19) / 13 + (f / 1000) ** 1.35 * (bass ? 0.17 : 0.13));
}

export class Modes {
  constructor(sr, limit, copies, refined = false) {
    this.refined = refined;
    this.sr = sr;
    this.limit = limit;
    this.copies = copies;
    this.size = 0;
    this.energy = 0;
    this.flux = 0;
    this.alive = false;
    const capacity = limit + 12 * (copies - 1);
    for (const key of ['n', 'q', 'v', 'hz', 'weight', 'loss', 'pickup', 'g', 'c', 's', 'touch', 'load', 'grip']) {
      this[key] = new Float64Array(capacity);
    }
  }

  // One bend, up to three strands. Only the lower partials need slow beats.
  tune(note, f0, B, free = false) {
    this.size = 0;
    this.energy = this.flux = 0;
    this.alive = false;
    this.B = B;
    const wound = note < 45;
    const top = Math.min(15400, this.sr * 0.38);
    const copies = free ? 1 : this.copies;
    for (let j = 0; j < copies; j++) {
      const detune = j === 0 ? 1 : 2 ** ((j === 1 ? 0.86 : -0.6) / 1200);
      const count = j === 0 ? this.limit : Math.min(12, this.limit >> 1);
      for (let h = 1; h <= count; h++) {
        // Fixed-free after a break. f0 is already the quarter-wave frequency in that case.
        const n = free ? 2 * h - 1 : h;
        const f = n * f0 * detune * Math.sqrt((1 + B * n * n) / (1 + B));
        if (f > top) break;
        const i = this.size++;
        this.q[i] = this.v[i] = this.touch[i] = this.load[i] = 0;
        this.n[i] = n;
        this.hz[i] = f;
        this.weight[i] = j === 0 ? 1 : j === 1 ? 0.6 : 0.42;
        this.loss[i] = (LOG1000 / decay(note, f)) * (j === 1 ? 0.69 : j === 2 ? 1.42 : 1);
        // The board is inefficient below the first case resonance. Wound strings lose their top sooner.
        this.pickup[i] =
          ((f / (f + (wound ? 73 : 44))) *
            (0.74 + 0.37 * Math.log2(n)) *
            (1 + 0.64 / (1 + ((f - 575) / 420) ** 2) + 0.72 / (1 + ((f - 2070) / 1120) ** 2))) /
          (1 + (f / (wound ? 5600 : 8100)) ** 2);
        if (this.refined) {
          this.pickup[i] *= (COLOR[n] || 0.85) * (1 + 0.13 * Math.sin(0.037 * f));
          this.loss[i] *= (0.97 + 0.18 * Math.sin(0.041 * f + 0.4)) * (1 + 0.38 * Math.min(1, f / 1800));
        }
        // Distributed friction near the hand, rolled off above the width of the contact patch.
        this.grip[i] = Math.sin(Math.PI * n * 0.885) / (n ** 0.9 * (1 + (f / 1300) ** 2));
        this.g[i] = (Math.sqrt(1.2 / this.sr) * (j ? 0.67 : 1)) / (1 + f / 3800);
      }
    }
  }

  // A triangular displacement has Fourier coefficients 2d sin(nπu) / (π² n² u(1-u)).
  // A finite contact patch rounds the corner, especially when the hook rolls off slowly.
  excite(u, force, pluck, width, hardness = 1) {
    if (!force) return;
    let sum = 0;
    for (let i = 0; i < this.size; i++) {
      const n = this.n[i];
      const shape = Math.sin(Math.PI * n * u) * this.weight[i] * Math.exp(-((n * width) ** 2));
      if (pluck) {
        const triangle = (2 * shape) / (Math.PI ** 2 * n * n * u * (1 - u));
        this.q[i] += force * triangle * n * Math.sqrt((1 + this.B * n * n) / (1 + this.B));
      } else {
        // Short impact in velocity. Finite dwell time suppresses modes faster than contact.
        this.v[i] += (force * shape) / (n ** 0.32 * (1 + (this.hz[i] / (950 + 6500 * hardness)) ** 2));
      }
      sum += this.q[i] ** 2 + this.v[i] ** 2;
    }
    this.energy = sum;
    this.alive = true;
  }

  contact(u, strength, mass = false) {
    const target = mass ? this.load : this.touch;
    for (let i = 0; i < this.size; i++) {
      target[i] = strength * Math.sin(Math.PI * this.n[i] * u) ** 2;
    }
  }

  // Recompute rotations only at control rate. A held weight contributes modal mass at its contact point.
  prepare(ratio, loss, coupled, shortening = 1) {
    let energy = 0;
    let flux = 0;
    for (let i = 0; i < this.size; i++) {
      const n = this.n[i];
      const f =
        this.hz[i] *
        shortening *
        Math.sqrt((ratio + this.B * n * n * shortening ** 2) / ((1 + this.B * n * n) * (1 + this.load[i])));
      const angle = (TAU * Math.min(f, this.sr * 0.46)) / this.sr;
      const r = Math.exp(
        -(this.loss[i] + loss + this.touch[i] + 16 * this.load[i] + Math.max(0, f / this.sr - 0.41) * 5000) / this.sr,
      );
      this.c[i] = r * Math.cos(angle);
      this.s[i] = r * Math.sin(angle);
      const e = this.q[i] ** 2 + this.v[i] ** 2;
      if (!(e > 1e-26 && e < 1e4)) this.q[i] = this.v[i] = 0;
      else energy += e;
      if (coupled) flux += this.g[i] * this.v[i];
    }
    this.energy = energy;
    this.flux = flux;
    this.alive = energy > 1e-17;
  }

  velocityAtGrip() {
    let speed = 0;
    for (let i = 0; i < this.size; i++) speed += this.grip[i] * this.v[i];
    return speed;
  }

  // bridge = gᵀv across ALL strings, from the same sample. v <- (I - ggᵀ)v is passive for ||g||² < 2.
  step(bridge, force = 0) {
    let out = 0;
    let flux = 0;
    for (let i = 0; i < this.size; i++) {
      const q = this.q[i];
      const v = this.v[i] - this.g[i] * bridge + this.grip[i] * force;
      this.q[i] = this.c[i] * q + this.s[i] * v;
      const next = this.c[i] * v - this.s[i] * q;
      this.v[i] = next;
      flux += next * this.g[i];
      out += next * this.pickup[i];
    }
    this.flux = flux;
    return out;
  }
}
