// Every étude as whoever wrote it would play it. What the tests are run against, and what "Hear it" on the page plays.
import { step } from '../../sim/world.js';
import { Hands } from './hands.js';
export { Hands };
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';

export const COMPOSER = { ...piano, ...ukulele, ...shamisen, ...hollow, ...fiddle };

/** Plays a world to its end, or as long as there is patience for. `see(W)` is called after every tick; `late`: seconds before they begin. */
export function perform(W, play = COMPOSER[W.etude.id], see = null, { patience = 90, late = 0 } = {}) {
  const hands = new Hands(W, play, late);
  while (W.mode === 'play' && W.t < patience) {
    step(W, hands.read());
    see?.(W, hands);
  }
  return W.etude;
}
