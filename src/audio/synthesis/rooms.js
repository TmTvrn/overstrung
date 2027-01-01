/** The four places after the piano, as a clap in them would come back: a beach, a tea house, a van and a cabin. Each is a box with a
    floor, a ceiling and four walls. Every wall is a mirror, so what is heard is a great many copies of the sound, standing in the
    mirrors and the mirrors' mirrors, each later and duller than the one before; and then, where there are too many to count, noise
    dying away. Worked out from the size of them and what they are made of: nobody's recording of anywhere.

    The sizes and surfaces were first tried out in blood-sound's rooms, and these are held against those (docs/strings/blood.md). */
import { seededRandom } from '../../shared/random.js';
import { tidy } from './modal.js';

const SOUND = 343; // metres a second
const LOUD = 0.44; // what one ear hears of it all: as much as of the piano's own box (string-sounds.js), so the mix is the same everywhere

/* prettier-ignore */
const PLACES = [
  // `size` is across, deep and high in metres. `keeps`: what comes back off the left and right, front and back, floor and ceiling, for
  // low sounds and then high ones. `from` and `ears` are where you and it are, and `tail` how long the rest lasts and how much of it there is.
  { size: [60, 16, 40], keeps: [[0, 0], [0, 0], [0.74, 0.8], [0, 0], [0.8, 0.5], [0, 0]], from: [30.3, 10.2, 0.7], ears: [30, 8.8, 1.3, 0.4], long: 0.09, tail: [0.05, 0.12] },
  { size: [5.4, 3.6, 2.4], keeps: [[0.8, 0.88], [0.8, 0.88], [0.94, 0.95], [0.94, 0.95], [0.84, 0.66], [0.94, 0.95]], from: [2.2, 2.7, 0.5], ears: [2.7, 1.1, 1, 0.3], long: 0.18, tail: [0.3, 0.08] },
  { size: [2, 3.6, 2], keeps: [[0.75, 0.42], [0.75, 0.42], [0.92, 0.97], [0.75, 0.42], [0.75, 0.42], [0.75, 0.42]], from: [1.2, 2.4, 0.6], ears: [1, 1.3, 1.1, 0.25], long: 0.08, tail: [0.1, 0.05] },
  { size: [6, 4.6, 2.7], keeps: [[0.9, 0.88], [0.9, 0.88], [0.9, 0.88], [0.8, 0.66], [0.86, 0.62], [0.9, 0.88]], from: [3.4, 3.3, 1.4], ears: [3, 1.3, 1.4, 0.35], long: 0.22, tail: [0.4, 0.09] },
];
const DEEP = 3; // mirrors in mirrors

/** Where a thing at `x` stands in the mirrors at 0 and `l`, and how often each of the two was met on the way. */
function images(x, l) {
  const out = [];
  for (let n = -2; n <= 2; n++) {
    out.push([2 * n * l + x, Math.abs(n), Math.abs(n)]);
    out.push([2 * n * l - x, Math.abs(n - 1), Math.abs(n)]);
  }
  return out;
}

export const ROOMS = PLACES.map(({ size, keeps, from, ears, long, tail }, k) => sr => {
  const rnd = seededRandom(310 + k);
  const out = [0, 1].map(() => new Float32Array((long * sr) | 0));
  const [xs, ys, zs] = from.map((x, i) => images(x, size[i]));
  out.forEach((to, side) => {
    const ear = [ears[0] + (side - 0.5) * ears[3], ears[1], ears[2]];
    const first = Math.hypot(...ear.map((e, i) => e - from[i]));
    const low = new Float32Array(to.length);
    const high = new Float32Array(to.length);
    for (const x of xs)
      for (const y of ys)
        for (const z of zs) {
          const met = [x[1], x[2], y[1], y[2], z[1], z[2]];
          const times = met.reduce((a, b) => a + b);
          if (!times || times > DEEP) continue;
          const far = Math.hypot(x[0] - ear[0], y[0] - ear[1], z[0] - ear[2]);
          // Nothing is flat enough to send it all back at once: the further in the mirrors, the more it is out by.
          const at = ((far - first) / SOUND + 0.0004 * times * (rnd() - 0.5)) * sr;
          const i = Math.floor(at);
          if (i < 0 || i + 1 >= to.length) continue;
          const spread = first / far;
          const share = at - i;
          [low, high].forEach((band, b) => {
            const g = spread * met.reduce((a, n, w) => a * keeps[w][b] ** n, 1);
            band[i] += g * (1 - share);
            band[i + 1] += g * share;
          });
        }
    const gone = -6.91 / (tail[0] * sr);
    const dull = 1 - Math.exp((-2 * Math.PI * 900) / sr);
    let under = 0;
    let hum = 0;
    for (let i = 0; i < to.length; i++) {
      // the two bands meet at 900 Hz
      under += dull * (low[i] - high[i] - under);
      hum += 0.3 * (rnd() * 2 - 1 - hum);
      const late = tail[1] && Math.min(1, i / (0.02 * sr)) * tail[1] * hum * Math.exp(gone * i);
      to[i] = high[i] + under + late;
    }
    let all = 0;
    for (const v of to) all += v * v;
    for (let i = 0; i < to.length; i++) to[i] *= Math.sqrt((LOUD * LOUD) / all);
    tidy(to, sr, long / 4);
  });
  return out;
});
