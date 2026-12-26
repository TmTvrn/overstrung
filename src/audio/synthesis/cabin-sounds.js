/** Three things only the last night needs: the two breaths a wooden bird is made of, the coil that a clock strikes, and a boot in new snow. */
import { hz } from '../pitch.js';
import { seededRandom } from '../../shared/random.js';
import { mode, noise, level, tidy } from './modal.js';

/** A stopped wooden pipe with a small bellows under it. Its higher note, F sharp; the lower one is the same pipe with the lid down. */
function pipe(sr) {
  const long = 0.36;
  const out = new Float32Array(Math.floor((long + 0.14) * sr));
  const rnd = seededRandom(23);
  const f0 = hz(78);
  let turn = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    // The bellows arrive a shade flat and leave a good deal flatter.
    const sag = -0.03 * Math.exp(-t * 60) - (t > long ? (t - long) * 0.35 : 0);
    turn += (2 * Math.PI * f0 * (1 + sag)) / sr;
    const blown = Math.min(1, t / 0.022) * (t < long ? 1 - 0.18 * (t / long) : 0.82 * Math.exp(-(t - long) * 42));
    out[i] =
      (Math.sin(turn) + 0.05 * Math.sin(2 * turn) + 0.17 * Math.sin(3 * turn) + 0.04 * Math.sin(5 * turn)) * blown;
  }
  level(out, 0.7);
  noise(out, sr, rnd, { len: long, amp: 0.05, lo: 1200, hi: 5200, attack: 0.012, curve: 0.6 });
  noise(out, sr, rnd, { len: 0.03, amp: 0.16, lo: 900, hi: 3600 });
  return tidy(level(out, 0.8), sr, 0.03);
}
/** A yard of flat steel, wound into a snail and screwed to a box. It has a great many notes and is not sure which of them is its own. */
function gong(sr) {
  const out = new Float32Array(Math.floor(4.2 * sr));
  const rnd = seededRandom(31);
  const f0 = 98;
  [
    [1, 0.5, 3.6],
    [2.02, 0.75, 3.9],
    [2.97, 0.5, 3],
    [4.09, 0.55, 2.5],
    [5.33, 0.4, 2],
    [6.74, 0.3, 1.5],
    [8.41, 0.25, 1.1],
    [10.3, 0.2, 0.8],
    [13.1, 0.16, 0.55],
    [17.2, 0.12, 0.35],
  ].forEach(([n, a, t]) => {
    mode(out, sr, n * f0, a, t, 0, rnd() * 6);
    mode(out, sr, n * f0 * 1.004, a * 0.7, t * 0.9, 0, rnd() * 6); // a coil is never quite round
  });
  noise(out, sr, rnd, { len: 0.03, amp: 0.4, lo: 300, hi: 3200 });
  [140, 233].forEach(f => mode(out, sr, f, 0.5, 0.18)); // the box
  return tidy(level(out, 0.85), sr, 0.5);
}
/** Snow, packed under something: a squeak made of a hundred little ones. */
function crunch(sr) {
  const out = new Float32Array(Math.floor(0.24 * sr));
  const rnd = seededRandom(37);
  for (let i = 0; i < 46; i++) {
    const at = 0.17 * rnd() ** 1.2;
    noise(out, sr, rnd, {
      at,
      len: 0.006 + rnd() * 0.022,
      amp: 0.3 + 0.5 * rnd(),
      lo: 500 + rnd() * 900,
      hi: 2400 + rnd() * 3800,
    });
  }
  mode(out, sr, 120, 0.12, 0.09);
  return tidy(level(out, 0.8), sr, 0.03);
}
export const CABIN_SOUNDS = { pipe, gong, crunch };
