/** Wire: one piano note, a string under load, a bowed one, a coin dragged along a winding, and the whole instrument ringing in sympathy. */
import { hz } from '../pitch.js';
import { seededRandom } from '../../shared/random.js';
import { mode, noise, level, tidy, struck, MODES } from './modal.js';

// How stiff a piano's wire is, by note: partial n sits at n f0 sqrt(1 + B n^2). Lowest near the wound-bass break, rising steeply in the treble.
export const stiffness = midi => (midi < 45 ? 3.2e-4 - (midi - 26) * 9e-6 : 1.5e-4 * Math.exp((midi - 45) * 0.075));

// One piano note. `felt` 0 is a wire hook letting go, 1 is a soft old hammer. Two or three strings share the note, a hair apart in
// pitch and unequal in how fast they give up their energy: that is the slow beating, and the fast-then-slow decay.
export function piano(midi, sr, { felt = 0, seconds = 5, seed = midi } = {}) {
  const rnd = seededRandom(seed * 7919 + 13),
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
/** A loop of wire under rising load, bowed by its own friction. Seamless because it holds whole cycles. */
export function strain(sr) {
  const rnd = seededRandom(45),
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
}
/** Being hit: four of the lowest notes at once, too close together, and the iron they hang on. */
export function slap(sr) {
  const out = new Float32Array((sr * 1.6) | 0);
  for (const m of [26, 27, 32, 33]) {
    const p = piano(m, sr, { felt: 1, seconds: 1.6 });
    for (let i = 0; i < out.length; i++) out[i] += p[i] * 0.4;
  }
  const k = struck(sr, 0.8, 120, [{ f: 560, modes: MODES.iron, hit: [2, 0.02, 300, 5000] }]);
  for (let i = 0; i < k.length; i++) out[i] += k[i] * 0.8;
  return tidy(level(out, 0.95), sr, 0.4);
}
/** A coin drawn up a copper-wound bass string: each winding is a click, each click rings the string. */
export function scrape(sr) {
  const rnd = seededRandom(121),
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
}
/** The room is the piano itself: a short, dense wooden box, then every undamped string in the key singing back what it heard. Playing
    through it costs by its length and its channels, so it is cut in two where nobody can hear the join: the wood, short and in stereo,
    and the strings after it, a hum with no place, long and in mono. */
export const ROOM_CROSSOVER = 0.2; // seconds in that the strings begin to take over
const CROSS = 0.16; // and how long that takes
const RING = 2.1;
const GAIN = 3540; // over the sample rate: as loud as a convolver left to judge the whole of it for itself
function resonance(sr, channels) {
  const rnd = seededRandom(200);
  return Array.from({ length: channels }, () => {
    const out = new Float32Array((sr * (channels > 1 ? 0.55 : RING)) | 0);
    for (let i = 0; i < 90; i++) {
      const f = 70 * (1 + i * 0.31) * (0.96 + rnd() * 0.08);
      const amp = 0.05 * (rnd() - 0.5) * 2;
      mode(out, sr, f, amp, 0.32 / (1 + i * 0.035) + 0.05, 0.002 + rnd() * 0.012, rnd() * 6.28);
    }
    noise(out, sr, rnd, { at: 0.004, len: 0.5, amp: 0.28, lo: 120, hi: 3800, attack: 0.004, curve: 5 });
    for (let o = 0; o < 5; o++)
      for (const s of [0, 3, 5, 7, 10])
        for (let k = 1; k < 5; k++) {
          const f = hz(26 + o * 12 + s) * k * (1 + (rnd() - 0.5) * 0.0012);
          const amp = (0.011 * (rnd() - 0.5) * 2) / Math.sqrt(k);
          if (f < 5000) mode(out, sr, f, amp, 4.6 / (1 + f / 900), 0.01 + rnd() * 0.05, rnd() * 6.28);
        }
    return out;
  });
}
export function box(sr) {
  const from = (ROOM_CROSSOVER * sr) | 0;
  const long = (CROSS * sr) | 0;
  return resonance(sr, 2).map(out =>
    tidy(
      out.slice(0, from + long).map(v => (v * GAIN) / sr),
      sr,
      CROSS,
    ),
  );
}
export function hum(sr) {
  const [out] = resonance(sr, 1);
  const cross = CROSS * sr;
  return [
    tidy(
      out.slice((ROOM_CROSSOVER * sr) | 0).map((v, i) => (v * GAIN * Math.min(1, i / cross)) / sr),
      sr,
      0.6,
    ),
  ];
}
/** The lowest strings bowed, for the score to lean on: a loop of whole cycles at D2, slowly beating. Most of it is overtones, so a
    small speaker that can't move that much air still suggests the note. */
export function bowed(sr) {
  const LONG = 4;
  const rnd = seededRandom(47);
  const out = new Float32Array(sr * LONG);
  for (let k = 1; k < 14; k++)
    for (const beat of [-1, 0, 1]) {
      const f = 73.5 * k + (beat * Math.ceil(k / 2)) / LONG;
      const w = (2 * Math.PI * f) / sr;
      const a = ((beat ? 0.4 : 1) / k ** 0.8) * (1 / (1 + (f / 620) ** 2));
      const p = rnd() * 6.28;
      for (let i = 0; i < out.length; i++) out[i] += a * Math.sin(w * i + p);
    }
  return level(out, 0.6);
}
