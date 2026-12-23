// Recordings made from arithmetic. Each function returns mono samples; bank.js turns them into AudioBuffers once.
// Nearly everything here is modal synthesis: a struck or plucked object is a set of damped sine modes, and what tells
// the ear "steel", "walnut" or "wire" is how those modes are spaced and how fast each one dies.
import { hz } from './tuning.js';

export function chance(seed) {
  // small seeded generator, so a film renders the same twice
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Add one damped mode: amp * sin(2 pi f t + ph) * e^(-6.91 t / t60), by a two-multiply recursion, stopped once inaudible.
export function mode(out, sr, f, amp, t60, at = 0, ph = 0) {
  if (f > sr * 0.45 || f < 15 || Math.abs(amp) < 1e-6) return;
  const w = (2 * Math.PI * f) / sr,
    r = Math.exp(-6.91 / (t60 * sr)),
    c = 2 * r * Math.cos(w),
    r2 = r * r,
    i0 = Math.floor(at * sr);
  const last = Math.min(
    out.length,
    i0 + Math.floor(t60 * sr * Math.min(1.4, Math.max(0.1, Math.log10(Math.abs(amp) / 2e-6) / 3))),
  );
  let a = (amp * Math.sin(ph - w)) / r,
    b = (amp * Math.sin(ph - 2 * w)) / r2;
  for (let i = i0; i < last; i++) {
    const y = c * a - r2 * b;
    out[i] += y;
    b = a;
    a = y;
  }
}
export function noise(out, sr, rnd, { at = 0, len, amp, lo = 20, hi = 20000, attack = 0.0005, curve = 3 }) {
  const i0 = Math.floor(at * sr),
    n = Math.min(out.length - i0, Math.floor(len * sr)),
    kl = 1 - Math.exp((-2 * Math.PI * hi) / sr),
    kh = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  let l = 0,
    l2 = 0,
    h = 0;
  for (let i = 0; i < n; i++) {
    l += (rnd() * 2 - 1 - l) * kl;
    l2 += (l - l2) * kl;
    h += (l2 - h) * kh;
    const t = i / n;
    out[i0 + i] += (l2 - h) * amp * Math.min(1, i / (attack * sr)) * (1 - t) ** curve;
  }
}
export function level(out, peak) {
  let m = 0;
  for (const v of out) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < out.length; i++) out[i] *= peak / m;
  return out;
}
export function tidy(out, sr, fade = 0.02) {
  const n = Math.min(out.length, Math.floor(fade * sr));
  for (let i = 0; i < n; i++) out[out.length - 1 - i] *= i / n;
  return out;
}

// How stiff a piano's wire is, by note: partial n sits at n f0 sqrt(1 + B n^2). Lowest near the wound-bass break, rising steeply in the treble.
export const stiffness = midi => (midi < 45 ? 3.2e-4 - (midi - 26) * 9e-6 : 1.5e-4 * Math.exp((midi - 45) * 0.075));

// One piano note. `felt` 0 is a wire hook letting go, 1 is a soft old hammer. Two or three strings share the note, a hair apart in
// pitch and unequal in how fast they give up their energy: that is the slow beating, and the fast-then-slow decay.
export function piano(midi, sr, { felt = 0, seconds = 5, seed = midi } = {}) {
  const rnd = chance(seed * 7919 + 13),
    out = new Float32Array(Math.floor(seconds * sr)),
    B = stiffness(midi),
    f0 = hz(midi) / Math.sqrt(1 + B);
  const strings =
    midi < 32
      ? [
          [0, 1, 1],
          [0.55, 0.6, 1.5],
        ]
      : [
          [0, 1, 1],
          [0.7, 0.62, 1.7],
          [-0.5, 0.45, 0.72],
        ]; // cents, amount, decay stretch
  const where = 0.118 + rnd() * 0.012,
    t1 = 13 * 2 ** (-(midi - 28) / 19); // T60 of the fundamental: about 13 s at the bottom, 1.5 s up top
  const top = felt ? 900 + hz(midi) * 5 : 1e5;
  for (let n = 1; n < 90; n++) {
    const f = n * f0 * Math.sqrt(1 + B * n * n);
    if (f > Math.min(sr * 0.45, 15000)) break;
    let a = (Math.sin(n * Math.PI * where) / n ** (felt ? 0.75 : 0.62)) * (0.82 + rnd() * 0.36);
    a *= f / (f + (midi < 45 ? 75 : 40)); // the soundboard cannot radiate the deepest fundamentals
    a *= 1 / (1 + (f / (felt ? top : 7600)) ** 2);
    const t60 = 1 / (1 / t1 + (f / 1000) ** 1.35 * 0.13);
    for (const [cents, amt, long] of strings)
      mode(out, sr, f * 2 ** ((cents * (0.85 + rnd() * 0.3)) / 1200), a * amt, t60 * long, 0, rnd() * 0.5);
  }
  level(out, 0.8);
  if (midi < 52 && !felt) for (const k of [13.4, 17.9, 23.1]) mode(out, sr, f0 * k, 0.05, 0.35); // the clang along the wire
  if (felt) {
    for (const [f, a] of [
      [92, 0.1],
      [171, 0.07],
      [263, 0.05],
      [410, 0.025],
    ])
      mode(out, sr, f, a, 0.11);
    noise(out, sr, rnd, { len: 0.03, amp: 0.1, lo: 80, hi: 900 });
  } else noise(out, sr, rnd, { len: 0.012, amp: 0.35, lo: 900, hi: 8000 }); // the hook leaving the wire
  for (let i = 0, n = Math.floor(sr * (felt ? 0.003 : 0.0006)); i < n; i++) out[i] *= i / n;
  return tidy(level(out, 0.9), sr, 0.4);
}

// A struck thing: modes as [ratio, amount, T60] over a base pitch, plus the tick of contact.
export function struck(sr, seconds, seed, parts) {
  const rnd = chance(seed),
    out = new Float32Array(Math.floor(seconds * sr));
  for (const p of parts) {
    const { at = 0, amp = 1, f, modes, hit } = p;
    for (const [r, a, t] of modes) mode(out, sr, f * r * (0.99 + rnd() * 0.02), a * amp, t, at, rnd() * 0.6);
    if (hit) noise(out, sr, rnd, { at, amp: hit[0] * amp, len: hit[1], lo: hit[2], hi: hit[3] });
  }
  return tidy(level(out, 0.9), sr);
}
export const MODES = {
  spruce: [
    [1, 1, 0.13],
    [1.62, 0.8, 0.1],
    [2.41, 0.6, 0.075],
    [3.3, 0.42, 0.05],
    [4.9, 0.25, 0.03],
    [7.3, 0.12, 0.02],
  ],
  walnut: [
    [1, 1, 0.09],
    [2.2, 0.7, 0.06],
    [3.7, 0.5, 0.045],
    [5.9, 0.3, 0.03],
    [8.8, 0.2, 0.02],
  ],
  iron: [
    [1, 0.7, 0.5],
    [2.76, 1, 0.42],
    [4.1, 0.5, 0.36],
    [5.4, 0.7, 0.26],
    [8.93, 0.4, 0.15],
    [11.2, 0.2, 0.1],
  ],
  steel: [
    [1, 0.8, 0.9],
    [2.76, 1, 0.75],
    [5.4, 0.7, 0.5],
    [8.93, 0.5, 0.3],
    [13.3, 0.25, 0.16],
  ],
  silver: [
    [1, 1, 0.34],
    [1.52, 0.5, 0.3],
    [2.7, 0.8, 0.22],
    [4.3, 0.45, 0.14],
    [6.1, 0.25, 0.09],
  ],
  glass: [
    [1, 1, 0.16],
    [1.47, 0.55, 0.12],
    [2.31, 0.6, 0.08],
    [3.4, 0.3, 0.05],
  ],
  pin: [
    [1, 1, 0.12],
    [2.76, 0.7, 0.08],
    [5.4, 0.3, 0.04],
  ],
};

export const foley = {
  // Wire running off the reel: a pawl clicking faster and faster over the hiss of drawn copper.
  zip(sr) {
    const rnd = chance(11),
      out = new Float32Array((sr * 0.6) | 0);
    let ph = 0,
      l = 0,
      h = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr,
        rate = 70 + 520 * Math.min(1, t / 0.28),
        was = ph;
      ph += rate / sr;
      if ((ph | 0) !== (was | 0)) mode(out, sr, 2900 + rnd() * 500, 0.22 + rnd() * 0.1, 0.014, t);
      const k = 0.25 + 0.4 * Math.min(1, t / 0.3);
      l += (rnd() * 2 - 1 - l) * k;
      h += (l - h) * 0.2;
      out[i] += (l - h) * 0.5 * Math.min(1, t / 0.02) * (0.75 + 0.25 * Math.sin(ph * 6.283));
    }
    return tidy(level(out, 0.8), sr, 0.08);
  },
  biteWood: sr =>
    struck(sr, 0.4, 21, [
      { f: 310, modes: MODES.spruce, hit: [1.6, 0.012, 600, 5000] },
      { f: 3400, amp: 0.25, modes: MODES.pin },
      { at: 0.017, f: 520, amp: 0.4, modes: MODES.spruce, hit: [0.8, 0.02, 1200, 7000] },
    ]),
  biteIron: sr =>
    struck(sr, 0.7, 22, [
      { f: 640, modes: MODES.iron, hit: [1.4, 0.006, 1500, 9000] },
      { at: 0.021, amp: 0.35, f: 980, modes: MODES.iron },
    ]),

  // A cut string: the snap, then the coil whipping free. Its partials slide down unevenly while it rattles against its neighbours.
  spang(sr) {
    const rnd = chance(31),
      out = new Float32Array((sr * 1.5) | 0),
      ph = [],
      fs = [197, 431, 743, 1187, 1693, 2411, 3307, 4603];
    fs.forEach(() => ph.push(rnd() * 6.28));
    for (let i = 0; i < out.length; i++) {
      const t = i / sr,
        drop = 0.42 + 0.58 * Math.exp(-t * 5.5),
        flap = 1 + 0.035 * Math.sin(6.283 * (31 * t - 9 * t * t)) * Math.exp(-t * 2);
      let y = 0;
      for (let k = 0; k < fs.length; k++) {
        ph[k] += (6.283 * fs[k] * drop * flap * (1 + k * 0.012 * t)) / sr;
        y +=
          Math.sin(ph[k] + 1.6 * Math.sin(ph[(k + 3) % 8] * 0.5) * Math.exp(-t * 9)) *
          Math.exp(-t * (2.6 + k * 0.75)) *
          (k < 2 ? 0.5 : 1);
      }
      out[i] = y * 0.14;
    }
    noise(out, sr, rnd, { len: 0.02, amp: 1.6, lo: 900, hi: 12000 });
    for (let t = 0.05, gap = 0.018; t < 1.1; t += gap, gap *= 1.13)
      mode(out, sr, 2100 + rnd() * 2600, 0.32 * Math.exp(-t * 2.6), 0.05, t);
    return tidy(level(out, 0.9), sr, 0.2);
  },
  whip(sr) {
    // an old string let go on purpose: a soft slither, no violence
    const rnd = chance(33),
      out = new Float32Array((sr * 0.7) | 0);
    for (let t = 0, gap = 0.012; t < 0.6; t += gap, gap *= 1.12)
      mode(out, sr, 1500 + rnd() * 1700, 0.5 * Math.exp(-t * 5), 0.045, t);
    noise(out, sr, rnd, { len: 0.4, amp: 0.4, lo: 1200, hi: 5000, attack: 0.03 });
    return tidy(level(out, 0.7), sr);
  },
  thup(sr) {
    // shot sinking into a slack string
    const out = piano(41, sr, { felt: 1, seconds: 0.5, seed: 5 });
    for (let i = 0; i < out.length; i++) out[i] *= Math.exp((-i / sr) * 13);
    return tidy(level(out, 0.9), sr, 0.1);
  },
  creak(sr, seed) {
    // one stick-slip of wire on a wooden bridge
    const f = 420 + seed * 95;
    return struck(sr, 0.09, 40 + seed, [
      {
        f,
        modes: [
          [1, 1, 0.05],
          [2.13, 0.8, 0.035],
          [3.4, 0.5, 0.025],
          [5.2, 0.3, 0.015],
        ],
        hit: [0.5, 0.005, 1000, 6000],
      },
    ]);
  },
  strain(sr) {
    // a loop of wire under rising load, bowed by its own friction; seamless because it holds whole cycles
    const rnd = chance(45),
      n = (sr * 2) | 0,
      out = new Float32Array(n);
    for (let k = 1; k < 26; k++)
      for (let j = -2; j <= 2; j++) {
        const f = 110 * k + j * 0.5 * k,
          a = (j ? 0.3 / Math.abs(j) : 1) / k ** 0.9,
          p = rnd() * 6.28;
        if (Math.abs(f * 2 - Math.round(f * 2)) > 1e-6) continue;
        const w = (6.283185307 * f) / sr;
        for (let i = 0; i < n; i++) out[i] += a * Math.sin(w * i + p);
      }
    return level(out, 0.7);
  },
  knock: sr =>
    struck(sr, 0.6, 51, [
      {
        f: 98,
        modes: [
          [1, 1, 0.32],
          [1.74, 0.8, 0.22],
          [2.63, 0.55, 0.16],
          [4.2, 0.4, 0.09],
          [6.6, 0.2, 0.05],
        ],
        hit: [0.8, 0.02, 80, 1200],
      },
    ]),
  thump: sr =>
    struck(sr, 0.7, 52, [
      {
        f: 56,
        modes: [
          [1, 1, 0.38],
          [1.9, 0.65, 0.2],
          [3.1, 0.4, 0.11],
          [5.2, 0.18, 0.06],
        ],
        hit: [0.35, 0.03, 40, 400],
      },
    ]),
  lead(sr, seed) {
    return struck(sr, 0.3, 60 + seed, [
      { f: 390 + seed * 70, modes: MODES.spruce, hit: [0.9, 0.006, 400, 3500] },
      { at: 0.055 + seed * 0.01, amp: 0.28, f: 460, modes: MODES.spruce },
      { at: 0.09 + seed * 0.012, amp: 0.12, f: 500, modes: MODES.spruce },
    ]);
  },
  glass(sr, seed) {
    return struck(sr, 0.4, 70 + seed, [
      { f: 2250 + seed * 180, modes: MODES.glass, hit: [0.8, 0.004, 2000, 12000] },
      { f: 240, amp: 0.8, modes: MODES.spruce },
    ]);
  },
  pin(sr, seed) {
    return struck(sr, 0.12, 80 + seed, [
      { f: 2500 + seed * 370, modes: MODES.pin, hit: [0.5, 0.003, 2500, 12000] },
      { f: 900 + seed * 60, amp: 0.45, modes: MODES.spruce },
    ]);
  },
  step: sr =>
    struck(sr, 0.12, 89, [
      { f: 760, modes: MODES.spruce, hit: [0.6, 0.004, 1000, 6000] },
      { f: 3900, amp: 0.2, modes: MODES.pin },
    ]),
  thimble: sr =>
    struck(sr, 0.6, 90, [
      { f: 1320, modes: MODES.silver, hit: [1, 0.005, 1500, 9000] },
      { f: 330, amp: 0.4, modes: MODES.spruce },
    ]),
  spit: sr =>
    struck(sr, 0.35, 91, [
      {
        f: 610,
        modes: [
          [1, 1, 0.07],
          [2.1, 0.5, 0.05],
          [3.9, 0.5, 0.09],
        ],
        hit: [1.6, 0.03, 300, 3500],
      },
      { f: 1500, amp: 0.4, modes: MODES.silver },
    ]),
  shear: sr => struck(sr, 0.9, 92, [{ f: 1040, modes: MODES.steel, hit: [1, 0.005, 1500, 10000] }]),
  blades(sr) {
    // the long hiss of an edge along an edge
    const rnd = chance(93),
      out = new Float32Array((sr * 0.42) | 0);
    noise(out, sr, rnd, { len: 0.4, amp: 1.2, lo: 2600, hi: 9000, attack: 0.12, curve: 1.2 });
    for (let t = 0.02; t < 0.34; t += 0.004 + rnd() * 0.007)
      mode(out, sr, 3100 + t * 3800 + rnd() * 300, 0.12 * rnd(), 0.05, t);
    return tidy(level(out, 0.8), sr);
  },
  snip(sr) {
    const out = struck(sr, 0.7, 94, [
      { at: 0.075, f: 1180, modes: MODES.steel, hit: [2, 0.008, 1500, 12000] },
      { at: 0.075, f: 190, amp: 0.5, modes: MODES.spruce },
    ]);
    noise(out, sr, chance(95), { len: 0.08, amp: 0.45, lo: 3000, hi: 10000, attack: 0.05, curve: 0.5 });
    return tidy(level(out, 0.9), sr);
  },
  tick: sr =>
    struck(sr, 0.45, 96, [
      { f: 1180, modes: MODES.walnut, hit: [1.2, 0.004, 1200, 8000] },
      { f: 2650, amp: 0.35, modes: MODES.pin },
      { f: 210, amp: 0.8, modes: MODES.walnut },
      { at: 0.024, f: 1900, amp: 0.3, modes: MODES.walnut },
    ]),
  tock: sr =>
    struck(sr, 0.45, 97, [
      { f: 830, modes: MODES.walnut, hit: [1.2, 0.004, 900, 6000] },
      { f: 1980, amp: 0.3, modes: MODES.pin },
      { f: 158, amp: 1, modes: MODES.walnut },
      { at: 0.028, f: 1400, amp: 0.3, modes: MODES.walnut },
    ]),
  clunk: sr =>
    struck(sr, 1.1, 98, [
      { f: 330, modes: MODES.iron, hit: [1.5, 0.012, 300, 6000] },
      {
        f: 74,
        amp: 1.2,
        modes: [
          [1, 1, 0.4],
          [1.9, 0.6, 0.2],
        ],
      },
      { at: 0.06, amp: 0.5, f: 520, modes: MODES.iron },
      { at: 0.13, amp: 0.25, f: 610, modes: MODES.iron },
    ]),
  slab: sr =>
    struck(sr, 0.9, 103, [
      {
        f: 128,
        amp: 1.3,
        modes: [
          [1, 1, 0.22],
          [1.7, 0.8, 0.15],
          [2.9, 0.6, 0.1],
          [4.6, 0.4, 0.06],
        ],
        hit: [3, 0.022, 200, 6000],
      },
      { at: 0.012, f: 410, amp: 0.7, modes: MODES.walnut },
      { at: 0.12, amp: 0.4, f: 150, modes: MODES.walnut, hit: [2, 0.015, 300, 5000] },
      { at: 0.185, amp: 0.2, f: 165, modes: MODES.walnut, hit: [2, 0.012, 300, 5000] },
    ]), // a loose walnut panel, flat on the floor
  crack(sr) {
    // dry walnut splitting along the grain
    const rnd = chance(99),
      parts = [];
    for (let t = 0, g = 0.004; t < 0.42; t += g * (0.4 + rnd() * 1.6), g *= 1.17)
      parts.push({
        at: t,
        amp: t ? 0.75 * Math.exp(-t * 5) : 1,
        f: 240 + rnd() * 700,
        modes: MODES.walnut,
        hit: [2, 0.012, 500, 7000],
      });
    parts.push({
      f: 88,
      amp: 1.2,
      modes: [
        [1, 1, 0.3],
        [1.8, 0.7, 0.16],
      ],
    });
    return struck(sr, 0.9, 100, parts);
  },
  gears(sr) {
    // a mainspring letting go through its train of wheels
    const rnd = chance(101),
      parts = [];
    for (let t = 0, g = 0.013; t < 1.5; t += g, g *= 1.045)
      parts.push({
        at: t,
        amp: (0.35 + rnd() * 0.65) * Math.exp(-t * 1.2),
        f: 1700 + (parts.length % 4) * 210,
        modes: MODES.pin,
        hit: [0.4, 0.003, 2000, 9000],
      });
    return struck(sr, 1.8, 102, parts);
  },
  roll(sr, heavy) {
    // loops: a ball on grain. The bumps are fixed to the loop so its speed is the ball's.
    const rnd = chance(heavy ? 111 : 113),
      n = (sr * 2) | 0,
      long = new Float32Array((n + sr * 0.3) | 0),
      out = new Float32Array(n);
    for (let t = 0; t < 2; t += (heavy ? 0.012 : 0.02) * (0.3 + rnd() * 1.4))
      mode(long, sr, (heavy ? 130 : 420) * (1 + rnd() * 1.6), 0.2 + rnd() * 0.5, heavy ? 0.07 : 0.03, t, rnd());
    if (heavy) for (let t = 0; t < 2; t += 0.18 + rnd() * 0.2) mode(long, sr, 2300 + rnd() * 300, 0.12, 0.05, t);
    for (let i = 0; i < long.length; i++) out[i % n] += long[i];
    return level(out, 0.7);
  },
  slap: sr => {
    const out = new Float32Array((sr * 1.6) | 0);
    for (const m of [26, 27, 32, 33]) {
      const p = piano(m, sr, { felt: 1, seconds: 1.6 });
      for (let i = 0; i < out.length; i++) out[i] += p[i] * 0.4;
    }
    const k = struck(sr, 0.8, 120, [{ f: 560, modes: MODES.iron, hit: [2, 0.02, 300, 5000] }]);
    for (let i = 0; i < k.length; i++) out[i] += k[i] * 0.8;
    return tidy(level(out, 0.95), sr, 0.4);
  },
  scrape(sr) {
    // a coin drawn up a copper-wound bass string: each winding is a click, each click rings the string
    const rnd = chance(121),
      out = new Float32Array((sr * 3.2) | 0);
    let ph = 0,
      l = 0;
    const tone = [55, 82.4, 146.8, 311, 587, 880, 1244].map(f => ({
      c: 2 * 0.9993 * Math.cos((6.283 * f) / sr),
      a: 0,
      b: 0,
      g: 60 / (f + 60),
    }));
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length,
        was = ph;
      ph += (90 + 340 * t * t) / sr;
      const e = (ph | 0) !== (was | 0) ? 0.6 + rnd() * 0.8 : 0;
      l += ((rnd() * 2 - 1) * 0.1 + e - l) * 0.5;
      let y = l * 0.35;
      for (const m of tone) {
        const v = m.c * m.a - 0.9986 * m.b + l * 0.05;
        m.b = m.a;
        m.a = v;
        y += (v - m.b * 0.98) * m.g * 0.9;
      }
      out[i] = y * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 1.5;
    }
    return tidy(level(out, 0.8), sr, 0.3);
  },
  air(sr) {
    const out = new Float32Array((sr * 0.4) | 0);
    noise(out, sr, chance(131), { len: 0.38, amp: 1, lo: 250, hi: 1700, attack: 0.07, curve: 2 });
    return level(out, 0.7);
  },
};

// The room is the piano itself: a short, dense wooden box, then every undamped string in the key singing back what it heard.
export function resonance(sr) {
  const rnd = chance(200),
    n = (sr * 3.4) | 0,
    chans = [new Float32Array(n), new Float32Array(n)];
  for (const [c, out] of chans.entries()) {
    for (let i = 0; i < 90; i++)
      mode(
        out,
        sr,
        70 * (1 + i * 0.31) * (0.96 + rnd() * 0.08),
        0.05 * (rnd() - 0.5) * 2,
        0.32 / (1 + i * 0.035) + 0.05,
        0.002 + rnd() * 0.012,
        rnd() * 6.28,
      );
    noise(out, sr, rnd, { at: 0.004, len: 0.5, amp: 0.28, lo: 120, hi: 3800, attack: 0.004, curve: 5 });
    for (let o = 0; o < 5; o++)
      for (const s of [0, 3, 5, 7, 10])
        for (let k = 1; k < 5; k++) {
          const f = hz(26 + o * 12 + s) * k * (1 + (rnd() - 0.5) * 0.0012);
          if (f < 5000)
            mode(
              out,
              sr,
              f,
              (0.011 * (rnd() - 0.5) * 2) / Math.sqrt(k),
              4.6 / (1 + f / 900),
              0.01 + rnd() * 0.05,
              rnd() * 6.28,
            );
        }
    tidy(out, sr, 0.5);
  }
  return chans;
}
