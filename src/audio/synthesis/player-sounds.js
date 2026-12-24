/** Your own sounds: the reel, the hooks, the string cut, let go, caught and drawn, and your feet. Each returns mono samples. */
import { seededRandom } from '../../shared/random.js';
import { mode, noise, level, tidy, struck, MODES } from './modal.js';
import { piano } from './string-sounds.js';

export const PLAYER_SOUNDS = {
  // Wire running off the reel: a pawl clicking faster and faster over the hiss of drawn copper.
  zip(sr) {
    const rnd = seededRandom(11),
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
    const rnd = seededRandom(31),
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
    const rnd = seededRandom(33),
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
  step: sr =>
    struck(sr, 0.12, 89, [
      { f: 760, modes: MODES.spruce, hit: [0.6, 0.004, 1000, 6000] },
      { f: 3900, amp: 0.2, modes: MODES.pin },
    ]),
  air(sr) {
    const out = new Float32Array((sr * 0.4) | 0);
    noise(out, sr, seededRandom(131), { len: 0.38, amp: 1, lo: 250, hi: 1700, attack: 0.07, curve: 2 });
    return level(out, 0.7);
  },
  /** A card swung in on its wire: stiff paper bending, then the edge of it. */
  card(sr) {
    const rnd = seededRandom(141);
    const out = new Float32Array((sr * 0.45) | 0);
    noise(out, sr, rnd, { len: 0.3, amp: 0.7, lo: 500, hi: 3600, attack: 0.07, curve: 2.2 });
    for (let t = 0.06; t < 0.24; t += 0.012 + rnd() * 0.03) mode(out, sr, 700 + rnd() * 1500, 0.14 * rnd(), 0.014, t);
    return tidy(level(out, 0.6), sr, 0.08);
  },
  /** A rubber stamp brought down on it. */
  stamp: sr =>
    struck(sr, 0.4, 142, [
      { f: 92, amp: 1.2, modes: MODES.walnut, hit: [1.5, 0.02, 90, 1400] },
      { f: 340, amp: 0.5, modes: MODES.spruce },
      { at: 0.07, f: 420, amp: 0.12, modes: MODES.spruce, hit: [0.5, 0.02, 900, 4000] },
    ]),
};
