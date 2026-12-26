// What the bot has to know about the creatures of each instrument after the piano. All of it is optional.
//   perceive(E, W, M)      add what it should notice to E (see ../perception.js); M is its memory, M.react its reaction time
//   feet(E, M, G, push)    where it would rather be: push(G, x, z, how much)
//   ripe(f)                is it something to look for a trap for at once, unhurt?
//   hands(E, M, G)         the last word on G, what it is about to do
//   worth(f, heavy)        how good a mark f is, or undefined for the usual answer. Less than nothing: leave it be
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';

export const WAYS = [null, ukulele, shamisen, hollow];
