// Everything in the piano belongs to D minor pentatonic, so any strings the player leaves standing sound right together,
// and right over the score. Length sets pitch as on a real string: half the length, an octave up.
export const KEY = 38;                       // D2, the longest string the floor allows
const STEPS = [0, 3, 5, 7, 10];              // D F G A C
export const snap = midi => {
  let best = KEY, far = 1e9;
  for (let o = -2; o < 6; o++) for (const s of STEPS) { const n = KEY + o * 12 + s, d = Math.abs(n - midi); if (d < far) { far = d; best = n; } }
  return best;
};
export const noteFor = length => snap(Math.min(86, KEY + 12 * Math.log2(24 / Math.max(1, length))));
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
