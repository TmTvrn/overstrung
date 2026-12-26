// What each instrument puts on, in the order of the tour (shared/tour.js):
//   waves      four to a stop, the last of all its boss. { name, groups, territory?, rail? }
//   champions  names for a kind that comes as a champion of itself
//   enemies    kinds only it has (enemies/registry.js says what a kind is)
//   encore     what its four waves are called, who its boss is, and what each creature costs
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';

export const NIGHTS = [piano, ukulele, shamisen, hollow, fiddle];
