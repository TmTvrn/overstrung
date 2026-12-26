/** The other instruments of the tour, for the score: one plucked note each. They are the piano's part played on whatever you are standing
    on, so everybody in the band has the same pitches to choose from. */
import { hz } from '../pitch.js';
import { seededRandom } from '../../shared/random.js';
import { mode, noise, level, tidy } from './modal.js';

/** One note: `at` is where along it the finger is, `slope` how fast the partials fall away, `t60` what each of them has. */
function plucked(midi, sr, { seconds, at, slope, stiff = 0, t60, shade = () => 1, seed }) {
  const rnd = seededRandom(seed + midi * 131);
  const out = new Float32Array(Math.floor(seconds * sr));
  const f0 = hz(midi);
  for (let n = 1; n < 60; n++) {
    const f = n * f0 * Math.sqrt(1 + stiff * n * n);
    if (f > Math.min(sr * 0.45, 13000)) break;
    const a = (Math.sin(Math.PI * n * at) / n ** slope) * (0.85 + rnd() * 0.3) * shade(f, n);
    // Up and down, and from side to side: the one gives itself to the box, and the other lasts.
    mode(out, sr, f, a, t60(f), 0, rnd() * 0.6);
    mode(out, sr, f * (1 + 0.0004 * (rnd() + 0.3)), a * 0.35, t60(f) * 1.9, 0, rnd() * 0.6);
  }
  return { out, rnd };
}
const box = (out, sr, modes) => modes.forEach(([f, a, t]) => mode(out, sr, f, a, t));

/** Nylon under the flat of a thumb, over a little box. */
function nylon(midi, sr) {
  const long = 2.2 * 2 ** (-(midi - 40) / 30);
  const { out, rnd } = plucked(midi, sr, {
    seconds: Math.max(0.9, Math.min(3.2, long * 1.3)),
    at: 0.27,
    slope: 1.25,
    t60: f => 1 / (1 / long + (f / 1000) ** 1.2 * 0.95),
    shade: f => f / (f + 60) / (1 + (f / 3600) ** 2),
    seed: 5,
  });
  level(out, 0.8);
  box(out, sr, [
    [196, 0.12, 0.16],
    [388, 0.08, 0.11],
    [560, 0.05, 0.08],
  ]);
  noise(out, sr, rnd, { len: 0.02, amp: 0.1, lo: 250, hi: 2600 });
  return tidy(level(out, 0.85), sr, 0.2);
}
/** Silk, a plectrum the size of a fan, and the skin it lands on. The buzz comes in after the note and outlasts the snap. */
function silk(midi, sr) {
  const long = 1.5 * 2 ** (-(midi - 40) / 34);
  const { out, rnd } = plucked(midi, sr, {
    seconds: Math.max(0.8, Math.min(2.4, long * 1.4)),
    at: 0.09,
    slope: 0.72,
    stiff: 2e-5,
    t60: f => 1 / (1 / long + (f / 1000) ** 1.1 * 0.5),
    shade: f => (f / (f + 130)) * (1 + 0.9 / (1 + ((f - 2300) / 900) ** 2)),
    seed: 9,
  });
  const f0 = hz(midi);
  for (let n = 5; n < 26; n++) mode(out, sr, n * f0 * (1 + 0.0009 * n), 0.028, long * 0.7, 0.012 + n * 0.0015, n);
  level(out, 0.8);
  box(out, sr, [
    [228, 0.34, 0.07],
    [402, 0.2, 0.05],
    [655, 0.1, 0.04],
  ]);
  noise(out, sr, rnd, { len: 0.018, amp: 0.42, lo: 700, hi: 7000 });
  return tidy(level(out, 0.85), sr, 0.16);
}
/** Steel over a magnet, a small amplifier turned up a little far, and its trembling. */
function electric(midi, sr) {
  const long = 6 * 2 ** (-(midi - 40) / 28);
  const { out, rnd } = plucked(midi, sr, {
    seconds: Math.max(1.4, Math.min(4.6, long)),
    at: 0.17,
    slope: 0.95,
    stiff: 5e-5,
    t60: f => 1 / (1 / long + (f / 1000) ** 1.2 * 0.3),
    shade: (f, n) => (0.25 + Math.abs(Math.sin(Math.PI * n * 0.215))) / (1 + (f / 3100) ** 4),
    seed: 13,
  });
  level(out, 0.9);
  noise(out, sr, rnd, { len: 0.006, amp: 0.12, lo: 600, hi: 3000 });
  for (let i = 0; i < out.length; i++) {
    const x = out[i] * 1.9 + 0.22; // leaning, so that it warms before it bites
    const wave = 1 - 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * 5.3 * i) / sr)) * Math.min(1, i / (0.12 * sr));
    out[i] = (Math.tanh(x) - Math.tanh(0.22)) * wave;
  }
  return tidy(level(out, 0.85), sr, 0.3);
}
/** In the order of the tour, after the piano. */
export const PLUCKED = [nylon, silk, electric];
