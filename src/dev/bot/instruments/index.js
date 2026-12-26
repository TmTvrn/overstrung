// What the bot has to know about the creatures of each instrument after the piano. All of it is optional.
//   perceive(E, W, M)      add what it should notice to E (see ../perception.js); M is its memory, M.react its reaction time
//   feet(E, M, G, push)    where it would rather be: push(G, x, z, how much)
//   ripe(f)                is it something to look for a trap for at once, unhurt?
//   hands(E, M, G)         the last word on G, what it is about to do
//   worth(f, heavy)        how good a mark f is, or undefined for the usual answer. Less than nothing: leave it be
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';

export const WAYS = [null, ukulele, shamisen, hollow, fiddle];

/** On the road they are all in it together, so it has to know everybody at once. */
const EVERY = [ukulele, shamisen, hollow, fiddle];
export const ANYWHERE = {
  perceive(E, W, M) {
    for (const one of EVERY) one.perceive?.(E, W, M);
  },
  feet(E, M, G, push) {
    for (const one of EVERY) one.feet?.(E, M, G, push);
  },
  ripe: f => EVERY.some(one => one.ripe?.(f)),
  hands(E, M, G) {
    for (const one of EVERY) one.hands?.(E, M, G);
  },
  worth(f, heavy) {
    for (const one of EVERY) {
      const worth = one.worth?.(f, heavy);
      if (worth !== undefined) return worth;
    }
    return undefined;
  },
};
