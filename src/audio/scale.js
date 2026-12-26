import { FLOOR } from '../shared/arena.js';
export { hz } from './pitch.js';

/** Every instrument has a scale (the rules cut their strings to it, and the score keeps to it), so whatever the player leaves standing
    sounds right together, and right over the score. */
/** The outermost strings there are recordings of. */
export const LOWEST = 26;
export const HIGHEST = 98;

/** The k-th scale note above a note already in the scale. */
export function above(midi, k) {
  let n = midi;
  while (k > 0) {
    n++;
    if (FLOOR.steps.includes((((n - 38) % 12) + 12) % 12)) k--;
  }
  return n;
}
