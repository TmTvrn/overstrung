/** What each instrument after the piano adds to what is heard. The piano's own is in ../reactions, ../sustained.js and ../music.js.
      lands    by kind: (a, x, z)        it comes down on the floor
      falls    by kind: (a, x, z)        beaten, it drops back into being an object
      struck   by kind: (a, o)           hit; pass `o` on to a.one()
      events   by type: (a, e, W)        events only its creatures cause; no name used twice
      lasting  by kind: (a, f, was, dt)  every tick; `was` is the mode it was in the tick before
      score    what ../music.js plays there */
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from './places.js';

const ALL = [ukulele, shamisen, hollow, fiddle];
const gather = what => Object.assign({}, ...ALL.map(one => one[what]));
export const LANDS = gather('lands');
export const FALLS = gather('falls');
export const STRUCK = gather('struck');
export const EVENTS = { ...gather('events'), ...places.events };
export const LASTING = gather('lasting');
/** In the order of the tour. The piano's is music.js's own. */
export const SCORES = [null, ...ALL.map(one => one.score || null)];
