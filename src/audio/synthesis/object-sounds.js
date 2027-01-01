/** The things lost in the piano, and the piano they knock against. Each returns mono samples. */
import { seededRandom } from '../../shared/random.js';
import { mode, noise, level, tidy, struck, MODES } from './modal.js';

export const OBJECT_SOUNDS = {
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
    const rnd = seededRandom(93),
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
    noise(out, sr, seededRandom(95), { len: 0.08, amp: 0.45, lo: 3000, hi: 10000, attack: 0.05, curve: 0.5 });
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
  /** A trap shutting for good: a long key going down on its felt, and its spring coming back after it. Shaped to a mechanism worked out in
      blood-sound (docs/strings/blood.md). It has no note, so it can go under any chord. */
  latch: sr =>
    struck(sr, 0.24, 103, [
      {
        at: 0.004,
        f: 78,
        modes: [
          [1, 1, 0.15],
          [2.3, 0.6, 0.08],
          [4.1, 0.55, 0.06],
          [7.6, 0.6, 0.035],
          [14.3, 0.4, 0.03],
        ],
        hit: [1.3, 0.03, 120, 2600],
      },
      {
        at: 0.079,
        amp: 1.1,
        f: 590,
        modes: [
          [1, 0.5, 0.05],
          [2.1, 0.4, 0.04],
          [3.4, 0.2, 0.03],
        ],
        hit: [1.6, 0.012, 200, 3000],
      },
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
    const rnd = seededRandom(99),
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
    const rnd = seededRandom(101),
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
};

/** Loops: a ball on grain. The bumps are fixed to the loop, so its speed is the ball's. */
export function roll(sr, heavy) {
  const rnd = seededRandom(heavy ? 111 : 113),
    n = (sr * 2) | 0,
    long = new Float32Array((n + sr * 0.3) | 0),
    out = new Float32Array(n);
  for (let t = 0; t < 2; t += (heavy ? 0.012 : 0.02) * (0.3 + rnd() * 1.4))
    mode(long, sr, (heavy ? 130 : 420) * (1 + rnd() * 1.6), 0.2 + rnd() * 0.5, heavy ? 0.07 : 0.03, t, rnd());
  if (heavy) for (let t = 0; t < 2; t += 0.18 + rnd() * 0.2) mode(long, sr, 2300 + rnd() * 300, 0.12, 0.05, t);
  for (let i = 0; i < long.length; i++) out[i % n] += long[i];
  return level(out, 0.7);
}
