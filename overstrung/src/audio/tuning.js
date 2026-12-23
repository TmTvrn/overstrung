// Everything in the piano belongs to D minor pentatonic (core.js cuts its strings to the same scale), so whatever the
// player leaves standing sounds right together, and right over the score.
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const STEPS = [0, 3, 5, 7, 10];
/** The k-th scale note above a note already in the scale. */
export function above(midi, k) {
  let n = midi;
  while (k > 0) {
    n++;
    if (STEPS.includes((((n - 38) % 12) + 12) % 12)) k--;
  }
  return n;
}
