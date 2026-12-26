import { TAU } from '../../shared/math.js';

// Effective plate with stiffer grain than cross-grain bending. Each pair
// counts half waves along those axes. Thin out the denser upper spectrum.
const modes = [
  [1, 1],
  [1, 2],
  [2, 1],
  [1, 3],
  [2, 3],
  [3, 1],
  [2, 5],
  [4, 2],
  [2, 2],
  [1, 4],
  [3, 3],
  [3, 5],
  [1, 7],
  [5, 2],
  [4, 7],
  [6, 3],
  [6, 6],
  [7, 6],
  [8, 7],
  [9, 8],
];

export class Soundboard {
  constructor(sr, low) {
    this.sr = sr;
    this.low = low;
    const n = low ? 8 : modes.length;
    this.tail = Math.ceil(sr * 0.45);
    this.a = new Float64Array(n);
    this.b = new Float64Array(n);
    this.gain = new Float64Array(n);
    this.side = new Float64Array(n);
    this.y1 = new Float64Array(n);
    this.y2 = new Float64Array(n);
    this.rim = 1 - Math.exp((-TAU * 62) / sr);
    this.skin = 1 - Math.exp((-TAU * (low ? 2300 : 3100)) / sr);
    this.build();
  }
  /** `size`: how much higher its notes are than a piano's. `skin`: how much sooner it is quiet. */
  build(size = 1, skin = 1) {
    const { sr, low } = this;
    this.gain.fill(0);
    for (let i = 0; i < this.a.length; i++) {
      const [m, k] = modes[i];
      const x = 65 * m * m;
      const y = 29 * k * k;
      const hz = size * Math.sqrt(x * x + 0.86 * x * y + y * y);
      if (hz >= sr * 0.45) continue;
      // Peak-normalized velocity response. Increasing bandwidth represents
      // greater radiation losses and overlapping modes above the rib cutoff.
      const w = (TAU * hz) / sr;
      const bandwidth = skin * (15 + hz * (low ? 0.18 : 0.105));
      const alpha = (Math.sin(w) * bandwidth) / (2 * hz);
      this.a[i] = (2 * Math.cos(w)) / (1 + alpha);
      this.b[i] = (alpha - 1) / (1 + alpha);
      const bridge = 0.55 + 0.45 * Math.abs(Math.sin(m * 1.23) * Math.sin(k * 1.71));
      this.gain[i] = ((low ? 0.88 : 0.74) * bridge * alpha) / (1 + alpha);
      this.side[i] = 0.46 * Math.sin(m * 2.4 + k * 1.6);
    }
    this.reset();
  }

  reset() {
    this.remaining = 0;
    this.y1.fill(0);
    this.y2.fill(0);
    this.bass = this.surface = this.prev = this.prev2 = this.left = this.right = 0;
  }

  step(force, wood, pan) {
    const drive = force + 3 * wood;
    if (drive) this.remaining = this.tail;
    else if (!this.remaining) return;
    else if (--this.remaining === 0) return this.reset();
    this.bass += this.rim * (drive - this.bass);
    this.surface += this.skin * (drive - this.bass - this.surface);
    const delta = this.surface - this.prev2;
    this.prev2 = this.prev;
    this.prev = this.surface;
    // Local motion follows the strike. Free modes retain their own stereo
    // placement when another wire takes over or the bridge falls silent.
    let mid = 0.59 * this.surface;
    let side = 0.45 * pan * mid;
    for (let i = 0; i < this.a.length; i++) {
      const v = this.a[i] * this.y1[i] + this.b[i] * this.y2[i] + this.gain[i] * delta;
      this.y2[i] = this.y1[i];
      this.y1[i] = v;
      mid += v;
      side += v * this.side[i];
    }
    this.left = mid - side;
    this.right = mid + side;
  }
}
