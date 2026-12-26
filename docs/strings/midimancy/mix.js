// Adapted from MIDImancy d9002ff, engine code only. See README.md.
const TAU = 2 * Math.PI;
const tiny = x => (Math.abs(x) < 1e-15 ? 0 : x);
const soft = x => x / Math.sqrt(1 + x * x);
const sine = t => Math.sin(t * TAU);
const db = x => 10 ** (x / 20);
// One state-variable filter section over a stereo block. The bell and shelves
// add a scaled band to the input, so a zero gain is exactly transparent.
class PolishFilter {
  constructor(kind, hz, gain = 0, q = 0.707, sampleRate = 48000) {
    this.kind = kind;
    const g = Math.tan(Math.PI * Math.min(0.45, hz / sampleRate));
    this.k = 1 / q;
    this.a = 1 / (1 + g * (g + this.k));
    this.b = g * this.a;
    this.c = g * this.b;
    this.m = db(gain) - 1;
    this.reset();
  }
  reset() {
    this.x = this.y = this.u = this.v = 0;
  }
  // amount scales the effect. key, when given, scales it per sample.
  run(L, R, n, amount = 1, key = null) {
    const { a, b, c, k, kind } = this;
    let { x, y, u, v } = this;
    const m = this.m * amount;
    for (let i = 0; i < n; i++) {
      const l = L[i],
        r = R[i],
        h = l - y,
        H = r - v;
      const p = x * a + h * b,
        q = y + x * b + h * c,
        P = u * a + H * b,
        Q = v + u * b + H * c;
      x = 2 * p - x;
      y = 2 * q - y;
      u = 2 * P - u;
      v = 2 * Q - v;
      if (kind === 'bell') {
        const g = key ? m * key[i] : m;
        L[i] = l + g * k * p;
        R[i] = r + g * k * P;
      } else if (kind === 'low') {
        L[i] = l + m * q;
        R[i] = r + m * Q;
      } else if (kind === 'high') {
        L[i] = l + m * (l - k * p - q);
        R[i] = r + m * (r - k * P - Q);
      } else if (kind === 'lp') {
        L[i] = l + amount * (q - l);
        R[i] = r + amount * (Q - r);
      } else {
        L[i] = l - amount * (k * p + q);
        R[i] = r - amount * (k * P + Q);
      }
    }
    this.x = tiny(x);
    this.y = tiny(y);
    this.u = tiny(u);
    this.v = tiny(v);
  }
}
// Antialiased soft saturation (the slope between neighbouring samples of the
// curve's integral). bias adds even harmonics, the warm half of the effect.
class PolishHeat {
  constructor(drive, bias = 0.12, mix = 1) {
    this.d = db(drive);
    this.bias = bias;
    this.mix = mix;
    this.off = soft(bias);
    this.norm = (1 + bias * bias) ** 1.5 / this.d ** 0.62;
    this.reset();
  }
  reset() {
    this.x = this.bias;
    this.y = this.bias;
    this.r = this.q = Math.sqrt(1 + this.bias ** 2);
  }
  run(L, R, n, amount) {
    const { d, bias, off, norm } = this,
      m = amount * this.mix;
    let { x, y, r, q } = this;
    if (!m) return;
    for (let i = 0; i < n; i++) {
      const a = d * L[i] + bias,
        b = d * R[i] + bias,
        s = Math.sqrt(1 + a * a),
        t = Math.sqrt(1 + b * b);
      L[i] += m * (norm * ((a + x) / (s + r) - off) - L[i]);
      R[i] += m * (norm * ((b + y) / (t + q) - off) - R[i]);
      x = a;
      y = b;
      r = s;
      q = t;
    }
    this.x = x;
    this.y = y;
    this.r = r;
    this.q = q;
  }
}
// Two slowly moving taps added to the sides only. The mono sum is untouched.
class PolishWidth {
  constructor(amount, sampleRate = 48000) {
    this.rate = sampleRate;
    this.g = amount;
    this.n = Math.ceil(0.03 * sampleRate);
    this.b = new Float32Array(this.n);
    this.reset();
  }
  reset() {
    this.b.fill(0);
    this.at = 0;
    this.t = 0;
    this.lo = 0;
    this.cut = 1 - Math.exp((-TAU * 260) / this.rate);
  }
  run(L, R, n, amount) {
    const { b, cut } = this,
      N = this.n,
      g = this.g * amount;
    let { at, lo } = this,
      t = this.t;
    if (!n) return;
    const sampleRate = this.rate,
      ms = sampleRate * 0.001,
      w = (9.2 + 2.1 * sine(t * 0.31)) * ms,
      z = (17.4 - 2.6 * sine(t * 0.23 + 0.3)) * ms;
    t += n / sampleRate;
    const dw = ((9.2 + 2.1 * sine(t * 0.31)) * ms - w) / n,
      dz = ((17.4 - 2.6 * sine(t * 0.23 + 0.3)) * ms - z) / n;
    for (let i = 0; i < n; i++) {
      const m = 0.5 * (L[i] + R[i]);
      lo += cut * (m - lo);
      b[at] = m - lo;
      let p = at - w - dw * i,
        q = at - z - dz * i;
      if (p < 0) p += N;
      if (q < 0) q += N;
      let j = p | 0,
        k = j + 1 === N ? 0 : j + 1;
      const u = b[j] + (p - j) * (b[k] - b[j]);
      j = q | 0;
      k = j + 1 === N ? 0 : j + 1;
      const s = g * (u - b[j] - (q - j) * (b[k] - b[j]));
      L[i] += s;
      R[i] -= s;
      if (++at === N) at = 0;
    }
    this.at = at;
    this.t = t;
    this.lo = tiny(lo);
  }
}

// Four damped delay lines coupled by a lossless Householder reflection.
// A stereo all-pass diffuser breaks up the first few reflections.
// Input arrives in inL and inR and each line keeps its own head, so the
// per-sample call passes no numbers and needs no integer division.
class OrbitRoom {
  constructor(rate, ms, rt60, cutoff) {
    this.lines = ms.map(t => new Float32Array(Math.round((rate * t) / 1000)));
    this.gain = Float64Array.from(this.lines.slice(0, 4), a => 0.001 ** (a.length / (rate * rt60)));
    this.pole = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
    this.lp = new Float64Array(4);
    this.heads = new Int32Array(6);
    this.reset();
  }
  reset() {
    this.left = this.right = this.inL = this.inR = 0;
    this.lp.fill(0);
    this.heads.fill(0);
    for (const line of this.lines) line.fill(0);
  }
  process() {
    const d = this.lines,
      z = this.lp,
      g = this.gain,
      at = this.heads;
    let l = this.inL,
      r = this.inR;
    const a = d[4],
      b = d[5],
      i = at[4],
      j = at[5];
    const u = a[i],
      v = b[j];
    a[i] = l + 0.61 * u;
    b[j] = r + 0.61 * v;
    l = u - 0.61 * a[i];
    r = v - 0.61 * b[j];
    for (let n = 0; n < 4; n++) z[n] += this.pole * (d[n][at[n]] - z[n]);
    const h = 0.5 * (z[0] + z[1] + z[2] + z[3]);
    d[0][at[0]] = l + g[0] * (z[0] - h);
    d[1][at[1]] = r + g[1] * (z[1] - h);
    d[2][at[2]] = -r + g[2] * (z[2] - h);
    d[3][at[3]] = -l + g[3] * (z[3] - h);
    for (let n = 0; n < 6; n++) {
      const k = at[n] + 1;
      at[n] = k === d[n].length ? 0 : k;
    }
    this.left = 0.5 * (z[0] + z[1] - z[2] - z[3]);
    this.right = 0.5 * (z[0] - z[1] + z[2] - z[3]);
  }
}

// Adapted from the Polish lead detector. Call with independent wire and bed buses.
// Only the bed changes. No shared global state. Pass n <= capacity.
export class Focus {
  constructor(rate, hz = 1900, depth = -2, capacity = 128) {
    this.dip = new PolishFilter('bell', hz, depth, 0.75, rate);
    this.key = new Float32Array(capacity);
    this.follow = 1 - Math.exp(-1 / (rate * 0.008));
    this.fall = 1 - Math.exp(-1 / (rate * 0.12));
    this.env = 0;
  }
  reset() {
    this.dip.reset();
    this.env = 0;
  }
  run(wireL, wireR, bedL, bedR, n, amount = 1) {
    if (n > this.key.length) throw RangeError('Focus block exceeds capacity');
    let env = this.env;
    for (let i = 0; i < n; i++) {
      const x = Math.min(1, 7 * (Math.abs(wireL[i]) + Math.abs(wireR[i])));
      env += (x - env) * (x > env ? this.follow : this.fall);
      this.key[i] = env;
    }
    this.env = tiny(env);
    this.dip.run(bedL, bedR, n, amount, this.key);
  }
}
export { OrbitRoom, PolishHeat, PolishWidth, PolishFilter };
