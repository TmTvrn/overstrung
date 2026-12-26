// What the bot has to know about the creatures of each instrument. All of it is optional.
//   perceive(E, W, M)      add what it should notice to E (see ../perception.js); M is its memory, M.react its reaction time
//   feet(E, M, G)          where it would rather be (`push` in ../moves.js)
//   ripe(f)                is it something to look for a trap for at once, unhurt?
//   hands(E, M, G)         the last word on G, what it is about to do
//   worth(f, heavy)        how good a mark f is, or undefined for the usual answer. Less than nothing: leave it be
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';

/** Several of them, asked in turn. */
const together = (...nights) => ({
  perceive(E, W, M) {
    for (const one of nights) one.perceive?.(E, W, M);
  },
  feet(E, M, G) {
    for (const one of nights) one.feet?.(E, M, G);
  },
  ripe: f => nights.some(one => one.ripe?.(f)),
  hands(E, M, G) {
    for (const one of nights) one.hands?.(E, M, G);
  },
  worth(f, heavy) {
    for (const one of nights) {
      const worth = one.worth?.(f, heavy);
      if (worth !== undefined) return worth;
    }
    return undefined;
  },
});

/** By instrument. The piano's own turn up on all of them. */
export const WAYS = [piano, ukulele, shamisen, hollow, fiddle].map(night =>
  night === piano ? together(piano) : together(piano, night),
);
/** On the road they are all in it together, so it has to know everybody at once. */
export const ANYWHERE = together(piano, ukulele, shamisen, hollow, fiddle);
